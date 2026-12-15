"use client";

/**
 * The Timeline showcase: the real guest page for Mara & Finn, played by a
 * script. Nothing is redrawn. The page is `M4Timeline`, as a share link draws
 * it; the script (`showcase-script.ts`) moves a drawn pointer, holds photos up
 * through `data-peek`, clicks the real controls, and turns the page's day by
 * giving the same mounted page another day's dates. Where a day turns in
 * sight, what differs is faded out before and in after (opacity only), and the
 * count and the line run to the day on the script's clock.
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
 *
 * Inside a frame it keeps to itself. The script's presses never take the
 * keyboard from the page that frames it (`quietFocus`), and that page is told
 * two things and may say one, by name and never to `*` (`showcase-embed.ts`).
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
  actsBetween, arcPoint, createClock, daysGoneAt, entranceAt, pointerAt, scriptFor, turnAt, veilAt, wordsAt,
  type Act, type Point, type Script, type ShowcaseDay, type Target,
} from "./showcase-script";
import { isShowcaseHostHandover, showcaseMessage, showcasePostTargets, type ShowcaseMessage } from "./showcase-embed";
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
  /** The origins that may frame this page (the route's `frame-ancestors`): the only ones it posts to or hears. */
  frameOrigins: readonly string[];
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
/** How the player's way forward begins what it says aloud ("Next moment: Venue booked"). */
const PLAY_NEXT = "Next moment";

const inSight = (el: Element) => el.getClientRects().length > 0 && (el as HTMLElement).checkVisibility?.() !== false;
const middle = (el: Element): Point => { const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };

/** Where a target is on the page now, and what a press there clicks. Null while it is not on the page. */
function find(root: HTMLElement, target: Target, touch: boolean): { point: Point; press: HTMLElement | null; mark: HTMLElement | null } | null {
  // A round control: the pointer's tip stands on the padding, down and right of the glyph, so the glyph is never covered.
  const beside = (el: Element): Point => { const at = middle(el); return touch ? at : { x: at.x + 8, y: at.y + 8 }; };
  if (target.startsWith("mark:")) {
    const li = root.querySelectorAll<HTMLElement>(`.${m4.railList} > li`)[Number(target.slice(5))];
    const dot = li?.querySelector("[data-m4-mark]");
    if (!li || !dot || !inSight(dot)) return null;
    // The middle of its photo: never the flag in its corner.
    return { point: middle(dot), press: li.querySelector<HTMLElement>("button[data-m4-opens]"), mark: li };
  }
  if (target === "share" || target === "rest:share") {
    // Share by its own name: Play all stands beside it in the header.
    const button = [...root.querySelectorAll<HTMLElement>(`.${m4.headerRight} button[data-m4-share]`)].find(inSight);
    if (!button) return null;
    const box = button.getBoundingClientRect();
    // On the padding after its words. It keeps its right edge when the words change, so the tip stays on it.
    const point = touch ? middle(button) : { x: box.right - 12, y: box.top + box.height / 2 + 3 };
    if (target === "share") return { point, press: button, mark: null };
    // Where it comes back into view: over nothing, left of the day's photo and level with its top.
    const photo = [...root.querySelectorAll<HTMLElement>(`.${m4.backPhoto}`)].find(inSight)?.getBoundingClientRect();
    return { point: photo ? { x: photo.left - 110, y: photo.top + 10 } : { x: point.x - 600, y: point.y + 80 }, press: null, mark: null };
  }
  if (target === "play:all") {
    const button = [...root.querySelectorAll<HTMLElement>(`button.${m4.playAll}`)].find(inSight);
    return button ? { point: middle(button), press: button, mark: null } : null;
  }
  if (target === "play:shut" || target === "play:next") {
    const button = root.querySelector<HTMLElement>(`dialog[data-m4-play][open] button[aria-label${target === "play:shut" ? `="${PLAY_COPY.close}"` : `^="${PLAY_NEXT}"`}]`);
    return button ? { point: touch ? middle(button) : beside(button), press: button, mark: null } : null;
  }
  if (target === "rest:start") {
    // Over nothing: the white between the count's words and the day's panel.
    const words = [...root.querySelectorAll<HTMLElement>(`.${m4.units}`)].find(inSight)?.getBoundingClientRect();
    const panel = [...root.querySelectorAll<HTMLElement>(`.${m4.panel}`)].find(inSight)?.getBoundingClientRect();
    if (words && panel && panel.left - words.right > 120) return { point: { x: (words.right + panel.left) / 2, y: words.top - 24 }, press: null, mark: null };
    return { point: { x: window.innerWidth * 0.56, y: window.innerHeight * 0.3 }, press: null, mark: null };
  }
  const viewer = root.querySelector<HTMLDialogElement>("dialog[data-m4-viewer][open]:not([data-m4-play])");
  if (!viewer) return null;
  const back = viewer.querySelector<HTMLElement>(`button[aria-label="${PHOTO_COPY.earlier}"]`);
  if (target === "viewer:back") return back ? { point: beside(back), press: back, mark: null } : null;
  if (target === "viewer:next") {
    const next = viewer.querySelector<HTMLElement>(`button[aria-label="${PHOTO_COPY.later}"]`);
    return next ? { point: beside(next), press: next, mark: null } : null;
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
  const day = sets.at(-1) ?? [];
  // A phone: the covers on the page, and each moment's first photo as Play all shows it, both sizes.
  if (script.pointer === "touch") return [...sets.flatMap((set) => (set[0] ? [set[0].small, set[0].large] : [])), ...day.map((photo) => photo.large)];
  // Every small one (a photo held up asks for all of its date's), and the wedding day large.
  return [...sets.flatMap((set) => set.map((photo) => photo.small)), ...day.map((photo) => photo.large)];
}

const framed = () => window.parent !== window;

/** Tell the page that frames this one, if one does and it is on the list. Each post names its origin. */
function tellHost(allowed: readonly string[], type: ShowcaseMessage["type"]) {
  if (!framed()) return;
  const targets = showcasePostTargets(allowed, { ancestorOrigin: window.location.ancestorOrigins?.[0], referrer: document.referrer });
  for (const origin of targets) window.parent.postMessage(showcaseMessage(type), origin);
}

/**
 * Inside a frame, while the script is the one pressing, nothing it opens takes
 * the keyboard: a frame that focuses something pulls focus out of the page
 * around it, and nobody asked for that. The page's own `focus()` calls are
 * kept back, and a dialog is opened with nothing in it to land on. What would
 * have been focused is remembered, and `release(true)`, on the visitor's own
 * press or key, puts the keyboard there if a dialog is open: so Space, the
 * arrows and Escape are where the product means them to be.
 *
 * A page that is not framed is left alone, and so is every frame of a film.
 */
function quietFocus(): { release(giveFocus: boolean): void } {
  if (!framed()) return { release: () => undefined };
  let wanted: HTMLElement | null = null;
  const protos = [HTMLElement.prototype, SVGElement.prototype] as const;
  const kept = protos.map((proto) => proto.focus);
  const note = (el: Element) => { if (el instanceof HTMLElement) wanted = el; };
  protos.forEach((proto) => {
    proto.focus = function quiet(this: HTMLElement | SVGElement) { note(this); };
  });
  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function quiet(this: HTMLDialogElement) {
    const was = this.inert;
    wanted = this.querySelector<HTMLElement>("[autofocus]") ?? this.querySelector<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? this;
    // Inert for the length of the call: the dialog opens, and its focusing steps find nowhere to go.
    this.inert = true;
    try { showModal.call(this); } finally { this.inert = was; }
  };
  let released = false;
  return {
    release(giveFocus) {
      if (released) return;
      released = true;
      protos.forEach((proto, i) => { proto.focus = kept[i]; });
      HTMLDialogElement.prototype.showModal = showModal;
      const to = wanted;
      wanted = null;
      if (!giveFocus || !to) return;
      const give = () => {
        const dialog = to.isConnected ? to.closest<HTMLDialogElement>("dialog[open]") : null;
        if (dialog && !dialog.contains(document.activeElement)) to.focus({ preventScroll: true });
      };
      // Now, for a key. And once more a frame on: a press that landed on the page under the script leaves focus on nothing.
      give();
      requestAnimationFrame(give);
    },
  };
}

/** A clean arrow: ink, with a white edge 1.5px wide outside it (the stroke is drawn first, and half of it is under the fill). */
function Arrow() {
  return (
    <svg viewBox="0 0 17 24" aria-hidden="true">
      <path d="M2 2v16.6l4.2-3.9 2.9 6.8 2.7-1.15-2.9-6.65h5.6z" fill="rgb(18 17 16)" stroke="rgb(255 255 255)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  );
}

export function TimelineShowcase({ days, photos, mode, startAt, autoplay, frameOrigins }: TimelineShowcaseProps) {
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
  /** While the script is the one pressing, Share shows what a copy shows and sends nothing anywhere. */
  const scriptedRef = useRef(scripted);
  useEffect(() => { scriptedRef.current = scripted; }, [scripted]);
  const pressedByScript = useCallback(() => scriptedRef.current, []);

  const options = useMemo<M4Options>(() => ({ viewer: "guest", shareUrl: null, feedUrl: null, photos }), [photos]);

  // With no script to wait for (less motion, or the page by itself), the first frame is ready once its type is.
  useEffect(() => {
    if (mode === "script" && !still) return;
    let gone = false;
    void document.fonts.ready.then(() => { if (!gone) tellHost(frameOrigins, "ready"); });
    return () => { gone = true; };
    // The list is the route's, and does not change under the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, still]);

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
    const peeked = new Map<number, HTMLElement>();
    let hovered: HTMLElement | null = null;
    let dialogs = 0;
    /** What the script has faded itself, to be given back as it was. */
    const dressed = new Set<HTMLElement>();
    /** How far the line had been gone along before the days went by. */
    let lineFrom: number | null = null;
    const places = new Map<Target, Point>();
    const born = new WeakMap<Animation, number>();
    const held = new Set<Animation>();
    /** In a frame, the script's presses leave the keyboard where it is. */
    let quiet = quietFocus();

    const place = (target: Target): Point => {
      const found = find(root, target, touch);
      if (found) places.set(target, found.point);
      return places.get(target) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    };

    /** Opacity on the script's clock, with no transition of the product's own to lag behind it. At 1 it is the page's again. */
    const dress = (el: HTMLElement, opacity: number, gone = false) => {
      if (opacity >= 1) {
        if (!dressed.delete(el)) return;
        el.style.opacity = "";
        el.style.transition = "";
        el.style.visibility = "";
        return;
      }
      dressed.add(el);
      el.style.transition = "none";
      el.style.opacity = String(Math.round(opacity * 1000) / 1000);
      el.style.visibility = gone && opacity <= 0 ? "hidden" : "";
    };
    const letGo = () => {
      for (const li of peeked.values()) li.removeAttribute("data-peek");
      hovered?.removeAttribute("data-hover");
      peeked.clear();
      hovered = null;
      for (const el of [...dressed]) dress(el, 1);
      // The line is the page's again: as far along as it was, unless the day has turned and the page has said so itself.
      const done = root.querySelector<HTMLElement>(`.${m4.stage} .${m4.railDone}`);
      if (done && lineFrom !== null && Number.isFinite(lineFrom) && daysGoneAt(script, Math.max(0, last)) !== null) done.style.width = `${lineFrom}px`;
      lineFrom = null;
    };

    /** One act, done to the real page. */
    const act = (cue: Act) => {
      if (cue.do === "enter") {
        letGo();
        places.clear();
        shownEntrance = 0;
        flushSync(() => { setRun((n) => n + 1); setDay("planning"); setEntrance(0); });
      } else if (cue.do === "peek") {
        const li = find(root, `mark:${cue.mark}`, touch)?.mark;
        if (li) { peeked.set(cue.mark, li); li.setAttribute("data-peek", ""); }
      } else if (cue.do === "drop") {
        peeked.get(cue.mark)?.removeAttribute("data-peek");
        peeked.delete(cue.mark);
      } else if (cue.do === "hover") {
        hovered?.removeAttribute("data-hover");
        hovered = cue.on ? find(root, cue.on, touch)?.press ?? null : null;
        hovered?.setAttribute("data-hover", "");
      } else if (cue.do === "press" || cue.do === "tap") {
        find(root, cue.on, touch)?.press?.click();
      } else if (cue.do === "day") {
        // The same mounted page, given another day's dates. What is seen of it is `draw`'s to say.
        flushSync(() => setDay(cue.day));
      }
    };

    /** Everything this file draws itself, at `ms`. */
    const draw = (ms: number) => {
      const arriving = entranceAt(script, ms);
      if (arriving !== shownEntrance) {
        shownEntrance = arriving;
        flushSync(() => setEntrance(arriving));
      }
      for (const el of dressed) if (!el.isConnected) dressed.delete(el);
      // A day turning in sight: what differs is faded through, the count and what stands with it first, then the blocks under the line.
      const turn = turnAt(script, ms);
      if (turn.hero < 1 || turn.lower < 1 || dressed.size > 0) {
        for (const el of root.querySelectorAll<HTMLElement>(`.${m4.stage} [data-m4-count], .${m4.stage} .${m4.panelFoot}, .${m4.stage} .${m4.flagNext}`)) dress(el, turn.hero);
        for (const el of root.querySelectorAll<HTMLElement>(`.${m4.stage} > .${m4.bottom}, .${m4.stage} > .${m4.footer}`)) dress(el, turn.lower);
      }
      // As the days go by the line is gone along as far as the day, by the count's own motion. The page says the same once the day turns.
      const gone = daysGoneAt(script, ms);
      if (gone !== null) {
        const done = root.querySelector<HTMLElement>(`.${m4.stage} .${m4.railDone}`);
        const whole = parseFloat(root.querySelector<HTMLElement>(`.${m4.stage} .${m4.rail}`)?.style.width ?? "");
        if (done && Number.isFinite(whole)) {
          lineFrom ??= parseFloat(done.style.width);
          if (Number.isFinite(lineFrom)) done.style.width = `${Math.round((lineFrom + (whole - lineFrom) * gone) * 100) / 100}px`;
        }
      }
      // The viewer's words go before the photo is put down, and are out of the way of the product's own fade.
      const words = wordsAt(script, ms);
      if (words < 1) for (const el of document.querySelectorAll<HTMLElement>("dialog[data-m4-viewer][open] [data-viewer-words]")) dress(el, words, true);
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
      for (const cue of actsBetween(script, last, ms)) act(cue);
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
      last = -1;
      for (const cue of actsBetween(script, -1, ms)) {
        forward(cue.at);
        act(cue);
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
    /** `byHand`: the visitor's own press or key in this page, which may be given the keyboard. The framing page's word may not. */
    const takeOver = (byHand: boolean) => {
      if (over) return;
      over = true;
      quiet.release(byHand);
      turn += 1;
      cancelAnimationFrame(loop);
      loop = 0;
      clock.pause();
      for (const running of held) { if (running.playState === "paused") running.play(); }
      held.clear();
      letGo();
      pointer.style.opacity = "0";
      veil.style.opacity = "0";
      veil.style.visibility = "hidden";
      shownEntrance = null;
      setEntrance(null);
      setHanded(true);
      tellHost(frameOrigins, "handover");
    };
    const handOver = (event: Event) => { if (event.isTrusted) takeOver(true); };
    /** The page that frames this one may say the visitor has taken over (a press on its own "use it yourself", say). */
    const onMessage = (event: MessageEvent) => {
      if (isShowcaseHostHandover(frameOrigins, { origin: event.origin, fromParent: framed() && event.source === window.parent, data: event.data })) takeOver(false);
    };
    window.addEventListener("message", onMessage);
    replayRef.current = () => {
      quiet.release(false);
      quiet = quietFocus();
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
      tellHost(frameOrigins, "ready");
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
        if (over) { over = false; quiet = quietFocus(); }
        return jump(to);
      },
      play() { wanted = true; if (over) { over = false; quiet = quietFocus(); } settle(); },
      pause() { wanted = false; settle(); },
      ready: whenReady,
    };

    return () => {
      gone = true;
      turn += 1;
      cancelAnimationFrame(loop);
      letGo();
      watcher.disconnect();
      quiet.release(false);
      window.removeEventListener("message", onMessage);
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
    <div ref={rootRef} className={css.page} data-showcase="" data-scripted={scripted ? "" : undefined}>
      {mode === "script" && (handed || still) ? (
        <div className={`${m4.m4Sheet} ${css.pillPlace}`}>
          <button type="button" className={`${m4.btnOutline} ${css.pill}`} aria-label={still ? "Play" : "Replay"} aria-haspopup={still ? "dialog" : undefined} onClick={still ? playAll : () => replayRef.current()}>
            {still ? (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.4v15.2a1 1 0 0 0 1.52.85l12.4-7.6a1 1 0 0 0 0-1.7L8.52 3.55A1 1 0 0 0 7 4.4z" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4.5V9h4.5" /></svg>
            )}
            <span>{still ? "Play" : "Replay"}</span>
          </button>
        </div>
      ) : null}
      <main className="contents">
        <M4Timeline
          key={run}
          dto={days[shownDay]}
          options={options}
          viewSwitch={<M4Brand />}
          shareControl={<GuestShare label={days[shownDay].label} url={PRODUCT_MARKETING_URLS.timeline} scripted={pressedByScript} />}
          footerHref={`${PRODUCT_MARKETING_URLS.timeline}?src=showcase`}
          entrance={scripted ? entrance : null}
        />
      </main>
      {mode === "script" ? (
        <>
          <div ref={sentinelRef} className={css.sentinel} aria-hidden="true" />
          <div ref={veilRef} className={css.veil} data-showcase-veil="" aria-hidden="true" style={still || handed ? { opacity: 0, visibility: "hidden" } : undefined} />
          <div ref={pointerRef} popover="manual" className={css.pointer} aria-hidden="true"><Arrow /><span /></div>
        </>
      ) : null}
    </div>
  );
}
