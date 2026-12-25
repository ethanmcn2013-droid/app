/**
 * What lies under a pointer that rests is there by chance: the sidebar has
 * folded away from it, or a key led to another page. Nobody points at it, so
 * nothing in the sidebar or the top bar lights up until the pointer has really
 * gone somewhere. Their styles for it hold inside `data-lights`, which the
 * shell always has but for this while (shell.module.css).
 */

/** Less than this is a hand on the mouse. */
const FAR = 4;
let waiting: AbortController | null = null;

export function pointerRests() {
  const shell = document.querySelector('[data-shell="v3"]');
  if (!shell) return;
  waiting?.abort();
  const gone = (waiting = new AbortController());
  shell.removeAttribute("data-lights");
  let from: Readonly<{ x: number; y: number }> | null = null;
  window.addEventListener("pointermove", (event) => {
    // A finger lights nothing up, it presses.
    if (event.pointerType === "touch") return;
    from ??= { x: event.clientX, y: event.clientY };
    if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < FAR) return;
    gone.abort();
    shell.setAttribute("data-lights", "");
  }, { capture: true, passive: true, signal: gone.signal });
}
