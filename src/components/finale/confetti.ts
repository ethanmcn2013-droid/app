"use client";

/**
 * Draws the confetti model on one 2D canvas. One frame loop, no layout reads
 * inside it, device pixel ratio capped at 2, and the canvas leaves the page
 * as soon as the last piece has gone. It takes no pointer events and is
 * hidden from screen readers. `?slow=N` slows it with the moment clock.
 */

import { GLINT_TONE, landAll, look, quietAlpha, spawn, step, stillScatter, styleFrom, type ConfettiKind, type ConfettiStyle, type Origin, type Piece, type Quiet } from "./confetti-model";

export type ConfettiHandle = { land: () => void; stop: () => void; done: Promise<void> };

const NOOP: ConfettiHandle = { land() {}, stop() {}, done: Promise.resolve() };

type Rgb = [number, number, number];

function rgbOf(cssColour: string, host: Element): Rgb {
  const probe = document.createElement("span");
  probe.style.color = cssColour;
  probe.style.display = "none";
  host.appendChild(probe);
  const m = getComputedStyle(probe).color.match(/[\d.]+/g);
  probe.remove();
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : [79, 70, 229];
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as Rgb;
const css = (c: Rgb) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

/** The palette from the theme tokens, so light and dark both hold: indigo, lifted indigo, ink, deep indigo. */
export function confettiPalette(host: Element): string[] {
  const accent = rgbOf("var(--v3-accent, #4f46e5)", host);
  const canvas = rgbOf("var(--v3-canvas, #ffffff)", host);
  const ink = rgbOf("var(--v3-text, #141414)", host);
  return [css(accent), css(mix(accent, canvas, 0.45)), css(ink), css(mix(accent, ink, 0.35))];
}

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const lightStep = (k: number) => k;
/** Paper backs, confetti only (not tokens): champagne gold, dusty rose, eucalyptus. */
const PAPER_BACKS_LIGHT = ["#cba55c", "#d17a90", "#4f9a90"];
const PAPER_BACKS_DARK = ["#d9b56a", "#dc8fa0", "#74b3a3"];

/** Everything draw() needs for a look: flat tones, the glint, and paper's shaded fronts and backs. */
export type Paint = { dark: boolean; accent: Rgb; paper: Rgb[]; tones: string[]; glintTone: number; glint: string; markDot: string; fronts: string[][]; backs: string[][] };

export function confettiPaint(host: Element, style: ConfettiStyle): Paint {
  const accent = rgbOf("var(--v3-accent, #4f46e5)", host);
  const canvas = rgbOf("var(--v3-canvas, #ffffff)", host);
  const ink = rgbOf("var(--v3-text, #141414)", host);
  const dark = canvas[0] * 0.299 + canvas[1] * 0.587 + canvas[2] * 0.114 < 110;
  const lifted = mix(accent, canvas, 0.45);
  const none: Paint = { dark, accent, paper: [], tones: confettiPalette(host), glintTone: -1, glint: "", markDot: css(accent), fronts: [], backs: [] };
  if (style === "foil") {
    const gold = hex(dark ? "#e8b64c" : "#c98a1e");
    return { ...none, tones: [css(accent), css(gold), css(lifted), css(ink)], glintTone: GLINT_TONE.foil, glint: dark ? "#f6d58a" : "#e9b955", markDot: css(gold) };
  }
  if (style === "garden") {
    const set = dark ? ["#f2a1b2", "#e3c68c", "#a6c79c", "#c4bdfb"] : ["#d9768a", "#b08a4a", "#6f9468", "#9d8ff0"];
    return { ...none, tones: [css(accent), ...set], glintTone: GLINT_TONE.garden, glint: dark ? "#f6ead0" : "#e6cf9e" };
  }
  if (style === "paper") {
    // Paper catching light, in nine steps: tipped away it falls into its own
    // shadow (the hue kept, never greyed), tipped to the light it takes a sheen.
    const shade = (col: Rgb) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(lightStep).map((k) => {
      if (k < 0) return css(mix(col, col.map((ch) => Math.round(ch * 0.5)) as Rgb, (-k / 4) * (dark ? 0.22 : 0.38)));
      return css(mix(col, [255, 255, 255], (k / 4) * (dark ? 0.32 : 0.24)));
    });
    // In dark the lifted front goes toward white, never toward the canvas, so it stays clean.
    const lift = mix(accent, [255, 255, 255], dark ? 0.3 : 0.1);
    const indigoBack = mix(accent, [255, 255, 255], dark ? 0.35 : 0.12);
    const backCols = [...(dark ? PAPER_BACKS_DARK : PAPER_BACKS_LIGHT).map(hex), indigoBack];
    // paper holds the six card colours for the sprites: two fronts, then the four backs.
    return { ...none, paper: [accent, lift, ...backCols], fronts: [accent, lift].map(shade), backs: backCols.map(shade) };
  }
  return none;
}

function colourOf(p: Piece, paint: Paint, flat: number, front: boolean, edge: number, lit: number): string {
  if (p.flip) {
    // Card, not a flat outline: it moves through the steps while it rocks near face-on too.
    const s = 4 + Math.round(Math.max(-1, Math.min(1, lit * (1 - 0.55 * edge) * 1.5)) * 4);
    return front ? paint.fronts[p.tone][s] : paint.backs[p.back][s];
  }
  if (p.tone === paint.glintTone && p.shape === "ring" && flat < 0.35) return paint.glint;
  return paint.tones[p.tone];
}

/**
 * Paper is drawn from small pre-rendered sprites, so each piece can be real
 * card: a face that takes light across it, a rim that shows its thickness, and
 * a soft shadow on the page. Far and near pieces are a touch out of focus.
 */
const S = 20;
const PAD = 8;
const SPRITE_SCALE = 3;
const BOX = (S + PAD) * 2;
/** The punched hole is small, so the face of the card carries the piece. */
const HOLE = 0.23;

/** A darker tone of the same hue, never greyer: gold stays gold and rose stays rose in shade. */
function deepen(col: Rgb, by: number): Rgb {
  const [r, g, b] = col.map((ch) => ch / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return col.map((ch) => Math.round(ch * (1 - by))) as Rgb;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l2 = Math.max(0, l - by);
  const s2 = s;
  const ch = (1 - Math.abs(2 * l2 - 1)) * s2;
  const x = ch * (1 - Math.abs((h % 2) - 1));
  const base = l2 - ch / 2;
  const [r2, g2, b2] = h < 1 ? [ch, x, 0] : h < 2 ? [x, ch, 0] : h < 3 ? [0, ch, x] : h < 4 ? [0, x, ch] : h < 5 ? [x, 0, ch] : [ch, 0, x];
  return [r2, g2, b2].map((v) => Math.round((v + base) * 255)) as Rgb;
}
const sprites = new Map<string, HTMLCanvasElement>();

function annulus(ctx: CanvasRenderingContext2D, ring: boolean) {
  ctx.beginPath();
  ctx.arc(0, 0, S, 0, Math.PI * 2);
  if (ring) ctx.arc(0, 0, S * HOLE, 0, Math.PI * 2, true);
}

function sprite(key: string, paintIt: (ctx: CanvasRenderingContext2D) => void, blur = 0): HTMLCanvasElement {
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = BOX * SPRITE_SCALE;
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, (BOX / 2) * SPRITE_SCALE, (BOX / 2) * SPRITE_SCALE);
  if (blur) ctx.filter = `blur(${blur * SPRITE_SCALE}px)`;
  paintIt(ctx);
  sprites.set(key, cv);
  return cv;
}

/** light runs 0 (tipped into its own shadow) to 4 (tipped to the light); soft is the focus blur in sprite px. */
function cardSprite(col: Rgb, ring: boolean, light: number, soft: number, dark: boolean): HTMLCanvasElement {
  return sprite(`c${col.join(".")}|${ring}|${light}|${soft}|${dark}`, (ctx) => {
    const deep = deepen(col, 0.2);
    const face = light < 4 ? mix(col, deep, ((4 - light) / 4) * (dark ? 0.5 : 0.55)) : mix(col, [255, 255, 255], ((light - 4) / 4) * (dark ? 0.26 : 0.16));
    // Light falls from the top left across the face.
    const g = ctx.createLinearGradient(-S * 0.7, -S * 0.7, S * 0.7, S * 0.7);
    // Flat stock: the face is all but one colour, and its tilt sets how bright it is.
    g.addColorStop(0, css(mix(face, [255, 255, 255], 0.05)));
    g.addColorStop(0.5, css(face));
    g.addColorStop(1, css(mix(face, deep, 0.1)));
    ctx.fillStyle = g;
    annulus(ctx, ring);
    ctx.fill();
    // The rim: lit along the top, shaded along the bottom, so the card has a thickness.
    // A hairline on the cut edge: lit toward the light, shaded away from it. Flat card, not a tube.
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(255,255,255,${dark ? 0.34 : 0.24})`;
    ctx.beginPath(); ctx.arc(0, 0, S - 0.5, Math.PI * 1.02, Math.PI * 1.72); ctx.stroke();
    ctx.strokeStyle = `rgba(${deep.join(",")},0.32)`;
    ctx.beginPath(); ctx.arc(0, 0, S - 0.5, Math.PI * 0.05, Math.PI * 0.72); ctx.stroke();
  }, soft);
}

/** A band of light across the face, shown for the instant a piece tips to the light. */
function sheenSprite(ring: boolean): HTMLCanvasElement {
  return sprite(`g${ring}`, (ctx) => {
    annulus(ctx, ring);
    ctx.clip();
    const g = ctx.createLinearGradient(-S, -S * 0.6, S, S * 0.6);
    g.addColorStop(0.34, "rgba(255,255,255,0)");
    g.addColorStop(0.45, "rgba(255,255,255,0.95)");
    g.addColorStop(0.53, "rgba(255,255,255,0.8)");
    g.addColorStop(0.64, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-S, -S, S * 2, S * 2);
  });
}

function shadowSprite(ring: boolean, soft: number): HTMLCanvasElement {
  return sprite(`s${ring}|${soft}`, (ctx) => { ctx.fillStyle = "#000"; annulus(ctx, ring); ctx.fill(); }, soft);
}

function stamp(ctx: CanvasRenderingContext2D, base: DOMMatrix, img: HTMLCanvasElement, x: number, y: number, r: number, flat: number, angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const sy = r / S;
  const sx = sy * flat;
  ctx.setTransform(base.a * cos * sx, base.d * sin * sx, -base.a * sin * sy, base.d * cos * sy, base.a * x + base.e, base.d * y + base.f);
  ctx.drawImage(img, -BOX / 2, -BOX / 2, BOX, BOX);
}

/** Paper pieces: every shadow first, so no shadow lands on a piece, then the cards far to near. */
function drawPaper(ctx: CanvasRenderingContext2D, pieces: Piece[], paint: Paint, alphaOf: (p: Piece, a: number) => number) {
  const base = ctx.getTransform();
  const looks = pieces.map((p) => (p.flip ? look(p) : null));
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const l = looks[i];
    if (!l || !Number.isFinite(p.x + p.y)) continue;
    const alpha = alphaOf(p, l.alpha);
    if (!(alpha > 0.02)) continue;
    // Height off the page: far pieces sit close to it, near ones float well above.
    // It is high while it is thrown and settles close to the page as it falls: the shadow tightens with it.
    const h = (p.z < 0 ? 0.4 : p.z > 0 ? 2 : 0.8) * (0.7 + 0.9 * Math.exp(-p.age * 0.7));
    // A piece going quiet behind words takes its shadow with it first.
    ctx.globalAlpha = alpha * alpha * (paint.dark ? 0.5 : 0.12) * (p.z < 0 ? 0.6 : 1);
    stamp(ctx, base, shadowSprite(p.shape === "ring", p.z > 0 ? 3.2 : h > 1 ? 2 : 1.2), p.x + 1.4 * h, p.y + 1.2 + 2.6 * h, p.r * l.scale, l.flat, p.angle);
  }
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const l = looks[i];
    if (!l || !Number.isFinite(p.x + p.y)) continue;
    const alpha = alphaOf(p, l.alpha);
    if (!(alpha > 0.01)) continue;
    const col = paint.paper[l.front ? p.tone : 2 + p.back];
    const tip = Math.max(-1, Math.min(1, l.lit * (1 - 0.5 * l.edge) * 1.5));
    const light = 4 + Math.round(tip * 4);
    const soft = p.z > 0 ? 3 : p.z < 0 ? 0.7 : 0;
    const ring = p.shape === "ring";
    const r = p.r * l.scale;
    ctx.globalAlpha = alpha;
    // The edge of the card shows as it tips: a darker copy a hair behind.
    if (l.flat < 0.45 && l.flat > 0.16 && p.z <= 0) {
      const off = 0.6 * (1 - l.flat) * (l.lit >= 0 ? 1 : -1);
      stamp(ctx, base, cardSprite(col, ring, 0, soft, paint.dark), p.x + Math.cos(p.angle) * off, p.y + Math.sin(p.angle) * off, r, l.flat, p.angle);
    }
    stamp(ctx, base, cardSprite(col, ring, light, soft, paint.dark), p.x, p.y, r, l.flat, p.angle);
    // The glint: for the moment it tips to the light, a band of it crosses the face.
    const glint = (tip - 0.55) / 0.45;
    if (glint > 0 && p.z === 0) {
      ctx.globalAlpha = alpha * glint * (paint.dark ? 0.4 : 0.3);
      stamp(ctx, base, sheenSprite(ring), p.x, p.y, r, l.flat, p.angle);
    }
  }
  ctx.setTransform(base);
  ctx.globalAlpha = 1;
}

/** The signal: three thin rings leave the mark as it lets go, and the paper rides them out. */
function drawSignal(ctx: CanvasRenderingContext2D, origin: Origin, t: number, accent: Rgb, reach: number) {
  const rings = [{ at: 0, to: 520 }, { at: 0.16, to: 360 }];
  for (const ring of rings) {
    const x = (t - ring.at) / 0.85;
    if (x <= 0 || x >= 1) continue;
    const out = 1 - Math.pow(1 - x, 3);
    ctx.globalAlpha = 0.34 * Math.pow(1 - x, 1.8);
    ctx.strokeStyle = css(accent);
    ctx.lineWidth = 2 - 1.3 * x;
    ctx.beginPath();
    // It never reaches the top of the screen, so it reads as a pulse from the mark and not a target.
    ctx.arc(origin.x, origin.y, 42 + out * Math.min(ring.to * reach, Math.max(60, origin.y * 0.8 - 42) * (ring.to / 520)), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function slowFactor() {
  const n = parseFloat(new URLSearchParams(window.location.search).get("slow") ?? "");
  return Number.isFinite(n) && n > 0.1 ? n : 1;
}

/** `words` is how far the words have come in (0 to 1): pieces only ghost behind words that are there to read. */
function draw(ctx: CanvasRenderingContext2D, pieces: Piece[], paint: Paint, quiet: readonly Quiet[], always: readonly Quiet[] = [], words = 1, narrow = false) {
  if (paint.paper.length) {
    drawPaper(ctx, pieces, paint, (p, a) => {
      // Behind the words a piece is simply gone: it leaves cleanly near the edge of the text, with no haze.
      const q = quiet.length && words > 0 ? quietAlpha(p.x, p.y, quiet, narrow ? 18 : 30, 0) : 1;
      // Card is never see-through: it is there or it is not, with only a few pixels between.
      const clear = q <= 0.6 ? 0 : Math.pow((q - 0.6) / 0.4, 1.5);
      let alpha = a * (1 - words * (1 - clear));
      if (always.length) alpha *= quietAlpha(p.x, p.y, always, 12, 0);
      return alpha;
    });
    return;
  }
  for (const p of pieces) {
    const { alpha: a, scale, flat, front, edge, lit } = look(p);
    // Behind words a piece all but goes, so it never leaves a muddy tint; nothing sits on the mark.
    let alpha = quiet.length && words > 0 ? a * (1 - words * (1 - quietAlpha(p.x, p.y, quiet, narrow ? 14 : 28, p.flip ? (paint.dark ? 0 : 0.06) : 0.14))) : a;
    if (always.length) alpha *= quietAlpha(p.x, p.y, always, 12, 0);
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    const r = p.r * scale;
    const colour = colourOf(p, paint, flat, front, edge, lit);
    if (p.shape === "dot") {
      ctx.fillStyle = colour;
      ctx.beginPath();
      if (p.flip) ctx.ellipse(p.x, p.y, Math.max(0.5, r * flat), r, p.angle, 0, Math.PI * 2);
      else ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "mark") {
      // The whole mark, small: the ring with its dot.
      ctx.strokeStyle = colour;
      ctx.lineWidth = p.stroke * scale;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = paint.markDot;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = colour;
      ctx.lineWidth = p.stroke * scale;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(0.5, r * flat), r, p.angle, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function makeCanvas(layer: HTMLElement, fixed: boolean) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.confetti = "";
  Object.assign(canvas.style, {
    position: fixed ? "fixed" : "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: fixed ? "70" : "auto",
  } satisfies Partial<CSSStyleDeclaration>);
  layer.appendChild(canvas);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx, w, h };
}

/**
 * Play one throw. `layer` is where the canvas goes: the finale passes its own
 * stage (between the veil and the record); the board passes document.body.
 */
export function playConfetti(opts: {
  kind: ConfettiKind;
  origin?: Origin;
  layer?: HTMLElement;
  seed?: number;
  /** Reduced motion: draw the still composition and do not animate. */
  still?: boolean;
  /** Elements whose words the confetti passes behind, measured once at the start. */
  quiet?: Element[];
  /** The mark: on screen from the first frame, so pieces ghost behind it from the first frame. */
  mark?: Element | null;
}): ConfettiHandle {
  if (typeof window === "undefined") return NOOP;
  const layer = opts.layer ?? document.body;
  const fixed = layer === document.body;
  const { canvas, ctx, w, h } = makeCanvas(layer, fixed);
  if (!ctx) { canvas.remove(); return NOOP; }
  // The finale is two-sided paper; the small burst on a last task stays indigo.
  const style = styleFrom(window.location.search, opts.kind === "release" ? "paper" : "indigo");
  const palette = confettiPaint(layer, style);
  canvas.dataset.confettiStyle = style;
  const viewport = { width: w, height: h };
  const quiet: Quiet[] = (opts.quiet ?? []).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ left: r.left - 8, top: r.top - 6, right: r.right + 8, bottom: r.bottom + 6 }));
  // On a phone the lines of text sit close, so the whole column is one clear panel and the paper frames it.
  if (w < 600 && quiet.length > 1 && style === "paper") {
    const u = quiet.reduce((a, r) => ({ left: Math.min(a.left, r.left), top: Math.min(a.top, r.top), right: Math.max(a.right, r.right), bottom: Math.max(a.bottom, r.bottom) }));
    quiet.splice(0, quiet.length, { left: u.left - 12, top: u.top - 14, right: u.right + 12, bottom: u.bottom + 14 });
  }

  const always: Quiet[] = opts.mark ? [opts.mark.getBoundingClientRect()].filter((r) => r.width > 0).map((r) => ({ left: r.left + 6, top: r.top + 6, right: r.right - 6, bottom: r.bottom - 6 })) : [];

  if (opts.still) {
    const pieces = stillScatter(opts.origin ?? { x: w / 2, y: h / 2 }, viewport, 18, 11, style);
    draw(ctx, pieces, palette, quiet, always, 1, w < 600);
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: "both" });
    canvas.dataset.confettiStill = "";
    return { land() {}, stop: () => canvas.remove(), done: Promise.resolve() };
  }

  const pieces = spawn(opts.kind, { origin: opts.origin, viewport, seed: opts.seed, style });
  const k = slowFactor();
  let raf = 0;
  let last = performance.now();
  let frames = 0;
  let spent = 0;
  let elapsed = 0;
  const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => { finish = resolve; });
  canvas.dataset.confettiPieces = String(pieces.length);

  const stop = () => {
    cancelAnimationFrame(raf);
    // Kept after the canvas goes, so a capture can read the frame cost.
    if (frames) document.documentElement.dataset.confettiMs = (spent / frames).toFixed(2);
    canvas.remove();
    finish();
  };
  const tick = (now: number) => {
    // If a frame ever fails, the canvas goes: it never stays frozen over the page.
    try { frame(now); } catch { stop(); }
  };
  const frame = (now: number) => {
    const t0 = performance.now();
    // Clamp a long frame (a hidden tab, a slow screenshot) so nothing jumps.
    const dt = Math.min(1 / 30, (now - last) / 1000) / k;
    last = now;
    const live = step(pieces, dt);
    elapsed += dt;
    ctx.clearRect(0, 0, w, h);
    if (opts.kind === "release" && palette.paper.length && opts.origin) drawSignal(ctx, opts.origin, elapsed, palette.accent, Math.min(1, w / 1100));
    // The headline comes in about a quarter second after the release; the ghosting comes in with it.
    draw(ctx, pieces, palette, quiet, always, ease(palette.paper.length ? 0.8 : 0.25, palette.paper.length ? 0.94 : 0.6, elapsed), w < 600);
    frames++;
    spent += performance.now() - t0;
    canvas.dataset.confettiMs = (spent / frames).toFixed(2);
    canvas.dataset.confettiLive = String(live);
    if (live === 0) { stop(); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { land: () => landAll(pieces), stop, done };
}
