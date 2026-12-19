"use client";

/**
 * Plays the board's small and medium moments (see board-ladder-model.ts).
 *
 * Small, 360 ms: the card settles into the done column, its tick lands and
 * the column count rolls up one. Nothing else moves.
 * Medium, 560 ms: the count rolls by the batch, a quiet line says "6 done",
 * and a working column that has emptied closes its ring once.
 *
 * Any key, press or wheel lands every moment at once, reduced motion shows
 * each end state straight away, and an undo takes the moment back.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { EASE, MomentClock } from "@/components/moments/completion-moment";
import { batchWords, ladderStep, type LadderBatch, type Placement } from "./board-ladder-model";
import { useSurface } from "./surface";

const SMALL_MS = 360;
const MEDIUM_MS = 560;
/** How long the quiet "6 done" line stays before it fades. */
const LINE_MS = 2400;

export type LadderLine = { column: string; text: string; key: number };

export function useBoardLadder(root: RefObject<HTMLElement | null>, scopeKey: string) {
  const surface = useSurface();
  const [clock] = useState(() => new MomentClock());
  const before = useRef<{ scope: string; placement: Placement } | null>(null);
  const batch = useRef<LadderBatch | null>(null);
  const [line, setLine] = useState<LadderLine | null>(null);
  const lineTimer = useRef<number | null>(null);

  const doneKeys = useMemo(() => new Set(surface.columns.filter((c) => c.isDone).map((c) => c.key)), [surface.columns]);
  const placement = useMemo<Placement>(() => new Map(surface.all.map((t) => [t.id, t.status])), [surface.all]);
  const key = `${scopeKey}|${[...doneKeys].join(",")}|${surface.all.map((t) => `${t.id}:${t.status}`).join(",")}`;

  // Any key, press or wheel lands the moment at once.
  useEffect(() => {
    const land = (e: Event) => {
      if (e instanceof KeyboardEvent && ["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      clock.land();
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("keydown", land, opts);
    window.addEventListener("pointerdown", land, opts);
    window.addEventListener("wheel", land, opts);
    return () => {
      window.removeEventListener("keydown", land, opts);
      window.removeEventListener("pointerdown", land, opts);
      window.removeEventListener("wheel", land, opts);
      if (lineTimer.current) window.clearTimeout(lineTimer.current);
    };
  }, [clock]);

  useLayoutEffect(() => {
    const prev = before.current && before.current.scope === `${scopeKey}|${[...doneKeys].join(",")}` ? before.current.placement : null;
    before.current = { scope: `${scopeKey}|${[...doneKeys].join(",")}`, placement };
    const step = ladderStep({ before: prev, after: placement, doneKeys, batch: batch.current, now: Date.now() });
    batch.current = step.batch;
    const host = root.current;
    if (!host) return;

    // An undo: land whatever is playing and take the batch line back.
    if (step.left.length) {
      clock.land();
      if (!step.batch || step.batch.ids.length < 2) setLine(null);
      else setLine((current) => (current ? { ...current, text: batchWords(step.batch!.ids.length) } : current));
    }
    if (step.size === "none") {
      if (!step.batch) setLine(null);
      return;
    }

    clock.start();
    const find = (selector: string) => host.querySelector<HTMLElement>(selector);
    const lane = (column: string) => find(`[data-lane="${CSS.escape(column)}"]`);
    const play = (el: Element | null | undefined, frames: Keyframe[], ms: number, delay = 0) => {
      if (!el) return;
      clock.track(el.animate(frames, { duration: clock.d(ms), delay: clock.instant ? 0 : delay * clock.k, easing: EASE, fill: "backwards" }));
    };

    if (step.column) {
      const target = lane(step.column);
      // The count rolls: the new figure rises into place.
      play(target?.querySelector("[data-lane-count]"), [{ transform: "translateY(8px)", opacity: 0 }, { transform: "none", opacity: 1 }], step.size === "small" ? SMALL_MS : MEDIUM_MS);
      if (step.size === "small") {
        const card = find(`[data-id="${CSS.escape(step.arrived[0])}"]`);
        // The card settles: it arrives a touch high and comes to rest.
        play(card, [{ transform: "translateY(-6px) scale(0.985)" }, { transform: "none" }], SMALL_MS);
        // Its tick lands, with the one overshoot on this beat.
        play(card?.querySelector('[data-act="tick"] svg, [data-act="tick"]'), [
          { transform: "scale(0.6)", opacity: 0.4 },
          { transform: "scale(1.08)", opacity: 1, offset: 0.7 },
          { transform: "none", opacity: 1 },
        ], SMALL_MS, 80);
      } else {
        // One moment for the batch: the column's glyph lands once.
        play(target?.querySelector("[data-lane-glyph]"), [
          { transform: "scale(0.7)" },
          { transform: "scale(1.1)", offset: 0.7 },
          { transform: "none" },
        ], MEDIUM_MS);
        if (step.count > 1) {
          setLine((current) => ({ column: step.column!, text: batchWords(step.count), key: (current?.key ?? 0) + 1 }));
          if (lineTimer.current) window.clearTimeout(lineTimer.current);
          lineTimer.current = window.setTimeout(() => setLine(null), LINE_MS);
        }
      }
    }
    // An emptied working column closes its ring once.
    for (const column of step.emptied) {
      play(lane(column)?.querySelector("[data-lane-glyph]"), [
        { transform: "rotate(-90deg) scale(0.8)", opacity: 0.5 },
        { transform: "none", opacity: 1 },
      ], MEDIUM_MS);
    }
    void clock.beat(MEDIUM_MS).then(() => clock.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { line };
}
