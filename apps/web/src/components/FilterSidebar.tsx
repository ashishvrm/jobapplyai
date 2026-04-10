"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { X } from "lucide-react";

const REMOTE_OPTIONS = [
  { value: "", label: "All" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];

const SENIORITY_OPTIONS = [
  { value: "intern", label: "Intern" },
  { value: "junior", label: "Junior" },
  { value: "mid", label: "Mid" },
  { value: "senior", label: "Senior" },
  { value: "staff", label: "Staff+" },
];

export function FilterSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentRemote = searchParams.get("remote") ?? "";
  const currentSeniority = searchParams.get("seniority") ?? "";
  const currentLocation = searchParams.get("location") ?? "";
  const currentSalaryMin = searchParams.get("salary_min") ?? "";

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    router.replace(`/dashboard/jobs?${params.toString()}`);
  }

  function clearAll() {
    const q = searchParams.get("q");
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    router.replace(`/dashboard/jobs?${params.toString()}`);
  }

  const hasFilters =
    currentRemote || currentSeniority || currentLocation || currentSalaryMin;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Filters</h3>
        {hasFilters && (
          <Button
            variant="ghost"
            size="xs"
            onClick={clearAll}
            className="gap-1 text-muted-foreground"
          >
            <X className="size-3" />
            Clear
          </Button>
        )}
      </div>

      <Separator />

      {/* Remote Type */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground">
          Work Type
        </Label>
        <div className="space-y-1">
          {REMOTE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateParam("remote", opt.value)}
              className={`block w-full rounded-md px-2 py-1 text-left text-sm transition-colors ${
                currentRemote === opt.value
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <Separator />

      {/* Seniority */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground">
          Seniority
        </Label>
        <div className="space-y-1">
          {SENIORITY_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={currentSeniority === opt.value}
                onChange={() =>
                  updateParam(
                    "seniority",
                    currentSeniority === opt.value ? "" : opt.value
                  )
                }
                className="size-3.5 rounded border-input"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      <Separator />

      {/* Location */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground">
          Location
        </Label>
        <Input
          type="text"
          placeholder="e.g. San Francisco"
          value={currentLocation}
          onChange={(e) => updateParam("location", e.target.value)}
          className="h-8 text-sm"
        />
      </div>

      <Separator />

      {/* Salary Min */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground">
          Min Salary (USD)
        </Label>
        <Input
          type="number"
          placeholder="e.g. 100000"
          value={currentSalaryMin}
          onChange={(e) => updateParam("salary_min", e.target.value)}
          className="h-8 text-sm"
        />
      </div>
    </div>
  );
}
