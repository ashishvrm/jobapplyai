import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  createServiceClient,
  corsHeaders,
  jsonResponse,
  errorResponse,
} from "../_shared/supabase.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const { user_id, job_id, tailored_resume_id } = await req.json();

    if (!user_id || !job_id || !tailored_resume_id) {
      return errorResponse("Missing user_id, job_id, or tailored_resume_id", 400);
    }

    const supabase = createServiceClient();

    // Fetch tailored resume — MUST be user_approved
    const { data: tailored, error: tailoredErr } = await supabase
      .from("tailored_resumes")
      .select("id, user_approved, pdf_path, content_json")
      .eq("id", tailored_resume_id)
      .eq("user_id", user_id)
      .single();

    if (tailoredErr || !tailored) {
      return errorResponse(
        `Tailored resume not found: ${tailoredErr?.message ?? "no data"}`,
        404,
      );
    }

    // CRITICAL: Never apply without user approval
    if (!tailored.user_approved) {
      // Log the rejected attempt
      await supabase.from("applications").insert({
        user_id,
        job_id,
        tailored_resume_id,
        status: "failed",
        failure_reason: "Application rejected: resume not approved by user",
        success: false,
      });

      return errorResponse(
        "Cannot apply: tailored resume has not been approved. Set user_approved=true first.",
        403,
      );
    }

    // Fetch job with company info
    const { data: job, error: jobErr } = await supabase
      .from("jobs")
      .select(
        "id, external_id, title, apply_url, company_id, companies(name, ats_platform, ats_slug)",
      )
      .eq("id", job_id)
      .single();

    if (jobErr || !job) {
      return errorResponse(`Job not found: ${jobErr?.message ?? "no data"}`, 404);
    }

    const company = (job as any).companies;
    const atsPlatform = company?.ats_platform;
    const atsSlug = company?.ats_slug;

    if (atsPlatform !== "greenhouse" && atsPlatform !== "lever") {
      return errorResponse(
        `Direct API apply only supports greenhouse and lever. Got: ${atsPlatform}`,
        400,
      );
    }

    // Fetch profile for user details
    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .select("full_name, email, phone")
      .eq("id", user_id)
      .single();

    if (profErr || !profile) {
      return errorResponse(`Profile not found: ${profErr?.message ?? "no data"}`, 404);
    }

    // Download PDF from storage if available
    let pdfBytes: Uint8Array | null = null;
    if (tailored.pdf_path) {
      const { data: fileData, error: dlErr } = await supabase.storage
        .from("tailored-resumes")
        .download(tailored.pdf_path);

      if (!dlErr && fileData) {
        pdfBytes = new Uint8Array(await fileData.arrayBuffer());
      }
    }

    // Parse full name
    const nameParts = (profile.full_name || "Applicant").split(" ");
    const firstName = nameParts[0] || "Applicant";
    const lastName = nameParts.slice(1).join(" ") || "";

    const startTime = Date.now();
    let confirmationId: string | null = null;
    let applyMethod: string;

    try {
      if (atsPlatform === "greenhouse") {
        applyMethod = "greenhouse_api";
        confirmationId = await applyGreenhouse({
          atsSlug: atsSlug!,
          externalId: job.external_id,
          firstName,
          lastName,
          email: profile.email || "",
          phone: profile.phone || "",
          pdfBytes,
        });
      } else {
        applyMethod = "lever_api";
        confirmationId = await applyLever({
          atsSlug: atsSlug!,
          externalId: job.external_id,
          fullName: profile.full_name || "Applicant",
          email: profile.email || "",
          phone: profile.phone || "",
          pdfBytes,
        });
      }
    } catch (applyErr) {
      const failureReason =
        applyErr instanceof Error ? applyErr.message : "Unknown apply error";

      // Log failed application
      await supabase.from("applications").insert({
        user_id,
        job_id,
        tailored_resume_id,
        status: "failed",
        apply_method: atsPlatform === "greenhouse" ? "greenhouse_api" : "lever_api",
        apply_url: job.apply_url,
        time_to_submit_ms: Date.now() - startTime,
        success: false,
        failure_reason: failureReason,
      });

      return errorResponse(`Application failed: ${failureReason}`, 500);
    }

    // Log successful application
    const { data: application, error: appErr } = await supabase
      .from("applications")
      .insert({
        user_id,
        job_id,
        tailored_resume_id,
        status: "submitted",
        apply_method: applyMethod as any,
        apply_url: job.apply_url,
        submitted_at: new Date().toISOString(),
        time_to_submit_ms: Date.now() - startTime,
        success: true,
        ats_confirmation_id: confirmationId,
      })
      .select("id")
      .single();

    if (appErr) {
      console.error(`[apply-direct] Failed to log application: ${appErr.message}`);
    }

    return jsonResponse({
      success: true,
      application_id: application?.id,
      confirmation_id: confirmationId,
    });
  } catch (err) {
    console.error("[apply-direct] Error:", err);
    // Sanitize error — never expose raw HTTP errors to client
    return errorResponse("Application submission failed. Please try again.", 500);
  }
});

// =============================================================
// Greenhouse API Apply
// =============================================================

interface GreenhouseApplyParams {
  atsSlug: string;
  externalId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  pdfBytes: Uint8Array | null;
}

async function applyGreenhouse(params: GreenhouseApplyParams): Promise<string | null> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${params.atsSlug}/jobs/${params.externalId}/applications`;

  const formData = new FormData();
  formData.append("first_name", params.firstName);
  formData.append("last_name", params.lastName);
  formData.append("email", params.email);
  if (params.phone) formData.append("phone", params.phone);

  if (params.pdfBytes) {
    const blob = new Blob([params.pdfBytes], { type: "application/pdf" });
    formData.append("resume", blob, "resume.pdf");
  }

  const res = await fetch(url, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Greenhouse API returned ${res.status}: ${body.slice(0, 200)}`,
    );
  }

  const data = await res.json().catch(() => null);
  return data?.id ? String(data.id) : null;
}

// =============================================================
// Lever API Apply
// =============================================================

interface LeverApplyParams {
  atsSlug: string;
  externalId: string;
  fullName: string;
  email: string;
  phone: string;
  pdfBytes: Uint8Array | null;
}

async function applyLever(params: LeverApplyParams): Promise<string | null> {
  const url = `https://api.lever.co/v0/postings/${params.atsSlug}/${params.externalId}/apply`;

  const body: Record<string, unknown> = {
    name: params.fullName,
    email: params.email,
    phone: params.phone,
  };

  if (params.pdfBytes) {
    // Lever accepts base64 resume
    const base64 = btoa(
      String.fromCharCode(...params.pdfBytes),
    );
    body.resume = base64;
    body.resumeFilename = "resume.pdf";
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const responseBody = await res.text().catch(() => "");
    throw new Error(
      `Lever API returned ${res.status}: ${responseBody.slice(0, 200)}`,
    );
  }

  const data = await res.json().catch(() => null);
  return data?.applicationId ? String(data.applicationId) : null;
}
