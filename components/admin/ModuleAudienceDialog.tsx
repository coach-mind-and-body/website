"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ink = "oklch(0.20 0.015 50)";
const muted = "oklch(0.52 0.015 50)";
const gold = "oklch(0.72 0.12 75)";
const line = "oklch(0.90 0.015 80)";

type Mode = "publish" | "unlock";

function peopleLabel(count: number) {
  return count === 1 ? "1 person" : `${count} people`;
}

export function ModuleAudienceDialog({
  moduleId,
  mode,
  open,
  onOpenChange,
  onDone,
}: {
  moduleId: number | null;
  mode: Mode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (result: { moduleId: number; isPublished: boolean }) => void;
}) {
  const utils = trpc.useUtils();
  const audience = trpc.reclaimHub.adminModuleAudience.useQuery(
    { moduleId: moduleId ?? 0 },
    { enabled: open && moduleId != null, refetchOnWindowFocus: false },
  );
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [readyFor, setReadyFor] = useState<number | null>(null);

  useEffect(() => {
    if (!open) {
      setReadyFor(null);
      return;
    }
    if (!audience.data || audience.isFetching) return;
    if (readyFor === audience.data.moduleId) return;
    setSelected(new Set(audience.data.people.map((person) => person.userId)));
    setReadyFor(audience.data.moduleId);
  }, [open, audience.data, audience.isFetching, readyFor]);

  const publish = trpc.reclaimHub.adminPublishModule.useMutation({
    onSuccess: (result) => {
      const newly = result.insertedUserIds.length + result.revivedUserIds.length;
      if (mode === "publish") {
        toast.success(
          newly > 0
            ? `Published and unlocked for ${peopleLabel(newly)}.`
            : "Published. No one new was unlocked.",
        );
      } else {
        toast.success(newly > 0 ? `Unlocked for ${peopleLabel(newly)}.` : "No one new was unlocked.");
      }
      utils.reclaimHub.adminListModules.invalidate();
      utils.reclaimHub.adminModuleAudience.invalidate();
      utils.enrollment.adminProgramRoster.invalidate();
      onDone({ moduleId: result.moduleId, isPublished: result.isPublished });
    },
    onError: (error) => toast.error(error.message),
  });

  const people = audience.data?.people ?? [];
  const selectedCount = people.filter((person) => selected.has(person.userId)).length;
  const alreadyUnlocked = people.filter((person) => person.unlocked).length;
  const newIds = people
    .filter((person) => selected.has(person.userId) && !person.unlocked)
    .map((person) => person.userId);
  const waiting = open && (audience.isLoading || audience.isFetching || readyFor !== moduleId);

  function selectAll() {
    setSelected(new Set(people.map((person) => person.userId)));
  }

  function clearAll() {
    setSelected(new Set(people.filter((person) => person.unlocked).map((person) => person.userId)));
  }

  function toggle(userId: number, unlocked: boolean) {
    if (unlocked) return;
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  const confirmLabel =
    mode === "publish"
      ? newIds.length > 0
        ? `Publish for ${peopleLabel(newIds.length)}`
        : "Publish without unlocking"
      : `Unlock for ${peopleLabel(newIds.length)}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg max-h-[85vh] overflow-y-auto"
        style={{ background: "oklch(0.96 0.025 50)" }}
      >
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "'Cormorant Garamond', serif", color: ink }}>
            Who should get this module?
          </DialogTitle>
          <DialogDescription style={{ color: muted }}>
            {audience.data
              ? `${audience.data.title}. Everyone enrolled in this program is listed. People who already have it stay unlocked.`
              : "Everyone enrolled in this program is listed."}
          </DialogDescription>
        </DialogHeader>

        {audience.error ? (
          <p className="text-sm" style={{ color: "oklch(0.45 0.14 25)" }}>
            {audience.error.message}
          </p>
        ) : waiting ? (
          <p className="text-sm" style={{ color: muted }}>
            Loading people…
          </p>
        ) : people.length === 0 ? (
          <p className="text-sm" style={{ color: muted }}>
            No one is enrolled in this program yet.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold" style={{ color: ink }}>
                {selectedCount} of {people.length} selected
                {alreadyUnlocked > 0 ? ` · ${alreadyUnlocked} already unlocked` : ""}
              </p>
              <div className="flex gap-2">
                <button type="button" className="text-xs font-bold" style={{ color: gold }} onClick={selectAll}>
                  Select all
                </button>
                <button type="button" className="text-xs font-bold" style={{ color: muted }} onClick={clearAll}>
                  Clear all
                </button>
              </div>
            </div>
            <ul className="space-y-2 max-h-72 overflow-y-auto">
              {people.map((person) => (
                <li key={person.userId}>
                  <label
                    className="flex items-start gap-3 rounded-lg p-3"
                    style={{ background: "white", border: `1px solid ${line}` }}
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selected.has(person.userId)}
                      disabled={person.unlocked}
                      onChange={() => toggle(person.userId, person.unlocked)}
                    />
                    <span className="min-w-0">
                      <span className="font-semibold block" style={{ color: ink }}>
                        {person.name}
                      </span>
                      <span className="text-xs block break-all" style={{ color: muted }}>
                        {person.email}
                      </span>
                      {person.unlocked && (
                        <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "oklch(0.38 0.10 148)" }}>
                          Already unlocked
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            style={{ borderColor: line, color: "oklch(0.42 0.015 50)" }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={
              publish.isPending ||
              waiting ||
              !!audience.error ||
              moduleId == null ||
              (mode === "unlock" && newIds.length === 0)
            }
            onClick={() => {
              if (moduleId == null) return;
              publish.mutate({
                moduleId,
                userIds: newIds,
                publish: mode === "publish",
              });
            }}
            style={{ background: gold, color: "white" }}
          >
            {publish.isPending ? "Saving…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
