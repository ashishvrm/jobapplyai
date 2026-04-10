import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * POST /api/apply/log
 * Called by the Chrome Extension after submitting a job application.
 * Logs the result to the applications table.
 */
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
              // May fail in route handlers
            }
          },
        },
      }
    );

    // Auth check — extension sends token via cookie or Authorization header
    const authHeader = request.headers.get("Authorization");
    let user;

    if (authHeader?.startsWith("Bearer ")) {
      // Extension auth: use service client to verify token
      const token = authHeader.slice(7);
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = data.user;
    } else {
      // Cookie-based auth (normal web flow)
      const {
        data: { user: cookieUser },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !cookieUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = cookieUser;
    }

    const body = await request.json();
    const {
      job_id,
      tailored_resume_id,
      method,
      status,
      ats_response,
      error_message,
    } = body;

    if (!job_id) {
      return NextResponse.json(
        { error: "Missing job_id" },
        { status: 400 }
      );
    }

    // Insert into applications table
    const { data: application, error: insertError } = await supabase
      .from("applications")
      .insert({
        user_id: user.id,
        job_id,
        tailored_resume_id: tailored_resume_id ?? null,
        method: method ?? "extension",
        status: status ?? "submitted",
        ats_response: ats_response ?? null,
        error_message: error_message ?? null,
        submitted_at: new Date().toISOString(),
      })
      .select("id, status")
      .single();

    if (insertError) {
      console.error("[api/apply/log] Insert error:", insertError);
      return NextResponse.json(
        { error: "Failed to log application" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      application_id: application.id,
      status: application.status,
    });
  } catch (err) {
    console.error("[api/apply/log] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
