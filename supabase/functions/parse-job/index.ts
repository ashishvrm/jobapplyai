import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { AIRouter, getEmbedding } from "../_shared/ai-router.ts";
import {
  createServiceClient,
  corsHeaders,
  jsonResponse,
  errorResponse,
} from "../_shared/supabase.ts";

const PARSE_SYSTEM_PROMPT =
  "You are a job description parser. Extract structured data from job descriptions. Return ONLY valid JSON matching the schema exactly. Never add fields not in the schema.";

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const { job_id } = await req.json();

    if (!job_id) {
      return errorResponse("Missing job_id", 400);
    }

    const supabase = createServiceClient();
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");

    if (!geminiKey || !groqKey) {
      return errorResponse("Missing AI API keys", 500);
    }

    // Fetch the job with company name
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, title, description_raw, company_id, companies(name)")
      .eq("id", job_id)
      .single();

    if (jobError || !job) {
      return errorResponse(`Job not found: ${jobError?.message ?? "no data"}`, 404);
    }

    if (!job.description_raw) {
      return errorResponse("Job has no description_raw to parse", 400);
    }

    const companyName = (job as any).companies?.name ?? "Unknown Company";

    // Parse with AI (Gemini flash-lite → Groq fallback)
    const ai = new AIRouter(geminiKey, groqKey, "gemini-2.5-flash-lite");

    const userPrompt = `Parse this job description into JSON:
Title: ${job.title}
Company: ${companyName}
Description: ${job.description_raw.slice(0, 15000)}

Return JSON matching this schema:
{
  "title": string,
  "location": string | null,
  "remote_type": "remote"|"hybrid"|"onsite"|"unknown",
  "employment_type": "full_time"|"part_time"|"contract"|"internship"|"unknown",
  "seniority_level": "intern"|"junior"|"mid"|"senior"|"staff"|"principal"|"director"|"vp"|"ceo"|"unknown",
  "salary_min": number | null,
  "salary_max": number | null,
  "required_skills": string[],
  "nice_to_have_skills": string[],
  "responsibilities": string[],
  "qualifications": string[],
  "company_description": string | null
}`;

    const parsed = await ai.generateJSON(userPrompt, PARSE_SYSTEM_PROMPT);

    // Update job with parsed description
    const { error: updateError } = await supabase
      .from("jobs")
      .update({
        description_parsed: parsed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job_id);

    if (updateError) {
      return errorResponse(`Failed to update job: ${updateError.message}`, 500);
    }

    // Generate embedding from title + skills
    try {
      const parsedData = parsed as any;
      const embeddingText = [
        job.title,
        ...(parsedData.required_skills || []),
        ...(parsedData.nice_to_have_skills || []),
        parsedData.location || "",
      ]
        .filter(Boolean)
        .join(" ");

      const embedding = await getEmbedding(embeddingText, geminiKey);

      const { error: embError } = await supabase
        .from("jobs")
        .update({ embedding: embedding as any })
        .eq("id", job_id);

      if (embError) {
        console.error(`[parse-job] Embedding update failed: ${embError.message}`);
        // Non-fatal — parsing still succeeded
      }
    } catch (embErr) {
      console.error(`[parse-job] Embedding generation failed: ${embErr}`);
      // Non-fatal — parsing still succeeded
    }

    return jsonResponse({ success: true, job_id });
  } catch (err) {
    console.error("[parse-job] Error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal error",
      500,
    );
  }
});
