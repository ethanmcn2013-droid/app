import type { SealLayer } from "@/lib/venue-console/types";

/**
 * Engraver's tools. Everything here returns plain SVG path data for filled
 * shapes on a 100 by 100 grid, so one drawing can be pressed into wax or
 * printed flat. Lines swell in the middle and taper to a point, as a cut line
 * does; nothing has the even thickness of an icon.
 */
export type Pt = [number, number];
/** Filled shapes, painted in order. `clear` cuts back to the ground; `twin` is drawn again in the mirror. */
export type Layer = SealLayer;
const f = (n: number) => n.toFixed(2);
const poly = (p: Pt[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;

/** Points along any path. Needs a document, as the browser does the measuring. */
export function along(d: string, step = 0.6): Pt[][] {
  const NS = "http://www.w3.org/2000/svg";
  const out: Pt[][] = [];
  for (const part of d.match(/[Mm][^Mm]*/g) ?? []) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", part);
    const len = p.getTotalLength();
    if (!len) continue;
    const n = Math.max(2, Math.ceil(len / step));
    out.push(
      Array.from({ length: n + 1 }, (_, i) => {
        const q = p.getPointAtLength((len * i) / n);
        return [q.x, q.y] as Pt;
      }),
    );
  }
  return out;
}
/** One cut line. `w` is its fullest width, `ends` how much of that is left at each end. */
export function cut(pts: Pt[], w: number, ends: [number, number] = [0.12, 0.12], full = 0.5): string {
  const L: Pt[] = [],
    R: Pt[] = [],
    n = pts.length - 1;
  pts.forEach(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)]!,
      b = pts[Math.min(n, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = i / n;
    const k =
      t < full
        ? ends[0] + (1 - ends[0]) * Math.sin(((t / full) * Math.PI) / 2)
        : ends[1] + (1 - ends[1]) * Math.sin((((1 - t) / (1 - full)) * Math.PI) / 2);
    const h = (w * k) / 2,
      nx = (-(b[1] - a[1]) / l) * h,
      ny = ((b[0] - a[0]) / l) * h;
    L.push([x + nx, y + ny]);
    R.push([x - nx, y - ny]);
  });
  return poly([...L, ...R.reverse()]);
}
export const line = (d: string, w: number, ends?: [number, number], full?: number) =>
  along(d)
    .map((p) => cut(p, w, ends, full))
    .join("");

const turn = (p: Pt[], x: number, y: number, a: number): Pt[] =>
  p.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
/** A leaf in two halves with the rib left clear between them. Points along +x from its stalk. */
export function leaf(x: number, y: number, a: number, len: number, wide: number, rib = 0.34): string {
  const half = (s: number): Pt[] => {
    const top: Pt[] = [],
      back: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const e = (Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.9) * wide) / 2;
      top.push([t * len, s * Math.max(e, rib / 2)]);
      back.push([t * len, s * (rib / 2) * (1 - t * 0.7)]);
    }
    return [...top, ...back.reverse()];
  };
  return poly(turn(half(1), x, y, a)) + poly(turn(half(-1), x, y, a));
}
/** An oak leaf: round lobes, deep bays, widest past the middle. */
export function oak(x: number, y: number, a: number, len: number, wide: number, rib = 0.55, bend = 0): string {
  const bays: [number, number][] = [
    [0, 0.03],
    [0.1, 0.1],
    [0.2, 0.42],
    [0.29, 0.2],
    [0.4, 0.74],
    [0.5, 0.36],
    [0.62, 1],
    [0.73, 0.46],
    [0.83, 0.72],
    [0.91, 0.4],
    [1, 0],
  ];
  const half = (s: number): Pt[] => {
    const top: Pt[] = [],
      back: Pt[] = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      let j = 0;
      while (j < bays.length - 2 && t > bays[j + 1]![0]) j++;
      const [t0, w0] = bays[j]!,
        [t1, w1] = bays[j + 1]!;
      const u = (t - t0) / (t1 - t0);
      const e =
        ((w0 +
          (w1 - w0) * (w1 > w0 ? Math.sin((u * Math.PI) / 2) ** 0.8 : 1 - Math.sin(((1 - u) * Math.PI) / 2) ** 0.8)) *
          wide) /
        2;
      const v = bend * len * t * t;
      top.push([t * len + e * 0.22, v + s * Math.max(e, rib / 2)]);
      back.push([t * len, v + s * (rib / 2) * (1 - t * 0.8)]);
    }
    return [...top, ...back.reverse()];
  };
  return poly(turn(half(1), x, y, a)) + poly(turn(half(-1), x, y, a));
}
export const dot = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;

/** Two sprigs that rise from the foot and leave the top open. */
export function laurel(r = 41, from = 97, to = 214, pairs = 11): Layer {
  const R = Math.PI / 180;
  const stem: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const a = (from + ((to - from) * i) / 60) * R;
    stem.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  const one = [cut(stem, 0.75, [0.7, 0.1], 0.2)];
  for (let i = 0; i < pairs; i++) {
    const t = 0.05 + (i / pairs) * 0.95,
      a = (from + (to - from) * t) * R,
      x = 50 + Math.cos(a) * r,
      y = 50 + Math.sin(a) * r,
      dir = a + Math.PI / 2,
      k = 1 - t * 0.34;
    one.push(leaf(x, y, dir - 0.52, 8.4 * k, 3.1 * k), leaf(x, y, dir + 0.52, 7.6 * k, 2.9 * k));
  }
  one.push(leaf(stem.at(-1)![0], stem.at(-1)![1], to * R + Math.PI / 2, 5, 2));
  return { d: one.join(""), twin: true };
}
export const pearls = (r: number, n: number, s: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return dot(50 + Math.cos(a) * r, 50 + Math.sin(a) * r, s);
  }).join("");
