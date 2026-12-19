"use client";

/**
 * The way back, on screen: "Moved to Review · Undo", "Added to To do · Undo".
 *
 * This used to draw its own strip at the foot of the board, a second toast
 * system beside the app's. It now hands each act to the one toast system
 * (primitives/toast.tsx), keyed so a newer act replaces the older one in
 * place. The strip's time and the record's lifetime stay with useTasksUndo:
 * hovering or focusing the toast holds both, and Cmd/Ctrl+Z keeps working
 * after it has gone because the workspace's own key map handles it.
 *
 * Ticking a task never makes a toast (the tick and the row say it, and the
 * completion moment says the rest), so "done" acts are recorded for Ctrl Z
 * but not shown.
 */

import { useEffect } from "react";
import { useToast } from "@/components/primitives/toast";
import { useSurface } from "./surface";

const KEY = "tasks-undo";

function shortTitle(title: string): string {
  if (title.length <= 42) return title;
  const words = title.slice(0, 42).split(" ");
  words.pop();
  return `${words.join(" ")}…`;
}

export function UndoToast() {
  const surface = useSurface();
  const { toast, dismiss } = useToast();
  const { showing, undo, hold, release, clear } = surface.undo;
  const columnOf = surface.columnOf;

  useEffect(() => {
    if (!showing || showing.kind === "done") {
      dismiss(KEY);
      return;
    }
    const column = columnOf(showing.toLane)?.name ?? "another column";
    toast(showing.kind === "add" ? `Added to ${column}` : `Moved to ${column}`, {
      key: KEY,
      kind: "saved",
      body: shortTitle(showing.title),
      undo: true,
      undoKeyHandled: true,
      action: { label: "Undo", onClick: undo, keep: true },
      onPause: hold,
      onResume: release,
      onLeave: clear,
    });
    // The act is the trigger; the callbacks are stable for its life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);

  useEffect(() => () => dismiss(KEY), [dismiss]);

  return null;
}
