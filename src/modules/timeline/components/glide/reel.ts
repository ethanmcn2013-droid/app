/**
 * The photos of one date, and the way from one to the next. `at` says where it
 * is: 0 is the first, 1 the second, 1.4 on the way to the third. The edge
 * between two photos goes exactly with the hand and both pictures drift along
 * more slowly, as if a camera moved sideways. It always comes to rest on a
 * whole photo, and never goes onto one that is not here yet.
 *
 * React draws the photos and says which one lies there at rest; this writes
 * transforms while they move, and takes them off again.
 */

import { Spring, calm, clamp, later, mix, run, soft } from "./motion";

/** How far the pictures drift while the edge goes all the way. */
const ALONG = 0.3;

/** Where the hand is across the photo, as a place among `n`: flat on each photo's own part, and quickly over between them. */
export function placeAt(f: number, n: number, half = 0.15): number {
  let sum = 0;
  for (let k = 1; k < n; k++) sum += soft(clamp((f - k / n + half) / (2 * half)));
  return sum;
}
/** Which photo is meant. It stays with `now` for a little past the edge, so a hand that trembles changes nothing. */
export function partAt(f: number, n: number, now: number): number {
  if (n < 2) return 0;
  const k = clamp(Math.floor(f * n), 0, n - 1);
  return Math.abs(k - now) === 1 && Math.abs(f * n - Math.max(k, now)) < 0.07 ? now : k;
}

type Layer = Readonly<{ el: HTMLElement; img: HTMLElement }>;

export class Reel {
  readonly at: Spring;
  /** How wide the open photo is. */
  width = 0;
  /** Its photos lie side by side: the open one is `width`, the others `narrow`. */
  narrow: number | null = null;
  touched = false;
  private layers: readonly Layer[] = [];
  private busy = false;
  private want: number;

  constructor(public n: number, public rest: number, private readonly onAt: (k: number) => void) {
    this.at = new Spring(rest, 15);
    this.want = rest;
  }

  bind(box: HTMLElement | null): void {
    this.layers = box ? [...box.querySelectorAll<HTMLElement>("[data-layer]")].map((el) => ({ el, img: el.firstElementChild as HTMLElement })) : [];
  }
  get goal(): number {
    return Math.round(this.want);
  }

  aim(to: number, quick = 15): void {
    const goal = clamp(to, 0, this.n - 1);
    const was = Math.round(this.want);
    this.want = goal;
    if (calm()) { this.at.set(Math.round(goal)); this.tell(was); return; }
    this.at.quick = quick;
    this.wake();
  }
  jump(to: number): void {
    const was = Math.round(this.want);
    this.want = clamp(Math.round(to), 0, this.n - 1);
    this.at.set(this.want);
    this.tell(was);
    this.clear();
  }

  /** A picture that has not come yet is not gone to: the one in sight stays until it has. */
  private reach(): number {
    const { x } = this.at;
    const way = Math.sign(this.want - x);
    if (!way) return this.want;
    const here = (k: number) => { const img = this.layers[k]?.el.querySelector("img"); return Boolean(img?.complete && img.naturalWidth > 0); };
    let to = way > 0 ? Math.floor(x + 1e-6) : Math.ceil(x - 1e-6);
    while (to !== this.want && (way > 0 ? to < this.want : to > this.want) && here(to + way)) to += way;
    return way > 0 ? Math.min(to, this.want) : Math.max(to, this.want);
  }

  private wake(): void {
    if (this.busy || this.n < 2) return;
    this.busy = true;
    let idle = 0;
    run((dt) => {
      const was = Math.round(this.at.x);
      this.at.to = this.reach();
      this.at.step(dt);
      this.tell(was);
      this.draw();
      if (!this.at.done || (this.at.to !== this.want && (idle += dt) < 4)) return;
      this.busy = false;
      this.clear();
      return false;
    });
  }
  private tell(was: number): void {
    const k = Math.round(this.at.x);
    if (k !== was) this.onAt(k);
  }

  private draw(): void {
    const { at: { x: at }, width: W, n, narrow } = this;
    if (narrow !== null) {
      // Side by side: each has its own place, and the one that is meant is whole.
      const panes = sideBySide(at, n, W, narrow);
      this.layers.forEach(({ el }, k) => {
        const [x, w] = panes[k];
        const cut = (W - w) / 2;
        el.style.transform = `translate3d(${x - cut}px,0,0)`;
        el.style.clipPath = `inset(0 ${cut}px round 8px)`;
      });
      return;
    }
    const i = clamp(Math.floor(at), 0, n - 1);
    const t = at - i;
    this.layers.forEach(({ el, img }, k) => {
      const over = k === i + 1 && t > 0.0005;
      const shown = k === i || over;
      // Never "visible": that would show through a line that is hidden.
      el.style.visibility = shown ? "inherit" : "hidden";
      if (!shown) return;
      const x = over ? (1 - t) * W : -t * ALONG * W;
      el.style.transform = `translate3d(${x}px,0,0)`;
      img.style.transform = over ? `translate3d(${-x * (1 - ALONG)}px,0,0)` : "";
      // A gap, or two half faces would make one.
      el.style.boxShadow = over ? `${-6 * clamp(Math.min(t, 1 - t) * 8)}px 0 0 var(--m4-bg)` : "";
    });
  }

  /** At rest the page's own styles say the same, so ours come off. */
  clear(): void {
    if (this.busy) return;
    const k = Math.round(this.at.x);
    if (this.narrow === null && this.layers[k] && !this.layers[k].el.hasAttribute("data-on")) return;
    for (const { el, img } of this.layers) {
      el.style.visibility = el.style.transform = el.style.boxShadow = el.style.clipPath = "";
      img.style.transform = "";
    }
  }
}

/** Photos of one date next to each other, `[x, width]` for each. `at` can lie between two. */
export function sideBySide(at: number, n: number, whole: number, narrow: number, pane = 2): readonly (readonly [number, number])[] {
  let x = 0;
  return Array.from({ length: n }, (_, k) => {
    const w = mix(narrow, whole, clamp(1 - Math.abs(at - k)));
    const place = [x, w] as const;
    x += w + pane;
    return place;
  });
}

/**
 * Where the pointer is in the open photo says which one is meant. It takes over
 * only once it has moved, so the photo that was there stays while the window
 * opens round it, and a key is never undone by a hand that lies still.
 */
export class Hand {
  private from: number | null = null;
  private part0 = 0;
  private on = false;
  private free = false;
  private held = false;
  private turn: number | null = null;
  private part = 0;
  private idle: (() => void) | null = null;

  constructor(private readonly reel: Reel) {}

  /** `f`: 0 to 1 across the photo. `px`: the same in pixels. */
  move(f0: number, px: number): void {
    const { reel } = this;
    const f = clamp(f0);
    if (reel.n < 2) return;
    if (this.from === null) { this.from = px; this.part0 = partAt(f, reel.n, -9); }
    if (!this.on) {
      if (this.held ? partAt(f, reel.n, this.part0) === this.part0 : Math.abs(px - this.from) < 16) return;
      this.on = true;
      this.held = false;
      this.part = reel.goal;
    }
    reel.touched = true;
    if (!this.free && reel.narrow === null && !calm()) {
      // The photo that opened stays until the hand reaches its place, or turns back: the picture never runs against the hand.
      const now = reel.goal;
      const to = (now + 0.5) / reel.n - f;
      this.turn = this.turn === null ? px : to > 0 ? Math.max(this.turn, px) : Math.min(this.turn, px);
      if (Math.abs(placeAt(f, reel.n) - now) >= 0.12 && (px - this.turn) * to >= -Math.abs(to) * 12) return;
      this.free = true;
    }
    this.part = partAt(f, reel.n, this.part);
    if (calm()) { reel.aim(this.part); return; }
    reel.aim(placeAt(f, reel.n), 22);
    this.idle?.();
    this.idle = later(120, () => reel.aim(this.part, 13));
  }
  /** A key or a finger said which: the hand has to go to another one first. */
  hold(): void {
    this.drop();
    this.held = true;
    this.reel.touched = true;
  }
  leave(): void {
    this.drop();
    this.held = false;
    this.reel.aim(this.reel.rest, 10);
  }
  private drop(): void {
    this.idle?.();
    this.idle = null;
    this.from = null;
    this.turn = null;
    this.on = false;
    this.free = false;
  }
}

/** A finger along the photo. Up and down stays the page's own. Gives back the way to stop listening. */
export function swipe(box: HTMLElement, reelAt: (target: Element) => Reel | null, onDone: (moved: boolean) => void): () => void {
  let s: { reel: Reel; id: number; x: number; y: number; lastX: number; lastT: number; v: number; from: number; along: boolean } | null = null;
  const down = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    onDone(false);
    const reel = reelAt(event.target as Element);
    if (reel && reel.n > 1) s = { reel, id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastT: event.timeStamp, v: 0, from: reel.goal, along: false };
  };
  const move = (event: PointerEvent) => {
    if (!s || event.pointerId !== s.id) return;
    const dx = event.clientX - s.x;
    if (!s.along) {
      if (Math.hypot(dx, event.clientY - s.y) < 7) return;
      if (Math.abs(dx) <= Math.abs(event.clientY - s.y)) { s = null; return; }
      s.along = true;
      s.reel.touched = true;
      onDone(true);
      try { box.setPointerCapture(s.id); } catch { /* it has gone already */ }
    }
    const dt = event.timeStamp - s.lastT;
    if (dt > 0) s.v = s.v * 0.5 + ((event.clientX - s.lastX) / dt) * 0.5;
    s.lastX = event.clientX;
    s.lastT = event.timeStamp;
    s.reel.aim(s.from - dx / s.reel.width, 34);
  };
  const up = (event: PointerEvent) => {
    if (!s || event.pointerId !== s.id) return;
    const { reel, along, from, v, x } = s;
    s = null;
    if (!along) return;
    const gone = event.type === "pointercancel";
    const dx = event.clientX - x;
    const side = !gone && Math.abs(v) > 0.4 ? -Math.sign(v) : Math.abs(dx) > reel.width * 0.2 ? -Math.sign(dx) : 0;
    reel.aim(from + (Math.abs(dx) > reel.width * 1.2 ? -Math.round(dx / reel.width) : side), 14);
  };
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  return () => {
    box.removeEventListener("pointerdown", down);
    box.removeEventListener("pointermove", move);
    box.removeEventListener("pointerup", up);
    box.removeEventListener("pointercancel", up);
  };
}
