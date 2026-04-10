"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, BarChart3 } from "lucide-react";

export function ScoreButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleScore() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/jobs/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to compute score");
        return;
      }
      // Refresh page to show score
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button
        onClick={handleScore}
        disabled={loading}
        variant="outline"
        size="sm"
        className="gap-1.5"
      >
        {loading ? (
          <>
            <Loader2 className="size-3.5 animate-spin" />
            Computing...
          </>
        ) : (
          <>
            <BarChart3 className="size-3.5" />
            Compute Score
          </>
        )}
      </Button>
      {error && (
        <p className="mt-2 text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
