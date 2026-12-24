import { cut, dot, leaf, line, oak, type Layer, type Pt } from "./engrave";
/** The house devices. Each is one filled drawing, evenodd, inside a circle of 34 about the middle. */
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const arch = (x: number, y: number, w: number, h: number) => `M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z`;

/** A Georgian front in five bays: solid stone, with its windows left clear. */
export function house(): Layer[] {
  const wall = box(22, 40, 56, 27);
  const holes = [26.4, 35, 60.4, 69].flatMap((x) => [box(x, 44, 4.6, 7.6), box(x, 55.6, 4.6, 8)]).join("") + box(47.7, 44, 4.6, 7.6) + arch(46.4, 55.2, 7.2, 11.8);
  const bars = [26.4, 35, 47.7, 60.4, 69].map((x) => box(x + 2, 44, 0.6, 7.6) + box(x, 47.5, 4.6, 0.6)).join("") + [26.4, 35, 60.4, 69].map((x) => box(x + 2, 55.6, 0.6, 8) + box(x, 59.3, 4.6, 0.6)).join("");
  const door = box(47.4, 60.2, 2.2, 6.8) + box(50.4, 60.2, 2.2, 6.8) + line("M50 59.4V56M50 59.4L47.6 57.4M50 59.4L52.4 57.4", 0.6, [1, 0.6]);
  const roof = "M23.4 36.4L29 30H71L76.6 36.4Z" + box(20.4, 37.4, 59.2, 1.7) + box(29.5, 24.4, 4.4, 6) + box(66.1, 24.4, 4.4, 6) + box(28.8, 23, 5.8, 1.1) + box(65.4, 23, 5.8, 1.1);
  const ped = "M37.6 37.4L50 29.4L62.4 37.4Z";
  const steps = box(42.5, 68, 15, 1.2) + box(40.5, 70, 19, 1.2);
  const tree: string[] = [line("M15.500 67.500V57", 1.1, [1, 0.3], 0.1)]; for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * 0.26; tree.push(leaf(15.500 + Math.cos(a) * 1.2, 59 + Math.sin(a) * 1.4, a, 7.4 - Math.abs(i - 6) * 0.32, 1.7, 0.1)); }
  return [{ d: wall + roof }, { d: "M36.4 38L50 28.6L63.6 38Z", clear: true }, { d: ped }, { d: dot(50, 34.4, 1.3), clear: true }, { d: holes, clear: true }, { d: bars + door + steps }, { d: tree.join("") + line("M10.500 67.700H40", 0.9, [0.1, 0.8], 0.9), twin: true }];
}
/** Three oak leaves and two acorns on one stalk. */
export function oakSprig(): Layer[] {
  const o: string[] = []; const R = Math.PI / 180;
  o.push(oak(50, 57, -90 * R, 34, 17), oak(48.5, 60, -152 * R, 29, 14.5), oak(51.5, 60, -28 * R, 29, 14.5));
  o.push(line("M50 58C50 66 49.500 71 46.500 77", 1.7, [0.5, 0.9], 0.8));
  const acorn = (x: number, y: number, a: number) => { const c = Math.cos(a), s = Math.sin(a), t = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c]; const nut: Pt[] = [], cup: Pt[] = []; for (let i = 0; i <= 20; i++) { const k = (i / 20) * Math.PI; nut.push(t(4.300 + Math.sin(k) * 6.300 * (1 + 0.12 * Math.pow(Math.sin(k), 8)), Math.cos(k) * 2.9)); cup.push(t(3.6 - Math.sin(k) * 3.6, Math.cos(k) * 3.700)); } const p = (q: Pt[]) => `M${q.map((z) => z.map((n) => n.toFixed(2)).join(" ")).join("L")}Z`; return p(nut) + p(cup); };
  o.push(acorn(39.500, 71.500, 118 * R), acorn(60, 71, 62 * R), line("M49.500 64C46 65 42 67 40.500 70.500", 1, [0.7, 0.8]), line("M50 64C54 65 58 67 59.200 70", 1, [0.7, 0.8]));
  return [{ d: o.join("") }];
}
/** Iron gates, closed: every scroll is one cut line. */
export function gates(): Layer[] {
  const half: string[] = [];
  const spiral = (x: number, y: number, r: number, a0: number, turns: number, dir: number, w: number) => { const p: Pt[] = []; for (let i = 0; i <= 50; i++) { const t = i / 50, a = a0 + dir * turns * Math.PI * 2 * t, q = r * (1 - t * 0.86); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return cut(p, w, [0.5, 0.7], 0.4); };
  half.push(box(21, 37, 6, 32), box(20, 35, 8, 1.3), box(20, 69.600, 8, 1.8), dot(24, 31.400, 2.900));
  half.push(line("M29 41C37 40.500 45 36 49.300 29.500", 1.2, [0.9, 0.6]), line("M29 69H49.300", 1.3, [1, 1]), line("M29 56H49.300", 1, [1, 1]), line("M29 44.500H49.300", 0.8, [1, 1]));
  for (const x of [32.5, 36.7, 40.9, 45.1]) half.push(line(`M${x} 69V${(43.200 - (x - 29) * 0.55).toFixed(1)}`, 0.85, [1, 0.8]), leaf(x, 43.200 - (x - 29) * 0.55 + 0.5, -Math.PI / 2, 4.2, 1.7, 0.1));
  half.push(line("M49.200 69V28", 1, [1, 0.8]), spiral(33.7, 62.500, 3.700, 0, 1.35, 1, 0.95), spiral(43.900, 62.500, 3.700, Math.PI, 1.35, -1, 0.95), dot(38.800, 62.500, 0.9), spiral(38.900, 50.200, 4, Math.PI / 2, 1.3, 1, 0.9));
  return [{ d: half.join(""), twin: true }];
}
/** The heraldic rose: two rows of five petals, with sepals between. */
export function rose(): Layer[] {
  const R = Math.PI / 180; const p = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`; const at = (r: number, a: number): Pt => [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
  const petal = (a: number, r: number, w: number) => { const l = at(r * 0.36, a - w * 0.62), q = at(r * 0.36, a + w * 0.62), n = at(r * 0.93, a); const c = (d: number, e: number) => p(...at(r * d, a + w * e)); return `M${p(...l)}C${c(0.62, -1.15)} ${c(1.04, -1.02)} ${c(1.04, -0.42)}Q${c(1.02, -0.12)} ${p(...n)}Q${c(1.02, 0.12)} ${c(1.04, 0.42)}C${c(1.04, 1.02)} ${c(0.62, 1.15)} ${p(...q)}Z`; };
  const five = (off: number, r: number, w: number) => [0, 1, 2, 3, 4].map((i) => petal((-90 + off + i * 72) * R, r, w)).join("");
  const sepals = [0, 1, 2, 3, 4].map((i) => { const a = (-54 + i * 72) * R; return leaf(...at(19, a), a, 14.5, 7, 0.4); }).join("");
  const veins = (off: number, r0: number, r1: number) => [0, 1, 2, 3, 4].flatMap((i) => [-0.2, 0, 0.2].map((s) => { const a = (-90 + off + i * 72) * R; const [x, y] = at(r0, a + s * 0.8), [u, v] = at(r1 - Math.abs(s) * 9, a + s); return line(`M${p(x, y)}L${p(u, v)}`, 0.6, [1, 0.05], 0.1); })).join("");
  return [{ d: sepals }, { d: five(0, 31.5, 0.72), clear: true }, { d: five(0, 30.2, 0.66) }, { d: veins(0, 18, 26), clear: true }, { d: five(36, 18.8, 0.74), clear: true }, { d: five(36, 17.4, 0.66) }, { d: veins(36, 8.5, 14), clear: true }, { d: dot(50, 50, 6.3), clear: true }, { d: dot(50, 50, 2.1) + Array.from({ length: 9 }, (_, i) => dot(...at(4.1, i * 40 * R), 0.85)).join("") }];
}
/** A key with a trefoil bow. */
export function key(): Layer[] {
  const hoop = (x: number, y: number, r: number, w: number): Layer[] => [{ d: dot(x, y, r + w / 2) }, { d: dot(x, y, r - w / 2), clear: true }];
  return [{ d: dot(50, 21.500, 7.800) + dot(41.800, 32.500, 7.800) + dot(58.200, 32.500, 7.800) }, { d: dot(50, 21.500, 5) + dot(41.800, 32.500, 5) + dot(58.200, 32.500, 5), clear: true }, ...hoop(50, 29.500, 2.600, 1.700),
    { d: box(46, 39.200, 8, 1.700) + box(47.200, 41.700, 5.600, 1.300) + box(48.300, 43, 3.400, 37) + dot(50, 81.300, 2.500) + box(46.600, 58.500, 6.800, 1.400) },
    { d: box(51.700, 64, 11, 12.500) }, { d: box(55, 67, 2.200, 6.500) + box(59.800, 64, 1.300, 4.200) + box(59.800, 72.300, 1.300, 4.200) + box(53.300, 69.600, 6, 1.200), clear: true }, ...[21.500].flatMap((y) => [{ d: dot(50, y, 1.300) }]), { d: dot(41.800, 32.500, 1.300) + dot(58.200, 32.500, 1.300) }];
}
/** A heron among the reeds. Drawn by Claude from an invented venue's own description, under SEAL_BRIEF. */
export const heron = (): Layer[] => [
  { d: "M43 20.2 C49 19.2 55 21.8 59.5 27.5 C54.5 24.8 50 24.2 46.5 25 Z" },
  { d: "M21 29 L36 23.2 C38 20.5 42 19.5 45 21 C50 23.5 51 29 48.5 33.5 C46 38 43.8 40 44.8 43.5 C52 42 61 47 67 54 C71 58.5 75 62 78 66 C71 66.3 66 65.5 62 64.5 C55 66.5 46 64 42 57 C38.5 51 38 45 40 39.5 C41.5 35 45 32 44 29 C43 27 40 27 37 27.2 Z" },
  { d: "M39.5 48 C37.6 53 37.6 58 39 63 C40.8 60.5 42.5 58 44 55 Z" },
  { d: "M40 24 A1.1 1.1 0 1 0 42.2 24 A1.1 1.1 0 1 0 40 24 Z", clear: true },
  { d: "M24 28.2 L37 24.9 L37 25.7 Z", clear: true },
  { d: "M45 50 C48 57.5 59 62 71 63 C59 63.8 47 60 43.6 51 Z", clear: true },
  { d: "M48.5 50.5 C53 55.8 60 58.6 67.5 60.6 C59 60.4 51.5 57.4 48.5 50.5 Z", clear: true },
  { d: "M52 47.8 C57.5 50 62.5 53.6 66 57.6 C60.5 55.6 55 52.6 52 47.8 Z", clear: true },
  { d: "M46.6 29 C47 32 44 35.5 42.6 39.5 C42.4 35.8 45.4 33 46.6 29 Z", clear: true },
  { d: "M51.6 63 L54.4 63 L53.2 72 L53.5 82 L51.6 82 L51.4 72 Z" },
  { d: "M56.6 63 L59.4 63 L60.7 72.4 L58.7 82 L56.8 82 L58.7 72.4 Z" },
  { d: line("M45.5 82.6 C49 81.6 53 81.8 56 82.6", 1.4, [0.15, 0.15]) },
  { d: line("M52.5 82.4 C56 81.4 60 81.6 63 82.4", 1.4, [0.15, 0.15]) },
  { d: "M28.2 45 C28.2 42.6 31.4 42.6 31.4 45 L31.4 53 C31.4 55.4 28.2 55.4 28.2 53 Z" },
  { d: line("M29.8 40 C29.8 52 30 65 31 78", 1.3, [0.15, 0.15]) },
  { d: "M32 78 C31.6 68 33 60 36.5 53 C35.4 61 34.8 69 34.2 78 Z" },
  { d: "M30.4 78 C29.6 70 27 63 22.5 57 C24 64 26.6 71 28.2 78 Z" },
  { d: line("M25 76.5 C31 79 38 78 46 77", 1.2, [0.15, 0.15]) },
  { d: line("M63 77 C67 76 71 77.4 74 76", 1.2, [0.15, 0.15]) },
  { d: line("M35 81 C38 80 41 80.4 43 81", 1, [0.15, 0.15]) },
];
