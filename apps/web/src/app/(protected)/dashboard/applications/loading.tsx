import { MetricsSkeleton } from "@/components/PageSkeleton";

export default function ApplicationsLoading() {
  return (
    <div className="space-y-6">
      <div>
        <div className="h-7 w-40 animate-pulse rounded bg-muted" />
        <div className="mt-1 h-4 w-64 animate-pulse rounded bg-muted" />
      </div>
      <MetricsSkeleton />
      <div className="flex gap-4 overflow-x-auto pb-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex min-h-[200px] w-64 shrink-0 flex-col rounded-lg border-t-2 border-muted bg-muted/30"
          >
            <div className="px-3 py-2">
              <div className="h-4 w-20 animate-pulse rounded bg-muted" />
            </div>
            <div className="flex-1 space-y-2 px-2 pb-2">
              {Array.from({ length: 2 }).map((_, j) => (
                <div
                  key={j}
                  className="h-24 animate-pulse rounded-md bg-muted/50"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
