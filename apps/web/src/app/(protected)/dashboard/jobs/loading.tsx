import { JobCardSkeleton } from "@/components/PageSkeleton";

export default function JobsLoading() {
  return (
    <div className="flex gap-6">
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-20 animate-pulse rounded bg-muted" />
              <div className="h-8 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </aside>
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <div className="h-7 w-32 animate-pulse rounded bg-muted" />
          <div className="mt-1 h-4 w-48 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-10 animate-pulse rounded-md bg-muted" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <JobCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
