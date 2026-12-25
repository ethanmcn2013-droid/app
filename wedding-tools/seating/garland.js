/* ===== a table dresses itself =====
   For the two big moments: a table that is opened (and the large one on the card of Seat), and a table that has just got its last guest, tableFull(t). A round table is a plate and its rim gets painted: two fine twigs grow from
   its foot along the inside of its edge, left and right, and the leaves of that table's tree open along them one after another, smaller towards the top. At the foot a white flower opens. Along a long table a garland grows from
   its middle to both ends. The leaf in the middle belongs to the drawing that grows under a hand (bloom.js).
   All of it follows from one number, how many milliseconds a table has been in bloom. It goes up, and runs back faster than it came, so it can turn round at any moment and nothing jumps. A garland is drawn in the units of the
   room, as a part of its table: it goes wherever the table goes */
const GARLAND = (() => {
const LAST = 1080, BACK = 2.6, WAVE = 980, live = new Map(), full = new Map(), D2R = Math.PI / 180;
const rnd = (seed) => { let r = seed * 7919 % 2147483647; return (a, b) => { r = r * 16807 % 2147483647; return a + (b - a) * r / 2147483647; }; };
/* something that springs open: 0, a little over 1, 1. x in ms, k: how soon it is quiet, w: how quick */
const spring = (x, k, w) => { if (x <= 0) return 0; x /= 1000; return 1 - Math.exp(-k * x) * (Math.cos(w * x) + k / w * Math.sin(w * x)); };

/* ----- the leaves: the outlines of the prints, grown straight up from 0, 0, for a leaf of length 1 -----
   out: the whole of it, dark: the half that is further from the light, rib and veins: left white. how: how long they are among the others, how far they stand open, and how many there are along a twig */
const shapes = new Map(), HOW = { willow: [1.3, 34, 12], rowan: [1.24, 46, 9], ash: [1.24, 46, 9], yew: [.66, 50, 27], juniper: [.6, 54, 25], pine: [1.06, 34, 21], cedar: [.72, 50, 19], larch: [.68, 50, 17], sprig: [.86, 56, 11], top: [1.05, 46, 10], chestnut: [1.2, 40, 10], maple: [1.08, 48, 9], sycamore: [1.08, 48, 9], oak: [1.14, 44, 10] };
const NAME = { sprig: "gum", top: "apple", hawthorn: "thorn" }, NEEDLES = { yew: [[-9, .94], [11, 1]], juniper: [[-26, .86], [0, 1], [24, .9]], pine: [[-13, .94], [0, 1], [12, .92]], cedar: [[-48, .8], [-24, .94], [0, 1], [24, .94], [48, .8]], larch: [[-54, .8], [-27, .94], [0, 1], [27, .94], [54, .8]] };
const shapeOf = (k) => {
  let g = shapes.get(k); if (g) return g; const { sketch, LEAF } = PRINT.brush, [size = 1, open = 44, n = 10] = HOW[k] || []; let out = "", dark = "", rib = "", veins = "", len = 1;
  if (NEEDLES[k]) sketch(3, (q) => { len = 20; for (const [a, l] of NEEDLES[k]) out += q.taper([[0, 0], [Math.sin(a * D2R * .8) * l * 10, -Math.cos(a * D2R * .8) * l * 10], [Math.sin(a * D2R) * l * 20, -Math.cos(a * D2R) * l * 20]], k === "yew" ? 4.6 : k === "juniper" ? 4 : 2.9, 1.2); });
  else if (k === "rowan" || k === "ash") sketch(3, (q) => { // a leaf of many small ones
    const m = k === "rowan" ? 5 : 3, W = k === "rowan" ? .2 : .24, one = (x, y, a, l) => { const p = q.placed({ x, y, r: a, s: l }), f = ([a, b]) => p([a, b]).map(f2).join(" "); out += `M${f([0, 0])}C${f([W * 1.2, -.2])} ${f([W * 1.1, -.72])} ${f([0, -1])}C${f([-W * 1.1, -.72])} ${f([-W * 1.2, -.2])} ${f([0, 0])}Z`; dark += `M${f([0, 0])}C${f([W * 1.2, -.2])} ${f([W * 1.1, -.72])} ${f([0, -1])}Z`; };
    len = 40; rib = q.taper([[0, 0], [0, -30]], 1.6, .8); for (let i = 0; i < m; i++) for (const s of [-1, 1]) one(0, -7 - 23 * i / (m - 1), s * (58 - 12 * i / m), (k === "rowan" ? 13 : 15) - (i === m - 1 ? 2 : 0)); one(0, -28, 0, 12.5);
  }); else { const base = LEAF[NAME[k] || k], thinner = Math.min(1, (/maple|sycamore/.test(k) ? .46 : k === "sprig" ? .4 : .3) * base.L / base.W), o = { ...base, W: base.W * thinner }, st = Math.min(5, .1 * o.L); len = o.L + st; const l = sketch(5, (q) => q.leaf({ ...o, teeth: null, stalk: 0 }, { st })).list, i = l.findIndex((x) => x[1] === "#fff" && x[2] === 1), v = l.find((x) => x[1] === "#fff" && x[2] === .84)[0], z = v.indexOf("Z") + 1; [out, dark, rib, veins] = [l[i][0], l[i + 2][0], v.slice(0, z), v.slice(z)]; }
  const half = Math.min(.42, Math.max(...(out.match(/-?[\d.]+/g) || []).filter((v, i) => !(i % 2)).map((v) => Math.abs(v))) / len); // half as wide as it is long, or less
  shapes.set(k, g = { out, dark, rib, veins, len, size, open, n, half, tuft: !!NEEDLES[k], many: !!rib && !veins }); return g;
};

/* ----- where everything goes -----
   A twig is a way: pts, points along it. A leaf: where it grows (x, y), which way the twig goes there (h, in degrees, 0 is up), how far it opens from that (o), how long it is and when it begins */
const GROW = 600, whenAt = (u) => GROW * (1 - (1 - u) ** (1 / 2.3)), headAt = (ms) => ms <= 0 ? 0 : ms >= GROW ? 1 : 1 - (1 - ms / GROW) ** 2.3;
const way = (f, n = 44) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, [x, y] = f(u), [a, b] = f(Math.max(0, u - .01)), [c, d] = f(Math.min(1, u + .01)), h = Math.hypot(c - a, d - b) || 1; return [x, y, -(d - b) / h, (c - a) / h]; });
/* words and pictures on the table that a leaf has to keep clear of: boxes, in the units of the room, each with the air round it that it needs (its fifth number, and the sixth for a bare twig) */
const inBox = (boxes, x, y, twig) => boxes.some((b) => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - y, y - b[3])) < Math.max(.01, (twig && b[5]) || b[4] || 0));
const clear = (boxes, l) => { const a = (l.h + l.o) * D2R, w = l.half || .2; for (const [m, e0] of [[0, 0], [.2, w * .7], [.4, w], [.65, w], [.85, w * .6], [1, 0]]) for (const e of e0 ? [e0, -e0] : [0]) { const x = l.x + (Math.sin(a) * m + Math.cos(a) * e) * l.l, y = l.y + (Math.sin(a) * e - Math.cos(a) * m) * l.l; if (inBox(boxes, x, y) || l.max && Math.hypot(x, y) > l.max) return false; } return true; };
/* where there is no room for it as it is, a leaf folds closer to its twig first, and only then is it a smaller one */
const fitIn = (boxes, l, tries = 6) => { for (const [z, o] of [[1, 1], [1, .8], [.96, .62], [.9, .46], [.84, .8], [.76, .6]].slice(0, tries)) { const q = { ...l, l: l.l * z, o: l.o * o }; if (clear(boxes, q)) return q; } return null; };
/* The words stand in the middle of it. So the twigs grow as far as those leave them room, or to the drawing at the top, and beside the words they are bare: the leaves that would be there stand closer together below and above. Both sides are the same */
const roundWay = (k, boxes, px) => {
  const g = shapeOf(k), fine = px > 1.4, R = 44.6, twigs = [], leaves = [], buds = [], any = rnd(k.length * 31 + k.charCodeAt(0)), g0 = -.03, n0 = Math.round(g.n * (fine ? 1.25 : 1)), big = fine ? 13.4 : 14; boxes = boxes.flatMap((b) => [b, [-b[2], b[1], -b[0], b[3], b[4], b[5]]]); const low = Math.max(20, ...boxes.filter((b) => b[0] < 4 && b[2] > -4).map((b) => b[3] + b[4] + .6)), r = clamp((50.5 - low) / 2, 3.6, 7.6); // the flower at its foot is as large as what stands over it lets it be
  let g1 = .3; while (g1 < Math.PI - .34 && !inBox(boxes, R * Math.sin(g1 + .05), R * Math.cos(g1 + .05), true)) g1 += .02; if (g1 < Math.PI - .4) g1 -= .06;
  const leaf = (u, out, d, z = 1) => { const a = g0 + (g1 - g0) * u, v = a / Math.PI /* how far up it is */; return { x: d * R * Math.sin(a), y: R * Math.cos(a), h: d * (90 - a / D2R), o: d * out * g.open * (out > 0 ? .7 : .94), l: big * g.size * (1 - .38 * v) * z * (out > 0 ? .86 : 1), half: g.half, max: 50.6 }; };
  const free = Array.from({ length: 61 }, (_, i) => .085 / g1 * 2.8 + (.955 - .085 / g1 * 2.8) * i / 60).filter((u) => { const y = R * Math.cos(g0 + (g1 - g0) * u); return fitIn(boxes, leaf(u, 1, 1)) && (fine || fitIn(boxes, leaf(u, -1, 1)) || !boxes.some((b) => y > b[1] - b[4] && y < b[3] + .3 * b[4])); }), n = free.length ? Math.max(4, Math.round(n0 * g1 / 2.8 * (free.length / 61) ** .7)) : 0;
  for (const d of [1, -1]) {
    const w1 = any(0, 6), f = (u) => { const a = g0 + (g1 - g0) * u, r = R + (fine ? .55 : .25) * Math.sin(u * 8 + w1) * Math.min(1, u * 5); return [d * r * Math.sin(a), r * Math.cos(a)]; }; twigs.push({ pts: way(f), at: 0, w: fine ? .95 : 1.1 });
    for (let i = 0; i < n; i++) {
      const u = free[Math.round(i / (n - 1) * (free.length - 1))] + any(-.006, .006), z = any(.92, 1.05), more = any(-6, 6), one = (out) => { const l = leaf(u, out, d, z); return fitIn(boxes, { ...l, o: l.o + more }); }, in_ = i % 2 && one(-1), out = in_ ? -1 : 1, q = in_ || one(1); if (q) leaves.push({ ...q, at: whenAt(u) - 12, tone: i % 3 === 1 ? 1 : 0, s: out * d });
      if (i % 3 === 2 && i < n - 1) { const v = u + .4 / n, b = g0 + (g1 - g0) * v, [X, Y] = f(v), e = { x: X, y: Y, h: d * (90 - b / D2R), o: -d * 58, l: 5.6 * (1 - .3 * u), half: .2 }; if (clear(boxes, { ...e, l: e.l + 1.4 })) buds.push({ ...e, at: whenAt(v) + 130 }); }
    }
    const [x, y] = f(1), tip = { x, y, h: d * (90 - g1 / D2R), o: d * -7, l: 6.6 * g.size, half: g.half }; leaves.push({ ...fitIn(boxes, tip) || { ...tip, l: 4 * g.size }, at: whenAt(1) - 90, tone: 0, s: d, tip: twigs.at(-1) });
  }
  return leaves.length < 4 /* a bare twig is no wreath */ ? { twigs: [], leaves: [], buds: [], flowers: [] } : { fine, twigs, leaves, buds, flowers: [{ x: 0, y: 50.5 - r, r, at: 250, turn: 0 }] };
};
/* along a long table, from its middle to both ends. The two sides of one that grows out of flowers are each the mirror of the other. half: how long it is from there. deep: how far from the middle line its edge is. inner: where it begins, towards the one end and the other. bare: it grows out of the flowers that lie there already (bloom.js), and has none of its own */
const longWay = (k, half, deep, inner, px, bare) => {
  const g = shapeOf(k), twigs = [], leaves = [], heart = Math.max(...inner) < 4, flowers = heart ? [{ x: 0, y: 0, r: 10, at: 60, turn: 12 }] : [], buds = []; let any = rnd(11);
  for (const d of [1, -1]) { if (bare) any = rnd(11); const e = bare ? d : 1;
    const x0 = inner[d > 0 ? 1 : 0], few = half - x0 < 62, x1 = half - (few ? 17 : 21), run = x1 - x0; if (run < 16) continue; const n = Math.max(3, Math.round(run / 7.8)), A = Math.min(3.4, deep * .14), turns = run / 58, w1 = d > 0 || bare ? .4 : 2.2;
    const f = (u) => [d * (x0 + run * u), A * Math.sin(u * turns * 2 * Math.PI + w1) * Math.min(1, u * 6)]; twigs.push({ pts: way(f, 60), at: 0, w: 1.25, tip: !heart && !bare });
    for (let i = 0; i < n; i++) { const u = .03 + .93 * i / (n - 1), [x, y] = f(u), [a, b] = f(Math.max(0, u - .02)), [c, q] = f(Math.min(1, u + .02)), h = Math.atan2(c - a, -(q - b)) / D2R, up = i % 2 ? 1 : -1, z = Math.min(16.8 * g.size, deep * .68) * (1 - .34 * u) * any(.9, 1.08); leaves.push({ x, y, h, o: e * up * (g.open + 4 + any(-7, 7)), l: z, at: whenAt(u) - 12, tone: i % 3 === 1 ? 1 : 0, s: e * up }); }
    for (let u = .12; u < .94; u += any(.13, .2)) { const [x, y] = f(u), up = any(0, 1) > .5 ? 1 : -1; buds.push({ x, y, h: d * 90, o: e * up * any(48, 66), l: Math.min(11, deep * .42) * any(.8, 1.1), at: whenAt(u) + 130 }); }
    const [x, y] = f(1); leaves.push({ x, y, h: d * 90, o: 4 * d, l: Math.min(few ? 10 : 13, deep * .5), at: whenAt(1) - 90, tone: 0, s: d, tip: twigs.at(-1) });
    (bare ? [] : heart ? [[.58, 8.8]] : run > 90 ? [[.2, 11.4], [.63, 8.8]] : [[.42, 8.6]]).forEach(([u, r], i) => { const [x, y] = f(u); flowers.push({ x, y, r: Math.min(r, deep * .44), at: 170 + 180 * i + (d > 0 ? 90 : 0), turn: any(-30, 30) }); });
  }
  return { fine: px > 1.3, twigs, leaves, buds, flowers, heart };
};

/* ----- the drawing ----- */
const PETAL = "M0 0C-3.4 -2.6 -9.2 -7 -8.8 -12.6C-8.4 -16.8 -3.6 -18 0 -16C3.8 -18.2 8.6 -16.6 8.8 -12.4C9 -7 3.2 -2.6 0 0Z", N17 = 17;
/* a twig up to where it has grown to, thinner towards its end */
const ribbon = ({ pts, w, tip }, u) => { const n = u * (pts.length - 1), m = Math.floor(n), f = n - m, l = pts.slice(0, m + 1); if (f > .02 && pts[m + 1]) l.push(pts[m].map((v, j) => v + (pts[m + 1][j] - v) * f)); if (l.length < 2) return ""; let a = "", b = ""; l.forEach(([x, y, nx, ny], i) => { const h = w / 2 * (1 - .54 * i / (pts.length - 1)) * Math.min(1, (l.length - i) / 5 + .2, tip ? (i + .8) / 5 : 1); a += (i ? "L" : "M") + f2(x + nx * h) + " " + f2(y + ny * h); b = "L" + f2(x - nx * h) + " " + f2(y - ny * h) + b; }); return a + b + "Z"; };
const pointOn = (pts, u) => { const n = u * (pts.length - 1), m = Math.min(pts.length - 2, Math.floor(n)), f = n - m, [a, b] = [pts[m], pts[m + 1]]; return a.map((v, j) => v + (b[j] - v) * f); };
const drawing = (k, plan) => {
  const s = shapeOf(k), { fine } = plan, g = el("g", `gar${fine ? " fine" : ""}`), order = plan.leaves.map((l, i) => i).sort((a, b) => plan.leaves[b].tone - plan.leaves[a].tone); g.setAttribute("aria-hidden", "true");
  g.innerHTML = plan.twigs.map(() => `<path class="gar-t"/>`).join("") + order.map((i) => { const l = plan.leaves[i], c = l.tone ? "B" : "A"; return `<g class="gar-l" data-i="${i}" transform="scale(0)">${s.tuft ? `<path class="gar-n${c}" d="${s.out}"/>` : `<path class="gar-w" fill="url(#gar${c})" d="${s.out}"/><path class="gar-d" d="${s.dark}"${l.s < 0 ? ` transform="scale(-1 1)"` : ""}/>${s.many ? `<path class="gar-s" d="${s.rib}"/>` : `<path class="gar-r" d="${s.rib}${fine ? s.veins : ""}"/>`}`}</g>`; }).join("")
    + plan.buds.map((b) => `<g class="gar-b" transform="scale(0)"><path d="M0 0Q${f2(b.l * .1)} ${f2(-b.l * .5)} 0 ${f2(-b.l)}"/><circle cy="${f2(-b.l)}" r="1.15"/></g>`).join("")
    + plan.flowers.map((f) => `<g transform="translate(${f2(f.x)} ${f2(f.y)}) rotate(${f2(f.turn)}) scale(${(f.r / N17).toFixed(4)})">${[0, 2, 4, 1, 3].map((i) => `<g class="gar-p" data-i="${i}" transform="scale(0)"><path class="gar-pw" d="${PETAL}"/><path fill="url(#garP)" d="${PETAL}"/><path class="gar-pe" d="${PETAL}"/></g>`).join("")}<g class="gar-c" transform="scale(0)">${Array.from({ length: 7 }, (_, i) => { const a = i * 51.4 * D2R; return `<path d="M0 0L${f2(5.4 * Math.sin(a))} ${f2(5.4 * Math.cos(a))}"/><circle cx="${f2(5.6 * Math.sin(a))}" cy="${f2(5.6 * Math.cos(a))}" r="1.25"/>`; }).join("")}<circle r="2.3"/></g></g>`).join("");
  const kids = [...g.children], twigs = kids.slice(0, plan.twigs.length), leaves = []; for (const e of kids) if (e.dataset.i) leaves[e.dataset.i] = e; const n1 = plan.twigs.length + plan.leaves.length, buds = kids.slice(n1, n1 + plan.buds.length), flowers = kids.slice(n1 + plan.buds.length), was = new WeakMap(), put = (e, a, v) => { if (was.get(e) !== v) { was.set(e, v); e.setAttribute(a, v); } };
  /* since: how long ago a hand touched what was there already, in ms. Then one leaf after another sways, from the middle to the ends, and the flowers close a little and open again. Nothing goes */
  const sway = (t) => t <= 0 || t >= 460 ? 0 : Math.sin(t / 460 * 2 * Math.PI) * (1 - t / 460), dip = (t) => t <= 0 || t >= 520 ? 0 : Math.sin(Math.PI * (t / 520) ** .7) ** 2;
  return { g, draw(ms, since = 0) {
    plan.twigs.forEach((t, i) => put(twigs[i], "d", ribbon(t, headAt(ms - t.at))));
    plan.leaves.forEach((l, i) => {
      let { x, y, h } = l; const t = ms - l.at, z = l.l / s.len; let long = spring(t, 9.5, 10), wide = spring(t - 40, 9, 10), turn = spring(t, 7.5, 12.5);
      // the last one of a twig is the bud at the end of it: it goes ahead, half open, and opens when it is there
      if (l.tip && !since) { const u = headAt(ms - l.tip.at), [a, b, nx, ny] = pointOn(l.tip.pts, Math.max(.012, u)); x = a; y = b; if (u < 1) h = Math.atan2(ny, nx) / D2R; const bud = Math.min(1, Math.max(0, ms) / 90) * .62; long = Math.max(bud, bud + (1 - bud) * long); wide = bud * .8 + (1 - bud * .8) * wide; }
      if (since) turn += .34 * sway(since - l.at * .7), long += .05 * dip(since - l.at * .7);
      put(leaves[i], "transform", long < .02 ? "scale(0)" : `translate(${f2(x)} ${f2(y)}) rotate(${(h + l.o * (.12 + .88 * turn)).toFixed(1)}) scale(${(z * Math.max(.1, .3 * long + .7 * wide)).toFixed(3)} ${(z * long).toFixed(3)})`);
    });
    plan.buds.forEach((b, i) => { const v = spring(ms - b.at, 9, 13); put(buds[i], "transform", v < .02 ? "scale(0)" : `translate(${f2(b.x)} ${f2(b.y)}) rotate(${(b.h + b.o * (.3 + .7 * v)).toFixed(1)}) scale(${v.toFixed(2)})`); });
    plan.flowers.forEach((f, j) => { const q = flowers[j].children, shut = since && dip(since - f.at * .7); for (const e of q) { if (!e.dataset.i) { const c = spring(ms - f.at - 250, 10, 12) * (1 + .2 * shut); put(e, "transform", c < .02 ? "scale(0)" : `scale(${c.toFixed(3)})`); continue; } const i = +e.dataset.i, t = ms - f.at - i * 52, a = spring(t, 9, 9.5) * (1 - .34 * shut), b = spring(t - 50, 8.5, 10) * (1 - .42 * shut); put(e, "transform", a < .02 ? "scale(0)" : `rotate(${(i * 72 - 34 * (1 - b)).toFixed(1)}) scale(${Math.max(.12, .25 * a + .75 * b).toFixed(2)} ${a.toFixed(2)})`); } });
  } };
};

/* ----- which tables are in bloom ----- */
const paints = () => { const v = $("#views"); if (!v || $("#garDefs")) return; const s = el("svg"); s.id = "garDefs"; s.setAttribute("aria-hidden", "true"); const lin = (id, st) => `<linearGradient id="${id}" x1=".5" y1="1" x2=".5" y2="0">${st.map(([o, c, a = 1]) => `<stop offset="${o}" style="stop-color:var(${c});stop-opacity:${a}"/>`).join("")}</linearGradient>`;
  s.innerHTML = `<defs>${lin("garA", [[0, "--gar-1"], [.36, "--gar-2"], [.7, "--gar-3"], [1, "--gar-2"]])}${lin("garB", [[0, "--gar-2"], [.4, "--gar-3"], [.75, "--gar-4"], [1, "--gar-3"]])}${lin("garP", [[0, "--gar-3", .85], [.4, "--gar-5", .35], [.72, "--gar-5", 0]])}</defs>`; v.append(s); };
const boxesOf = (t, a, air = 4) => { const l = a.lab, out = [], add = (x0, y0, x1, y1) => out.push([x0 / a.s, y0 / a.s, x1 / a.s, y1 / a.s, air / a.s]), word = (q, px, f) => { if (!q?.txt) return; const w = Math.max(textW(q.txt, px, f), q.more ? textW(q.more, px, f) : 0) / 2, h = .74 * px, lo = .08 * px + (q.more ? q.lh : 0); q.r ? add(q.x - h, q.y - w, q.x + lo, q.y + w) : add(q.x - w, q.y - h, q.x + w, q.y + lo); }; if (!l || a.open) return out; word(l.name, l.fs, 600); word(l.cnt, l.cs, 400); if (l.leaf) { const w = l.leaf.w * .36, h = l.leaf.w * .3; add(l.leaf.x - w, l.leaf.y - h, l.leaf.x + w, l.leaf.y + h); out.at(-1).leaf = true; } return out; };
/* what stands on the open table, and on the one on the card, is asked of the page: they have more than a name and a number. Where it will stand, also while it is still on its way there. A leaf in its picture has air round it */
/* how wide the words of a name are: in two lines they are narrower than what holds them */
const wideOfName = (e) => { if (!e.matches("#hero b")) return e.offsetWidth; const r = document.createRange(); r.selectNodeContents(e); return Math.min(e.offsetWidth, Math.ceil(r.getBoundingClientRect().width) || e.offsetWidth); };
const boxesIn = (sel, s, bare) => (typeof sel === "string" ? $$(sel) : [sel]).flatMap((m) => [...m.children].filter((e) => e.offsetWidth && !e.matches("svg") && !(bare && e.matches(".leaf"))).map((e) => { const pic = e.matches(".leaf"), pen = $(".lm-e", e) ? 21 : 0 /* the pencil hangs on the end of the name */, w = wideOfName(e), x = m.offsetLeft - m.offsetWidth / 2 + e.offsetLeft + (e.offsetWidth - w) / 2, y = m.offsetTop - m.offsetHeight / 2 + e.offsetTop, h = e.offsetHeight, i = pic ? w * .14 : 0, cut = e.matches(".lm-s") ? 0 : 4 /* the air over and under the letters */; return [(x + i) / s, (y + (pic ? 2 : cut)) / s, (x + w - i + pen) / s, (y + h - (pic ? 0 : cut)) / s, (pic ? 5 : e.matches("b, .lm-n") ? 10.8 : 9.9) / s, (pic ? 4 : e.matches(".lm-s") ? 4.5 : e.matches("b, .lm-n") ? 11 : 8.8) / s]; }));
const planFor = (t, s, turns, boxes, deep = 0, sides) => {
  const k = treeFor(t); if (t.shape === "round") return roundWay(k, boxes, s); if (sides && !sides[0]) return { twigs: [], leaves: [], buds: [], flowers: [] };
  const up = turns % 2, h = longLen(t) / 2, all = boxes.filter((b) => up ? b[2] > -U.D / 2 && b[0] < U.D / 2 && b[3] > -h && b[1] < h : b[3] > -U.D / 2 && b[1] < U.D / 2 + deep), on = all.some((b) => !b.leaf) ? all : [], end = (d) => on.length ? Math.max(0, ...on.map((b) => d > 0 ? b[up ? 3 : 2] : -b[up ? 1 : 0])) + (up ? 7 : 9) / s : 3; // where no words are, it grows from the middle, out of the leaf
  return longWay(k, h, U.D / 2, sides ? sides.map((v) => v / s) : [end(-1), end(1)], s, !!sides);
};
const hand = new Set(), nodeOf = (id) => $(`#tables [data-id="${CSS.escape(id)}"]`), keep = (id) => S.view === "room" && S.open === id; let warm = false;
const wanted = (id) => (keep(id) || full.has(id) || hand.has(id)) && !S.carry && !S.arrange && !S.going && S.view !== "print";
const lay = (host, turned, deep = 0) => { if (turned || deep) host.setAttribute("transform", turned ? "rotate(90)" : `translate(0 ${f2(deep / 2)})`); };
/* a table of the map, in the frame in which it is asked for */
const worn = new Map(), hang = (key, q) => { worn.set(key, q); if (worn.size > 12) worn.delete(worn.keys().next().value); }, keyOf = (t, s, turns, boxes, sides) => [treeFor(t), t.shape, t.cap, t.sides, turns, s.toFixed(3), look(), boxes.flat().map(Math.round), sides && sides.map(Math.round)].join(), crownIn = (l, s) => l.map((b) => [...b, 3].map((v) => v / s));
/* a round table that will most likely be opened next: its wreath is made while there is time. m: its words, as they will stand there, l: the drawing over them */
const early = (t, s, m, l) => { const turns = pose.at?.get(t.id)?.turns || 0, crown = crownIn(l, s), boxes = [...boxesIn(m, s, crown[0]), ...crown], key = keyOf(t, s, turns, boxes, false); if (worn.has(key)) return; paints(); const plan = planFor(t, s, turns, boxes), d = drawing(treeFor(t), plan); d.draw(14); hang(key, { plan, d }); };
const start = (id) => {
  const t = T(id), a = pose.at.get(id), g = t && a && nodeOf(id); if (!g || a.gone || U.R * a.s < 26) return null; paints(); // on a small screen there is no room for leaves before it is opened
  const k = treeFor(t), round = t.shape === "round", turns = a.turns - (round ? 0 : slant(a.turns)), crown = a.open && round ? crownIn(BLOOM.crown(id), a.s) : [], boxes = a.open ? [...boxesIn("#lens .lens-in:not(.bye) .lm:not(.atop, .beside)", a.s, crown[0]), ...crown] : boxesOf(t, a), sides = a.open && !round && BLOOM.sides(id), ring = g.children[1], key = keyOf(t, a.s, turns, boxes, sides);
  let b = live.get(id); if (b?.key === key && b.host.parentNode === ring) return b; const { ms = 0 } = b || {}; b?.end();
  const { plan, d } = worn.get(key) || (() => { const plan = planFor(t, a.s, turns, boxes, 0, sides); return { plan, d: drawing(k, plan) }; })(), host = d.g; worn.delete(key); lay(host, turns % 2 && !round); ring.append(host); ring.classList.add("gar-on");
  live.set(id, b = { key, host, ms, heart: plan.heart, shut: b?.shut, since: b?.since || 0, el: g, draw: d.draw, end() { host.remove(); hang(key, { plan, d }); ring.classList.remove("gar-on"); g.removeAttribute("data-heart"); } }); b.draw(ms); return b;
};
let raf = 0, last = 0;
const step = (now) => {
  raf = 0; const dt = clamp(now - last, 0, 40); last = now; let more = false;
  for (const [id, b] of live) {
    if (b.el && !b.el.parentNode) { live.delete(id); continue; } // a table that was taken away. Asleep, the whole tool is off the page for a moment, and its tables are still in it
    const on = b.card ? lit(b) : wanted(id); if (b.heart) b.el.toggleAttribute("data-heart", b.ms > (on ? -90 : 0)); if (keep(id)) b.shut = true; if (b.wait > 0) { b.wait -= dt; more = true; continue; }
    if (b.since) { b.since += dt; if (b.since > WAVE) b.since = 0; }
    if (on) { if (b.ms < LAST) b.ms = Math.min(LAST, b.ms + dt * (keep(id) ? 1.18 : 1)); else { if (b.card && !inLight() && b.stay > 0) { b.stay -= dt; more = true; } if (full.has(id)) { const l = full.get(id) - dt; if (l > 0) full.set(id, l); else full.delete(id); more = true; } if (!b.since) { if (b.moved) b.draw(b.ms), b.moved = false; continue; } } }
    else if (b.card && !b.bye && b.ms <= 0) continue; // it lies there without, by night, until the next touch
    else { const quick = b.bye || b.shut; b.ms -= dt * (b.ms > 660 ? quick ? 16 : 8 : quick ? 7 : BACK); if (b.ms <= 0) { b.ms = 0; if (!b.card || b.bye) { b.end(); live.delete(id); continue; } } } // a table that shuts has let it go before it is small
    b.draw(b.ms, b.since); b.moved = !!b.since; more = true;
  }
  if (more) raf = requestAnimationFrame(step);
};
const go = () => { if (calm) { for (const [id, b] of live) if (b.card) b.draw(b.ms = lit(b) ? LAST : 0); else if (wanted(id)) { b.draw(b.ms = LAST); b.el.toggleAttribute("data-heart", !!b.heart); } else { b.end(); live.delete(id); } return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
/* everything that is wanted has begun when this is over */
const begin = () => { for (const id of new Set([S.open, ...full.keys(), ...hand])) if (id && wanted(id)) { const b = start(id); if (b && !b.ms && !calm) b.draw(b.ms = b.heart ? -84 : 14); } go(); };
/* a hand comes to a long table, and goes */
const touch = (id, on) => { if (hand.has(id) === on) return; if (on) { hand.add(id); const b = live.get(id); if (b) b.shut = false; begin(); } else { hand.delete(id); go(); } };
/* the map has been drawn. A table that is on its way back keeps the leaves it has */
let asked = false; const sync = () => { if (asked) return; asked = true; queueMicrotask(() => { asked = false; const out = S.view === "print"; if (out) full.clear(); for (const [id, b] of [...live]) if (!b.card) { const g = T(id) && nodeOf(id); if (!g || out) { b.end(); live.delete(id); } else if (!wanted(id) && b.host.parentNode !== g.children[1]) { g.children[1].append(b.host); b.el = g; } } begin(); }); };
/* a table has got its last guest: it dresses itself once, when nobody is on the way to it any more, stays for a second and a half and goes back the way it came. wait: how long until those who come have set off, in ms. However many say so, it is one guest and one wreath (told) */
const told = new Map(), last1 = (t, wait = 0, asked) => { const id = t?.id || t, now = performance.now(); if (!asked) { if (now - told.get(id) < 900) return; told.set(id, asked = now); } setTimeout(() => { if (!T(id) || S.view === "print") return; if ([...underway].some((q) => q.id === id && !/finished|idle/.test(q.a.playState))) return last1(id, 40, asked); full.set(id, 1500); const b = live.get(id); if (b && b.ms > 600 && !calm) b.since ||= 1; begin(); if (calm) setTimeout(() => { full.delete(id); go(); }, 1500); }, calm ? 0 : wait); };
/* the large table on the card of Seat is dressed for as long as it lies there: anew when another one is suggested or picked. A hand on it grows the drawing in its middle, and only one of the two moves at a time. A long table has no room for that, so there the garland answers itself: its leaves sway one after another, and its flower closes and opens. The one before runs back on the same plate while the next begins.
   The card is drawn anew with every press, and it goes on from where it was.
   By night the card is as quiet as it has always been: there the wreath comes with another table or with a hand, stays for a breath and goes again (stay, lit) */
const tint = (ms) => { const e = $("#hero .leaf"), v = inLight() ? 0 : clamp(ms / 260, 0, 1); if (e) e.style.filter = v ? `brightness(${f2(.82 - .05 * v)}) sepia(1) hue-rotate(94deg) saturate(${f2(.7 * v)})` : ""; };
let lies = "", touched = false, sprung = 0; const lit = (b) => !b.bye && (inLight() || touched || !calm && b.stay > 0), card = () => {
  const was = live.get("card"), bye = live.get("bye"), svg = warm && !isPhone() && hero && $("#hero .tsvg"), t = hero?.t; live.delete("card"); live.delete("bye"); if (!svg) { lies = ""; return; } paints();
  const { s, turns, deep = 0 } = hero.plan, k = treeFor(t), round = t.shape === "round", words = $("#hero .mid.wee") ? [[-60, -60, 60, 60, 0]] /* no room for all of it, so for none of it */ : $("#hero .mid-l") ? boxesOf(t, { s, lab: labelOf(t, s, turns, 200) }) : boxesIn("#hero .mid:not(.out)", s) /* on one that stands on end each word has a place of its own */, first = !lies, id = [t.id, k, t.shape, t.cap, t.sides, turns, look()].join(), same = id === lies && was, old = same ? bye : was, d = drawing(k, planFor(t, s, turns, words, deep)), host = d.g, box = svg.firstElementChild; if (!same) sprung = first ? 0 : performance.now(); lies = id; leafUp(k); lay(host, turns % 2 && !round, round ? 0 : deep);
  const goes = old && round && old.round && !calm; if (goes) { box.append(old.host); live.set("bye", { ...old, draw: old.bare, bye: true, since: 0, end() { old.host.remove(); } }); } box.append(host);
  const b = { card: true, round, host, ms: same ? was.ms : 0, since: same ? was.since : 0, wait: same ? was.wait : goes ? 70 : 0, stay: same ? was.stay : first ? 0 : 1300, bare: d.draw, draw(ms, since) { d.draw(ms, since); tint(ms); }, end() {} }; live.set("card", b); b.draw(b.ms, b.since); go();
};
addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const on = !!e.target.closest?.("#hero .tsvg .rt-body"), b = live.get("card"); if (on === touched) return; touched = on; if (!b) return; if (!on && !inLight()) b.stay = Math.max(b.stay || 0, 300); if (on && !b.round && b.ms >= LAST && !calm) b.since ||= 1; go(); }, { passive: true });
/* another table lies on the card: its leaf comes up out of its stalk there, while the wreath grows round it */
const leafUp = (k) => { const e = $("#hero .leaf"), gone = performance.now() - sprung; if (!e || !sprung || gone > 560 || calm) return; const [x, y] = BLOOM.foot(k); e.style.transformOrigin = `${f2(50 + x * 100)}% ${f2(50 + y * 100)}%`; const a = anim(e, [{ transform: "rotate(-34deg) scale(.06)", opacity: 0 }, { opacity: 1, offset: .16 }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.3, 1.42, .42, 1)" }); if (a) a.currentTime = gone; };
/* the leaves of the tables that are there are made when nothing else is going on, so that the first garland costs next to nothing. A graphics card stops for a moment at the first run of colour it gets: one garland is drawn unseen. After that the table on the card dresses itself */
const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 9 }), 80)), ready = () => {
  const l = [...new Set(S.tables.map(treeFor))], k = l[0], next = (d) => { while (l.length && d.timeRemaining() > 5) { shapeOf(l.pop()); } if (l.length) return void idle(next); warm = true; if (k && !document.hidden) { paints(); const w = document.createElement("div"), v = el("svg"), a = drawing(k, roundWay(k, [], 1)); w.id = "warm"; w.setAttribute("aria-hidden", "true"); w.inert = true; a.draw(420); v.append(a.g); w.append(v); document.body.append(w); setTimeout(() => w.remove(), 300); } idle(card); }; idle(next);
}; setTimeout(ready, 900);
return { sync, live, card, touch, early, full: last1 };
})(), tableFull = GARLAND.full;
