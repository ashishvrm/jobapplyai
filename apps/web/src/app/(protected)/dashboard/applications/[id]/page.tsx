import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  RotateCcw,
} from "lucide-react";
import { relativeDate, formatDuration } from "@/lib/format";

interface ApplicationDetailPageProps {
  params: { id: string };
}

const STATUS_COLORS: Record<string, string> = {
  queued: "bg-muted text-muted-foreground",
  submitting: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
  submitted:
    "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  failed: "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400",
  withdrawn:
    "bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400",
};

const METHOD_LABELS: Record<string, string> = {
  direct_api: "Direct API",
  extension: "Extension",
  manual: "Manual",
};

// Timeline steps in expected order
const TIMELINE_STEPS = [
  { status: "queued", label: "Queued" },
  { status: "submitting", label: "Submitting" },
  { status: "submitted", label: "Submitted" },
];

export default async function ApplicationDetailPage({
  params,
}: ApplicationDetailPageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) notFound();

  const { data: application, error } = await supabase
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
        posted_at,
        companies (
          name,
          logo_url,
          ats_platform,
          domain
        )
      ),
      tailored_resumes (
        id,
        generation_status,
        content_json
      )
    `
    )
    .eq("id", params.id)
    .eq("user_id", user.id)
    .single();

  if (error || !application) notFound();

  const job = application.jobs as Record<string, unknown> | null;
  const company = (job?.companies as Record<string, unknown>) ?? null;
  const companyName = (company?.name as string) ?? "Unknown";
  const companyLogo = (company?.logo_url as string | null) ?? null;
  const jobTitle = (job?.title as string) ?? "Unknown Job";
  const tailoredResume = application.tailored_resumes as Record<
    string,
    unknown
  > | null;

  // Determine timeline completion
  const statusOrder = ["queued", "submitting", "submitted"];
  const currentIdx = statusOrder.indexOf(application.status as string);
  const isFailed = application.status === "failed";
  const isWithdrawn = application.status === "withdrawn";

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/applications"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to applications
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="space-y-6 lg:col-span-2">
          {/* Application header */}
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
                  <h1 className="text-xl font-bold">{jobTitle}</h1>
                  <p className="text-muted-foreground">{companyName}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge
                      className={`capitalize ${STATUS_COLORS[application.status as string] ?? ""}`}
                    >
                      {application.status as string}
                    </Badge>
                    <Badge variant="outline">
                      {METHOD_LABELS[application.method as string] ??
                        (application.method as string)}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                {(job?.id as string | undefined) && (
                  <Link href={`/dashboard/jobs/${job!.id as string}`}>
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <ExternalLink className="size-4" />
                      View Job
                    </Button>
                  </Link>
                )}
                {(tailoredResume?.id as string | undefined) && (job?.id as string | undefined) && (
                  <Link
                    href={`/dashboard/jobs/${job!.id as string}/tailor?resume_id=${tailoredResume!.id as string}`}
                  >
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <FileText className="size-4" />
                      View Tailored Resume
                    </Button>
                  </Link>
                )}
                {isFailed && (job?.apply_url as string | null) && (
                  <a
                    href={job!.apply_url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" className="gap-1.5">
                      <RotateCcw className="size-4" />
                      Retry Application
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isCompleted = !isFailed && !isWithdrawn && idx <= currentIdx;
                  const isCurrent = !isFailed && !isWithdrawn && idx === currentIdx;

                  return (
                    <div key={step.status} className="flex items-start gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex size-8 items-center justify-center rounded-full border-2 ${
                            isCompleted
                              ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                              : "border-muted bg-background"
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="size-4 text-green-600" />
                          ) : (
                            <div className="size-2 rounded-full bg-muted" />
                          )}
                        </div>
                        {idx < TIMELINE_STEPS.length - 1 && (
                          <div
                            className={`h-6 w-0.5 ${
                              isCompleted && idx < currentIdx
                                ? "bg-green-500"
                                : "bg-muted"
                            }`}
                          />
                        )}
                      </div>
                      <div className={isCurrent ? "font-medium" : ""}>
                        <p className="text-sm">{step.label}</p>
                        {isCurrent && (application.submitted_at as string | null) && (
                          <p className="text-xs text-muted-foreground">
                            {relativeDate(application.submitted_at as string)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Failed step */}
                {isFailed && (
                  <div className="flex items-start gap-3">
                    <div className="flex size-8 items-center justify-center rounded-full border-2 border-red-500 bg-red-50 dark:bg-red-900/20">
                      <XCircle className="size-4 text-red-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-red-600">Failed</p>
                      {(application.error_message as string | null) && (
                        <p className="text-xs text-red-500">
                          {application.error_message as string}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Withdrawn step */}
                {isWithdrawn && (
                  <div className="flex items-start gap-3">
                    <div className="flex size-8 items-center justify-center rounded-full border-2 border-yellow-500 bg-yellow-50 dark:bg-yellow-900/20">
                      <AlertCircle className="size-4 text-yellow-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-yellow-600">
                        Withdrawn
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Error details */}
          {isFailed && application.error_message && (
            <Card className="border-red-200 dark:border-red-900/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-600">
                  <AlertCircle className="size-5" />
                  Error Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap rounded-md bg-red-50 p-3 font-mono text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
                  {application.error_message as string}
                </pre>
                {application.ats_response != null && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      ATS Response
                    </p>
                    <pre className="whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs">
                      {typeof application.ats_response === "string"
                        ? (application.ats_response as string)
                        : JSON.stringify(application.ats_response, null, 2)}
                    </pre>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Application Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge
                  className={`capitalize ${STATUS_COLORS[application.status as string] ?? ""}`}
                >
                  {application.status as string}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Method</span>
                <span>
                  {METHOD_LABELS[application.method as string] ??
                    (application.method as string)}
                </span>
              </div>
              {(application.submitted_at as string | null) && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Submitted</span>
                  <span>
                    {relativeDate(application.submitted_at as string)}
                  </span>
                </div>
              )}
              {application.time_to_submit_ms != null && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Time to Submit</span>
                  <span>
                    {formatDuration(application.time_to_submit_ms as number)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created</span>
                <span>
                  {relativeDate(application.created_at as string)}
                </span>
              </div>
              {(company?.ats_platform as string | null) && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ATS</span>
                  <span className="capitalize">
                    {company?.ats_platform as string}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Job info */}
          {job && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Job Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Title</span>
                  <span className="text-right">{job.title as string}</span>
                </div>
                {(job.location as string | null) && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Location</span>
                    <span>{job.location as string}</span>
                  </div>
                )}
                {(job.remote_type as string) !== "unknown" && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Remote</span>
                    <span className="capitalize">
                      {job.remote_type as string}
                    </span>
                  </div>
                )}
                {(job.apply_url as string | null) && (
                  <a
                    href={job.apply_url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                  >
                    <ExternalLink className="size-3" />
                    View on company site
                  </a>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
