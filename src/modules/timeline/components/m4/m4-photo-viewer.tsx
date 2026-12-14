"use client";

/**
 * One photo, large. It is picked up from where it lay on the page, held, and
 * put back there: a press, Escape, a press outside, or a flick up or down all
 * put it down. Sideways goes to the next one: a date's own photos first, then
 * the next date along the line.
 *
 * A native modal `dialog`, so it stands over the owner's card and sheet, holds
 * the keyboard, and hands focus back to what opened it.
 *
 * Play all is the same dark room, playing by itself (`PlayAllViewer`). What
 * plays, for how long, and what each key does is `m4-play-model`.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { M4Mark } from "./m4-model";
import { PHOTO_COPY, altOf, howFar, liftFrom, type M4Photo } from "./m4-photo-model";
import { PLAY_COPY, initialPlayState, nextMomentTitle, playReducer, segmentFills, type PlayAction, type PlayState, type PlayTimeline } from "./m4-play-model";
import m4 from "./m4.module.css";
import styles from "./m4-photo.module.css";

export type ViewerPhoto = Readonly<{ id: string; /** The date it belongs to. */ dateId: string; title: string; /** "Saturday 20 December 2025 · 7 months ago" */ when: string; detail: string | null; photo: M4Photo }>;

/**
 * One date's photos, in order. The cover goes by the date's own id, which is
 * where it lies on the page; the others by `id/1`, `id/2`, which lie nowhere,
 * so they are never lifted from the cover's place or put down on it.
 */
export function framesOf(date: Readonly<{ id: string; title: string; when: string; detail: string | null }>, photos: readonly M4Photo[]): ViewerPhoto[] {
  return photos.map((photo, n) => ({
    id: n === 0 ? date.id : `${date.id}/${n}`,
    dateId: date.id,
    title: date.title,
    when: photos.length > 1 ? `${date.when} · Photo ${n + 1} of ${photos.length}` : date.when,
    detail: date.detail,
    photo,
  }));
}

/** Every photo on the line, in the line's order: a date's own photos, then the next date's. */
export function viewerPhotos(marks: readonly M4Mark[]): ViewerPhoto[] {
  return marks.flatMap((mark) => framesOf({ id: mark.id, title: mark.title, when: `${mark.dateLong} · ${howFar(mark.daysUntil)}`, detail: mark.detail }, mark.photos));
}

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const LIFT_MS = 380;
const DOWN_MS = 240;
/** Going along: the next one comes in over the one before. */
const ALONG_MS = 260;
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Everywhere this photo lies on the page, behind the viewer. */
const lying = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-m4-photo="${CSS.escape(id)}"]`)].filter((el) => !el.closest("[data-m4-viewer]"));

/** The one to pick up: the largest in sight. */
function pickFrom(id: string) {
  const seen = lying(id).flatMap((el) => {
    const box = el.getBoundingClientRect();
    const inSight = box.width > 0 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
    if (!inSight || el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) return [];
    const round = getComputedStyle(el).borderTopLeftRadius;
    const radius = round.endsWith("%") ? (Math.min(box.width, box.height) * parseFloat(round)) / 100 : parseFloat(round) || 0;
    return [{ left: box.left, top: box.top, width: box.width, height: box.height, radius }];
  });
  return seen.sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? null;
}

function Arrow({ back }: { back?: boolean }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={back ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>;
}

/** The small one first, because it is already here; the large one over it as soon as it is. */
function Picture({ title, photo }: { title: string; photo: M4Photo }) {
  const [large, setLarge] = useState<"coming" | "here" | "broken">("coming");
  const [small, setSmall] = useState(true);
  if (large === "broken" && !small) return <span className={styles.missing}>{PHOTO_COPY.broken}</span>;
  return (
    <>
      {small ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, and already sized
        <img src={photo.small} alt="" draggable={false} onError={() => setSmall(false)} />
      ) : null}
      {large === "broken" ? <span className={m4.sr}>{altOf(photo, title)}</span> : (
        // eslint-disable-next-line @next/next/no-img-element -- private, and already sized
        <img
          ref={(el) => { if (el?.complete && el.naturalWidth > 0) setLarge("here"); }}
          src={photo.large}
          alt={altOf(photo, title)}
          draggable={false}
          className={styles.large}
          data-here={large === "here" ? "" : undefined}
          onLoad={() => setLarge("here")}
          onError={() => setLarge("broken")}
        />
      )}
    </>
  );
}

type Hold = { pointer: number; x: number; y: number; at: number; way: "up" | "along" | null };

export function PhotoViewer({ photos, openId, onMove, onClose }: {
  photos: readonly ViewerPhoto[];
  openId: string;
  /** Go to another photo. Left out, there is only this one. */
  onMove?: (id: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold | null>(null);
  const leaving = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  const at = Math.max(0, photos.findIndex((photo) => photo.id === openId));
  const shown = photos[at];
  const earlier = onMove ? photos[at - 1] : undefined;
  const later = onMove ? photos[at + 1] : undefined;
  /** The one before, which stays whole beneath the one coming in, so the room is never empty. */
  const [before, setBefore] = useState<ViewerPhoto | null>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const under = before && before.id !== shown?.id ? before : null;

  // The photos either side are fetched and decoded while this one is looked at, so going along never shows an empty frame.
  const ahead = useRef<ReadonlyMap<string, HTMLImageElement>>(new Map());
  const earlierPhoto = earlier?.photo;
  const laterPhoto = later?.photo;
  useEffect(() => {
    const kept = new Map<string, HTMLImageElement>();
    for (const photo of [earlierPhoto, laterPhoto]) {
      for (const src of photo ? [photo.small, photo.large] : []) {
        let image = ahead.current.get(src);
        if (!image) {
          image = new Image();
          image.src = src;
          void image.decode?.().catch(() => undefined);
        }
        kept.set(src, image);
      }
    }
    ahead.current = kept;
  }, [earlierPhoto, laterPhoto]);
  useEffect(() => {
    if (!before) return;
    // A clock, not the animation's own end, which a hidden tab never reaches.
    const timer = window.setTimeout(() => setBefore(null), ALONG_MS);
    return () => window.clearTimeout(timer);
  }, [before]);

  // Picked up from the page, with the slightest turn of the wrist.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const frame = frameRef.current;
    if (!dialog || !frame) return;
    const from = pickFrom(openId);
    dialog.showModal();
    // The page behind stays where it is. Zooming still works.
    const hush = (event: WheelEvent) => { if (!event.ctrlKey) event.preventDefault(); };
    dialog.addEventListener("wheel", hush, { passive: false });
    if (!still()) {
      const rest = { transform: "none", clipPath: `inset(0px 0px 0px 0px round ${getComputedStyle(frame).borderTopLeftRadius})` };
      if (from) {
        frame.animate([liftFrom(from, frame.getBoundingClientRect()), rest], { duration: LIFT_MS, easing: EASE });
        tiltRef.current?.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-1.8deg)", offset: 0.4 }, { transform: "rotate(0deg)" }], { duration: LIFT_MS + 80, easing: "ease-out" });
      } else frame.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: EASE });
      veilRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      wordsRef.current?.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: 150, easing: EASE, fill: "backwards" });
    }
    return () => {
      dialog.removeEventListener("wheel", hush);
      // Run twice (development does), the second must measure the frame where it rests, not part-way up.
      for (const running of frame.getAnimations()) running.cancel();
      if (dialog.open) dialog.close();
    };
    // Once, as it opens. Going along the line is the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While it is held, its place on the page is empty.
  const shownId = shown?.id;
  useLayoutEffect(() => {
    if (!shownId) return;
    const places = lying(shownId);
    for (const el of places) el.dataset.lifted = "";
    // The page may have been drawn again while it was held: whatever lies there now is given back too.
    return () => { for (const el of [...places, ...lying(shownId)]) delete el.dataset.lifted; };
  }, [shownId]);

  const wasAt = useRef(at);
  useLayoutEffect(() => {
    const way = Math.sign(at - wasAt.current);
    wasAt.current = at;
    const frame = frameRef.current;
    if (!way || !frame) return;
    // It may be the one that was going a moment ago, come back.
    for (const running of frame.getAnimations()) running.cancel();
    frame.style.transform = "";
    if (still()) return;
    frame.animate([{ opacity: 0, transform: `translateX(${way * 56}px)` }, { opacity: 1, transform: "none" }], { duration: ALONG_MS, easing: EASE });
    // The one before is whole until the new one is nearly here, then goes: the picture never dims to the dark.
    underRef.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: ALONG_MS, easing: "linear", fill: "forwards" });
  }, [at]);

  const putDown = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const frame = frameRef.current;
    const finish = () => onCloseRef.current();
    if (!frame || still()) { finish(); return; }
    setBefore(null);
    const held = frame.style.transform || "translate(0px, 0px) scale(1)";
    for (const el of shownId ? lying(shownId) : []) delete el.dataset.lifted;
    const to = shownId ? pickFrom(shownId) : null;
    for (const el of shownId ? lying(shownId) : []) el.dataset.lifted = "";
    const radius = getComputedStyle(frame).borderTopLeftRadius;
    for (const running of frame.getAnimations()) running.cancel();
    frame.style.transform = "";
    const full = frame.getBoundingClientRect();
    const end = { duration: DOWN_MS, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "forwards" } as const;
    if (to) frame.animate([{ transform: held, clipPath: `inset(0px 0px 0px 0px round ${radius})` }, liftFrom(to, full)], end);
    else frame.animate([{ transform: held, opacity: 1 }, { transform: held, opacity: 0 }], end);
    const veil = veilRef.current;
    veil?.animate([{ opacity: getComputedStyle(veil).opacity }, { opacity: 0 }], end);
    for (const el of dialogRef.current?.querySelectorAll("[data-viewer-words]") ?? []) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" });
    // A clock, not the animation's own end, which a hidden tab never reaches.
    window.setTimeout(finish, DOWN_MS);
  }, [shownId]);

  const go = (to: ViewerPhoto | undefined) => {
    if (!to || leaving.current || !onMove) return;
    if (!still()) setBefore(shown ?? null);
    onMove(to.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // The card and the page have keys of their own, and this is in front of both.
    event.stopPropagation();
    if (event.key === "Escape") { event.preventDefault(); putDown(); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(earlier); }
    else if (event.key === "ArrowRight") { event.preventDefault(); go(later); }
  };

  // ── In the hand ───────────────────────────────────────────────────────────
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" || leaving.current) return;
    if (!event.isPrimary) { letGo(); return; }
    hold.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, way: null };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const held = hold.current;
    const frame = frameRef.current;
    if (!held || !frame || held.pointer !== event.pointerId) return;
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    if (!held.way) {
      if (Math.hypot(dx, dy) < 8) return;
      held.way = Math.abs(dx) > Math.abs(dy) ? "along" : "up";
    }
    if (held.way === "along") {
      // Nothing that way: it gives a little, and comes back.
      const free = dx > 0 ? earlier : later;
      frame.style.transform = `translate(${free ? dx : dx / 4}px, 0px) scale(1)`;
      return;
    }
    const far = Math.abs(dy);
    frame.style.transform = `translate(${dx}px, ${dy}px) scale(${1 - Math.min(0.16, far / 1800)})`;
    if (veilRef.current) veilRef.current.style.opacity = String(1 - Math.min(0.7, far / 520));
  };
  /** Not far enough: back to where it was held. */
  const letGo = () => {
    hold.current = null;
    const frame = frameRef.current;
    if (!frame) return;
    const from = frame.style.transform;
    frame.style.transform = "";
    if (veilRef.current) veilRef.current.style.opacity = "";
    if (from && !still()) frame.animate([{ transform: from }, { transform: "translate(0px, 0px) scale(1)" }], { duration: 260, easing: EASE });
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const held = hold.current;
    if (!held || held.pointer !== event.pointerId) return;
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    const quick = event.timeStamp - held.at < 260;
    if (held.way === "up" && Math.abs(dy) > (quick ? 36 : 96)) { hold.current = null; putDown(); return; }
    const next = held.way === "along" && Math.abs(dx) > (quick ? 28 : 72) ? (dx > 0 ? earlier : later) : undefined;
    if (next) { hold.current = null; go(next); return; }
    letGo();
  };

  if (!shown) return null;
  const { photo } = shown;
  return (
    <dialog
      ref={dialogRef}
      data-m4-viewer=""
      // A press on the photo or the dark leaves the keyboard here, in the dialog, so the arrows and Escape go on working.
      tabIndex={-1}
      aria-labelledby={titleId}
      className={styles.viewer}
      onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); putDown(); }}
      // A phone's back gesture can shut it without asking.
      onClose={() => { if (!dialogRef.current?.open && !leaving.current) onCloseRef.current(); }}
      // The card closes on a press outside it, and this is not outside.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        if (!(event.target as Element).closest("[data-viewer-keep]")) putDown();
      }}
    >
      <div ref={veilRef} className={styles.veil} aria-hidden="true" />
      <div className={styles.held} style={{ "--shape": photo.width / photo.height, "--full": `${photo.width}px` } as CSSProperties}>
        <div ref={tiltRef} className={styles.tilt}>
          {/* Keyed by the photo, so the one before is the very picture that was here, not another copy of it to be decoded. */}
          {under ? (
            <div key={under.id} ref={underRef} data-under="" aria-hidden="true" className={styles.frame} style={{ "--shape": under.photo.width / under.photo.height, "--full": `${under.photo.width}px` } as CSSProperties}>
              <Picture key={under.photo.large} title={under.title} photo={under.photo} />
            </div>
          ) : null}
          <div key={shown.id} ref={frameRef} data-viewer-keep="" className={styles.frame} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={letGo}>
            <Picture key={photo.large} title={shown.title} photo={photo} />
          </div>
        </div>
        <div ref={wordsRef} data-viewer-keep="" data-viewer-words="" className={styles.words} aria-live={onMove ? "polite" : undefined}>
          <h2 id={titleId}>{shown.title}</h2>
          <p>{shown.when}</p>
          {shown.detail ? <p>{shown.detail}</p> : null}
        </div>
      </div>
      <button type="button" autoFocus data-viewer-keep="" data-viewer-words="" className={`${styles.round} ${styles.shut}`} aria-label={PHOTO_COPY.close} onClick={putDown}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
      </button>
      {onMove && photos.length > 1 ? (
        <>
          <button type="button" data-viewer-keep="" data-viewer-words="" className={`${styles.round} ${styles.back}`} aria-label={PHOTO_COPY.earlier} aria-disabled={earlier ? undefined : true} onClick={() => go(earlier)}><Arrow back /></button>
          <button type="button" data-viewer-keep="" data-viewer-words="" className={`${styles.round} ${styles.on}`} aria-label={PHOTO_COPY.later} aria-disabled={later ? undefined : true} onClick={() => go(later)}><Arrow /></button>
        </>
      ) : null}
    </dialog>
  );
}

// ── Play all ───────────────────────────────────────────────────────────────

const FADE_OUT_MS = 160;
/** How long the dark takes to cover the page as Play all opens. */
const PLAY_DARK_MS = 160;
/** A photo that has not come by now is not waited for any longer. */
const WAIT_MS = 8000;
/** A tab that was held up does not leap ahead when it wakes. */
const LONGEST_TICK_MS = 100;

/**
 * One photo as it plays, whole and never cropped. The small one stands in
 * until the large one has been decoded, and only then is it `ready`: the
 * clock for a photo does not start before the photo is there to be seen.
 */
function Playing({ photo, title, state, under, waiting, onReady, onBroken }: { photo: M4Photo; title: string; state: "coming" | "here" | "leaving"; /** The one before, which holds no place of its own. */ under?: boolean; /** It is playing, so a slow photo's wait is counted. */ waiting: boolean; onReady: () => void; onBroken: () => void }) {
  const [small, setSmall] = useState<"coming" | "here" | "broken">("coming");
  const [large, setLarge] = useState<"coming" | "here" | "broken">("coming");
  const told = useRef(false);
  const tell = useRef({ onReady, onBroken });
  useEffect(() => { tell.current = { onReady, onBroken }; });
  const smallHere = useRef(false);
  useEffect(() => { smallHere.current = small === "here"; }, [small]);

  useEffect(() => {
    if (told.current) return;
    const ready = large === "here" || (large === "broken" && small === "here");
    const broken = large === "broken" && small === "broken";
    if (!ready && !broken) return;
    told.current = true;
    if (ready) tell.current.onReady(); else tell.current.onBroken();
  }, [large, small]);
  // Slow is not broken: after a fair wait the small one will do, and with nothing at all it is passed over.
  // Only time spent playing and in sight is counted, so a pause or a hidden tab never moves it on.
  const waited = useRef(0);
  useEffect(() => {
    if (!waiting) return;
    let timer = 0;
    let since = 0;
    const stop = () => {
      if (!timer) return;
      window.clearTimeout(timer);
      timer = 0;
      waited.current += performance.now() - since;
    };
    const start = () => {
      if (timer || told.current || document.hidden) return;
      since = performance.now();
      timer = window.setTimeout(() => {
        timer = 0;
        if (told.current) return;
        told.current = true;
        if (smallHere.current) tell.current.onReady(); else tell.current.onBroken();
      }, Math.max(0, WAIT_MS - waited.current));
    };
    const seen = () => { if (document.hidden) stop(); else start(); };
    start();
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      stop();
    };
  }, [waiting]);

  const decoded = (el: HTMLImageElement, done: () => void) => { void (el.decode ? el.decode().catch(() => undefined) : Promise.resolve()).then(done); };
  return (
    <div className={styles.shot} data-state={state} data-under={under ? "" : undefined} style={{ "--shape": photo.width / photo.height, "--full": `${photo.width}px` } as CSSProperties}>
      {small === "broken" ? null : (
        // eslint-disable-next-line @next/next/no-img-element -- private, and already sized
        <img
          ref={(el) => { if (el?.complete) { if (el.naturalWidth > 0) setSmall("here"); else if (el.currentSrc) setSmall("broken"); } }}
          src={photo.small}
          alt=""
          draggable={false}
          onLoad={() => setSmall("here")}
          onError={() => setSmall("broken")}
        />
      )}
      {large === "broken" ? <span className={m4.sr}>{altOf(photo, title)}</span> : (
        // eslint-disable-next-line @next/next/no-img-element -- private, and already sized
        <img
          // It may have arrived before this page could listen.
          ref={(el) => { if (large === "coming" && el?.complete && el.naturalWidth > 0) decoded(el, () => setLarge("here")); }}
          src={photo.large}
          alt={altOf(photo, title)}
          draggable={false}
          className={styles.large}
          data-here={large === "here" ? "" : undefined}
          onLoad={(event) => decoded(event.currentTarget, () => setLarge("here"))}
          onError={() => setLarge("broken")}
        />
      )}
    </div>
  );
}

function PlayIcon({ paused }: { paused: boolean }) {
  return paused
    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" /></svg>
    : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2" /><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" /></svg>;
}

/**
 * Every moment, one after another, in the same dark room as one photo. A thin
 * line at the top has a piece for each moment; the name, the day and the note
 * stand under the photo; and the way forward says where it goes. It plays
 * once, with no sound, and ends on a card with the names.
 *
 * Space or a press on the photo pauses, the arrows go one photo at a time,
 * and Escape closes. Out of sight, it waits. Where less motion is asked for
 * it opens paused, nothing fades, and it moves only once Play is pressed.
 */
export function PlayAllViewer({ timeline: given, closing: givenClosing, onClose, returnFocusTo }: {
  timeline: PlayTimeline;
  /** The last card: the names, and the count's own words. */
  closing: Readonly<{ names: string; words: string }>;
  onClose: () => void;
  /** The control that started it, which has the keyboard again afterwards. */
  returnFocusTo?: HTMLElement | null;
}) {
  // What plays is fixed as it starts. A photo added, moved or taken away on the page behind
  // is in the next playing, never this one, so a step is always a photo that is there.
  const [timeline] = useState(given);
  const [closing] = useState(givenClosing);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const replayRef = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);
  const onCloseRef = useRef(onClose);
  const backTo = useRef(returnFocusTo ?? null);
  useEffect(() => { onCloseRef.current = onClose; });

  // The whole of where it is lives in `now`; the page is drawn again only when the photo or the state changes.
  const [view, setView] = useState<PlayState>(() => initialPlayState(typeof window !== "undefined" && still()));
  const now = useRef(view);
  /** The photo on show has been decoded, so its time may run. */
  const ready = useRef(false);
  const [shown, setShown] = useState(false);
  /** The photo before this one, while the two change places. */
  const [before, setBefore] = useState<Readonly<{ step: number; visit: number }> | null>(null);
  // Each showing of a photo is its own, so going back to one waits for it afresh.
  const visits = useRef(0);
  const [visit, setVisit] = useState(0);

  const paint = useCallback(() => {
    const fills = segmentFills(timeline, now.current.step, now.current.elapsedMs);
    lineRef.current?.querySelectorAll<HTMLElement>("[data-fill]").forEach((el, index) => { el.style.transform = `scaleX(${fills[index] ?? 0})`; });
  }, [timeline]);

  const send = useCallback((action: PlayAction) => {
    if (leaving.current) return;
    const was = now.current;
    const next = playReducer(timeline, was, action);
    if (next === was) return;
    now.current = next;
    paint();
    if (next.step !== was.step) {
      // One that never arrived is not held on to; the last one seen stays until the new one is here.
      if (was.status === "ended") setBefore(null);
      else if (ready.current) setBefore({ step: was.step, visit: visits.current });
      visits.current += 1;
      setVisit(visits.current);
      ready.current = false;
      setShown(false);
    }
    if (next.step !== was.step || next.status !== was.status) setView(next);
  }, [paint, timeline]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    backTo.current ??= document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    // Space then pauses and plays from the first moment on.
    toggleRef.current?.focus({ preventScroll: true });
    const hush = (event: WheelEvent) => { if (!event.ctrlKey) event.preventDefault(); };
    dialog.addEventListener("wheel", hush, { passive: false });
    if (!still()) {
      // The dark first, and the photo only once the page behind is gone, so it is never seen through.
      darkRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PLAY_DARK_MS, easing: "ease-out" });
      roomRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: PLAY_DARK_MS, easing: "ease-out", fill: "backwards" });
    }
    return () => {
      dialog.removeEventListener("wheel", hush);
      if (dialog.open) dialog.close();
      const opener = backTo.current;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  // The clock: only while it plays, and only once the photo is there.
  const playing = view.status === "playing";
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function run(at: number) {
      const gone = Math.min(LONGEST_TICK_MS, at - last);
      last = at;
      if (ready.current) send({ type: "tick", ms: gone });
      frame = requestAnimationFrame(run);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, send]);

  // Out of sight it waits, and carries on when it is looked at again.
  useEffect(() => {
    const seen = () => send({ type: document.hidden ? "hidden" : "visible" });
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [send]);

  // The next one is fetched while this one is looked at.
  const step = timeline.steps[view.step];
  const coming = timeline.steps[view.step + 1]?.photo.large;
  useEffect(() => {
    if (!coming) return;
    const image = new Image();
    image.src = coming;
  }, [coming]);

  // The one before has gone by the time the fade is over.
  useEffect(() => {
    if (!shown || before === null) return;
    const timer = window.setTimeout(() => setBefore(null), still() ? 0 : timeline.fadeMs);
    return () => window.clearTimeout(timer);
  }, [before, shown, timeline.fadeMs]);

  const ended = view.status === "ended";
  const wasEnded = useRef(false);
  useEffect(() => {
    if (ended) replayRef.current?.focus({ preventScroll: true });
    else if (wasEnded.current) toggleRef.current?.focus({ preventScroll: true });
    wasEnded.current = ended;
  }, [ended]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const dialog = dialogRef.current;
    if (!dialog || still()) { onCloseRef.current(); return; }
    dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT_MS, easing: "ease-out", fill: "forwards" });
    // A clock, not the animation's own end, which a hidden tab never reaches.
    window.setTimeout(() => onCloseRef.current(), FADE_OUT_MS);
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    // The card and the page have keys of their own, and this is in front of both.
    event.stopPropagation();
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") { event.preventDefault(); send({ type: "next" }); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); send({ type: "previous" }); }
    // On a button, Space is that button's own.
    else if (event.key === " " && !(event.target as Element).closest("button, a")) { event.preventDefault(); send({ type: "toggle" }); }
  };

  const moment = step ? timeline.moments[step.moment] : undefined;
  const nextTitle = nextMomentTitle(timeline, view.step);
  const paused = view.status === "paused";
  const fills = segmentFills(timeline, view.step, view.elapsedMs);
  const first = before === null;

  return (
    <dialog
      ref={dialogRef}
      data-m4-viewer=""
      data-m4-play={view.status}
      // A press on the photo leaves the keyboard here, in the dialog, so Space and the arrows go on working.
      tabIndex={-1}
      aria-label={PLAY_COPY.label}
      className={`${styles.viewer} ${styles.play}`}
      onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); close(); }}
      // A phone's back gesture can shut it without asking.
      onClose={() => { if (!dialogRef.current?.open && !leaving.current) onCloseRef.current(); }}
      // The card closes on a press outside it, and this is not outside.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div ref={darkRef} className={styles.veil} aria-hidden="true" />
      <div ref={roomRef} className={styles.playRoom}>
        <div className={styles.playTop}>
          <div ref={lineRef} className={styles.playLine} aria-hidden="true">
            {timeline.segments.map((segment, index) => (
              <span key={segment.momentId} className={styles.playPiece}><span data-fill="" style={{ transform: `scaleX(${fills[index] ?? 0})` }} /></span>
            ))}
          </div>
          <div className={styles.playHead}>
            <span className={styles.playPaused} data-on={paused ? "" : undefined} aria-hidden="true">{PLAY_COPY.paused}</span>
            <button type="button" className={`${styles.round} ${styles.playShut}`} aria-label={PLAY_COPY.close} onClick={close}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
            </button>
          </div>
        </div>

        {ended || !step || !moment ? (
          <div className={styles.playEnd}>
            <h2>{closing.names}</h2>
            <p>{closing.words}</p>
            <div className={styles.playEndActions}>
              <button ref={replayRef} type="button" className={`${styles.playBtn} ${styles.playBtnSolid}`} onClick={() => send({ type: "replay" })}>{PLAY_COPY.replay}</button>
              <button type="button" className={styles.playBtn} onClick={close}>{PLAY_COPY.back}</button>
            </div>
          </div>
        ) : (
          // The photo, its words and the controls are one column, as wide as the photo.
          <div className={styles.playBody} style={{ "--shape": step.photo.width / step.photo.height, "--full": `${step.photo.width}px` } as CSSProperties}>
            <div className={styles.playGroup}>
            {/* A press on the photo pauses it. Space and the Pause button are the keyboard's way to the same. */}
            <div className={styles.playStage} onClick={() => send({ type: "toggle" })}>
              {before !== null && timeline.steps[before.step] ? (
                <Playing key={`visit-${before.visit}`} photo={timeline.steps[before.step].photo} title={timeline.moments[timeline.steps[before.step].moment].title} state={shown ? "leaving" : "here"} under waiting={false} onReady={() => undefined} onBroken={() => undefined} />
              ) : null}
              <Playing
                key={`visit-${visit}`}
                photo={step.photo}
                title={moment.title}
                // The very first has nothing behind it, so its place is held from the start.
                state={shown || first ? "here" : "coming"}
                waiting={playing}
                onReady={() => { ready.current = true; setShown(true); }}
                // One that will not load is passed over, and nothing stalls.
                onBroken={() => send({ type: "next" })}
              />
            </div>
            <div key={moment.id} className={styles.playWords}>
              <h2>{moment.title}</h2>
              <p>{moment.dateLong}</p>
              {moment.note ? <p className={styles.playNote}>{moment.note}</p> : null}
            </div>
            </div>
            <div className={styles.playBar}>
              <button type="button" className={styles.round} aria-label={PLAY_COPY.previous} aria-disabled={view.step === 0 ? true : undefined} onClick={() => send({ type: "previous" })}><Arrow back /></button>
              <button ref={toggleRef} type="button" className={styles.round} aria-label={paused ? PLAY_COPY.play : PLAY_COPY.pause} onClick={() => send({ type: "toggle" })}><PlayIcon paused={paused} /></button>
              <button type="button" className={`${styles.playBtn} ${styles.playOn}`} aria-label={nextTitle ? `Next moment: ${nextTitle}` : PLAY_COPY.finish} onClick={() => send({ type: "nextMoment" })}>
                <span>{nextTitle ?? PLAY_COPY.finish}</span><Arrow />
              </button>
            </div>
          </div>
        )}
      </div>
      {/* A new moment is said once. The line's filling is not. */}
      <div className={m4.sr} role="status" aria-live="polite">{ended ? `${PLAY_COPY.ended} ${closing.names}. ${closing.words}.` : moment ? `${moment.title}, ${moment.dateLong}.${moment.note ? ` ${moment.note}` : ""}` : ""}</div>
    </dialog>
  );
}
