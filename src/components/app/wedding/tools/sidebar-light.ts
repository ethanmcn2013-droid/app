/**
 * From one wedding tool to another the light in the sidebar glides to the row
 * that was pressed. While it does, the two rows have no ground of their own.
 */

const TIME = { duration: 180, easing: "cubic-bezier(.2, 0, 0, 1)" };
/** On the sidebar while the light is on its way (tools.module.css). */
const MOVING = "data-light-moves";

const rowOf = (sidebar: Element, path: string) =>
  [...sidebar.querySelectorAll<HTMLAnchorElement>("nav a[href]")].find((row) => new URL(row.href).pathname === path) ?? null;

export function glideLight(from: string, to: string, className: string) {
  const sidebar = document.querySelector('[data-shell="v3"] > aside');
  const [old, row] = [from, to].map((path) => (sidebar ? rowOf(sidebar, path) : null));
  if (!sidebar || !old || !row || old === row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const [a, b] = [old.getBoundingClientRect(), row.getBoundingClientRect()];
  if (!a.height || !b.height || a.width !== b.width) return;
  const light = document.createElement("i");
  light.className = className;
  light.setAttribute("aria-hidden", "true");
  Object.assign(light.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` });
  sidebar.append(light);
  sidebar.setAttribute(MOVING, "");
  const end = () => {
    light.remove();
    if (!sidebar.querySelector(`.${CSS.escape(className)}`)) sidebar.removeAttribute(MOVING);
  };
  light.animate([{ transform: `translateY(${a.y - b.y}px)` }, { transform: "none" }], TIME).finished.then(end, end);
}
