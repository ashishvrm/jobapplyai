import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateResumePDF } from "@/lib/pdf-generator";

/**
 * POST /api/resume/pdf
 * Generates a PDF from a tailored resume and returns a download URL.
 * Body: { tailored_resume_id }
 */
export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { tailored_resume_id } = await request.json();
    if (!tailored_resume_id) {
      return NextResponse.json(
        { error: "Missing tailored_resume_id" },
        { status: 400 }
      );
    }

    // Fetch tailored resume
    const { data: tailored, error: fetchError } = await supabase
      .from("tailored_resumes")
      .select("id, content_json, pdf_path, job_id")
      .eq("id", tailored_resume_id)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !tailored) {
      return NextResponse.json(
        { error: "Tailored resume not found" },
        { status: 404 }
      );
    }

    // If PDF already exists, return signed URL
    if (tailored.pdf_path) {
      const { data: signedUrl } = await supabase.storage
        .from("tailored-resumes")
        .createSignedUrl(tailored.pdf_path as string, 3600);

      if (signedUrl?.signedUrl) {
        return NextResponse.json({ url: signedUrl.signedUrl });
      }
    }

    // Generate PDF
    const resumeData = tailored.content_json as Record<string, unknown>;
    if (!resumeData) {
      return NextResponse.json(
        { error: "No resume content to generate PDF from" },
        { status: 400 }
      );
    }

    const pdfBytes = await generateResumePDF(
      resumeData as unknown as Parameters<typeof generateResumePDF>[0]
    );

    // Upload to Supabase Storage
    const storagePath = `${user.id}/${tailored_resume_id}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("tailored-resumes")
      .upload(storagePath, pdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.error("[api/resume/pdf] Upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload PDF" },
        { status: 500 }
      );
    }

    // Update tailored_resumes with pdf_path
    await supabase
      .from("tailored_resumes")
      .update({ pdf_path: storagePath })
      .eq("id", tailored_resume_id);

    // Return signed URL
    const { data: signedUrl } = await supabase.storage
      .from("tailored-resumes")
      .createSignedUrl(storagePath, 3600);

    return NextResponse.json({
      url: signedUrl?.signedUrl ?? null,
      pdf_path: storagePath,
    });
  } catch (err) {
    console.error("[api/resume/pdf] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
