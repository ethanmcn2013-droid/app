"use client";

/**
 * The large rung of the board ladder. When the last task in the project is
 * done, the header's mark becomes whole and this calm bar appears under it:
 * "You've done it. Every task in this project is complete." Owners get the
 * one action, Complete project. Nothing closes by itself, and unticking any
 * task takes the bar away again.
 *
 * It replaces the old "archive a finished project" dialog: completion, not
 * archive, is now the offer for a finished project.
 */

import { useEffect, useMemo, useRef } from "react";
import { completionEligibility } from "@/lib/projects/completion-eligibility";
import { EASE, prefersReduced } from "@/components/moments/completion-moment";
import { useSurface } from "./surface";
import { Button } from "./ui";
import styles from "./finished-bar.module.css";

/** The header's mark closes first; the bar follows inside the 900 ms budget. */
const BAR_DELAY_MS = 540;

export function useProjectEligibility() {
  const surface = useSurface();
  const { all, isDone } = surface;
  return useMemo(
    () =>
      completionEligibility(
        all.flatMap((task) => [
          { id: task.id, done: isDone(task), milestone: task.schedule.kind === "milestone" },
          ...task.subtasks.map((sub) => ({ id: sub.id, parentId: task.id, done: sub.completed })),
        ]),
      ),
    [all, isDone],
  );
}

export function FinishedBar({
  onComplete,
  pending = false,
  error = null,
}: {
  onComplete?: () => void;
  pending?: boolean;
  error?: string | null;
}) {
  const surface = useSurface();
  const eligibility = useProjectEligibility();
  const ref = useRef<HTMLDivElement | null>(null);
  const shown = eligibility.eligible && !surface.readOnly;
  const canComplete = shown && surface.canManage && Boolean(onComplete);

  useEffect(() => {
    if (!shown || !ref.current || prefersReduced()) return;
    const animation = ref.current.animate(
      [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
      { duration: 360, delay: BAR_DELAY_MS, easing: EASE, fill: "backwards" },
    );
    const land = (e: Event) => {
      if (e instanceof KeyboardEvent && ["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      try { animation.finish(); } catch { /* already done */ }
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("keydown", land, opts);
    window.addEventListener("pointerdown", land, opts);
    return () => {
      window.removeEventListener("keydown", land, opts);
      window.removeEventListener("pointerdown", land, opts);
    };
  }, [shown]);

  if (!shown) return null;
  return (
    <div ref={ref} className={styles.bar} role="region" aria-label="Every task is complete" data-finished-bar="">
      <p className={styles.words} aria-live="polite">
        <strong>You’ve done it.</strong> <span>Every task in this project is complete.</span>
      </p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {canComplete ? (
        <Button onClick={onComplete} disabled={pending} data-act="complete-project">
          {pending ? "Completing…" : "Complete project"}
        </Button>
      ) : surface.canManage ? null : (
        <p className={styles.note}>An owner can complete the project.</p>
      )}
    </div>
  );
}
