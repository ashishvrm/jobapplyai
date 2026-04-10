import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { AIRouter } from "../_shared/ai-router.ts";
import {
  createServiceClient,
  corsHeaders,
  jsonResponse,
  errorResponse,
} from "../_shared/supabase.ts";

// Seniority ladder for distance calculation
const SENIORITY_ORDER = [
  "intern",
  "junior",
  "mid",
  "senior",
  "staff",
  "principal",
  "director",
  "vp",
  "ceo",
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const { user_id, job_id } = await req.json();

    if (!user_id || !job_id) {
      return errorResponse("Missing user_id or job_id", 400);
    }

    const supabase = createServiceClient();
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");

    if (!geminiKey || !groqKey) {
      return errorResponse("Missing AI API keys", 500);
    }

    // Fetch job
    const { data: job, error: jobErr } = await supabase
      .from("jobs")
      .select(
        "id, title, description_parsed, required_skills, seniority_level, location, remote_type, salary_min, salary_max, embedding",
      )
      .eq("id", job_id)
      .single();

    if (jobErr || !job) {
      return errorResponse(`Job not found: ${jobErr?.message ?? "no data"}`, 404);
    }

    // Fetch profile
    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .select(
        "id, embedding, target_locations, salary_min, salary_max, remote_preference",
      )
      .eq("id", user_id)
      .single();

    if (profErr || !profile) {
      return errorResponse(`Profile not found: ${profErr?.message ?? "no data"}`, 404);
    }

    // Fetch user skills
    const { data: userSkills } = await supabase
      .from("user_skills")
      .select("skill_name")
      .eq("user_id", user_id);

    const userSkillNames = (userSkills || []).map((s: any) =>
      s.skill_name.toLowerCase(),
    );

    // -------------------------------------------------------
    // 1. Semantic Score (cosine similarity via pgvector)
    // -------------------------------------------------------
    let semanticScore = 0;
    if (job.embedding && profile.embedding) {
      const { data: simResult } = await supabase.rpc("compute_cosine_similarity" as any, {
        vec_a: job.embedding,
        vec_b: profile.embedding,
      });

      if (simResult != null) {
        semanticScore = Number(simResult);
      } else {
        // Fallback: compute in JS if RPC doesn't exist
        semanticScore = cosineSimilarity(
          job.embedding as any as number[],
          profile.embedding as any as number[],
        );
      }
    }
    semanticScore = Math.max(0, Math.min(1, semanticScore));

    // -------------------------------------------------------
    // 2. Skills Score
    // -------------------------------------------------------
    const jobRequiredSkills: string[] = job.required_skills as any || [];
    const jobSkillsLower = jobRequiredSkills.map((s: string) => s.toLowerCase());
    const matchedSkills = jobSkillsLower.filter((s: string) =>
      userSkillNames.includes(s),
    );
    const missingSkills = jobSkillsLower.filter(
      (s: string) => !userSkillNames.includes(s),
    );
    const skillsScore = jobSkillsLower.length > 0
      ? matchedSkills.length / jobSkillsLower.length
      : 0;

    // -------------------------------------------------------
    // 3. Seniority Score
    // -------------------------------------------------------
    const seniorityScore = computeSeniorityScore(
      job.seniority_level || "unknown",
      // Infer user seniority from profile target_roles or default to "mid"
      "mid",
    );

    // -------------------------------------------------------
    // 4. Location Score
    // -------------------------------------------------------
    const locationScore = computeLocationScore(
      job.remote_type || "unknown",
      job.location || "",
      profile.remote_preference || "any",
      (profile.target_locations as string[]) || [],
    );

    // -------------------------------------------------------
    // 5. Salary Score
    // -------------------------------------------------------
    const salaryScore = computeSalaryScore(
      job.salary_min as number | null,
      profile.salary_min as number | null,
    );

    // -------------------------------------------------------
    // Overall Score (exact weights from PROJECT_CONTEXT.md)
    // -------------------------------------------------------
    const overallScore =
      (semanticScore * 0.35 +
        skillsScore * 0.3 +
        seniorityScore * 0.15 +
        locationScore * 0.1 +
        salaryScore * 0.1) *
      100;

    // Generate explanation
    let scoreExplanation = "";
    try {
      const ai = new AIRouter(geminiKey, groqKey, "gemini-2.5-flash-lite");
      scoreExplanation = await ai.generateText(
        `Score breakdown for "${job.title}": overall ${overallScore.toFixed(0)}% (skills: ${(skillsScore * 100).toFixed(0)}%, semantic: ${(semanticScore * 100).toFixed(0)}%, seniority: ${(seniorityScore * 100).toFixed(0)}%, location: ${(locationScore * 100).toFixed(0)}%, salary: ${(salaryScore * 100).toFixed(0)}%). Matched skills: ${matchedSkills.join(", ") || "none"}. Missing: ${missingSkills.join(", ") || "none"}. Write 2 concise sentences explaining this score and suggest top skills to learn.`,
        "You are a career advisor. Respond in 2 sentences only. Be direct and specific.",
      );
    } catch {
      scoreExplanation = `Score: ${overallScore.toFixed(0)}%. Matched ${matchedSkills.length}/${jobSkillsLower.length} required skills.`;
    }

    // Upsert into job_scores
    const { error: upsertErr } = await supabase
      .from("job_scores")
      .upsert(
        {
          user_id,
          job_id,
          overall_score: Math.round(overallScore * 100) / 100,
          semantic_score: Math.round(semanticScore * 10000) / 10000,
          skills_score: Math.round(skillsScore * 10000) / 10000,
          seniority_score: Math.round(seniorityScore * 10000) / 10000,
          location_score: Math.round(locationScore * 10000) / 10000,
          salary_score: Math.round(salaryScore * 10000) / 10000,
          matched_skills: matchedSkills,
          missing_skills: missingSkills,
          score_explanation: scoreExplanation,
          computed_at: new Date().toISOString(),
        },
        { onConflict: "user_id,job_id" },
      );

    if (upsertErr) {
      return errorResponse(`Failed to save score: ${upsertErr.message}`, 500);
    }

    return jsonResponse({
      success: true,
      overall_score: Math.round(overallScore * 100) / 100,
      semantic_score: semanticScore,
      skills_score: skillsScore,
      seniority_score: seniorityScore,
      location_score: locationScore,
      salary_score: salaryScore,
      matched_skills: matchedSkills,
      missing_skills: missingSkills,
      score_explanation: scoreExplanation,
    });
  } catch (err) {
    console.error("[score-job] Error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal error",
      500,
    );
  }
});

// =============================================================
// Scoring Helper Functions
// =============================================================

function computeSeniorityScore(
  jobLevel: string,
  userLevel: string,
): number {
  const jobIdx = SENIORITY_ORDER.indexOf(jobLevel);
  const userIdx = SENIORITY_ORDER.indexOf(userLevel);

  if (jobIdx === -1 || userIdx === -1) return 0.5; // unknown

  const distance = Math.abs(jobIdx - userIdx);
  if (distance === 0) return 1.0;
  if (distance === 1) return 0.7;
  if (distance === 2) return 0.3;
  return 0.0;
}

function computeLocationScore(
  jobRemoteType: string,
  jobLocation: string,
  userRemotePref: string,
  targetLocations: string[],
): number {
  // Remote job + remote-only preference = perfect match
  if (jobRemoteType === "remote" && userRemotePref === "remote_only") {
    return 1.0;
  }

  // Check location match
  if (jobLocation && targetLocations.length > 0) {
    const jobLocLower = jobLocation.toLowerCase();
    const hasMatch = targetLocations.some((loc) =>
      jobLocLower.includes(loc.toLowerCase()) ||
      loc.toLowerCase().includes(jobLocLower)
    );
    if (hasMatch) return 1.0;
  }

  // Remote job with non-remote-only preference
  if (jobRemoteType === "remote") return 0.8;

  // User prefers any
  if (userRemotePref === "any") return 0.8;

  // No match
  return 0.2;
}

function computeSalaryScore(
  jobSalaryMin: number | null,
  profileSalaryMin: number | null,
): number {
  if (jobSalaryMin == null) return 0.5; // No salary data
  if (profileSalaryMin == null) return 0.5; // No preference
  if (jobSalaryMin >= profileSalaryMin) return 1.0;
  return 0.2;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dotProduct / denom;
}
