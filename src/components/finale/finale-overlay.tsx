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
 *   1300       at the dot's overshoot the mark releases the confetti: rings
 *              and dots only, in the theme's indigo and ink (confetti-model.ts)
 *
 * Act two, the record (1400 ms, words from 1560)
 *   the headline rises, then the line under it, then the metrics count up
 *   once, then the two actions, with the confetti falling behind the words.
 *   Focus moves to the headline; Escape exits. Any key fades the confetti.
 *
 * Every number comes from the frozen completion record. No glow, no loop,
 * no sound. Reduced motion shows a still scatter of rings and dots instead.
 * `?confetti=drift|corners|off` plays the variants for review.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { EASE, MomentClock, TRAVEL } from "@/components/moments/completion-moment";
import { nameForSentence } from "@/components/moments/completion-moment-model";
import { longDate, metricTiles, type CompletionMetrics } from "@/lib/projects/completion-metrics";
import { gatherOrigins } from "./gather-model";
import { playConfetti, type ConfettiHandle } from "./confetti";
import { variantFrom } from "./confetti-model";
import styles from "./finale.module.css";

const RING = 2 * Math.PI * 34;
/** Act two's words wait this long after the ring closes, so the release reads first. */
const WORDS_AFTER_MS = 820;
/** When each block of the record arrives after the headline: the line, the four figures together, the date, the buttons. */
const REVEAL_MS = [0, 90, 300, 300, 300, 300, 440, 780];

export function finaleHeadline(m: Pick<CompletionMetrics, "contextType" | "projectName">): string {
  const name = m.contextType === "wedding" ? nameForSentence(m.projectName) : null;
  return name ? `Everything for ${name} is ready.` : "You made it happen.";
}

/**
 * Where each dot starts: every finished task the page shows (board cards, the
 * compact Done list's rows, ticked rows in List), plus the finished tasks the
 * Done column holds but does not show, which rise from inside that column.
 */
function doneOrigins(total: number) {
  const seen = new Set<Element>();
  const shown: DOMRect[] = [];
  const pick = (el: Element | null) => {
    if (!el || seen.has(el) || el.closest("[data-finale]")) return;
    seen.add(el);
    shown.push(el.getBoundingClientRect());
  };
  document.querySelectorAll("[data-lane][data-done] [data-id], [data-done-row]").forEach(pick);
  document.querySelectorAll("[data-act='tick'][aria-pressed='true']").forEach((t) => pick(t.closest("[data-id]")));
  const lane = document.querySelector<HTMLElement>("[data-lane][data-done], [data-lane][data-collapsed][data-done-lane]");
  return gatherOrigins({
    shown,
    total: Math.max(total, shown.length),
    doneLane: lane ? lane.getBoundingClientRect() : null,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
}

function useCount(target: number, run: boolean, clock: MomentClock, delay: number) {
  const [n, setN] = useState(clock.instant || target <= 9 ? target : Math.round(target / 2));
  useEffect(() => {
    if (!run) return;
    if (clock.instant) { const raf = requestAnimationFrame(() => setN(target)); return () => cancelAnimationFrame(raf); }
    let raf = 0;
    const start = performance.now() + delay * clock.k;
    const dur = 500 * clock.k;
    const tick = (t: number) => {
      if (clock.rush) { setN(target); return; }
      const x = Math.min(1, Math.max(0, (t - start) / dur));
      const eased = 1 - Math.pow(1 - x, 3);
      // A small number is not counted up: it would read "0 milestone reached" on the way.
      setN(target <= 9 ? target : Math.max(1, Math.round(target * (0.5 + 0.5 * eased))));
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
  const confetti = useRef<ConfettiHandle | null>(null);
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
      confetti.current?.land();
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
    const origins = doneOrigins(metrics.tasks);
    // The dots meet at the exact centre of the mark, measured after layout.
    // The record below the mark is laid out (hidden) from the first frame,
    // so the mark never moves when act two arrives.
    const markBox = (ring.current?.ownerSVGElement ?? field).getBoundingClientRect();
    const cx = markBox.left + markBox.width / 2;
    const cy = markBox.top + markBox.height / 2;
    host.dataset.meetX = String(Math.round(cx));
    host.dataset.meetY = String(Math.round(cy));
    const play = (el: Element | null, frames: Keyframe[], ms: number, delay = 0, easing = EASE) =>
      el ? clock.track(el.animate(frames, { duration: clock.d(ms), delay: clock.instant ? 0 : delay * clock.k, easing, fill: "both" })) : null;
    clock.start();
    let alive = true;
    void (async () => {
      // 0-300: the board dims towards the page colour, held a little short
      // so the done cards still show where each dot rises from.
      const veil = host.querySelector("[data-veil]");
      play(veil, [{ opacity: 0 }, { opacity: 0.84 }], 300);
      await clock.beat(300);
      if (!alive) return;
      // 300-1100: a dot rises from each done card and travels to the centre.
      const dots = origins.map((o, i) => {
        const d = document.createElement("i");
        d.className = styles.dot;
        d.dataset.gatherDot = "";
        d.style.left = `${o.x}px`;
        d.style.top = `${o.y}px`;
        field.appendChild(d);
        const dx = cx - o.x;
        const dy = cy - o.y;
        // Each dot lifts off its card, then swings in on its own arc, so the
        // work gathers rather than marching in a line. Staggered over 240 ms
        // in a scattered order; every dot lands at 1100.
        const golden = (i * 0.618034) % 1;
        const dist = Math.hypot(dx, dy) || 1;
        const swing = Math.min(180, dist * 0.28) * (0.45 + golden * 0.55) * (i % 2 ? 1 : -1);
        const mx = dx * 0.62 + (-dy / dist) * swing;
        const my = dy * 0.62 + (dx / dist) * swing;
        const delay = Math.round(golden * 240);
        play(d, [
          { transform: "translate(-50%, -50%) scale(0.4)", opacity: 0 },
          { transform: "translate(-50%, calc(-50% - 18px)) scale(1)", opacity: 1, offset: 0.22 },
          { transform: `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px)) scale(1)`, opacity: 1, offset: 0.68 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.9)`, opacity: 1 },
        ], 800 - delay, delay, TRAVEL);
        return d;
      });
      await clock.beat(800);
      if (!alive) return;
      // 1100-1400: they become the mark's one dot, and the ring closes round it.
      dots.forEach((d) => play(d, [{ opacity: 1 }, { opacity: 0 }], 220));
      play(veil, [{ opacity: 0.84 }, { opacity: 1 }], 300);
      play(dot.current, [{ transform: "scale(0.4)", opacity: 0 }, { transform: "scale(1.12)", opacity: 1, offset: 0.7 }, { transform: "scale(1)", opacity: 1 }], 300);
      play(ring.current, [{ strokeDashoffset: RING }, { strokeDashoffset: 0 }], 300, 0, TRAVEL);
      // 1300: at the dot's overshoot, the mark releases the confetti. A skip
      // before this point skips it; reduced motion gets the still scatter.
      await clock.beat(200);
      if (!alive) return;
      const variant = variantFrom(window.location.search);
      if (variant !== "off" && !clock.rush) {
        const still = clock.instant;
        // The words are laid out (hidden) from the first frame, so their boxes are known now.
                const quiet = [...host.querySelectorAll("[data-record] h1, [data-record] p, [data-record] li, [data-record] a, [data-record] button")];
        confetti.current = playConfetti({ kind: variant, origin: { x: cx, y: cy }, layer: field, still, quiet, mark: ring.current?.closest("svg") });
      }
      await clock.beat(100);
      if (!alive) return;
      dots.forEach((d) => d.remove());
      // Act two: the record.
      setAct(2);
      // Skip stays live until the last block of the record has arrived.
      await clock.beat(WORDS_AFTER_MS + 780 + 360 + 100);
      if (alive) clock.stop();
    })();
    return () => { alive = false; clock.stop(); confetti.current?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plays once, from the record it opened with
  }, [clock]);

  // Act two arrives: words rise 12 in, 80 apart; focus moves to the headline.
  useLayoutEffect(() => {
    if (act !== 2 || !root.current) return;
    const blocks = [...root.current.querySelectorAll("[data-reveal]")];
    blocks.forEach((el, i) => {
      clock.track(el.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], {
        duration: clock.d(360), delay: clock.instant ? 0 : (WORDS_AFTER_MS + (REVEAL_MS[i] ?? 780)) * clock.k, easing: EASE, fill: "backwards",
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
        <div className={styles.record} data-record="" data-hidden={act === 1 ? "" : undefined}>
          <h1 ref={headline} id="finale-headline" className={styles.headline} tabIndex={-1} data-reveal="">{title}</h1>
          <p className={styles.lead} data-reveal="">Every detail. Every decision. Every step.</p>
          <ul className={styles.metrics} aria-label="What you finished">
            {tiles.map((t, i) => <Metric key={t.key} value={t.value} label={t.label} run={act === 2} clock={clock} delay={WORDS_AFTER_MS + 340} />)}
          </ul>
          <p className={styles.date} data-reveal="">Completed on {longDate(metrics.completedAt)}</p>
          <div className={styles.actions} data-reveal="">
            <Link href={summaryHref} className={styles.primary} data-act="finale-summary" tabIndex={act === 1 ? -1 : undefined}>See the summary</Link>
            <button type="button" className={styles.secondary} onClick={onClose} data-act="finale-back" tabIndex={act === 1 ? -1 : undefined}>Back to the project</button>
          </div>
        </div>
      </div>
    </div>
  );
}
