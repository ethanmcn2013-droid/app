import { type Layer } from "./engrave";
/**
 * The press. Artwork is turned into a surface and lit by one soft light from
 * the upper left, so depth comes from light and never from a second colour.
 * One wax, one indigo, for every venue.
 */
export type Art = {
  layers: Layer[];
  frame?: Layer[];
  ring?: number;
  ringWidth?: number;
  text?: { s: string; size: number; dy?: number };
  words?: { top: string; foot?: string };
  scale?: number;
  hand?: number;
  centre?: [number, number];
};
export const FACE = '"venue-seal", Georgia, serif';
const flip = () => new DOMMatrix([-1, 0, 0, 1, 100, 0]);

export function paint(x: CanvasRenderingContext2D, art: Art, n: number, fill = "#fff") {
  const put = (ls: Layer[]) => {
    for (const l of ls) {
      x.globalCompositeOperation = l.clear ? "destination-out" : "source-over";
      for (const part of l.d.split(/(?<=Z)/)) {
        const p = new Path2D(part);
        x.fill(p);
        if (l.twin) {
          const q = new Path2D();
          q.addPath(p, flip());
          x.fill(q);
        }
      }
    }
    x.globalCompositeOperation = "source-over";
  };
  x.save();
  x.scale(n / 100, n / 100);
  x.fillStyle = fill;
  x.strokeStyle = fill;
  if (art.frame) put(art.frame);
  if (art.ring) {
    x.lineWidth = art.ringWidth ?? 0.55;
    x.beginPath();
    x.arc(50, 50, art.ring, 0, 7);
    x.stroke();
  }
  const k = art.scale ?? 1;
  x.translate(50, 50);
  x.scale(k, k);
  const [cx, cy] = art.centre ?? [50, 50];
  x.translate(-cx, -cy);
  put(art.layers);
  x.restore();
  x.save();
  x.scale(n / 100, n / 100);
  x.fillStyle = fill;
  if (art.text) {
    x.font = `500 ${art.text.size}px ${FACE}`;
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    const m = x.measureText(art.text.s);
    x.fillText(
      art.text.s,
      50 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      50 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 + (art.text.dy ?? 0),
    );
  }
  x.restore();
  if (art.words) {
    x.save();
    x.scale(n / 100, n / 100);
    x.fillStyle = x.strokeStyle = fill;
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    arc(x, art.words.top, 41.2, true);
    if (art.words.foot) arc(x, art.words.foot, 41.2, false);
    x.restore();
  }
}
/** Letters set round the edge one at a time, spaced by their own widths. */
function arc(x: CanvasRenderingContext2D, words: string, r: number, over: boolean) {
  const s = words.toLocaleUpperCase("en");
  const most = over ? 3.5 : 2.1;
  let size = over ? 8 : 6.7,
    gap = size * 0.2;
  const wide = () => {
    x.font = `600 ${size}px ${FACE}`;
    return [...s].reduce((w, c) => w + x.measureText(c).width + gap, -gap);
  };
  while (wide() / r > most && size > 3) {
    size *= 0.95;
    gap = size * 0.2;
  }
  const base = over ? r - size * 0.32 : r + size * 0.32;
  let a = -wide() / 2 / r;
  for (const c of s) {
    const w = x.measureText(c).width;
    a += w / 2 / r;
    x.save();
    x.translate(50, 50);
    x.rotate(over ? a : -a);
    x.lineJoin = "round";
    x.lineWidth = size * 0.05;
    x.strokeText(c, 0, over ? -base : base);
    x.fillText(c, 0, over ? -base : base);
    x.restore();
    a += (w / 2 + gap) / r;
  }
}
/** Box passes along and down: near enough a Gaussian, and the same in every browser. */
function soften(a: Float32Array, n: number, r: number): Float32Array {
  const R = Math.max(1, Math.round(r)),
    k = 1 / (R * 2 + 1);
  let s = a;
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      const row = j * n;
      let sum = s[row]! * (R + 1);
      for (let i = 1; i <= R; i++) sum += s[row + i]!;
      for (let i = 0; i < n; i++) {
        o[row + i] = sum * k;
        sum += s[row + (i + R + 1 < n ? i + R + 1 : n - 1)]! - s[row + (i - R > 0 ? i - R : 0)]!;
      }
    }
    const v = new Float32Array(n * n),
      sum = new Float32Array(n);
    for (let i = 0; i < n; i++) sum[i] = o[i]! * (R + 1);
    for (let j = 1; j <= R; j++) for (let i = 0; i < n; i++) sum[i]! += o[j * n + i]!;
    for (let j = 0; j < n; j++) {
      const add = (j + R + 1 < n ? j + R + 1 : n - 1) * n,
        off = (j - R > 0 ? j - R : 0) * n;
      for (let i = 0; i < n; i++) {
        v[j * n + i] = sum[i]! * k;
        sum[i]! += o[add + i]! - o[off + i]!;
      }
    }
    s = v;
  }
  return s;
}
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export type Pressed = {
  n: number;
  nx: Float32Array;
  ny: Float32Array;
  shade: Float32Array;
  art: Float32Array;
  alpha: Float32Array;
  ink?: number;
};
/** The slow half, once per drawing. */
export function press(art: Art, n: number, ink = 0): Pressed {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  const inner = 0.8;
  x.translate((n * (1 - inner)) / 2, (n * (1 - inner)) / 2);
  paint(x, art, n * inner);
  const px = x.getImageData(0, 0, n, n).data;
  const mask = new Float32Array(n * n);
  for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3]! / 255;
  const u = n / 440;
  const b1 = soften(mask, n, 0.9 * u),
    b2 = soften(mask, n, 2.6 * u);
  const H = art.hand ?? 0;
  const h = new Float32Array(n * n),
    alpha = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = (i + 0.5) / n - 0.5,
        dy = (j + 0.5) / n - 0.5,
        r = Math.hypot(dx, dy) * 2,
        a = Math.atan2(dy, dx);
      // The wax is poured by hand: its edge wanders, one side pools a little further, and no two pours are the same.
      const pool = Math.max(0, Math.cos(a - 0.9 - H * 1.7)) ** 4;
      const edge =
        0.94 +
        0.01 * Math.sin(a * 2 + 0.7 + H) +
        0.007 * Math.sin(a * 3 + 2.1 + H * 2.3) +
        0.004 * Math.sin(a * 5 + 4.2 + H * 1.3) +
        0.022 * pool;
      const inn = 0.79 + 0.007 * Math.sin(a * 2 + 1.9 + H * 1.1) + 0.004 * Math.sin(a * 3 + H),
        crest = (inn + edge) / 2 + 0.008 - 0.012 * pool;
      const q = j * n + i;
      alpha[q] = clamp((edge - r) * n * 0.5 + 0.5);
      const lip =
        smooth(inn, crest, r) * Math.sqrt(clamp(1 - Math.pow(clamp((r - crest) / (edge - crest + 0.004)), 2.2)));
      const flat = Math.min(r, inn);
      h[q] =
        lip * (11.6 + 1.4 * Math.sin(a + H * 2.1) + 1.6 * pool) +
        (b1[q]! * 0.55 + b2[q]! * 0.45) * 7.6 +
        flat * flat * 4.2 +
        (r < 0.8 ? 1.9 * Math.sin(dx * 7.5 + 1.1 + H) * Math.cos(dy * 6.4 - 0.6 + H * 1.6) * (1 - r / 0.8) : 0);
    }
  const nx = new Float32Array(n * n),
    ny = new Float32Array(n * n),
    shade = new Float32Array(n * n);
  const lo = soften(h, n, 7 * u);
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const q = j * n + i;
      const gx = ((h[q + 1]! - h[q - 1]!) / 2) * u,
        gy = ((h[q + n]! - h[q - n]!) / 2) * u;
      const l = Math.hypot(gx, gy, 1);
      nx[q] = -gx / l;
      ny[q] = -gy / l;
      shade[q] = clamp(1 - (lo[q]! - h[q]!) * 0.055, 0.6, 1.06);
    }
  return { n, nx, ny, shade, art: ink ? mask : b1, alpha, ink };
}
const SOFT = Float32Array.from({ length: 1025 }, (_, i) => Math.pow(i / 1024, 14) * 0.17),
  SHARP = Float32Array.from({ length: 1025 }, (_, i) => Math.pow(i / 1024, 90) * 0.38),
  BLUE = Float32Array.from({ length: 1025 }, (_, i) => Math.pow(i / 1024, 0.9));
/** The quick half: light the pressed surface. `light` is where the lamp sits, -1 to 1 each way. */
export function light(p: Pressed, at: [number, number] = [-0.5, -0.62]): ImageData {
  const { n } = p,
    out = new ImageData(n, n),
    d = out.data;
  const z = 0.9,
    l = Math.hypot(at[0], at[1], z),
    lx = at[0] / l,
    ly = at[1] / l,
    lz = z / l;
  let hx = lx,
    hy = ly,
    hz = lz + 1;
  const hl = Math.hypot(hx, hy, hz);
  hx /= hl;
  hy /= hl;
  hz /= hl;
  const flat = SOFT[Math.round(hz * 1024)]! + SHARP[Math.round(hz * 1024)]!;
  for (let q = 0; q < n * n; q++) {
    const al = p.alpha[q]!;
    if (!al) continue;
    const x = p.nx[q]!,
      y = p.ny[q]!,
      w = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const raised = p.art[q]!;
    const dif = Math.max(0, x * lx + y * ly + w * lz) / lz,
      sp = Math.max(0, x * hx + y * hy + w * hz);
    const at1 = (sp * 1024) | 0,
      shine = SOFT[at1]! + SHARP[at1]! - flat * 0.7;
    // Raised work is polished by the matrix, the ground stays a shade deeper.
    let k = (0.2 + 0.8 * dif) * p.shade[q]! * (0.83 + 0.28 * raised);
    k = k < 0 ? 0 : k;
    const t = k > 1 ? 1 : k,
      over = k > 1 ? (k - 1) * 0.9 : 0;
    const g = Math.max(-0.05, shine) + over * 0.5 + (p.ink ?? 0) * raised;
    const r0 = 18 + (84 - 18) * t,
      g0 = 14 + (74 - 14) * t,
      b0 = 78 + (232 - 78) * BLUE[(t * 1024) | 0]!;
    d[q * 4] = r0 + (232 - r0) * g;
    d[q * 4 + 1] = g0 + (230 - g0) * g;
    d[q * 4 + 2] = b0 + (255 - b0) * g;
    d[q * 4 + 3] = al * 255;
  }
  return out;
}
