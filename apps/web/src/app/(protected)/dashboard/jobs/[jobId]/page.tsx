import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { JobCard } from "@/components/JobCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Clock,
  ExternalLink,
  CheckCircle2,
  XCircle,
  FileText,
  ArrowLeft,
} from "lucide-react";
import { relativeDate, formatSalary } from "@/lib/format";
import { ScoreButton } from "./score-button";

interface JobDetailPageProps {
  params: { jobId: string };
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch job with company info
  const { data: job, error } = await supabase
    .from("jobs")
    .select(
      "*, companies(name, logo_url, ats_platform, ats_slug, domain)"
    )
    .eq("id", params.jobId)
    .single();

  if (error || !job) notFound();

  const company = (job as Record<string, unknown>).companies as Record<string, unknown> | null;
  const companyName = (company?.name as string) ?? "Unknown";
  const companyLogo = (company?.logo_url as string | null) ?? null;
  const atsPlatform = (company?.ats_platform as string | null) ?? null;
  const descParsed = job.description_parsed as Record<string, unknown> | null;
  const salary = formatSalary(
    job.salary_min as number | null,
    job.salary_max as number | null,
    (job.salary_currency as string) ?? "USD"
  );

  // Fetch user's score for this job
  let score: Record<string, unknown> | null = null;
  if (user) {
    const { data } = await supabase
      .from("job_scores")
      .select("*")
      .eq("user_id", user.id)
      .eq("job_id", params.jobId)
      .maybeSingle();
    score = data;
  }

  // Fetch user's primary resume
  let primaryResumeId: string | null = null;
  if (user) {
    const { data: resume } = await supabase
      .from("resumes")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_primary", true)
      .maybeSingle();
    primaryResumeId = (resume?.id as string) ?? null;
  }

  // Similar jobs (top 3 by title similarity via text search)
  const { data: similarJobs } = await supabase.rpc("search_jobs", {
    query_text: job.title as string,
    query_embedding: null,
    filter_remote: null,
    filter_seniority: null,
    filter_location: null,
    result_limit: 4,
    result_offset: 0,
  });

  // Filter out current job
  const filteredSimilar = (similarJobs ?? [])
    .filter((j: Record<string, unknown>) => j.id !== params.jobId)
    .slice(0, 3);

  // Required skills from parsed description or job.required_skills
  const requiredSkills: string[] =
    (descParsed?.required_skills as string[]) ??
    (job.required_skills as string[]) ??
    [];
  const matchedSkills: string[] =
    (score?.matched_skills as string[]) ?? [];
  const missingSkills: string[] =
    (score?.missing_skills as string[]) ?? [];

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/dashboard/jobs"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to jobs
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content (2 cols) */}
        <div className="space-y-6 lg:col-span-2">
          {/* Job header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-lg font-bold">
                  {companyLogo ? (
                    <Image
                      src={companyLogo}
                      alt={companyName}
                      fill
                      className="rounded-lg object-cover"
                      unoptimized
                    />
                  ) : (
                    companyName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl font-bold">{job.title}</h1>
                  <p className="text-muted-foreground">{companyName}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {job.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {job.location}
                      </span>
                    )}
                    {job.remote_type !== "unknown" && (
                      <Badge variant="secondary">{job.remote_type}</Badge>
                    )}
                    {job.seniority_level !== "unknown" && (
                      <Badge variant="outline" className="capitalize">
                        {job.seniority_level}
                      </Badge>
                    )}
                    {salary && <span className="font-medium text-foreground">{salary}</span>}
                    {job.posted_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {relativeDate(job.posted_at as string)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                {primaryResumeId && (
                  <Link href={`/dashboard/jobs/${params.jobId}/tailor?resume_id=${primaryResumeId}`}>
                    <Button className="gap-1.5">
                      <FileText className="size-4" />
                      Tailor Resume & Apply
                    </Button>
                  </Link>
                )}
                {job.apply_url && (
                  <a
                    href={job.apply_url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" className="gap-1.5">
                      <ExternalLink className="size-4" />
                      Apply Externally
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Job description */}
          <Card>
            <CardHeader>
              <CardTitle>Job Description</CardTitle>
            </CardHeader>
            <CardContent>
              {descParsed ? (
                <div className="space-y-4 text-sm">
                  {(descParsed.responsibilities as string[] | undefined)?.length ? (
                    <div>
                      <h3 className="mb-2 font-semibold">Responsibilities</h3>
                      <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                        {(descParsed.responsibilities as string[]).map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {(descParsed.qualifications as string[] | undefined)?.length ? (
                    <div>
                      <h3 className="mb-2 font-semibold">Qualifications</h3>
                      <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                        {(descParsed.qualifications as string[]).map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {(descParsed.company_description as string | null) ? (
                    <div>
                      <h3 className="mb-2 font-semibold">About the Company</h3>
                      <p className="text-muted-foreground">
                        {descParsed.company_description as string}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : job.description_raw ? (
                <div className="prose prose-sm max-w-none text-muted-foreground">
                  <pre className="whitespace-pre-wrap font-sans text-sm">
                    {job.description_raw}
                  </pre>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  No description available.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Required Skills */}
          {requiredSkills.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Required Skills</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {requiredSkills.map((skill) => {
                    const isMatched = matchedSkills
                      .map((s) => s.toLowerCase())
                      .includes(skill.toLowerCase());
                    const isMissing = missingSkills
                      .map((s) => s.toLowerCase())
                      .includes(skill.toLowerCase());
                    return (
                      <span
                        key={skill}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                          isMatched
                            ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                            : isMissing
                              ? "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {isMatched && <CheckCircle2 className="size-3" />}
                        {isMissing && <XCircle className="size-3" />}
                        {skill}
                      </span>
                    );
                  })}
                </div>
                {score && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {matchedSkills.length} of {requiredSkills.length} required skills matched
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Similar Jobs */}
          {filteredSimilar.length > 0 && (
            <div>
              <h2 className="mb-3 text-lg font-semibold">Similar Jobs</h2>
              <div className="space-y-3">
                {filteredSimilar.map((sj: Record<string, unknown>) => (
                  <JobCard
                    key={sj.id as string}
                    id={sj.id as string}
                    title={sj.title as string}
                    company_name={sj.company_name as string}
                    company_logo={sj.company_logo as string | null}
                    location={sj.location as string | null}
                    remote_type={sj.remote_type as string}
                    seniority_level={sj.seniority_level as string}
                    salary_min={sj.salary_min as number | null}
                    salary_max={sj.salary_max as number | null}
                    salary_currency={sj.salary_currency as string}
                    posted_at={sj.posted_at as string | null}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar (1 col) */}
        <div className="space-y-4">
          {/* AI Score panel */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">AI Fit Score</CardTitle>
            </CardHeader>
            <CardContent>
              {score ? (
                <ScoreBreakdown
                  overall_score={score.overall_score as number}
                  semantic_score={score.semantic_score as number}
                  skills_score={score.skills_score as number}
                  seniority_score={score.seniority_score as number}
                  location_score={score.location_score as number}
                  salary_score={score.salary_score as number}
                  score_explanation={score.score_explanation as string | null}
                />
              ) : (
                <div className="space-y-3 text-center">
                  <p className="text-sm text-muted-foreground">
                    Score not yet computed
                  </p>
                  <ScoreButton jobId={params.jobId} />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Job info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Job Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {atsPlatform && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ATS</span>
                  <span className="capitalize">{atsPlatform}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span className="capitalize">
                  {(job.employment_type as string).replace("_", " ")}
                </span>
              </div>
              {salary && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Salary</span>
                  <span>{salary}</span>
                </div>
              )}
              {job.posted_at && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Posted</span>
                  <span>{relativeDate(job.posted_at as string)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
