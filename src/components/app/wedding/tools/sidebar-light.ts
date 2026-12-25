/**
 * There is one light in the sidebar, and it says where they are. What is
 * pressed answers first: the light sets off for a row with the press, and the
 * page comes with the click. It glides there once. In the frame in which it
 * lands the row has its own ground, so nothing goes out or comes on.
 */

import { useLayoutEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { DRAWER_BELOW } from "@wedding-tools/host/widths.mjs";
import { pointerRests } from "@/components/shell/pointer-rests";
import { lightPage, shownPage } from "./shown-page";
import styles from "./tools.module.css";

type Press = Readonly<Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">>;
/** One that opens a link here, and not in another tab. */
export const plainPress = (event: Press) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

let goes = false;
const light = (to: string) => lightPage(to === shownPage() ? null : to);

/** With a finger only the click counts: it may just be scrolling. */
function press(event: ReactPointerEvent<HTMLAnchorElement>) {
  if (event.pointerType === "touch" || !plainPress(event)) return;
  goes = false;
  light(event.currentTarget.pathname);
  // The click follows at once when they let go. Without one it was no press.
  const gone = new AbortController(), release = () => { gone.abort(); window.setTimeout(() => { if (!goes) lightPage(null); }); };
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, release, { capture: true, signal: gone.signal });
}

function click(event: ReactMouseEvent<HTMLAnchorElement>) {
  if (!plainPress(event)) return;
  goes = true;
  light(event.currentTarget.pathname);
}

/** What a row of the sidebar listens to. */
export const rowPress = { onPointerDown: press, onClick: click };

const ROW = 'nav a[aria-current="page"]';
/** On the sidebar while the light is on its way: the lit row has no ground of its own then (tools.module.css). */
const MOVING = "data-light-moves";
/** MOTION.md of the tools: one thing that moves, and a little longer for a long way. */
const time = (way: number) => ({ duration: 240 + Math.min(80, Math.max(0, way - 200) * 0.4), easing: "cubic-bezier(.32, .72, 0, 1)" });

let moving: Readonly<{ at: HTMLElement; end: () => void }> | null = null;

function glide(bar: Element, from: Element, to: Element) {
  // From where it is, when it is still on its way to another row.
  const a = (moving?.at ?? from).getBoundingClientRect(), b = to.getBoundingClientRect();
  moving?.end();
  if (!a.height || !b.height || a.width !== b.width || a.y === b.y || window.innerWidth < DRAWER_BELOW) return;
  if (bar.getAnimations().length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const at = document.createElement("i");
  at.className = styles.light!;
  at.setAttribute("aria-hidden", "true");
  Object.assign(at.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` });
  const end = () => {
    if (moving?.at !== at) return;
    moving = null;
    at.remove();
    bar.removeAttribute(MOVING);
    bar.removeEventListener("scroll", end, true);
  };
  moving = { at, end };
  bar.append(at);
  bar.setAttribute(MOVING, "");
  bar.addEventListener("scroll", end, true);
  at.animate([{ transform: `translateY(${a.y - b.y}px)` }, { transform: "none" }], time(Math.abs(a.y - b.y))).finished.then(end, end);
}

/** `lit`: which row is the lit one. When the sidebar folds the rows go their own way, each with its ground. */
export function useSidebarLight(lit: string | null, collapsed: boolean) {
  const row = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const bar = document.querySelector('[data-shell="v3"] > aside'), from = row.current, to = bar?.querySelector(ROW) ?? null;
    row.current = to;
    if (from === to) return;
    // Back and a key change the page under a pointer that lies on some other row. Only one row looks chosen.
    if (from) pointerRests();
    if (bar && from && to) glide(bar, from, to);
    else if (!to) moving?.end();
  }, [lit]);
  useLayoutEffect(() => () => moving?.end(), [collapsed]);
}
