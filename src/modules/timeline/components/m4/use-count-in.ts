"use client";

import { useEffect, useRef, useState } from "react";
import { countInEase } from "./m4-first-date-model";

const DURATION_MS = 900;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * The number counting into place: 0 to `value` over 900ms, once, while `play`
 * is on. Returns `value` itself when not playing or under reduced motion, so
 * the page never waits on the motion to be right.
 *
 * `held` is the same count on another's clock: how far it has run, 0 to 1. A
 * script that plays the page gives it, so the number is wherever the script is.
 */
export function useCountIn(value: number | null, play: boolean, held?: number | null): number | null {
  const [progress, setProgress] = useState(0);
  // Once it has landed it never runs again, however often `play` comes back.
  const landed = useRef(false);

  useEffect(() => {
    if (typeof held === "number") return;
    if (!play || landed.current || reducedMotion()) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const next = Math.min(1, (now - start) / DURATION_MS);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(tick);
      else landed.current = true;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [play, held]);

  if (typeof held === "number" && value !== null) return held >= 1 ? value : Math.round(value * countInEase(held));
  if (!play || value === null || reducedMotion()) return value;
  return Math.round(value * countInEase(progress));
}
