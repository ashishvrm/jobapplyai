import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Jobs",
  description: "Browse and search job listings matched to your profile",
};
import { createClient } from "@/lib/supabase/server";
import { SearchBar } from "@/components/SearchBar";
import { FilterSidebar } from "@/components/FilterSidebar";
import { JobCard } from "@/components/JobCard";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

const PAGE_SIZE = 20;

interface JobsPageProps {
  searchParams: {
    q?: string;
    remote?: string;
    seniority?: string;
    location?: string;
    salary_min?: string;
    page?: string;
  };
}

export default async function JobsPage({ searchParams }: JobsPageProps) {
  const q = searchParams.q ?? "";
  const remote = searchParams.remote ?? "";
  const seniority = searchParams.seniority ?? "";
  const location = searchParams.location ?? "";
  const salaryMin = searchParams.salary_min ?? "";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10));
  const offset = (page - 1) * PAGE_SIZE;

  const supabase = createClient();

  // Get current user for score lookup
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Call search_jobs RPC
  const { data: jobs, error } = await supabase.rpc("search_jobs", {
    query_text: q || null,
    query_embedding: null,
    filter_remote: remote || null,
    filter_seniority: seniority || null,
    filter_location: location || null,
    result_limit: PAGE_SIZE + 1, // fetch one extra to detect hasMore
    result_offset: offset,
  });

  const hasMore = (jobs?.length ?? 0) > PAGE_SIZE;
  const displayJobs = (jobs ?? []).slice(0, PAGE_SIZE);

  // Fetch scores for these jobs (if user is logged in)
  const scoreMap: Record<
    string,
    {
      overall_score: number;
      matched_skills: string[];
      missing_skills: string[];
    }
  > = {};

  if (user && displayJobs.length > 0) {
    const jobIds = displayJobs.map((j: { id: string }) => j.id);
    const { data: scores } = await supabase
      .from("job_scores")
      .select("job_id, overall_score, matched_skills, missing_skills")
      .eq("user_id", user.id)
      .in("job_id", jobIds);

    if (scores) {
      for (const s of scores) {
        scoreMap[s.job_id as string] = {
          overall_score: s.overall_score as number,
          matched_skills: (s.matched_skills as string[]) ?? [],
          missing_skills: (s.missing_skills as string[]) ?? [],
        };
      }
    }
  }

  // Build pagination params
  function pageUrl(p: number): string {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (remote) params.set("remote", remote);
    if (seniority) params.set("seniority", seniority);
    if (location) params.set("location", location);
    if (salaryMin) params.set("salary_min", salaryMin);
    if (p > 1) params.set("page", String(p));
    return `/dashboard/jobs?${params.toString()}`;
  }

  return (
    <div className="flex gap-6">
      {/* Filter Sidebar */}
      <aside className="hidden w-56 shrink-0 lg:block">
        <Suspense>
          <FilterSidebar />
        </Suspense>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Browse {displayJobs.length > 0 ? `${displayJobs.length}+` : "0"} active
            job listings
          </p>
        </div>

        <Suspense>
          <SearchBar />
        </Suspense>

        {error && (
          <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Search error: {error.message}
          </div>
        )}

        {/* Job cards */}
        {displayJobs.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <p className="text-lg font-medium">No jobs found</p>
            <p className="mt-1 text-sm">
              Try adjusting your search or filters
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayJobs.map((job: Record<string, unknown>) => (
              <JobCard
                key={job.id as string}
                id={job.id as string}
                title={job.title as string}
                company_name={job.company_name as string}
                company_logo={job.company_logo as string | null}
                location={job.location as string | null}
                remote_type={job.remote_type as string}
                seniority_level={job.seniority_level as string}
                salary_min={job.salary_min as number | null}
                salary_max={job.salary_max as number | null}
                salary_currency={job.salary_currency as string}
                posted_at={job.posted_at as string | null}
                score={scoreMap[job.id as string] ?? null}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {(page > 1 || hasMore) && (
          <div className="flex items-center justify-center gap-4 pt-4">
            {page > 1 ? (
              <Link href={pageUrl(page - 1)}>
                <Button variant="outline" size="sm" className="gap-1">
                  <ChevronLeft className="size-4" />
                  Previous
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" className="gap-1" disabled>
                <ChevronLeft className="size-4" />
                Previous
              </Button>
            )}

            <span className="text-sm text-muted-foreground">Page {page}</span>

            {hasMore ? (
              <Link href={pageUrl(page + 1)}>
                <Button variant="outline" size="sm" className="gap-1">
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm" className="gap-1" disabled>
                Next
                <ChevronRight className="size-4" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
