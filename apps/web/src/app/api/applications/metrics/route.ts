import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/applications/metrics
 * Returns aggregated application metrics for the authenticated user.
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

    // Fetch all applications for the user and compute metrics in JS
    // (avoids needing a custom RPC for this simple aggregation)
    const { data: applications, error } = await supabase
      .from("applications")
      .select("status, time_to_submit_ms, created_at")
      .eq("user_id", user.id);

    if (error) {
      console.error("[api/applications/metrics] Error:", error);
      return NextResponse.json(
        { error: "Failed to fetch metrics" },
        { status: 500 }
      );
    }

    const apps = applications ?? [];
    const total = apps.length;
    const submitted = apps.filter((a) => a.status === "submitted").length;
    const failed = apps.filter((a) => a.status === "failed").length;
    const successRate =
      total > 0 ? Math.round((submitted / total) * 1000) / 10 : 0;

    const timesMs = apps
      .map((a) => a.time_to_submit_ms as number | null)
      .filter((t): t is number => t != null);
    const avgTimeMs =
      timesMs.length > 0
        ? Math.round(timesMs.reduce((a, b) => a + b, 0) / timesMs.length)
        : null;

    const oneWeekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const thisWeek = apps.filter(
      (a) => (a.created_at as string) > oneWeekAgo
    ).length;

    return NextResponse.json({
      total,
      submitted,
      failed,
      success_rate: successRate,
      avg_time_ms: avgTimeMs,
      this_week: thisWeek,
    });
  } catch (err) {
    console.error("[api/applications/metrics] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
