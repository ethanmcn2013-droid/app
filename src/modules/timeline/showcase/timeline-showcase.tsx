"use client";

/**
 * The Timeline showcase: the real guest page for Mara & Finn, played by a
 * script. Nothing is redrawn. The page is `M4Timeline`, as a share link draws
 * it; the script (`showcase-script.ts`) moves a drawn pointer, holds photos up
 * through `data-peek`, clicks the real controls, and turns the page's day by
 * giving the same mounted page another day's dates.
 *
 * It is made to be watched inside a frame on the marketing page and to be
 * filmed frame by frame, so everything this file moves is a function of one
 * clock. `window.__showcase` gives that clock to a film: `seek(ms)`, `play()`,
 * `pause()`, `durationMs`, `ready`. The product's own animations are CSS and
 * `el.animate`, which a film steps itself.
 *
 * The first real pointer, key or touch stops the script where it is and leaves
 * the visitor in the page itself, with a quiet "Replay". Where less motion is
 * asked for, nothing plays: the day after is shown, still.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import { PHOTO_COPY, type M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import { PLAY_COPY } from "@/modules/timeline/components/m4/m4-play-model";
import { GuestShare } from "@/modules/timeline/app/audience/shared-timeline-artifact";
import { PRODUCT_MARKETING_URLS } from "@/lib/product-urls";
import m4 from "@/modules/timeline/components/m4/m4.module.css";
import {
  actsBetween, arcPoint, createClock, entranceAt, pointerAt, scriptFor, veilAt,
  type Act, type Point, type Script, type ShowcaseDay, type Target,
} from "./showcase-script";
import css from "./showcase.module.css";

export type TimelineShowcaseProps = Readonly<{
  days: Readonly<Record<ShowcaseDay, AudienceTimelineDto>>;
  photos: Readonly<Record<string, readonly M4Photo[]>>;
  /** `off` is the page by itself, to use: no script, no pointer. */
  mode: "script" | "off";
  /** `?t=`: draw this moment and hold it. */
  startAt: number | null;
  /** False (`?autoplay=0`): wait at the start for `play()` or `seek()`. */
  autoplay: boolean;
}>;

/** What a film or a test holds the showcase by. */
export type ShowcaseApi = Readonly<{
  durationMs: number;
  /** Which script is playing: a laptop's or a phone's. */
  script: Script["name"];
  /** Draw this moment. Going forward a frame at a time it is done at once; anywhere else it is played up to, and the promise says when. */
  seek(ms: number): void | Promise<void>;
  play(): void;
  pause(): void;
  /** Every photo the script shows has been decoded, and the page is at its start. */
  ready: Promise<void>;
}>;

declare global {
  interface Window {
    __showcase?: ShowcaseApi;
    /** The capture harness, when a film is being taken (`scripts/showcase/capture.mjs`). */
    __cap?: { frames(n: number): Promise<void> };
  }
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (tell: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
const reducedNow = () => window.matchMedia(REDUCED).matches;
const reducedOnServer = () => false;

/** The viewer's own times for putting a photo down and for Play all going (`m4-photo-viewer.tsx`), with room to spare. */
const CLOSES_WITHIN_MS = 320;

const inSight = (el: Element) => el.getClientRects().length > 0 && (el as HTMLElement).checkVisibility?.() !== false;
const middle = (el: Element): Point => { const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };

/** Where a target is on the page now, and what a press there clicks. Null while it is not on the page. */
function find(root: HTMLElement, target: Target, touch: boolean): { point: Point; press: HTMLElement | null; mark: HTMLElement | null } | null {
  // The pointer's tip stands a little down and right of the middle of what it points at, so the thing itself is not covered.
  const tip = (el: Element, dx: number, dy: number): Point => { const at = middle(el); return touch ? at : { x: at.x + dx, y: at.y + dy }; };
  if (target.startsWith("mark:")) {
    const li = root.querySelectorAll<HTMLElement>(`.${m4.railList} > li`)[Number(target.slice(5))];
    const dot = li?.querySelector("[data-m4-mark]");
    if (!li || !dot || !inSight(dot)) return null;
    return { point: tip(dot, 7, 9), press: li.querySelector<HTMLElement>("button[data-m4-opens]"), mark: li };
  }
  if (target === "play:all") {
    const button = [...root.querySelectorAll<HTMLElement>(`button.${m4.playAll}`)].find(inSight);
    if (!button) return null;
    const box = button.getBoundingClientRect();
    return { point: touch ? middle(button) : { x: box.left + box.width * 0.6, y: box.top + box.height / 2 + 4 }, press: button, mark: null };
  }
  if (target === "play:shut") {
    const button = root.querySelector<HTMLElement>(`dialog[data-m4-play][open] button[aria-label="${PLAY_COPY.close}"]`);
    return button ? { point: tip(button, 2, 3), press: button, mark: null } : null;
  }
  if (target === "rest:start") return { point: { x: window.innerWidth * 0.3, y: window.innerHeight * 0.74 }, press: null, mark: null };
  if (target === "rest:play") {
    const play = find(root, "play:all", touch);
    return play ? { point: { x: play.point.x + 132, y: play.point.y + 92 }, press: null, mark: null } : null;
  }
  const viewer = root.querySelector<HTMLDialogElement>("dialog[data-m4-viewer][open]:not([data-m4-play])");
  if (!viewer) return null;
  const back = viewer.querySelector<HTMLElement>(`button[aria-label="${PHOTO_COPY.earlier}"]`);
  if (target === "viewer:back") return back ? { point: tip(back, 2, 3), press: back, mark: null } : null;
  if (target === "viewer:next") {
    const next = viewer.querySelector<HTMLElement>(`button[aria-label="${PHOTO_COPY.later}"]`);
    return next ? { point: tip(next, 2, 3), press: next, mark: null } : null;
  }
  // The dark beside the photo, under the way back: a press there puts the photo down.
  const frame = viewer.querySelector<HTMLElement>("[data-viewer-keep]");
  if (!back || !frame) return null;
  const from = back.getBoundingClientRect();
  return { point: { x: Math.max(from.left + 12, Math.min(from.right + 30, frame.getBoundingClientRect().left - 28)), y: from.bottom + 58 }, press: viewer, mark: null };
}

/** Real frames. Under a film's paused clock the page's own are stopped, so the harness's are used. */
function frames(n: number): Promise<void> {
  if (window.__cap) return window.__cap.frames(n);
  return new Promise((resolve) => {
    let seen = 0;
    const next = () => { seen += 1; if (seen >= n) resolve(); else requestAnimationFrame(next); };
    requestAnimationFrame(next);
  });
}

/** Every photo the script shows, fetched and decoded before the first cue, so nothing arrives late. */
function photosToDecode(photos: TimelineShowcaseProps["photos"], script: Script): string[] {
  const sets = Object.values(photos);
  if (script.pointer === "touch") {
    // The covers on the page, and what Play all shows in its first photos, both sizes.
    return [...sets.map((set) => set[0]?.small), ...sets.slice(0, 2).flatMap((set) => set.flatMap((photo) => [photo.small, photo.large])), sets.at(-1)?.[0]?.large].filter((src): src is string => Boolean(src));
  }
  // Every small one (a photo held up asks for all of its date's), and the wedding day large.
  return [...sets.flatMap((set) => set.map((photo) => photo.small)), ...(sets.at(-1) ?? []).map((photo) => photo.large)];
}

function Arrow() {
  return (
    <svg width="13" height="20" viewBox="0 0 13 20" aria-hidden="true">
      <path d="M1.5 1.5v14.2l3.5-3.3 2.5 5.8 2.3-1-2.5-5.6h4.6z" fill="rgb(255 255 255)" stroke="rgb(18 17 16)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function TimelineShowcase({ days, photos, mode, startAt, autoplay }: TimelineShowcaseProps) {
  const reduced = useSyncExternalStore(subscribeReduced, reducedNow, reducedOnServer);
  // Less motion: no script at all, and the page that is left on show at the end.
  const still = mode === "script" && reduced;
  const [day, setDay] = useState<ShowcaseDay>("planning");
  /** One more each time the page arrives, so it is drawn afresh and its own entrances play. */
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState<number | null>(null);
  /** The visitor has taken over: the page is theirs, and "Replay" is offered. */
  const [handed, setHanded] = useState(false);
  const scripted = mode === "script" && !still && !handed;

  const rootRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const replayRef = useRef<() => void>(() => undefined);

  const options = useMemo<M4Options>(() => ({ viewer: "guest", shareUrl: null, feedUrl: null, photos }), [photos]);

  useEffect(() => {
    const root = rootRef.current;
    const veil = veilRef.current;
    const pointer = pointerRef.current;
    if (mode !== "script" || still || !root || !veil || !pointer) return;

    const script = scriptFor(window.innerWidth);
    const touch = script.pointer === "touch";
    const clock = createClock(() => performance.now(), script.durationMs);
    pointer.dataset.kind = script.pointer;

    /** The last moment drawn. Below zero: nothing yet, so the cues at zero are still to come. */
    let last = -1;
    let over = false;
    let gone = false;
    let wanted = autoplay && startAt === null;
    let visible = false;
    let ready = false;
    let loop = 0;
    /** Each jump has its own number, so one that is overtaken stops. */
    let turn = 0;
    /** How many jumps are under way. A film's frame-by-frame seek waits for none. */
    let jumping = 0;
    let shownEntrance: number | null = null;
    let peeked: HTMLElement | null = null;
    let hovered: HTMLElement | null = null;
    let dialogs = 0;
    let turning: { skipTransition(): void } | null = null;
    const places = new Map<Target, Point>();
    const born = new WeakMap<Animation, number>();
    const held = new Set<Animation>();

    const place = (target: Target): Point => {
      const found = find(root, target, touch);
      if (found) places.set(target, found.point);
      return places.get(target) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    };

    const letGo = () => {
      peeked?.removeAttribute("data-peek");
      hovered?.removeAttribute("data-hover");
      peeked = null;
      hovered = null;
    };

    /** One act, done to the real page. `atOnce` is for playing up to a moment: no fade between days. */
    const act = (cue: Act, atOnce: boolean) => {
      if (cue.do === "enter") {
        letGo();
        places.clear();
        shownEntrance = 0;
        flushSync(() => { setRun((n) => n + 1); setDay("planning"); setEntrance(0); });
      } else if (cue.do === "peek") {
        peeked?.removeAttribute("data-peek");
        peeked = cue.mark === null ? null : find(root, `mark:${cue.mark}`, touch)?.mark ?? null;
        peeked?.setAttribute("data-peek", "");
      } else if (cue.do === "hover") {
        hovered?.removeAttribute("data-hover");
        hovered = cue.on ? find(root, cue.on, touch)?.press ?? null : null;
        hovered?.setAttribute("data-hover", "");
      } else if (cue.do === "press" || cue.do === "tap") {
        find(root, cue.on, touch)?.press?.click();
      } else if (cue.do === "day") {
        const change = () => flushSync(() => setDay(cue.day));
        const start = (document as Document & { startViewTransition?: (update: () => void) => { skipTransition(): void; finished: Promise<void> } }).startViewTransition;
        if (atOnce || cue.fadeMs <= 0 || typeof start !== "function") change();
        else {
          // The whole page as it was fades into the whole page as it is: opacity only, and whatever is the same in both does not move.
          document.documentElement.style.setProperty("--showcase-turn", `${cue.fadeMs}ms`);
          const made = start.call(document, change);
          turning = made;
          void made.finished.then(() => { if (turning === made) turning = null; }, () => undefined);
        }
      }
    };

    /** Everything this file draws itself, at `ms`. */
    const draw = (ms: number) => {
      const arriving = entranceAt(script, ms);
      if (arriving !== shownEntrance) {
        shownEntrance = arriving;
        flushSync(() => setEntrance(arriving));
      }
      const white = veilAt(script, ms);
      veil.style.opacity = String(Math.round(white * 1000) / 1000);
      veil.style.visibility = white <= 0 ? "hidden" : "visible";
      // The viewer is in the top layer, and the pointer must be over it: it is put there again whenever a dialog comes or goes.
      const open = document.querySelectorAll("dialog[open]").length;
      if (typeof pointer.showPopover === "function" && (open !== dialogs || !pointer.matches(":popover-open"))) {
        dialogs = open;
        if (pointer.matches(":popover-open")) pointer.hidePopover();
        pointer.showPopover();
      }
      const at = pointerAt(script, ms);
      if (!at || at.opacity <= 0) { pointer.style.opacity = "0"; return; }
      const to = place(at.to);
      const here = at.along >= 1 ? to : arcPoint(place(at.from), to, at.along, at.bow);
      pointer.style.opacity = String(Math.round(at.opacity * 1000) / 1000);
      pointer.style.transform = `translate(${Math.round(here.x * 10) / 10}px, ${Math.round(here.y * 10) / 10}px)`;
      pointer.style.setProperty("--press", String(Math.round(at.scale * 1000) / 1000));
    };

    /** On from the last moment to `ms`: what happens on the way, then the picture. */
    const step = (ms: number) => {
      for (const cue of actsBetween(script, last, ms)) act(cue, false);
      last = ms;
      draw(ms);
    };

    // ── Playing up to a moment (`?t=`, a seek backwards, Replay) ─────────────
    /** The product's animations, put where they would be at `ms`: each is counted from the act that started it. */
    const forward = (ms: number) => {
      for (const running of document.getAnimations()) {
        const from = born.get(running);
        if (from === undefined) continue;
        const end = Number(running.effect?.getComputedTiming().endTime ?? Infinity);
        if (Number.isFinite(end) && ms - from >= end) { try { running.finish(); } catch { /* nothing to finish */ } continue; }
        running.pause();
        held.add(running);
        running.currentTime = Math.max(0, ms - from);
      }
    };
    const adopt = (ms: number) => {
      for (const running of document.getAnimations()) {
        if (born.has(running)) continue;
        born.set(running, ms);
        running.pause();
        held.add(running);
        running.currentTime = 0;
      }
    };
    const jump = async (ms: number) => {
      jumping += 1;
      try { await jumpTo(ms); } finally { jumping -= 1; }
    };
    const jumpTo = async (ms: number) => {
      const mine = ++turn;
      cancelAnimationFrame(loop);
      loop = 0;
      clock.pause();
      turning?.skipTransition();
      last = -1;
      for (const cue of actsBetween(script, -1, ms)) {
        forward(cue.at);
        act(cue, true);
        // React commits, the photo held up is decoded and says so, and the animations that follow are made.
        await frames(4);
        if (mine !== turn) return;
        adopt(cue.at);
        // What closes does so on a timer of the product's own.
        if ((cue.do === "press" && cue.on === "viewer:outside") || (cue.do === "tap" && cue.on === "play:shut")) {
          await new Promise((resolve) => window.setTimeout(resolve, CLOSES_WITHIN_MS));
          if (mine !== turn) return;
        }
      }
      forward(ms);
      last = ms;
      clock.seek(ms);
      draw(ms);
      await frames(2);
      if (mine !== turn) return;
      forward(ms);
      draw(ms);
    };

    // ── Playing ──────────────────────────────────────────────────────────────
    const run = () => {
      cancelAnimationFrame(loop);
      const tick = () => {
        loop = requestAnimationFrame(tick);
        const now = clock.read();
        if (now.laps > 0) last = -1;
        step(now.ms);
      };
      loop = requestAnimationFrame(tick);
    };
    const resume = () => {
      for (const running of held) { if (running.playState === "paused") running.play(); }
      held.clear();
      clock.play();
      run();
    };
    const rest = () => {
      cancelAnimationFrame(loop);
      loop = 0;
      clock.pause();
      // The product's own motion waits with it, so the two are still in step when it comes back.
      for (const running of document.getAnimations()) {
        if (running.playState !== "running") continue;
        running.pause();
        held.add(running);
      }
    };
    /** It plays only while it is wanted, ready, and at least two fifths in sight. */
    const settle = () => {
      if (over || gone) return;
      const should = wanted && ready && visible && !document.hidden;
      if (should && !clock.playing) resume();
      else if (!should && clock.playing) rest();
    };

    // ── The visitor takes over ───────────────────────────────────────────────
    const handOver = (event: Event) => {
      if (over || !event.isTrusted) return;
      over = true;
      turn += 1;
      cancelAnimationFrame(loop);
      loop = 0;
      clock.pause();
      turning?.skipTransition();
      for (const running of held) { if (running.playState === "paused") running.play(); }
      held.clear();
      letGo();
      pointer.style.opacity = "0";
      veil.style.opacity = "0";
      veil.style.visibility = "hidden";
      shownEntrance = null;
      setEntrance(null);
      setHanded(true);
    };
    replayRef.current = () => {
      over = false;
      wanted = true;
      last = -1;
      clock.seek(0);
      veil.style.opacity = "1";
      veil.style.visibility = "visible";
      setHanded(false);
      settle();
    };
    window.addEventListener("pointerdown", handOver, true);
    window.addEventListener("keydown", handOver, true);
    window.addEventListener("touchstart", handOver, { capture: true, passive: true });

    const onResize = () => places.clear();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", settle);
    const watcher = new IntersectionObserver((entries) => {
      visible = (entries.at(-1)?.intersectionRatio ?? 0) >= 0.4;
      settle();
    }, { threshold: [0, 0.4, 1] });
    if (sentinelRef.current) watcher.observe(sentinelRef.current);

    const keep: HTMLImageElement[] = [];
    const decoded = photosToDecode(photos, script).map((src) => {
      const image = new Image();
      image.src = src;
      keep.push(image);
      return image.decode().catch(() => undefined);
    });
    const whenReady = Promise.all([document.fonts.ready, ...decoded]).then(async () => {
      if (gone) return;
      if (startAt !== null) await jump(startAt);
      else draw(0);
      ready = true;
      settle();
    });

    window.__showcase = {
      durationMs: script.durationMs,
      script: script.name,
      seek(ms) {
        const to = Math.max(0, Math.min(ms, script.durationMs));
        // A film goes forward a frame at a time, and each frame must be drawn before it is taken.
        if (!over && jumping === 0 && to >= last && to - Math.max(0, last) <= 120) {
          cancelAnimationFrame(loop);
          loop = 0;
          wanted = false;
          clock.pause();
          clock.seek(to);
          step(to);
          return;
        }
        wanted = false;
        over = false;
        return jump(to);
      },
      play() { wanted = true; over = false; settle(); },
      pause() { wanted = false; settle(); },
      ready: whenReady,
    };

    return () => {
      gone = true;
      turn += 1;
      cancelAnimationFrame(loop);
      turning?.skipTransition();
      letGo();
      watcher.disconnect();
      window.removeEventListener("pointerdown", handOver, true);
      window.removeEventListener("keydown", handOver, true);
      window.removeEventListener("touchstart", handOver, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", settle);
      delete window.__showcase;
      keep.length = 0;
    };
    // The script is chosen once, as the page opens. The fixture never changes under it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, still]);

  /** Less motion: "Play" starts the real Play all, which opens paused there and moves only when asked. */
  const playAll = useCallback(() => {
    const button = [...(rootRef.current?.querySelectorAll<HTMLElement>(`button.${m4.playAll}`) ?? [])].find(inSight);
    button?.click();
  }, []);

  const shownDay = still ? "after" : day;
  return (
    <div ref={rootRef} className={css.page} data-showcase="" data-scripted={scripted ? "" : undefined} data-pill={mode === "script" && (handed || still) ? "" : undefined}>
      <main className="contents">
        <M4Timeline
          key={run}
          dto={days[shownDay]}
          options={options}
          viewSwitch={<M4Brand />}
          shareControl={<GuestShare label={days[shownDay].label} url={PRODUCT_MARKETING_URLS.timeline} />}
          footerHref={`${PRODUCT_MARKETING_URLS.timeline}?src=showcase`}
          entrance={scripted ? entrance : null}
        />
      </main>
      {mode === "script" ? (
        <>
          <div ref={sentinelRef} className={css.sentinel} aria-hidden="true" />
          <div ref={veilRef} className={css.veil} data-showcase-veil="" aria-hidden="true" style={still || handed ? { opacity: 0, visibility: "hidden" } : undefined} />
          <div ref={pointerRef} popover="manual" className={css.pointer} aria-hidden="true"><Arrow /><span /></div>
          {handed || still ? (
            <div className={`${m4.m4Sheet} ${css.pillPlace}`}>
              <button type="button" className={`${m4.btnOutline} ${css.pill}`} aria-haspopup={still ? "dialog" : undefined} onClick={still ? playAll : () => replayRef.current()}>
                {still ? (
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.4v15.2a1 1 0 0 0 1.52.85l12.4-7.6a1 1 0 0 0 0-1.7L8.52 3.55A1 1 0 0 0 7 4.4z" /></svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4.5V9h4.5" /></svg>
                )}
                {still ? "Play" : "Replay"}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
