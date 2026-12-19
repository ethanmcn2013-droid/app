"use client";

/**
 * The completion moment, as a primitive any surface can drive.
 *
 * The ring and dot mark is a progress ring while a scope of tasks is open:
 * the ring draws as tasks finish, with no dot. On the last tick the dot lifts
 * out of that tick, turns indigo and rises into the ring, the one carried
 * object. The ring shuts, the dot lands with one overshoot, and the words
 * swap to say what is done. Unticking reopens it. Any key, press or wheel
 * lands it at once. Reduced motion shows the settled frame.
 *
 * Pieces (see the PR body for the API):
 *   useCompletionMoment  watches a scope snapshot and runs the choreography.
 *   CompletionMark       the mark; give it the moment's markRef.
 *   SwapText             words that change without ever going empty.
 *   trackTickOrigin      remembers the last tick pressed, for the flight.
 *
 * Spec: file-share/moments/src.html. Timings: press 80, flight 560 to 900,
 * ring shuts over 360 while the dot is in the air, landing 360 with one
 * overshoot, headline then sub then next step 80 apart, whole moment 1400.
 * Spec line: the flight runs on a sine curve (peak 1.6x average, not travel's
 * 5x) so a long flight stays under 3200 px/s, and the dot grows on the way,
 * so the 6-own-lengths rule is read against its landed size.
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fractionDone, momentStep, type MomentSnapshot } from "./completion-moment-model";
import styles from "./completion-moment.module.css";

export const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
export const TRAVEL = "cubic-bezier(0.77, 0, 0.175, 1)";
const FLY = "cubic-bezier(.37,0,.63,1)";
const RISE = "cubic-bezier(.3,.75,.4,1)";

/* ── Reduced motion and the clock ─────────────────────────────────── */

export function prefersReduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** ?slow=N slows motion for filming. */
function slowFactor() {
  if (typeof window === "undefined") return 1;
  const n = parseFloat(new URLSearchParams(window.location.search).get("slow") ?? "");
  return Number.isFinite(n) && n > 0.1 ? n : 1;
}

/**
 * One moment's clock. Beats wait in real time unless the moment has been
 * landed (any key, press or wheel) or motion is reduced, when they resolve
 * at once and every animation it started finishes on its last frame.
 */
export class MomentClock {
  rush = false;
  playing = false;
  private pending = new Set<() => void>();
  private anims = new Set<Animation>();
  readonly k = slowFactor();

  get instant() {
    return this.rush || prefersReduced();
  }

  /** ms scaled for ?slow, or 1 when the moment is landing. */
  d(ms: number) {
    return this.instant ? 1 : ms * this.k;
  }

  beat(ms: number): Promise<void> {
    if (this.instant || !ms) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        window.clearTimeout(id);
        this.pending.delete(done);
        resolve();
      };
      const id = window.setTimeout(done, ms * this.k);
      this.pending.add(done);
    });
  }

  track(a: Animation) {
    this.anims.add(a);
    const drop = () => this.anims.delete(a);
    a.finished.then(drop, drop);
    if (this.rush) {
      try { a.finish(); } catch { /* an infinite or idle animation cannot finish */ }
    }
    return a;
  }

  /** Land everything at once. */
  land() {
    if (!this.playing) return;
    this.rush = true;
    [...this.pending].forEach((f) => f());
    for (const a of [...this.anims]) {
      try { a.finish(); } catch { /* ignore */ }
    }
  }

  start() {
    this.playing = true;
    this.rush = false;
  }

  /** Arrived at a finished scope: the words take their place without the swap. */
  settle() {
    this.playing = true;
    this.rush = true;
    window.setTimeout(() => this.stop(), 50);
  }

  stop() {
    this.playing = false;
    this.rush = false;
  }
}

/* ── The mark ─────────────────────────────────────────────────────── */

export type CompletionMarkHandle = {
  /** The ring draws to x (0 to 1). */
  to: (x: number, ms?: number, ease?: string) => Promise<void>;
  /** Shut and whole: the dot shows. */
  whole: () => void;
  /** The landing beat: one overshoot. */
  landDot: () => void;
  /** Reopen: the dot leaves, the ring falls back to x. */
  reopen: (x: number) => void;
  /** Set without motion. */
  set: (x: number) => void;
  el: () => SVGSVGElement | null;
};

/**
 * The Signal Studio ring and dot on the same 240 box the lockup uses (ring
 * r105 stroke 20, dot r47), holding progress. Indigo is this view's one
 * moment: it means the work in this scope is done.
 */
export const CompletionMark = forwardRef<CompletionMarkHandle, { clock: MomentClock; fraction?: number; className?: string; label?: string }>(
  function CompletionMark({ clock, fraction = 0, className, label }, ref) {
    const svg = useRef<SVGSVGElement>(null);
    const ring = useRef<SVGCircleElement>(null);
    const dot = useRef<SVGCircleElement>(null);
    const f = useRef(fraction);
    // Only the first render paints from props; after that the moment owns the
    // ring and the dot, or a re-render would shut the ring before the dot lands.
    const [initial] = useState(() => fraction);
    const off = (x: number) => 100 * (1 - x);

    useImperativeHandle(ref, () => ({
      to(x, ms = 360, ease = EASE) {
        const r = ring.current;
        if (!r) return Promise.resolve();
        const a = off(f.current);
        f.current = x;
        r.style.strokeDashoffset = String(off(x));
        if (svg.current && x < 1) svg.current.dataset.s = "open";
        const anim = clock.track(r.animate([{ strokeDashoffset: a }, { strokeDashoffset: off(x) }], { duration: clock.d(ms), easing: ease }));
        return anim.finished.then(() => undefined, () => undefined);
      },
      whole() {
        if (svg.current) svg.current.dataset.s = "whole";
      },
      landDot() {
        const d = dot.current;
        if (!d || clock.instant) return;
        clock.track(d.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: 0.45 }, { transform: "scale(1)" }],
          { duration: clock.d(360), easing: EASE },
        ));
      },
      reopen(x) {
        const d = dot.current;
        const s = svg.current;
        if (d && s && !clock.instant) {
          clock.track(d.animate([{ transform: "scale(1)" }, { transform: "scale(0)" }], { duration: clock.d(220), easing: EASE }))
            .finished.then(() => { if (f.current < 1) s.dataset.s = "open"; }, () => {});
        } else if (s) s.dataset.s = "open";
        void this.to(x, 360, TRAVEL);
      },
      set(x) {
        f.current = x;
        if (ring.current) ring.current.style.strokeDashoffset = String(off(x));
        if (svg.current) svg.current.dataset.s = x >= 1 ? "whole" : "open";
      },
      el: () => svg.current,
    }), [clock]);

    return (
      <svg
        ref={svg}
        className={`${styles.mark} ${className ?? ""}`}
        viewBox="0 0 240 240"
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        focusable="false"
        data-s={initial >= 1 ? "whole" : "open"}
        data-completion-mark=""
      >
        <circle className={styles.track} cx="120" cy="120" r="105" />
        <circle ref={ring} className={styles.ring} cx="120" cy="120" r="105" pathLength={100} style={{ strokeDashoffset: 100 * (1 - initial) }} />
        <circle ref={dot} className={styles.dot} cx="120" cy="120" r="47" />
      </svg>
    );
  },
);

/* ── The flight ───────────────────────────────────────────────────── */

/** The dot lifts out of the tick and rises into the ring. Resolves on landing. */
export function flyDot(from: DOMRect, to: Element, clock: MomentClock): Promise<void> {
  if (clock.instant) return Promise.resolve();
  const b = to.getBoundingClientRect();
  const ds = (b.width * 94) / 240;
  const bx = b.left + b.width / 2;
  const by = b.top + b.height / 2;
  const ax = from.left + from.width / 2;
  const ay = from.top + from.height / 2;
  const dist = Math.hypot(ax - bx, ay - by);
  const f = document.createElement("div");
  f.className = styles.flyer;
  f.dataset.flyer = "";
  f.style.cssText = `left:${bx - ds / 2}px;top:${by - ds / 2}px;width:${ds}px;height:${ds}px`;
  f.innerHTML = `<div class="${styles.fy}"><div class="${styles.fs}"><i class="${styles.ind}"></i><i class="${styles.ink}"></i></div></div>`;
  document.body.appendChild(f);
  const fy = f.firstElementChild as HTMLElement;
  const fs = fy.firstElementChild as HTMLElement;
  const ink = fs.lastElementChild as HTMLElement;
  const dur = clock.d(Math.max(560, Math.min(900, (dist * 1.6) / 3.2)));
  const o: KeyframeAnimationOptions = { duration: dur, fill: "both" };
  const x = clock.track(f.animate([{ transform: `translateX(${ax - bx}px)` }, { transform: "none" }], { ...o, easing: FLY }));
  clock.track(fy.animate([{ transform: `translateY(${ay - by}px)` }, { transform: "none" }], { ...o, easing: RISE }));
  clock.track(fs.animate([{ transform: `scale(${Math.max(0.1, from.width / ds)})` }, { transform: "none" }], { ...o, easing: EASE }));
  // Ink to indigo as it leaves the row: two layers, opacity only.
  clock.track(ink.animate([{ opacity: 1 }, { opacity: 0 }], { duration: clock.d(220), easing: EASE, fill: "both" }));
  return x.finished.then(() => f.remove(), () => f.remove());
}

/* ── Where the flight starts ──────────────────────────────────────── */

let lastTick: { el: Element; rect: DOMRect; at: number } | null = null;

const rectOf = (el: Element) => (el.querySelector("svg, i, span") ?? el).getBoundingClientRect();

/**
 * Remembers the last tick pressed anywhere in the page (any element matching
 * the selector), so the moment can lift its dot out of it. Returns a cleanup.
 */
export function trackTickOrigin(selector = '[data-act="tick"]') {
  const note = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.(selector);
    if (el) lastTick = { el, rect: rectOf(el), at: Date.now() };
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key.toLowerCase() === "x") {
      const el = (document.activeElement as Element | null)?.closest?.(`${selector}, [data-task-id], [role="row"]`);
      if (el) {
        const tick = el.matches(selector) ? el : el.querySelector(selector) ?? el;
        lastTick = { el: tick, rect: rectOf(tick), at: Date.now() };
      }
    }
  };
  document.addEventListener("pointerdown", note, true);
  document.addEventListener("keydown", onKey, true);
  return () => {
    document.removeEventListener("pointerdown", note, true);
    document.removeEventListener("keydown", onKey, true);
  };
}

/**
 * The last tick pressed in the past few seconds: where it is now, or where it
 * was when pressed if its row has since moved out of the view (a list that
 * groups done work away), so the dot still lifts from the place you pressed.
 */
export function recentTickRect(withinMs = 4000): DOMRect | null {
  if (!lastTick || Date.now() - lastTick.at > withinMs) return null;
  const r = lastTick.el.isConnected ? rectOf(lastTick.el) : lastTick.rect;
  const usable = (x: DOMRect) => x.width > 0 && x.bottom > 0 && x.top < window.innerHeight;
  if (usable(r)) return r;
  return usable(lastTick.rect) ? lastTick.rect : null;
}

/* ── Words that change without going empty ────────────────────────── */

/**
 * Shows children. When swapKey changes, the old words stay through the
 * stagger, fall to quarter opacity over 80, the new words take their place
 * at quarter opacity and rise in over 360. The line is never empty. While
 * swapKey stays the same, children update in place (a count ticking on).
 */
export function SwapText({
  swapKey,
  delay = 0,
  clock,
  children,
  className,
  as: Tag = "span",
}: {
  swapKey: string;
  delay?: number;
  clock: MomentClock;
  children: ReactNode;
  className?: string;
  as?: "span" | "div";
}) {
  const [shown, setShown] = useState(swapKey);
  // The words last shown under the current key: held through the stagger.
  const [held, setHeld] = useState<ReactNode>(children);
  const ref = useRef<HTMLElement | null>(null);
  const run = useRef(0);
  const arriving = useRef(false);
  const settledNow = swapKey === shown;
  // Keep the words shown under the current key, adjusted during render so the
  // swap can hold them through its stagger.
  if (settledNow && held !== children) setHeld(children);

  useEffect(() => {
    if (swapKey === shown) return;
    const my = ++run.current;
    const el = ref.current;
    if (!el || clock.instant) {
      setShown(swapKey);
      if (el && prefersReduced() && !clock.rush) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE });
      return;
    }
    void (async () => {
      // The stagger waits with the old words still showing.
      await clock.beat(delay);
      if (my !== run.current) return;
      if (clock.instant) {
        setShown(swapKey);
        return;
      }
      const out = clock.track(el.animate(
        [{ opacity: 1, transform: "none" }, { opacity: 0.25, transform: "translateY(-8px)" }],
        { duration: clock.d(80), easing: EASE, fill: "forwards" },
      ));
      await out.finished.catch(() => {});
      if (my !== run.current) return;
      arriving.current = true;
      setShown(swapKey);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swapKey]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!arriving.current) {
      el.getAnimations().forEach((a) => a.cancel());
      return;
    }
    arriving.current = false;
    el.getAnimations().forEach((a) => a.cancel());
    clock.track(el.animate(
      [{ opacity: 0.25, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
      { duration: clock.d(360), easing: EASE, fill: "backwards" },
    ));
  }, [shown, clock]);

  const setRef = useCallback((node: HTMLElement | null) => { ref.current = node; }, []);
  return (
    <Tag ref={setRef} className={`${styles.swap} ${className ?? ""}`} data-swap={shown}>
      {settledNow ? children : held}
    </Tag>
  );
}

/* ── The choreography ─────────────────────────────────────────────── */

export type MomentPhase = "open" | "done";

/**
 * Watches a scope and plays the moment.
 *
 *   snapshot  the scope's key and its tasks' done flags. Change scopeKey to
 *             switch scope (a project, a filtered view, a board column).
 *   origin    where the carried dot starts; defaults to the last tick pressed.
 *   onDone    called once the headline has landed (announce it here).
 *
 * Returns the phase to render words for, whether the done phase was just
 * played (live) or found (settled), the clock and the mark's ref.
 */
export function useCompletionMoment({
  snapshot,
  origin = recentTickRect,
  onDone,
}: {
  snapshot: MomentSnapshot;
  origin?: () => DOMRect | null;
  onDone?: (live: boolean) => void;
}) {
  const [clock] = useState(() => new MomentClock());
  const markRef = useRef<CompletionMarkHandle>(null);
  const before = useRef<MomentSnapshot | null>(null);
  const gen = useRef(0);
  const [phase, setPhase] = useState<MomentPhase>("open");
  const [live, setLive] = useState(false);
  const initialised = useRef(false);
  const doneRef = useRef(onDone);
  useLayoutEffect(() => { doneRef.current = onDone; });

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
    };
  }, [clock]);

  const key = `${snapshot.scopeKey}|${snapshot.tasks.map((t) => `${t.id}:${t.done ? 1 : 0}`).join(",")}`;

  useLayoutEffect(() => {
    const next = snapshot;
    const s = momentStep(before.current, next);
    before.current = { scopeKey: next.scopeKey, tasks: next.tasks.map((t) => ({ ...t })) };
    const mark = markRef.current;
    const x = fractionDone(next.tasks);
    if (s === "settled" || !initialised.current) {
      // Arrived: show the state as it is, no flight. A later visit gets a 140 fade.
      gen.current++;
      clock.stop();
      initialised.current = true;
      mark?.set(x);
      if (s === "settled") {
        // Found done, not made done: the words take their place without the swap.
        clock.settle();
        setLive(false);
        setPhase("done");
        doneRef.current?.(false);
      } else setPhase(x >= 1 ? "done" : "open");
      return;
    }
    if (s === "progress") {
      void mark?.to(x);
      return;
    }
    if (s === "reopen") {
      gen.current++;
      clock.stop();
      mark?.reopen(x);
      setLive(false);
      setPhase("open");
      return;
    }
    if (s !== "complete" || !mark) return;

    const my = ++gen.current;
    clock.start();
    const from = origin();
    void (async () => {
      // 0: the press. 80: the tick fills.
      await clock.beat(80);
      if (my !== gen.current) return;
      // 120: the dot lifts out of the tick and rises into the ring.
      const target = mark.el();
      const flight = from && target ? flyDot(from, target, clock) : Promise.resolve();
      await clock.beat(240);
      if (my !== gen.current) return;
      // 360: the ring shuts while the dot is in the air.
      void mark.to(1, 360, EASE);
      await flight;
      if (my !== gen.current) return;
      // Landing: the mark is whole, with one overshoot on this beat only.
      mark.whole();
      mark.landDot();
      // The words follow, 80 apart (SwapText delays carry the stagger).
      setLive(true);
      setPhase("done");
      doneRef.current?.(true);
      await clock.beat(500);
      if (my === gen.current) clock.stop();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { phase, live, clock, markRef };
}
