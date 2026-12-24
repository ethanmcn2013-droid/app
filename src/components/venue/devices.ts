import { cut, dot, leaf, line, oak, type Layer, type Pt } from "./engrave";
/** The house devices. Each is one filled drawing, evenodd, inside a circle of 34 about the middle. */
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z`;

/** A Georgian front in five bays: solid stone, with its windows left clear. */
export function house(): Layer[] {
  const wall = box(22, 40, 56, 27);
  const holes =
    [26.4, 35, 60.4, 69].flatMap((x) => [box(x, 44, 4.6, 7.6), box(x, 55.6, 4.6, 8)]).join("") +
    box(47.7, 44, 4.6, 7.6) +
    arch(46.4, 55.2, 7.2, 11.8);
  const bars =
    [26.4, 35, 47.7, 60.4, 69].map((x) => box(x + 2, 44, 0.6, 7.6) + box(x, 47.5, 4.6, 0.6)).join("") +
    [26.4, 35, 60.4, 69].map((x) => box(x + 2, 55.6, 0.6, 8) + box(x, 59.3, 4.6, 0.6)).join("");
  const door =
    box(47.4, 60.2, 2.2, 6.8) +
    box(50.4, 60.2, 2.2, 6.8) +
    line("M50 59.4V56M50 59.4L47.6 57.4M50 59.4L52.4 57.4", 0.6, [1, 0.6]);
  const roof =
    "M23.4 36.4L29 30H71L76.6 36.4Z" +
    box(20.4, 37.4, 59.2, 1.7) +
    box(29.5, 24.4, 4.4, 6) +
    box(66.1, 24.4, 4.4, 6) +
    box(28.8, 23, 5.8, 1.1) +
    box(65.4, 23, 5.8, 1.1);
  const ped = "M37.6 37.4L50 29.4L62.4 37.4Z";
  const steps = box(42.5, 68, 15, 1.2) + box(40.5, 70, 19, 1.2);
  // Clipped yews at each side, as a Georgian front would have.
  const yew =
    "M14.500 67.500C10.500 66 10.200 60 11.800 54C12.800 50.200 13.700 47.500 14.500 45.500C15.300 47.500 16.200 50.200 17.200 54C18.800 60 18.500 66 14.500 67.500Z";
  const clip =
    line("M13.200 65C12.400 60 13 55 14.200 50.500", 0.6, [0.4, 0.1]) +
    line("M16 65C16.600 60 16.200 56 15.300 52", 0.6, [0.4, 0.1]);
  return [
    { d: wall + roof },
    { d: "M36.4 38L50 28.6L63.6 38Z", clear: true },
    { d: ped },
    { d: dot(50, 34.4, 1.3), clear: true },
    { d: holes, clear: true },
    { d: bars + door + steps },
    { d: yew + line("M8.500 69H40", 0.9, [0.1, 0.8], 0.9), twin: true },
    { d: clip, clear: true, twin: true },
  ];
}
/** Three oak leaves and two acorns on one stalk. */
export function oakSprig(): Layer[] {
  const o: string[] = [];
  const R = Math.PI / 180;
  o.push(
    oak(50, 58, -90 * R, 35, 17, 0.55, 0.03),
    oak(48.2, 61.5, -156 * R, 29, 14.5, 0.55, 0.13),
    oak(51.8, 61.5, -24 * R, 29, 14.5, 0.55, -0.13),
    line("M50.4 66C50 63.600 49 62 45 60", 1.5, [0.9, 0.5]),
    line("M49.600 66C50 63.600 51 62 55 60", 1.5, [0.9, 0.5]),
  );
  o.push(line("M50 58C50 66 49.500 71 46.500 77", 1.7, [0.5, 0.9], 0.8));
  const acorn = (x: number, y: number, a: number) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      t = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
    const nut: Pt[] = [],
      cup: Pt[] = [];
    for (let i = 0; i <= 20; i++) {
      const k = (i / 20) * Math.PI;
      nut.push(t(4.3 + Math.sin(k) * 6.3 * (1 + 0.12 * Math.pow(Math.sin(k), 8)), Math.cos(k) * 2.9));
      cup.push(t(3.6 - Math.sin(k) * 3.6, Math.cos(k) * 3.7));
    }
    const p = (q: Pt[]) => `M${q.map((z) => z.map((n) => n.toFixed(2)).join(" ")).join("L")}Z`;
    const nicks: string[] = [];
    for (let u = 1.1; u < 3.6; u += 0.95)
      for (let v = -3 + (Math.round(u / 0.95) % 2) * 0.5; v <= 3; v += 1)
        if (Math.hypot((u - 3.6) / 3.6, v / 3.7) < 0.86) nicks.push(dot(...t(u, v), 0.24));
    holes.push(nicks.join(""), cut([t(3.9, -3.3), t(4.3, 0), t(3.9, 3.3)], 0.5, [0.6, 0.6]));
    return p(nut) + p(cup);
  };
  const holes: string[] = [];
  o.push(
    acorn(39.5, 71.5, 118 * R),
    acorn(60, 71, 62 * R),
    line("M49.500 64C46 65 42 67 40.500 70.500", 1, [0.7, 0.8]),
    line("M50 64C54 65 58 67 59.200 70", 1, [0.7, 0.8]),
  );
  return [{ d: o.join("") }, { d: holes.join(""), clear: true }];
}
/** Iron gates, closed: every scroll is one cut line. */
export function gates(): Layer[] {
  const half: string[] = [];
  const spiral = (x: number, y: number, r: number, a0: number, turns: number, dir: number, w: number) => {
    const p: Pt[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i / 50,
        a = a0 + dir * turns * Math.PI * 2 * t,
        q = r * (1 - t * 0.86);
      p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
    }
    return cut(p, w, [0.5, 0.7], 0.4);
  };
  half.push(box(21, 37, 6, 32), box(20, 35, 8, 1.3), box(20, 69.6, 8, 1.8), dot(24, 31.4, 2.9));
  half.push(
    line("M29 41C37 40.500 45 36 49.300 29.500", 1.2, [0.9, 0.6]),
    line("M29 69H49.300", 1.3, [1, 1]),
    line("M29 56H49.300", 1.2, [1, 1]),
    line("M29 44.500H49.300", 0.8, [1, 1]),
  );
  for (const x of [33.2, 38.6, 44])
    half.push(
      line(`M${x} 69V${(43.2 - (x - 29) * 0.55).toFixed(1)}`, 1.1, [1, 0.8]),
      leaf(x, 43.2 - (x - 29) * 0.55 + 0.5, -Math.PI / 2, 5, 2.2, 0.1),
    );
  half.push(
    line("M49.200 69V28", 1, [1, 0.8]),
    spiral(34.3, 62.6, 4.5, 0, 1.05, 1, 1.35),
    spiral(44.3, 62.6, 4.5, Math.PI, 1.05, -1, 1.35),
  );
  return [{ d: half.join(""), twin: true }];
}
/** The heraldic rose: two rows of five petals, with sepals between. */
export function rose(): Layer[] {
  const R = Math.PI / 180;
  const p = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const at = (r: number, a: number): Pt => [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
  const petal = (a: number, r: number, w: number) => {
    const l = at(r * 0.36, a - w * 0.62),
      q = at(r * 0.36, a + w * 0.62),
      n = at(r * 0.93, a);
    const c = (d: number, e: number) => p(...at(r * d, a + w * e));
    return `M${p(...l)}C${c(0.62, -1.15)} ${c(1.04, -1.02)} ${c(1.04, -0.42)}Q${c(1.02, -0.12)} ${p(...n)}Q${c(1.02, 0.12)} ${c(1.04, 0.42)}C${c(1.04, 1.02)} ${c(0.62, 1.15)} ${p(...q)}Z`;
  };
  const five = (off: number, r: number, w: number) =>
    [0, 1, 2, 3, 4].map((i) => petal((-90 + off + i * 72) * R, r, w)).join("");
  const sepals = [0, 1, 2, 3, 4]
    .map((i) => {
      const a = (-54 + i * 72) * R;
      return leaf(...at(19, a), a, 14.5, 7, 0.4);
    })
    .join("");
  const veins = (off: number, r0: number, r1: number) =>
    [0, 1, 2, 3, 4]
      .flatMap((i) =>
        [-0.2, 0, 0.2].map((s) => {
          const a = (-90 + off + i * 72) * R;
          const [x, y] = at(r0, a + s * 0.8),
            [u, v] = at(r1 - Math.abs(s) * 9, a + s);
          return line(`M${p(x, y)}L${p(u, v)}`, 0.6, [1, 0.05], 0.1);
        }),
      )
      .join("");
  return [
    { d: sepals },
    { d: five(0, 31.5, 0.72), clear: true },
    { d: five(0, 30.2, 0.66) },
    { d: veins(0, 18, 26), clear: true },
    { d: five(36, 18.8, 0.74), clear: true },
    { d: five(36, 17.4, 0.66) },
    { d: veins(36, 8.5, 14), clear: true },
    { d: dot(50, 50, 6.3), clear: true },
    { d: dot(50, 50, 2.1) + Array.from({ length: 9 }, (_, i) => dot(...at(4.1, i * 40 * R), 0.85)).join("") },
  ];
}
/** A key with a trefoil bow. */
export function key(): Layer[] {
  const bow = [
    [50, 24.5],
    [40.2, 36.5],
    [59.8, 36.5],
  ] as const;
  const all = (r: number) => bow.map(([x, y]) => dot(x, y, r)).join("");
  return [
    { d: all(9.2) + dot(50, 33.5, 6) },
    { d: all(5.6), clear: true },
    { d: all(2) },
    { d: dot(50, 33.2, 1.5), clear: true },
    {
      d:
        box(45, 43.5, 10, 2.2) +
        box(46.3, 46.5, 7.4, 1.7) +
        "M47.600 48.200H52.400L52 80H48Z" +
        dot(50, 81.5, 3.2) +
        box(46, 58.8, 8, 1.9),
    },
    { d: box(51.8, 63, 14.5, 14) },
    {
      d: box(55.3, 66.2, 2.6, 7.6) + box(55.3, 68.7, 7.2, 2.6) + box(62.8, 63, 1.8, 4) + box(62.8, 73, 1.8, 4),
      clear: true,
    },
  ];
}
/** A heron among the reeds. Drawn by Claude from an invented venue's own description, under SEAL_BRIEF. */
export const heron = (): Layer[] => [
  { d: "M43 20.2 C49 19.2 55 21.8 59.5 27.5 C54.5 24.8 50 24.2 46.5 25 Z" },
  {
    d: "M21 29 L36 23.2 C38 20.5 42 19.5 45 21 C50 23.5 51 29 48.5 33.5 C46 38 43.8 40 44.8 43.5 C52 42 61 47 67 54 C71 58.5 75 62 78 66 C71 66.3 66 65.5 62 64.5 C55 66.5 46 64 42 57 C38.5 51 38 45 40 39.5 C41.5 35 45 32 44 29 C43 27 40 27 37 27.2 Z",
  },
  { d: "M39.5 48 C37.6 53 37.6 58 39 63 C40.8 60.5 42.5 58 44 55 Z" },
  { d: "M40 24 A1.1 1.1 0 1 0 42.2 24 A1.1 1.1 0 1 0 40 24 Z", clear: true },
  { d: "M24 28.2 L37 24.9 L37 25.7 Z", clear: true },
  { d: "M45 50 C48 57.5 59 62 71 63 C59 63.8 47 60 43.6 51 Z", clear: true },
  { d: "M48.5 50.5 C53 55.8 60 58.6 67.5 60.6 C59 60.4 51.5 57.4 48.5 50.5 Z", clear: true },
  { d: "M52 47.8 C57.5 50 62.5 53.6 66 57.6 C60.5 55.6 55 52.6 52 47.8 Z", clear: true },
  { d: "M46.6 29 C47 32 44 35.5 42.6 39.5 C42.4 35.8 45.4 33 46.6 29 Z", clear: true },
  {
    d:
      line("M52.600 62C52.300 66 51.800 69 52 72.400", 2, [1, 0.55], 0.1) +
      dot(52, 72.5, 0.95) +
      line("M52 72.400C52.300 76 52.500 79 52.200 82.300", 1.3, [0.9, 0.8]),
  },
  {
    d:
      line("M58.400 62C59.200 66 60.200 69 60 72", 2, [1, 0.55], 0.1) +
      dot(60, 72.1, 0.95) +
      line("M60 72C59.400 76 58.600 79 57.800 82.300", 1.3, [0.9, 0.8]),
  },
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
