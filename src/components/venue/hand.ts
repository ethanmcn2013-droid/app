import { useEffect, useRef, type RefObject } from "react";

/** A tap picks a table, a short hold picks it up, and anything else is the page being scrolled. */
export const touching = (e: { clientX: number; clientY: number }, tap: () => void, hold: () => void) => {
  const off = () => {
    clearTimeout(t);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", off);
    removeEventListener("pointermove", mv);
  };
  const far = (u: PointerEvent) => Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) > 9;
  const up = (u: PointerEvent) => {
      off();
      if (!far(u)) tap();
    },
    mv = (u: PointerEvent) => {
      if (far(u)) off();
    };
  const t = setTimeout(() => {
    off();
    navigator.vibrate?.(8);
    hold();
  }, 180);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", off);
  addEventListener("pointermove", mv);
};
/** Once a table is in the hand, the page stays still. */
export const useStill = (box: RefObject<HTMLDivElement | null>, on: boolean, holding: boolean) => {
  const now = useRef(holding);
  useEffect(() => {
    now.current = holding;
  });
  useEffect(() => {
    const el = box.current;
    if (!el || !on) return;
    const a = (e: TouchEvent) => {
        if ((e.target as Element).closest("[data-selected=true]")) e.preventDefault();
      },
      m = (e: TouchEvent) => {
        if (now.current && e.cancelable) e.preventDefault();
      };
    el.addEventListener("touchstart", a, { passive: false });
    el.addEventListener("touchmove", m, { passive: false });
    return () => {
      el.removeEventListener("touchstart", a);
      el.removeEventListener("touchmove", m);
    };
  }, [box, on]);
};
