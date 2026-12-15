"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import s from "./seating.module.css";

/**
 * Seating's drag (design pass, 14 Dec 2026). Pointer events, so one path for
 * mouse, pen and touch. A mouse picks up after a few pixels of travel; a
 * finger picks up after a short hold, so a swipe still scrolls the list.
 *
 * Anything with `data-drop="<table id>"` or `data-drop="rail"` is somewhere to
 * drop. The chip follows the pointer raw; on release it settles into the
 * table, or goes back to where it came from when the drop is not taken.
 */

export type DragInfo = Readonly<{
  ids: readonly string[];
  /** "Lynch household", or one person's full name. */
  label: string;
  /** The table they are leaving, or null when they are still to seat. */
  fromTable: string | null;
}>;

export type DragState = DragInfo & Readonly<{ over: string | null }>;
/** landed: taken. ask: taken, with a question to answer first. none: not taken. */
export type DropResult = "landed" | "ask" | "none";

const MOUSE_SLOP = 5;
const TOUCH_SLOP = 8;
const TOUCH_HOLD_MS = 260;
const SETTLE_MS = 220;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useSeatDrag(onDrop: (info: DragInfo, target: string) => DropResult): {
  drag: DragState | null;
  begin: (event: ReactPointerEvent<HTMLElement>, info: DragInfo) => void;
  /** True for the click that ends a drag, so the source does not also act on it. */
  wasDrag: () => boolean;
  ghost: ReactNode;
} {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [chip, setChip] = useState<DragInfo | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const pointRef = useRef({ x: 0, y: 0 });
  const busyRef = useRef(false);
  const justDraggedRef = useRef(false);
  const dropRef = useRef(onDrop);
  useEffect(() => { dropRef.current = onDrop; }, [onDrop]);

  // The chip mounts on pick-up; put it under the pointer before it paints.
  useLayoutEffect(() => {
    const node = ghostRef.current;
    if (chip && node) node.style.transform = `translate3d(${pointRef.current.x}px, ${pointRef.current.y}px, 0)`;
  }, [chip]);

  const begin = useCallback((event: ReactPointerEvent<HTMLElement>, info: DragInfo) => {
    if (event.button !== 0 || busyRef.current || info.ids.length === 0) return;
    busyRef.current = true;
    const touch = event.pointerType === "touch";
    const pointerId = event.pointerId;
    const start = { x: event.clientX, y: event.clientY };
    const origin = event.currentTarget.getBoundingClientRect();
    let last = start;
    let active = false;
    let over: string | null = null;
    let timer: number | undefined;

    const place = () => {
      pointRef.current = last;
      const node = ghostRef.current;
      if (node) node.style.transform = `translate3d(${last.x}px, ${last.y}px, 0)`;
    };

    const activate = () => {
      active = true;
      pointRef.current = last;
      document.documentElement.setAttribute("data-seat-drag", "");
      setChip(info);
      setDrag({ ...info, over: null });
    };

    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("touchmove", onTouchMove);
      document.documentElement.removeAttribute("data-seat-drag");
      busyRef.current = false;
      if (active) setDrag(null);
    };

    /** Sends the chip to a point and lets it go, or drops it at once. */
    const settle = (to: { x: number; y: number } | null, into: boolean) => {
      const node = ghostRef.current;
      if (!node || !to || reducedMotion()) { setChip(null); return; }
      const ease = getComputedStyle(document.documentElement).getPropertyValue("--v3-ease").trim() || "ease-out";
      const animation = node.animate(
        [
          { transform: `translate3d(${last.x}px, ${last.y}px, 0) scale(1)`, opacity: 1 },
          { transform: `translate3d(${to.x}px, ${to.y}px, 0) scale(${into ? 0.72 : 0.96})`, opacity: 0 },
        ],
        { duration: SETTLE_MS, easing: ease, fill: "forwards" },
      );
      animation.onfinish = animation.oncancel = () => setChip(null);
    };

    const back = () => settle({ x: origin.left, y: origin.top }, false);

    function onMove(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      if (!active) {
        const travelled = Math.hypot(last.x - start.x, last.y - start.y);
        if (touch) { if (travelled > TOUCH_SLOP) stop(); return; }
        if (travelled < MOUSE_SLOP) return;
        activate();
      }
      place();
      const hit = document.elementFromPoint(last.x, last.y)?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
      if (hit !== over) {
        over = hit;
        setDrag((current) => (current ? { ...current, over: hit } : current));
      }
    }

    function onUp(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const wasActive = active;
      const target = over;
      stop();
      if (!wasActive) return;
      justDraggedRef.current = true;
      window.setTimeout(() => { justDraggedRef.current = false; }, 0);
      const result = target ? dropRef.current(info, target) : "none";
      if (result === "none") { back(); return; }
      if (result === "ask") { setChip(null); return; }
      const centre = document.querySelector<HTMLElement>(`[data-drop="${CSS.escape(target!)}"] [data-drop-centre]`)
        ?? document.querySelector<HTMLElement>(`[data-drop="${CSS.escape(target!)}"]`);
      const box = centre?.getBoundingClientRect();
      settle(box ? { x: box.left + box.width / 2 - 50, y: box.top + Math.min(box.height / 2, 60) - 30 } : null, true);
    }

    function onCancel(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const wasActive = active;
      stop();
      if (wasActive) back();
    }

    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || !active) return;
      e.preventDefault();
      e.stopPropagation();
      stop();
      back();
    }

    // Once a finger has picked something up, the page must not scroll under it.
    function onTouchMove(e: TouchEvent) {
      if (active && e.cancelable) e.preventDefault();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    if (touch) timer = window.setTimeout(() => { activate(); }, TOUCH_HOLD_MS);
  }, []);

  const wasDrag = useCallback(() => justDraggedRef.current, []);

  const ghost = chip && typeof document !== "undefined"
    ? createPortal(
        <div ref={ghostRef} className={s.ghost} aria-hidden="true">
          <div className={s.ghostChip}>
            <span className={s.ghostLabel}>{chip.label}</span>
            {chip.ids.length > 1 ? <span className={s.ghostCount}>{chip.ids.length}</span> : null}
          </div>
        </div>,
        document.body,
      )
    : null;

  return { drag, begin, wasDrag, ghost };
}
