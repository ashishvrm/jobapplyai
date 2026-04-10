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

    const { job_id } = await request.json();
    if (!job_id) {
      return NextResponse.json(
        { error: "Missing job_id" },
        { status: 400 }
      );
    }

    // Check for recent cached score (< 24 hours old)
    const { data: existing } = await supabase
      .from("job_scores")
      .select("*")
      .eq("user_id", user.id)
      .eq("job_id", job_id)
      .maybeSingle();

    if (existing?.computed_at) {
      const computedAt = new Date(existing.computed_at as string).getTime();
      const ageMs = Date.now() - computedAt;
      if (ageMs < 24 * 60 * 60 * 1000) {
        return NextResponse.json({ cached: true, ...existing });
      }
    }

    // Call score-job Edge Function
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_KEY;

    if (!serviceKey) {
      return NextResponse.json(
        { error: "Service key not configured" },
        { status: 500 }
      );
    }

    const edgeRes = await fetch(
      `${supabaseUrl}/functions/v1/score-job`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({ user_id: user.id, job_id }),
      }
    );

    const result = await edgeRes.json();

    if (!edgeRes.ok) {
      return NextResponse.json(
        { error: result.error ?? "Scoring failed" },
        { status: edgeRes.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/jobs/score] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
