/**
 * The toast system's rules, kept apart from React so they can be tested.
 *
 * A toast confirms a change whose result is out of sight, or offers the one
 * way back. The rules here are the prototype's (file-share/moments/src.html):
 * how long each kind holds, how many show at once, which one leaves first,
 * and where the stack sits so it never covers the "In development" pill or
 * any other fixed thing at the foot of the screen.
 */

export type ToastKind = "saved" | "sent" | "copied" | "done" | "failed" | "busy" | "offline" | "info" | "warn";
export type ToastTone = "info" | "success" | "warn" | "error";

/** ms of real time; 0 means it stays until it is dealt with. */
export const HOLD: Record<ToastKind, number> = {
  saved: 6000,
  done: 4000,
  sent: 4000,
  copied: 3000,
  offline: 5000,
  info: 5000,
  warn: 6500,
  failed: 0,
  busy: 0,
};

export const TOAST_WIDTH = 400;
export const TOAST_GAP = 8;
/** Phone layout below this width: full width, 16 in, two at most. */
export const PHONE_MAX = 760;

export function kindForTone(tone: ToastTone | undefined): ToastKind {
  if (tone === "success") return "saved";
  if (tone === "error") return "failed";
  if (tone === "warn") return "warn";
  return "info";
}

export function maxToasts(viewportWidth: number): number {
  return viewportWidth > PHONE_MAX ? 3 : 2;
}

export type StackItem = { id: string; hold: number };

/**
 * Several at once: three at most (two on a phone). The oldest that is not
 * waiting on you leaves first; a toast that holds forever (a failure) is never
 * pushed out, so the stack may briefly run over the limit rather than lose it.
 */
export function overflowing<T extends StackItem>(items: readonly T[], max: number): T[] {
  const out: T[] = [];
  let count = items.length;
  for (const item of items) {
    if (count <= max) break;
    if (item.hold > 0) {
      out.push(item);
      count -= 1;
    }
  }
  return out;
}

export type Rect = { left: number; right: number; top: number; bottom: number };

/**
 * Where the stack's bottom edge sits, in px from the bottom of the viewport.
 * It starts `inset` above the work panel's bottom edge, then climbs above any
 * fixed obstacle (the "In development" pill, a bottom nav, a chat launcher)
 * that shares its columns and sits in the foot of the screen.
 */
export function stackBottom({
  viewportHeight,
  panelBottom,
  inset,
  left,
  width,
  obstacles,
  gap = TOAST_GAP,
}: {
  viewportHeight: number;
  panelBottom: number;
  inset: number;
  left: number;
  width: number;
  obstacles: readonly Rect[];
  gap?: number;
}): number {
  let bottom = Math.max(0, viewportHeight - panelBottom) + inset;
  const right = left + width;
  // Obstacles can stack (a pill lifted above a bottom nav), so climb until clear.
  for (let pass = 0; pass < obstacles.length + 1; pass++) {
    let moved = false;
    for (const o of obstacles) {
      if (o.right - o.left <= 0 || o.bottom - o.top <= 0) continue;
      const sharesColumns = o.left < right && o.right > left;
      const edge = viewportHeight - bottom;
      const inFoot = o.top < edge && o.bottom > viewportHeight * 0.5;
      if (sharesColumns && inFoot) {
        bottom = viewportHeight - o.top + gap;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return bottom;
}

/** One sentence for a screen reader, with the way out. */
export function announcement(text: string, opts: { undo?: boolean; act?: string; body?: string }): string {
  let s = text.replace(/<[^>]+>/g, "").trim();
  if (!/[.?!]$/.test(s)) s += ".";
  if (opts.body) s += ` ${opts.body.trim()}`;
  if (opts.undo) s += " Undo with Control Z.";
  else if (opts.act) s += ` ${opts.act} with Alt T.`;
  return s;
}
