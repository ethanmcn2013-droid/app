"use client";

/**
 * Draws the confetti model on one 2D canvas. One frame loop, no layout reads
 * inside it, device pixel ratio capped at 2, and the canvas leaves the page
 * as soon as the last piece has gone. It takes no pointer events and is
 * hidden from screen readers. `?slow=N` slows it with the moment clock.
 */

import { landAll, look, quietAlpha, spawn, step, stillScatter, type ConfettiKind, type Origin, type Piece, type Quiet } from "./confetti-model";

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

function slowFactor() {
  const n = parseFloat(new URLSearchParams(window.location.search).get("slow") ?? "");
  return Number.isFinite(n) && n > 0.1 ? n : 1;
}

function draw(ctx: CanvasRenderingContext2D, pieces: Piece[], palette: string[], quiet: readonly Quiet[]) {
  for (const p of pieces) {
    const { alpha: a, scale, flat } = look(p);
    const alpha = quiet.length ? a * quietAlpha(p.x, p.y, quiet) : a;
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    const r = p.r * scale;
    if (p.shape === "dot") {
      ctx.fillStyle = palette[p.tone];
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = palette[p.tone];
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
}): ConfettiHandle {
  if (typeof window === "undefined") return NOOP;
  const layer = opts.layer ?? document.body;
  const fixed = layer === document.body;
  const { canvas, ctx, w, h } = makeCanvas(layer, fixed);
  if (!ctx) { canvas.remove(); return NOOP; }
  const palette = confettiPalette(layer);
  const viewport = { width: w, height: h };
  const quiet: Quiet[] = (opts.quiet ?? []).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ left: r.left - 8, top: r.top - 6, right: r.right + 8, bottom: r.bottom + 6 }));

  if (opts.still) {
    const pieces = stillScatter(opts.origin ?? { x: w / 2, y: h / 2 }, viewport);
    draw(ctx, pieces, palette, quiet);
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: "both" });
    canvas.dataset.confettiStill = "";
    return { land() {}, stop: () => canvas.remove(), done: Promise.resolve() };
  }

  const pieces = spawn(opts.kind, { origin: opts.origin, viewport, seed: opts.seed });
  const k = slowFactor();
  let raf = 0;
  let last = performance.now();
  let frames = 0;
  let spent = 0;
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
    const t0 = performance.now();
    // Clamp a long frame (a hidden tab, a slow screenshot) so nothing jumps.
    const dt = Math.min(1 / 30, (now - last) / 1000) / k;
    last = now;
    const live = step(pieces, dt);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, pieces, palette, quiet);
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
