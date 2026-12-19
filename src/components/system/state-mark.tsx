"use client";

/**
 * StateMark: the Signal Studio ring and dot, holding the state of the page.
 *
 * The same mark the sidebar lockup and the tab icon carry, on a 240 box so
 * every state can move its parts. The ring is the place and the dot is what
 * you came for: while something is on its way the ring draws and the dot is
 * missing; when it arrives the ring shuts and the dot lands. Nothing spins
 * and nothing repeats. Status lives in this shape, never in a fill or text.
 *
 * Waiting, held and arriving run on the Web Animations API so a wait that
 * ends mid-draw shuts from where it is rather than cutting. Reduced motion
 * shows each state's settled frame.
 */
import { useLayoutEffect, useRef } from "react";
import type { MarkState } from "@/lib/connection/connection-model";
import styles from "./state-mark.module.css";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const TRAVEL = "cubic-bezier(0.77, 0, 0.175, 1)";

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const offsetOf = (el: SVGElement) => parseFloat(getComputedStyle(el).strokeDashoffset) || 0;

export function StateMark({
  state,
  size = "small",
  tell = false,
  className,
}: {
  state: MarkState;
  /** small: 24 px lockups, where parts must travel further to read. */
  size?: "small" | "large";
  /** Dead ends: play what happened once, after the headline lands. */
  tell?: boolean;
  className?: string;
}) {
  const ringRef = useRef<SVGCircleElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const runRef = useRef<Animation | null>(null);
  const prevRef = useRef<MarkState>(state);

  useLayoutEffect(() => {
    const ring = ringRef.current;
    const dot = dotRef.current;
    const from = prevRef.current;
    prevRef.current = state;
    if (!ring || !dot) return;
    const was = runRef.current;
    // The offset the eye last saw, before any running animation is dropped.
    const seen = was ? offsetOf(ring) : null;
    const stop = () => {
      if (runRef.current) runRef.current.cancel();
      runRef.current = null;
    };
    if (reduced()) {
      stop();
      return;
    }

    if (state === "waiting") {
      if (from === "waiting" && was) return;
      stop();
      // About half drawn by 5 s and most by 15 s; it never closes by itself.
      runRef.current = ring.animate(
        [
          { strokeDashoffset: from === "whole" ? 0 : 92, easing: TRAVEL },
          { strokeDashoffset: 92, offset: from === "whole" ? 0.024 : 0, easing: "cubic-bezier(.2,.7,.3,1)" },
          { strokeDashoffset: 45, offset: 1 / 3, easing: "cubic-bezier(.3,.4,.5,1)" },
          { strokeDashoffset: 15 },
        ],
        { duration: 15000, fill: "forwards" },
      );
      return;
    }

    if (state === "stalled") {
      const c = seen ?? 45;
      stop();
      // The arc gives a little back; the colour is already out of it.
      runRef.current = ring.animate(
        [{ strokeDashoffset: c }, { strokeDashoffset: Math.min(96, c + 12) }],
        { duration: 560, easing: TRAVEL, fill: "forwards" },
      );
      return;
    }

    stop();
    if (state === "whole" && (from === "waiting" || from === "stalled")) {
      ring.animate(
        [{ strokeDasharray: "100", strokeDashoffset: seen ?? 40 }, { strokeDasharray: "100", strokeDashoffset: 0 }],
        { duration: 220, easing: EASE },
      );
      dot.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], {
        duration: 360, delay: 140, easing: EASE, fill: "backwards",
      });
    } else if (state === "whole" && from === "apart") {
      // The halves close (CSS), then the dot spends the one overshoot.
      dot.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.16)", offset: 0.5 }, { transform: "scale(1)" }],
        { duration: 360, delay: 560, easing: EASE },
      );
    }
  }, [state]);

  useLayoutEffect(() => () => runRef.current?.cancel(), []);

  return (
    <svg
      className={`${styles.mark} ${className ?? ""}`}
      viewBox="0 0 240 240"
      aria-hidden="true"
      focusable="false"
      data-s={state}
      data-size={size}
      data-tell={tell ? "" : undefined}
    >
      <circle ref={ringRef} className={styles.ring} cx="120" cy="120" r="105" pathLength={100} />
      <path className={styles.hl} d="M120 15A105 105 0 0 0 120 225" />
      <path className={styles.hr} d="M120 15A105 105 0 0 1 120 225" />
      <path className={styles.arc} d="M221.42 92.82A105 105 0 1 1 147.18 18.58" />
      <path className={styles.piece} d="M147.18 18.58A105 105 0 0 1 221.42 92.82" />
      <circle ref={dotRef} className={styles.dot} cx="120" cy="120" r="47" />
      <circle className={`${styles.ghost} ${styles.thin}`} cx="120" cy="120" r="47" />
    </svg>
  );
}
