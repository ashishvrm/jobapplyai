"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { formatDuration } from "@/lib/format";
import {
  BarChart3,
  CheckCircle2,
  XCircle,
  Percent,
  Clock,
  CalendarDays,
} from "lucide-react";

interface Metrics {
  total: number;
  submitted: number;
  failed: number;
  success_rate: number;
  avg_time_ms: number | null;
  this_week: number;
}

export function MetricsSummary() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  useEffect(() => {
    fetch("/api/applications/metrics")
      .then((res) => res.json())
      .then(setMetrics)
      .catch(() => {});
  }, []);

  if (!metrics) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="h-16 animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const items = [
    {
      label: "Total Applications",
      value: metrics.total,
      icon: BarChart3,
      color: "text-blue-600",
    },
    {
      label: "Submitted",
      value: metrics.submitted,
      icon: CheckCircle2,
      color: "text-green-600",
    },
    {
      label: "Failed",
      value: metrics.failed,
      icon: XCircle,
      color: "text-red-500",
    },
    {
      label: "Success Rate",
      value: `${metrics.success_rate}%`,
      icon: Percent,
      color: "text-yellow-600",
    },
    {
      label: "Avg Time to Submit",
      value: formatDuration(metrics.avg_time_ms),
      icon: Clock,
      color: "text-purple-600",
    },
    {
      label: "This Week",
      value: metrics.this_week,
      icon: CalendarDays,
      color: "text-indigo-600",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <item.icon className={`size-4 ${item.color}`} />
              <span className="text-xs text-muted-foreground">{item.label}</span>
            </div>
            <p className="mt-1 text-2xl font-bold">{item.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
