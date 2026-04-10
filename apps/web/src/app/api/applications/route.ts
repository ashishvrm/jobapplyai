import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/applications
 * Fetch all applications for the authenticated user with JOINs.
 */
export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: applications, error } = await supabase
      .from("applications")
      .select(
        `
        *,
        jobs (
          id,
          title,
          location,
          remote_type,
          seniority_level,
          apply_url,
          companies (
            name,
            logo_url,
            ats_platform
          )
        ),
        tailored_resumes (
          id,
          generation_status,
          content_json
        )
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[api/applications] Error:", error);
      return NextResponse.json(
        { error: "Failed to fetch applications" },
        { status: 500 }
      );
    }

    return NextResponse.json({ applications: applications ?? [] });
  } catch (err) {
    console.error("[api/applications] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
