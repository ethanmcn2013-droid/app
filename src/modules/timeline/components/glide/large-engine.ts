/**
 * What moves the large view. React draws the photos, the words and the dots;
 * this picks the photo up from the page, takes it from date to date, lets the
 * line under it follow, plays it all by itself, and puts it back where it
 * belongs. Transform, clip and opacity only.
 */

import { liftOf, type Lift, type M4Photo } from "../m4/m4-photo-model";
import { Spring, calm, clamp, later, mix, run, soft, stop } from "./motion";
import { Reel, pinch, swipe } from "./reel";

export type Slide = Readonly<{ id: string; title: string; photos: readonly M4Photo[] }>;
export type LargeState = Readonly<{
  /** The date, and which of its photos lies there. Every date keeps its own place. */
  i: number;
  at: readonly number[];
  playing: boolean;
  /** Play has come to its end. */
  ended: boolean;
  /** The dates whose photos have to be there: this one, its neighbours, and any still on its way out. */
  live: readonly number[];
}>;
/** Where a photo lies on the page: the whole of its box there, the part of it that shows, and how round that is. */
export type Place = Readonly<{ box: Box; seen: Box; round: number }>;
type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

/** How long Play stays on a photo: the first, the last, any other. */
export const HOLD = { first: 2900, other: 2300, last: 4200 } as const;
const PHONE = 760;
const LEAN = 0.0155;
const ZOOM = 0.036;

/** The room a photo has, in a window this large. Never cropped: each one fits inside it. */
export function frameOf(w: number, h: number, alone: boolean) {
  const phone = w < PHONE;
  const side = phone ? 0 : Math.max(76, w * 0.05);
  const top = phone ? 72 : Math.max(20, h * 0.03);
  const foot = (phone ? 180 : 148) - (alone ? 44 : 0);
  const W = Math.max(120, Math.min(w - side * 2, (h - top - foot) * 1.5));
  const H = W / 1.5;
  return { W, H, x: (w - W) / 2, y: phone ? Math.max(top, (h - foot - H + top) / 2) : top + Math.max(0, (h - top - foot - H) / 2), phone };
}

/** How wide each date is on the line under the photo: the one that is open has more than a third of it. */
export function spreadOf(n: number, open: number, width: number): { x: number; w: number }[] {
  const most = n < 2 ? width : Math.max(width * 0.38, 110);
  const least = (width - most) / Math.max(1, n - 1);
  let x = 0;
  return Array.from({ length: n }, (_, i) => {
    const w = i === open ? most : least;
    const place = { x, w };
    x += w;
    return place;
  });
}

/** How long this photo stays while it plays by itself. */
export const holdOf = (k: number, n: number, lastDate: boolean) => (k === 0 ? HOLD.first : k === n - 1 && lastDate ? HOLD.last : HOLD.other);

type Car = { el: HTMLElement; reel: Reel; lean: Spring; zoom: Spring };

export class LargeEngine {
  private state: LargeState;
  private readonly cars = new Map<number, Car>();
  private readonly reels: readonly Reel[];
  private readonly pos: Spring;
  private readonly grow = new Spring(0, 12);
  private readonly pull = new Spring(0, 14, 0.2);
  private readonly spots: readonly { x: Spring; w: Spring }[];
  private from: Place | null = null;
  private frame = { W: 0, H: 0, x: 0, y: 0, phone: false };
  private hop = 1;
  private came = 0;
  private busy = false;
  private closing = false;
  private t = 0;
  private quiet = 0;
  private turned = 0;
  private stirred: (() => void) | null = null;
  private readonly offs: (() => void)[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly slides: readonly Slide[],
    start: Readonly<{ i: number; k: number; play: boolean; from: Place | null }>,
    private readonly on: Readonly<{
      change(state: LargeState): void;
      /** Going back: the page behind settles on this photo, and says where it lies. */
      home(i: number, k: number): Place | null;
      gone(): void;
    }>,
  ) {
    this.state = { i: start.i, at: slides.map((_, j) => (j === start.i ? start.k : j < start.i ? slides[j].photos.length - 1 : 0)), playing: start.play, ended: false, live: near(start.i, slides.length) };
    this.reels = slides.map(({ photos }, j) => new Reel(photos.length, this.state.at[j], (k) => this.say(j, k)));
    this.pos = new Spring(start.i, 9.5, 0.0004);
    this.spots = slides.map(() => ({ x: new Spring(0, 12, 0.05), w: new Spring(0, 12, 0.05) }));
    this.from = start.from;
    this.lay();
    this.sync();
    if (calm()) this.grow.set(1); else this.grow.to = 1;
    this.draw();
    this.wake();
    this.listen();
  }

  get now(): LargeState {
    return this.state;
  }
  private get reel(): Reel {
    return this.reels[this.state.i];
  }
  private get k(): number {
    return this.reel.goal;
  }
  private set(next: Partial<LargeState>): void {
    this.state = { ...this.state, ...next };
    this.on.change(this.state);
  }
  private say(j: number, k: number): void {
    if (this.state.at[j] === k) return;
    this.set({ at: this.state.at.map((was, i) => (i === j ? k : was)) });
  }

  /** React has drawn: hold on to what is there now. */
  sync(): void {
    const seen = new Set<number>();
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-car]")) {
      const j = Number(el.dataset.car);
      const reel = this.reels[j];
      seen.add(j);
      reel.width = this.frame.W;
      reel.bind(el);
      reel.clear();
      const had = this.cars.get(j);
      if (had) had.el = el;
      else this.cars.set(j, { el, reel, lean: new Spring(this.state.playing ? -1 : 0, 6), zoom: new Spring(this.state.playing ? 1 : 0, 6) });
    }
    for (const j of [...this.cars.keys()]) if (!seen.has(j)) this.cars.delete(j);
    this.draw();
  }

  private lay(): void {
    const frame = this.frame = frameOf(document.documentElement.clientWidth || window.innerWidth, window.innerHeight, this.slides.length < 2 && this.slides[0].photos.length < 2);
    for (const reel of this.reels) reel.width = frame.W;
    for (const [name, px] of Object.entries({ W: frame.W, H: frame.H, X: frame.x, Y: frame.y })) this.root.style.setProperty(`--l-${name}`, `${px}px`);
    this.spread(true);
  }
  private get lineWidth(): number {
    return this.frame.phone ? this.root.clientWidth - 40 : this.frame.W;
  }
  private spread(now: boolean): void {
    spreadOf(this.slides.length, this.state.i, this.lineWidth).forEach(({ x, w }, j) => {
      const s = this.spots[j];
      if (now || calm()) { s.x.set(x); s.w.set(w); } else { s.x.to = x; s.w.to = w; }
    });
  }

  // ── Every picture ───────────────────────────────────────────────────────
  private wake(): void {
    if (this.busy) return;
    this.busy = true;
    run(this.tick);
  }
  private readonly tick = (dt: number): boolean | void => {
    if (this.state.playing && this.grow.x > 0.9) this.play(dt);
    let still = true;
    const all = [this.grow, this.pos, this.pull, ...this.spots.flatMap(({ x, w }) => [x, w]), ...[...this.cars.values()].flatMap(({ lean, zoom }) => [lean, zoom])];
    for (const spring of all) { spring.step(dt); if (!spring.done) still = false; }
    this.draw();
    if (this.closing && this.grow.done) { this.busy = false; this.on.gone(); return false; }
    if (!still || this.reel.moving) return;
    this.came = this.state.i;
    const live = near(this.state.i, this.slides.length);
    if (String(live) !== String(this.state.live)) this.set({ live });
    if (this.state.playing) return;
    this.busy = false;
    return false;
  };

  private dot(j: number, at: number): number {
    const { x, w } = this.spots[j];
    const n = this.slides[j].photos.length;
    const width = this.lineWidth;
    const [open, shut] = [this.slides.length < 2 ? width : Math.max(width * 0.38, 110), (width - Math.max(width * 0.38, 110)) / Math.max(1, this.slides.length - 1)];
    const wide = open > shut ? soft(clamp((w.x - shut) / (open - shut))) : 1;
    return x.x + w.x * mix(0.5, (at + 0.5) / n, wide);
  }

  private draw(): void {
    const { frame: { W, x, y, phone }, state, root } = this;
    const g = this.grow.x;
    const p = this.pull.x;
    const h = window.innerHeight;
    root.style.setProperty("--l-dark", String(clamp(g * 1.05) * (1 - Math.min(0.6, (Math.abs(p) / h) * 1.4))));
    root.style.setProperty("--l-ui", String(clamp((g - 0.84) / 0.13) * (1 - clamp(Math.abs(p) / 120))));
    const step = W + (phone ? 16 : 40);
    const far = Math.max(step, (root.clientWidth + W) / 2 + 20);
    const lift = this.lift(g);
    const small = 1 - Math.min(0.12, (Math.abs(p) / h) * 0.3);
    for (const [j, { el, reel, lean, zoom }] of this.cars) {
      const u = (j - this.pos.x) / Math.max(1, Math.abs(this.hop));
      // Close together on the way, and wholly out of sight at the end.
      const off = u * step + u ** 5 * (far - step);
      const shown = Math.abs(off) < far * 0.999 && (Math.abs(this.hop) <= 1 || j === state.i || j === this.came);
      el.style.visibility = shown ? "visible" : "hidden";
      if (!shown) continue;
      const scale = lift.scale * small;
      el.style.transform = `translate3d(${x + lift.x + off}px,${y + lift.y + p}px,0) scale(${scale})`;
      el.style.clipPath = lift.clip;
      el.style.opacity = this.from ? "" : String(clamp(g * 1.6));
      if (reel.moving) el.dataset.moving = ""; else delete el.dataset.moving;
      const leaned = zoom.x > 0.0005 || Math.abs(lean.x) > 0.0005 ? `translate3d(${-lean.x * W * LEAN}px,0,0) scale(${1 + ZOOM * zoom.x})` : "";
      for (const inner of el.querySelectorAll<HTMLElement>("[data-lean]")) inner.style.transform = leaned;
    }
    this.drawLine();
  }

  /** On the way up and down: from exactly how it lies on the page to the whole of it, held. */
  private lift(g: number): { x: number; y: number; scale: number; clip: string } {
    const { frame: { W, H, x, y }, from } = this;
    if (g >= 1) return { x: 0, y: 0, scale: 1, clip: "" };
    if (!from) return { x: 0, y: 0, scale: mix(0.96, 1, g), clip: "" };
    const { width, height } = fitOf(this.slides[this.state.i].photos[this.k], W, H);
    const [padX, padY] = [(W - width) / 2, (H - height) / 2];
    const to: Lift = liftOf(from.box, { left: x + padX, top: y + padY, width, height }, from.seen);
    const cut = (px: number) => `${Math.max(0, px * (1 - g))}px`;
    const scale = mix(to.scale, 1, g);
    return {
      x: to.x * (1 - g), y: to.y * (1 - g), scale,
      clip: `inset(${cut(padY + to.top)} ${cut(padX + to.right)} ${cut(padY + to.bottom)} ${cut(padX + to.left)} round ${mix(from.round, this.frame.phone ? 0 : 8, g) / scale}px)`,
    };
  }

  private drawLine(): void {
    const { state, root, slides } = this;
    const ring = root.querySelector<HTMLElement>("[data-l-ring]");
    if (!ring) return;
    const here = this.dot(state.i, this.reel.at.x);
    ring.style.transform = `translate3d(${here}px,0,0)`;
    for (const el of root.querySelectorAll<HTMLElement>("[data-to]")) {
      const j = Number(el.dataset.to);
      const { x, w } = this.spots[j];
      el.style.transform = `translate3d(${x.x}px,0,0)`;
      el.style.width = `${w.x}px`;
      [...el.querySelectorAll<HTMLElement>("i")].forEach((dot, k) => { dot.style.transform = `translate3d(${this.dot(j, k) - x.x}px,0,0)`; });
    }
    const gone = root.querySelector<HTMLElement>("[data-l-gone]");
    if (!gone) return;
    const width = this.lineWidth;
    const last = this.k === this.reel.n - 1;
    const next = last ? (state.i + 1 < slides.length ? this.dot(state.i + 1, 0) : width) : this.dot(state.i, this.k + 1);
    const to = state.ended ? width : state.playing ? Math.max(here, mix(here, next, clamp(this.t / this.need()))) : here;
    gone.style.transform = `scaleX(${clamp(to / width)})`;
  }

  // ── By itself ───────────────────────────────────────────────────────────
  private need(): number {
    return holdOf(this.k, this.reel.n, this.state.i === this.slides.length - 1);
  }
  private play(dt: number): void {
    const { reel, state } = this;
    const car = this.cars.get(state.i);
    // Nothing goes on before it has been seen.
    if (!car || ![...car.el.querySelectorAll("img")].every((img) => img.complete)) return;
    this.t += dt * 1000;
    const k = this.k;
    if (!calm()) {
      // The camera goes slowly across the whole date, so its photos are one shot.
      car.lean.quick = 3;
      car.zoom.to = 1;
      car.lean.to = mix(-1, 1, clamp((k + clamp(this.t / this.need())) / reel.n));
    }
    if (this.t < this.need()) return;
    this.t = 0;
    if (k < reel.n - 1) reel.aim(k + 1, 11);
    else if (state.i < this.slides.length - 1) this.jump(state.i + 1, 0);
    else { this.flat(); this.set({ playing: false, ended: true }); }
  }
  toggle(): void {
    if (this.closing) return;
    this.t = 0;
    if (this.state.ended) { this.set({ ended: false, playing: true }); this.jump(0, 0); }
    else {
      if (this.state.playing) this.flat();
      this.set({ playing: !this.state.playing });
    }
    this.wake();
  }
  /** The camera comes back to the middle. */
  private flat(): void {
    for (const { lean, zoom } of this.cars.values()) { lean.quick = 6; lean.to = zoom.to = 0; }
  }

  // ── By hand ─────────────────────────────────────────────────────────────
  /** One photo on or back, over to the next date where this one ends. */
  one(side: -1 | 1): void {
    if (this.closing) return;
    const k = this.k + side;
    this.t = 0;
    if (k < 0 || k >= this.reel.n) { this.turn(side); return; }
    if (this.state.ended) this.set({ ended: false });
    this.land();
    this.flat();
    this.reel.aim(k, 13);
    this.wake();
  }
  /** Asked for another photo while the first is still on its way up. */
  private land(): void {
    if (!this.grow.done) this.grow.set(1);
  }
  private turn(side: -1 | 1): void {
    const i = this.state.i + side;
    if (i >= 0 && i < this.slides.length) this.jump(i, side > 0 ? 0 : this.reels[i].n - 1);
  }
  jump(i: number, k: number): void {
    if (this.closing || i < 0 || i >= this.slides.length) return;
    this.t = 0;
    this.land();
    const was = this.state.i;
    if (i === was) {
      if (this.state.ended) this.set({ ended: false });
      this.reel.aim(k, 13);
      this.wake();
      return;
    }
    const settled = this.pos.done;
    this.hop = settled ? i - was : Math.sign(i - was);
    if (settled) this.came = was; else if (Math.abs(i - was) > 1) { this.pos.set(was); this.came = was; this.hop = i - was; }
    this.reels[i].jump(k);
    this.pos.quick = 9.5;
    this.pos.to = i;
    const live = [...new Set([...this.state.live, ...near(i, this.slides.length)])];
    this.set({ i, at: this.state.at.map((at, j) => (j === i ? k : at)), ended: false, live });
    if (calm()) this.pos.set(i);
    if (!this.state.playing) this.flat();
    this.spread(false);
    this.wake();
  }

  private press(event: PointerEvent): void {
    const { x, y, W, H, phone } = this.frame;
    const { width, height } = fitOf(this.slides[this.state.i].photos[this.k], W, H);
    const inside = Math.abs(event.clientX - x - W / 2) < width / 2 && Math.abs(event.clientY - y - H / 2) < height / 2;
    if (!inside) this.close();
    else if (this.state.playing) this.toggle();
    else this.one(phone && event.clientX < window.innerWidth * 0.3 ? -1 : 1);
  }
  private listen(): void {
    const { root } = this;
    const stage = root.querySelector<HTMLElement>("[data-cars]")!;
    const wheel = (event: WheelEvent) => {
      // Zooming still works, and the page behind stays where it is.
      if (event.ctrlKey) return;
      event.preventDefault();
      const by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      // One turn of the wheel, one photo.
      if (event.timeStamp < this.quiet) { this.quiet = Math.max(this.quiet, Math.min(event.timeStamp + 90, this.quiet + 40)); return; }
      this.turned += by;
      if (Math.abs(this.turned) < 40) return;
      this.one(this.turned > 0 ? 1 : -1);
      this.turned = 0;
      this.quiet = event.timeStamp + 420;
    };
    const move = (event: PointerEvent) => {
      if (this.state.playing) {
        root.dataset.moved = "";
        this.stirred?.();
        this.stirred = later(1200, () => { delete root.dataset.moved; });
        return;
      }
      if (event.pointerType !== "mouse" || event.buttons || this.closing || this.state.ended || this.grow.x < 0.7 || calm()) return;
      // The hand only leans the camera a little. The next photo comes with a press, a pull, a key or the wheel.
      const car = this.cars.get(this.state.i);
      const { x, y, W, H } = this.frame;
      if (!car) return;
      const f = (event.clientX - x) / W;
      const on = f > 0 && f < 1 && event.clientY > y && event.clientY < y + H;
      car.lean.quick = 6;
      car.lean.to = on ? (f - 0.5) * 1.6 : 0;
      car.zoom.to = on ? 1 : 0;
      this.wake();
    };
    const size = () => { this.lay(); this.sync(); };
    root.addEventListener("wheel", wheel, { passive: false });
    root.addEventListener("pointermove", move);
    window.addEventListener("resize", size);
    this.offs.push(
      () => root.removeEventListener("wheel", wheel),
      () => root.removeEventListener("pointermove", move),
      () => window.removeEventListener("resize", size),
      pinch(stage),
      swipe(stage, () => (this.closing ? null : this.reel), () => undefined, {
        mouse: true,
        tap: (event) => this.press(event),
        beyond: (far) => {
          const { i } = this.state;
          const free = i + Math.sign(far) >= 0 && i + Math.sign(far) < this.slides.length;
          this.hop = 1;
          this.pos.quick = 34;
          // Nothing that way: it gives a little, and comes back.
          this.pos.to = i + (free ? far : far / 4);
          if (calm()) this.pos.set(i);
          this.wake();
        },
        ends: (side) => {
          this.pos.quick = 14;
          this.pos.to = this.state.i;
          if (side !== 0 && !this.closing) this.turn(side);
          this.wake();
        },
        pull: (dy, done) => {
          if (this.closing) return;
          if (!done) { this.pull.set(dy); this.wake(); return; }
          if (Math.abs(dy) > 90) { this.close(); return; }
          this.pull.to = 0;
          if (calm()) this.pull.set(0);
          this.wake();
        },
      }),
    );
  }

  close(): void {
    if (this.closing) return;
    this.closing = true;
    this.state = { ...this.state, playing: false };
    const { i } = this.state;
    const k = this.k;
    this.reel.jump(k);
    this.pos.set(i);
    this.hop = 1;
    this.flat();
    this.from = this.on.home(i, k);
    this.grow.quick = 15;
    this.grow.to = 0;
    this.pull.to = 0;
    if (calm()) { this.grow.set(0); this.pull.set(0); }
    // A clock as well: a hidden tab draws no pictures.
    this.offs.push(later(700, () => this.on.gone()));
    this.draw();
    this.wake();
  }
  stop(): void {
    stop(this.tick);
    this.stirred?.();
    for (const off of this.offs) off();
  }
}

const near = (i: number, n: number) => [i - 1, i, i + 1].filter((j) => j >= 0 && j < n);

/** A whole photo inside the room, never larger than it is. */
export function fitOf(photo: Pick<M4Photo, "width" | "height">, W: number, H: number): { width: number; height: number } {
  const width = Math.min(W, (H * photo.width) / photo.height, photo.width);
  return { width, height: (width * photo.height) / photo.width };
}

/** What shows of an element, after everything round it that cuts it off. */
export function placeOf(el: HTMLElement): Place | null {
  const box = el.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return null;
  let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom];
  let round = 0;
  for (let at: HTMLElement | null = el; at && at !== document.body; at = at.parentElement) {
    const css = getComputedStyle(at);
    const inset = css.clipPath.startsWith("inset(") ? css.clipPath.slice(6).split(" round ")[0].match(/-?[\d.]+(?=px)|\b0\b/g)?.map(Number) : null;
    if (!inset && css.overflowX === "visible") continue;
    const at0 = at.getBoundingClientRect();
    const [t = 0, r = t, b = t, l = r] = inset ?? [];
    left = Math.max(left, at0.left + l);
    top = Math.max(top, at0.top + t);
    right = Math.min(right, at0.right - r);
    bottom = Math.min(bottom, at0.bottom - b);
    round = Math.max(round, parseFloat(css.borderTopLeftRadius) || 0, inset ? parseFloat(css.clipPath.split(" round ")[1] ?? "0") : 0);
    if (at.dataset.m4 !== undefined) break;
  }
  if (right - left < 2 || bottom - top < 2 || right < 0 || bottom < 0 || left > window.innerWidth || top > window.innerHeight) return null;
  return { box: { left: box.left, top: box.top, width: box.width, height: box.height }, seen: { left, top, width: right - left, height: bottom - top }, round };
}
