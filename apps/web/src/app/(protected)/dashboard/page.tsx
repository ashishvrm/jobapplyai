import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your JobApplyAI dashboard overview",
};
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Send, Target, TrendingUp } from "lucide-react";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch basic stats
  const [jobResult, appResult, scoreResult] = await Promise.all([
    supabase
      .from("jobs")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("applications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user!.id),
    supabase
      .from("job_scores")
      .select("overall_score")
      .eq("user_id", user!.id)
      .order("overall_score", { ascending: false })
      .limit(1),
  ]);

  const jobCount = jobResult.count;
  const appCount = appResult.count;
  const topScoreRow = scoreResult.data?.[0];
  const topScoreValue = topScoreRow?.overall_score as number | undefined;

  const stats = [
    {
      label: "Active Jobs",
      value: jobCount?.toLocaleString() ?? "0",
      icon: Briefcase,
    },
    {
      label: "Applications",
      value: appCount?.toLocaleString() ?? "0",
      icon: Send,
    },
    {
      label: "Best Match",
      value: topScoreValue
        ? `${Math.round(topScoreValue)}%`
        : "—",
      icon: Target,
    },
    {
      label: "Avg. Score",
      value: "—",
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Your job search at a glance
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Placeholder sections */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Job Matches</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Your top job matches will appear here once scoring is complete.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Application Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Recent application submissions and their status will show here.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
