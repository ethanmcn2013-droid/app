/**
 * One clock for everything that moves on the line. Whatever moves is a spring
 * on this clock, so it can be turned round at any point. Browser only.
 */

type Tick = (dt: number) => boolean | void;

const moving = new Set<Tick>();
let frame = 0;
let last = 0;

const next = (now: number) => {
  // A slow frame moves less, not further: nothing ever jumps to catch up.
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const tick of [...moving]) if (tick(dt) === false) moving.delete(tick);
  frame = moving.size > 0 ? requestAnimationFrame(next) : 0;
};

/** Calls `tick` with the seconds gone by, every picture, until it says false. */
export function run(tick: Tick): void {
  moving.add(tick);
  if (frame) return;
  last = performance.now() - 8;
  frame = requestAnimationFrame(next);
}
export function stop(tick: Tick): void {
  moving.delete(tick);
}

/** After a while, on the page's own timer. Gives back the way to call it off. */
export function later(ms: number, then: () => void): () => void {
  const id = window.setTimeout(then, ms);
  return () => window.clearTimeout(id);
}

export const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const soft = (t: number) => t * t * (3 - 2 * t);

/** A spring that never swings past where it is going, and keeps its speed when the goal changes. `quick`: how fast it gets there. */
export class Spring {
  to: number;
  v = 0;
  constructor(public x: number, public quick: number, /** Close enough to call it there. */ private readonly near = 0.0008) {
    this.to = x;
  }
  step(dt: number): number {
    const w = this.quick;
    const y = this.x - this.to;
    const e = Math.exp(-w * dt);
    const k = this.v + w * y;
    this.x = this.to + (y + k * dt) * e;
    this.v = (this.v - w * k * dt) * e;
    if (this.done) this.set(this.to);
    return this.x;
  }
  get done(): boolean {
    return Math.abs(this.x - this.to) < this.near && Math.abs(this.v) < this.near * 12;
  }
  set(x: number): void {
    this.x = this.to = x;
    this.v = 0;
  }
}

const coming = new Map<string, Promise<void>>();
/** Fetches and decodes a picture ahead of its turn, once. */
export function ready(src: string): Promise<void> {
  let file = coming.get(src);
  if (!file) {
    const img = new Image();
    img.src = src;
    file = img.decode().catch(() => undefined);
    coming.set(src, file);
  }
  return file;
}
