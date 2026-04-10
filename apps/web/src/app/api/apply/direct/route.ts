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
              // May fail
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

    const { user_id, job_id, tailored_resume_id } = await request.json();

    if (!job_id || !tailored_resume_id) {
      return NextResponse.json(
        { error: "Missing job_id or tailored_resume_id" },
        { status: 400 }
      );
    }

    // Forward to apply-direct Edge Function
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_KEY;

    if (!serviceKey) {
      return NextResponse.json(
        { error: "Service key not configured" },
        { status: 500 }
      );
    }

    const edgeRes = await fetch(
      `${supabaseUrl}/functions/v1/apply-direct`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          user_id: user_id || user.id,
          job_id,
          tailored_resume_id,
        }),
      }
    );

    const result = await edgeRes.json();

    if (!edgeRes.ok) {
      return NextResponse.json(
        { error: result.error ?? "Application failed" },
        { status: edgeRes.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/apply/direct] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
