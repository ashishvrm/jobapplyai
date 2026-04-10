"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, ExternalLink, FileText, GripVertical } from "lucide-react";
import { relativeDate, formatDuration } from "@/lib/format";

export interface ApplicationData {
  id: string;
  job_id: string;
  status: string;
  method: string;
  submitted_at: string | null;
  time_to_submit_ms: number | null;
  error_message: string | null;
  created_at: string;
  jobs: {
    id: string;
    title: string;
    location: string | null;
    remote_type: string;
    apply_url: string | null;
    companies: {
      name: string;
      logo_url: string | null;
      ats_platform: string | null;
    } | null;
  } | null;
  tailored_resumes: {
    id: string;
  } | null;
}

const METHOD_LABELS: Record<string, string> = {
  direct_api: "Direct API",
  extension: "Extension",
  manual: "Manual",
};

export function ApplicationCard({ app }: { app: ApplicationData }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: app.id, data: { status: app.status } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const company = app.jobs?.companies;
  const companyName = company?.name ?? "Unknown";
  const companyLogo = company?.logo_url ?? null;
  const jobTitle = app.jobs?.title ?? "Unknown Job";
  const methodLabel = METHOD_LABELS[app.method] ?? app.method;

  return (
    <div ref={setNodeRef} style={style}>
      <Card className="cursor-grab active:cursor-grabbing">
        <CardContent className="p-3">
          <div className="flex items-start gap-2">
            <div
              className="mt-1 cursor-grab text-muted-foreground"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="size-3.5" />
            </div>

            <div className="min-w-0 flex-1">
              {/* Company + Logo */}
              <div className="flex items-center gap-2">
                <div className="relative flex size-6 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold">
                  {companyLogo ? (
                    <Image
                      src={companyLogo}
                      alt={companyName}
                      fill
                      className="rounded object-cover"
                      unoptimized
                    />
                  ) : (
                    companyName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {companyName}
                </span>
              </div>

              {/* Job title */}
              <Link
                href={`/dashboard/applications/${app.id}`}
                className="mt-1 block text-sm font-medium hover:underline"
              >
                {jobTitle}
              </Link>

              {/* Method badge */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  {methodLabel}
                </Badge>
                {app.error_message && (
                  <Badge
                    variant="outline"
                    className="border-red-200 text-[10px] text-red-600"
                  >
                    Error
                  </Badge>
                )}
              </div>

              {/* Time info */}
              <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                {app.submitted_at && (
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" />
                    {relativeDate(app.submitted_at)}
                  </span>
                )}
                {app.time_to_submit_ms != null && (
                  <span>{formatDuration(app.time_to_submit_ms)}</span>
                )}
              </div>

              {/* Links */}
              <div className="mt-2 flex items-center gap-2">
                {app.jobs?.id && (
                  <Link
                    href={`/dashboard/jobs/${app.jobs.id}`}
                    className="text-[11px] text-blue-600 hover:underline"
                  >
                    <ExternalLink className="mr-0.5 inline size-3" />
                    Job
                  </Link>
                )}
                {app.tailored_resumes?.id && (
                  <Link
                    href={`/dashboard/jobs/${app.job_id}/tailor?resume_id=${app.tailored_resumes.id}`}
                    className="text-[11px] text-blue-600 hover:underline"
                  >
                    <FileText className="mr-0.5 inline size-3" />
                    Resume
                  </Link>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
