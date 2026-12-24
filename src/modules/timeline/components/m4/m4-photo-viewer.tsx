"use client";

/**
 * One photo, large. It is picked up from where it lay on the page, held, and
 * put back there: a press, Escape, a press outside, or a flick up or down all
 * put it down. Sideways goes to the next one along the line.
 *
 * A native modal `dialog`, so it stands over the owner's card and sheet, holds
 * the keyboard, and hands focus back to what opened it.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { M4Mark } from "./m4-model";
import { PHOTO_COPY, howFar, liftFrom, photoAlt, type M4Photo } from "./m4-photo-model";
import m4 from "./m4.module.css";
import styles from "./m4-photo.module.css";

export type ViewerPhoto = Readonly<{ id: string; title: string; /** "Saturday 20 December 2025 · 7 months ago" */ when: string; detail: string | null; photo: M4Photo }>;

/** The marks that have a photo, in the line's order. */
export function viewerPhotos(marks: readonly M4Mark[]): ViewerPhoto[] {
  return marks.flatMap((mark) => (mark.photo ? [{ id: mark.id, title: mark.title, when: `${mark.dateLong} · ${howFar(mark.daysUntil)}`, detail: mark.detail, photo: mark.photo }] : []));
}

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const LIFT_MS = 380;
const DOWN_MS = 240;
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
      {large === "broken" ? <span className={m4.sr}>{photoAlt(title)}</span> : (
        // eslint-disable-next-line @next/next/no-img-element -- private, and already sized
        <img
          ref={(el) => { if (el?.complete && el.naturalWidth > 0) setLarge("here"); }}
          src={photo.large}
          alt={photoAlt(title)}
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

export function PhotoViewer({ photos, openId, onMove, onClose, onEdit }: {
  photos: readonly ViewerPhoto[];
  openId: string;
  /** Go to another photo. Left out, there is only this one. */
  onMove?: (id: string) => void;
  onClose: () => void;
  /** Owner only: puts the photo down and opens its date. */
  onEdit?: (id: string) => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold | null>(null);
  const leaving = useRef(false);
  const shutRef = useRef<HTMLButtonElement>(null);
  /** What had the keyboard before. */
  const backRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  const at = Math.max(0, photos.findIndex((photo) => photo.id === openId));
  const shown = photos[at];
  const earlier = onMove ? photos[at - 1] : undefined;
  const later = onMove ? photos[at + 1] : undefined;

  // Picked up from the page, with the slightest turn of the wrist.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const frame = frameRef.current;
    if (!dialog || !frame) return;
    const from = pickFrom(openId);
    const back = (backRef.current ??= document.activeElement);
    dialog.showModal();
    // Close, whatever the words offer first. Not `autoFocus`: that comes before the dialog is open, and in Safari it loses the page's own focus.
    shutRef.current?.focus({ preventScroll: true });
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
      if (dialog.open) dialog.close();
      // Safari gives the keyboard back to nothing, and takes no answer until the dialog has gone.
      window.setTimeout(() => { if (back instanceof HTMLElement && document.activeElement === document.body) back.focus({ preventScroll: true }); });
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
    return () => { for (const el of places) delete el.dataset.lifted; };
  }, [shownId]);

  const wasAt = useRef(at);
  useLayoutEffect(() => {
    const way = Math.sign(at - wasAt.current);
    wasAt.current = at;
    const frame = frameRef.current;
    if (!way || !frame) return;
    frame.style.transform = "";
    if (!still()) frame.animate([{ opacity: 0, transform: `translateX(${way * 56}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: EASE });
  }, [at]);

  const putDown = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const frame = frameRef.current;
    const finish = () => onCloseRef.current();
    if (!frame || still()) { finish(); return; }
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

  const go = (to: ViewerPhoto | undefined) => { if (to && !leaving.current) onMove?.(to.id); };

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
          <div ref={frameRef} data-viewer-keep="" className={styles.frame} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={letGo}>
            <Picture key={`${shown.id}|${photo.large}`} title={shown.title} photo={photo} />
          </div>
        </div>
        <div ref={wordsRef} data-viewer-keep="" data-viewer-words="" className={styles.words} aria-live={onMove ? "polite" : undefined}>
          <h2 id={titleId}>{shown.title}</h2>
          <p>{shown.when}</p>
          {shown.detail ? <p>{shown.detail}</p> : null}
          {onEdit ? <button type="button" className={styles.editDate} onClick={() => { if (!leaving.current) onEdit(shown.id); }}>Edit date</button> : null}
        </div>
      </div>
      <button ref={shutRef} type="button" data-viewer-keep="" data-viewer-words="" className={`${styles.round} ${styles.shut}`} aria-label={PHOTO_COPY.close} onClick={putDown}>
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
