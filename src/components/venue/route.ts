import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { catchUp } from "./wire";
import { moves, wrap } from "./wrapper";

const hsubs = new Set<() => void>();
const heard = () => {
  hsubs.forEach((f) => f());
};
type Trip = { finished: Promise<void>; ready: Promise<void>; skipTransition(): void };
let trip: Trip | null = null;
const skip = () => {
  trip?.skipTransition();
  landed?.();
};
let landed: (() => void) | null = null;
/** Where a drawing really sits on the screen, without the empty space round it. */
const drawnAt = (e: SVGSVGElement) => {
  const m = e.getScreenCTM(),
    v = e.viewBox.baseVal;
  return m && { k: m.a, x: m.e + v.x * m.a, y: m.f + v.y * m.a, w: v.width * m.a, h: v.height * m.a };
};
/** Only the drawing travels. The one it left and the one it is going to are never seen at the same time. */
async function fly(route: string, carry: string) {
  landed?.();
  const find = () =>
    [...document.querySelectorAll<SVGSVGElement>(`svg[data-carry="${CSS.escape(carry)}"]`)].find((e) => {
      const b = e.getBoundingClientRect();
      return b.width && b.bottom > 0 && b.top < innerHeight;
    });
  const from = find(),
    a = from && drawnAt(from);
  const copy = from?.cloneNode(true) as SVGSVGElement | undefined;
  const root = document.documentElement;
  if (copy && a) {
    copy.removeAttribute("data-carry");
    copy.setAttribute("aria-hidden", "true");
    copy.setAttribute("class", "plan flying");
    copy.style.cssText = `left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px`;
    wrap().append(copy);
    root.dataset.venueTrip = "carry";
  }
  await new Promise<void>((ok) => {
    addEventListener("hashchange", () => ok(), { once: true });
    location.hash = route;
  });
  if (!copy || !a) return;
  const to = find(),
    b = to && drawnAt(to);
  if (!to || !b) {
    copy.remove();
    delete root.dataset.venueTrip;
    return;
  }
  to.style.visibility = "hidden";
  const move = copy.animate(
    [{ transform: "none" }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${b.k / a.k})` }],
    { duration: 560, easing: "cubic-bezier(.77,0,.175,1)", fill: "forwards" },
  );
  let over = false;
  landed = () => {
    if (over) return;
    over = true;
    landed = null;
    to.style.visibility = "";
    copy.remove();
    delete root.dataset.venueTrip;
  };
  move.finished.then(
    () => landed && !over && landed(),
    () => {},
  );
}
/**
 * Change page. With `carry`, the plan that was pressed travels to where it is
 * shown next, so a room is never closed in one place and opened in another.
 */
export const go = (route: string, carry?: string, first?: () => void) => {
  const was = location.hash.slice(1);
  if (was === route) {
    first?.();
    if (route === "give") dispatchEvent(new Event("give-again"));
    return;
  }
  const start = (document as Document & { startViewTransition?: (f: () => Promise<void>) => Trip }).startViewTransition;
  if (
    carry &&
    carry !== "seal" &&
    moves() &&
    !document.hidden &&
    !(was.startsWith("couples") && route.startsWith("couples"))
  ) {
    first?.();
    fly(route, carry);
    return;
  }
  const same = was.split("-")[0] === route.split("-")[0] && /^(couples|team)/.test(route);
  if (!start || same || !moves() || document.hidden) {
    first?.();
    location.hash = route;
    return;
  }
  const find = () =>
    carry
      ? [...document.querySelectorAll<HTMLElement>(`[data-carry="${CSS.escape(carry)}"]`)].find((e) => {
          const b = e.getBoundingClientRect();
          return b.width && b.bottom > 0 && b.top < innerHeight;
        })
      : undefined;
  skip();
  const from = find();
  if (from) from.style.viewTransitionName = "room";
  document.documentElement.dataset.venueTrip = from ? (carry === "seal" ? "seal" : "carry") : "fade";
  let to: HTMLElement | undefined;
  const t = start.call(document, async () => {
    if (first) flushSync(first);
    await new Promise<void>((ok) => {
      addEventListener("hashchange", () => ok(), { once: true });
      location.hash = route;
    });
    if (from) from.style.viewTransitionName = "";
    to = from && find();
    if (to) to.style.viewTransitionName = "room";
  });
  trip = t;
  t.ready.catch(() => {});
  t.finished
    .catch(() => {})
    .finally(() => {
      if (to) to.style.viewTransitionName = "";
      if (trip === t) {
        trip = null;
        delete document.documentElement.dataset.venueTrip;
      }
    });
};
/** Listens for page changes while the console is on screen. */
export function listenRoute() {
  // While a page is changing, the browser gives every press to the page itself. The press is passed on to what is really under it.
  let missed = false;
  const down = (e: Event) => {
    missed = !!trip && e.target === document.documentElement;
    skip();
  };
  const click = (e: MouseEvent) => {
    if (!missed || e.target !== document.documentElement) return;
    missed = false;
    (document.elementFromPoint(e.clientX, e.clientY)?.closest("button,a") as HTMLElement | null)?.click();
  };
  const changed = () => {
    flushSync(heard);
    scrollTo(0, 0);
    catchUp();
  };
  addEventListener("pointerdown", down, true);
  addEventListener("keydown", skip, true);
  addEventListener("click", click, true);
  addEventListener("hashchange", changed);
  return () => {
    skip();
    removeEventListener("pointerdown", down, true);
    removeEventListener("keydown", skip, true);
    removeEventListener("click", click, true);
    removeEventListener("hashchange", changed);
  };
}
const hear = (f: () => void) => {
  hsubs.add(f);
  return () => hsubs.delete(f);
};
export const useRoute = () => useSyncExternalStore(hear, () => location.hash.slice(1));
/** `couples-op_12` is the page `couples` with `op_12` open. */
export const partsOf = (route: string): [page: string, arg: string] => {
  const i = route.indexOf("-");
  return i < 0 ? [route, ""] : [route.slice(0, i), route.slice(i + 1)];
};
