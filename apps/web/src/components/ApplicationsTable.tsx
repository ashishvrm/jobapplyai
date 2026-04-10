"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ExternalLink,
  FileText,
} from "lucide-react";
import { relativeDate, formatDuration } from "@/lib/format";
import type { ApplicationData } from "./ApplicationCard";

const PAGE_SIZE = 20;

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

interface ApplicationsTableProps {
  applications: ApplicationData[];
}

type SortField = "status" | "submitted_at";
type SortDir = "asc" | "desc";

export function ApplicationsTable({ applications }: ApplicationsTableProps) {
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("submitted_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const filtered = useMemo(() => {
    let result = applications;
    if (filterStatus !== "all") {
      result = result.filter((a) => a.status === filterStatus);
    }
    return result;
  }, [applications, filterStatus]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === "status") {
        cmp = a.status.localeCompare(b.status);
      } else {
        const aTime = a.submitted_at ?? a.created_at;
        const bTime = b.submitted_at ?? b.created_at;
        cmp = aTime.localeCompare(bTime);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
    setPage(1);
  }

  return (
    <div>
      {/* Filter */}
      <div className="mb-3 flex items-center gap-2">
        <label className="text-sm text-muted-foreground">Status:</label>
        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
        >
          <option value="all">All</option>
          <option value="queued">Queued</option>
          <option value="submitting">Submitting</option>
          <option value="submitted">Submitted</option>
          <option value="failed">Failed</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
        <span className="ml-auto text-xs text-muted-foreground">
          {filtered.length} application{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Company</th>
              <th className="px-3 py-2 text-left font-medium">Job Title</th>
              <th className="px-3 py-2 text-left font-medium">
                <button
                  onClick={() => toggleSort("status")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  Status
                  <ArrowUpDown className="size-3" />
                </button>
              </th>
              <th className="px-3 py-2 text-left font-medium">Method</th>
              <th className="px-3 py-2 text-left font-medium">
                <button
                  onClick={() => toggleSort("submitted_at")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  Submitted
                  <ArrowUpDown className="size-3" />
                </button>
              </th>
              <th className="px-3 py-2 text-left font-medium">Time</th>
              <th className="px-3 py-2 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  No applications found
                </td>
              </tr>
            ) : (
              paginated.map((app) => {
                const company = app.jobs?.companies;
                const companyName = company?.name ?? "Unknown";
                const companyLogo = company?.logo_url ?? null;
                return (
                  <tr key={app.id} className="border-b last:border-b-0">
                    <td className="px-3 py-2">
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
                        <span className="truncate">{companyName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/dashboard/applications/${app.id}`}
                        className="hover:underline"
                      >
                        {app.jobs?.title ?? "Unknown"}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        className={`text-[10px] capitalize ${STATUS_COLORS[app.status] ?? ""}`}
                      >
                        {app.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {METHOD_LABELS[app.method] ?? app.method}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {relativeDate(app.submitted_at ?? app.created_at)}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {formatDuration(app.time_to_submit_ms)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {app.jobs?.id && (
                          <Link
                            href={`/dashboard/jobs/${app.jobs.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            <ExternalLink className="size-3.5" />
                          </Link>
                        )}
                        {app.tailored_resumes?.id && (
                          <Link
                            href={`/dashboard/jobs/${app.job_id}/tailor?resume_id=${app.tailored_resumes.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            <FileText className="size-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="gap-1"
          >
            <ChevronLeft className="size-4" />
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="gap-1"
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
