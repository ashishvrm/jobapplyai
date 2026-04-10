"use client";

import { useEffect, useState, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import { MetricsSummary } from "@/components/MetricsSummary";
import {
  ApplicationCard,
  type ApplicationData,
} from "@/components/ApplicationCard";
import { ApplicationsTable } from "@/components/ApplicationsTable";
import { Loader2, LayoutGrid, Table2 } from "lucide-react";

const COLUMNS = [
  { id: "queued", label: "Queued", color: "border-gray-300" },
  { id: "submitting", label: "Submitting", color: "border-blue-300" },
  { id: "submitted", label: "Submitted", color: "border-green-300" },
  { id: "failed", label: "Failed", color: "border-red-300" },
  { id: "withdrawn", label: "Withdrawn", color: "border-yellow-300" },
] as const;

function KanbanColumn({
  id,
  label,
  color,
  items,
}: {
  id: string;
  label: string;
  color: string;
  items: ApplicationData[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[200px] w-64 shrink-0 flex-col rounded-lg border-t-2 bg-muted/30 ${color} ${
        isOver ? "ring-2 ring-primary/30" : ""
      }`}
    >
      <div className="flex items-center justify-between px-3 py-2">
        <h3 className="text-sm font-semibold capitalize">{label}</h3>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
          {items.length}
        </span>
      </div>
      <div className="flex-1 space-y-2 px-2 pb-2">
        <SortableContext
          items={items.map((a) => a.id)}
          strategy={verticalListSortingStrategy}
        >
          {items.map((app) => (
            <ApplicationCard key={app.id} app={app} />
          ))}
        </SortableContext>
        {items.length === 0 && (
          <div className="flex h-20 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    fetch("/api/applications")
      .then((res) => res.json())
      .then((data) => {
        setApplications(data.applications ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setActiveId(null);
      const { active, over } = event;
      if (!over) return;

      const appId = active.id as string;
      const newStatus = over.id as string;

      // Check if dropped on a column (not another card)
      const validStatuses: string[] = COLUMNS.map((c) => c.id);
      if (!validStatuses.includes(newStatus)) return;

      const app = applications.find((a) => a.id === appId);
      if (!app || app.status === newStatus) return;

      // Optimistic update
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a))
      );

      // Persist
      try {
        const res = await fetch(`/api/applications/${appId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) {
          // Revert on failure
          setApplications((prev) =>
            prev.map((a) =>
              a.id === appId ? { ...a, status: app.status } : a
            )
          );
        }
      } catch {
        // Revert on error
        setApplications((prev) =>
          prev.map((a) =>
            a.id === appId ? { ...a, status: app.status } : a
          )
        );
      }
    },
    [applications]
  );

  const activeApp = activeId
    ? applications.find((a) => a.id === activeId) ?? null
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Applications</h1>
          <p className="text-sm text-muted-foreground">
            Track and manage your job applications
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border p-0.5">
          <Button
            variant={view === "kanban" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("kanban")}
            className="gap-1.5"
          >
            <LayoutGrid className="size-4" />
            Kanban
          </Button>
          <Button
            variant={view === "table" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("table")}
            className="gap-1.5"
          >
            <Table2 className="size-4" />
            Table
          </Button>
        </div>
      </div>

      <MetricsSummary />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : view === "kanban" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-4">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                label={col.label}
                color={col.color}
                items={applications.filter((a) => a.status === col.id)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeApp ? <ApplicationCard app={activeApp} /> : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <ApplicationsTable applications={applications} />
      )}
    </div>
  );
}
