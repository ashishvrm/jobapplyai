"use client";

import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ApplicationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16">
      <AlertCircle className="size-10 text-destructive" />
      <div className="text-center">
        <h2 className="text-lg font-semibold">Failed to load applications</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {error.message ?? "An unexpected error occurred"}
        </p>
      </div>
      <Button variant="outline" onClick={reset} className="gap-1.5">
        <RefreshCw className="size-4" />
        Try Again
      </Button>
    </div>
  );
}
