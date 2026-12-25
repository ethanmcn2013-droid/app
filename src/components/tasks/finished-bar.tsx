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
 *
 * When the last task is done here, in this visit, a small burst of rings and
 * dots lifts out of the tick that was pressed (or out of an element marked
 * data-confetti-origin, such as the end of a header progress bar). It never
 * plays on arrival at a finished board, under reduced motion, or with
 * ?burst=off. Everyone on the board gets it; only owners get the finale.
 */

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { completionEligibility } from "@/lib/projects/completion-eligibility";
import { EASE, MomentClock, prefersReduced, recentTickRect, trackTickOrigin } from "@/components/moments/completion-moment";
import { playConfetti } from "@/components/finale/confetti";
import { burstFrom, type Origin } from "@/components/finale/confetti-model";
import { useSurface } from "./surface";
import { Button } from "./ui";
import styles from "./finished-bar.module.css";

/** The header's mark closes first; the bar follows inside the 900 ms budget. */
const BAR_DELAY_MS = 540;

/**
 * A press this soon after Complete project came was meant for what stood there
 * before. Reopen project has the very same place, so a double click on it
 * would complete the project again.
 */
const TOO_SOON_MS = 700;

/** Where the last-task burst starts: an opted-in origin on screen (the board's progress bar), then the tick just pressed, then the bar. */
function burstOrigin(bar: HTMLElement | null): Origin | null {
  const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  // data-confetti-origin="end" starts from the right end, such as a progress bar's filled end.
  const el = document.querySelector<HTMLElement>("[data-confetti-origin]");
  const marked = el?.getBoundingClientRect();
  if (el && marked && marked.width + marked.height > 0 && marked.bottom > 0 && marked.top < window.innerHeight) {
    return el.dataset.confettiOrigin === "end" ? { x: marked.right, y: marked.top + marked.height / 2 } : centre(marked);
  }
  const tick = recentTickRect(2000);
  if (tick) return centre(tick);
  const box = bar?.getBoundingClientRect();
  return box && box.width > 0 ? { x: box.left + 40, y: box.top + box.height / 2 } : null;
}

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
  // null until the first render: arriving at a finished board is not an event. It follows the
  // tasks alone, so reopening a project (which only lifts read-only) is not one either.
  const wasEligible = useRef<boolean | null>(null);
  const cameAt = useRef(0);
  const complete = () => {
    if (performance.now() - cameAt.current >= TOO_SOON_MS) onComplete?.();
  };

  useLayoutEffect(() => {
    if (canComplete) cameAt.current = performance.now();
  }, [canComplete]);

  useEffect(() => trackTickOrigin(), []);

  useEffect(() => {
    const earned = wasEligible.current === false && eligibility.eligible && !surface.readOnly;
    wasEligible.current = eligibility.eligible;
    if (!earned || prefersReduced() || !burstFrom(window.location.search)) return;
    const origin = burstOrigin(ref.current);
    if (!origin) return;
    const burst = playConfetti({ kind: "burst", origin });
    const land = (e: Event) => {
      if (e instanceof KeyboardEvent && ["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      burst.land();
    };
    const opts = { capture: true, passive: true } as const;
    // The press that finished the last task is still bubbling; listen from the next frame.
    const raf = requestAnimationFrame(() => {
      window.addEventListener("keydown", land, opts);
      window.addEventListener("pointerdown", land, opts);
    });
    void burst.done.then(() => {
      window.removeEventListener("keydown", land, opts);
      window.removeEventListener("pointerdown", land, opts);
    });
    return () => {
      cancelAnimationFrame(raf);
      // The canvas goes with the bar: it never outlives the board or plays twice.
      burst.stop();
      window.removeEventListener("keydown", land, opts);
      window.removeEventListener("pointerdown", land, opts);
    };
  }, [eligibility.eligible, surface.readOnly]);

  useEffect(() => {
    if (!shown || !ref.current || prefersReduced()) return;
    // ?slow=N, as the moment clock reads it, so a film keeps the bar in time.
    const k = new MomentClock().k;
    const animation = ref.current.animate(
      [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
      { duration: 360 * k, delay: BAR_DELAY_MS * k, easing: EASE, fill: "backwards" },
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

  return (
    <>
      {/* A screen reader reads out a change to a status it already knows, not one that arrives
          with its words in it. So this is here before the bar is, and empty until then. */}
      <p className="sr-only" role="status" data-finished-status="">
        {shown ? "You’ve done it. Every task in this project is complete." : ""}
      </p>
      {shown ? (
        <div ref={ref} className={styles.bar} role="region" aria-label="Every task is complete" data-finished-bar="">
          <p className={styles.words}>
            <strong>You’ve done it.</strong> <span>Every task in this project is complete.</span>
          </p>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {canComplete ? (
            <Button onClick={complete} disabled={pending} data-act="complete-project">
              {pending ? "Completing…" : "Complete project"}
            </Button>
          ) : surface.canManage ? null : (
            <p className={styles.note}>An owner can complete the project.</p>
          )}
        </div>
      ) : null}
    </>
  );
}
