"use client";

/**
 * The Finale, played once an owner completes a project and the server has
 * written the record. About 2.8 s in two acts; Skip or any key lands it.
 *
 * Act one, the gathering (1400 ms)
 *   0-300      the board dims to the page colour (it stays, so you keep your place)
 *   300-1100   one indigo dot rises from each done card (sampled, at most 120)
 *              and travels to the centre
 *   1100-1400  the dots meet and become the mark's single dot; the ring closes
 *
 * Act two, the record (1400 ms)
 *   the headline rises, then the line under it, then the metrics count up
 *   once, then the two actions. Focus moves to the headline; Escape exits.
 *
 * Every number comes from the frozen completion record. No confetti, no
 * glow, no loop, no sound.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { EASE, MomentClock, TRAVEL } from "@/components/moments/completion-moment";
import { nameForSentence } from "@/components/moments/completion-moment-model";
import { longDate, metricTiles, type CompletionMetrics } from "@/lib/projects/completion-metrics";
import styles from "./finale.module.css";

const MAX_DOTS = 120;
const RING = 2 * Math.PI * 34;

export function finaleHeadline(m: Pick<CompletionMetrics, "contextType" | "projectName">): string {
  const name = m.contextType === "wedding" ? nameForSentence(m.projectName) : null;
  return name ? `Everything for ${name} is ready.` : "You made it happen.";
}

/** Card centres on the board, sampled evenly so a big project stays light. */
function doneCardOrigins(): DOMRect[] {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-lane][data-done] [data-id], [data-done-row]')];
  const rects = cards.map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight);
  if (rects.length <= MAX_DOTS) return rects;
  const step = rects.length / MAX_DOTS;
  return Array.from({ length: MAX_DOTS }, (_, i) => rects[Math.floor(i * step)]);
}

function useCount(target: number, run: boolean, clock: MomentClock, delay: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (clock.instant) { const raf = requestAnimationFrame(() => setN(target)); return () => cancelAnimationFrame(raf); }
    let raf = 0;
    const start = performance.now() + delay * clock.k;
    const dur = 560 * clock.k;
    const tick = (t: number) => {
      if (clock.rush) { setN(target); return; }
      const x = Math.min(1, Math.max(0, (t - start) / dur));
      const eased = 1 - Math.pow(1 - x, 3);
      setN(Math.round(target * eased));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, clock, delay]);
  return n;
}

function Metric({ value, label, run, clock, delay }: { value: number; label: string; run: boolean; clock: MomentClock; delay: number }) {
  const n = useCount(value, run, clock, delay);
  return (
    <li className={styles.metric} data-reveal="">
      <span className={styles.figure} aria-hidden="true">{n.toLocaleString("en-IE")}</span>
      <span className={styles.label} aria-hidden="true">{label}</span>
      <span className={styles.sr}>{value.toLocaleString("en-IE")} {label}</span>
    </li>
  );
}

export function FinaleOverlay({
  metrics,
  summaryHref,
  onClose,
}: {
  metrics: CompletionMetrics;
  summaryHref: string;
  onClose: () => void;
}) {
  const [clock] = useState(() => new MomentClock());
  const root = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const ring = useRef<SVGCircleElement | null>(null);
  const dot = useRef<SVGCircleElement | null>(null);
  const headline = useRef<HTMLHeadingElement | null>(null);
  const [act, setAct] = useState<1 | 2>(1);
  const tiles = metricTiles(metrics);
  const title = finaleHeadline(metrics);

  // Any key, press or wheel lands it; Escape leaves.
  useEffect(() => {
    const land = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
        if (["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      }
      clock.land();
    };
    const opts = { capture: true } as const;
    window.addEventListener("keydown", land, opts);
    window.addEventListener("wheel", land, { capture: true, passive: true });
    return () => {
      window.removeEventListener("keydown", land, opts);
      window.removeEventListener("wheel", land, { capture: true });
    };
  }, [clock, onClose]);

  useLayoutEffect(() => {
    const host = root.current;
    const field = stage.current;
    if (!host || !field) return;
    const origins = doneCardOrigins();
    const play = (el: Element | null, frames: Keyframe[], ms: number, delay = 0, easing = EASE) =>
      el ? clock.track(el.animate(frames, { duration: clock.d(ms), delay: clock.instant ? 0 : delay * clock.k, easing, fill: "both" })) : null;
    clock.start();
    let alive = true;
    void (async () => {
      // 0-300: the board dims to the page colour.
      play(host.querySelector("[data-veil]"), [{ opacity: 0 }, { opacity: 1 }], 300);
      await clock.beat(300);
      if (!alive) return;
      // 300-1100: a dot rises from each done card and travels to the centre.
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight * 0.32;
      const dots = origins.map((r, i) => {
        const d = document.createElement("i");
        d.className = styles.dot;
        d.style.left = `${r.left + r.width / 2}px`;
        d.style.top = `${r.top + r.height / 2}px`;
        field.appendChild(d);
        const dx = cx - (r.left + r.width / 2);
        const dy = cy - (r.top + r.height / 2);
        play(d, [
          { transform: "translate(-50%, -50%) scale(0.4)", opacity: 0 },
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1, offset: 0.2 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1 },
        ], 800, Math.min(i * 4, 240), TRAVEL);
        return d;
      });
      await clock.beat(800);
      if (!alive) return;
      // 1100-1400: they become the mark's one dot, and the ring closes round it.
      dots.forEach((d) => play(d, [{ opacity: 1 }, { opacity: 0 }], 220));
      play(dot.current, [{ transform: "scale(0.4)", opacity: 0 }, { transform: "scale(1.12)", opacity: 1, offset: 0.7 }, { transform: "scale(1)", opacity: 1 }], 300);
      play(ring.current, [{ strokeDashoffset: RING }, { strokeDashoffset: 0 }], 300, 0, TRAVEL);
      await clock.beat(300);
      if (!alive) return;
      dots.forEach((d) => d.remove());
      // Act two: the record.
      setAct(2);
      await clock.beat(1400);
      if (alive) clock.stop();
    })();
    return () => { alive = false; clock.stop(); };
  }, [clock]);

  // Act two arrives: words rise 12 in, 80 apart; focus moves to the headline.
  useEffect(() => {
    if (act !== 2 || !root.current) return;
    const blocks = [...root.current.querySelectorAll("[data-reveal]")];
    blocks.forEach((el, i) => {
      clock.track(el.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], {
        duration: clock.d(360), delay: clock.instant ? 0 : Math.min(i * 80, 640) * clock.k, easing: EASE, fill: "backwards",
      }));
    });
    headline.current?.focus({ preventScroll: true });
  }, [act, clock]);

  return (
    <div ref={root} className={styles.finale} role="dialog" aria-modal="true" aria-labelledby="finale-headline" data-finale="" data-act={act}>
      <div className={styles.veil} data-veil="" />
      <div ref={stage} className={styles.field} aria-hidden="true" />
      <button type="button" className={styles.skip} onClick={() => (act === 1 ? clock.land() : onClose())}>
        {act === 1 ? "Skip" : "Close"}
      </button>
      <div className={styles.content}>
        <svg className={styles.mark} viewBox="0 0 80 80" aria-hidden="true">
          <circle ref={ring} className={styles.ring} cx="40" cy="40" r="34" strokeDasharray={RING} strokeDashoffset={RING} />
          <circle ref={dot} className={styles.markDot} cx="40" cy="40" r="9" opacity="0" />
        </svg>
        {act === 2 ? (
          <>
            <h1 ref={headline} id="finale-headline" className={styles.headline} tabIndex={-1} data-reveal="">{title}</h1>
            <p className={styles.lead} data-reveal="">Every detail. Every decision. Every step.</p>
            <ul className={styles.metrics} aria-label="What you finished">
              {tiles.map((t, i) => <Metric key={t.key} value={t.value} label={t.label} run clock={clock} delay={160 + i * 80} />)}
            </ul>
            <p className={styles.date} data-reveal="">Completed on {longDate(metrics.completedAt)}</p>
            <div className={styles.actions} data-reveal="">
              <Link href={summaryHref} className={styles.primary} data-act="finale-summary">See the summary</Link>
              <button type="button" className={styles.secondary} onClick={onClose} data-act="finale-back">Back to the project</button>
            </div>
          </>
        ) : (
          <h1 id="finale-headline" className={styles.sr}>{title}</h1>
        )}
      </div>
    </div>
  );
}
