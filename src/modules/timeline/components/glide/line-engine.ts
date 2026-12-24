/**
 * What moves the line on a wide page. React draws the settled line, in CSS;
 * when it settles somewhere else, this starts every tile from where it was and
 * takes it there, with the dots, the ring and the names. Transform, clip and
 * opacity only, and all of it comes off again at rest.
 */

import { GAP, NUM_OPS, lengthOf, overOf, placesOf, shiftOf, sizesOf, type Line, type Places, type SizeName, type Sizes, type Spot } from "./glide-layout";
import { Spring, calm, clamp, later, run } from "./motion";
import { Hand, Reel } from "./reel";

export type Settled = Readonly<{
  line: Line;
  places: Places;
  sizes: Sizes<number>;
  shift: number;
  tiles: readonly Readonly<{ key: string; x: number; w: number }>[];
}>;

/** The settled line in pixels, for a page this wide and a window this high. `block`: the one to keep in sight. */
export function settle(line: Line, after: boolean, width: number, height: number, block: number, from: number, until?: number): Settled {
  const places = placesOf(line, after);
  const sizes = sizesOf(NUM_OPS, line, width, height);
  const size = (name: SizeName) => sizes[name];
  const shift = line.blocks.length > 0 ? shiftOf(NUM_OPS, places, clamp(block, 0, line.blocks.length - 1), from, size, until === undefined ? undefined : clamp(until, 0, line.blocks.length - 1)) : 0;
  const over = overOf(NUM_OPS, places, size);
  const tiles = places.tiles.map(({ x, w }, i) => ({ key: line.blocks[i].key, x: lengthOf(NUM_OPS, x, size) - (places.pin >= 0 && i >= places.pin ? over : shift), w: lengthOf(NUM_OPS, w, size) }));
  return { line, places, sizes, shift, tiles };
}

/** How the hand has been going. One that is only on its way to somewhere else opens nothing. */
class Pace {
  private x = 0;
  private y = 0;
  private t = 0;
  private vx = 0;
  private vy = 0;
  private fresh = true;
  see(event: PointerEvent): void {
    const dt = Math.max(1, event.timeStamp - this.t);
    // The first move after a rest says nothing yet about where it is going.
    this.fresh = dt > 80;
    const k = this.fresh ? 1 : 0.5;
    this.vx += ((event.clientX - this.x) / dt - this.vx) * k;
    this.vy += ((event.clientY - this.y) / dt - this.vy) * k;
    this.x = event.clientX;
    this.y = event.clientY;
    this.t = event.timeStamp;
  }
  passing(toAnother: boolean): boolean {
    const down = Math.abs(this.vy) > 0.12 && Math.abs(this.vy) > Math.abs(this.vx) * 0.35;
    return down || (toAnother && (this.fresh || Math.hypot(this.vx, this.vy) > 0.6));
  }
}

type Moving = { x: Spring; w: Spring };
type Span = Readonly<{ key: string; x: number; w: number }>;

/**
 * Where what is new on the line comes from. A date that just got its first
 * photo was words a moment ago, so its tile starts in that place, and whatever
 * its list has become shares the rest of it. A date nobody has seen before
 * starts as nothing, right after the one before it.
 */
export function startsOf(was: Readonly<{ line: Line; tiles: readonly Span[] }>, now: Line): ReadonlyMap<string, Omit<Span, "key">> {
  const home = new Map(was.line.blocks.flatMap((block, i) => block.marks.map((mark) => [mark.id, i] as const)));
  const from = now.blocks.map((block) => home.get(block.marks.find((mark) => home.has(mark.id))?.id ?? "") ?? -1);
  const starts = new Map<string, Omit<Span, "key">>();
  let end = 0;
  now.blocks.forEach(({ key }, i) => {
    const old = was.tiles[from[i]];
    const known = was.tiles.find((tile) => tile.key === key);
    if (!old) { starts.set(key, { x: end, w: 0 }); return; }
    const share = from.flatMap((at, j) => (at === from[i] ? [j] : []));
    if (share.length > 1) {
      const w = old.w / share.length;
      starts.set(key, { x: old.x + share.indexOf(i) * w, w: Math.max(0, w - GAP) });
    } else if (!known) starts.set(key, { x: old.x, w: old.w });
    end = (starts.get(key) ?? old).x + (starts.get(key) ?? old).w + GAP;
  });
  return starts;
}

export class LineEngine {
  private now: Settled | null = null;
  private readonly springs = new Map<string, Moving>();
  private readonly reels = new Map<string, Reel>();
  private readonly hands = new Map<string, Hand>();
  private readonly pace = new Pace();
  /** What has just come onto the line. */
  private readonly fresh = new Set<string>();
  private busy = false;
  private wait: (() => void) | null = null;
  private away: (() => void) | null = null;
  private seen = { x: NaN, y: NaN };

  constructor(
    private readonly box: HTMLElement,
    private readonly onPick: (key: string) => void,
    private readonly onAt: (key: string, k: number) => void,
  ) {}

  private el(kind: "tile" | "name", key: string): HTMLElement | null {
    return this.box.querySelector<HTMLElement>(`[data-${kind}="${CSS.escape(key)}"]`);
  }
  private one(name: string): HTMLElement | null {
    return this.box.querySelector<HTMLElement>(`[data-line="${name}"]`);
  }

  reel(key: string): Reel | null {
    return this.reels.get(key) ?? null;
  }
  get openKey(): string | null {
    const line = this.now?.line;
    return line && line.open >= 0 ? line.blocks[line.open].key : null;
  }

  /** The page has just been drawn settled at `next`. `move`: from where it was, rather than at once. */
  sync(next: Settled, move: boolean): void {
    const was = this.now;
    this.now = next;
    const { line, sizes } = next;
    const moves = Boolean(move && was && !calm());
    const starts = moves ? startsOf({ line: was!.line, tiles: was!.tiles.map((tile) => { const s = this.springs.get(tile.key); return s ? { key: tile.key, x: s.x.x, w: s.w.x } : tile; }) }, line) : null;
    if (moves && Math.abs(was!.sizes.H - sizes.H) > 1) {
      // The first photo makes the row higher. What is under it goes along.
      this.box.firstElementChild?.animate([{ height: `${was!.sizes.H}px` }, { height: `${sizes.H}px` }], { duration: 520, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    this.fresh.clear();
    const keys = new Set(next.tiles.map((tile) => tile.key));
    for (const key of [...this.springs.keys()]) if (!keys.has(key)) this.springs.delete(key);
    next.tiles.forEach(({ key, x, w }, i) => {
      const block = line.blocks[i];
      if (block.kind === "photo") {
        const rest = block.photos > 2 ? 1 : 0;
        let reel = this.reels.get(key);
        if (!reel || reel.n !== block.photos) {
          reel = new Reel(block.photos, rest, (k) => this.onAt(key, k));
          this.reels.set(key, reel);
          this.hands.set(key, new Hand(reel));
        }
        reel.width = sizes.W;
        reel.narrow = line.laid ? sizes.s : null;
        const tile = this.el("tile", key);
        reel.bind(tile);
        // A photo that was just added is the one that lies there, wherever its date rests.
        const at = tile ? [...tile.querySelectorAll("[data-layer]")].findIndex((el) => el.hasAttribute("data-on")) : -1;
        if (at >= 0 && !reel.touched && !reel.moving && at !== reel.goal) reel.jump(at);
        reel.clear();
      }
      let s = this.springs.get(key);
      const start = starts?.get(key);
      if (!s) { s = { x: new Spring(x, 13, 0.05), w: new Spring(w, 13, 0.05) }; this.springs.set(key, s); }
      if (start) { s.x.set(start.x); s.w.set(start.w); this.fresh.add(key); }
      if (moves) { s.x.to = x; s.w.to = w; }
      else { s.x.set(x); s.w.set(w); }
    });
    const moving = [...this.springs.values()].some(({ x, w }) => !x.done || !w.done);
    if (!moving) { if (this.busy) this.draw(); else this.bare(); return; }
    if (!this.busy) {
      this.busy = true;
      // Before this picture is painted: everything still where it was.
      this.draw();
      run((dt) => {
        let done = true;
        for (const { x, w } of this.springs.values()) { x.step(dt); w.step(dt); if (!x.done || !w.done) done = false; }
        if (!done) { this.draw(); return; }
        this.busy = false;
        this.bare();
        return false;
      });
    } else this.draw();
  }

  private spot({ block, at, px }: Spot): number {
    const s = this.springs.get(this.now!.line.blocks[block].key)!;
    return s.x.x + s.w.x * at + px;
  }

  private draw(): void {
    const { now } = this;
    if (!now) return;
    const { line, sizes, places } = now;
    line.blocks.forEach(({ key, kind }) => {
      const s = this.springs.get(key)!;
      const tile = this.el("tile", key);
      const name = this.el("name", key);
      if (tile) {
        if (kind === "photo" && !line.laid) {
          const cut = Math.max(0, sizes.W - s.w.x) / 2;
          tile.style.transform = `translate3d(${s.x.x - cut}px,0,0)`;
          tile.style.clipPath = `inset(0 ${cut}px round 8px)`;
        } else {
          tile.style.transform = `translate3d(${s.x.x}px,0,0)`;
          tile.style.clipPath = this.fresh.has(key) && s.w.to - s.w.x > 0.5 ? `inset(0 ${s.w.to - s.w.x}px 0 0 round 8px)` : "";
        }
      }
      if (name) {
        name.style.transform = `translate3d(${s.x.x}px,0,0)`;
        name.style.opacity = this.fresh.has(key) ? String(clamp((s.w.x / Math.max(1, s.w.to)) * 2.5 - 1.5)) : "";
      }
    });
    for (const dot of this.box.querySelectorAll<HTMLElement>("[data-dot]")) {
      const spot = places.dots[dot.dataset.dot!];
      if (spot) dot.style.transform = `translate3d(${this.spot(spot)}px,0,0)`;
    }
    const at = this.spot(places.ring);
    for (const name of ["ring", "today"]) { const el = this.one(name); if (el) el.style.transform = `translate3d(${at}px,0,0)`; }
    const pin = this.one("pin");
    if (pin) pin.style.transform = `translate3d(${this.springs.get(line.blocks[places.pin].key)!.x.x}px,0,0)`;
    const gone = this.one("gone");
    if (gone) gone.style.clipPath = `inset(0 ${Math.max(0, sizes.T - at)}px 0 0)`;
  }

  /** At rest the page's own styles say the same. */
  private bare(): void {
    for (const el of this.box.querySelectorAll<HTMLElement>("[data-tile], [data-name], [data-dot], [data-line]")) el.style.transform = el.style.clipPath = el.style.opacity = "";
  }

  // ── The hand ────────────────────────────────────────────────────────────

  private hit(px: number): number {
    // What is held at the far edge lies over the rest.
    return this.now?.tiles.findLastIndex(({ x, w }) => px >= x - GAP / 2 && px < x + w + GAP / 2) ?? -1;
  }
  over(event: PointerEvent): void {
    this.pace.see(event);
    // A page that moves under a hand that lies still.
    if (!this.now || (this.seen.x === event.clientX && this.seen.y === event.clientY)) return;
    this.seen = { x: event.clientX, y: event.clientY };
    const px = event.clientX - (this.box.firstElementChild ?? this.box).getBoundingClientRect().left;
    this.away?.();
    this.away = null;
    this.wait?.();
    this.wait = null;
    const i = this.hit(px);
    if (this.pace.passing(i !== this.now.line.open)) this.wait = later(90, () => this.reach(px));
    else this.reach(px);
  }
  private reach(px: number): void {
    this.wait = null;
    const i = this.hit(px);
    const block = this.now?.line.blocks[i];
    if (block?.kind !== "photo") return;
    if (i !== this.now!.line.open) this.onPick(block.key);
    const { x, w } = this.now!.tiles[i];
    this.hands.get(block.key)?.move((px - x) / w, px);
  }
  leave(): void {
    this.wait?.();
    this.wait = null;
    this.away?.();
    this.away = later(160, () => { const key = this.openKey; if (key) this.hands.get(key)?.leave(); });
  }
  /** A key, a finger or a button chose: the hand waits until it moves on. */
  hold(key: string): void {
    this.hands.get(key)?.hold();
  }
  /** What was open goes back to the photo it rests on. */
  rest(key: string): void {
    this.hands.get(key)?.leave();
  }
  stop(): void {
    this.wait?.();
    this.away?.();
  }
}
