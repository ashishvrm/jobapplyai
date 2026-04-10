import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { AIRouter } from "../_shared/ai-router.ts";
import {
  createServiceClient,
  corsHeaders,
  jsonResponse,
  errorResponse,
} from "../_shared/supabase.ts";

const TAILOR_SYSTEM_PROMPT = `You are an expert resume writer and career coach. Your job is to tailor a resume to a specific job description. You must preserve ALL factual information (companies, dates, degrees, titles) — you may only rephrase, reorder, and emphasize. Never fabricate experience. Return ONLY valid JSON.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const { user_id, job_id, resume_id } = await req.json();

    if (!user_id || !job_id || !resume_id) {
      return errorResponse("Missing user_id, job_id, or resume_id", 400);
    }

    const supabase = createServiceClient();
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");

    if (!geminiKey || !groqKey) {
      return errorResponse("Missing AI API keys", 500);
    }

    // Fetch job with company name
    const { data: job, error: jobErr } = await supabase
      .from("jobs")
      .select("id, title, description_parsed, seniority_level, companies(name)")
      .eq("id", job_id)
      .single();

    if (jobErr || !job) {
      return errorResponse(`Job not found: ${jobErr?.message ?? "no data"}`, 404);
    }

    // Fetch resume
    const { data: resume, error: resumeErr } = await supabase
      .from("resumes")
      .select("id, parsed_data")
      .eq("id", resume_id)
      .eq("user_id", user_id)
      .single();

    if (resumeErr || !resume) {
      return errorResponse(`Resume not found: ${resumeErr?.message ?? "no data"}`, 404);
    }

    if (!resume.parsed_data) {
      return errorResponse("Resume has no parsed_data — parse it first", 400);
    }

    // Fetch profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, target_roles")
      .eq("id", user_id)
      .single();

    const companyName = (job as any).companies?.name ?? "Unknown Company";
    const descParsed = job.description_parsed as any ?? {};
    const requiredSkills = descParsed.required_skills ?? [];
    const responsibilities = descParsed.responsibilities ?? [];

    // Set generation_status to 'processing'
    await supabase
      .from("tailored_resumes")
      .upsert(
        {
          user_id,
          job_id,
          base_resume_id: resume_id,
          content_json: resume.parsed_data, // placeholder until AI finishes
          generation_status: "processing",
          generation_error: null,
        },
        { onConflict: "user_id,job_id" },
      );

    // Tailor with AI (Gemini flash → Groq fallback — higher quality model)
    const ai = new AIRouter(geminiKey, groqKey, "gemini-2.5-flash");

    const userPrompt = `Tailor this resume for the following job:

JOB TITLE: ${job.title}
COMPANY: ${companyName}
REQUIRED SKILLS: ${requiredSkills.join(", ")}
RESPONSIBILITIES: ${responsibilities.join("\n")}
SENIORITY: ${job.seniority_level || "unknown"}

CURRENT RESUME:
${JSON.stringify(resume.parsed_data, null, 2)}

Instructions:
1. Rewrite the summary to directly address this role
2. Reorder skills to put matching skills first
3. For each work experience, emphasize bullet points that align with the job responsibilities
4. Do NOT add any skills or experience the candidate doesn't have
5. Keep all dates, company names, job titles exactly as-is

Return a JSON object with the same schema as the input resume (ParsedResume format):
{
  "full_name": string,
  "email": string,
  "phone": string,
  "location": string,
  "summary": string,
  "skills": string[],
  "experience": [{ "company": string, "title": string, "start_date": string, "end_date": string|null, "is_current": boolean, "description": string, "skills_used": string[] }],
  "education": [{ "institution": string, "degree": string, "field": string, "graduation_year": number|null, "gpa": number|null }],
  "certifications": string[],
  "links": { "linkedin"?: string, "github"?: string, "portfolio"?: string }
}`;

    let tailoredContent: unknown;
    try {
      tailoredContent = await ai.generateJSON(userPrompt, TAILOR_SYSTEM_PROMPT);
    } catch (aiErr) {
      // Mark as failed
      await supabase
        .from("tailored_resumes")
        .update({
          generation_status: "failed",
          generation_error: aiErr instanceof Error ? aiErr.message : String(aiErr),
        })
        .eq("user_id", user_id)
        .eq("job_id", job_id);

      return errorResponse(
        `AI tailoring failed: ${aiErr instanceof Error ? aiErr.message : String(aiErr)}`,
        500,
      );
    }

    // Upsert the tailored resume
    const { data: tailored, error: upsertErr } = await supabase
      .from("tailored_resumes")
      .upsert(
        {
          user_id,
          job_id,
          base_resume_id: resume_id,
          content_json: tailoredContent,
          generation_status: "done",
          generation_error: null,
          user_approved: false,
        },
        { onConflict: "user_id,job_id" },
      )
      .select("id")
      .single();

    if (upsertErr) {
      return errorResponse(`Failed to save tailored resume: ${upsertErr.message}`, 500);
    }

    return jsonResponse({
      success: true,
      tailored_resume_id: tailored?.id,
      content_json: tailoredContent,
    });
  } catch (err) {
    console.error("[tailor-resume] Error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal error",
      500,
    );
  }
});
