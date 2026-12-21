/**
 * The finale's confetti, as a pure simulation: no DOM, so it is tested and a
 * frame strip is repeatable. Only the mark's two parts fly: rings (open,
 * stroked, tumbling in 3D) and dots (filled, heavier, no tumble), in the
 * theme's indigo and ink. See file-share/finale/CONFETTI-DIRECTION.md.
 *
 *   release  out of the closed mark: burst, hang at the top of the arc, fall
 *   burst    the small one, out of the last tick pressed, upward cone
 *   drift    from above the screen, slow, swaying (variant)
 *   corners  two launches from the bottom corners (variant, the foil)
 */

export type ConfettiVariant = "release" | "drift" | "corners" | "off";
export type ConfettiKind = "release" | "burst" | "drift" | "corners";
export type Shape = "ring" | "dot";

export type Piece = {
  shape: Shape;
  /** Index into the palette. */
  tone: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radius in px at full size. */
  r: number;
  /** Ring stroke in px. */
  stroke: number;
  /** In-plane rotation and the 3D tumble phase, in radians. */
  angle: number;
  spin: number;
  tumble: number;
  tumbleRate: number;
  /** Air drag per second; higher hangs longer and falls slower. */
  drag: number;
  sway: number;
  swayRate: number;
  /** Seconds before it appears, and how long it lives once it has. */
  delay: number;
  life: number;
  age: number;
};

export type Viewport = { width: number; height: number };
export type Origin = { x: number; y: number };

export const GRAVITY = 980;
export const MAX_PIECES = 120;
export const MIN_PIECES = 48;
export const BURST_PIECES = 28;
export const FADE_S = 0.7;
export const BLOOM_S = 0.12;
/** Shares of the palette: indigo, lifted indigo, ink, deep indigo. */
export const TONE_SHARES = [0.55, 0.25, 0.12, 0.08] as const;
const GOLDEN = 0.618033988749895;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** mulberry32: small, fast and seeded. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickTone(u: number): number {
  let acc = 0;
  for (let i = 0; i < TONE_SHARES.length; i++) {
    acc += TONE_SHARES[i];
    if (u < acc) return i;
  }
  return 0;
}

/** Pieces for a screen: 120 on a 1920 by 1080 desktop, scaled by area, never under 48. */
export function pieceCount(v: Viewport, max = MAX_PIECES): number {
  const area = (v.width * v.height) / (1920 * 1080);
  return Math.max(MIN_PIECES, Math.min(max, Math.round(max * Math.sqrt(Math.max(0, area)))));
}

/** Launch speed scales with the shorter side, so a phone burst stays on the phone. */
const reach = (v: Viewport) => Math.min(1.15, Math.max(0.55, Math.min(v.width, v.height) / 1080));

/** Piece size follows the screen: full size on a desktop, about four fifths on a phone. */
const sizeFor = (v: Viewport) => Math.min(1, Math.max(0.78, Math.min(v.width, v.height) / 900));

function base(rand: () => number, i: number, size = 1): Omit<Piece, "x" | "y" | "vx" | "vy" | "delay" | "life"> {
  const ring = rand() < 0.58;
  return {
    shape: ring ? "ring" : "dot",
    tone: pickTone((i * GOLDEN + rand() * 0.2) % 1),
    // Big enough to read as the mark's ring and dot at 1920, not as speckle.
    r: (ring ? 6 + rand() * 4.5 : 3.5 + rand() * 2.5) * size,
    stroke: (2.1 + rand() * 0.6) * size,
    angle: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * 4,
    tumble: rand() * Math.PI * 2,
    tumbleRate: ring ? 5 + rand() * 7 : 0,
    // Rings catch the air and hang; dots are heavier.
    drag: ring ? 3.3 + rand() * 0.8 : 2.4 + rand() * 0.5,
    sway: ring ? 18 + rand() * 26 : 4 + rand() * 6,
    swayRate: 2 + rand() * 2.5,
    age: 0,
  };
}

export function spawn(kind: ConfettiKind, input: { origin?: Origin; viewport: Viewport; seed?: number; count?: number }): Piece[] {
  const { viewport: v } = input;
  const rand = rng(input.seed ?? 7);
  const o = input.origin ?? { x: v.width / 2, y: v.height / 2 };
  const k = reach(v);
  const size = sizeFor(v);
  const n = input.count ?? (kind === "burst" ? BURST_PIECES : pieceCount(v));
  const out: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const b = base(rand, i, size);
    if (kind === "release") {
      // Golden-angle spread covers the circle evenly; a lift biases it upward.
      const theta = i * GOLDEN_ANGLE;
      // Wider than tall, so it frames the record rather than covering it.
      const speed = (760 + rand() * 900) * k;
      out.push({ ...b, x: o.x, y: o.y, vx: Math.cos(theta) * speed * 1.3, vy: Math.sin(theta) * speed * 0.8 - 420 * k, delay: rand() * 0.09, life: 2.4 + rand() * 0.9 });
    } else if (kind === "burst") {
      const theta = -Math.PI / 2 + (((i * GOLDEN) % 1) - 0.5) * (Math.PI * 0.62);
      const speed = (380 + rand() * 360) * Math.min(1, k + 0.2);
      out.push({ ...b, r: b.r * 0.85, x: o.x, y: o.y, vx: Math.cos(theta) * speed, vy: Math.sin(theta) * speed, delay: rand() * 0.05, life: 1.1 + rand() * 0.45 });
    } else if (kind === "drift") {
      out.push({ ...b, drag: b.drag + 1.4, x: ((i * GOLDEN) % 1) * v.width, y: -16 - rand() * 40, vx: (rand() - 0.5) * 40, vy: 40 + rand() * 60, delay: rand() * 1.2, life: 3.4 + rand() * 1.2 });
    } else {
      const left = i % 2 === 0;
      const theta = (left ? -Math.PI / 3 : (-2 * Math.PI) / 3) + (rand() - 0.5) * 0.6;
      const speed = (1500 + rand() * 600) * k;
      out.push({ ...b, drag: b.drag * 0.42, x: left ? v.width * 0.06 : v.width * 0.94, y: v.height + 8, vx: Math.cos(theta) * speed, vy: Math.sin(theta) * speed, delay: rand() * 0.12, life: 2.6 + rand() * 0.8 });
    }
  }
  return out;
}

/** One step of dt seconds. Returns how many pieces are still live or waiting. */
export function step(pieces: Piece[], dt: number): number {
  let live = 0;
  for (const p of pieces) {
    // The still scatter (reduced motion) never moves.
    if (p.life === Infinity) {
      live++;
      continue;
    }
    if (p.delay > 0) {
      p.delay -= dt;
      live++;
      continue;
    }
    p.age += dt;
    if (p.age >= p.life) continue;
    live++;
    const f = Math.exp(-p.drag * dt);
    p.vx *= f;
    p.vy = p.vy * f + GRAVITY * dt * f;
    // Terminal speed is about gravity over drag; rings sway as they fall.
    p.x += p.vx * dt + Math.sin(p.age * p.swayRate + p.tumble) * p.sway * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.tumble += p.tumbleRate * dt;
  }
  return live;
}

/** Opacity and size of a piece now: a 120 ms bloom in, a 0.7 s fade out. */
export function look(p: Piece): { alpha: number; scale: number; flat: number } {
  if (p.delay > 0 || p.age >= p.life) return { alpha: 0, scale: 0, flat: 1 };
  const bloom = Math.min(1, p.age / BLOOM_S);
  const left = p.life - p.age;
  const alpha = left < FADE_S ? left / FADE_S : 1;
  const scale = 0.3 + 0.7 * (1 - Math.pow(1 - bloom, 3));
  // A ring turning in 3D flattens to an ellipse, never to a line.
  const flat = p.shape === "ring" ? Math.max(0.18, Math.abs(Math.cos(p.tumble))) : 1;
  return { alpha, scale, flat };
}

export type Quiet = { left: number; top: number; right: number; bottom: number };

/**
 * Words stay clean: a piece passing behind a quiet box (the headline, the
 * metrics, the actions) dims to a ghost, feathered over 28 px, so it reads
 * as passing behind the words rather than over them.
 */
export function quietAlpha(x: number, y: number, boxes: readonly Quiet[], feather = 28, floor = 0.14): number {
  let a = 1;
  for (const b of boxes) {
    const dx = Math.max(b.left - x, 0, x - b.right);
    const dy = Math.max(b.top - y, 0, y - b.bottom);
    const d = Math.hypot(dx, dy);
    if (d >= feather) continue;
    const t = d / feather;
    a = Math.min(a, floor + (1 - floor) * t * t * (3 - 2 * t));
  }
  return a;
}

/** Land it: every piece fades out over `seconds` from where it is. */
export function landAll(pieces: Piece[], seconds = 0.18) {
  for (const p of pieces) {
    if (p.delay > 0) {
      p.delay = 0;
      p.life = 0;
      continue;
    }
    const left = p.life - p.age;
    if (left > seconds) {
      // Shift life so the fade starts now and lasts `seconds` at the current alpha.
      const alpha = left < FADE_S ? left / FADE_S : 1;
      p.life = p.age + seconds * alpha;
    }
  }
}

/**
 * Reduced motion: a still composition round the mark, set on golden angles
 * between two radii, so the end state still reads as a celebration.
 */
export function stillScatter(origin: Origin, viewport: Viewport, n = 18, seed = 11): Piece[] {
  const rand = rng(seed);
  const inner = Math.min(110, viewport.width * 0.2);
  const outer = Math.min(300, viewport.width * 0.46);
  return Array.from({ length: n }, (_, i) => {
    const b = base(rand, i, sizeFor(viewport));
    const theta = i * GOLDEN_ANGLE - Math.PI / 2;
    const rad = inner + ((i * GOLDEN) % 1) * (outer - inner);
    return { ...b, tumbleRate: 0, x: origin.x + Math.cos(theta) * rad * 1.5, y: origin.y + Math.sin(theta) * rad * 0.62, vx: 0, vy: 0, delay: 0, life: Infinity, age: BLOOM_S };
  });
}

export function variantFrom(search: string): ConfettiVariant {
  const v = new URLSearchParams(search).get("confetti");
  return v === "drift" || v === "corners" || v === "off" ? v : "release";
}

export function burstFrom(search: string): boolean {
  return new URLSearchParams(search).get("burst") !== "off";
}
