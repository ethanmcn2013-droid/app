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
/**
 * The look under review (`?celebrate=`): indigo is the first cut; foil is two
 * inks with a gold that glints; paper has an indigo face and a coloured back;
 * garden is a soft wedding set round an indigo heart.
 */
export type ConfettiStyle = "indigo" | "foil" | "paper" | "garden";
export type Shape = "ring" | "dot" | "mark";

export type Piece = {
  shape: Shape;
  /** Index into the palette. */
  tone: number;
  /** Paper only: the back face's colour, and whether the piece turns over. */
  back: number;
  flip: boolean;
  /** Paper: turns over once and then rocks on its back, rather than tumbling for life. */
  flutter: boolean;
  /** Paper: the age at which it finished turning over, or -1 while it has not. */
  turned: number;
  /** Paper: seconds it holds its indigo face before it starts to turn. */
  hold: number;
  swayPhase: number;
  /** Paper: how fast it turns over, and when it stops hanging in the air (never, for a floater). */
  turnRate: number;
  letGo: number;
  /** Paper: -1 far (small, soft), 0 in focus, 1 near (large, soft). */
  z: number;
  /** Paper: one of the last petals, which hang, rock widely and come down one at a time. */
  petal: boolean;
  /** Paper: the y where it leaves the screen, and how far away it sits (dimmer when far). */
  floor: number;
  depthAlpha: number;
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

/** Tone shares by look. foil: indigo, gold, lifted indigo, ink. paper fronts: indigo, lifted, ink. garden: indigo, blush, champagne, sage, lilac. */
export const STYLE_SHARES: Record<ConfettiStyle, readonly number[]> = {
  indigo: TONE_SHARES,
  foil: [0.5, 0.3, 0.12, 0.08],
  paper: [0.85, 0.15],
  garden: [0.3, 0.18, 0.2, 0.16, 0.16],
};
/** Paper backs: gold leads, then rose, then eucalyptus; one in four stays indigo, so the field stays Signal's. */
export const PAPER_BACKS = [0.34, 0.26, 0.16, 0.24] as const;
/** The tone that glints as its ring turns edge-on, by look. */
export const GLINT_TONE: Record<ConfettiStyle, number> = { indigo: -1, foil: 1, paper: -1, garden: 2 };

export function pickTone(u: number, shares: readonly number[] = TONE_SHARES): number {
  let acc = 0;
  for (let i = 0; i < shares.length; i++) {
    acc += shares[i];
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

function base(rand: () => number, i: number, size = 1, style: ConfettiStyle = "indigo"): Omit<Piece, "x" | "y" | "vx" | "vy" | "delay" | "life"> {
  if (style !== "indigo") return dressed(rand, i, size, style);
  const ring = rand() < 0.58;
  return {
    shape: ring ? "ring" : "dot",
    tone: pickTone((i * GOLDEN + rand() * 0.2) % 1),
    back: -1,
    flip: false,
    ...PLAIN,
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

const PLAIN = { flutter: false, turned: -1, hold: 0, swayPhase: 0, turnRate: 0, letGo: 1e6, z: 0, petal: false, floor: Infinity, depthAlpha: 1 };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The looks under review. The colour comes first, then the shape that carries it best. */
function dressed(rand: () => number, i: number, size: number, style: Exclude<ConfettiStyle, "indigo">): Omit<Piece, "x" | "y" | "vx" | "vy" | "delay" | "life"> {
  // Stepped by a different irrational than the launch angle, so no colour gathers on one side.
  const tone = pickTone((i * Math.SQRT2 + rand() * 0.2) % 1, STYLE_SHARES[style]);
  // A few whole marks travel with the foil: the ring with its dot, never tumbling.
  const mark = style === "foil" && rand() < 0.1;
  // Gold and champagne are mostly rings, since the glint needs the tumble; the soft colours are mostly dots, for area.
  const paper = style === "paper";
  const ringChance = style === "foil" ? (tone === 1 ? 0.8 : 0.5) : style === "garden" ? (tone === 2 ? 0.8 : tone === 1 || tone === 3 ? 0.35 : 0.58) : paper ? 0.2 : 0.58;
  const ring = !mark && rand() < ringChance;
  if (paper) return paperPiece(rand, i, size, tone, ring);
  return {
    shape: mark ? "mark" : ring ? "ring" : "dot",
    tone: mark ? 0 : tone,
    back: -1,
    flip: false,
    ...PLAIN,
    r: (mark ? 7 + rand() * 2 : ring ? 6 + rand() * 4.5 : 3.5 + rand() * 2.5) * size,
    stroke: (mark ? 1.8 : 2.1 + rand() * 0.6) * size,
    angle: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * (mark ? 3 : 4),
    tumble: rand() * Math.PI * 2,
    tumbleRate: mark ? 0 : ring ? 5 + rand() * 7 : 0,
    drag: ring || mark ? 3.3 + rand() * 0.8 : 2.4 + rand() * 0.5,
    sway: ring || mark ? 18 + rand() * 26 : 4 + rand() * 6,
    swayRate: 2 + rand() * 2.5,
    age: 0,
  };
}

/**
 * Paper: punched card, so thicker bands and bigger dots than the plain mark.
 * It leaves face-on in indigo, holds that for a beat, turns over once to its
 * coloured back and rocks there as it falls.
 */
function paperPiece(rand: () => number, i: number, size: number, tone: number, ring: boolean): Omit<Piece, "x" | "y" | "vx" | "vy" | "delay" | "life"> {
  return {
    shape: ring ? "ring" : "dot",
    tone,
    back: pickTone((i * Math.sqrt(3) + rand() * 0.25) % 1, PAPER_BACKS),
    flip: true,
    // One in five keeps tumbling, so the field never looks printed.
    flutter: i % 5 !== 0,
    turned: -1,
    hold: 0.2,
    swayPhase: rand() * Math.PI * 2,
    turnRate: 5.5 + rand() * 4,
    letGo: 2 + rand() * 1.8,
    z: 0,
    petal: false,
    floor: Infinity,
    depthAlpha: 1,
    r: (ring ? 9 + rand() * 5 : 6.5 + rand() * 3.8) * size,
    stroke: (2.9 + rand() * 0.6) * size,
    angle: rand() * Math.PI * 2,
    spin: (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 1.2),
    // It leaves already tilted, so it reads as card and not as a bubble.
    tumble: 0.45 + rand() * 0.4,
    tumbleRate: 3.2 + rand() * 2.4,
    // A wide spread of fall speeds, so the field never drops as one curtain. Dots leave first.
    drag: ring ? 2.2 + rand() * 2.4 : 1.9 + rand() * 1.3,
    sway: ring ? 70 + rand() * 60 : 40 + rand() * 30,
    swayRate: 3.2 + rand() * 1.8,
    age: 0,
  };
}

/** Paper out of the closed mark: a dense heart, a ragged edge, a second softer breath, and depth. */
function paperRelease(b: ReturnType<typeof paperPiece>, rand: () => number, i: number, o: Origin, v: Viewport, k: number, size: number): Piece {
  const theta = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.8;
  // Speed rank: 0 barely leaves the mark, 1 flies furthest.
  const u = Math.pow(rand(), 0.75);
  const second = i % 6 === 5;
  const speed = (300 + 1250 * u) * k * (second ? 0.55 : 1);
  // The last petals: a few rings that hang and come down slowly after the rest has gone.
  const petal = rand() < 0.045;
  // A few floaters top out high and hang beside the mark and the words while the rest falls.
  const floater = !petal && rand() < 0.14;
  // The throw is sized to the room above the mark, so it never clips the top of the screen.
  const head = Math.min(1, Math.max(0.45, (o.y - 64) / 380));
  const up = Math.sin(theta) < 0;
  // A narrow screen keeps the throw inside its own width.
  const wx = Math.min(1, v.width / 1100);
  // Depth, set once: far pieces are smaller, dimmer and slower; near ones larger and quicker.
  const z = rand();
  // The petals stay in focus: they are what the eye follows at the end.
  const far = z < 0.22 && !petal;
  // Nothing is thrown close to the lens: a blurred piece reads as a smudge, not as depth.
  const near = false;
  const depth = far ? { r: 0.66, stroke: 0.85, drag: 1.3, sway: 0.6, rate: 0.8, alpha: 0.8 } : near ? { r: 2, stroke: 1, drag: 0.74, sway: 1.4, rate: 1.1, alpha: 0.8 } : { r: petal ? 0.95 + rand() * 0.45 : 1, stroke: 1, drag: 1, sway: 1, rate: 1, alpha: 1 };
  return {
    ...b,
    z: far ? -1 : near ? 1 : 0,
    r: Math.min(26 * size, b.r * depth.r),
    letGo: floater ? 1e6 : b.letGo,
    stroke: b.stroke * depth.stroke,
    petal,
    flutter: petal ? true : b.flutter,
    drag: b.drag * depth.drag * (petal ? 1.5 + rand() * 0.9 : floater ? 1.6 : 1),
    sway: b.sway * depth.sway * (petal ? 1.8 : 1),
    tumbleRate: b.tumbleRate * depth.rate * (petal ? 0.85 + rand() * 0.7 : 1),
    depthAlpha: depth.alpha,
    // Colour arrives as a ripple: the slow inner pieces turn first, the far ones last.
    // Most turn inside a quarter of a second; a few late ones echo it.
    hold: 0.3 + 0.26 * u + rand() * 0.16 + (rand() < 0.08 ? 0.35 : 0),
    floor: v.height,
    // It peels off the ring's edge, so the mark's pulse stays in the clear.
    x: o.x + Math.cos(theta) * 40 * size,
    y: o.y + Math.sin(theta) * 40 * size,
    // The petals are thrown wide, so the last of them come down across the whole screen.
    vx: petal ? (rand() < 0.5 ? -1 : 1) * (500 + rand() * 1500) * k * wx : Math.cos(theta) * speed * (1.15 + rand() * 0.3) * wx,
    // It is tossed up, not blown out: what goes down goes slower, and each piece tops out in its own time.
    vy: petal ? -(820 + rand() * 380) * k * head : (Math.sin(theta) * speed * (up ? 0.9 * head : 0.5) - (260 + rand() * 260) * k * head) * (floater && up ? 1.25 : 1),
    // Petals leave one at a time; the rest go in a ragged third of a second.
    delay: petal ? 0.7 + rand() * 0.5 : second ? 0.12 + rand() * 0.1 : Math.pow(rand(), 1.5) * 0.42,
    // Age is only the backstop: paper ends by leaving through the bottom of the screen.
    life: petal ? 4.4 + rand() * 0.5 : 5.2 + rand() * 0.4,
  };
}

export function spawn(kind: ConfettiKind, input: { origin?: Origin; viewport: Viewport; seed?: number; count?: number; style?: ConfettiStyle }): Piece[] {
  const { viewport: v } = input;
  const rand = rng(input.seed ?? 7);
  const o = input.origin ?? { x: v.width / 2, y: v.height / 2 };
  const k = reach(v);
  const size = sizeFor(v);
  const style = input.style ?? "indigo";
  // Foil is printed sparser: about 84 on a desktop.
  // Paper on a phone gets a few more, since the words take most of a narrow screen.
  const n = input.count ?? (kind === "burst" ? BURST_PIECES : Math.round(pieceCount(v) * (style === "foil" ? 0.7 : style === "paper" && v.width < 600 ? 1.35 : 1)));
  const out: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const b = base(rand, i, size, style);
    if (kind === "release" && b.flip) {
      out.push(paperRelease(b, rand, i, o, v, k, size));
    } else if (kind === "release") {
      // Golden-angle spread covers the circle evenly; a lift biases it upward.
      const theta = i * GOLDEN_ANGLE;
      // Wider than tall, so it frames the record rather than covering it.
      const speed = (760 + rand() * 900) * k;
      out.push({ ...b, x: o.x, y: o.y, vx: Math.cos(theta) * speed * 1.3, vy: Math.sin(theta) * speed * 0.8 - 420 * k, delay: rand() * 0.09, life: 2.4 + rand() * 0.9 });
    } else if (kind === "burst") {
      const theta = -Math.PI / 2 + (((i * GOLDEN) % 1) - 0.5) * (Math.PI * 0.62);
      const speed = (380 + rand() * 360) * Math.min(1, k + 0.2);
        out.push({ ...b, r: b.r * 0.85, hold: 0.05, x: o.x, y: o.y, vx: Math.cos(theta) * speed, vy: Math.sin(theta) * speed, delay: rand() * 0.05, life: 1.1 + rand() * 0.45 });
    } else if (kind === "drift") {
      out.push({ ...b, drag: b.drag + 1.4, x: ((i * GOLDEN) % 1) * v.width, y: -16 - rand() * 40, vx: (rand() - 0.5) * 40, vy: 40 + rand() * 60, delay: rand() * 1.2, life: 3.4 + rand() * 1.2 });
    } else {
      const left = i % 2 === 0;
      const theta = (left ? -Math.PI / 3 : (-2 * Math.PI) / 3) + (rand() - 0.5) * 0.6;
      const speed = (1500 + rand() * 600) * k;
      out.push({ ...b, drag: b.drag * 0.42, x: left ? v.width * 0.06 : v.width * 0.94, y: v.height + 8, vx: Math.cos(theta) * speed, vy: Math.sin(theta) * speed, delay: rand() * 0.12, life: 2.6 + rand() * 0.8 });
    }
  }
  // Far pieces first, so near ones draw on top.
  if (style === "paper") out.sort((a, b) => a.r * a.depthAlpha - b.r * b.depthAlpha);
  return out;
}

/** Paper in air: it slows face-on and slips edge-on, glides when tilted, and sways on its own slow beat. */
function stepPaper(p: Piece, dt: number) {
  const ramp = smooth(0.3, 0.9, p.age);
  const edge = Math.abs(Math.cos(p.tumble));
  // Each piece breathes on its own slow beat, so neighbours drift apart; and the field
  // lets go after a few seconds, so only the petals are left at the end.
  const hang = (1 + 0.25 * Math.sin(p.age * 0.9 + p.swayPhase)) * (p.petal ? 1 : 1 - 0.42 * smooth(p.letGo, p.letGo + 1.4, p.age));
  const f = Math.exp(-p.drag * hang * (0.6 + 0.55 * edge) * dt);
  p.vx = p.vx * f - Math.sin(2 * p.tumble) * 55 * ramp * dt;
  p.vy = p.vy * f + GRAVITY * dt * f;
  p.angle += p.spin * (0.45 + 0.55 * ramp) * dt;
  if (p.turned >= 0) {
    // On its back now, falling like a leaf: one swing drives the tilt and the
    // glide, it stalls at each end of the swing, and the swing dies away.
    const tau = p.age - p.turned;
    // The swing eases in from where the piece already was, on its own phase, so nothing lurches as it turns.
    // The swing starts from the turn itself, still moving the way the piece was turning, so
    // nothing snaps flat; only the sideways glide eases in.
    const ph = tau * p.tumbleRate * (p.petal ? 0.4 : 0.75);
    const amp = p.petal ? 0.95 : 0.8 + 0.2 * Math.exp(-tau * 0.25);
    p.tumble = Math.PI + 1.35 * amp * Math.sin(ph);
    p.x += p.vx * dt + Math.cos(ph + p.swayPhase * 0.25) * p.sway * 1.1 * amp * smooth(0, 0.4, tau) * dt;
    p.y += p.vy * dt * (1 - 0.3 * Math.abs(Math.sin(ph)) * amp);
    return;
  }
  p.x += p.vx * dt + Math.sin(p.age * p.swayRate + p.swayPhase) * p.sway * ramp * dt;
  p.y += p.vy * dt;
  // It holds its indigo face for a beat, tipping a little, then turns.
  // The turn itself is quick and the same for all, so the colour arrives as one ripple.
  p.tumble += (p.age < p.hold ? p.tumbleRate * 0.16 : p.flutter ? p.turnRate : p.tumbleRate) * dt;
  if (p.flutter && p.tumble >= Math.PI) { p.tumble = Math.PI; p.turned = p.age; }
  else if (!p.flutter && p.age > p.hold) p.tumbleRate = Math.max(1.8, p.tumbleRate * Math.exp(-0.3 * dt));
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
    if (p.flip) {
      stepPaper(p, dt);
      // Out through the bottom: it is done.
      if (p.y > p.floor + 2 * p.r) p.age = p.life;
      continue;
    }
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
export function look(p: Piece): { alpha: number; scale: number; flat: number; front: boolean; edge: number; lit: number } {
  if (p.delay > 0 || p.age >= p.life) return { alpha: 0, scale: 0, flat: 1, front: true, edge: 1, lit: 0 };
  const bloom = Math.min(1, p.age / (p.flip ? 0.16 : BLOOM_S));
  const left = p.life - p.age;
  let alpha = left < FADE_S ? left / FADE_S : 1;
  if (p.flip) {
    // Paper does not dissolve in the air: it leaves through the bottom fifth of the screen.
    // Age is only the backstop, and it softens rather than blinks.
    alpha = left < 0.5 ? Math.pow(left / 0.5, 1.6) : 1;
    if (p.floor !== Infinity) alpha = Math.min(alpha, Math.min(1, Math.max(0, (p.floor + 2 * p.r - p.y) / 48)));
    alpha *= p.depthAlpha;
  }
  const scale = 0.3 + 0.7 * (1 - Math.pow(1 - bloom, 3));
  // A ring turning in 3D flattens to an ellipse, never to a line.
  const c = Math.cos(p.tumble);
  const turns = p.shape === "ring" || (p.flip && p.shape === "dot");
  // Paper never thins to a thread.
  const flat = turns ? Math.max(p.flip ? (p.shape === "ring" ? 0.14 : 0.18) : p.shape === "ring" ? 0.18 : 0.25, Math.abs(c)) : 1;
  // Paper shows its front while it faces us; edge is 1 face-on and 0 edge-on; lit is which way it tips to the light.
  return { alpha, scale, flat, front: c >= 0, edge: Math.abs(c), lit: Math.sin(p.tumble) };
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
export function stillScatter(origin: Origin, viewport: Viewport, n = 18, seed = 11, style: ConfettiStyle = "indigo"): Piece[] {
  const rand = rng(seed);
  const inner = Math.min(style === "paper" ? 135 : 110, viewport.width * 0.2);
  const outer = Math.min(300, viewport.width * 0.46);
  return Array.from({ length: n }, (_, i) => {
    const b = base(rand, i, sizeFor(viewport), style);
    if (b.flip) {
      // The still is a crown on the upper arc round the mark, mostly turned to colour, with nothing under the words.
      b.tumble = i % 4 === 0 ? 0.35 : Math.PI + [-0.5, -0.2, 0.2, 0.5][i % 4];
      if (i % 4 === 0) b.tone = 0;
      const crown = viewport.width >= 900 ? n - 6 : n;
      const arc = -Math.PI * 0.9 + (((i * 7) % crown + 0.5) / crown) * Math.PI * 0.8;
      const reach = inner + (((i * GOLDEN) % 1) * 0.8 + rand() * 0.2) * (outer - inner);
      const wide = Math.min(1.5, (viewport.width / 2 - 20) / outer);
      // On a wide screen the last few sit low at the sides, so the still frames the record.
      if (viewport.width >= 900 && i >= n - 6) {
        const side = i % 2 ? 1 : -1;
        return { ...b, tumbleRate: 0, x: origin.x + side * viewport.width * (0.27 + rand() * 0.13), y: origin.y + 170 + rand() * 300, vx: 0, vy: 0, delay: 0, life: Infinity, age: 0.2 };
      }
      return { ...b, tumbleRate: 0, x: origin.x + Math.cos(arc) * reach * wide, y: origin.y + Math.sin(arc) * reach * 0.8, vx: 0, vy: 0, delay: 0, life: Infinity, age: 0.2 };
    }
    const theta = i * GOLDEN_ANGLE - Math.PI / 2;
    const rad = inner + ((i * GOLDEN) % 1) * (outer - inner);
    return { ...b, tumbleRate: 0, x: origin.x + Math.cos(theta) * rad * 1.5, y: origin.y + Math.sin(theta) * rad * 0.62, vx: 0, vy: 0, delay: 0, life: Infinity, age: BLOOM_S };
  });
}

export function variantFrom(search: string): ConfettiVariant {
  const v = new URLSearchParams(search).get("confetti");
  return v === "drift" || v === "corners" || v === "off" ? v : "release";
}

export function styleFrom(search: string, fallback: ConfettiStyle = "indigo"): ConfettiStyle {
  const v = new URLSearchParams(search).get("celebrate");
  return v === "foil" || v === "paper" || v === "garden" || v === "indigo" ? v : fallback;
}

export function burstFrom(search: string): boolean {
  return new URLSearchParams(search).get("burst") !== "off";
}
