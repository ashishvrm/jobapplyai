import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ParsedResume } from "@jobapplyai/shared";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const RESUME_PARSE_PROMPT = `Parse this resume PDF and extract ALL information into the following JSON structure. Be thorough — extract every skill, every job, every degree. Return ONLY valid JSON, no markdown.

{
  "full_name": "string",
  "email": "string",
  "phone": "string",
  "location": "string (city, state/country)",
  "summary": "string (professional summary or objective)",
  "skills": ["string (every technical and soft skill mentioned)"],
  "experience": [
    {
      "company": "string",
      "title": "string",
      "start_date": "string (YYYY-MM or YYYY)",
      "end_date": "string or null if current",
      "is_current": false,
      "description": "string (all bullet points combined)",
      "skills_used": ["string"]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "field": "string",
      "graduation_year": null,
      "gpa": null
    }
  ],
  "certifications": ["string"],
  "links": {
    "linkedin": "string or omit",
    "github": "string or omit",
    "portfolio": "string or omit"
  }
}`;

export async function POST(request: Request) {
  try {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // May fail in certain contexts
            }
          },
        },
      }
    );

    // Verify auth
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Only PDF files are accepted" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size exceeds 5MB limit" },
        { status: 400 }
      );
    }

    const fileBytes = new Uint8Array(await file.arrayBuffer());
    const timestamp = Date.now();
    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${user.id}/${timestamp}_${safeFileName}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from("resumes")
      .upload(storagePath, fileBytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    // Parse PDF with Gemini multimodal
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      return NextResponse.json(
        { error: "AI service not configured" },
        { status: 500 }
      );
    }

    let parsedData: ParsedResume;
    try {
      const genAI = new GoogleGenerativeAI(geminiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const base64Pdf = Buffer.from(fileBytes).toString("base64");

      const result = await model.generateContent([
        { text: RESUME_PARSE_PROMPT },
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64Pdf,
          },
        },
      ]);

      const responseText = result.response.text();

      // Clean JSON from potential markdown fences
      const cleaned = responseText
        .replace(/^```(?:json)?\s*/m, "")
        .replace(/\s*```\s*$/m, "")
        .trim();

      parsedData = JSON.parse(cleaned) as ParsedResume;
    } catch (parseErr) {
      console.error("[resume/upload] Gemini parse error:", parseErr);
      // Still save the resume even if parsing fails
      const { data: resume } = await supabase
        .from("resumes")
        .insert({
          user_id: user.id,
          label: file.name.replace(/\.pdf$/i, ""),
          file_path: storagePath,
          file_name: file.name,
          file_size_bytes: file.size,
          is_primary: true,
          parse_status: "failed",
          parse_error:
            parseErr instanceof Error ? parseErr.message : "AI parsing failed",
        })
        .select("id")
        .single();

      return NextResponse.json(
        {
          resume_id: resume?.id,
          parsed_data: null,
          parse_error: "Failed to parse resume with AI. You can retry later.",
        },
        { status: 200 }
      );
    }

    // Insert resume record
    const { data: resume, error: insertError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        label: file.name.replace(/\.pdf$/i, ""),
        file_path: storagePath,
        file_name: file.name,
        file_size_bytes: file.size,
        is_primary: true,
        parsed_data: parsedData,
        parse_status: "done",
      })
      .select("id")
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: `Failed to save resume: ${insertError.message}` },
        { status: 500 }
      );
    }

    // Extract skills and bulk-insert into user_skills
    const skills = parsedData.skills || [];
    // Also extract skills_used from experience
    const experienceSkills = (parsedData.experience || []).flatMap(
      (exp) => exp.skills_used || []
    );
    const allSkills = Array.from(
      new Set([...skills, ...experienceSkills])
    ).filter(Boolean);

    if (allSkills.length > 0) {
      const skillRows = allSkills.map((skill) => ({
        user_id: user.id,
        skill_name: skill,
      }));

      // Use upsert with onConflict to skip duplicates
      await supabase
        .from("user_skills")
        .upsert(skillRows, { onConflict: "user_id,skill_name" });
    }

    return NextResponse.json({
      resume_id: resume?.id,
      parsed_data: parsedData,
    });
  } catch (err) {
    console.error("[resume/upload] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
