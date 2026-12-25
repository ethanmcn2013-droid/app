/**
 * From one wedding tool to another the light in the sidebar glides to the row
 * that was pressed. It sets off with the press, and the tool is there with the
 * click. While it is on its way the two rows have no ground of their own.
 */

const TIME = { duration: 180, easing: "cubic-bezier(.2, 0, 0, 1)" };
/** On the sidebar while the light is on its way (tools.module.css). */
const MOVING = "data-light-moves";

type Light = Readonly<{ to: string; /** The row is the lit one now. */ lands: () => void; /** It isn't going to be. */ turns: () => void }>;
/** Set off with a press, and the tool isn't there yet. */
let ahead: Light | null = null;

const rowOf = (sidebar: Element, path: string) =>
  [...sidebar.querySelectorAll<HTMLAnchorElement>("nav a[href]")].find((row) => new URL(row.href).pathname === path) ?? null;

function send(from: string, to: string, className: string): Light | null {
  const sidebar = document.querySelector('[data-shell="v3"] > aside');
  const [old, row] = [from, to].map((path) => (sidebar ? rowOf(sidebar, path) : null));
  if (!sidebar || !old || !row || old === row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const [a, b] = [old.getBoundingClientRect(), row.getBoundingClientRect()];
  if (!a.height || !b.height || a.width !== b.width) return null;
  const light = document.createElement("i");
  light.className = className;
  light.setAttribute("aria-hidden", "true");
  Object.assign(light.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` });
  sidebar.append(light);
  sidebar.setAttribute(MOVING, "");
  const glide = light.animate([{ transform: `translateY(${a.y - b.y}px)` }, { transform: "none" }], TIME);
  const end = () => {
    light.remove();
    if (!sidebar.querySelector(`.${CSS.escape(className)}`)) sidebar.removeAttribute(MOVING);
  };
  return { to, lands: () => void glide.finished.then(end, end), turns: () => { glide.reverse(); glide.finished.then(end, end); } };
}

/** A row is pressed. */
export function pressLight(from: string, to: string, className: string) {
  lightBack();
  ahead = send(from, to, className);
}

/** They let go beside the row, or its tool can't come. */
export function lightBack() {
  ahead?.turns();
  ahead = null;
}

/** Another tool is up. The light is on its way there, or sets off now: a key led there, or Back. */
export function glideLight(from: string, to: string, className: string) {
  if (ahead?.to !== to) pressLight(from, to, className);
  ahead?.lands();
  ahead = null;
}
