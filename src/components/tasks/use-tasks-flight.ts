"use client";

/**
 * The completion flight.
 *
 * Finishing a task is the one thing on this board a person does for pleasure,
 * and before the design panel reached it the card simply teleported a
 * thousand pixels to the right. Two things make it read as one movement:
 *
 *   the card travels — as a fixed-position copy over the whole sheet,
 *     because the real node lives inside a column scroller that would clip
 *     both it and its shadow; and
 *   the board it left closes the gap on the same curve and the same
 *     duration, or the moment reads as two unrelated events.
 *
 * The duration scales with the distance covered: a fixed 260ms reads as a
 * teleport at 1000px and as a lag at 120px.
 */

import { useLayoutEffect, useRef } from "react";
import { feel } from "./feel";
import type { DropLift } from "./use-board-drag";

export type TasksFlight = {
  /** Call before the state change, naming the card that is about to move.
   *  `from` overrides where the card starts, e.g. a dropped drag ghost. */
  arm: (id: string, from?: DOMRect, lift?: DropLift) => void;
};

const STANDARD = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const REDUCED = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useTasksFlight(
  root: React.RefObject<HTMLElement | null>,
  ghostClass: string,
  version: string,
): TasksFlight {
  /** Where every card was before the change, keyed by id — the DOM they
   *  belonged to is gone by the time we measure again. */
  const before = useRef<Map<string, DOMRect> | null>(null);
  const flying = useRef<string | null>(null);
  const held = useRef<DropLift | null>(null);
  /** The card as it looked before the change, so the thing that travels is
   *  the thing that was touched, not a copy of what it is about to become. */
  const prior = useRef<HTMLElement | null>(null);

  const arm = (id: string, from?: DOMRect, lift?: DropLift) => {
    const node = root.current;
    if (!node) return;
    const map = new Map<string, DOMRect>();
    node.querySelectorAll<HTMLElement>("[data-id]").forEach((card) => {
      map.set(card.dataset.id!, card.getBoundingClientRect());
    });
    if (from) map.set(id, from);
    const self = node.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    prior.current = self ? (self.cloneNode(true) as HTMLElement) : null;
    before.current = map;
    flying.current = id;
    held.current = lift ?? null;
  };

  useLayoutEffect(() => {
    const node = root.current;
    const was = before.current;
    const id = flying.current;
    const lift = held.current;
    const old = prior.current;
    prior.current = null;
    before.current = null;
    flying.current = null;
    held.current = null;
    if (!node || !was || !id) return;
    const f = feel();

    const card = node.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    const from = was.get(id);
    /* The landing answers once, then the mark comes off so the next
       landing on the same node answers again. */
    /* "Done" is only ever said of a task that is now done: un-ticking flies
       the card back too, and must not be confirmed as a completion. */
    const nowDone = Boolean(card?.querySelector('[data-act="tick"][aria-pressed="true"]'));
    const mark = lift ? (lift.changedLane ? "data-landed" : null) : nowDone ? "data-just-done" : null;
    const land = () => {
      if (!card || !mark) return;
      card.removeAttribute(mark);
      void card.offsetWidth;
      card.setAttribute(mark, "");
      window.setTimeout(() => card.removeAttribute(mark), 900);
    };
    if (!card || !from) return;
    if (REDUCED()) { land(); return; }

    let now = card.getBoundingClientRect();
    const board = node.querySelector<HTMLElement>("[data-board]");
    if (board) {
      /* Never past the sheet's own edge: on a phone the destination column is
         off screen, and a ghost that exits the viewport reads as a bug. */
      const box = board.getBoundingClientRect();
      const left = Math.min(Math.max(now.left, box.left + 8), box.right - now.width - 8);
      if (left !== now.left) now = new DOMRect(left, now.top, now.width, now.height);
    }

    const dx = from.left - now.left;
    const dy = from.top - now.top;
    /* A drop still comes down even when it is already over its slot. */
    const settling = Boolean(lift && f.settleMs > 0);
    if (!settling && Math.abs(dx) < 1 && Math.abs(dy) < 1) { land(); return; }

    /* --motion-fast governs a state change; this is a journey across the
       sheet, so its duration is the distance it covers. */
    const travel = settling
      ? Math.round(Math.min(f.settleMs * 1.5, f.settleMs + Math.hypot(dx, dy) * 0.08))
      : Math.round(Math.min(460, Math.max(220, 170 + Math.hypot(dx, dy) * 0.22)));
    const curve = settling ? f.settleEase : "var(--curve)";

    /* The board it left, and the column it landed in, close and open on the
       same curve. Keyed by id, because the repaint destroyed the DOM. */
    const closeRanks = (ms: number, ease: string, wait = 0) => {
      node.querySelectorAll<HTMLElement>("[data-id]").forEach((other) => {
        if (other === card) return;
        const prev = was.get(other.dataset.id!);
        if (!prev) return;
        const next = other.getBoundingClientRect();
        const ox = prev.left - next.left;
        const oy = prev.top - next.top;
        if (Math.abs(ox) < 1 && Math.abs(oy) < 1) return;
        other.style.transition = "none";
        other.style.transform = `translate(${ox}px, ${oy}px)`;
        void other.getBoundingClientRect();
        other.style.transition = `transform ${ms}ms ${ease} ${wait}ms`;
        other.style.transform = "";
        setTimeout(() => {
          other.style.transition = "";
          other.style.transform = "";
        }, ms + wait + 40);
      });
    };

    /* The card changes shape on the way (a card becoming a Done row, or a
       row coming back as a card). The old board flew a stretched copy of
       the destination from frame one, so the thing you touched vanished.
       Now the card you touched is what travels: a finished task takes its
       tick where it stands, then goes, and folds into its row as the row
       comes up under it. The change itself is already made and undoable;
       nothing waits on this. */
    if (old && f.settleMs > 0 && Math.abs(from.height - now.height) > 4) {
      const ghost = old;
      ghost.classList.add(ghostClass);
      ["id", "data-id", "data-dragging", "data-pressed", "data-open", "data-selected", "data-carried", "tabindex"].forEach((name) => ghost.removeAttribute(name));
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;transition:none;`;
      if (nowDone) {
        const tick = card.querySelector<SVGElement>('[data-act="tick"] svg');
        const button = ghost.querySelector<HTMLElement>('[data-act="tick"]');
        const glyph = button?.querySelector<SVGElement>("svg");
        if (tick && button && glyph) {
          const drawn = tick.cloneNode(true) as SVGElement;
          drawn.setAttribute("width", glyph.getAttribute("width") ?? "16");
          drawn.setAttribute("height", glyph.getAttribute("height") ?? "16");
          button.setAttribute("aria-pressed", "true");
          glyph.replaceWith(drawn);
        }
        ghost.setAttribute("data-completing", "");
        if (!lift) {
          const html = document.documentElement;
          html.setAttribute("data-hover-rest", "");
          // Lifted only by a real movement: the first event gives the
          // resting point, and layout sliding under the pointer is not one.
          let rest: { x: number; y: number } | null = null;
          const onMove = (event: PointerEvent) => {
            if (!rest) rest = { x: event.clientX, y: event.clientY };
            else if (Math.hypot(event.clientX - rest.x, event.clientY - rest.y) > 2) {
              html.removeAttribute("data-hover-rest");
              window.removeEventListener("pointermove", onMove);
            }
          };
          window.addEventListener("pointermove", onMove);
        }
      }
      const hold = nowDone && !lift ? 150 : 0;
      const ms = lift ? travel : Math.round(Math.min(380, Math.max(200, 150 + Math.hypot(dx, dy) * 0.2)));
      const scale = lift ? lift.scale : 1;
      if (lift) ghost.style.transformOrigin = `${lift.originX}px ${lift.originY}px`;
      const fold = Math.max(0, from.height - now.height);
      const frames: Keyframe[] = [
        { transform: `translate(0px, 0px) scale(${scale})`, opacity: 1, clipPath: "inset(-48px -48px -48px -48px round 10px)" },
        { opacity: 1, offset: 0.5 },
        { transform: `translate(${-dx}px, ${-dy}px) scale(1)`, opacity: 0, clipPath: `inset(0px 0px ${fold}px 0px round 10px)` },
      ];
      document.body.appendChild(ghost);
      card.style.opacity = "0";
      const timing = { duration: ms, delay: hold, fill: "both" as const };
      let flight: Animation;
      try {
        flight = ghost.animate(frames, { ...timing, easing: lift ? f.settleEase : STANDARD });
      } catch {
        flight = ghost.animate(frames, { ...timing, easing: STANDARD });
      }
      const reveal = card.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], timing);
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        ghost.remove();
        reveal.cancel();
        card.style.transition = "none";
        card.style.opacity = "";
        void card.offsetWidth;
        card.style.transition = "";
        land();
      };
      flight.onfinish = end;
      setTimeout(end, hold + ms + 160);
      closeRanks(ms, lift ? f.settleEase : "var(--curve)", hold);
      return;
    }

    const ghost = card.cloneNode(true) as HTMLElement;
    ghost.classList.add(ghostClass);
    ghost.removeAttribute("id");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.left = `${from.left}px`;
    ghost.style.top = `${from.top}px`;
    ghost.style.width = `${from.width}px`;
    ghost.style.height = `${from.height}px`;
    ghost.style.transitionDuration = `${travel}ms`;
    if (settling && lift) {
      /* A drop: the copy starts exactly as the carried card was held, lifted
         and scaled about the grab point, and comes down as it travels. */
      ghost.style.transformOrigin = `${lift.originX}px ${lift.originY}px`;
      ghost.style.transform = `scale(${lift.scale})`;
      ghost.style.transition = `transform ${travel}ms ${curve}, box-shadow ${travel}ms var(--v3-ease)`;
      ghost.setAttribute("data-up", "");
    }
    document.body.appendChild(ghost);
    /* opacity, not visibility: a hidden node leaves the tab order, which
       dropped focus on <body> for the length of the flight. */
    card.style.opacity = "0";
    void ghost.getBoundingClientRect();
    ghost.style.transform = `translate(${-dx}px, ${-dy}px)`;
    if (settling) ghost.removeAttribute("data-up");

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      ghost.remove();
      /* The real card takes over in the same frame. Without this the card's
         own opacity transition faded it in from nothing after the copy had
         gone, and every landing blinked. */
      card.style.transition = "none";
      card.style.opacity = "";
      void card.offsetWidth;
      card.style.transition = "";
      land();
    };
    ghost.addEventListener("transitionend", (event) => {
      if ((event as TransitionEvent).propertyName === "transform" && event.target === ghost) finish();
    });
    /* A transition that never fires must not leave the card invisible. */
    setTimeout(finish, travel + 140);
    closeRanks(travel, curve);

    // The board's shape is one string; a literal array is what the compiler
    // can verify, which a passed-in deps parameter never is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  return { arm };
}
