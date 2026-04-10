import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { job_id, resume_id } = await request.json();
    if (!job_id || !resume_id) {
      return NextResponse.json(
        { error: "Missing job_id or resume_id" },
        { status: 400 }
      );
    }

    // Check if tailored resume already exists and is done
    const { data: existing } = await supabase
      .from("tailored_resumes")
      .select("id, generation_status, content_json")
      .eq("user_id", user.id)
      .eq("job_id", job_id)
      .maybeSingle();

    if (existing && existing.generation_status === "done") {
      return NextResponse.json({
        tailored_resume_id: existing.id,
        status: "done",
        cached: true,
        content_json: existing.content_json,
      });
    }

    // Call tailor-resume Edge Function
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_KEY;

    if (!serviceKey) {
      return NextResponse.json(
        { error: "Service key not configured" },
        { status: 500 }
      );
    }

    const edgeRes = await fetch(
      `${supabaseUrl}/functions/v1/tailor-resume`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          user_id: user.id,
          job_id,
          resume_id,
        }),
      }
    );

    const result = await edgeRes.json();

    if (!edgeRes.ok) {
      return NextResponse.json(
        { error: result.error ?? "Tailoring failed" },
        { status: edgeRes.status }
      );
    }

    return NextResponse.json({
      tailored_resume_id: result.tailored_resume_id,
      status: "done",
      content_json: result.content_json,
    });
  } catch (err) {
    console.error("[api/jobs/tailor] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
