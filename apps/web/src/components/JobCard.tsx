import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  MapPin,
  Clock,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { relativeDate, formatSalary, scoreBadgeClasses } from "@/lib/format";

interface JobCardProps {
  id: string;
  title: string;
  company_name: string;
  company_logo: string | null;
  location: string | null;
  remote_type: string;
  seniority_level: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  posted_at: string | null;
  // Score data (optional — only if user has scored this job)
  score?: {
    overall_score: number;
    matched_skills: string[];
    missing_skills: string[];
  } | null;
}

const REMOTE_LABELS: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
  unknown: "",
};

export function JobCard({
  id,
  title,
  company_name,
  company_logo,
  location,
  remote_type,
  seniority_level,
  salary_min,
  salary_max,
  salary_currency,
  posted_at,
  score,
}: JobCardProps) {
  const salary = formatSalary(salary_min, salary_max, salary_currency);
  const remoteLabel = REMOTE_LABELS[remote_type] || "";
  const initials = company_name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-4">
        <div className="flex gap-3">
          {/* Company logo */}
          <Avatar className="size-10 shrink-0 rounded-lg">
            {company_logo && <AvatarImage src={company_logo} alt={company_name} />}
            <AvatarFallback className="rounded-lg text-xs">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            {/* Title + Score */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/dashboard/jobs/${id}`}
                  className="font-semibold leading-tight hover:underline"
                >
                  {title}
                </Link>
                <p className="text-sm text-muted-foreground">{company_name}</p>
              </div>
              {score && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${scoreBadgeClasses(score.overall_score)}`}
                >
                  {Math.round(score.overall_score)}% Match
                </span>
              )}
            </div>

            {/* Meta row */}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {location && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3" />
                  {location}
                </span>
              )}
              {remoteLabel && (
                <Badge variant="secondary" className="text-xs">
                  {remoteLabel}
                </Badge>
              )}
              {seniority_level && seniority_level !== "unknown" && (
                <Badge variant="outline" className="text-xs capitalize">
                  {seniority_level}
                </Badge>
              )}
              {salary && (
                <span className="font-medium text-foreground">{salary}</span>
              )}
              {posted_at && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3" />
                  {relativeDate(posted_at)}
                </span>
              )}
            </div>

            {/* Skills preview */}
            {score && (score.matched_skills.length > 0 || score.missing_skills.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {score.matched_skills.slice(0, 3).map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-0.5 rounded-full bg-green-50 px-1.5 py-0.5 text-xs text-green-700 dark:bg-green-900/20 dark:text-green-400"
                  >
                    <CheckCircle2 className="size-2.5" />
                    {s}
                  </span>
                ))}
                {score.missing_skills.slice(0, 2).map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-1.5 py-0.5 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-400"
                  >
                    <XCircle className="size-2.5" />
                    {s}
                  </span>
                ))}
              </div>
            )}

            {/* Action */}
            <div className="mt-3">
              <Button variant="outline" size="sm" className="gap-1">
                <Link
                  href={`/dashboard/jobs/${id}`}
                  className="flex items-center gap-1"
                >
                  View & Apply
                  <ArrowRight className="size-3" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
