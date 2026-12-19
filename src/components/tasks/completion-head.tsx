"use client";

/**
 * The Tasks header's completion moment: the scope is the whole project, or
 * the filtered view while filters are on. The mark heads the page as a
 * progress ring; when the last task in the scope is ticked, the dot flies in
 * from that tick, the headline says what is done, the sub-line says when and
 * who, and one next step appears. Unticking reopens it.
 *
 * Driven by the reusable primitive in components/moments. Ticking never makes
 * a toast; the moment is the confirmation.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useRoomTools } from "@/components/app/room/room-tools-context";
import { useAddTask } from "@/components/app/add-task/add-task-context";
import { useActiveWorkspace } from "@/lib/domain-context";
import { lastDoneAt, momentCopy, type MomentScope } from "@/components/moments/completion-moment-model";
import { prefersReduced, trackTickOrigin, useCompletionMoment } from "@/components/moments/completion-moment";
import { useSurface } from "./surface";

export function useTasksMoment(projectName: string) {
  const surface = useSurface();
  const tools = useRoomTools();
  const workspace = useActiveWorkspace();
  const addTask = useAddTask();
  const scope: MomentScope = surface.filtering ? "view" : "project";
  const tasks = scope === "view" ? surface.visible : surface.all;
  const filterKey = [tools.query.trim(), tools.owner, tools.priority, tools.label, tools.due, tools.column].join("|");
  const scopeKey = `${workspace?.id ?? "project"}:${scope === "view" ? `view:${filterKey}` : "project"}`;
  const isDone = surface.isDone;
  const snapshot = useMemo(
    () => ({ scopeKey, tasks: tasks.map((t) => ({ id: t.id, done: isDone(t) })) }),
    [scopeKey, tasks, isDone],
  );
  const [said, setSaid] = useState("");
  const sayRef = useRef<(live: boolean) => void>(() => {});

  useEffect(() => trackTickOrigin(), []);

  const moment = useCompletionMoment({ snapshot, onDone: (live) => sayRef.current(live) });
  const total = tasks.length;
  const doneN = snapshot.tasks.filter((t) => t.done).length;
  const [now] = useState(() => new Date());
  const copy = momentCopy({
    scope,
    projectName,
    total,
    at: moment.live ? new Date() : lastDoneAt(tasks.map((t) => t.completedAt)),
    now: moment.live ? new Date() : now,
    live: moment.live,
  });

  useEffect(() => {
    sayRef.current = (live) => {
      if (!live) return;
      setSaid("");
      window.setTimeout(() => setSaid(copy.say), 60);
    };
  });

  const next = () => {
    if (scope === "view") {
      tools.clearFilters();
      tools.setQuery("");
      surface.setStuckOnly(false);
    } else addTask.openDialog();
  };

  return {
    phase: moment.phase,
    live: moment.live,
    clock: moment.clock,
    copy,
    next,
    said,
    fraction: total ? doneN / total : 0,
    label: `${doneN} of ${total} tasks done`,
    reduced: prefersReduced,
    markRef: moment.markRef,
  };
}
