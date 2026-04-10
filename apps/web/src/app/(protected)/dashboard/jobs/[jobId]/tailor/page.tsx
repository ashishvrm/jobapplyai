"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Check,
  Loader2,
  RefreshCw,
  AlertCircle,
  Download,
} from "lucide-react";
import Link from "next/link";

interface ParsedResume {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  experience: {
    company: string;
    title: string;
    start_date: string;
    end_date: string | null;
    is_current: boolean;
    description: string;
    skills_used: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    field: string;
    graduation_year: number | null;
    gpa: number | null;
  }[];
  certifications: string[];
  links: Record<string, string | undefined>;
}

export default function TailorPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const jobId = params.jobId as string;
  const resumeId = searchParams.get("resume_id");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [baseResume, setBaseResume] = useState<ParsedResume | null>(null);
  const [tailoredResume, setTailoredResume] = useState<ParsedResume | null>(null);
  const [tailoredResumeId, setTailoredResumeId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Fetch base resume and generate/fetch tailored resume
  useEffect(() => {
    if (!resumeId) {
      setError("No resume selected. Go back and select a resume.");
      setLoading(false);
      return;
    }

    async function init() {
      setLoading(true);
      setError(null);

      // Fetch base resume
      const { data: resume, error: resumeErr } = await supabase
        .from("resumes")
        .select("parsed_data")
        .eq("id", resumeId!)
        .single();

      if (resumeErr || !resume?.parsed_data) {
        setError("Could not load base resume");
        setLoading(false);
        return;
      }
      setBaseResume(resume.parsed_data as unknown as ParsedResume);

      // Call tailor API
      try {
        const res = await fetch("/api/jobs/tailor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ job_id: jobId, resume_id: resumeId }),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error ?? "Tailoring failed");
          setLoading(false);
          return;
        }

        setTailoredResumeId(data.tailored_resume_id);
        setTailoredResume(data.content_json as ParsedResume);
      } catch {
        setError("Network error. Please try again.");
      }
      setLoading(false);
    }

    init();
  }, [jobId, resumeId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleRegenerate() {
    if (!resumeId) return;
    setLoading(true);
    setError(null);
    setTailoredResume(null);
    setApproved(false);
    setReviewed(false);

    // Delete existing tailored resume to force regeneration
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("tailored_resumes")
        .delete()
        .eq("user_id", user.id)
        .eq("job_id", jobId);
    }

    try {
      const res = await fetch("/api/jobs/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, resume_id: resumeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Regeneration failed");
      } else {
        setTailoredResumeId(data.tailored_resume_id);
        setTailoredResume(data.content_json as ParsedResume);
      }
    } catch {
      setError("Network error");
    }
    setLoading(false);
  }

  async function handleApproveAndApply() {
    if (!tailoredResumeId) return;
    setApproving(true);
    setApplyResult(null);

    // Approve
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setApproving(false);
      return;
    }

    await supabase
      .from("tailored_resumes")
      .update({
        user_approved: true,
        approved_at: new Date().toISOString(),
      })
      .eq("id", tailoredResumeId);

    setApproved(true);
    setApproving(false);

    // Fetch job to check ATS platform
    const { data: job } = await supabase
      .from("jobs")
      .select("company_id, companies(ats_platform)")
      .eq("id", jobId)
      .single();

    const atsPlatform = (job as Record<string, unknown>)?.companies as
      | Record<string, unknown>
      | undefined;
    const platform = atsPlatform?.ats_platform as string | null;

    if (platform === "greenhouse" || platform === "lever") {
      // Direct API apply
      setApplying(true);
      try {
        const res = await fetch("/api/apply/direct", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: user.id,
            job_id: jobId,
            tailored_resume_id: tailoredResumeId,
          }),
        });
        const data = await res.json();
        setApplyResult({
          success: res.ok,
          message: res.ok
            ? "Application submitted successfully!"
            : data.error ?? "Application failed",
        });
      } catch {
        setApplyResult({
          success: false,
          message: "Network error during application",
        });
      }
      setApplying(false);
    } else {
      // Non-API ATS — show manual/extension message
      setApplyResult({
        success: true,
        message:
          "Resume approved! Use the Chrome Extension or apply manually on the company site.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href={`/dashboard/jobs/${jobId}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to job
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Resume Tailoring Review</h1>
          <p className="text-sm text-muted-foreground">
            Compare your original resume with the AI-tailored version
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRegenerate}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className="size-3.5" />
            Regenerate
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {tailoredResume ? "Loading..." : "AI is tailoring your resume..."}
          </p>
        </div>
      ) : baseResume && tailoredResume ? (
        <>
          {/* Side by side comparison */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Base resume */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Original Resume</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <ResumePreview resume={baseResume} />
              </CardContent>
            </Card>

            {/* Tailored resume */}
            <Card className="border-primary/30">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Tailored Resume</CardTitle>
                  <Badge variant="secondary" className="text-xs">
                    AI Generated
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <ResumePreview
                  resume={tailoredResume}
                  baseResume={baseResume}
                  highlightDiffs
                />
              </CardContent>
            </Card>
          </div>

          {/* Review acknowledgment + Apply */}
          <Separator />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
                className="size-4 rounded border-input"
              />
              I have reviewed the tailored resume and confirm it is accurate
            </label>
            <Button
              onClick={handleApproveAndApply}
              disabled={!reviewed || approving || applying || approved}
              className="gap-1.5"
            >
              {approving || applying ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {approving ? "Approving..." : "Applying..."}
                </>
              ) : approved ? (
                <>
                  <Check className="size-4" />
                  Approved
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  Approve & Apply
                </>
              )}
            </Button>
          </div>

          {applyResult && (
            <div
              className={`rounded-md px-3 py-2 text-sm ${
                applyResult.success
                  ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                  : "bg-destructive/10 text-destructive"
              }`}
            >
              {applyResult.message}
            </div>
          )}

          {/* PDF Download */}
          {tailoredResumeId && (
            <Button
              variant="outline"
              size="sm"
              disabled={downloadingPdf}
              className="gap-1.5"
              onClick={async () => {
                setDownloadingPdf(true);
                try {
                  const res = await fetch("/api/resume/pdf", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tailored_resume_id: tailoredResumeId }),
                  });
                  const data = await res.json();
                  if (res.ok && data.url) {
                    const a = document.createElement("a");
                    a.href = data.url;
                    a.download = "tailored-resume.pdf";
                    a.click();
                  }
                } catch {
                  // ignore
                }
                setDownloadingPdf(false);
              }}
            >
              {downloadingPdf ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              Download PDF
            </Button>
          )}
        </>
      ) : null}
    </div>
  );
}

// Resume preview sub-component
function ResumePreview({
  resume,
  baseResume,
  highlightDiffs,
}: {
  resume: ParsedResume;
  baseResume?: ParsedResume;
  highlightDiffs?: boolean;
}) {
  const hl = (value: string, base?: string) =>
    highlightDiffs && base && value.trim() !== base.trim()
      ? "rounded bg-yellow-100 px-0.5 dark:bg-yellow-900/30"
      : "";

  return (
    <div className="space-y-3">
      {/* Header */}
      <div>
        <p className="font-semibold">{resume.full_name}</p>
        <p className="text-xs text-muted-foreground">
          {resume.email} {resume.phone && `| ${resume.phone}`}
          {resume.location && ` | ${resume.location}`}
        </p>
      </div>

      {/* Summary */}
      {resume.summary && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Summary
          </p>
          <p
            className={`text-xs leading-relaxed ${hl(resume.summary, baseResume?.summary)}`}
          >
            {resume.summary}
          </p>
        </div>
      )}

      {/* Skills */}
      {resume.skills?.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Skills
          </p>
          <div className="flex flex-wrap gap-1">
            {resume.skills.map((s, i) => {
              const isNew =
                highlightDiffs &&
                baseResume &&
                !baseResume.skills.includes(s);
              return (
                <Badge
                  key={i}
                  variant="secondary"
                  className={`text-xs ${isNew ? "bg-yellow-100 dark:bg-yellow-900/30" : ""}`}
                >
                  {s}
                </Badge>
              );
            })}
          </div>
        </div>
      )}

      {/* Experience */}
      {resume.experience?.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Experience
          </p>
          <div className="space-y-2">
            {resume.experience.map((exp, i) => {
              const baseExp = baseResume?.experience?.[i];
              return (
                <div key={i} className="border-l-2 border-muted pl-2">
                  <p className="font-medium text-xs">
                    {exp.title} @ {exp.company}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {exp.start_date} – {exp.end_date ?? "Present"}
                  </p>
                  <p
                    className={`mt-0.5 text-xs leading-relaxed ${hl(exp.description, baseExp?.description)}`}
                  >
                    {exp.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Education */}
      {resume.education?.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
            Education
          </p>
          {resume.education.map((edu, i) => (
            <p key={i} className="text-xs">
              {edu.degree} in {edu.field} — {edu.institution}
              {edu.graduation_year && ` (${edu.graduation_year})`}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
