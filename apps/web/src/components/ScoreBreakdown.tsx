import { cn } from "@/lib/utils";
import { scoreBgColor, scoreColor } from "@/lib/format";

interface ScoreBreakdownProps {
  overall_score: number;
  semantic_score: number;
  skills_score: number;
  seniority_score: number;
  location_score: number;
  salary_score: number;
  score_explanation?: string | null;
}

const BREAKDOWN_ITEMS = [
  { key: "semantic_score", label: "Semantic Match", weight: 0.35 },
  { key: "skills_score", label: "Skills Match", weight: 0.30 },
  { key: "seniority_score", label: "Seniority", weight: 0.15 },
  { key: "location_score", label: "Location", weight: 0.10 },
  { key: "salary_score", label: "Salary", weight: 0.10 },
] as const;

export function ScoreBreakdown({
  overall_score,
  semantic_score,
  skills_score,
  seniority_score,
  location_score,
  salary_score,
  score_explanation,
}: ScoreBreakdownProps) {
  const scores: Record<string, number> = {
    semantic_score,
    skills_score,
    seniority_score,
    location_score,
    salary_score,
  };

  const roundedOverall = Math.round(overall_score);

  return (
    <div className="space-y-4">
      {/* Circular overall score */}
      <div className="flex items-center gap-4">
        <div className="relative flex size-20 shrink-0 items-center justify-center">
          <svg className="size-20 -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-muted/50"
            />
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${(roundedOverall / 100) * 213.6} 213.6`}
              className={cn(
                "transition-all duration-500",
                scoreBgColor(roundedOverall).replace("bg-", "text-")
              )}
              stroke="currentColor"
            />
          </svg>
          <span
            className={cn(
              "absolute text-lg font-bold",
              scoreColor(roundedOverall)
            )}
          >
            {roundedOverall}%
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold">AI Fit Score</p>
          {score_explanation && (
            <p className="mt-1 text-xs text-muted-foreground">
              {score_explanation}
            </p>
          )}
        </div>
      </div>

      {/* Breakdown bars */}
      <div className="space-y-2.5">
        {BREAKDOWN_ITEMS.map((item) => {
          const raw = scores[item.key] ?? 0;
          const pct = Math.round(raw * 100);
          return (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {item.label}{" "}
                  <span className="text-muted-foreground/60">
                    ({Math.round(item.weight * 100)}%)
                  </span>
                </span>
                <span className={cn("font-medium", scoreColor(pct))}>
                  {pct}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    scoreBgColor(pct)
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
