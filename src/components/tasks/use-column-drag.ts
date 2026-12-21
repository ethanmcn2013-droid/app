"use client";

/**
 * Pointer drag for reordering columns by their header, in the same manner
 * as the card drag (use-board-drag.ts): no dependency, a cached layout,
 * transform-only motion.
 *
 * - Grab anywhere on a column's header (title row and note). Controls in
 *   the header (add, menu) stay controls: a press on them never drags.
 * - Mouse lifts after 4px of movement; touch after a 300ms press and hold,
 *   and a finger that moves first is scrolling, never hijacked.
 * - The column itself follows the pointer sideways; the others slide aside
 *   to open its slot. Near the track's edge the board scrolls.
 * - On release the board measures every column where it visibly is and
 *   hands those boxes to the caller, which commits the new order and lets
 *   each column glide from there to its new place (FLIP), so the drop is
 *   one continuous movement. Escape or a drop where it started puts the
 *   column back.
 * - Under reduced motion nothing slides; the column still follows the
 *   pointer so the gesture can be seen, and lands without a glide.
 */

import { useEffect, useState } from "react";

const REDUCED = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const EDGE = 64;
/** A press on these is a press on a control, never the start of a drag. */
const CONTROLS = "button:not([data-column-grip]), a, input, textarea, select, [contenteditable='true'], [data-act], [role='menu']";

type LaneBox = { key: string; el: HTMLElement; left: number; width: number };

type Session = {
  key: string;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  x: number;
  lifted: boolean;
  timer: number;
  frame: number;
  lane: HTMLElement;
  track: HTMLElement | null;
  trackLeft: number;
  trackRight: number;
  scroll0: number;
  lanes: LaneBox[];
  source: number;
  target: number;
  gap: number;
  touchBlock: ((event: TouchEvent) => void) | null;
};

export type ColumnDropBoxes = Map<string, DOMRect>;

type Options = {
  root: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  liftClass: string;
  /** Called with the column, the key whose place it takes, and where every
   *  column visibly is at release (for the glide into place). */
  onDrop: (fromKey: string, toKey: string, boxes: ColumnDropBoxes) => void;
};

function createColumnDrag(initial: Options) {
  let current = initial;
  const session: { current: Session | null } = { current: null };
  const suppressClickUntil = { current: 0 };

  const shiftOthers = (s: Session) => {
    const reduced = REDUCED();
    const step = s.lanes[s.source].width + s.gap;
    s.lanes.forEach((lane, index) => {
      if (index === s.source) return;
      let shift = 0;
      if (s.source < s.target && index > s.source && index <= s.target) shift = -step;
      if (s.target < s.source && index >= s.target && index < s.source) shift = step;
      lane.el.style.transition = reduced ? "none" : "transform 200ms var(--v3-ease)";
      lane.el.style.transform = shift ? `translate3d(${shift}px, 0, 0)` : "";
    });
  };

  const tick = () => {
    const s = session.current;
    if (!s || !s.lifted) return;
    const track = s.track;
    if (track) {
      const leftDepth = s.trackLeft + EDGE - s.x;
      const rightDepth = s.x - (s.trackRight - EDGE);
      const speed = leftDepth > 0 ? -Math.min(1, leftDepth / EDGE) * 16 : rightDepth > 0 ? Math.min(1, rightDepth / EDGE) * 16 : 0;
      if (speed) track.scrollLeft += speed;
    }
    const scrolled = (track?.scrollLeft ?? 0) - s.scroll0;
    const dx = s.x - s.startX + scrolled;
    s.lane.style.transform = `translate3d(${dx}px, 0, 0)`;
    // The slot is the one the dragged column's centre has passed into.
    const own = s.lanes[s.source];
    const centre = own.left + own.width / 2 + dx;
    let target = 0;
    s.lanes.forEach((lane, index) => {
      if (index !== s.source && lane.left + lane.width / 2 < centre) target += 1;
    });
    if (target !== s.target) {
      s.target = target;
      shiftOthers(s);
    }
    s.frame = requestAnimationFrame(tick);
  };

  const lift = (s: Session) => {
    const root = current.root.current;
    const track = root?.querySelector<HTMLElement>("[data-board]") ?? null;
    const lanes = track ? [...track.querySelectorAll<HTMLElement>(":scope > [data-lane]")] : [];
    s.lanes = lanes.map((el) => {
      const box = el.getBoundingClientRect();
      return { key: el.dataset.lane!, el, left: box.left, width: box.width };
    });
    s.source = s.lanes.findIndex((lane) => lane.el === s.lane);
    if (s.source < 0) return;
    s.target = s.source;
    s.lifted = true;
    s.track = track;
    if (track) {
      const box = track.getBoundingClientRect();
      s.trackLeft = box.left;
      s.trackRight = box.right;
      s.scroll0 = track.scrollLeft;
      s.gap = parseFloat(getComputedStyle(track).columnGap) || 12;
      // Snap would fight every nudge, so it stands down for the gesture.
      track.style.scrollSnapType = "none";
    }
    s.lane.classList.add(current.liftClass);
    s.lane.setAttribute("data-column-dragging", "");
    s.lane.style.transition = "none";
    root?.setAttribute("data-column-drag", "");
    if (s.touch) {
      s.touchBlock = (event: TouchEvent) => event.preventDefault();
      document.addEventListener("touchmove", s.touchBlock, { passive: false });
    }
    s.frame = requestAnimationFrame(tick);
  };

  const clear = (s: Session) => {
    cancelAnimationFrame(s.frame);
    window.clearTimeout(s.timer);
    if (s.touchBlock) document.removeEventListener("touchmove", s.touchBlock);
    s.lanes.forEach((lane) => {
      lane.el.style.transition = "";
      lane.el.style.transform = "";
    });
    s.lane.classList.remove(current.liftClass);
    s.lane.removeAttribute("data-column-dragging");
    if (s.track) s.track.style.scrollSnapType = "";
    current.root.current?.removeAttribute("data-column-drag");
    session.current = null;
  };

  /** Back to where it started: the column glides home, then lets go. */
  const settleBack = (s: Session) => {
    const lane = s.lane;
    const reduced = REDUCED();
    s.lanes.forEach((box) => {
      box.el.style.transition = reduced ? "none" : "transform 200ms var(--v3-ease)";
      box.el.style.transform = "";
    });
    cancelAnimationFrame(s.frame);
    window.setTimeout(() => {
      lane.style.transition = "";
      lane.classList.remove(current.liftClass);
      lane.removeAttribute("data-column-dragging");
    }, reduced ? 0 : 210);
    window.clearTimeout(s.timer);
    if (s.touchBlock) document.removeEventListener("touchmove", s.touchBlock);
    if (s.track) s.track.style.scrollSnapType = "";
    current.root.current?.removeAttribute("data-column-drag");
    session.current = null;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLElement>, key: string) => {
    if (!current.enabled || event.button !== 0 || session.current) return;
    if ((event.target as HTMLElement).closest(CONTROLS)) return;
    const lane = event.currentTarget.closest<HTMLElement>("[data-lane]");
    if (!lane) return;
    const touch = event.pointerType === "touch";
    const s: Session = {
      key,
      pointerId: event.pointerId,
      touch,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      lifted: false,
      timer: 0,
      frame: 0,
      lane,
      track: null,
      trackLeft: 0,
      trackRight: 0,
      scroll0: 0,
      lanes: [],
      source: -1,
      target: -1,
      gap: 12,
      touchBlock: null,
    };
    session.current = s;
    if (touch) {
      s.timer = window.setTimeout(() => {
        if (session.current === s) lift(s);
      }, 300);
    }

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== s.pointerId || session.current !== s) return;
      s.x = move.clientX;
      if (s.lifted) return;
      const distance = Math.hypot(move.clientX - s.startX, move.clientY - s.startY);
      if (touch) {
        if (distance > 8) end();
        return;
      }
      if (distance > 4) {
        // Text under the header must not start a selection mid-drag.
        window.getSelection()?.removeAllRanges();
        lift(s);
      }
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== s.pointerId || session.current !== s) return;
      if (!s.lifted) {
        end();
        return;
      }
      suppressClickUntil.current = performance.now() + 400;
      const from = s.lanes[s.source];
      const to = s.lanes[s.target];
      if (!from || !to || s.target === s.source) {
        settleBack(s);
        detach();
        return;
      }
      // Where every column visibly is now, before the transforms go.
      const boxes: ColumnDropBoxes = new Map(s.lanes.map((lane) => [lane.key, lane.el.getBoundingClientRect()]));
      clear(s);
      detach();
      current.onDrop(from.key, to.key, boxes);
    };
    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId !== s.pointerId || session.current !== s) return;
      if (s.lifted) settleBack(s);
      end();
    };
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape" || session.current !== s || !s.lifted) return;
      key.preventDefault();
      key.stopPropagation();
      settleBack(s);
      detach();
    };
    const detach = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
    };
    const end = () => {
      if (session.current === s) clear(s);
      detach();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  };

  return {
    onPointerDown,
    /** True for a moment after a drag, so the release is not also a click. */
    justDragged: () => performance.now() < suppressClickUntil.current,
    setOptions: (next: Options) => {
      current = next;
    },
    dispose: () => {
      if (session.current) clear(session.current);
    },
  };
}

export function useColumnDrag(options: Options) {
  const [controller] = useState(() => createColumnDrag(options));
  useEffect(() => {
    controller.setOptions(options);
  });
  useEffect(() => () => controller.dispose(), [controller]);
  return controller;
}

/**
 * The glide into place after a reorder: each column starts where it was seen
 * (`boxes`) and moves to where the new order puts it. Transform only.
 */
export function glideColumns(track: HTMLElement | null, boxes: ColumnDropBoxes) {
  if (!track || REDUCED()) return;
  const lanes = [...track.querySelectorAll<HTMLElement>(":scope > [data-lane]")];
  const moving: HTMLElement[] = [];
  for (const lane of lanes) {
    const before = boxes.get(lane.dataset.lane ?? "");
    if (!before) continue;
    const after = lane.getBoundingClientRect();
    const dx = before.left - after.left;
    if (Math.abs(dx) < 0.5) continue;
    lane.style.transition = "none";
    lane.style.transform = `translate3d(${dx}px, 0, 0)`;
    moving.push(lane);
  }
  if (moving.length === 0) return;
  // One forced layout so the start position is committed before the glide.
  void track.offsetWidth;
  for (const lane of moving) {
    lane.style.transition = "transform 240ms var(--v3-ease)";
    lane.style.transform = "";
  }
  window.setTimeout(() => {
    for (const lane of moving) lane.style.transition = "";
  }, 260);
}
