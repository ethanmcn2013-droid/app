/* ===== the stage: one set of tables, under Seat and Room alike =====
   Each table is one element for as long as it exists. In Seat the tables stand in tidy rows, in Room they stand where they
   will be on the day, and going from one to the other is the same tables travelling. Nothing is wiped and redrawn.
   Everything is placed by transform, in pixels from the top left of .views. */
const NS = "http://www.w3.org/2000/svg";
const U = { R: 52, rs: 75, dr: 7, gap: 66, D: 56, off: 44 }; // one table, in room units
const EDGE = 3; // half the wall
/* how far apart the chairs of a long table are. Along one side only, names stand over them and need the width */
const gapOf = (t) => t.gap || (t.sides === 1 ? U.gap : 48);
/* the light round a table, and the trail behind somebody on their way to a chair, are pictures made once, not gradients: the first
   gradient a graphics card is given stops everything for a third of a second, and those were the first Keep and the first opening
   of the room. A little noise in the light keeps it from showing rings */
const picture = (w, h, rgb, a) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }), d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) d.data.set([...rgb, a(i % w + .5, Math.floor(i / w) + .5)], 4 * i); x.putImageData(d, 0, 0); return c.toDataURL(); };
let lightPic = ""; const GLOW = { toString: () => lightPic ||= picture(256, 256, [255, 255, 255], (x, y) => { const r = Math.hypot(x - 128, y - 128) / 128, st = [[0, .2], [.45, .1], [.75, .03], [1, 0]], k = st.findIndex((q) => q[0] >= r); if (k < 1) return 0; const [a, b] = [st[k - 1], st[k]], v = a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]); return v > .002 ? Math.max(0, v * 255 + Math.random() - .5) : 0; }) };
/* By day a table has a shadow where it has its light by night: white, it floats over a white floor. A wide soft one that has slipped down a little, and a narrow one where it touches. Both are a breath of the green on their printed cards, never a grey.
   Made once for each size of table, in the box the light has: AROUND the chairs. body: how wide, how high and how round the table is. X and Y: half of that box */
const AROUND = 62, SHADES = new Map(), soften = (d, s) => { const z = d / s, t = 1 / (1 + .3275911 * Math.abs(z)), e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-z * z); return .5 - .5 * Math.sign(z) * e; };
const shadeOf = ([w, h, r], X, Y) => {
  const key = [w, h, r, X, Y].map(Math.round).join(); if (SHADES.has(key)) return SHADES.get(key);
  const z = Math.min(1, 130 / Math.max(X, Y)), far = (x, y, by) => { const a = Math.abs(x) - w / 2 + r + by, b = Math.abs(y) - h / 2 + r + by; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - r; }, edge = (x, y) => clamp(Math.min(X - Math.abs(x), Y - Math.abs(y)) / 14, 0, 1);
  const url = picture(Math.round(2 * X * z), Math.round(2 * Y * z), [88, 138, 108], (px, py) => { const x = px / z - X, y = py / z - Y, v = (.2 * soften(far(x, y - 12, 5), 16) + .2 * soften(far(x, y - 2.5, 1), 4)) * edge(x, y); return v > .002 ? Math.max(0, v * 255 + Math.random() - .5) : 0; });
  SHADES.set(key, url); return url;
};
/* the light behind a chair: here. Full as far as the edge of the dot, and gone ten pixels further out. It has no line: a ring round a chair is the sign of the two who are getting married. By day it is purple, and over what is seen of it as strong as the light on a line in Guests and Money: .12 */
const LIGHT = inBoth((day) => picture(64, 64, day ? [79, 70, 229] : [255, 255, 255], (x, y) => { const k = clamp((Math.hypot(x - 32, y - 32) / 32 - .4) / .6, 0, 1); return 255 * (day ? .3 : .35) * (1 - k) ** 2 * (1 + 2 * k); }));
const [TRAIL_R, TRAIL_L] = [1, 0].map((right) => inBoth((day) => picture(260, 40, day ? [79, 70, 229] : [139, 140, 248], (x, y) => { const k = right ? x / 260 : 1 - x / 260; return 255 * k * clamp(k * 20 - Math.abs(y - 20) + .5, 0, 1); })));
/* the fade at the foot of a list that goes on */
document.documentElement.style.setProperty("--fade", `url(${picture(1, 100, [0, 0, 0], (x, y) => 255 * clamp((98 - y) / 14, 0, 1))})`);
/* anything else a graphics card has to work out the first time, the edge of a sheet or the boards of the dance floor, is asked of
   it here, too faint to see, while nobody is pressing anything */
const warmUp = () => { if (document.hidden) return void setTimeout(warmUp, 600); const w = document.createElement("div"); w.id = "warm"; w.setAttribute("aria-hidden", "true"); w.inert = true; /* its boxes scroll, and Tab stopped at one */ w.innerHTML = `<i><u><b>.</b></u></i><i class="z"></i><svg width="300" height="150"><image href="${inLight() ? shadeOf([2 * U.R, 2 * U.R, U.R], 144, 144) : String(GLOW)}" width="150" height="150"/>${groundHTML(floorView({ x: 0, y: 0, w: 300, h: 150 })).replace(/ id="[^"]*"/g, "").replace(/<text.*?<\/text>/g, "")}${tableSVG(S.tables[0] || { shape: "round", seats: [], cap: 8 }, { s: .4 })}</svg>`; document.body.append(w); setTimeout(() => w.remove(), 400); };
let pose = { mode: "none", at: new Map(), V: null, s: 1 };

/* a phone held upright gets the same room turned a quarter, clockwise, so it is never a mirror image */
const turned = () => isPhone() && innerHeight > innerWidth;
const turnsOf = (t) => (t.rot || 0) / 90 + (turned() ? 1 : 0);
const quarter = ([x, y, a], n) => { for (; n >= 1; n--) [x, y, a] = [-y, x, a + Math.PI / 2]; if (n > 0) { const g = n * Math.PI / 2, c = Math.cos(g), s = Math.sin(g); [x, y, a] = [x * c - y * s, x * s + y * c, a + g]; } return [x, y, a]; };
/* A venue may have turned a long table to any angle. It is drawn by the quarter it is nearest to, and turned by what is left of it as one thing. slant: that rest, in quarters, 0 for a table that stands along the walls.
   beads: the floor such a table needs, as circles along it, because the box round it would be mostly bare floor */
const whole = (turns) => Math.round(turns), slant = (turns) => turns - Math.round(turns), slanted = (t, turns = (t.rot || 0) / 90) => t.shape !== "round" && slant(turns) !== 0;
const boxAt = (w, h, turns) => { const g = turns * Math.PI / 2, c = Math.abs(Math.cos(g)), s = Math.abs(Math.sin(g)); return [w * c + h * s, w * s + h * c]; };
const beads = (t, turns, more = 0) => { const one = t.sides === 1, r = (one ? (U.off + U.dr + U.D / 2) / 2 : U.off + U.dr) + more, y = one ? (U.D / 2 - U.off - U.dr) / 2 : 0, e = Math.max(0, longLen(t) / 2 + more - r), n = Math.max(1, Math.ceil(2 * e / (.8 * r))); return Array.from({ length: n + 1 }, (_, i) => { const [dx, dy] = quarter([-e + 2 * e * i / n, y, 0], turns); return { dx, dy, r, hw: r, hh: r }; }); };
const longLen = (t) => Math.max(2, perSide(t)) * gapOf(t) + 8;
/* where each chair stands about the middle of its table, and which way it faces out. A round table is never turned:
   the first chair is always at the top and they run clockwise, in every drawing. A long table runs clockwise too, along the top
   and back along the bottom, so a table can change shape and nobody loses the person beside them */
const chairs = (t, turns = 0) => {
  if (t.shape === "round") return t.seats.map((_, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / t.cap; return [U.rs * Math.cos(a), U.rs * Math.sin(a), a]; });
  const p = perSide(t);
  return t.seats.map((_, i) => { const near = i < p, m = near ? p : t.cap - p, k = near ? i : t.cap - 1 - i; return quarter([(k - (m - 1) / 2) * gapOf(t), near ? -U.off : U.off, near ? -Math.PI / 2 : Math.PI / 2], turns); });
};
/* half the width and height of a table with its chairs */
const half = (t, turns = 0) => t.shape === "round" ? [U.rs + U.dr, U.rs + U.dr] : slant(turns) ? boxAt(longLen(t) / 2, U.off + U.dr, turns) : turns % 2 ? [U.off + U.dr, longLen(t) / 2] : [longLen(t) / 2, U.off + U.dr];
/* chairs stay big enough to see when a table is drawn small */
const dotScale = (s) => clamp(4.1 / (U.dr * s), 1, 1.7);

const areaOf = (sel) => { const a = $(sel)?.getBoundingClientRect(), b = $(".views").getBoundingClientRect(); return a && a.width > 0 && a.height > 0 ? { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height } : null; };

/* ----- the room on screen ----- */
const REAL = 1.25; // a small room of a venue doesn't fill a large window: its tables would be giants
const floorView = (R, half = false) => {
  if (half) { const kx = Math.min((R.w - 2 * EDGE) / RW, (R.h - 2 * EDGE) / RH, S.house ? REAL : 9), ky = Math.min((R.h - 2 * EDGE) / RH, kx * (S.house ? 1.3 : 1.75)); return { up: false, kx, ky, ox: R.x + (R.w - RW * kx) / 2, oy: R.y + (R.h - RH * ky) / 2, w: RW, h: RH }; }
  if (turned()) return { up: true, kx: (R.w - 2 * EDGE) / RH, ky: (R.h - 2 * EDGE) / RW, ox: R.x + EDGE, oy: R.y + EDGE, w: RW, h: RH };
  const k = Math.min((R.w - 2 * EDGE) / RW, (R.h - 2 * EDGE) / RH, S.house ? REAL : 9);
  return { up: false, kx: k, ky: k, ox: R.x + (R.w - RW * k) / 2, oy: R.y + (R.h - RH * k) / 2, w: RW, h: RH };
};
const pt = (x, y, V = pose.V) => V.up ? [V.ox + (RH - y) * V.kx, V.oy + x * V.ky] : [V.ox + x * V.kx, V.oy + y * V.ky];
/* a movement on screen, in room units */
const unpt = (dx, dy, V = pose.V) => V.up ? [dy / V.ky, -dx / V.kx] : [dx / V.kx, dy / V.ky];
/* turned to stand up, the room is stretched to fill the phone: tables are drawn as big as clears each other, the walls and their names */
const fitScale = (V, mini, bare = false) => {
  const line = bare ? 0 : mini ? 17 : 21, pad = bare ? 6 : 0, air = bare ? 5 : 0, d = (mini || bare) && S.dance.on && S.dance.w && S.dance, [dx, dy] = d ? pt(d.x, d.y, V) : [], df = d && [dx - d.h * V.kx / 2, dy - d.w * V.ky / 2, dx + d.h * V.kx / 2, dy + d.w * V.ky / 2];
  for (let z = bare ? .6 : .56; z > .17; z -= .01) {
    const b = S.tables.map((t) => { const [hx, hy] = half(t, turnsOf(t)), [X, Y] = pt(t.x, t.y, V), low = t.shape === "round" ? line : 0; return [X - hx * z, Y - hy * z, X + hx * z, Y + hy * z + low]; });
    const wall = b.every((q) => q[0] >= V.ox + pad && q[1] >= V.oy + pad && q[2] <= V.ox + RH * V.kx - pad && q[3] <= V.oy + RW * V.ky - pad);
    if (wall && (!df || b.every((q) => q[2] <= df[0] || df[2] <= q[0] || q[3] + 5 <= df[1] || df[3] + 3 <= q[1])) && b.every((q, i) => b.every((r, j) => j <= i || q[2] + air <= r[0] || r[2] + air <= q[0] || q[3] + air <= r[1] || r[3] + air <= q[1]))) return z;
  }
  return bare ? 0 : .17;
};

/* ----- names on tables ----- */
const nameSize = (s = 1) => isPhone() || s * U.R < 34 ? 13 : innerHeight >= 860 ? 17 : 15;
const cntSize = (s = 1) => isPhone() || s * U.R < 34 ? 12 : 13;
/* what stands under somebody's name, and whose table it is */
const subSize = () => isPhone() ? 12 : 13;
/* the least width a name can be read in: over two lines, if it has a space */
const wrapW = (n, fs = 15) => { let m = textW(n, fs); for (const x of n.matchAll(/ /g)) m = Math.min(m, Math.max(textW(n.slice(0, x.index), fs), textW(n.slice(x.index + 1), fs))); return m; };
/* a long name over two lines, broken where the lines come out most alike */
const halves = (s, px) => { let best = [s, ""], m = 1e9; for (const x of s.matchAll(/[ -]/g)) { const a = s.slice(0, x.index + (x[0] === "-" ? 1 : 0)), b = s.slice(x.index + 1); if (b.length < 2) continue; /* an initial stays with its name */ const w = Math.max(textW(a, px, 600), textW(b, px, 600)); if (w < m) { m = w; best = [a, b]; } } return best; };
const twoLines = (s, px, max) => { return halves(s, px).filter(Boolean).map((q) => esc(cut(q, px, 600, max))).join("<br>"); };
const cut = (s, px, w, max) => { if (textW(s, px, w) <= max) return s; const to = (n) => s.slice(0, n).replace(/[\s-]+$/, "") + "…"; let n = s.length; while (n > 1 && textW(to(n), px, w) > max) n--; return to(n); };
/* inside the table where they fit, one size smaller if that is what it takes, and under it where they don't.
   room is how wide they may be under it, lines how many. With one line and no space, the name stays and the count goes: the chairs say it.
   0 is names only, all of them under, and -1 the same, a size smaller. out: under, even where it would fit inside */
const coming = (t) => S.going && S.view === "room" ? S.going.moves.filter((m) => m.id === t.id).length : 0;
/* the leaf on a table's card and on the sign stands on the table too, where the table is big enough for it, its name and its count. All the tables
   in a room carry one or none does, so it is asked of the widest count there is */
const leafy = (s) => { const r = U.R * s - 1, cs = cntSize(s), h = (r * .76 * LEAF[1] / LEAF[0] + 5 + .72 * nameSize(s) + cs + 5) / 2 + 1; return h < r && 2 * Math.sqrt(r * r - h * h) >= textW("10 of 10", cs) + 8; };
/* on a laptop there is room for a small one, over a name of 13px */
const weeLeaf = (s) => !isPhone() && S.view === "room" && !leafy(s) && U.R * s >= 31;
const midLeaf = (s) => leafy(s) || weeLeaf(s) ? { x: 0, y: 0, w: Math.min(56, U.D * s * .74) } : null;
/* The same table at the same size has the same words, and a room is laid out some two thousand times before the best way is found. So each answer is kept, with everything it hangs on in its key. Whoever asks gets one of their own, which they may change */
const fitted = new Map(), labelOf = (t, s, turns, room = 170, lines = 2, out = false) => {
  const key = `${t.name}|${taken(t) + coming(t)}|${t.cap}|${t.shape}|${t.sides}|${s}|${turns}|${room}|${lines}|${out}|${innerWidth}|${innerHeight}|${S.view}|${S.arrange === true}|${wides.at}`; let l = fitted.get(key);
  if (!l) { if (fitted.size > 12000) fitted.clear(); fitted.set(key, l = fitWords(t, s, turns, room, lines, out)); } return { ...l, name: { ...l.name }, cnt: { ...l.cnt }, ...(l.leaf && { leaf: { ...l.leaf } }) };
};
const fitWords = (t, s, turns, room, lines, out) => {
  const fs0 = lines < 0 ? 12 : nameSize(s), cs = cntSize(s), cnt = `${taken(t) + coming(t)} of ${t.cap}`, cw = textW(cnt, cs), [, hy] = half(t, turns), sizes = [fs0, { 17: 15, 15: 13, 13: 12 }[fs0]].filter(Boolean);
  const two = (n, c, fs = fs0) => ({ fs, cs, name: { txt: t.name, ...n }, cnt: { txt: cnt, ...c }, low: 0 });
  const under = () => {
    const fs = fs0, nw = textW(t.name, fs, 600), wood = t.shape === "long" && t.sides === 1 && turns % 4 === 0, gap = S.arrange === true ? Math.max(3, (wood ? 6 : 8) * s + 4 - .28 * fs) : 3, y = (wood ? U.D / 2 : hy) * s + fs + gap, tot = nw + 6 + cw;
    const wide1 = (z) => 2 * Math.sqrt(Math.max(0, (U.R * s - 1) ** 2 - (z / 2) ** 2)), brief = cnt.replace(" of ", "/"), c1 = [cs, 12, 11].find((z) => z <= cs && wide1(z) >= Math.max(textW(brief, z), textW("10/10", z)) + (z < cs ? 1.5 : 3)), in1 = wide1(cs) >= Math.max(cw, textW("10 of 10", cs)) + 4 ? cnt : / of /.test(cnt) && c1 ? brief : "", cs1 = in1 === brief && c1 ? c1 : cs; // a little smaller before it goes: that is how they see at a glance who has room
    const own1 = leafy(s) ? U.R * s * .7 : weeLeaf(s) ? 20 : 0; // its leaf stays on it, over the count, as on all the others
    if (t.shape === "round" && lines > 0 && in1) { const [a, b] = nw > room && lines > 1 ? halves(t.name, fs) : [t.name], lh = fs + 3; return { fs, cs: cs1, name: { txt: cut(a, fs, 600, room), ...(b ? { more: cut(b, fs, 600, room), lh } : {}), x: 0, y }, cnt: { txt: in1, x: 0, y: .36 * cs1 + (own1 ? own1 * .42 : 0) }, ...(own1 ? { leaf: { x: 0, y: -own1 * .42, w: own1 } } : {}), low: fs + 2 + gap + (b ? lh : 0), out: true, mid: true }; }
    if (lines > 0 && tot <= room) return { ...two({ x: -tot / 2 + nw / 2, y }, { x: tot / 2 - cw / 2, y }), low: fs + 2 + gap, out: true };
    const txt = cut(t.name, fs, 600, room);
    return { fs, cs, name: { txt, x: 0, y }, cnt: { txt: lines > 1 ? cnt : "", x: 0, y: y + cs + 4 }, low: (lines > 1 ? fs + cs + 6 : fs + 2) + gap, out: true };
  };
  if (t.shape === "round") {
    // the two lines go wherever in the circle they both fit
    const r = U.R * s - 1, chord = (d) => d < r ? 2 * Math.sqrt(r * r - d * d) : 0;
    if (lines < 1 || out) return under();
    if (leafy(s)) for (const fs of sizes) { const w = r * .76, h = w * LEAF[1] / LEAF[0], gap = cs + 5, all = h + 5 + .72 * fs + gap, y = all / 2 - gap; if (chord(Math.max(Math.abs(y), Math.abs(y - .72 * fs))) >= textW(t.name, fs, 600) + (fs < fs0 ? 5 : 8)) return { ...two({ x: 0, y }, { x: 0, y: y + gap }, fs), leaf: { x: 0, y: (h - all) / 2, w } }; }
    /* a name of their own can be longer than a leaf's. It stays in the circle, with its leaf, like all the others: smaller first, then over two lines under a smaller leaf, and only what is longer than that ends in three dots. The whole of it is on the table when it is opened */
    if (leafy(s) && lines > 0) {
      const at2 = (y, fs) => chord(Math.max(Math.abs(y), Math.abs(y - .72 * fs))), one = (fs, w, fit) => { const h = w * LEAF[1] / LEAF[0], gap = cs + 4, all = h + 4 + .72 * fs + gap, y = all / 2 - gap, wide = at2(y, fs) - 5; return !fit && textW(t.name, fs, 600) > wide ? null : { ...two({ txt: cut(t.name, fs, 600, wide), x: 0, y }, { x: 0, y: y + gap }, fs), leaf: { x: 0, y: (h - all) / 2, w } }; };
      const l = one(14, r * .7) || one(13, r * .66); if (l) return l;
      for (const fs of [15, 14, 13, 12]) { const [a, b] = halves(t.name, fs); if (!b) break; const w = r * .5, h = w * LEAF[1] / LEAF[0], lh = fs + 2, gap = cs + 2, all = h + 3 + .72 * fs + lh + gap, y = all / 2 - gap - lh; if (at2(y, fs) >= textW(a, fs, 600) + 4 && at2(y + lh, fs) >= textW(b, fs, 600) + 4 && chord(y + lh + gap) >= cw + 4) return { ...two({ txt: a, more: b, lh, x: 0, y }, { x: 0, y: y + lh + gap }, fs), leaf: { x: 0, y: (h - all) / 2, w } }; }
      const W = t.name.split(" "), fs = 12, w = r * .46, h = w * LEAF[1] / LEAF[0], lh = fs + 2, gap = cs + 1, all = h + 2 + .72 * fs + lh + gap, y = all / 2 - gap - lh, room1 = at2(y, fs) - 2; let a = W[0], i = 1; while (i < W.length - 1 && textW(`${a} ${W[i]}`, fs, 600) <= room1) a += " " + W[i++];
      if (W.length > 1 && textW(a, fs, 600) <= room1) return { ...two({ txt: a, more: cut(W.slice(i).join(" "), fs, 600, at2(y + lh, fs) - 2), lh, x: 0, y }, { x: 0, y: y + lh + gap }, fs), leaf: { x: 0, y: (h - all) / 2, w } };
      return one(12, r * .62) || one(13, r * .66, true);
    }
    if (weeLeaf(s)) for (const fs of sizes) { const w = 18, h = w * LEAF[1] / LEAF[0], gap = cs + 2, all = h + 3 + .72 * fs + gap, y = all / 2 - gap; if (chord(Math.max(Math.abs(y), Math.abs(y - .72 * fs))) >= textW(t.name, fs, 600) + 3 && chord(y + gap) >= cw + 3) return { ...two({ x: 0, y }, { x: 0, y: y + gap }, fs), leaf: { x: 0, y: (h - all) / 2, w } }; }
    for (const fs of sizes) { const nw = textW(t.name, fs, 600), gap = cs + (fs < 15 ? 2 : 5); for (let y = -2; y > -12; y--) if (chord(Math.abs(y - fs * .72)) >= nw + 2 && chord(y + gap + 1) >= cw + 2) return two({ x: 0, y }, { x: 0, y: y + gap }, fs); }
    if (isPhone() && lines > 0) { const nw = textW(t.name, 12, 600); if (Math.max(Math.hypot(nw / 2, 11), Math.hypot(cw / 2, 12)) <= r + 4 && amongChairs(t, s, dotScale(s), nw, -11, cw, 12)) return two({ x: 0, y: -2 }, { x: 0, y: 12 }, 12); } // on a small phone the two lines may run over the edge of the table by a hair, before the count is left out
    if (/[ -]/.test(t.name)) for (const fs of sizes) { const [a, b] = halves(t.name, fs), lh = fs + 1, gap = cs + (fs < 15 ? 2 : 4), y = (.72 * fs - lh - gap) / 2; if (b && chord(Math.abs(y - fs * .72)) >= textW(a, fs, 600) + 2 && chord(Math.max(Math.abs(y + lh), Math.abs(y + lh - fs * .72))) >= textW(b, fs, 600) + 2 && chord(y + lh + gap + 1) >= cw + 2) return two({ txt: a, more: b, lh, x: 0, y }, { x: 0, y: y + lh + gap }, fs); }
    /* in a room full of tables a long name is smaller before it lies on the floor by itself: there it is nobody's. In circles where even that doesn't get the longest one inside, every name stands under its table */
    const wee = S.view === "room" && !isPhone() && lines > 0 && r > 23.5; if (wee) for (const [fs, c3] of [14, 13, 12, 11].filter((v) => v < sizes.at(-1)).map((v) => [v, cnt]).concat([[12, cnt.replace(" of ", "/")], [11, cnt.replace(" of ", "/")]])) { const nw = textW(t.name, fs, 600), c2 = Math.min(cs, Math.max(11, fs - 1)), gap = c2 + 2, cw2 = textW(c3, c2); for (let y = 4; y > -8; y--) if (chord(Math.max(Math.abs(y), Math.abs(y - fs * .72))) >= nw + .5 && chord(y + gap) >= cw2 + 1) return { ...two({ x: 0, y }, { txt: c3, x: 0, y: y + gap }, fs), cs: c2 }; }
    // and the longest of them all goes across the very middle, its letters a hair closer
    if (wee && t.name.length > 5 && textW(t.name, 11, 600) - .24 * t.name.length <= 2 * Math.sqrt(Math.max(0, (r + 1) ** 2 - 16))) { const c3 = cnt.replace(" of ", "/"); return { ...two({ x: 0, y: 4 }, { txt: chord(17) >= textW(c3, 11) + 1 ? c3 : "", x: 0, y: 17 }, 11), cs: 11, ls: -.24 }; }
    const fs = fs0, nw = textW(t.name, fs, 600); if (chord(fs * .4) >= nw + 6) return { ...two({ x: 0, y: fs * .35 }, { x: 0, y: hy * s + cs + 4 }), low: cs + 6 };
    return under();
  }
  const L = longLen(t) * s - 20, D = U.D * s;
  for (const fs of sizes) {
    const nw = textW(t.name, fs, 600), tot = nw + (lines > 0 ? 9 + cw : 0); if (D < fs + (lines < 1 ? 2 : 3) || tot > L) continue;
    if (lines < 1) return two(slant(turns) ? onSlant(turns, 0, fs * .35) : turns % 2 ? { x: fs * .35, y: 0, r: -90 } : { x: 0, y: fs * .35 }, { txt: "", x: 0, y: 0 }, fs);
    const w = !out && fs === fs0 && (leafy(s) || weeLeaf(s)) ? Math.min(44, D * .74) : 0, k = w && tot + w + 8 <= L ? w + 8 : 0, a = k + nw / 2 - (tot + k) / 2, b = (tot + k) / 2 - cw / 2, c = w / 2 - (tot + k) / 2, q = fs * .35; if (slant(turns)) return { ...two(onSlant(turns, a, q), onSlant(turns, b, q), fs), leaf: !k ? null : { ...onSlant(turns, c, 0), w } };
    return { ...(turns % 2 ? two({ x: q, y: -a, r: -90 }, { x: q, y: -b, r: -90 }, fs) : two({ x: a, y: q }, { x: b, y: q }, fs)), leaf: !k ? null : turns % 2 ? { x: 0, y: -c, r: -90, w } : { x: c, y: 0, w } };
  }
  return under();
};

/* words along a table that stands at an angle: read from left to right, however it was turned */
const onSlant = (turns, x, y) => { let r = turns * 90 % 180; if (r > 90) r -= 180; if (r <= -90) r += 180; const c = Math.cos(r * Math.PI / 180), s = Math.sin(r * Math.PI / 180); return { x: x * c - y * s, y: x * s + y * c, r: f2(r) }; };
/* the name alone, inside a round table that is too small for its count as well: the chairs say how many. Null where it doesn't fit */
const inner = (t, s) => { const r = U.R * s - 1; for (const fs of [13, 12]) if (textW(t.name, fs, 600) + 4 <= 2 * Math.sqrt(Math.max(0, r * r - (fs * .36) ** 2))) return { fs, cs: 12, name: { txt: t.name, x: 0, y: fs * .35 }, cnt: { txt: "", x: 0, y: 0 }, low: 0 }; return null; };
/* who sits at a table, in as many words as there is room for: Mara's school friends, or Mara's school */
const crowdAt = (t, max) => { const g = t.id !== "top" && kindOf(t)?.g; if (!g) return null; const long = cap1(g), short = long.replace(/^(\S+'s \S+) friends$/, "$1"), txt = [long, short].find((q) => textW(q, subSize()) <= max); return txt ? { txt, w: textW(txt, subSize()) } : null; };
/* a long table with chairs on both sides has no clear floor under it, and room on itself: there whose it is stands behind its name and its count, on the same line */
const crowdOn = (t, a, s) => { const c = a.lab.cnt, k = t.shape === "long" && c.txt && a.turns % 1 === 0 && crowdAt(t, longLen(t) * s); if (!k) return null; const up = a.turns % 2, x = (up ? -c.y : c.x) + textW(c.txt, a.lab.cs) / 2 + 16 + k.w / 2; return x + k.w / 2 > longLen(t) * s / 2 - 12 ? null : up ? { txt: k.txt, x: c.x, y: -x, r: -90 } : { txt: k.txt, x, y: c.y }; };
/* names are inside their tables or under them, never some of each: when a third can't hold theirs, the rest come out too */
const outside = (l) => { const r = l.filter(([t]) => t.shape === "round"), n = r.filter(([, lab]) => lab.out).length; return n > 0 && n < r.length && 3 * n >= r.length; };

/* ----- the two ways of standing ----- */
const gridPose = (R) => {
  const at = new Map(), top = S.tables.find((t) => t.id === "top" && t.shape === "long" && !t.rot), rest = S.tables.filter((t) => t !== top);
  const best = { s: 0 }, full = rest.length > 16, [px, py] = full ? [16, 9] : [24, 14]; let topH = top ? clamp(R.h * .2, 70, 150) : 0, H = R.h - topH, bare = false;
  /* the words under a table, as wide as its place is. How far they reach down is the same for every one of them, so the tables in a row stand in line */
  const way = (t) => t.shape === "long" && t.sides === 2 ? 0 : whole((t.rot || 0) / 90), words = (t, s, cw, out) => labelOf(t, s, way(t), cw - 12, bare ? 0 : 2, out), lowest = (s, cw) => { const out = outside(rest.map((t) => [t, words(t, s, cw)])); return Math.max(0, ...rest.map((t) => words(t, s, cw, out).low)); };
  const lay = (more) => { best.s = 0; for (let c = 1; c <= Math.max(1, Math.min(rest.length, 12)); c++) {
    const r = Math.ceil(rest.length / c) || 1, cw = R.w / c, ch = H / r;
    const most = (low) => rest.reduce((m, t) => { const [hx, hy] = half(t, way(t)); return Math.min(m, (cw - px) / (2 * hx), (ch - py - low - more) / (2 * hy)); }, 1.24);
    let s = most(0); for (let k = 0, l; k < 4 && s > 0 && (l = lowest(s, cw)) && most(l) < s; k++) s = most(l);
    if (s > best.s + .004) Object.assign(best, { s, c, r, cw, ch, low: lowest(s, cw) });
  } };
  // under each table, whose it is: when there is room for that under every one of them, and every name is inside
  let crowds = null; if (rest.length) { lay(18); const l = new Map(rest.map((t) => [t.id, crowdAt(t, best.cw - 10)])); if (best.s > .56 && !best.low && rest.every((t) => l.get(t.id) || !kindOf(t)) && [...l.values()].some(Boolean)) crowds = l; else {
    /* many tables: the top one takes no more than it needs, and when the counts cost every table a good part of its size it is the names alone. The chairs say how full it is */
    const again = () => { lay(0); if (full && top) for (let k = 0; k < 2; k++) { topH = clamp(2 * half(top)[1] * best.s * 1.05 + 20, 48, topH); H = R.h - topH; lay(0); } }, h0 = topH; again();
    if (best.low) { const a = [{ ...best }, topH]; bare = true; topH = h0; H = R.h - topH; again(); if (best.s < a[0].s * 1.1) { bare = false; Object.assign(best, a[0]); topH = a[1]; H = R.h - topH; } }
  } }
  if (top) { const [hx, hy] = half(top), s = Math.min(best.s || 1, (R.w - 24) / (2 * hx), (topH - 8) / (2 * hy)), drop = top.sides === 1 ? (U.off + U.dr - U.D / 2) / 2 * s : 0; at.set(top.id, { x: R.x + R.w / 2, y: R.y + topH / 2 - 4 + drop, s, w: Math.min(R.w, 2 * hx * s + 40), h: topH - 6, dy: -drop }); }
  const out = best.c ? outside(rest.map((t) => [t, words(t, best.s, best.cw)])) : false;
  rest.forEach((t, i) => {
    const c = i % best.c, r = Math.floor(i / best.c), low = best.low + (crowds ? 18 : 0);
    at.set(t.id, { x: R.x + (c + .5) * best.cw, y: R.y + topH + (r + .5) * best.ch - low / 2, s: best.s, w: best.cw - 8, h: best.ch - 8, dy: low / 2 });
  });
  for (const t of S.tables) { const a = at.get(t.id); a.turns = way(t); a.lab = t === top ? labelOf(t, a.s, a.turns, a.w - 8, 2) : words(t, a.s, best.cw, out); const k = crowds?.get(t.id); if (k) a.lab.sub = { txt: k.txt, x: 0, y: half(t, a.turns)[1] * a.s + 17 }; }
  return { mode: "grid", at, V: null, s: best.s, R };
};
/* a name that would be cut under its table looks for clear floor first: in two lines, a little smaller, or over the table. Only what has no place at all ends in three dots */
const roomier = (t, at, s, B, V, outer) => {
  const a = at.get(t.id); let l = a.lab; if (t.shape !== "round" || !/…/.test(l.name.txt + (l.name.more || ""))) return; if (!l.out) l = outer(t, a); const hy = half(t, a.turns)[1] * s, d = S.dance;
  const solid = [...S.tables.filter((q) => q !== t).map((q) => { const b = at.get(q.id), [x, y] = half(q, b.turns); return [q.shape === "round", b.x, b.y, x * s + 1, y * s + 1]; }), ...(d.on && d.w ? [[false, ...pt(d.x, d.y, V), d.w * V.kx / 2 + 3, d.h * V.ky / 2 + 3]] : [])], free = (r) => r[0] > B.x + 4 && r[2] < B.x + B.w - 4 && r[1] > B.y + 3 && r[3] < B.y + B.h - 3 && solid.every(([round, X, Y, w, h]) => (round ? Math.hypot(clamp(X, r[0], r[2]) - X, clamp(Y, r[1], r[3]) - Y) > w : !hits4(r, [X - w, Y - h, X + w, Y + h])));
  for (const fs of [l.fs, 13, 12, 11].filter((z, i, all) => z <= l.fs && all.indexOf(z) === i)) for (const [two, up] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const L = two ? halves(t.name, fs) : [t.name], lh = fs + 2, y = up ? -hy - 4 - (two ? lh : 0) : hy + fs + 2; if (two && !L[1]) continue; const r = L.map((x, i) => { const w = textW(x, fs, 600) / 2, Y = a.y + y + i * lh; return [a.x - w, Y - .76 * fs, a.x + w, Y + .2 * fs]; }); if (!r.every(free)) continue;
    Object.assign(l, { fs, name: { txt: L[0], ...(two ? { more: L[1], lh } : {}), x: 0, y }, low: up ? 0 : fs + 4 + (two ? lh : 0), ...(up ? { box: [Math.min(...r.map((q) => q[0])) - a.x, y - fs, Math.max(...r.map((q) => q[2])) - a.x, -hy] } : {}) }); a.lab = l; return;
  }
};
const floorPose = (R, mode) => {
  const seat = mode === "grid", V0 = floorView(R, seat), V1 = mode === "floor" ? leansOver(V0) : V0, at = new Map(), stay = S.arrange ? S.sel : null; let V = V0, s = V.up ? 0 : V.kx, sp = null, own = null, crowds = null;
  if (seat) {
    // in half the width the tables step a little closer together, as big as leaves every name inside. Too many for that, and they stand in rows instead
    const inside = (z) => { const l = new Map(S.tables.map((t) => [t.id, labelOf(t, z, turnsOf(t))])); return [...l.values()].every((q) => !q.out && !q.low) && l; }, far = (z) => 40 + (1.2 - z) * 130;
    for (let z = 1.2; z >= .5 && !own; z -= .01) { const l = inside(z); if (!l) break; if ((sp = gather(V, z, null, far(z), null, true))) { own = l; s = z; } }
    if (!own) return null;
    const k = new Map(S.tables.map((t) => [t.id, crowdAt(t, 150)])); if ([...k.values()].some(Boolean) && S.tables.every((t) => k.get(t.id) || !kindOf(t) || t.id === "top")) for (let z = s; z >= Math.max(.5, s - .16) && !crowds; z -= .01) { const l = inside(z), q = l && gather(V, z, null, far(z), k, true); if (!l) break; if (q) { own = l; s = z; sp = q; crowds = k; } }
    // the two sides of the room are drawn as each other's mirror, for a table hardly smaller
    for (let z = s, z1 = Math.max(.42, s - (S.tables.some((t) => t.shape === "long" && t.sides === 2) ? .1 : .05)); z >= z1; z -= .01) { const l = inside(z), q = l && gather(V, z, null, far(z), crowds, true, 0, true); if (q) { own = l; s = z; sp = q; break; } }
  } else if (V.up && mode === "floor") {
    // a name under its table costs a line of floor. So every name goes inside, on tables as big as that leaves room for; and then, when
    // there is a place for it under every table, whose table it is, for a table a little smaller
    const inside = (z) => [...(z * U.R > 22 ? [labelOf] : []), inner].map((f) => new Map(S.tables.map((t) => [t.id, t.shape === "round" ? f(t, z, turnsOf(t)) : labelOf(t, z, turnsOf(t))]))).find((l) => [...l.values()].every((q) => q && !q.out && !q.low));
    const fig = [R.w, R.h, ...S.tables.map((t) => [t.id, t.shape, t.cap, t.sides, (t.rot || 0) % 180])].join(), had = S.arrange && floorPose.kept?.fig === fig ? floorPose.kept.z : 0, far = (z) => 24 + (.62 - z) * 200;
    // the one just put down stays where it was put, or settles a little with the rest
    const fit = (z, most) => gather(V, z, stay, most) || (stay && gather(V, z, stay, most, null, false, 36 + Math.max(0, (had || .5) - z) * 250));
    if (had) { const l = inside(had), q = l && fit(had, 110); if (q) { own = l; s = had; sp = q; } }
    for (let z = had || .62; z >= .3 && !own; z -= .01) { const l = inside(z); if (!l) break; if ((sp = fit(z, far(z)))) { own = l; s = z; } }
    if (own && S.arrange && !had && !stay) { const z = Math.max(.3, s * .93), l = inside(z), q = l && gather(V, z, stay, far(z)); if (q) { own = l; s = z; sp = q; } }
    const wish = (f, down) => { for (loose = 0; loose < 2; loose++) for (let z = Math.min(Math.max(s, .62), s + (down ? .01 : 0)), z1 = s - down - .005; z > z1; z -= .01) { const l = inside(z), q = l && f(z); if (q) { own = l; s = z; sp = q; loose = 2; return true; } } loose = 2; return false; };
    if (own) wish((z) => fit(z, had ? 110 : far(z)), S.arrange ? 0 : .02);
    floorPose.kept = own ? { fig, z: s } : null;
    if (own && !S.arrange) { const k = new Map(S.tables.map((t) => [t.id, crowdAt(t, 96)])); if ([...k.values()].some(Boolean) && S.tables.every((t) => k.get(t.id) || !kindOf(t) || t.id === "top")) for (let z = s; z >= Math.max(.4, s - .16) && !crowds; z -= .01) { const l = inside(z), q = l && gather(V, z, stay, far(z), k); if (!l) break; if (q) { own = l; s = z; sp = q; crowds = k; } } if (crowds) wish((z) => gather(V, z, stay, far(z), k), .03); }
    if (!own) { s = fitScale(V, false); sp = null; for (let z = .28; z > s + .005 && !sp; z -= .01) if ((sp = spread(V, z, stay) || (stay && spread(V, z)))) s = z; }
  } else if (V.up) s = fitScale(V, mode === "mini");
  const spot = (t) => sp ? sp.get(t.id) : pt(t.x, t.y, V);
  // a name under a table stops short of the one beside it, and of the table below
  const space = (t, X, Y, hy) => { let w = V.up ? 150 : Math.max(120, 230 * s), l = Y + hy * s + 38 > V.oy + (V.up ? RW : RH) * V.ky ? 1 : 2; for (const o of S.tables) if (o !== t) { const [x, y] = spot(o), dx = Math.abs(x - X); if (Math.abs(y - Y) < 26) w = Math.min(w, dx - 10); if (y > Y && dx < 90 && y - Y < (hy + half(o, turnsOf(o))[1]) * s + 38) l = 1;
      if (V.up || S.tables.length > 30) { const [ox, oy] = half(o, turnsOf(o)), d = Math.max(0, Math.abs(y - Y - hy * s - 11) - 8), R = ox * s + 3, k = 2 * (dx - (o.shape === "round" ? Math.sqrt(Math.max(0, R * R - d * d)) : R)); if (d < oy * s + 3 && k >= 56) w = Math.min(w, k); } }
    if (S.dance.on && S.dance.w) { const [x, y] = pt(S.dance.x, S.dance.y, V), a = (V.up ? S.dance.h : S.dance.w) * V.kx / 2, b = (V.up ? S.dance.w : S.dance.h) * V.ky / 2, dx = Math.abs(X - x) - a, y0 = Y + hy * s; if (dx > 0 && y0 < y + b && y0 + 34 > y - b) w = Math.min(w, 2 * dx - 6); }
    return [Math.max(40, w), l]; };
  for (const t of S.tables) {
    const [x, y] = spot(t), turns = turnsOf(t), [hx, hy] = half(t, turns);
    at.set(t.id, { x, y, s, turns, bare: mode === "mini" && s * U.R < 26, lab: own ? own.get(t.id) : labelOf(t, s, turns, ...space(t, x, y, hy)), w: Math.max(44, 2 * hx * s + 10), h: Math.max(44, 2 * hy * s + 10), dy: 0 });
    const k = crowds?.get(t.id); if (k) at.get(t.id).lab.sub = { txt: k.txt, x: 0, y: hy * s + 14 };
  }
  if (outside(S.tables.map((t) => [t, at.get(t.id).lab]))) for (const t of S.tables) { const a = at.get(t.id); a.lab = labelOf(t, s, a.turns, ...space(t, a.x, a.y, half(t, a.turns)[1]), true); }
  // on a crowded phone, and with more than thirty tables, it is names only, for every table or for none
  if ((V.up || S.tables.length > 30) && !own && S.tables.some((t) => !at.get(t.id).lab.cnt.txt)) for (const t of S.tables) { const a = at.get(t.id); a.lab = labelOf(t, s, a.turns, space(t, a.x, a.y, half(t, a.turns)[1])[0], 0); }
  if (mode !== "mini") upright(at, V, s);
  const o = mode === "floor" && S.open && T(S.open), B0 = { x: V.ox, y: V.oy, w: (V.up ? RH : RW) * V.kx, h: (V.up ? RW : RH) * V.ky }; let B = B0, Bo = B0;
  // where a big wedding has the names under its tables, those of the last row would lie on the wall. These tables stand as much higher as that takes, when the ones around them leave the room
  if (mode === "floor" && !V.up && !S.arrange) for (const t of S.tables) {
    const a = at.get(t.id), [hx, hy] = half(t, a.turns), over = a.lab.out ? a.y + hy * s + a.lab.low - (B.y + B.h - 4) : 0; if (over <= 0 || over > 30) continue;
    if (S.tables.every((q) => { if (q === t) return true; const b = at.get(q.id), [x, y] = half(q, b.turns), dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - over - b.y); return t.shape === "round" && q.shape === "round" ? Math.hypot(dx, dy) > (hx + x) * s + 2 : dx > (hx + x) * s + 2 || dy > (hy + y) * s + 2; })) a.y -= over;
  }
  if (mode === "floor" && !V.up) for (const t of S.tables) roomier(t, at, s, B0, V, (t, a) => labelOf(t, s, a.turns, ...space(t, a.x, a.y, half(t, a.turns)[1]), true));
  // words under a round table leave a line for the name of whoever sits at the foot of it
  if (mode === "floor" && !V.up && s * U.R >= 30) for (const t of S.tables) {
    const a = at.get(t.id), l = a.lab; if (t.shape !== "round" || !l.low || a.y + half(t)[1] * s + l.low + 18 > B.y + B.h - 4 || !chairs(t, a.turns).some(([, , g], i) => t.seats[i] && Math.abs(Math.cos(g)) < .26 && Math.sin(g) > 0)) continue;
    if (l.out) l.name.y += 18; if (!l.mid) l.cnt.y += 18; l.low += 18;
  }
  // with the names put away, each table says under it whose it is, wherever that is clear of everything else on the floor
  if (mode === "floor" && !V.up && !S.every && s >= .5) {
    const solid = S.tables.map((t) => { const a = at.get(t.id), [hx, hy] = half(t, a.turns); return [t, a.x, a.y, hx * s + 3, hy * s + 3]; }), d = S.dance; if (d.on && d.w) solid.push([null, ...pt(d.x, d.y, V), d.w * V.kx / 2 + 3, d.h * V.ky / 2 + 3]); for (const q of firmAt(V)) solid.push([null, q.x, q.y, q.hw + 3, q.hh + 3]);
    for (const t of S.tables) {
      if (t.shape === "long" && at.get(t.id).lab.over) { // one that stands on end has its name over it, and whose it is behind that, on the same line, as far as what is beside it leaves room
        const a = at.get(t.id), { name: n, cnt: c, fs, cs } = a.lab, w = textW(t.name, fs, 600) / 2 + textW(c.txt, cs) / 2 + c.x - n.x, Y = a.y + n.y - 5; let room = 2 * Math.min(a.x - B.x, B.x + B.w - a.x) - 16;
        for (const [q, X, Y1, hw, hh] of solid) { if (q === t) continue; const b = q && at.get(q.id), dx = Math.abs(X - a.x); if (b?.lab.over && Math.abs(b.y + b.lab.name.y - 5 - Y) < 18) room = Math.min(room, dx - 14); else if (Math.abs(Y1 - Y) < (q?.sides === 1 && q.shape === "long" && b.turns % 4 === 0 && Y > Y1 ? U.D / 2 * s : hh) + 9) /* the top table has nobody below it */ room = Math.min(room, 2 * (dx - hw - 6)); }
        const k = crowdAt(t, room - w - 12), by = k && (k.w + 12) / 2; if (k) { const x1 = c.x + textW(c.txt, cs) / 2; n.x -= by; c.x -= by; a.lab.sub = { txt: k.txt, x: x1 - by + 12 + k.w / 2, y: n.y }; } continue;
      }
      const a = at.get(t.id), k = !a.lab.low && !a.lab.out && crowdAt(t, 170); if (!k) continue; const y = half(t, a.turns)[1] * s + 14, r = [a.x - k.w / 2 - 4, a.y + y - 11, a.x + k.w / 2 + 4, a.y + y + 4];
      if (r[0] > B.x + 6 && r[2] < B.x + B.w - 6 && r[3] < B.y + B.h - 4 && solid.every(([q, X, Y, w, h]) => q === t || (q?.shape === "round" ? Math.hypot(clamp(X, r[0], r[2]) - X, clamp(Y, r[1], r[3]) - Y) > w : !hits4(r, [X - w, Y - h, X + w, Y + h])))) a.lab.sub = { txt: k.txt, x: 0, y }; else if (t.shape === "long") { const on = crowdOn(t, a, s); if (on) a.lab.sub = on; }
    }
    if (S.house) apartUnder(at);
  }
  // the small finished room has names under its tables too, when there is a place for every one of them
  if (mode === "mini" && s * U.R < 26) {
    const lab = new Map(S.tables.map((t) => { const a = at.get(t.id); return [t.id, labelOf(t, s, a.turns, space(t, a.x, a.y, half(t, a.turns)[1])[0], V.up ? -1 : 0)]; }));
    const clear = S.tables.every((t) => { const a = at.get(t.id), l = lab.get(t.id), end = a.y + half(t, a.turns)[1] * s + l.low, w = textW(l.name.txt, l.fs, 600) / 2; return !l.low || (end <= B.y + B.h - 4 && S.tables.every((q) => { const b = at.get(q.id), [hx, hy] = half(q, b.turns); return b.y <= a.y || b.y - hy * s >= end || Math.abs(b.x - a.x) >= hx * s + w; })); });
    // or beside them, when it is height that is short
    const by = new Map(S.tables.map((t) => { const a = at.get(t.id), u = lab.get(t.id), w = textW(t.name, 12, 600); return [t.id, t.shape === "round" ? { ...u, fs: 12, name: { txt: t.name, x: half(t, a.turns)[0] * s + 6 + w / 2, y: 4 }, cnt: { ...u.cnt, txt: "" }, low: 0, out: true } : t.sides === 1 && a.turns % 2 ? { ...u, fs: 12, name: { txt: t.name, x: a.turns % 4 === 1 ? -U.D * s / 2 - 5 : U.D * s / 2 + 14, y: 0, r: -90 }, cnt: { ...u.cnt, txt: "" }, low: 0, out: true } : u]; }));
    const box = (t) => { const a = at.get(t.id), l = by.get(t.id), w = textW(l.name.txt, l.fs, 600) / 2; return l.name.r ? [a.x + l.name.x - l.fs, a.y - w - 2, a.x + l.name.x + 3, a.y + w + 2] : [a.x + l.name.x - w - 2, a.y + l.name.y - l.fs, a.x + l.name.x + w + 2, a.y + l.name.y + 3]; }, solid = S.tables.map((t) => { const a = at.get(t.id), [x, y] = half(t, a.turns); return [t, [a.x - x * s, a.y - y * s, a.x + x * s, a.y + y * s]]; });
    if (S.dance.on && S.dance.w) { const [x, y] = pt(S.dance.x, S.dance.y, V), w = (V.up ? S.dance.h : S.dance.w) * V.kx / 2, h = (V.up ? S.dance.w : S.dance.h) * V.ky / 2; solid.push([null, [x - w, y - h, x + w, y + h]]); }
    const good = clear || S.tables.every((t) => { const b = box(t); return b[0] > B.x + 4 && b[2] < B.x + B.w - 4 && b[3] < B.y + B.h - 4 && solid.every(([q, r]) => q === t || !hits4(b, r)) && S.tables.every((q) => q === t || !hits4(b, box(q))); });
    if (good) for (const t of S.tables) Object.assign(at.get(t.id), { bare: false, lab: (clear ? lab : by).get(t.id) });
  }
  // somebody leans over one of them: the floor comes closer, inside its walls, and the others fall back. All that is written on them and stands round them stays as it is, and the whole of each is drawn a little smaller (k), so it is one thing that moves and not thirty
  const lift = V1.lift; if (V1 !== V) { const a = o && at.get(o.id), l = driftOut(at, o?.id, V, V1, B0), W = l.V, q = W.kx / V.kx; if (a && !lift) Object.assign(a, { x: W.ox + (a.x - V.ox) * q, y: W.oy + (a.y - V.oy) * q }); l.put(); V = W; Bo = within(B0); }
  if (o) {
    // the open table grows where it stands, always whole inside the room, and the others step back from it
    const a = at.get(o.id); a.turns = whole(a.turns); /* one that stands at an angle straightens up, so that everybody's name has a line */ const flat = o.shape === "long" && a.turns % 2 === 0, [hx, hy] = half(o, a.turns), ph = isPhone(); let l1 = 0, r1 = 0, w1 = 0;
    const tall = o.shape === "long" && !flat, [l, r] = flat ? [30, 30] : sidesOf(o, a.turns, ph ? 84 : 150, inPlace?.id === o.id), lid = flat ? o.sides === 2 && ph ? 60 : 48 : o.shape === "round" ? 46 : tall && o.sides === 2 ? 50 : 12, side = Math.max(l, r); if (tall && o.sides === 1) { w1 = Math.max(ph ? 0 : 76, textW(o.name, 17, 600)) + 30; if (a.turns % 4 === 1) l1 = Math.max(l, w1); else r1 = Math.max(r, w1); }
    const L2 = Math.max(l, l1), R2 = Math.max(r, r1), big = Math.min(o.shape === "round" ? (ph ? 1.25 : 1.7) : flat ? o.sides === 1 ? o.gap ? 96 / o.gap : 1.46 : 2 : 1.2, (Bo.w - L2 - R2) / (2 * hx), (Bo.h - (tall ? lid + 14 : 2 * lid)) / (2 * hy));
    // on a computer it is a little smaller when that saves the others a long way
    const grown = (less, far = 1) => { const S2 = Math.max(big * less, .5), [lx, ly] = lift || [0, 0], here = inPlace?.id === o.id && o.shape === "round" && nameBoxes(o, S2, a.turns, [], []), side = (i, k) => Math.max(hx * S2, ...here.map((b) => b[i] * k)) + 8; /* opened under a hand it moves no further than its names need, so that the hand stays on it */
    const x = here ? clamp(a.x, Bo.x + side(0, -1), Bo.x + Bo.w - side(2, 1)) : clamp(a.x + lx * far, Bo.x + L2 + hx * S2, Bo.x + Bo.w - R2 - hx * S2), y = here ? clamp(a.y, Bo.y + side(1, -1), Bo.y + Bo.h - side(3, 1)) : clamp(a.y + ly * far, Bo.y + lid + hy * S2, Bo.y + Bo.h - (tall ? 14 : lid) - hy * S2);
    const who = offerTable() === o && !S.carry ? nowHH().people : [], bx = ([x0, y0, x1, y1]) => ({ x: x + (x0 + x1) / 2, y: y + (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 }), q1 = o.shape === "long" && o.sides === 1 ? (U.off + U.dr - U.D / 2) / 2 * S2 : 0, [ox, oy] = quarter([0, -q1, 0], a.turns);
    const firm = [o.shape === "round" ? { x, y, r: hx * S2, hw: hx * S2, hh: hx * S2 } : { x: x + ox, y: y + oy, hw: hx * S2 - Math.abs(ox), hh: hy * S2 - Math.abs(oy) }, ...nameBoxes(o, S2, a.turns, who.length ? offerSeats(o) : [], who, ph && o.shape === "round" ? [x - B.x, B.x + B.w - x] : null).map(bx), ...(!tall ? [] : [bx(o.sides === 2 ? [-108, -hy * S2 - 44, 108, -hy * S2 - 6] : a.turns % 4 === 1 ? [-U.D / 2 * S2 - w1 - 10, -34, -U.D / 2 * S2, 46] : [U.D / 2 * S2, -34, U.D / 2 * S2 + w1 + 10, 46])])];
    return { S2, x, y, firm }; };
    let g = grown(1); const way = ph ? null : giveWay(at, o, V, B0, grown, lift);
    if (ph) g = furtherOff(at, o, s, V, B, grown); else if (way) { g = grown(way.less, way.far); for (const [id, x, y, k = 1] of way.put) { const b = at.get(id); Object.assign(b, { x, y, ...(k < 1 && { k: (b.k || 1) * k, s: b.s * k, w: b.w * k, h: b.h * k, dy: b.dy * k }) }); } } else { if (lift) g = grown(1, 0); stepBack(at, o, s, B0, g.firm, 90); }
    const { S2, x, y } = g; Object.assign(a, { x, y, s: S2, open: true, w: 2 * hx * S2, h: 2 * hy * S2 }); a.lab = tall ? { fs: a.lab.fs, cs: a.lab.cs, ...headLab(o, a.turns, S2, a.lab.fs, a.lab.cs), low: 0, out: true, leaf: midLeaf(S2) } : labelOf(o, S2, a.turns, 200);
  }
  return { mode, at, V, s, R, B, Bo, B0 };
};
/* what a venue has standing in its room, as boxes on the screen. Nothing without one */
const firmAt = (V, some = () => true) => !S.house ? [] : fixed().filter(some).map((o) => { const [x, y] = pt(o.x, o.y, V), w = o.r || o.w / 2, h = o.r || o.h / 2; return { x, y, hw: (V.up ? h : w) * V.kx, hh: (V.up ? w : h) * V.ky }; });
/* what the names round an open table cover, measured from its middle. The words under a name are at most UNDER wide in the room, over two lines when that is what it takes */
const UNDER = 130;
const nameBoxes = (t, s, turns, off, who, lims) => {
  const side = lims && gapBetween(t, s, turns) < 33, d = U.dr * s * dotScale(s) + 9, flat = t.shape === "long" && turns % 2 === 0, two = !flat && gapBetween(t, s, turns) >= 56 ? UNDER : 0;
  return chairs(t, turns).flatMap(([x, y, a], i) => {
    const p = P[t.seats[i] || (off.includes(i) ? who[off.indexOf(i)] : null)]; if (!p) return []; const X = x * s, Y = y * s, c = Math.cos(a), more = p.al || p.needs || p.veg || p.nr;
    const mid = Math.abs(c) < .26, u = p.al || p.needs ? underName(p, flat ? gapOf(t) * s - 9 : WISH, mid ? 0 : two) : "", l2 = two && !mid && textW(u, subSize()) > UNDER ? halves(u, subSize()) : null, wd = textW(p.n, 15, 600) + (p.al ? 15 : 0), most = !side ? 0 : mid ? clamp(2 * Math.min(...lims) - 24, 90, 200) : lims[c > 0 ? 1 : 0] - Math.abs(X) - d - 4, by = side && !p.nr && [p.al || p.needs ? underName(p, mid ? WISH : Math.min(WISH, most + 20)) : p.veg ? "Vegetarian" : "", p.veg && !p.al ? "veg" : ""].find((x) => x && wd + 7 + textW(x, subSize()) <= most), w = side ? wd + (by ? 7 + textW(by, subSize()) : 0) : Math.max(wd, l2 ? Math.max(...l2.map((x) => textW(x, subSize()))) : u ? textW(u, subSize()) : more ? textW(p.nr ? unanswered(p) : "No reply yet", subSize()) + 2 : 0), h = side ? 20 : l2 ? 52 : more || flat ? 36 : 20;
    if (flat || (t.shape === "round" && Math.abs(c) < .26)) return [Math.sin(a) < 0 ? [X - w / 2, Y - d - h, X + w / 2, Y] : [X - w / 2, Y, X + w / 2, Y + d + h]];
    return [c > 0 ? [X, Y - 10, X + d + w, Y + h - 10] : [X - d - w, Y - 10, X, Y + h - 10]];
  });
};
const sized = (q, s) => ({ dx: q.dx * s, dy: q.dy * s, r: q.r * s, hw: q.r * s, hh: q.r * s });
/* a table as the parts that need floor: what stands there, and the words under it or over it */
const bodyOf = (t, a) => {
  const s = a.s, [hx, hy] = half(t, a.turns), b = a.lab, tilt = slanted(t, a.turns), k = t.shape === "long" && t.sides === 1 ? (U.off + U.dr - U.D / 2) / 2 * s : 0, [dx, dy] = quarter([0, -k, 0], a.turns), p = tilt ? beads(t, a.turns).map((q) => sized(q, s)) : [t.shape === "round" ? { dx: 0, dy: 0, r: hx * s, hw: hx * s, hh: hx * s } : { dx, dy, hw: hx * s - Math.abs(dx), hh: hy * s - Math.abs(dy) }];
  if (b.box) p.push({ dx: (b.box[0] + b.box[2]) / 2, dy: (b.box[1] + b.box[3]) / 2, hw: (b.box[2] - b.box[0]) / 2, hh: (b.box[3] - b.box[1]) / 2 }); else if (b.low) p.push({ dx: 0, dy: hy * s + b.low / 2, hw: Math.abs(b.name.x) + textW(b.name.txt, b.fs, 600) / 2, hh: b.low / 2 });
  return p;
};
/* On a computer every table stays in the room, and as big as it was. Only one that is in the way of the open table goes somewhere else: to the nearest clear floor, on its own side of it, not into the doorway and rather not on the dance floor. The answer is how big the open table is and who goes where, or null when there isn't enough floor for that. It is looked for in steps of 6 (8 on a phone) and then of 2, and kept: a table that is open is drawn again with every press */
const ringOf = (step, n) => Array.from({ length: (2 * n + 1) ** 2 }, (_, i) => [(i % (2 * n + 1) - n) * step, (Math.floor(i / (2 * n + 1)) - n) * step]).map(([x, y]) => [x, y, Math.hypot(x, y)]).filter((q) => q[2] <= n * step).sort((a, b) => a[2] - b[2]), RINGS = ringOf(6, 50), WIDE = ringOf(8, 38), CLOSE = ringOf(2, 3);
const GROWS = [1, .9, .8, .72, .64, .55], NEARBY = [96, 150, 230] /* how far one goes at most. Where that is not enough for all, they step back where they are */, lesser = (q, k) => k === 1 ? q : { ...q, p: q.p.map((m) => ({ ...m, dx: m.dx * k, dy: m.dy * k, hw: m.hw * k, hh: m.hh * k, r: (m.r || 0) * k })) }, laid1 = (q, z) => z ? { ...lesser(q, z[3] || 1), x: z[1], y: z[2], k0: z[3] || 1 } : q, asPut = (q) => [q.id, q.x, q.y, (q.k || 1) * (q.k0 || 1)];
const gaveWay = new Map(), stepped = new Map(), GIVES = [1, .95, .9, .85, .78], LIFTS = [1, .5, 0], smaller = (k) => (1 - k) * 900; // what it costs to have the open table smaller, in the pixels the others go
/* lift: it goes towards the middle, all of the way, half of it or not at all, whichever leaves more of the others where they are. Over the door costs as much as sending one of them away */
const giveWay = (at, o, V, B, grown, lift) => {
  const l = S.tables.filter((t) => t !== o).map((t) => { const a = at.get(t.id); return { id: t.id, x: a.x, y: a.y, p: bodyOf(t, a) }; }), g1 = grown(1), key = JSON.stringify([o.id, B, V, l, g1, S.dance.on && [S.dance.x, S.dance.y, S.dance.w, S.dance.h], S.house && [S.house.id, S.house.version]]), room = JSON.stringify([o.id, B, V, l.map((q) => [q.id, q.x, q.y]), S.dance.on && [S.dance.x, S.dance.y, S.dance.w, S.dance.h], S.house && [S.house.id, S.house.version]]); if (gaveWay.has(key)) { const best = gaveWay.get(key); stepped.set(o.id, { room, best }); return best; }
  // only who sits at that table has changed: the others step where they did before, as long as that is clear floor. It is looked for again only when it isn't
  const was = stepped.get(o.id)?.room === room && stepped.get(o.id).best; if (was && roomFor(l, V, B, grown(was.less, was.far).firm, 0, false, was.put)) return keepIn(gaveWay, key, was);
  // somebody new sits there and a name lies on one of them: only that one goes a little further, from where it had stepped. The whole room is looked through only when that doesn't do
  if (was) { const m = new Map(was.put.map((q) => [q[0], q])), w = roomFor(l.map((q) => laid1(q, m.get(q.id))), V, B, grown(was.less, was.far).firm, 90, false, null, NEARBY[0]); if (w) { for (const q of w.put) m.set(q.id, asPut(q)); const best = { ...was, put: [...m.values()] }; if (roomFor(l, V, B, grown(was.less, was.far).firm, 0, false, best.put)) { stepped.set(o.id, { room, best }); return keepIn(gaveWay, key, best); } } }
  const F = V.from || V, [dx, dy] = pt(RW / 2, RH - 23, F), door = S.house || !lift ? null : { x: dx, y: dy, hw: 46 * F.kx, hh: 23 * F.ky }, ways = GIVES.flatMap((k) => (lift ? LIFTS : [1]).map((far) => { const g = grown(k, far); return { k, far, g, cost: smaller(k) + (1 - far) * 40 + (door && g.firm.some((f) => shove(door, { hw: f.hw, hh: f.hh, x: f.x, y: f.y }, 4)) ? 90 : 0) }; })).sort((a, b) => a.cost - b.cost);
  // and nobody is run over: a table that would have the open one pass across it, and end on its other side, costs more than a shorter way does
  const a0 = at.get(o.id), over = (w, g) => { const m = new Map(w.put.map((q) => [q.id, q])); return l.filter((q) => { const z = m.get(q.id) || q, X = z.x - g.x, Y = z.y - g.y, d = Math.atan2(Y, X) - Math.atan2(q.y - a0.y, q.x - a0.x); return Math.hypot(X, Y) < g.firm[0].hw + 130 && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 1.7; }).length * 130; };
  let best = null; for (const lim of NEARBY) { for (const { k, far, g, cost } of ways) { if (best && best.cost <= cost) break; const w = roomFor(l, V, B, g.firm, best ? best.cost - cost : 1e9, false, null, lim), all = w && w.sum + cost + over(w, g); if (w && (!best || all < best.cost)) best = { less: k, far, cost: all, put: w.put.map(asPut) }; } if (best) break; }
  stepped.set(o.id, { room, best }); return keepIn(gaveWay, key, best);
};
/* the last 120 answers */
const keepIn = (m, key, v) => { if (m.size > 120) m.delete(m.keys().next().value); m.set(key, v); return v; };
const roomFor = (l, V, B, firm, most, ph, put0, lim = 0) => {
  const rings = ph ? WIDE : RINGS, c = firm[0], solid = (x, y, m, g) => ({ x, y, hw: m.hw, hh: m.hh, r: m.r || 0, g }), partsAt = (q, g) => q.p.map((m) => solid(q.x + m.dx, q.y + m.dy, m, g)), x0 = B.x + 10, y0 = B.y + 10, x1 = B.x + B.w - 10, y1 = B.y + B.h - 8;
  const hits = (x, y, m, o) => { const dx = Math.abs(x - o.x), dy = Math.abs(y - o.y), g = o.g, r1 = m.r || 0; if (dx >= m.hw + o.hw + g || dy >= m.hh + o.hh + g) return false; if (r1 && o.r) { const r = r1 + o.r + g; return dx * dx + dy * dy < r * r; } if (r1 || o.r) { const r = (r1 || o.r) + g, q = r1 ? o : m, a = Math.max(0, dx - q.hw), b = Math.max(0, dy - q.hh); return a * a + b * b < r * r; } return true; };
  /* what was in the way once is asked sooner the next time: most places are taken by the same few */
  const clear = (q, x, y, those) => { for (const m of q.p) { const X = x + m.dx, Y = y + m.dy; for (let i = 0; i < those.length; i++) if (hits(X, Y, m, those[i])) { const o = those[i], j = i >> 1; those[i] = those[j]; those[j] = o; return false; } } return true; }, inside = (q, x, y) => { for (const m of q.p) if (x + m.dx - m.hw < x0 || x + m.dx + m.hw > x1 || y + m.dy - m.hh < y0 || y + m.dy + m.hh > y1) return false; return true; };
  const D = V.from || V /* the walls and the door stand still */, [dx, dy] = pt(RW / 2, RH - 23, D), hard = [...firm.map((f) => solid(f.x, f.y, f, 8)), ...(S.house ? firmAt(V).map((q) => solid(q.x, q.y, q, 5)) : [solid(dx, dy, V.up ? { hw: 23 * V.kx, hh: 46 * V.ky } : { hw: 46 * D.kx, hh: 23 * D.ky }, 5)])], dance = S.dance.on && S.dance.w ? (([x, y]) => [solid(x, y, { hw: (V.up ? S.dance.h : S.dance.w) * V.kx / 2, hh: (V.up ? S.dance.w : S.dance.h) * V.ky / 2 }, 6)])(pt(S.dance.x, S.dance.y, V)) : [];
  if (put0) { const m = new Map(put0.map((q) => [q[0], q])), now = l.map((q) => laid1(q, m.get(q.id))); return now.every((q) => m.has(q.id) ? inside(q, q.x, q.y) && clear(q, q.x, q.y, hard) && clear(q, q.x, q.y, now.filter((r) => r !== q).flatMap((r) => partsAt(r, 3))) : clear(q, q.x, q.y, hard.slice(0, firm.length))); }
  const inWay = l.filter((q) => !clear(q, q.x, q.y, hard.slice(0, firm.length))), stay = l.filter((q) => !inWay.includes(q)), turned = (q, x, y) => { const a = Math.atan2(q.y - c.y, q.x - c.x) - Math.atan2(y - c.y, x - c.x); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
  /* whether it would go through one of the others on its way there. All of them go at the same pace */
  const passes = (q, k, X, Y, rest) => rest.some((r) => { const f = r.from || r, a = q.p[0], b0 = f.p[0], b1 = r.p[0]; return [.2, .4, .6, .8].some((u) => { const w = 1 + (k - 1) * u, mix = (p, q) => p + (q - p) * u; return hits(mix(q.x, X) + a.dx * w, mix(q.y, Y) + a.dy * w, { hw: a.hw * w, hh: a.hh * w, r: (a.r || 0) * w }, { x: mix(f.x, r.x) + b1.dx, y: mix(f.y, r.y) + b1.dy, hw: mix(b0.hw, b1.hw), hh: mix(b0.hh, b1.hh), r: mix(b0.r || 0, b1.r || 0), g: -8 }); }); });
  const go = (order, most) => {
    const put = []; let sum = 0;
    for (const q of order) {
      const rest = [...stay, ...put].sort((a, b) => (a.x - q.x) ** 2 + (a.y - q.y) ** 2 - (b.x - q.x) ** 2 - (b.y - q.y) ** 2), tight = [...hard, ...rest.flatMap((r) => partsAt(r, 3))], roomy = rest.flatMap((r) => partsAt(r, 14)); let best = null, top = most - sum, z = q;
      // closer than 14 to another table counts as 24 px of way, and on the dance floor as 70
      const look = (ax, ay, ring, k) => { const q1 = lesser(q, k), less = (1 - k) * 240; for (const [x, y, r] of ring) { const X = ax + x, Y = ay + y, d = ring === rings ? r : Math.hypot(X - q.x, Y - q.y); if (d + less >= top || lim && d > lim) { if (ring === rings) break; continue; } if (!inside(q1, X, Y) || !clear(q1, X, Y, tight)) continue; const n = d + less + (clear(q1, X, Y, roomy) ? 0 : 24) + (clear(q1, X, Y, dance) ? 0 : 70) + 40 * turned(q, X, Y); if (n < top && !(lim && passes(q, k, X, Y, rest))) { top = n; best = [X, Y, k]; z = q1; } } };
      for (const k of ph ? [1] : GROWS) look(q.x, q.y, rings, k); if (!best) return null; look(best[0], best[1], CLOSE, best[2]); sum += top; put.push({ ...z, x: best[0], y: best[1], k: best[2], from: q });
    }
    return { put, sum };
  };
  const far = inWay.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)), one = go(far, most); return far.length > 1 && go([...far].reverse(), one ? one.sum : most) || one;
};
/* On a phone no table leaves the room either, and each keeps its name and its count. There isn't floor enough there for all of them in their own size. So the others are all smaller by the same share, as if the room were further off, each at its own place and with its words where they were, at 12. Only one that the open table or its names would lie on goes to the nearest clear floor.
   Where there are too many tables for that, all of them make a little room, the nearest the most. In such a room they have no count at rest, and none here */
const SHARES = [.8, .72, .64, .56, .48, .4], further = new Map();
/* two lines in the middle of a round table, this wide, from the top of the first to the foot of the second: whether they keep clear of every chair */
const amongChairs = (t, s, ds, w1, y0, w2, y1) => { const d = U.dr * s * ds + 2, m = (y0 + y1) / 2; return chairs(t, 0).every(([x, y]) => { const X = Math.abs(x * s), Y = y * s; return [[w1, y0, m], [w2, m, y1]].every(([w, a, b]) => !w || Math.hypot(Math.max(0, X - w / 2), Math.max(0, a - Y, Y - b)) >= d && X * X + Y * Y > w * w / 4); }); };
/* its words, in the middle for as long as they go between the chairs there, and under it when they don't */
/* and the count is short there: 10/10. "10 of 10" is wider than such a table, and ran into its chairs */
const shortCnt = (t) => `${taken(t) + coming(t)}/${t.cap}`;
const farLab = (t, turns, s, ds, counted, out) => {
  if (t.shape === "round" && !out) { const c = counted ? shortCnt(t) : "", y = c ? -2 : 4; if (amongChairs(t, s, ds, textW(t.name, 12, 600), y - 9, textW(c, 12), c ? 12 : y)) return { fs: 12, cs: 12, name: { txt: t.name, x: 0, y }, cnt: { txt: c, x: 0, y: 12 }, low: 0 }; }
  if (t.shape === "long" && turns % 2) { const q = headLab(t, turns, s, 12, 12); return { fs: 12, cs: 12, name: q.name, cnt: q.cnt?.txt ? { ...q.cnt, txt: shortCnt(t) } : q.cnt, low: 0, out: true, over: !!q.head, box: q.b }; }
  const txt = cut(t.name, 12, 600, 96), c = counted ? shortCnt(t) : "", y = (t.shape === "long" && t.sides === 1 && turns % 4 === 0 ? U.D / 2 : half(t, turns)[1]) * s + 13, w = Math.max(textW(txt, 12, 600), textW(c, 12)) / 2 + 2; return { fs: 12, cs: 12, name: { txt, x: 0, y }, cnt: { txt: c, x: 0, y: y + 14 }, low: 0, out: true, box: [-w, y - 11, w, y + (c ? 18 : 4)] };
};
const farLabs = (l, at, s, ds, counted) => { const all = (out) => new Map(l.map((t) => [t.id, farLab(t, at.get(t.id).turns, s, ds, counted, out)])), m = all(); return outside(l.map((t) => [t, m.get(t.id)])) ? all(true) : m; }; // where a third of them have no room for that, all have them under it
const furtherOff = (at, o, s0, V, B, grown) => {
  const l = S.tables.filter((t) => t !== o), key = JSON.stringify([o.id, s0, B, V, l.map((t) => [t.id, t.name, t.cap, taken(t), at.get(t.id)]), grown(1).firm, S.dance.on && [S.dance.x, S.dance.y, S.dance.w, S.dance.h]]); if (!further.has(key)) keepIn(further, key, lookFurther(o, l, at, s0, V, B, grown));
  const got = further.get(key), g = grown(got.less), s = s0 * got.k, labs = farLabs(l, at, s, dotScale(s0), got.counted); for (const [id, x, y] of got.put) { const t = T(id), a = at.get(id), [hx, hy] = half(t, a.turns); Object.assign(a, { x, y, s, ds: dotScale(s0), lab: labs.get(id), bare: false, w: Math.max(44, 2 * hx * s + 10), h: Math.max(44, 2 * hy * s + 10), dy: 0 }); } return g;
};
const lookFurther = (o, l, at, s0, V, B, grown) => {
  const small = (k, counted) => { const s = s0 * k, labs = farLabs(l, at, s, dotScale(s0), counted); return l.map((t) => { const a = at.get(t.id), p = bodyOf(t, { s, turns: a.turns, lab: labs.get(t.id) }), out = (f) => Math.max(...p.map(f)); return { id: t.id, x: clamp(a.x, B.x + 6 + out((m) => m.hw - m.dx), B.x + B.w - 6 - out((m) => m.hw + m.dx)), y: clamp(a.y, B.y + 6 + out((m) => m.hh - m.dy), B.y + B.h - 6 - out((m) => m.hh + m.dy)), p }; }); };
  const g1 = grown(1), many = l.length > 14, places = (q) => q.map((r) => [r.id, r.x, r.y]);
  if (!many) {
    // the open one a little smaller, the others smaller, or some of them further away: what costs least in all, the cheapest tried first. The open one never so small that its own name doesn't go in, and to the other side of the room is worse than twice as far as next door
    const long = (put) => put.reduce((n, r) => { const a = at.get(r.id); return n + Math.max(0, Math.hypot(r.x - a.x, r.y - a.y) - 100); }, 0), meet = (p, q, m, n) => shove({ ...m, x: p.x + m.dx, y: p.y + m.dy }, { ...n, x: q.x + n.dx, y: q.y + n.dy }, 1), apart = (those) => those.every((p, i) => those.every((q, j) => j <= i || p.p.every((m) => q.p.every((n) => !meet(p, q, m, n)))));
    const sizes = SHARES.filter((k) => k > .5).map((k) => { const q = small(k, true); return { k, q, cost: (SHARES[0] - k) * 800 + (q.some((r) => r.p.length > 1 && T(r.id).shape === "round") ? 100 : 0) }; }), firms = [1, .9, .8].map((less) => ({ less, g: less === 1 ? g1 : grown(less) })).filter(({ less, g }) => less === 1 || o.shape !== "round" || textW(o.name, 15, 600) <= 2 * U.R * g.S2 - 14).map(({ less, g }) => ({ less, firm: g.firm, cost: smaller(less) })); let best = null;
    for (const { a, b, cost } of firms.flatMap((a) => sizes.map((b) => ({ a, b, cost: a.cost + b.cost }))).sort((x, y) => x.cost - y.cost)) { if (best && best.cost <= cost) break; const w = roomFor(b.q, V, B, a.firm, best ? best.cost - cost : 1e9, true); if (!w) continue; const put = new Map(w.put.map((r) => [r.id, r])), all = b.q.map((r) => put.get(r.id) || r), sum = w.sum + cost + long(w.put); if ((!best || sum < best.cost) && apart(all)) best = { less: a.less, k: b.k, counted: true, cost: sum, put: places(all) }; }
    if (best) return best;
  }
  // the largest share at which all of them find room, looked for by halves
  let last = null; for (const counted of many ? [false] : [true, false]) { let got = null; for (let a = 0, b = SHARES.length - 1; a <= b;) { const i = a + b >> 1, k = SHARES[i], q = small(k, counted), ok = makeRoomFor(q, B, g1.firm, i < SHARES.length - 1 ? 80 : 1e9), one = { less: 1, k, counted, put: places(q) }; if (ok) { got = one; b = i - 1; } else { if (!last || k < last.k) last = one; a = i + 1; } } if (got) return got; } return last;
};
/* all of them give a little: away from the open table, and from each other, until none lies on anything. True when that is so. Where a wall is in the way of one, it goes past on the other side */
const makeRoomFor = (l, B, firm, most) => {
  const out = (q, f) => Math.max(...q.p.map(f)); for (const q of l) { q.l = out(q, (m) => m.hw - m.dx); q.r = out(q, (m) => m.hw + m.dx); q.u = out(q, (m) => m.hh - m.dy); q.d = out(q, (m) => m.hh + m.dy); q.x1 = B.x + 5 + q.l; q.x2 = B.x + B.w - 5 - q.r; q.y1 = B.y + 5 + q.u; q.y2 = B.y + B.h - 5 - q.d; }
  const inX = (q, d) => q.x + d >= q.x1 - 1 && q.x + d <= q.x2 + 1, inY = (q, d) => q.y + d >= q.y1 - 1 && q.y + d <= q.y2 + 1, past = (q, f, m, v) => inX(q, v[0]) && inY(q, v[1]) ? v : [...[f.x - f.hw - m.hw - m.dx - q.x - 6, f.x + f.hw + m.hw - m.dx - q.x + 6].filter((d) => inX(q, d)).map((d) => [d, 0]), ...[f.y - f.hh - m.hh - m.dy - q.y - 6, f.y + f.hh + m.hh - m.dy - q.y + 6].filter((d) => inY(q, d)).map((d) => [0, d])].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0] || v;
  // one that stands among the names goes to the nearest place clear of them first, or it could be stuck between two
  const free = (q, X, Y, g = 6) => q.p.every((m) => firm.every((f) => !shove(f, { ...m, x: X + m.dx, y: Y + m.dy }, g))); for (const q of l) if (!free(q, q.x, q.y)) { const at = WIDE.find(([dx, dy]) => inX(q, dx) && inY(q, dy) && free(q, q.x + dx, q.y + dy)); if (at) { q.x += at[0]; q.y += at[1]; } }
  for (let n = 0; n < 160; n++) {
    let busy = false;
    for (const q of l) for (const f of firm) { if (q.x - q.l >= f.x + f.hw + 6 || q.x + q.r <= f.x - f.hw - 6 || q.y - q.u >= f.y + f.hh + 6 || q.y + q.d <= f.y - f.hh - 6) continue; for (const m of q.p) { const v = shove(f, { ...m, x: q.x + m.dx, y: q.y + m.dy }, 6); if (!v || Math.hypot(...v) <= .5) continue; const [dx, dy] = past(q, f, m, v); q.x += dx; q.y += dy; busy = true; } }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = l[i], q = l[j]; if (q.x - q.l >= p.x + p.r + 3 || q.x + q.r <= p.x - p.l - 3 || q.y - q.u >= p.y + p.d + 3 || q.y + q.d <= p.y - p.u - 3) continue; for (const m of p.p) for (const f of q.p) { const v = shove({ ...m, x: p.x + m.dx, y: p.y + m.dy }, { ...f, x: q.x + f.dx, y: q.y + f.dy }, 3); if (!v || Math.hypot(...v) <= .5) continue; p.x -= v[0] / 2; p.y -= v[1] / 2; q.x += v[0] / 2; q.y += v[1] / 2; busy = true; } }
    for (const q of l) { q.x = clamp(q.x, q.x1, q.x2); q.y = clamp(q.y, q.y1, q.y2); } if (!busy) return true;
  }
  // whoever still lies on something, as in a full corner, goes to the nearest place that is clear of everything
  const alone = (q, X, Y) => free(q, X, Y, 3) && l.every((p) => p === q || X - q.l >= p.x + p.r || X + q.r <= p.x - p.l || Y - q.u >= p.y + p.d || Y + q.d <= p.y - p.u || q.p.every((m) => p.p.every((f) => !shove({ ...f, x: p.x + f.dx, y: p.y + f.dy }, { ...m, x: X + m.dx, y: Y + m.dy }, 1))));
  for (const q of l) if (!alone(q, q.x, q.y)) { const at = WIDE.find(([dx, dy, d]) => d <= most && inX(q, dx) && inY(q, dy) && alone(q, q.x + dx, q.y + dy)); if (!at) return false; q.x += at[0]; q.y += at[1]; } return true;
};
/* the others step back until they are clear of the open table, its names and its heading. One that would have to go further than
   most for that grows smaller as well, with its name under it, as something does that is further off. What still has no place is out of
   sight for as long as the table is open */
const FAR = .62;
const steppedBack = new Map(), stepBack = (at, o, s0, B, firm, most) => {
  const l = S.tables.filter((t) => t !== o), key = JSON.stringify([o.id, s0, B, firm, most, l.map((t) => [t.id, at.get(t.id)])]); if (!steppedBack.has(key)) { stepsBack(at, o, s0, B, firm, most); return void keepIn(steppedBack, key, structuredClone(l.map((t) => [t.id, at.get(t.id)]))); }
  for (const [id, a] of structuredClone(steppedBack.get(key))) Object.assign(at.get(id), a);
};
const stepsBack = (at, o, s0, B, firm, most) => {
  let l = S.tables.filter((t) => t !== o).map((t) => { const a = at.get(t.id); return { t, a, x: a.x, y: a.y, x0: a.x, y0: a.y, p: bodyOf(t, a) }; });
  const off = (f, q, n, m) => { const v = shove(f, { ...n, x: q.x + n.dx, y: q.y + n.dy }, m); return v && Math.hypot(...v) > .5 ? v : null; }, side = (q, f) => Math.max(...q.p.map(f));
  for (let go = 0, gap = 12; go < 24 && l.length; go++) {
    for (const q of l) { q.x = q.x0; q.y = q.y0; }
    for (let k = 0, busy = true; k < 40 && busy; k++) {
      busy = false;
      for (const q of l) for (const n of q.p) for (const f of firm) { const v = off(f, q, n, 8); if (v) { q.x += v[0]; q.y += v[1]; busy = true; } }
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (const m of l[i].p) for (const n of l[j].p) { const p = l[i], q = l[j], v = off({ ...m, x: p.x + m.dx, y: p.y + m.dy }, q, n, gap); if (v) { p.x -= v[0] / 2; p.y -= v[1] / 2; q.x += v[0] / 2; q.y += v[1] / 2; busy = true; } }
      for (const q of l) { q.x = clamp(q.x, B.x + 4 + side(q, (p) => p.hw - p.dx), B.x + B.w - 4 - side(q, (p) => p.hw + p.dx)); q.y = clamp(q.y, B.y + 4 + side(q, (p) => p.hh - p.dy), B.y + B.h - 4 - side(q, (p) => p.hh + p.dy)); }
    }
    const bad = l.filter((q) => Math.hypot(q.x - q.x0, q.y - q.y0) > most * (q.far ? 1.7 : 1) || q.p.some((n) => firm.some((f) => off(f, q, n, 1)))); if (!bad.length) break; if (gap > 2) { gap = 2; continue; }
    const near = bad.filter((q) => !q.far); if (near.length) { for (const q of near) { const [hx, hy] = half(q.t, q.a.turns), s = s0 * FAR; q.far = true; Object.assign(q.a, { s, far: true, lab: labelOf(q.t, s, q.a.turns, 90, -1), w: Math.max(44, 2 * hx * s + 10), h: Math.max(44, 2 * hy * s + 10) }); q.p = bodyOf(q.t, q.a); } gap = 12; continue; }
    for (const q of bad) q.a.gone = true; l = l.filter((q) => !q.a.gone); gap = 12;
  }
  for (const q of l) { q.a.x = q.x; q.a.y = q.y; }
};
/* Where everything goes when a table opens is worked out while they point at it, or when the ring of the keyboard gets there. Then the press only has to draw it: in a big wedding that is half the work. Never while something is still on its way */
let nearT = 0, drewAt = 0; const nearBy = (e) => {
  const id = e.target.closest?.("#tables .rt")?.dataset.id, off = () => S.view !== "room" || S.open === id || S.arrange || S.carry || S.going || isPhone(); clearTimeout(nearT); if (!id || off()) return;
  const go = () => { const wait = drewAt + 360 - performance.now(); if (wait > 0) return void (nearT = setTimeout(go, wait)); const R = areaOf("#canvas"), was = S.open; if (!R || !T(id) || off()) return; S.open = id; try { floorPose(R, "floor"); } finally { S.open = was; } }; nearT = setTimeout(go, e.type === "focusin" ? 20 : 50);
};
addEventListener("pointerover", nearBy, { passive: true }); addEventListener("focusin", nearBy);
/* and on a phone as the finger comes down, some 80 ms before it is a press */
addEventListener("pointerdown", (e) => { const id = isPhone() && S.view === "room" && !S.arrange && !S.carry && !S.going && e.target.closest?.("#tables .rt")?.dataset.id; if (!id || id === S.open || !T(id)) return; setTimeout(() => { const R = areaOf("#canvas"), was = S.open; if (!R || !T(id) || S.view !== "room" || S.open === id) return; S.open = id; try { floorPose(R, "floor"); } finally { S.open = was; } }); }, { passive: true });
/* what stands on the floor, as shapes on the screen: the tables with their chairs, and the dance floor */
const shapes = (at, V, s) => { const l = S.tables.flatMap((t) => { const a = at.get(t.id), [hx, hy] = half(t, a.turns); if (t.shape === "round") return { t, x: a.x, y: a.y, r: hx * s }; if (slant(a.turns)) return beads(t, a.turns).map((q) => ({ t, x: a.x + q.dx * s, y: a.y + q.dy * s, r: q.r * s })); const q = t.sides === 1 ? (U.off + U.dr - U.D / 2) / 2 * s : 0, [dx, dy] = quarter([0, -q, 0], a.turns); return { t, x: a.x + dx, y: a.y + dy, hw: hx * s - Math.abs(dx), hh: hy * s - Math.abs(dy) }; }); if (S.dance.on && S.dance.w) { const [x, y] = pt(S.dance.x, S.dance.y, V); l.push({ t: null, x, y, hw: (V.up ? S.dance.h : S.dance.w) * V.kx / 2, hh: (V.up ? S.dance.w : S.dance.h) * V.ky / 2 }); } return l; };
/* the words of a standing table, the right way up, and the box they need */
const headLab = (t, turns, s, fs, cs) => {
  const nw = textW(t.name, fs, 600), c = `${taken(t) + coming(t)} of ${t.cap}`, cw = textW(c, cs);
  if (t.sides === 1) { const w = Math.max(nw, cw), x = (turns % 4 === 1 ? -1 : 1) * ((U.D / 2 + 6) * s + 6 + w / 2); return { name: { txt: t.name, x, y: -3 }, cnt: { txt: c, x, y: cs + 1 }, b: [x - w / 2 - 2, -3 - fs, x + w / 2 + 2, cs + 5] }; }
  const w = nw + 6 + cw, y = -(longLen(t) / 2 + 6) * s - 6; return { name: { txt: t.name, x: -w / 2 + nw / 2, y }, cnt: { txt: c, x: w / 2 - cw / 2, y }, b: [-w / 2 - 3, y - fs, w / 2 + 3, y + 4], head: true };
};
/* a table that stands up the screen has its name the right way up, on the floor over its head, or beside it when everybody sits on
   the other side. Along the table, sideways, only where the floor has no place for that. Tables with two sides all do the same */
const upright = (at, V, s) => {
  const l = S.tables.filter((t) => t.shape === "long" && at.get(t.id).turns % 2 === 1); if (!l.length) return;
  const all = [...shapes(at, V, s), ...firmAt(V).map((q) => ({ t: null, ...q }))], fs = nameSize(s), cs = cntSize(s), x0 = V.ox + 5, y0 = V.oy + 4, x1 = V.ox + (V.up ? RH : RW) * V.kx - 5, y1 = V.oy + (V.up ? RW : RH) * V.ky - 4, put = [];
  const free1 = (t, b) => b[0] >= x0 && b[1] >= y0 && b[2] <= x1 && b[3] <= y1 && all.every((q) => q.t === t || !(q.r ? Math.hypot(clamp(q.x, b[0], b[2]) - q.x, clamp(q.y, b[1], b[3]) - q.y) < q.r + 2 : hits4(b, [q.x - q.hw - 2, q.y - q.hh - 2, q.x + q.hw + 2, q.y + q.hh + 2])));
  for (const t of l) {
    const a = at.get(t.id), q = headLab(t, a.turns, s, fs, cs), { b } = q; put.push([t, a, free1(t, [a.x + b[0], a.y + b[1], a.x + b[2], a.y + b[3]]) && q]);
  }
  const heads = put.filter(([t]) => t.sides === 2), all2 = heads.every(([, , q]) => q);
  for (const [t, a, q] of put) if (q && (t.sides === 1 || all2)) { a.lab = { fs, cs, name: q.name, cnt: q.cnt, low: 0, out: true, over: !!q.head, box: q.b, leaf: midLeaf(a.s) }; if (q.head) { a.h += 26; a.dy -= 13; } }
};
/* the tables on a phone, moved apart until none is on another, on the dance floor or through a wall, with whatever is written under
   them. The one in the hand stays where it was put. Null when one of them would have to go further than most from its true place */
const gathered = new Map(); // the answers so far: seating somebody moves no table, so nearly every press asks what was asked before
/* on a phone, what is wished for as well: 0, room for the ring of a suggestion round every table, so none moves when somebody sits down, and the
   door kept clear; 1, the first of those; 2, neither. A table gives up a twentieth of its size for it at rest, and nothing while the room is arranged */
let loose = 2;
const gather = (V, z, stay, most, under = null, heads = false, give = 0, even = false) => { // give: how far the one that stays may be moved after all. even: tables that mirror each other in the plan do so here as well
  const l = S.tables.map((t) => { const [hx, hy] = half(t, turnsOf(t)), [x, y] = pt(t.x, t.y, V), k = under?.get(t.id), sug = heads ? 0 : loose < 2 ? 3 : isUp(t) ? 4 : 0, hd = heads && t.shape === "long" && turnsOf(t) % 2 === 1 ? headLab(t, turnsOf(t), z, nameSize(z), cntSize(z)).b : null, p = slanted(t, turnsOf(t)) ? beads(t, turnsOf(t)).map((q) => sized(q, z)) : [t.shape === "round" ? { dx: 0, dy: 0, r: hx * z, hw: hx * z, hh: hx * z } : { dx: 0, dy: 0, hw: hx * z, hh: hy * z }]; if (k) p.push({ dx: 0, dy: hy * z + 10 + sug, hw: k.w / 2, hh: 7 }); if (hd) p.push({ dx: (hd[0] + hd[2]) / 2, dy: (hd[1] + hd[3]) / 2, hw: (hd[2] - hd[0]) / 2, hh: (hd[3] - hd[1]) / 2 + 2 }); return { id: t.id, long: t.shape === "long", x, y, x0: x, y0: y, p, firm: t.id === stay && !give, most: t.id === stay && give ? give : most }; });
  if (S.dance.on && S.dance.w) { const [x, y] = pt(S.dance.x, S.dance.y, V); l.push({ x, y, x0: x, y0: y, p: [{ dx: 0, dy: 0, hw: (V.up ? S.dance.h : S.dance.w) * V.kx / 2, hh: (V.up ? S.dance.w : S.dance.h) * V.ky / 2 }], firm: true, floor: true }); }
  if (S.house) { if (V.up ? !loose : !S.arrange) for (const { x, y, hw, hh } of firmAt(V)) l.push({ x, y, x0: x, y0: y, p: [{ dx: 0, dy: 0, hw, hh }], firm: true, floor: true }); }
  else if (V.up ? !loose : !S.arrange) { const [x, y] = pt(RW / 2, RH - 23, V); l.push({ x, y, x0: x, y0: y, p: [{ dx: 0, dy: 0, hw: (V.up ? 23 : 28) * V.kx, hh: 46 * V.ky }], firm: true, floor: true }); }
  const L = V.ox + 7, Y = V.oy + 7, R = V.ox + (V.up ? RH : RW) * V.kx - 7, B = V.oy + (V.up ? RW : RH) * V.ky - 7, side = (q, f) => Math.max(...q.p.map(f));
  const asked = JSON.stringify([even, most, L, Y, R, B, l]), known = gathered.get(asked), say = (v) => { gathered.set(asked, v); return v; }; if (known !== undefined) return known; if (gathered.size > 300) gathered.clear();
  // this is asked at every size of table until one fits. So the walls are worked out once, and two that are nowhere near each other are passed over
  for (const q of l) Object.assign(q, { x1: L + side(q, (p) => p.hw - p.dx), x2: R - side(q, (p) => p.hw + p.dx), y1: Y + side(q, (p) => p.hh - p.dy), y2: B - side(q, (p) => p.hh + p.dy) });
  const mid = V.ox + RW * V.kx / 2, two = !even ? [] : l.flatMap((a) => l.filter((b) => a.id && b.id && a.long === b.long && b.x0 - a.x0 > 4 && Math.abs(a.y0 - b.y0) < 1 && Math.abs(a.x0 + b.x0 - 2 * mid) < 2).map((b) => [a, b])), one = !even ? [] : l.filter((q) => q.id && Math.abs(q.x0 - mid) < 1);
  for (const [a, b] of two) { a.x1 = Math.max(a.x1, 2 * mid - b.x2); b.x2 = 2 * mid - a.x1; }
  for (let k = 0, busy = true; busy; k++) {
    if (k > 140) return say(null); busy = false; for (const [a, b] of two) { const d = (b.x - a.x) / 2; a.y = b.y = (a.y + b.y) / 2; a.x = mid - d; b.x = mid + d; } for (const q of one) q.x = mid;
    for (const q of l) { if (q.floor) continue; q.x = clamp(q.x, q.x1, q.x2); q.y = clamp(q.y, q.y1, q.y2); if (Math.hypot(q.x - q.x0, q.y - q.y0) > q.most) return say(null); }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (const m of l[i].p) for (const n of l[j].p) {
      const a = l[i], b = l[j], g = m.r && n.r ? 5 : a.long && b.long ? 12 : 7; if (S.house && a.floor && b.floor) continue; /* what a venue has put together stands together */ if (Math.abs(b.x + n.dx - a.x - m.dx) >= m.hw + n.hw + g || Math.abs(b.y + n.dy - a.y - m.dy) >= m.hh + n.hh + g) continue;
      const v = shove({ ...m, x: a.x + m.dx, y: a.y + m.dy }, { ...n, x: b.x + n.dx, y: b.y + n.dy }, g); if (!v || Math.hypot(...v) < .4) continue; if (a.firm && b.firm) return say(null); busy = true;
      const u = a.firm ? 1 : b.firm ? 0 : .5; b.x += v[0] * u; b.y += v[1] * u; a.x -= v[0] * (1 - u); a.y -= v[1] * (1 - u);
    }
  }
  return say(new Map(l.filter((q) => q.id).map((q) => [q.id, [q.x, q.y]])));
};
/* how much room the names need, on the left and on the right */
const sidesOf = (t, turns, most, own = false) => { // own: each side for itself. Otherwise a round table has as much on both
  const m = [24, 24], who = offerTable() === t ? nowHH().people : [], off = who.length ? offerSeats(t) : [];
  chairs(t, turns).forEach(([, , a], i) => { const p = P[t.seats[i] || who[off.indexOf(i)]], c = Math.cos(a); if (!p || (t.shape === "round" && isPhone() && Math.abs(c) < .26)) return; const k = c > 0 ? 1 : 0; m[k] = Math.max(m[k], textW(p.n, 15, 600) + (p.al ? 15 : 0), p.al || p.needs ? textW(underName(p), 12) : p.nr || p.veg ? 70 : 0); });
  if (t.shape === "round" && !own) m.fill(Math.max(...m));
  return m.map((w) => Math.min(w, most) + 26);
};
/* on a phone two tables that clear each other on the floor can still meet on the screen, which is not as long as the room. They are
   drawn a little further apart there, never through a wall. The one in the hand stays where it was put. Null when that is not enough */
const spread = (V, z, stay = null) => {
  const l = S.tables.map((t) => { const [hx, hy] = half(t, turnsOf(t)), [x, y] = pt(t.x, t.y, V); return { id: t.id, x, y, w: hx * z, h: hy * z, low: t.shape === "round" ? 21 : 0 }; }), x0 = V.ox + 2, y0 = V.oy + 2, x1 = V.ox + RH * V.kx - 2, y1 = V.oy + RW * V.ky - 2;
  for (let k = 0, busy = true; busy; k++) {
    if (k > 120) return null; busy = false; for (const q of l) { q.x = clamp(q.x, x0 + q.w, x1 - q.w); q.y = clamp(q.y, y0 + q.h, y1 - q.h - q.low); }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y + b.low / 2 - a.y - a.low / 2, ox = a.w + b.w + 2 - Math.abs(dx), oy = a.h + b.h + (a.low + b.low) / 2 - Math.abs(dy); if (ox <= .5 || oy <= .5) continue; busy = true;
      const m = a.id === stay ? 0 : b.id === stay ? 1 : .5; if (ox < oy) { a.x -= Math.sign(dx || 1) * ox * m; b.x += Math.sign(dx || 1) * ox * (1 - m); } else { a.y -= Math.sign(dy || 1) * oy * m; b.y += Math.sign(dy || 1) * oy * (1 - m); }
    }
  }
  return new Map(l.map((q) => [q.id, [q.x, q.y]]));
};
/* Another table is being tried: the one that was suggested says so under itself, before whose table it is. It takes no more floor for that than there is, and nothing makes way for it: what would touch another table, or a word on the floor, is said shorter */
const saySuggested = (p) => {
  const t = p && !isPhone() && !S.arrange && !S.going && !S.open ? passedBy() : null, a = t && p.at.get(t.id); if (!a || a.lab.out || a.lab.low) return p;
  const like = [...p.at].find(([, b]) => b.lab?.sub), y = a.lab.sub?.y ?? (like && half(t, a.turns)[1] * a.s + like[1].lab.sub.y - half(T(like[0]), like[1].turns)[1] * like[1].s); if (y == null) return p;
  const B = p.B || p.R, g = kindOf(t)?.g, words = [...(g ? [`Suggested, ${g}`, `Suggested, ${g.replace(/^(\S+'s \S+) friends$/, "$1")}`] : []), "Suggested"], x = a.x + (a.lab.sub?.x || 0), at = (q, w) => [q.x - w, q.y - 13, q.x + w, q.y + 4], solid = [];
  for (const o of S.tables) if (o !== t) { const b = p.at.get(o.id), [hx, hy] = half(o, b.turns), l = b.lab.sub; solid.push([b.x - hx * b.s, b.y - hy * b.s, b.x + hx * b.s, b.y + hy * b.s]); if (l) solid.push(at({ x: b.x + l.x, y: b.y + l.y }, textW(l.txt, subSize()) / 2)); }
  if (p.V) { const d = S.dance; if (d.on && d.w) { const [X, Y] = pt(d.x, d.y, p.V); solid.push([X - d.w * p.V.kx / 2, Y - d.h * p.V.ky / 2, X + d.w * p.V.kx / 2, Y + d.h * p.V.ky / 2]); } for (const q of firmAt(p.V)) solid.push([q.x - q.hw, q.y - q.hh, q.x + q.hw, q.y + q.hh]); for (const c of $$("#ground .fl-cap:not(.off)")) { const [X, Y, r] = c.dataset.at.split(" ").map(Number), w = textW(c.textContent, 13) / 2; solid.push(r ? [X - 14, Y - w, X + 14, Y + w] : [X - w, Y - 13, X + w, Y + 4]); } }
  const txt = words.find((s) => { const w = textW(s, subSize()) / 2, r = at({ x, y: a.y + y }, w + 6); return r[0] > B.x + 2 && r[2] < B.x + B.w - 2 && !solid.some((q) => hits4(q, r)); }) || (a.lab.sub ? "" : "Suggested"); if (txt) a.lab.sub = { x: 0, ...a.lab.sub, y, txt }; return p;
};
const poseNow = () => saySuggested(poseOf()), poseOf = () => {
  if (S.view === "room") { const R = areaOf("#canvas"); return R && floorPose(R, "floor"); }
  if (S.view !== "seat") return null;
  const f = areaOf("#finRoom"), R = f || areaOf("#gridArea"), q = R && !f && S.tables.length ? floorPose(R, "grid") : null;
  // the last chair is taken where the first one was: nothing moves, the lights go up
  if (!S.queue.length) return q ? { ...q, mode: "mini" } : R && floorPose(R, "mini");
  return q || (R && S.tables.length ? gridPose(R) : null);
};

/* ----- the ground: walls, windows, door, dance floor ----- */
const groundHTML = (V, mode) => {
  if (S.house) return houseGround(V, mode, S.house, S.dance); // the venue's own walls, see venue.js
  const q = (x, y) => { const [a, b] = pt(x, y, V); return `${f2(a)} ${f2(b)}`; }, r = 14 / Math.min(V.kx, V.ky), D = 46, mid = RW / 2;
  const [x0, y0] = pt(0, V.up ? RH : 0, V), W = (V.up ? RH : RW) * V.kx, H = (V.up ? RW : RH) * V.ky, rx = 14 * (V.up ? 1 : Math.max(.5, V.kx));
  let g = `<rect class="fl-in" x="${f2(x0)}" y="${f2(y0)}" width="${f2(W)}" height="${f2(H)}" rx="${f2(rx)}"/>`;
  // a grid of dots, there only while the room is being arranged
  g += `<defs><pattern id="gridDots" width="${f2(40 * V.kx)}" height="${f2(40 * V.ky)}" patternUnits="userSpaceOnUse" x="${f2(V.ox)}" y="${f2(V.oy)}"><circle cx="1" cy="1" r="1" fill="var(--grid)"/></pattern></defs><rect class="fl-grid" x="${f2(x0)}" y="${f2(y0)}" width="${f2(W)}" height="${f2(H)}" rx="${f2(rx)}" fill="url(#gridDots)"/>`;
  // the wall, with a gap for the door in the long side
  const c = (x, y) => `${f2(rx)} ${f2(rx)} 0 0 1 ${q(x, y)}`, rr = rx / V.kx, ry = rx / V.ky, [ax, ay] = V.up ? [ry, rr] : [rr, ry];
  g += `<path class="fl-wall" d="M${q(mid - D, RH)}L${q(ax, RH)}A${c(0, RH - ay)}L${q(0, ay)}A${c(ax, 0)}L${q(RW - ax, 0)}A${c(RW, ay)}L${q(RW, RH - ay)}A${c(RW - ax, RH)}L${q(mid + D, RH)}"/>`;
  let w = ""; for (const y of [.237, .5, .763].map((f) => f * RH)) for (const x of [0, RW]) w += `M${q(x, y - 46)}L${q(x, y + 46)}`;
  g += `<path class="fl-win" d="${w}"/><path class="fl-win in" d="${w}"/>`;
  // a double door, opening in
  const arc = (x, y, s) => `${f2(D * (V.up ? V.kx : V.kx))} ${f2(D * V.ky)} 0 0 ${s} ${q(x, y)}`;
  g += `<path class="fl-in" d="M${q(mid - D, RH)}L${q(mid - D, RH - D)}A${arc(mid, RH, 1)}M${q(mid + D, RH)}L${q(mid + D, RH - D)}A${arc(mid, RH, 0)}"/><path class="fl-door" d="M${q(mid - D, RH)}L${q(mid - D, RH - D)}M${q(mid + D, RH)}L${q(mid + D, RH - D)}"/><path class="fl-door arc" d="M${q(mid - D, RH - D)}A${arc(mid, RH, 1)}M${q(mid + D, RH - D)}A${arc(mid, RH, 0)}"/>`;
  const cap = (x, y, t, r = 0) => `<text class="fl-cap" data-at="${f2(x)} ${f2(y)} ${r}" transform="translate(${f2(x)} ${f2(y)})${r ? ` rotate(${r})` : ""}">${t}</text>`;
  if (V.up ? 104 * V.ky > (mode === "mini" ? 28 : 20) : V.kx > .5) {
    const [dx, dy] = pt(mid, RH - D - (V.up ? 18 : 14), V), [ax, ay] = pt(0, RH / 2, V), [bx, by] = pt(RW, RH / 2, V);
    g += V.up ? cap(dx + 10, dy, "Door", -90) + cap(ax, ay + 19, "Windows") + cap(bx, by - 9, "Windows") : cap(dx, dy, "Door") + cap(ax + 21, ay, "Windows", -90) + cap(bx - 21, by, "Windows", 90);
  }
  return g + `<g id="dance" class="dance"></g><g class="guides" id="guides"></g>`;
};
const drawDance = (still = true) => {
  const el = $("#dance"), V = groundV(); if (!el || !V) return;
  const d = S.dance; el.classList.toggle("off", !d.on);
  const on = S.arrange && S.sel === "dance"; el.classList.toggle("sel", on);
  if (S.arrange && d.on && !S.house) { el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); el.setAttribute("aria-label", on ? "Dance floor, chosen. Arrow keys move it" : "Dance floor. Enter chooses it"); } else { el.removeAttribute("tabindex"); el.removeAttribute("role"); }
  if (!d.w) return;
  const w = (V.up ? d.h : d.w) * V.kx, h = (V.up ? d.w : d.h) * V.ky, key = [w, h].map(Math.round).join();
  const [x, y] = pt(d.x, d.y, V); el.style.transform = `translate(${f2(x)}px,${f2(y)}px)`;
  if (el.dataset.key === key) return; const was = el.dataset.key?.split(",").map(Number); el.dataset.key = key;
  if (was && !still && d.on) queueMicrotask(() => { for (const c of el.children) if (!c.matches(".df-pl, .df-lab, .df-foc")) anim(c, [{ transform: `scale(${(was[0] / w).toFixed(4)},${(was[1] / h).toFixed(4)})` }, { transform: "none" }], pace()); });
  // parquet: blocks of three boards, each turned against the next
  const n = Math.max(2, Math.round(w / Math.max(19, 40 * V.kx))), m = Math.max(2, Math.round(h / Math.max(19, 40 * V.kx))), cw = w / n, ch = h / m; let a = "", b = "";
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const X = -w / 2 + i * cw, Y = -h / 2 + j * ch;
    if ((i + j) % 2) b += `M${f2(X)} ${f2(Y)}h${f2(cw)}v${f2(ch)}h${f2(-cw)}z`;
    for (const k of [1, 2]) a += (i + j) % 2 ? `M${f2(X + cw * k / 3)} ${f2(Y)}v${f2(ch)}` : `M${f2(X)} ${f2(Y + ch * k / 3)}h${f2(cw)}`;
  }
  const lt = textW("Dance floor", 13), lw = Math.min(lt + 26, Math.max(lt + 8, w - 14));
  el.innerHTML = `<rect class="df-foc" x="${f2(-w / 2 - 7)}" y="${f2(-h / 2 - 7)}" width="${f2(w + 14)}" height="${f2(h + 14)}" rx="12"/><rect class="df" x="${f2(-w / 2)}" y="${f2(-h / 2)}" width="${f2(w)}" height="${f2(h)}" rx="6"/><path class="df-b" d="${b}"/><path class="df-ln" d="${a}"/><rect class="df-pl" x="${f2(-lw / 2)}" y="-14" width="${f2(lw)}" height="28" rx="14"/>${danceDay(w, h)}<text class="df-lab" y="4.5">Dance floor</text>`;
};

/* ----- the tables ----- */
/* how wide, how high and how round: the table itself, and the ring round it and its chairs */
const outline = (t, turns) => { if (t.shape === "round") { const r = U.rs + U.dr + 8; return [[2 * U.R, 2 * U.R, U.R], [2 * r, 2 * r, r]]; } const L = longLen(t), one = t.sides === 1, far = U.off + U.dr + 8, near = one ? U.D / 2 + 6 : far, o = (far - near) / 2, r = one ? 16 : 31, [dx, dy] = [[0, -o], [o, 0], [0, o], [-o, 0]][(turns % 4 + 4) % 4]; return turns % 2 ? [[U.D, L, 10], [near + far, L + 12, r, dx, dy]] : [[L, U.D, 10], [L + 12, near + far, r, dx, dy]]; };
const faceHTML = (t, turns, deep = 0) => { const [body, ring] = outline(t, turns), box = (c, [w, h, r, dx = 0, dy = 0], d = 0) => `<rect class="${c}" x="${-w / 2 + dx}" y="${-h / 2 + dy}" width="${w}" height="${f2(h + d)}" rx="${r}"/>`; return box("rt-sug", ring) + box("rt-foc", ring) + box("rt-body", body, deep); };
/* no reply yet: eight even dashes with the middle of one on top, and six on a chair as small as 12 px. The ring is 48 long for that, and stage.css says how long a dash is. --z is how large the chair is drawn: its line stays 1.4 px by that, because a line that never scales would count its dashes in px of the screen */
/* one chair: seated, not replied, suggested or free, with a red heart for an allergy and a second ring for the couple */
const dotHTML = (st, p) => `<circle class="o" r="${st === "k" ? U.dr : U.dr - .5}" ${st === "n" ? `pathLength="48"` : ""}/>${st === "s" ? `<circle class="i" r="3"/>` : p?.al ? `<circle class="al" r="2.7"/>` : ""}${p && COUPLE.includes(p.id) ? `<circle class="us" r="10.6"/>` : ""}`;
const dotKey = (st, p) => st + (p?.al ? "a" : "") + (p && COUPLE.includes(p.id) ? "u" : "");

const goTogether = (t, i, j) => { const who = (k) => S.going.moves.find((m) => m.id === t.id && m.seat === k)?.pid; return together(who(i), who(j)); };
/* people who came together and sit side by side are joined by a thread, from the edge of one chair to the edge of the next */
const threads = (t, turns, s, off = [], hide = null, dots = 0) => {
  const c = chairs(t, turns), e = U.dr * (dots || dotScale(s)) + 3.5; let out = "";
  for (let i = 0; i < t.cap; i++) {
    const j = nextSeat(t, i); if (j == null || j === i || (t.cap === 2 && i)) continue;
    const mine = off.includes(i) && off.includes(j) && (!S.going || goTogether(t, i, j)); if (!mine && (!together(t.seats[i], t.seats[j]) || hide?.(i) || hide?.(j))) continue;
    let d; if (t.shape === "round") { const g = e / U.rs, p = c[i][2] + g, q = c[i][2] + 2 * Math.PI / t.cap - g; if (q - p < .04) continue; d = `M${f2(U.rs * Math.cos(p))} ${f2(U.rs * Math.sin(p))}A${U.rs} ${U.rs} 0 0 1 ${f2(U.rs * Math.cos(q))} ${f2(U.rs * Math.sin(q))}`; }
    else { const [x, y] = c[i], [X, Y] = c[j], k = e / Math.hypot(X - x, Y - y); if (k > .47) continue; d = `M${f2(x + (X - x) * k)} ${f2(y + (Y - y) * k)}L${f2(X - (X - x) * k)} ${f2(Y - (Y - y) * k)}`; }
    out += `<path class="tie${mine ? " s" : ""}" data-c="${i} ${j}" d="${d}"/>`;
  }
  return out;
};
/* a still drawing of one table, for the card and for lists */
const tableSVG = (t, { s, turns = 0, off = [], me = null, hit = null, cls = "", deep = 0, dots = 0 }) => {
  const [hx, hy] = half(t, turns), w = 2 * (hx + 6) * s, h = 2 * (hy + 6) * s, ds = dots || dotScale(s), sm = U.dr * s * ds < 6 ? " sm" : "";
  return `<svg class="tsvg ${cls}" width="${f2(w)}" height="${f2(h)}" viewBox="${f2(-w / 2)} ${f2(-h / 2)} ${f2(w)} ${f2(h)}" aria-hidden="true"><g transform="scale(${f2(s)})" style="--z:${f2(s * ds)}">${faceHTML(t, turns, deep)}${chairs(t, turns).map(([x, y], i) => { const st = seatState(t, i, off), p = P[t.seats[i]]; return `<g class="dot ${st}${sm}${me && t.seats[i] && [].concat(me).includes(t.seats[i]) ? " me" : ""}${hit && t.seats[i] === hit ? " hit" : ""}" data-i="${i}" transform="translate(${f2(x)} ${f2(y)}) scale(${f2(ds)})">${dotHTML(st, p)}</g>`; }).join("")}<g class="rt-ties">${s > .5 ? threads(t, turns, s, off, undefined, dots) : ""}</g></g></svg>`;
};
/* ----- the leaf a table carries -----
   The one on its card and on the sign, as light on the dark, and by day in ink. They come in one picture with the tool (host/leaves.mjs), each in both looks and opened before the room is drawn, so a table never stands there without its leaf.
   On a slow line they can be later than the room. Then they come up in their places all in one frame */
const LEAF = [264, 168], LEAVES = CORE.core.leaves || { dark: {}, light: {} }, leafPic = (k) => LEAVES[look()][k];
if (!leafPic("top")) LEAVES.late = () => { for (const e of $$(".rt-leaf[data-leaf], img[data-leaf]")) { e.setAttribute(e.matches("img") ? "src" : "href", leafPic(e.dataset.leaf)); isBack(e); } };
const treeFor = (t) => PRINT.treeOf(t);
/* the one on the table itself: it goes where the name goes, at the size of its table, and comes up in its place where there was none */
const standLeaf = (e, t, q, quiet) => {
  const on = !!q, came = on && !e.classList.contains("on");
  if (on) {
    const k = treeFor(t), u = leafPic(k);
    if (e.dataset.leaf !== k || (u && !e.hasAttribute("href"))) { e.dataset.leaf = k; if (u) e.setAttribute("href", u); else e.removeAttribute("href"); }
    if (came && !quiet) { e.style.transition = "none"; comeUp(e, 0); requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = ""; })); }
    const v = `translate(${f2(q.x)}px,${f2(q.y)}px)${q.r ? ` rotate(${q.r}deg)` : ""} scale(${(q.w / 64).toFixed(4)})`; if (e.style.transform !== v) e.style.transform = v;
  }
  e.classList.toggle("on", on);
};
/* it is where it belongs in this very frame, whatever way it would have gone there */
const atOnce = (e) => { e.style.transition = "none"; requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = ""; })); };
const leafHTML = (t, w) => { const k = treeFor(t), u = leafPic(k); return `<img class="leaf" data-leaf="${k}"${u ? ` src="${u}"` : ""} alt="" width="${f2(w)}" height="${f2(w * LEAF[1] / LEAF[0])}">`; };

/* Undo has put it somewhere else, or made it another shape: it is there in the first frame, and comes up from a little less than the light it has */
const isBack = (e) => { const o = e && !calm && +getComputedStyle(e).opacity; if (o) anim(e, [{ opacity: o * .6 }, {}], { duration: MS.new }); };
/* the clock of the map: a table that opens or grows, or the whole room laid out anew */
const pace = () => ({ duration: ({ travel: MS.far, lean: MS.lean, home: MS.home })[$("#stage").dataset.how] || MS.way, easing: TRAVEL });
/* something goes from one place on the screen to where it is now: straight there, or round c, the middle of its table */
const rideTo = (e, from, to, c) => {
  const [dx, dy] = [from[0] - to[0], from[1] - to[1]]; if (Math.hypot(dx, dy) < 1) return;
  if (!c) return anim(e, [{ translate: `${f2(dx)}px ${f2(dy)}px` }, { translate: "0px 0px" }], { duration: MS.way, easing: TRAVEL });
  const p = ([x, y]) => [Math.hypot(x - c[0], y - c[1]), Math.atan2(y - c[1], x - c[0])], [r0, g0] = p(from), [r1, g1] = p(to), turn = ((g0 - g1) * 180 / Math.PI + 540) % 360 - 180;
  anim(e, Array.from({ length: 13 }, (_, k) => { const z = 1 - travelled(k / 12), r = r1 + (r0 - r1) * z, g = g1 + turn * z * Math.PI / 180; return { translate: `${f2(c[0] + r * Math.cos(g) - to[0])}px ${f2(c[1] + r * Math.sin(g) - to[1])}px` }; }), { duration: MS.way, easing: "linear" });
};
/* where the names stand, seen from the middle of their table: on the card, and round the open one. Asked before something changes, so that a name can set off from where it was */
const labSpots = () => new Map($$("#hero .det-lab, #lens .det-lab").flatMap((e) => { const o = e.parentNode.getBoundingClientRect(), m = $(".nmx > span", e)?.getBoundingClientRect(); return m?.width ? [[`${e.closest("#hero") ? "#hero" : "#lens"} ${e.dataset.seat}`, [m.x + m.width / 2 - o.x, m.y + m.height / 2 - o.y]]] : []; }));
/* a name whose dot is still on the way: it is there in the frame the dot arrives */
const nameLate = (e, ms) => { for (const x of e.getAnimations()) x.cancel(); const all = ms + MS.new; anim(e, [{ opacity: 0 }, { opacity: 0, offset: ms / all }, { opacity: .6, offset: ms / all }, {}], { duration: all, easing: "linear" }); };
/* somebody moving along their own table goes round it, in the big drawing and in the small one, if there are only free chairs in between. The dot, its name and the line to whoever goes with them are one thing, in every
   frame, and the ring of the chair they go to goes as the dot comes over it. Where others sit on the way there is no trip: they are on the pressed chair in the first frame, with the light of somebody who has sat down, as when
   they are put down from the hand. moves: from which chair to which. swap: two who change places. was: where the names were, see labSpots */
const glide = (t, moves, { swap = false, was = new Map() } = {}) => {
  if (calm || !moves.length) return;
  const round = t.shape === "round", p = perSide(t), all = swap ? [...moves, ...moves.map(([i, j]) => [j, i])] : moves, a = pose.at.get(t.id), g = a && $(`#tables [data-id="${CSS.escape(t.id)}"]`), card = hero?.t === t && $("#hero .tsvg"), open = S.view === "room" && S.open === t.id;
  const turn = (c, i, j) => ((c[j][2] - c[i][2]) * 180 / Math.PI + 540) % 360 - 180, between = (c, i, j) => { const l = []; if (round) for (let k = turn(c, i, j) > 0 ? 1 : -1, q = (i + k + t.cap) % t.cap; q !== j; q = (q + k + t.cap) % t.cap) l.push(q); else for (let q = Math.min(i, j) + 1; q < Math.max(i, j); q++) l.push(q); return l; };
  const c0 = chairs(t), clear = !swap && all.every(([i, j]) => (round || i < p === j < p) && between(c0, i, j).every((q) => !t.seats[q] || all.some((m) => m.includes(q)))), ms = !round && all.some(([i, j]) => Math.abs(i - j) > 3) ? MS.far : MS.way; if (!clear) return here(all.filter(([, j]) => t.seats[j]).map(([, j]) => [t, j])); const late = { duration: ms + MS.new, easing: "linear" }, lin = { duration: ms, easing: "linear" };
  // where they are when a share of the time is behind them
  const path = (c, i, j) => {
    const [x, y, g1] = c[j], r = turn(c, i, j) * Math.PI / 180, R = Math.hypot(x, y);
    return (e) => { const u = travelled(e); if (round) { const g = g1 - r * (1 - u); return [R * Math.cos(g), R * Math.sin(g), g, R]; } return [x + (c[i][0] - x) * (1 - u), y + (c[i][1] - y) * (1 - u)]; };
  };
  for (const { dot, box, labs, s, turns, z } of [card && { dot: (j) => $(`.dot[data-i="${j}"]`, card), box: card.firstElementChild, labs: "#hero", s: hero.plan.s, turns: hero.plan.turns, z: hero.plan.ds || dotScale(hero.plan.s) }, g && { dot: (j) => $$(".rt-dots > .dot", g)[j], box: $(".rt-ring", g), labs: open ? "#lens" : "", s: a.s, turns: whole(a.turns), z: dotScale(a.s) }].filter(Boolean)) {
    const c = chairs(t, turns), way = all.map(([i, j]) => path(c, i, j)), es = Array.from({ length: 17 }, (_, k) => k / 16);
    all.forEach(([i, j], k) => {
      anim(dot(j), es.map((e) => { const [x, y] = way[k](e); return { transform: `translate(${f2(x)}px,${f2(y)}px) scale(${f2(z)})` }; }), lin);
      if (!all.some((m) => m[0] === j)) { const f = el("g", "dot f"), end = () => f.remove(); f.innerHTML = dotHTML("f"); f.setAttribute("transform", `translate(${f2(c[j][0])} ${f2(c[j][1])}) scale(${f2(z)})`); const top = $(".rt-face", box); /* under the chairs. The parts of a table are found by their order, so it stands in one of them, not between them */ top ? top.append(f) : $(".dot", box).before(f); anim(f, es.map((e) => { const [x, y] = way[k](e); return { opacity: f2(clamp((Math.hypot(x - c[j][0], y - c[j][1]) / (U.dr * z) - 1) / 1.5, 0, 1)) }; }), lin).finished.then(end, end); }
      const e = labs ? $(`${labs} .det-lab[data-seat="${j}"]`) : $$("#names.on .nm").find((q) => q._q?.o.t === t && q._q.o.i === j), from = labs && was.get(`${labs} ${i}`); if (!e) return; if (!from) return nameLate(e, ms);
      // round the outside of its dot, from the side it was on to the side it will be on, the way the dot goes
      for (const x of e.getAnimations()) x.cancel(); const m = $(".nmx > span", e).getBoundingClientRect(), o = e.parentNode.getBoundingClientRect(), X1 = c[j][0] * s, Y1 = c[j][1] * s, rx = m.width / 2 + 12, ry = m.height / 2 + 11, n0 = [(from[0] - c[i][0] * s) / rx, (from[1] - c[i][1] * s) / ry], n1 = [(m.x + m.width / 2 - o.x - X1) / rx, (m.y + m.height / 2 - o.y - Y1) / ry];
      const g0 = Math.atan2(n0[1], n0[0]), r0 = Math.hypot(...n0), r1 = Math.hypot(...n1), d = round ? Math.sign(turn(c, i, j)) : 0; let dg = ((Math.atan2(n1[1], n1[0]) - g0) * 180 / Math.PI + 540) % 360 - 180; if (dg * d < -90) dg += 360 * d;
      anim(e, es.map((q) => { const [x, y] = way[k](q), u = travelled(q), h = g0 + dg * u * Math.PI / 180, r = r0 + (r1 - r0) * u; return { translate: `${f2(x * s + r * rx * Math.cos(h) - X1 - n1[0] * rx)}px ${f2(y * s + r * ry * Math.sin(h) - Y1 - n1[1] * ry)}px` }; }), lin);
    });
    // the line between two who go together is drawn between their dots all the way. One to somebody who stays where they are is there once both are
    for (const q of $$(".tie", box)) {
      const [i, j] = q.dataset.c.split(" ").map(Number), A = all.findIndex((m) => m[1] === i), B = all.findIndex((m) => m[1] === j); if (A < 0 && B < 0) continue; for (const x of q.getAnimations()) x.cancel();
      if (A < 0 || B < 0 || !BENDS || nextSeat(t, all[A][0]) !== all[B][0]) { anim(q, [{ opacity: 0 }, { opacity: 0, offset: ms / late.duration }, {}], late); continue; }
      const gap = U.dr * z + 3.5; anim(q, es.map((e) => {
        const f = way[A](e), h = way[B](e); let at; if (round) { const w = ((h[2] - f[2]) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), m = gap / U.rs; at = (k) => { const g = f[2] + m + Math.max(0, w - 2 * m) * k, r = f[3] + (h[3] - f[3]) * k; return [r * Math.cos(g), r * Math.sin(g)]; }; } else { const m = Math.min(.5, gap / Math.hypot(h[0] - f[0], h[1] - f[1])); at = (k) => { const w = m + (1 - 2 * m) * k; return [f[0] + (h[0] - f[0]) * w, f[1] + (h[1] - f[1]) * w]; }; }
        return { d: `path("${Array.from({ length: 7 }, (_, k) => (k ? "L" : "M") + at(k / 6).map(f2).join(" ")).join("")}")` };
      }), lin);
    }
  }
};

/* ----- a table is one thing -----
   Its edge, its chairs and the lines between them change in one run. The outline goes from what it is to what it will be, and every chair
   keeps its share of the way round it and its distance from it: nobody lies on the table, and nobody is left behind by it */
/* the way round a table, as far out as its chairs stand: straight along the top and the bottom, along the sides, and round four corners */
const rim = ([w, h, r], d) => { const a = w / 2 - r, b = h / 2 - r, q = r + d; return { a, b, q, c: Math.PI * q / 2, all: 4 * (a + b) + 2 * Math.PI * q }; };
/* a point on it, by its share of the way: clockwise from the middle of the top. The second half is the first one turned round */
const rimAt = ({ a, b, q, c, all }, u) => {
  const v = (u - Math.floor(u)) % 1 /* a hair before the top is 1 after rounding, and that isn't the foot */, k = v < .5 ? 1 : -1, bend = (x, y, g) => [k * (x + q * Math.cos(g)), k * (y + q * Math.sin(g))]; let s = v % .5 * all;
  if (s <= a) return [k * s, -k * (b + q)]; s -= a; if (s <= c) return bend(a, -b, s / q - Math.PI / 2); s -= c; if (s <= 2 * b) return [k * (a + q), k * (s - b)]; s -= 2 * b;
  return s <= c ? bend(a, b, s / q) : [k * (a - s + c), k * (b + q)];
};
const rimShare = ({ a, b, q, all }, x, y) => { const k = x > 0 || (!x && y < 0) ? 1 : -1, X = k * x, Y = k * y, s = X <= a ? Y < 0 ? X : all / 2 - X : Math.abs(Y) <= b ? all / 4 + Y : Y < 0 ? a + q * (Math.atan2(Y + b, X - a) + Math.PI / 2) : all / 2 - a - q * (Math.PI / 2 - Math.atan2(Y - b, X - a)); return s / all + (k < 0 ? .5 : 0); };
/* a table as it is drawn: its edge, the ring round it, how far out and how big its chairs are, who sits on them and where on the way round. z: the size of a chair */
const figure = (t, turns, z) => { const [body, ring] = outline(t, turns), d = t.shape === "round" ? U.rs - U.R : U.off - U.D / 2, m = rim(body, d); let last = -.5; return { body, ring: [...ring, 0, 0].slice(0, 5), d, z, seats: [...t.seats], u: chairs(t, turns).map(([x, y]) => { const v = rimShare(m, x, y); return last = v - Math.floor(v - last); }) }; };
/* how far something that moves has come. All the way, when it has landed or was never there */
const gone01 = (a) => a?.effect?.getComputedTiming().progress ?? 1;
const midway = ({ A, B, q }, p) => { const m = (a, b) => a + (b - a) * p, l = (a, b) => b.map((v, i) => m(a[i], v)); return { body: l(A.body, B.body), ring: l(A.ring, B.ring), d: m(A.d, B.d), z: m(A.z, B.z), seats: B.seats, u: l(q, B.u) }; };
/* the table as it looks at this moment, also in the middle of a run: the next one begins there */
const figNow = (g) => { const p = g._run ? gone01(g._run.a) : 1; return p < 1 ? midway(g._run, travelled(p)) : g._fig; };
const dropRun = (g) => { if (!g._run) return; g._run = null; for (const e of $$(".rt-glow, .rt-face > *, .rt-dots > *, .rt-ties > *", g)) for (const x of e.getAnimations()) x.cancel(); };
const quarterFig = (f, n) => { const [w, h, r, x, y] = f.ring, k = (n % 4 + 4) % 4, o = quarter([x, y, 0], k); return { ...f, body: k % 2 ? [f.body[1], f.body[0], f.body[2]] : f.body, ring: k % 2 ? [h, w, r, o[0], o[1]] : [w, h, r, o[0], o[1]], u: f.u.map((v) => v + n / 4) }; };
/* where each chair of the new figure sets off: people by who they are, free chairs in their order. A chair that is new comes up between its neighbours, who make room for it. All go
   the same way round, whichever is shorter for them together, so nobody meets anybody */
const setOff = (A, B) => {
  const n = B.u.length, m = A.u.length, at = []; for (let j = 0, i = 0; j < n; j++, i++) { while (m - i > n - j && !A.seats[i] && B.seats[j]) i++; at.push(i < m ? i : -1); }
  const all = (k) => at.reduce((s, i, j) => s + (i < 0 ? 0 : Math.abs(A.u[i] + k - B.u[j])), 0), k = [0, 1, -1].sort((a, b) => all(a) - all(b))[0], q = at.map((i) => i < 0 ? null : A.u[i] + k);
  for (let j = 0; j < n; j++) if (q[j] == null) { let e = j; while (e < n && q[e] == null) e++; const a = q[j - 1] ?? q[e] - 1 / n, b = q[e] ?? q[0] + 1; for (let x = j; x < e; x++) q[x] = a + (b - a) * (x - j + 1) / (e - j + 1); }
  return { q, at };
};
/* the line between two chairs, from the edge of one to the edge of the other, along the outline */
const BENDS = !!window.CSS?.supports?.("d", 'path("M0 0")');
const tieEnds = ({ m, z, u }, i, j) => { const e = (U.dr * z + 3.5) / m.all, a = u[i] + e; return [a, Math.max(a, u[j] + (u[j] < u[i] ? 1 : 0) - e)]; }, tieAt = (s, i, j, n) => { const [a, b] = tieEnds(s, i, j); return `path("${Array.from({ length: n + 1 }, (_, k) => (k ? "L" : "M") + rimAt(s.m, a + (b - a) * k / n).map(f2).join(" ")).join("")}")`; };
/* when a share of the way is behind it: travelled, asked the other way round. A run is written out at even moments and at even pieces of the way as well, so that nobody cuts a corner */
const whenAt = (y) => { let a = 0, b = 1, t = .5; for (let k = 0; k < 18; k++) { t = (a + b) / 2; const u = 1 - t; 3 * u * u * t * .72 + 3 * u * t * t + t * t * t < y ? a = t : b = t; } const u = 1 - t; return 3 * u * u * t * .32 + t * t * t; };
const stepsFor = (n) => [...new Set([...Array.from({ length: 13 }, (_, k) => k / 12), ...Array.from({ length: n - 1 }, (_, k) => whenAt((k + 1) / n))])].sort((a, b) => a - b);
/* the run itself. had: the lines that were there. A new one comes up between its two chairs while they are on their way, and one that no longer holds is gone at once */
const reshape = (g, A, B, had) => {
  const [glow, face, dots, ties] = $(".rt-ring", g).children, { q, at } = setOff(A, B), o = pace(), r = { A, B, q }, lin = { ...o, easing: "linear" }, box = ([w, h, r, dx, dy]) => ({ x: `${f2(-w / 2 + (dx || 0))}px`, y: `${f2(-h / 2 + (dy || 0))}px`, width: `${f2(w)}px`, height: `${f2(h)}px`, rx: `${f2(r)}px`, ry: `${f2(r)}px` });
  const far = Math.max(...q.map((v, j) => Math.abs(B.u[j] - v))) * Math.max(...[A, B].map((f) => rim(f.body, f.d).all)), way = stepsFor(clamp(Math.ceil(far / 14), 8, 40)).map((offset) => { const s = midway(r, travelled(offset)); return Object.assign(s, { offset, m: rim(s.body, s.d) }); });
  // drawn again as it goes, not squeezed: a corner is always a corner
  if (A.body.join() !== B.body.join() || A.ring.join() !== B.ring.join()) { for (const e of face.children) { if (e.matches(".rt-shade")) continue; const k = e.classList.contains("rt-body") ? "body" : "ring"; anim(e, [box(A[k]), box(B[k])], o); } anim(glow, [{ transform: `scale(${(A.body[0] + 150) / (B.body[0] + 150)},${(A.body[1] + 150) / (B.body[1] + 150)})` }, { transform: "none" }], o); }
  [...dots.children].forEach((d, j) => { const f = anim(d, way.map(({ offset, m, z, u }) => { const [x, y] = rimAt(m, u[j]); return { offset, transform: `translate(${f2(x)}px,${f2(y)}px) scale(${z.toFixed(3)})` }; }), lin); r.a ||= f; if (at[j] < 0) comeUp(d, 0); });
  for (const e of ties.children) { const [i, j] = e.dataset.c.split(" ").map(Number); if (BENDS) { const n = clamp(Math.ceil(Math.max(...way.map((s) => { const [a, b] = tieEnds(s, i, j); return (b - a) * s.m.all; })) / 9), 3, 16); anim(e, way.map((s) => ({ offset: s.offset, d: tieAt(s, i, j, n) })), lin); } else anim(e, [{ opacity: 0 }, { opacity: 0, offset: .6 }, {}], lin); if (BENDS && !had.has(at[i] + " " + at[j])) comeUp(e, 0); }
  return r;
};

/* its light, or by day its shadow */
const under1 = (glow) => { const [t, turns, X, Y] = glow._of, u = inLight() ? shadeOf(outline(t, turns)[0], X, Y) : String(GLOW); if (glow.getAttribute("href") !== u) glow.setAttribute("href", u); };
/* the light stops at the walls */
const lightIn = (glow, t, a, V) => {
  const tilt = t.shape === "round" ? 0 : slant(a.turns), [gx, gy] = half(t, a.turns - tilt), X = gx + AROUND, Y = gy + AROUND, B = V && pose.B, m = (v) => f2(Math.max(0, v)) + "px"; glow._of = [t, a.turns - tilt, X, Y]; under1(glow);
  glow.setAttribute("x", f2(-X)); glow.setAttribute("y", f2(-Y)); glow.setAttribute("width", f2(2 * X)); glow.setAttribute("height", f2(2 * Y));
  if (B && tilt) { const back = (x, y) => quarter([(x - a.x) / a.s, (y - a.y) / a.s, 0], (4 - tilt) % 4), at = [[B.x, B.y], [B.x + B.w, B.y], [B.x + B.w, B.y + B.h], [B.x, B.y + B.h]].map(([x, y]) => back(x, y)); glow.style.clipPath = `polygon(${at.map(([x, y]) => `${f2(x + X)}px ${f2(y + Y)}px`).join()})`; return; }
  glow.style.clipPath = B ? `inset(${m(Y - (a.y - B.y) / a.s)} ${m(X - (B.x + B.w - a.x) / a.s)} ${m(Y - (B.y + B.h - a.y) / a.s)} ${m(X - (a.x - B.x) / a.s)})` : "";
};
const el = (n, cls) => { const e = document.createElementNS(NS, n); if (cls) e.setAttribute("class", cls); return e; };
const put = (e, a) => { const v = `translate(${f2(a.x)}px,${f2(a.y)}px)${a.r ? ` rotate(${a.r}deg)` : ""}${a.k ? ` scale(${a.k})` : ""}`; if (e.style.transform !== v) e.style.transform = v; };
const stageLabel = (t, ot, kin, first) => {
  const c = `${t.name}, ${taken(t)} of ${t.cap}`, hh = nowHH(), more = t === kin ? ", with more chairs" : "";
  if (S.carry) return `${c}. ${free(t) ? `Move ${P[S.carry].m} here` : `Full. Swap ${P[S.carry].m} with somebody here`}`;
  if (S.view === "seat" && hh) return `${c}${t === first ? ", suggested first" : ""}${t === ot ? `, ${first ? "being tried" : "suggested"} for ${hh.short}${more}${fits(t) && !S.look && !S.hi ? `. Enter seats ${hh.people.length > 1 ? "them" : hh.short} there` : ""}` : fits(t) || more ? `. Try ${hh.short} here${more}` : free(t) ? ", not enough chairs together" : ", full"}`;
  // what a press does to it, and who sits there: that stands under it, and is not read there
  if (S.arrange && !S.going) return S.sel === t.id ? `${t.name}, chosen. Arrow keys move it` : `${c}. Enter chooses it`;
  const k = kindOf(t); return `${c}${k ? `, ${k.g}` : ""}${t === ot ? `, ${first ? "being tried" : "suggested"} for ${hh.short}${more}` : t === first ? `, suggested first for ${hh.short}` : ""}`;
};
/* a word on the wall or by the door is not there while a table stands on it */
const wordClear = (c, x, y) => {
  const r = +c.dataset.at.split(" ")[2], w = textW(c.textContent, 13) / 2 + 5, [x0, x1, y0, y1] = r ? [x - 14, x + 14, y - w, y + w] : [x - w, x + w, y - 13, y + 4];
  const V = pose.V, d = S.dance; if ((c.textContent === "Door" || c.dataset.own) && d.on && d.w) { const [X, Y] = pt(d.x, d.y, V), a = (V.up ? d.h : d.w) * V.kx / 2 + 3, b = (V.up ? d.w : d.h) * V.ky / 2 + 3; if (hits4([x0, y0, x1, y1], [X - a, Y - b, X + a, Y + b])) return false; }
  return !S.tables.some((t) => { const a = pose.at.get(t.id), [hx, hy] = half(t, a.turns), l = a.lab, under = l.out && !l.box && !a.open; if (l.box && !a.open && hits4([x0, y0, x1, y1], [a.x + l.box[0], a.y + l.box[1], a.x + l.box[2], a.y + l.box[3]])) return true; if (l.sub && !a.open && hits4([x0, y0, x1, y1], [a.x - textW(l.sub.txt, subSize()) / 2 - 16, a.y + l.sub.y - 11, a.x + textW(l.sub.txt, subSize()) / 2 + 16, a.y + l.sub.y + 3])) return true; if (!pose.V.up && t.sides === 1 && t.shape === "long" && a.turns % 2) { const k = a.turns % 4 === 1 ? 1 : -1, e = a.x + k * U.off * a.s; if (hits4([x0, y0, x1, y1], [Math.min(e, e + k * 72), a.y - hy * a.s, Math.max(e, e + k * 72), a.y + hy * a.s])) return true; } const w2 = under ? Math.max(Math.abs(l.name.x) + textW(l.name.txt, l.fs, 600) / 2, l.cnt.txt ? Math.abs(l.cnt.x) + textW(l.cnt.txt, l.cs) / 2 : 0) + 3 : 0, bot = a.y + hy * a.s;
    return (x0 < a.x + hx * a.s && x1 > a.x - hx * a.s && y0 < bot && y1 > a.y - hy * a.s) || (under && x0 < a.x + w2 && x1 > a.x - w2 && y0 < bot + l.low && y1 > bot); });
};
const hideWords = () => { for (const c of $$("#ground .fl-cap")) { const [x, y] = c.dataset.at.split(" ").map(Number); c.classList.toggle("off", !wordClear(c, x, y)); } };
/* as near the middle of its wall as there is a clear place. The door's stays at the door */
const placeWords = (still) => {
  if (leaning()) return askedFor(); const V = pose.V, wall = (V.up ? RH * V.kx : RH * V.ky) / 2 - 44;
  for (const c of $$("#ground .fl-cap")) {
    const [x, y, r] = c.dataset.at.split(" ").map(Number), [mx, my] = pt(0, RH / 2, V); let to = null;
    if (c.textContent === "Door" || c.dataset.own) to = wordClear(c, x, y) ? [x, y] : null;
    else for (let d = 0; d <= wall && !to; d += 6) for (const k of d ? [d, -d] : [0]) { const q = V.up ? [mx + k, y] : [x, my + k]; if (wordClear(c, ...q)) { to = q; break; } }
    const gone = c.classList.contains("off"); c.classList.toggle("off", !to); if (!to || (to[0] === x && to[1] === y)) continue;
    c.dataset.at = `${f2(to[0])} ${f2(to[1])} ${r}`; c.setAttribute("transform", `translate(${f2(to[0])} ${f2(to[1])})${r ? ` rotate(${r})` : ""}`); if (!still && !gone && !S.open) comeUp(c, 0);
  }
  askedFor();
};
/* With a table open the words on the floor step back. What somebody there asks for keeps its own: whoever wants to be near the door is seen together with the word "Door". Unless a name at that table lies on it */
const askedFor = () => {
  const t = S.view === "room" && T(S.open), a = t && pose.at.get(t.id), l = a ? t.seats.filter(Boolean).map((id) => P[id].needs || "").filter(Boolean) : [], who = l.length && offerTable() === t && !S.carry ? nowHH().people : [], put = l.length ? nameBoxes(t, a.s, a.turns, who.length ? offerSeats(t) : [], who) : [];
  for (const c of $$("#ground .fl-cap")) { const [x0, y0, r] = c.dataset.at.split(" ").map(Number), moves = c.dataset.own && !/^(Door|Windows?|Fireplace)$/.test(c.textContent), [x, y] = moves ? seenAt([x0, y0]) : [x0, y0], w = textW(c.textContent, 13) / 2 + 5, b = r ? [x - 14, y - w, x + 14, y + w] : [x - w, y - 13, x + w, y + 4], own = new RegExp(`\\b${c.textContent.replace(/s$/, "")}s?\\b`, "i"); c.style.translate = moves && leaning() ? `${f2(x - x0)}px ${f2(y - y0)}px` : ""; /* the word for the bar goes with the bar */ c.classList.toggle("ask", l.some((s) => own.test(s)) && !put.some(([x0, y0, x1, y1]) => hits4([a.x + x0, a.y + y0, a.x + x1, a.y + y1], b))); }
};
/* a table gives off more light the more people sit at it. Long ones stand close, so each gives a little less */
const glowOf = (t) => taken(t) / t.cap * (t.shape === "long" && t.sides === 2 ? .7 : 1);
/* a long way written out in steps, for whatever has to bend on it. Off at once, gently in */
const soft = (f, n = 24, way = travelled) => Array.from({ length: n + 1 }, (_, k) => f(way(k / n), k / n));
/* the longest things in the room go by way of the corner. They set off gently: off at once would be a third of their own length in the first frame */
const gently = (u) => u * u * (3 - 2 * u);
/* a table that was in the hand, or carried over the others, comes down from there. It is put back in its row at that moment, and what is put
   back forgets where it was, so the way is written out. Far away it takes a little longer */
const pickedUp = (g) => anim($(".rt-ring", g), [{ scale: "1" }, { scale: "1.05" }], { duration: MS.new });
const comeDown = (g, b, a, travel) => {
  const d = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, far = !travel && d > 120, ms = travel ? MS.far : far ? clamp(120 * d / Math.max(a.w, a.h), MS.far, 480) : MS.way, at = (x, y) => ({ transform: `translate(${f2(x)}px,${f2(y)}px)` });
  if (d > .5) anim(g, far ? soft((u) => at(b.x + (a.x - b.x) * u, b.y + (a.y - b.y) * u)) : [at(b.x, b.y), at(a.x, a.y)], { duration: ms, easing: far ? "linear" : TRAVEL });
  if (g._down) { anim($(".rt-ring", g), far ? [{ scale: "1.05" }, { scale: "1.05", offset: .6 }, { scale: "1" }] : [{ scale: "1.05" }, { scale: "1" }], { duration: ms }); anim($(".rt-body", g), [{ fill: "var(--table-hand)" }, {}], { duration: MS.way }); }
};
/* draw the tables as the plan has them now. hold: chairs still waiting for somebody on the way over, only the dot is missing there. how: which movement this is */
let lastMode = "none", stillTo = 0;
/* several tables can be waiting for people at once */
const inSet = (h, id, i) => !!h && [].concat(h).some((q) => q.id === id && (i == null || q.seats.includes(i)));
/* when every table changes place at once, two that end up one above the other would go through each other on the way. Straight
   there, or up and down first, or sideways first: whichever keeps them apart. Each is when sideways starts and ends, then up and down */
const bend = (x1, y1, x2, y2) => (x) => { let a = 0, b = 1, t = .5; for (let k = 0; k < 18; k++) { t = (a + b) / 2; const u = 1 - t; 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t < x ? a = t : b = t; } const u = 1 - t; return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t; };
const travelled = bend(.32, .72, 0, 1);
/* somebody who crosses the room: gently off and gently down, and longer for a longer way, so that the eye can go with them. Nobody waits for it */
const FLIGHT = "cubic-bezier(.4,.2,.1,1)", flown = bend(.4, .2, .1, 1), flightMs = (a, b, way) => Math.round(clamp(200 + .26 * (way ? way.long : Math.hypot(b.x - a.x, b.y - a.y)), 280, 460));
/* A chair on the far side of its table: straight there they would be under the table just as they arrive. So they go round it, outside the other chairs, on the shorter side, and are in sight the whole way.
   long: how far that is, at(u): where they are and which way they look with the part u of the way behind them. null: nothing is in the way */
const roundTable = (a, b, t) => {
  const p = pose?.at.get(t.id); if (!p || slanted(t, p.turns)) return null; const [[w, h, r0]] = outline(t, p.turns), W = w * p.s / 2, H = h * p.s / 2, R = Math.min(r0 * p.s, W, H), far = (l) => l.reduce((s, q, i) => i ? s + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0, 0);
  const off = (x, y) => { const qx = Math.abs(x - p.x) - W + R, qy = Math.abs(y - p.y) - H + R; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R; }, sees = ([x, y]) => { for (let m = 0; m < 48; m++) if (off(a.x + (x - a.x) * m / 48, a.y + (y - a.y) * m / 48) < b.r) return false; return true; };
  if (off(a.x, a.y) < 3 * b.r || sees([b.x, b.y])) return null;
  const out = Math.max(off(b.x, b.y), 0) + 2.2 * b.r, C = [], P = []; for (const [sx, sy, g0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let g = 0; g <= 90; g += 5) { const q = (g0 + g) * Math.PI / 180; C.push([p.x + sx * (W - R) + (R + out) * Math.cos(q), p.y + sy * (H - R) + (R + out) * Math.sin(q)]); }
  C.forEach((q, i) => { const z = C[(i + 1) % C.length], n = Math.max(1, Math.ceil(Math.hypot(z[0] - q[0], z[1] - q[1]) / 8)); for (let m = 0; m < n; m++) P.push([q[0] + (z[0] - q[0]) * m / n, q[1] + (z[1] - q[1]) * m / n]); });
  const near = P.reduce((k, q, i) => Math.hypot(q[0] - b.x, q[1] - b.y) < Math.hypot(P[k][0] - b.x, P[k][1] - b.y) ? i : k, 0);
  const side = (d) => { const l = []; let m = near; for (let n = 0; n < P.length && !sees(P[m]); n++) { l.unshift(P[m]); m = (m + d + P.length) % P.length; } l.unshift(P[m]); /* in to the chair on a slant, not round a corner */ while (l.length > 1 && Math.hypot(l.at(-1)[0] - b.x, l.at(-1)[1] - b.y) < 4.5 * b.r) l.pop(); return [[a.x, a.y], ...l, [b.x, b.y]]; };
  const raw = [side(1), side(-1)].sort((x, y) => far(x) - far(y))[0], even = (l) => { const L = far(l), n = Math.max(24, Math.round(L / 6)), o = []; let i = 1, s = 0, d = Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]); for (let k = 0; k <= n; k++) { const u = L * k / n; while (i < l.length - 1 && s + d < u) { s += d; i++; d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); } const f = d ? clamp((u - s) / d, 0, 1) : 1; o.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f]); } return o; };
  let l = even(raw); for (let pass = 0; pass < 3; pass++) l = l.map((q, i) => { const n = Math.min(5, i, l.length - 1 - i); let x = 0, y = 0; for (let m = -n; m <= n; m++) { x += l[i + m][0]; y += l[i + m][1]; } return [x / (2 * n + 1), y / (2 * n + 1)]; }); l = even(l);
  const last = l.length - 1; return { long: far(l), at: (u) => { const k = clamp(u, 0, 1) * last, i = Math.min(last - 1, Math.floor(k)), f = k - i, [p0, p1] = [l[i], l[i + 1]]; return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI]; } };
};
/* how long somebody is on the way to a chair of this table, for whatever waits for them */
const flightTo = (t, [a, b]) => { const v = $(".views").getBoundingClientRect(), [p, q] = [a, b].map((z) => ({ x: z.x - v.left, y: z.y - v.top, r: z.r })); return flightMs(p, q, roundTable(p, q, t)); };
const ROUTES = [[0, 1, 0, 1], [.3, 1, 0, .7], [0, .7, .3, 1]];
const onRoute = (r, u, a, b) => [a.x + (b.x - a.x) * travelled(clamp((u - r[0]) / (r[1] - r[0]), 0, 1)), a.y + (b.y - a.y) * travelled(clamp((u - r[2]) / (r[3] - r[2]), 0, 1))];
const routeFor = (from, next) => {
  const l = S.tables.map((t) => [from.at.get(t.id), next.at.get(t.id)]).filter(([a]) => a), over = (r) => { let sum = 0; for (let k = 1; k < 12; k++) { const u = k / 12, g = travelled(u), q = l.map(([a, b]) => [...onRoute(r, u, a, b), (a.w + (b.w - a.w) * g) / 2 - 5, (a.h + (b.h - a.h) * g) / 2 - 5]); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const x = q[i][2] + q[j][2] - Math.abs(q[i][0] - q[j][0]), y = q[i][3] + q[j][3] - Math.abs(q[i][1] - q[j][1]); if (x > 0 && y > 0) sum += x * y; } } return sum; };
  const c = ROUTES.map(over), k = c.indexOf(Math.min(...c)); return k && c[k] < c[0] * .8 ? ROUTES[k] : null;
};
const underway = new Set(); // those in the air: whatever is drawn meanwhile, such as the next family, their chairs are filled when they get there
const drawStage = ({ still = false, how = "", hold = null, pop = null } = {}) => {
  if (underway.size && how !== "back") hold = [...[].concat(hold || []), ...[...underway].filter((q) => !/finished|idle/.test(q.a.playState))];
  const svg = $("#stage"), root = $("#tables"), next = poseNow(); if (!svg) return;
  // somebody leans over a table, over another one, or stands up again: that has its own clock, whichever press it came from. was1: how large those two are at this moment, looked at before anything is written, or the whole room would be worked out twice in that frame
  const from = pose, lens1 = next?.mode === "floor" && from.mode === "floor" && !how && !next.V.up && [from, next].map((p) => S.tables.find((t) => p.at.get(t.id)?.open)?.id || ""), leans = lens1 && (lens1[0] !== lens1[1] || leaning(from) !== leaning(next)); if (leans) airClear(); if (leans) how = lens1[1] && leaning(next) || lens1[1] && lens1[0] !== lens1[1] ? "lean" : "home"; const was1 = leans && !calm && lens1[0] !== lens1[1] ? lens1.map((id) => { const g = id && root.querySelector(`[data-id="${CSS.escape(id)}"]`), m = g && new DOMMatrix(getComputedStyle($(".rt-ring", g)).transform), q = g && new DOMMatrix(getComputedStyle(g).transform); return g ? { g, id, x: q.e, y: q.f, z: Math.hypot(m.a, m.b) * Math.hypot(q.a, q.b), ...stillOn(g) } : null; }) : null;
  $("#who").classList.remove("on");
  svg.setAttribute("class", [next ? "m-" + next.mode : "off", next?.V && !isPhone() ? "edge" : "", asked() && (S.view !== "room" || findGuests(asked()).some((o) => o.t)) || S.hi && S.view !== "seat" ? "finding" : "", S.carry ? "carrying" : "", S.going ? "clearing" : "", S.view === "room" && S.open && !held?.away ? "open" : "", held?.away ? "aloft" : "", S.arrange ? "arr" : "", S.queue.length ? "" : "lit", svg.classList.contains("named") ? "named" : "", svg.classList.contains("still") ? "still" : ""].filter(Boolean).join(" "));
  if (!next) {
    lastMode = "none"; drawTags(); return drawNames();
  }
  pose = next; drewAt = performance.now();
  // from one page to the next the tables are simply where they stand there. Only when the last chair is taken do they go to it, and on a phone
  // back: Undo and Redo. Nothing goes anywhere, all of it stands where it belongs
  const back = how === "back", turn = lastMode !== next.mode && lastMode !== "none", plain = turn && (back || (!how && !isPhone())); if (plain) comeUp(svg);
  still ||= lastMode === "none" || plain || back; svg.classList.toggle("still", still); svg.dataset.how = back ? "" : how || (turn && !plain ? "travel" : "");
  // the ground is only there when the tables stand in the room
  let grew = false;
  const ground = $("#ground"), gV = groundV(), vk = next.V ? Object.values(gV).map((v) => (+v).toFixed(4)).join() /* a hundredth of its scale is 16 px of wall, so the room stopped short of where it belongs after the left bar had folded */ + (S.house ? `|${S.house.id}.${S.house.version}` : "") : "";
  if (next.V && ground.dataset.v !== vk) {
    ground.innerHTML = groundHTML(gV, next.mode); onFloor(ground); ground.dataset.v = vk; if (back && !plain) isBack(ground);
    // when the room grows its walls start where they were, and move out in step with the tables, never behind them
    if (!still && from.V) { const a = from.B0 || from.B, b = next.B0 || next.B, sx = a.w / b.w, sy = a.h / b.h; grew = [1 / sx, 1 / sy]; anim(ground, [{ transform: `translate(${f2(a.x - b.x * sx)}px,${f2(a.y - b.y * sy)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})` }, { transform: "none" }], pace()); }
  }
  if (next.V) { const cam = cameraOf(next), e = $("#nearer"); if (e.style.transform !== cam) e.style.transform = cam; } framed(next);
  // the walls come up at their own size
  const opening = !still && !!next.V && from.mode === "grid" && !from.V; if (opening) comeUp(ground, 0);
  ground.classList.toggle("on", !!next.V); if (next.V) { const e = $("#dance"), as = () => [e.style.transform, e.dataset.key, e.classList.contains("off")].join(), was = as(); drawDance(still || opening); if (back && !plain && was !== as()) isBack(e); placeWords(still || opening); }
  if (grew) { const [x1, y1] = grew, own = `scale(${x1.toFixed(4)},${y1.toFixed(4)})`; for (const c of $$("#ground .fl-cap:not(.off)")) { const [x, y, r] = c.dataset.at.split(" "), at = (z) => ({ transform: `translate(${x}px,${y}px) ${z} rotate(${r}deg)` }); anim(c, [at(own), at("scale(1,1)")], pace()); } for (const c of $$("#dance :is(.df-pl, .df-lab)")) anim(c, [{ transform: own }, { transform: "scale(1,1)" }], pace()); }
  const route = !still && how === "travel" && from.mode === "floor" && next.mode === "floor" ? routeFor(from, next) : null;
  const seen = new Set(), ot = S.arrange || S.going ? null : offerTable(), kin = S.arrange || S.going ? null : kinTable(), up = kin && moreTable() ? kin : ot, first = up && !isPhone() ? passedBy() : null, off = ot ? offerSeats(ot) : [], two = lookedAt(), hits = S.hi && !S.show ? new Set(two) : asked() ? new Set([...findGuests(asked()).map((o) => o.p.id), ...(S.hi ? [S.hi] : [])]) : null;
  S.tables.forEach((t) => {
    seen.add(t.id);
    const a = next.at.get(t.id), ak = a.k || 1, as = a.s / ak, sl = t.shape === "round" ? 0 : slant(a.turns), tn = a.turns - sl, ln = sl ? ` rotate(${f2(sl * 90)}deg)` : "", my = S.going ? S.going.moves.filter((m) => m.id === t.id).map((m) => m.seat) : t === ot && S.carry == null ? off : [];
    let g = root.querySelector(`[data-id="${CSS.escape(t.id)}"]`), fresh = !g;
    if (fresh) { g = el("g", "rt"); g.dataset.id = t.id; g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.innerHTML = `<rect class="rt-hit" rx="12"/><g class="rt-ring"><image class="rt-glow" preserveAspectRatio="none"/><g class="rt-face"></g><g class="rt-dots"></g><g class="rt-ties"></g></g><text class="rt-name"></text><text class="rt-cnt"></text><text class="rt-sub"></text><image class="rt-leaf" x="-32" y="${f2(-32 * LEAF[1] / LEAF[0])}" width="64" height="${f2(64 * LEAF[1] / LEAF[0])}"/><rect class="rt-hit rt-word" rx="8"/>`; }
    const [hit, ring, name, cnt, sub, leaf, word] = g.children, [glow, face, dots, ties] = ring.children, wb = a.lab.out && !a.open && a.lab.box;
    for (const [k, v] of Object.entries(wb ? { x: wb[0] - 4, y: (wb[1] + wb[3]) / 2 - Math.max(22, (wb[3] - wb[1]) / 2 + 4), width: wb[2] - wb[0] + 8, height: Math.max(44, wb[3] - wb[1] + 8) } : { width: 0, height: 0 })) word.setAttribute(k, f2(v));
    let spun = false, other = false, quarters = 0, tilt = 0, leaf0 = null; const fk = [t.shape, t.cap, t.sides, tn, ...(t.gap ? [t.gap] : [])].join(); if (g._ln !== ln) { if (g._ln != null && !still && !fresh) other = true; g._ln = ln; } if (face.dataset.k !== fk) {
      const ways = face.dataset.k?.split(","), swung = ways && t.shape === "long" && [t.shape, t.cap, t.sides].join() === ways.slice(0, 3).join() ? ((tn - ways[3] + 6) % 4 - 2) * 90 : 0;
      face.innerHTML = shadeHTML(t, tn) + faceHTML(t, tn); face.dataset.k = fk; quarters = swung / 90;
      if (swung && !still && !fresh) { const z = `scale(${as.toFixed(4)})${ln}`; spun = true; setTimeout(() => { g.classList.remove("spun"); }, 60); const inHand = g.classList.contains("drag"); other = !inHand && aloft !== t.id; tilt = f2((g._spin ? g._spin.tilt * (1 - gone01(g._spin.a)) : 0) - swung); if (other && leaf.classList.contains("on")) leaf0 = new DOMMatrix(getComputedStyle(leaf).transform); /* in the hand it turns at once, before it has gone through the wall */ g._spin = { tilt, a: anim(ring, [{ transform: `rotate(${tilt}deg) ${z}` }, { transform: `rotate(0deg) ${z}` }], inHand ? { duration: MS.far } : pace()) }; if (aloft === t.id) anim(ring, soft((u) => ({ transform: `rotate(${f2(-swung * (1 - u))}deg) ${z}` }), 24, gently), { duration: CARRY, easing: "linear" });
        // the table turns under its words: they stay the right way up, and go to their new places on it
        if (aloft === t.id) for (const e of [name, cnt, leaf]) if (e.style.transform) anim(e, [{ transform: e.style.transform }, {}], { duration: CARRY, easing: "cubic-bezier(0.4, 0, 0.6, 1)" }); } else if (ways && !still && !fresh) other = ways[0] !== t.shape || ways[2] !== String(t.sides ?? "");
    }
    const [hw, hh] = sl ? half(t, tn).map((v) => Math.max(44, 2 * v * as + 10)) : [a.w / ak, a.h / ak]; if (sl) hit.setAttribute("transform", `rotate(${f2(sl * 90)})`); else if (hit.hasAttribute("transform")) hit.removeAttribute("transform");
    const hk = [hw, hh, a.dy / ak, t.shape].join(); if (hit._k !== hk) { hit._k = hk; hit.setAttribute("x", f2(-hw / 2)); hit.setAttribute("y", f2(-hh / 2 + a.dy / ak)); hit.setAttribute("width", f2(hw)); hit.setAttribute("height", f2(hh)); hit.setAttribute("rx", t.shape === "round" ? f2(Math.min(hw, hh) / 2) : 12); }
    lightIn(glow, t, a, next.V); glow.style.opacity = next.V ? f2(glowOf(t) * (next.mode === "grid" ? .5 : 1)) : 0; glow.style.setProperty("--day", next.V ? 1 : 0);
    const ds = f2(a.ds || dotScale(as)), old = [...dots.children], sm = U.dr * as * ds < 6 ? " sm" : ""; dots.style.setProperty("--z", f2(as * (a.ds || dotScale(as)))); /* ds: one that is further off is the same table, smaller, down to its chairs */
    chairs(t, tn).forEach(([x, y], i) => {
      const held = inSet(hold, t.id, i), p = held ? null : P[t.seats[i]];
      const st = held ? [].concat(hold).some((q) => q.soft && q.id === t.id && q.seats.includes(i)) ? "w" : "s" : seatState(t, i, my);
      let d = old[i]; const at = `translate(${f2(x)}px,${f2(y)}px) scale(${ds})`;
      if (!d) { d = el("g"); d.style.transform = at; dots.append(d); } else if (d._at !== at) d.style.transform = at; d._at = at;
      const k = dotKey(st, p); if (d.dataset.k !== k) { d.dataset.k = k; d.innerHTML = dotHTML(st, p); }
      const cl = `dot ${st}${sm}${p && hits?.has(p.id) ? " hit" : ""}${p && (p.id === S.carry || !S.carry && two.includes(p.id)) ? " me" : ""}`; if (d.getAttribute("class") !== cl) d.setAttribute("class", cl);
      if (inSet(pop, t.id, i)) queueMicrotask(() => glowOn(d));
    });
    old.slice(t.cap).forEach((d) => d.remove());
    // how the table looks at this moment, and how it will: what lies between is one run
    const pk = fk + "|" + ds, anew = g._pk !== pk && !(leans && g._pk?.startsWith(fk + "|")) /* shut or open it is the same table: that is one run of its own, see leanTable */, ran = anew && !still && !fresh && !calm && g._fig && [figNow(g), new Set([...ties.children].map((e) => e.dataset.c))]; g._pk = pk;
    const th = threads(t, tn, as, my, (i) => inSet(hold, t.id, i)); if (ties._k !== th) { const was = ties._k != null && !still && !spun && !ran && new Set([...ties.children].map((e) => e.dataset.c)); ties._k = ties.innerHTML = th; if (was) for (const e of ties.children) if (!was.has(e.dataset.c)) drawTie(e, t); } // one that was there as a suggestion only takes the colour of the others
    const fig = figure(t, tn, ds); if (ran) { const A = quarters ? quarterFig(ran[0], quarters) : ran[0]; if (quarters && gone01(g._run?.a) === 1) g._run = null; else g._run = reshape(g, A, fig, ran[1]); } else if (still || calm) { dropRun(g); g._spin?.a?.cancel(); g._spin = null; } g._fig = fig;
    const { txt, more, lh } = a.lab.name, nk = more ? [txt, more, lh].join("|") : txt; if (name._k !== nk) { name._k = nk; if (more) name.innerHTML = `<tspan x="0">${esc(txt)}</tspan><tspan x="0" dy="${lh}">${esc(more)}</tspan>`; else name.textContent = txt; }
    const newCnt = !still && !fresh && !cnt.textContent && !!a.lab.cnt.txt; clearTimeout(cnt.late); const ct = cntOf(t, a); if (cnt.textContent !== ct) { const say = () => { cnt.textContent = ct; }; if (!still && !fresh && !calm && !a.open && cnt.textContent.includes("/") && !a.lab.cnt.txt.includes("/")) cnt.late = setTimeout(say, pace().duration - 40); /* the short one stays until the table is large again */ else say(); } // whoever is still on the way has the chair already
    name.style.fontSize = a.lab.fs + "px"; name.style.letterSpacing = a.lab.ls ? a.lab.ls + "px" : ""; cnt.style.fontSize = a.lab.cs + "px"; const crowd1 = a.lab.sub?.txt || "", subWas = sub.classList.contains("on"); if (crowd1) sub.textContent = crowd1; sub.classList.toggle("on", !!crowd1 && !a.open); if (subWas && !sub.classList.contains("on")) sub.style.transition = drawNames.bloom ? "none" : ""; // at once where a name takes the place
    // one that had stepped back, or was out of sight behind the names of the open table, waits until those have gone in: then it is on clear floor
    const w1 = from.at.get(t.id), faint = !still && !fresh && !calm && !a.open && (w1?.gone || w1?.far) && !a.gone && !a.far ? +getComputedStyle(g).opacity : null; if (faint != null) queueMicrotask(() => anim(g, [{ opacity: faint }, {}], { duration: MS.new, delay: 50 }));
    // on a phone one that makes way for the open table has a name of it over its own words for two frames. So those come up once it is on clear floor
    if (w1 && isPhone() && next.mode === "floor" && S.open && !from.at.get(S.open)?.open && !still && !fresh && !calm && !a.open && !w1.open && Math.hypot(w1.x - a.x, w1.y - a.y) > 12) queueMicrotask(() => { for (const e of [name, cnt]) anim(e, [{ opacity: 0 }, {}], { duration: MS.new, delay: 50 }); });
    if (g._full === false && !free(t) && !still && !back) { lastSoon(t.id); fullSoon(t.id); } g._full = !free(t); const found = hits && t.seats.some((s) => hits.has(s)), can = S.carry && free(t) && !t.seats.includes(S.carry);
    g.setAttribute("class", ["rt", spun ? "spun" : "", g.classList.contains("drag") ? "drag" : "", t === up && !S.carry && !S.look ? "sug" : t === first ? "first" : "", S.sel === t.id && S.arrange ? "sel" : "", a.open ? a.lab.out && a.lab.leaf ? "open bareleaf" : "open" : "", a.under ? "under" : "", a.gone ? "gone" : a.far ? "far" : "", a.lab.out && !a.open ? "low" : "", a.bare ? "bare" : "", S.look === t.id && S.view === "seat" ? "looked" : "", found ? "found" : "", can ? "can" : swapsAt(t) ? "swaps" : "", S.carry && t.seats.includes(S.carry) ? "from" : "", S.renaming && a.open ? "renaming" : "", S.going?.id === t.id ? "leaving" : "", S.going?.moves.some((m) => m.id === t.id) ? "takes" : "", S.view === "seat" && S.queue.length && !S.carry && !fits(t) && t !== kin ? "cant" : ""].filter(Boolean).join(" "));
    g.setAttribute("aria-label", stageLabel(t, up, kin, first)); const opens = S.view === "room" && !S.arrange && !S.carry && !S.going; opens ? g.setAttribute("aria-expanded", S.open === t.id) : g.removeAttribute("aria-expanded");
    const reach = S.view === "room" && S.open && S.open !== t.id && !S.carry ? "-1" : "0"; if (g.getAttribute("tabindex") !== reach) g.setAttribute("tabindex", reach); /* said again to the one that has the keyboard, the browser works out the whole page to answer: a third of the first frame in a big wedding */ // the arrows go from an open table to the next one, and Tab goes on to its first name
    const b = route && !fresh && from.at.get(t.id); if (b && Math.abs(b.x - a.x) > 6 && Math.abs(b.y - a.y) > 6) anim(g, Array.from({ length: 21 }, (_, k) => { const [x, y] = onRoute(route, k / 20, b, a); return { transform: `translate(${f2(x)}px,${f2(y)}px)` }; }), { duration: MS.far, easing: "linear" });
    // a count that was not there comes up in its place, it does not cross its table's name to get there
    if (newCnt) { cnt.style.transition = "none"; faint == null ? comeUp(cnt, 0) : anim(cnt, [{ opacity: 0 }, {}], { duration: MS.new, delay: 100 }); /* in a small window the name is still over its place at 84 ms */ requestAnimationFrame(() => requestAnimationFrame(() => { cnt.style.transition = ""; })); }
    // words that are still on their way from the press before are done with that, or they would lie in the old place until they had got there
    if (!calm && (other || a.open && g._lean && performance.now() - g._lean.t0 < 1500 && was1?.[1]?.g !== g /* that one: leanTable */)) for (const e of [name, cnt, leaf]) for (const x of e.getAnimations()) x.cancel();
    standLeaf(leaf, t, a.lab.leaf, still || fresh || (other && !a.lab.out));
    put(g, a); put(name, a.lab.name); put(cnt, a.lab.cnt); if (a.lab.sub) { const up = !still && !fresh && !subWas; sub.style.transition = up ? "none" : ""; put(sub, a.lab.sub); if (up) anim(sub, [{ opacity: 0 }, {}], { duration: MS.new, delay: from.at.get(t.id)?.open ? pace().duration / 2 : faint != null ? 50 : 0 }); } const sc = /* under a table that closes there are chairs until it is shut */ `scale(${as.toFixed(4)})${ln}`; if (ring.style.transform !== sc) ring.style.transform = sc;
    // turned, or in another shape: on their way its words would lie on its edge and on its chairs, so they are at their new place from the first frame. On a table that turns they are painted on it and come
    // round with it. A leaf whose words go over the head of the table stays with it, and goes along it to its middle
    if (other && !calm) {
      const flat = tilt && !a.lab.name.r, q = a.lab.leaf; for (const e of a.lab.out || !q ? [name, cnt] : [name, cnt, leaf]) { atOnce(e); comeUp(e); if (flat && !a.lab.out) anim(e, [{ transform: `rotate(${tilt}deg) ${e.style.transform}` }, { transform: `rotate(0deg) ${e.style.transform}` }], pace()); }
      if (flat && a.lab.out && q && leaf0) { const rot = ([x, y], d) => { const c = Math.cos(d * Math.PI / 180), n = Math.sin(d * Math.PI / 180); return [x * c - y * n, x * n + y * c]; }, [x0, y0] = rot([leaf0.e, leaf0.f], -tilt), z0 = Math.hypot(leaf0.a, leaf0.b); anim(leaf, soft((u) => { const [x, y] = rot([x0 + (q.x - x0) * u, y0 + (q.y - y0) * u], tilt * (1 - u)); return { transform: `translate(${f2(x)}px,${f2(y)}px) scale(${(z0 + (q.w / 64 - z0) * u).toFixed(4)})` }; }, 16), { ...pace(), easing: "linear" }); }
    }
    // a new table is in its place before anything is drawn, so it can only ever grow where it stands
    if (fresh) { root.append(g); if (!still) comeUp(g, 0), anim(ring, [{ transform: `scale(${(as * .96).toFixed(4)})${ln}` }, { transform: sc }], { duration: MS.new }); }
    if (back && !plain) { const w = from.at.get(t.id); if (fresh || !w) comeUp(g, 0); else if (anew || Math.hypot(w.x - a.x, w.y - a.y) > 1) isBack(g); }
  });
  if (was1 && !still) { const [off1, on1] = was1; if (off1 && T(off1.id)) leanTable(off1.g, T(off1.id), off1, next.at.get(off1.id), false); if (on1) leanTable(on1.g, T(on1.id), on1, next.at.get(on1.id), true); }
  // the keyboard goes through the tables in the order they are listed
  let prev = null; for (const t of S.tables) { const g = root.querySelector(`[data-id="${CSS.escape(t.id)}"]`); if (!dragging && !aloft) { const back = g.previousElementSibling !== prev; if (back) { const f = document.activeElement === g; root.insertBefore(g, prev ? prev.nextSibling : root.firstChild); if (f) g.focus({ preventScroll: true }); } if ((back || g._down) && !still && from.at.has(t.id)) comeDown(g, from.at.get(t.id), next.at.get(t.id), svg.dataset.how === "travel"); g._down = false; } prev = g; }
  for (const g of [...root.children]) if (g.dataset.id && !seen.has(g.dataset.id)) { delete g.dataset.id; g.removeAttribute("tabindex"); g.style.pointerEvents = "none"; const a = anim(g, [{ opacity: 1 }, { opacity: 0 }], { duration: MS.gone, fill: "forwards" }); a ? a.finished.then(() => g.remove(), () => g.remove()) : g.remove(); }
  if (inPlace && S.open !== inPlace.id) inPlace = null; wakeAgain(); lastMode = next.mode; drawTags(still ? null : from); drawNames(hold, still ? 0 : pace().duration, back); BLOOM.follow(); GARLAND.sync();
  // one after the other, as while the sidebar folds: it comes off once they are over. Off and on again in every frame, it would have the whole room take its style twice
  if (still) { void svg.getBoundingClientRect(); clearTimeout(stillTo); stillTo = setTimeout(() => svg.classList.remove("still"), 50); }
};
let dragging = false, aloft = null;
/* how long a table takes to be carried round to the next wall */
let CARRY = 400;

/* a chair's place on the stage */
const chairXY = (t, i) => { const a = pose.at.get(t.id), [x, y, r] = chairs(t, a.turns)[i]; return { x: a.x + x * a.s, y: a.y + y * a.s, a: r, s: a.s }; };

/* the lights go down while the last of them cross, and come up again from the chair they take, until the whole room is lit */
const lightUp = (t, seats, at, was = 1) => {
  if (calm || !pose.V) return; const a = chairXY(t, seats[0]), last = S.tables.find((x) => x !== t && COUPLE.some((id) => x.seats.includes(id))), far = Math.max(1, ...S.tables.filter((x) => x !== last).map((x) => { const p = pose.at.get(x.id); return Math.hypot(p.x - a.x, p.y - a.y); }));
  const up = (e, now, low, on, wait, ms) => { const end = at + wait + ms, k = (m) => Math.min(1, m / end); anim(e, [{ opacity: now }, { opacity: low, offset: k(MS.new) }, { opacity: low, offset: k(at + wait) }, { opacity: on, offset: k(at + wait + ms * .8) }, { opacity: on }], { duration: end, easing: "linear" }); };
  for (const x of S.tables) {
    const g = $(`#tables [data-id="${CSS.escape(x.id)}"]`), p = pose.at.get(x.id); if (!g) continue;
    chairs(x, p.turns).forEach(([cx, cy], k) => { const d = $$(".rt-dots > .dot", g)[k]; if (!d || !x.seats[k] || (x === t && seats.includes(k))) return; const wait = COUPLE.includes(x.seats[k]) ? 260 : x === last ? 220 : Math.min(200, Math.hypot(p.x + cx * p.s - a.x, p.y + cy * p.s - a.y) / far * 200); up(d, was < 1 ? .72 : 1, .6, 1, wait, 160); });
    const on = glowOf(x); up($(".rt-glow", g), on * was, on * was * .6, on, x === last ? 220 : Math.hypot(p.x - a.x, p.y - a.y) / far * 200, 280);
  }
};
/* names of the people being looked for, beside their chairs, and of people about to move, beside the chairs they would go to. More
   than a dozen would be a wall of words. No name is ever on top of another: a phone that has no room for them all shows none, and
   has them in a list instead */
/* the open table with all its names, as a box on the screen */
const namesZone = (t, a) => {
  const [w, h] = half(t, a.turns), z = [a.x - w * a.s - 6, a.y - h * a.s - 48, a.x + w * a.s + 6, a.y + h * a.s + 48], d = U.dr * a.s * dotScale(a.s) + 17;
  chairs(t, a.turns).forEach(([x, , g], i) => { const p = P[t.seats[i]], c = Math.cos(g); if (!p || Math.abs(c) < .26) return; const X = a.x + x * a.s, e = d + Math.max(textW(p.n, 15, 600) + (p.al ? 15 : 0), textW(underName(p), 12)); if (c < 0) z[0] = Math.min(z[0], X - e); else z[2] = Math.max(z[2], X + e); });
  return z;
};
const drawTags = (from) => {
  const box = $("#tags"); if (!box) return; $("#tagsGo")?.remove(); // the names of a table that has gone, see moveOut
  // with a table open the others with the same need keep their names, quieter, away from it: a press on one goes straight there
  const ph = isPhone(), g = S.going && S.view === "room" && !ph, top = S.open && pose.at.get(S.open), l = pose.mode === "none" || S.view === "print" || (S.open && (!S.show || ph || !top)) ? [] : g ? S.going.moves.map((m) => ({ p: P[m.pid], t: T(m.id), i: m.seat })) : asked() ? findGuests(asked()).filter((o) => o.t && (!top || (o.t.id !== S.open && !pose.at.get(o.t.id).under && !pose.at.get(o.t.id).gone))) : [];
  // no tag over the names round the open table, and none under the list of Find: half of one sticking out from there reads as a fault
  if (l.length > (g ? 16 : 12)) l.length = 0; drawTags.at = []; drawTags.has = new Set(); if (!l.length) { box.textContent = ""; return; } /* before anything is measured */
  const fd = $("#found"), vb = !fd.hidden && $(".views").getBoundingClientRect(), fb = vb && fd.getBoundingClientRect(), under = vb && [fb.left - vb.left - 6, fb.top - vb.top - 6, fb.right - vb.left + 6, fb.bottom - vb.top + 6];
  const zones = [top && namesZone(T(S.open), top), under].filter(Boolean);
  const same = l.length > 1 && l.every((o) => o.why === l[0].why), put = [], W = $(".views").clientWidth, H = $(".views").clientHeight, R = !ph && (leaning() ? pose.B0 : pose.B), X0 = R ? Math.max(4, R.x + 5) : 4, X1 = R ? Math.min(W - 4, R.x + R.w - 5) : W - 4, Y0 = R ? Math.max(0, R.y + 3) : 0, Y1 = R ? Math.min(H, R.y + R.h - 3) : H, far = (q, X, Y) => Math.hypot(Math.max(q.x - X, 0, X - q.x - q.w), Math.max(q.y - Y, 0, Y - q.y - 26));
  const lean = (o) => Math.abs(Math.cos(chairXY(o.t, o.i).a)), box4 = S.tables.map((t) => { const a = pose.at.get(t.id), [x, y] = half(t, a.turns); return { t, x: a.x, y: a.y, w: x * a.s, h: y * a.s }; });
  /* where the name and the count of a table stand, and what it costs to lie on them: on another table's most of all */
  const labAt = (m, [a, b]) => [[m.lab.name, m.lab.fs, 600, a], [m.lab.cnt, m.lab.cs, 400, b]].filter(([q]) => q.txt).map(([q, px, f, bad]) => { const e = textW(q.txt, px, f) / 2, X = m.x + q.x, Y = m.y + q.y; return q.r ? [X - px, Y - e, X + 3, Y + e, bad] : [X - e, Y - px, X + e, Y + 3, bad]; }), theirs = S.tables.flatMap((t) => { const m = pose.at.get(t.id); return m.lab ? labAt(m, [120, 60]).map((q) => [t, q]) : []; });
  for (const o of [...l].sort((a, b) => lean(a) - lean(b))) {
    const c = chairXY(o.t, o.i); if (under && hits4([c.x, c.y, c.x, c.y], under)) continue;
    const d = U.dr * c.s * dotScale(c.s) + 8, why = same || ph ? "" : o.why || "", w = textW(o.p.n, 13, 600) + (why ? textW(why, 13) + 8 : 0) + 18, m = pose.at.get(o.t.id), cos = Math.cos(c.a), sin = Math.sin(c.a), r = U.dr * c.s * dotScale(c.s), own = labAt(m, [90, 40]), seats = chairs(o.t, m.turns).map(([x, y]) => [m.x + x * m.s, m.y + y * m.s]);
    chairs(o.t, m.turns).forEach(([x, y], i) => { const X = m.x + x * m.s, Y = m.y + y * m.s; own.push([X - r, Y - r, X + r, Y + r, i === o.i ? 60 : l.some((q) => q.t === o.t && q.i === i) ? 40 : 12]); });
    const disc = o.t.shape === "round" ? (x, y) => Math.hypot(clamp(m.x, x, x + w) - m.x, clamp(m.y, y, y + 26) - m.y) < U.R * m.s : () => false;
    const spots = [[c.x + d, c.y - 13, cos < -.05], [c.x - d - w, c.y - 13, cos >= -.05], [c.x - w / 2, c.y + d - 2, sin < .5], [c.x - w / 2, c.y - d - 24, sin > -.5]];
    let best = null; for (const [x1, y0, odd] of spots) for (const dy of [0, -7, 7, -14, 14, -21, 21, -28, 28, -44, 44]) { const x = clamp(x1, X0, X1 - w), y = y0 + dy, me = far({ x, y, w }, c.x, c.y) + 1, cost = seats.reduce((n, [X, Y], i) => n + (i !== o.i && far({ x, y, w }, X, Y) < me ? l.some((q) => q.t === o.t && q.i === i) ? 60 : 24 : 0), 0) + Math.abs(dy) + Math.abs(x - x1) + (odd ? 24 : 0) + (disc(x, y) ? 20 : 0) + own.reduce((n, q) => n + (hits4([x, y, x + w, y + 26], q) ? q[4] : 0), 0) + theirs.reduce((n, [t, q]) => n + (t !== o.t && hits4([x, y, x + w, y + 26], q) ? q[4] : 0), 0) + (box4.some((q) => q.t !== o.t && (q.t.shape === "round" ? Math.hypot(clamp(q.x, x, x + w) - q.x, clamp(q.y, y, y + 26) - q.y) < q.w : x < q.x + q.w && x + w > q.x - q.w && y < q.y + q.h && y + 26 > q.y - q.h)) ? 60 : 0); if (y < Y0 || y + 26 > Y1 || best?.cost <= cost || zones.some((z) => hits4([x, y, x + w, y + 26], z)) || put.some((q) => Math.abs(q.y - y) < 28 && x < q.x + q.w + 2 && q.x < x + w + 2)) continue; best = { x, y, w, o, why, cost, c, r, seats }; }
    if (best) put.push(best); else if (ph) { put.length = 0; break; }
  }
  drawTags.at = put.map((q) => [q.x - 2, q.y, q.x + q.w + 2, q.y + 26]); drawTags.has = new Set(put.map((q) => q.o.p.id));
  const two = lookedAt(), dim = (q) => !g && (S.open || S.hi) && !two.includes(q.o.p.id) ? " dim" : "", had = new Set($$(".tag", box).map((e) => e.dataset.pid));
  const stem = (q) => { const { c, r } = q, me = far(q, c.x, c.y), X = clamp(c.x, q.x + 5, q.x + q.w - 5), Y = clamp(c.y, q.y + 5, q.y + 21), a = Math.atan2(Y - c.y, X - c.x), len = me - r + 1; return len < 4 || (me < r + 10 && !q.seats.some(([x, y], i) => i !== q.o.i && far(q, x, y) < me + 1)) ? "" : `<i class="stem${g ? " to" : ""}${dim(q)}" data-pid="${q.o.p.id}" style="width:${f2(len)}px;transform:translate(${f2(c.x + Math.cos(a) * r)}px,${f2(c.y + Math.sin(a) * r)}px) rotate(${a.toFixed(3)}rad)"></i>`; };
  box.innerHTML = put.map(stem).join("") + put.map((q) => { const at = `style="transform:translate(${f2(q.x)}px,${f2(q.y)}px)"`, tx = `<b>${esc(q.o.p.n)}</b>${q.why ? ` ${esc(q.why)}` : ""}`; return g ? `<span class="tag to" data-pid="${q.o.p.id}" ${at}>${tx}</span>` : `<button class="tag${dim(q)}" tabindex="-1" data-act="found" data-pid="${q.o.p.id}" ${at}>${tx}</button>`; }).join("");
  const at = new Map(put.map((q) => [q.o.p.id, q])); for (const e of box.children) {
    if (!had.has(e.dataset.pid)) comeUp(e, 0); // one that was there already only goes to its new place
    const q = at.get(e.dataset.pid), w = q && from?.at.get(q.o.t.id); if (!w || calm) continue; const [x, y] = chairs(q.o.t, w.turns)[q.o.i], dx = w.x + x * w.s - q.c.x, dy = w.y + y * w.s - q.c.y; if (Math.hypot(dx, dy) > 1) anim(e, [{ translate: `${f2(dx)}px ${f2(dy)}px` }, { translate: "0px 0px" }], pace()); // and it rides with its chair
  }
  if (g) for (const t of S.tables) { const a = pose.at.get(t.id), sb = a.lab.sub, w = sb && textW(sb.txt, subSize()) / 2 + 3; $(`#tables [data-id="${CSS.escape(t.id)}"]`)?.classList.toggle("hid", !!sb && put.some((q) => hits4([q.x, q.y, q.x + q.w, q.y + 26], [a.x - w, a.y + sb.y - 11, a.x + w, a.y + sb.y + 4]))); } // the words under a table give way to a name only where one lies over them
};

/* ----- everybody's name -----
   Not every name at once: a room full of names is hard to read. The table under the pointer shows its own, and whatever they would
   lie across steps back. An open table shows everybody at it. All names, in the key, brings out the whole room, where the floor has
   a place for them. No name is ever cut, or on top of anything */
let nameAt = null, nameTo = null, nameT = 0;
const nameOver = (id) => { if (id === nameTo) return; nameTo = id; clearTimeout(nameT); nameT = setTimeout(() => { nameAt = id; drawNames(); const m = mouseAt; if (id && m && $("#who")?.classList.contains("on")) showWho({ pointerType: "mouse", clientX: m.clientX, clientY: m.clientY, target: document.elementFromPoint(m.clientX, m.clientY) || document.body }); /* the tag was there before the names: it goes onto its own, see underTag */ }, id ? 120 : 60); };
/* the guest whose name, or whose chair, is under the pointer. sug: one of the household that is waiting, on the chair they would have */
const nameUnder = (e) => { const box = $("#names"); if (!box?.classList.contains("on")) return null; const b = box.getBoundingClientRect(), X = e.clientX - b.x, Y = e.clientY - b.y; return box._l.find((q) => X > q.x - 5 && X < q.x + q.w + 5 && Y > q.y - 1 && Y < q.y + q.h + 1)?.o || null; };
const guestAt = (e) => {
  if (S.arrange || S.going || S.open || pose.mode === "none" || pose.mode === "mini") return null; const nm = nameUnder(e); if (nm) return nm;
  const g = e.target.closest?.("#tables .rt[data-id]"), t = g && T(g.dataset.id); if (!t) return null;
  const b = $(".views").getBoundingClientRect(), X = e.clientX - b.x, Y = e.clientY - b.y, off = offerTable() === t && !S.carry && !S.look ? offerSeats(t) : []; let near = null, far = 1e9;
  t.seats.forEach((s, i) => { const id = s || (off.includes(i) ? nowHH().people[off.indexOf(i)] : null); if (!id) return; const c = chairXY(t, i), d = Math.hypot(c.x - X, c.y - Y); if (d < Math.max(12, 1.7 * U.dr * c.s * dotScale(c.s)) && d < far) { far = d; near = { t, i, id, sug: !s }; } });
  return near;
};
/* the chair under the pointer, taken or not: a ring is a small thing to hit */
const chairAt = (e, t) => { const b = $(".views").getBoundingClientRect(); let near, far = 1e9; t.seats.forEach((_, i) => { const c = chairXY(t, i), d = Math.hypot(c.x - e.clientX + b.x, c.y - e.clientY + b.y); if (d < Math.max(12, 1.7 * U.dr * c.s * dotScale(c.s)) && d < far) { far = d; near = i; } }); return near; };
/* what can be done here, said once: with every name in the room, it is the names that move */
const restHint = (sure) => S.arrange === "held" ? "Let go to put it down" : $("#names")?._all || !sure && S.every && S.view === "room" && !isPhone() && pose.mode === "floor" && pose.s * U.R >= 30 ? "Drag a guest or a table. Click a table to open it" : `${press1()} a table to see who is there`;
const hits4 = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/* names standing in a row, each as near the middle of its own chair as the ones beside it allow. How far each has to move */
const inRow = (l, gap = 7) => {
  const out = []; let sum = 0; l.forEach((q, i) => { if (i) sum += (l[i - 1].w + q.w) / 2 + gap; let b = { at: q.x - sum, n: 1, k: [[q, sum]] }; while (out.length && out.at(-1).at > b.at) { const a = out.pop(); b = { at: (a.at * a.n + b.at * b.n) / (a.n + b.n), n: a.n + b.n, k: [...a.k, ...b.k] }; } out.push(b); });
  return new Map(out.flatMap((b) => b.k.map(([q, d]) => [q.i, b.at + d - q.x])));
};
const placeNames = (list, fs, alone, last = alone && fs < 13, words = !alone, busy = null) => {
  const B = pose.B, V = pose.V, lh = fs + 3, solid = [], ot = S.carry || S.going ? null : offerTable(), off = ot ? offerSeats(ot) : [], come = new Map((S.going?.moves || []).filter((m) => !drawTags.has?.has(m.pid)).map((m) => [m.id + " " + m.seat, m.pid]));
  // who has that chair, or would have it
  const who = (t, i) => t.seats[i] || (t === ot && off.includes(i) ? nowHH().people[off.indexOf(i)] : come.get(t.id + " " + i) || null);
  for (const t of S.tables) {
    if (alone && t !== list[0]) continue; const a = pose.at.get(t.id), [hx, hy] = t.shape === "round" ? [U.R, U.R] : a.turns % 2 ? [U.D / 2, longLen(t) / 2] : [longLen(t) / 2, U.D / 2], r = U.dr * a.s * dotScale(a.s) + 2, sl = t.shape === "long" && slant(a.turns);
    if (t.shape === "round") for (let k = -2; k < 3; k++) { const y = k * .4 * U.R * a.s, w = Math.sqrt(Math.max(0, (U.R * a.s) ** 2 - y * y)); solid.push([a.x - w, a.y + y - .2 * U.R * a.s, a.x + w, a.y + y + .2 * U.R * a.s]); } else if (sl) { const e = U.D / 2 * a.s, L = longLen(t) / 2 * a.s - e, n = Math.max(1, Math.ceil(2 * L / e)); for (let k = 0; k <= n; k++) { const [x, y] = quarter([-L + 2 * L * k / n, 0, 0], a.turns); solid.push([a.x + x - e, a.y + y - e, a.x + x + e, a.y + y + e]); } } else solid.push([a.x - hx * a.s, a.y - hy * a.s, a.x + hx * a.s, a.y + hy * a.s]);
    chairs(t, a.turns).forEach(([x, y]) => { const X = a.x + x * a.s, Y = a.y + y * a.s; solid.push([X - r, Y - r, X + r, Y + r]); });
    if (a.lab.low || a.lab.out) { const l = a.lab, w = textW(l.name.txt, l.fs, 600) / 2; if (l.out) solid.push([a.x + l.name.x - w, a.y + l.name.y - l.fs, a.x + l.name.x + w, a.y + l.name.y + 3]); if (l.cnt.txt) { const c = textW(l.cnt.txt, l.cs) / 2; solid.push([a.x + l.cnt.x - c, a.y + l.cnt.y - l.cs, a.x + l.cnt.x + c, a.y + l.cnt.y + 3]); } }
  }
  let boards = null; if (!alone && S.dance.on && S.dance.w) { const [x, y] = pt(S.dance.x, S.dance.y), w = (V.up ? S.dance.h : S.dance.w) * V.kx / 2, h = (V.up ? S.dance.w : S.dance.h) * V.ky / 2; (list.length === S.tables.length ? boards = [x - w, y - h, x + w, y + h] : solid.push([x - w, y - h, x + w, y + h])); }
  if (!alone) for (const q of firmAt(V, (o) => o.k !== "door")) solid.push([q.x - q.hw, q.y - q.hh, q.x + q.hw, q.y + q.hh]);
  if (words) for (const c of $$("#ground .fl-cap:not(.off)")) { const [x, y, q] = c.dataset.at.split(" ").map(Number), w = textW(c.textContent, 13) / 2 + 3; solid.push(q ? [x - 14, y - w, x + 14, y + w] : [x - w, y - 13, x + w, y + 4]); }
  if (busy) solid.push(...busy);
  // the hardest to place goes first, and each takes the nearest spot that is still clear
  // somebody left without a spot goes to the front, and it is tried again
  const fit = (l, some, wide = 13) => {
    if (wide === 13 && !alone) { const r = fit(l, some, 14); if (r) return r; wide = 4; }
    const none = !some && l.find((o) => !o.ok.length); placeNames.lost = none ? none.t.id : ""; if (none) return null; const line = [...l].sort((a, b) => a.ok.length - b.ok.length);
    for (let n = alone ? 14 : 6; ; n--) {
      const put = []; let lost = null; for (const o of line) { const best = o.ok.filter((q) => !put.some((z) => { const g = z.o.t === o.t ? 4 : wide; return hits4([q.x - g, q.y, q.x + q.w + g, q.y + q.h], [z.x, z.y, z.x + z.w, z.y + z.h]); })).sort((a, b) => a.cost - b.cost)[0]; if (best) put.push({ ...best, o }); else if (n) { lost = o; break; } else if (!some) { placeNames.lost = o.t.id; return null; } }
      if (!lost) return put; line.splice(line.indexOf(lost), 1); line.unshift(lost);
    }
  };
  // one table on its own may put a name past the wall, where there is nothing else
  const past = busy || !alone && !words ? [-3, -3] : alone ? [46, 12] : [-6, -4], wall = (q) => q.x < B.x + 2 || q.x + q.w > B.x + B.w - 2 || q.y < B.y + 2 || q.y + q.h > B.y + B.h - 2;
  const want = list.flatMap((t) => { const a = pose.at.get(t.id), r = U.dr * a.s * dotScale(a.s) + 5, flat = t.shape === "long" && a.turns % 2 === 0, rows = flat ? [1, -1].map((k) => inRow(chairs(t, a.turns).map(([x, , g], i) => ({ i, x: a.x + x * a.s, w: who(t, i) ? Math.ceil(textW(P[who(t, i)].n, fs)) + 1 : 0, up: Math.sin(g) * k > 0 })).filter((q) => q.up && q.w).sort((p, q) => p.x - q.x))) : [], make = (far) => chairs(t, a.turns).map(([x, y, g], i) => {
    const id = who(t, i); if (!id) return null;
    const X = a.x + x * a.s, Y = a.y + y * a.s, c = Math.cos(g), s = Math.sin(g), side = Math.abs(c) > .26, n = P[id].n, spots = [];
    const lines = [[n]]; if (/[ -]/.test(n)) lines.push(halves(n, fs).filter(Boolean)); const wide = Math.max(...lines.at(-1).map((q) => textW(q, fs))); for (const m of [72, 54]) if (wide > m + 2) lines.push([cut(n, fs, 400, m)]);
    for (const l of lines) { const w = Math.ceil(Math.max(...l.map((q) => textW(q, fs)))) + 1, h = lh * l.length, short = l.length < 2 && l[0] !== n, more = (boards ? 60 : 7) * (l.length - 1) + (short ? 100 - w / 2 : 0), add = (q) => spots.push({ l, w, h, short, ...q });
      // everybody on one side, with no floor behind them: their names are across the table from them
      if (far) { const q = U.D / 2 * a.s + 6; if (side) for (const dy of [0, -4, 4, -8, 8]) add({ x: c > 0 ? a.x - q - w : a.x + q, y: Y + dy - h / 2, side: c > 0 ? "l" : "r", cost: Math.abs(dy) + more }); else for (const k of [0, 1]) for (const dx of [0, -8, 8, -16, 16]) add({ x: X - w / 2 + dx, y: s < 0 ? a.y + q - 3 + k * lh : a.y - q + 3 - h - k * lh, side: "m", cost: Math.abs(dx) + more + 13 * k }); continue; }
      // a small table named on its own fans its names out further, and to either side of the chairs at its ends
      for (const d of side ? [Math.sign(c)] : alone ? [1, -1] : []) for (const dy of alone ? [0, -4, 4, -8, 8, -12, 12, -16, 16, -20, 20, -26, 26, -32, 32] : [0, -4, 4, -8, 8, -12, 12, -16, 16]) add({ x: d > 0 ? X + r : X - r - w, y: Y + dy - h / 2, side: d > 0 ? "r" : "l", cost: Math.abs(dy) + more + (Math.sign(dy) === -Math.sign(s) ? 3 : 0) + (side ? 0 : 12) });
      const row = l.length < 2 && rows.map((q) => q.get(i)).find((q) => q != null), line = row != null && row !== false && Math.abs(row) <= 22; if (line) add({ x: X - w / 2 + row, y: s < 0 ? Y - r - h + 1 : Y + r - 1, side: "m", cost: more });
      for (const k of side ? [0] : [0, 1]) for (const dx of [0, -8, 8, -16, 16]) add({ x: X - w / 2 + dx, y: s < 0 ? Y - r - h + 1 - k * lh : Y + r - 1 + k * lh, side: "m", cost: Math.abs(dx) + more + 13 * k + (side ? 22 : 0) }); }
    const ok = spots.filter((q) => q.x > B.x - past[0] && q.x + q.w < B.x + B.w + past[0] && q.y > B.y - past[1] && q.y + q.h < B.y + B.h + past[1] && !solid.some((z) => hits4([q.x, q.y, q.x + q.w, q.y + q.h], z)) && !(boards && (q.l !== lines[0] || !/[ -]/.test(n)) && hits4([q.x, q.y, q.x + q.w, q.y + q.h], boards))); /* only a name that would break goes over the edge of the dance floor */
    if (boards) for (const q of ok) if (hits4([q.x, q.y, q.x + q.w, q.y + q.h], boards)) q.cost += 24;
    for (const q of ok) if (wall(q)) { q.wall = true; q.cost += 30; }
    return { t, i, id, ok, sug: !t.seats[i] }; }).filter(Boolean), near = make(false); return t.shape === "long" && t.sides === 1 && !fit(near) ? make(true) : near; });
  // every name whole; or, where that can't be, the longest one shortened. Pointing at it says all of it
  const whole = want.map((o) => ({ ...o, ok: o.ok.filter((q) => !q.short) })), put = fit(whole) || (want.some((o) => o.ok.some((q) => q.short)) && fit(want)) || (last ? fit(want, true) : null); return put && Object.assign(put, { fs });
};
/* a table left without takes whatever floor is still clear, the edge of the dance floor too, as long as every name is beside its own chair */
const fillIn = (r, lack) => {
  for (const id of [...lack]) {
    const t = T(id), busy = r.map((q) => [q.x - 4, q.y, q.x + q.w + 4, q.y + q.h]), q = placeNames([t], r.fs, true, false, false, busy);
    if (q && !q.some((z) => z.wall || z.cost > 34)) { r.push(...q); lack.delete(id); }
  }
  return Object.assign(r, { lack });
};
/* two tables standing close leave no room for each other's names: then one of them goes without, and nobody else. When it would be more
   than every third table, none have them */
const placeMost = () => {
  const lack = new Set(); let some = null;
  // as big as they can be with every one of them whole
  for (const fs of pose.s > .8 ? [15, 13, 12] : [13, 12]) { const r = placeNames(S.tables, fs, false); if (r && !r.some((q) => q.short)) return Object.assign(r, { lack }); if (fs < 15) some ||= r; }
  // before a name is shortened the words on the walls give way, and names may stand closer to the wall
  for (const fs of [13, 12]) { const r = placeNames(S.tables, fs, false, false, false); if (r && !r.some((q) => q.short)) return Object.assign(r, { lack }); }
  if (some) return Object.assign(some, { lack });
  for (;;) { const r = placeNames(S.tables.filter((t) => !lack.has(t.id)), 13, false); if (r) return fillIn(r, lack); if (!placeNames.lost || 3 * (lack.size + 1) > S.tables.length) return null; lack.add(placeNames.lost); }
};
const nameTag = (pid) => $(`#names.on .nm[data-p="${CSS.escape(pid || "-")}"]`);
/* wait: its person is still on the way. s: they are crossing, and it goes with them */
const nameSay = (e, st) => { if (!e) return; e._st = st; e.classList.toggle("wait", st === "wait"); e.classList.toggle("s", st === "s"); };
/* hold: the chairs somebody is still on their way to. Their names wait for them */
const drawNames = (hold = drawNames.hold, wait = 0, back = false) => {
  const box = $("#names"); if (!box) return; clearTimeout(drawNames.t); drawNames.hold = hold;
  // the table that was open is closing: whoever has a name round it is brought here from there, see drawLens
  const big = S.open || !$("#lens").dataset.id ? null : new Set($$("#lens .det-lab[data-pid]").map((e) => e.dataset.pid));
  const quiet = S.view !== "room" || pose.mode !== "floor" || isPhone() || S.open || (S.going ? !nameAt : S.arrange) || asked(), clear = () => $$(".rt:is(.over, .told)").forEach((e) => e.classList.remove("over", "told")), tip = (sure) => { const h = $("#aside .hint.first"); if (h && h.textContent !== restHint(sure)) h.textContent = restHint(sure); }, under = (l) => { for (const c of $$("#ground .fl-cap")) { const [x, y, q] = c.dataset.at.split(" ").map(Number), w = textW(c.textContent, 13) / 2 + 4, r = q ? [x - 14, y - w, x + 6, y + w] : [x - w, y - 14, x + w, y + 5]; c.classList.toggle("hid", l.some((n) => hits4([n.x, n.y, n.x + n.w, n.y + n.h], r))); } }, off = (soon) => { if (!S.open && !big && performance.now() - nameDown.t < LEAN.home) box.style.transition = "opacity 140ms linear"; /* they are on their way home from an open table, see nameDown */ under([]); if (S.view === "room") for (const e of $$(".nm", box)) if (e._q && S.tables.some((x) => { const a = pose.at.get(x.id), sb = a?.lab.sub, w = sb && textW(sb.txt, subSize()) / 2 + 3, q = e._q; return sb && hits4([q.x, q.y, q.x + q.w, q.y + q.h], [a.x - w, a.y + sb.y - 11, a.x + w, a.y + sb.y + 4]); })) e.classList.add("wait"); /* where the words under a table come back the name is gone at once, the others fade */ box.classList.remove("on"); box._all = false; tip(!soon); box._k = ""; box._l = []; $("#stage").classList.remove("named"); clear(); };
  const sw = $("#roomFoot .every"), bare = pose.s * U.R < 30; if (sw && pose.mode === "floor") { if (bare !== !!leadFits.bare) { leadFits.bare = bare; drawRoomChrome(); } $("#roomFoot .every").hidden = bare; } // the bar has its room for others where it isn't there
  box.style.transition = S.open || big || S.view !== "room" ? "none" : ""; if (quiet) return off();
  // while tables are on their way nobody's name is anywhere. They come up when everything has arrived
  const at = JSON.stringify([pose.B, S.tables.map((t) => { const a = pose.at.get(t.id); return [t.id, a.x, a.y, a.s, a.turns, t.shape, t.cap]; })]), moved = box._at !== at; box._at = at;
  if (moved && wait) { off(true); drawNames.t = setTimeout(() => drawNames(), wait); return; }
  const key = JSON.stringify([at, textW("Aoibheann", 13), S.carry, S.queue[0], S.offer, S.pick, S.names, S.every, S.dance, S.going?.id, S.tables.map((t) => [t.name, t.seats])]);
  if (box._k !== key + (box._lack?.has(nameAt) ? nameAt : "") || !box._all) {
    if (drawNames.for !== key) { drawNames.for = key; drawNames.all = S.every && !S.going && pose.s * U.R >= 30 ? placeMost() : null; }
    const all = drawNames.all, t = nameAt && (!all || all.lack.has(nameAt)) && T(nameAt), sizes = all ? [all.fs] : pose.s * U.R >= 42 ? [15, 13, 12] : [13, 12], busy = S.going ? drawTags.at || [] : null, one = (l) => t && l.reduce((r, fs) => r || placeNames([t], fs, true, false, true, busy) || placeNames([t], fs, true, !!all || fs < 13, false, busy), null);
    // somebody is in the hand: the people they were sitting with keep their names, where those lie across nothing else
    const from = !all && S.carry && tableOf(S.carry), rest = from && from !== t && S.tables.filter((x) => x !== from).map((x) => { const a = pose.at.get(x.id), [w, h] = half(x, a.turns); return [a.x - w * a.s, a.y - h * a.s, a.x + w * a.s, a.y + h * a.s + (a.lab.out ? a.lab.low : 0)]; }); let base = all, own = null;
    if (rest) for (const fs of sizes) { const b = placeNames([from], fs, true, false, false, rest), o = b && one([fs]); if (b && (o || !t)) { base = b; own = o; break; } }
    own ||= one(sizes); const l = !base ? own : !own ? base : Object.assign([...own, ...base.filter((q) => q.o.t !== t && !own.some((z) => hits4([q.x - 4, q.y, q.x + q.w + 4, q.y + q.h], [z.x, z.y, z.x + z.w, z.y + z.h])))], { fs: base.fs }); clear();
    if (!l) return off(); const same = !!(all && box._all && !moved && box.classList.contains("on")); box._k = key + (all && t ? t.id : ""); box._all = !!all; box._lack = all?.lack; box._l = l; under(l);
    // the words under a table give way to its names, and to a neighbour's
    if (own) for (const x of S.tables) { const a = pose.at.get(x.id), sb = a.lab.sub, w = sb && textW(sb.txt, subSize()) / 2 + 3; if (sb && (x === t || own.some((q) => hits4([q.x, q.y, q.x + q.w, q.y + q.h], [a.x - w, a.y + sb.y - 11, a.x + w, a.y + sb.y + 4])))) $(`#tables [data-id="${CSS.escape(x.id)}"]`)?.classList.add("told"); }
    if (own) for (const x of S.tables) if (x !== t) { const a = pose.at.get(x.id), [w, h] = half(x, a.turns), r = [a.x - w * a.s, a.y - h * a.s, a.x + w * a.s, a.y + h * a.s + (a.lab.out ? a.lab.low : 0)]; if (own.some((q) => hits4([q.x - 4, q.y - 2, q.x + q.w + 4, q.y + q.h + 2], r))) $(`#tables [data-id="${CSS.escape(x.id)}"]`)?.classList.add("over"); }
    box.style.fontSize = l.fs + "px"; box.style.lineHeight = l.fs + 3 + "px";
    // asked for all at once, they all come at once. From one table to the next they come up as the others go
    const was = new Map($$(".nm", box).map((e) => [e.dataset.p, e])), out0 = box.classList.contains("on"), bloom = drawNames.bloom && all; drawNames.bloom = false;
    for (const q of l) {
      let e = was.get(q.o.id); const neu = !e, q0 = e?._q, b = same && q0, tx = q.l.map(esc).join("<br>"), held = !calm && inSet(hold, q.o.t.id, q.o.i); was.delete(q.o.id);
      if (!e) { e = document.createElement("span"); e.className = "nm"; e.dataset.p = q.o.id; box.append(e); } if (e._h !== tx) e.innerHTML = e._h = tx;
      e._q = q; e._from = null; e.dataset.of = q.o.t.id; e.style.transform = `translate(${f2(q.x)}px,${f2(q.y)}px)`; e.style.width = f2(q.w) + "px";
      const near = b && b.o.t.id === q.o.t.id, put = near && b.o.i === q.o.i; e._st = !held ? "" : put ? "s" : "wait";
      if (!same) { if (big ? !big.has(q.o.id) : neu && (bloom || (!all && out0))) comeUp(e, 0); else if (back && !big && (neu || Math.hypot(q0.x - q.x, q0.y - q.y) > 1)) comeUp(e); continue; }
      if (!b) { if (!held) comeUp(e, 0); continue; }
      const dx = b.x + b.w / 2 - q.x - q.w / 2, dy = b.y + b.h / 2 - q.y - q.h / 2; if (Math.abs(dx) + Math.abs(dy) < .5) continue;
      if (held && !put) { e._from = [dx, dy]; continue; } // it goes with its dot, see fly
      if (put) { if (back) comeUp(e); else anim(e, [{ translate: `${f2(dx)}px ${f2(dy)}px` }, { translate: "0px 0px" }], { duration: MS.way, easing: TRAVEL }); continue; }
      if (q.o.sug && !near) { comeUp(e, 0); continue; }
      comeUp(e, 0);
    }
    for (const e of was.values()) e.remove();
  }
  for (const e of $$(".nm", box)) { const q = e._q, st = !calm && inSet(hold, q.o.t.id, q.o.i) ? e._st : ""; e.className = ["nm", q.side, q.wall ? "w" : "", q.o.sug || st === "s" ? "s" : "", P[q.o.id].nr ? "n" : "", st === "wait" ? "wait" : q.o.id === S.carry ? "up" : S.carry && e.dataset.of !== nameAt && !free(q.o.t) && !q.o.t.seats.includes(S.carry) ? "ft" : "", e.dataset.of === nameAt ? "hot" : ""].filter(Boolean).join(" "); }
  box.classList.add("on"); $("#stage").classList.toggle("named", box._all); tip();
};

/* with a household waiting, the table under the pointer shows the chairs they would have */
const peek = (t, i = null) => {
  const id = t ? t.id + "|" + i : null; if (peek.id === id) return; peek.id = id; $$(".dot.peek").forEach((d) => d.classList.remove("peek")); if (!t) return;
  const g = $(`#tables [data-id="${CSS.escape(t.id)}"]`), dots = g ? $$(".rt-dots > .dot", g) : [], n = nowHH()?.people.length, l = i == null ? offerSeats(t) : runWith(t, n, i) || [i, ...nearest(t, i)].slice(0, n);
  for (const k of l) for (const d of [dots[k], hero?.t === t && $(`#hero .tsvg .dot[data-i="${k}"]`)]) d?.classList?.add("peek");
};
/* the name of whoever is under the pointer: run it round a table and everybody says who they are. While somebody is being
   moved it says what a press would do instead */
let overSay = "";
const unmark = (h) => { const e = document.createElement("i"); e.innerHTML = h; return e.textContent; };
/* what letting go of somebody on this chair would do, in a few words */
const sayIn = (t, i, who) => { const x = t.seats[i], by = x ? "" : besideText({ ...t, seats: t.seats.map((s) => s === who ? null : s) } /* nobody sits beside the chair they are leaving */, [i], [who]); return x ? x === who ? "" : `swaps with ${P[x].m}` : by.startsWith("Beside") ? unmark(by).replace("Beside", "beside") : t.seats.includes(who) ? "to this chair" : ""; };
/* where a name is there already, the tag opens on top of it: the same name in the same place, saying a little more */
const underTag = (id, t) => { const box = $("#names"), q = id && S.view === "room" && box?.classList.contains("on") ? (box._l || []).find((z) => z.o.id === id && z.o.t === t) : null; if (box) for (const e of $$(".nm", box)) e.classList.toggle("tagged", !!q && e.dataset.p === id); return q; };
const showWho = (e) => {
  if (e?.pointerType === "mouse" && e.buttons & 1 && !S.carry && !held) return; /* pressed, and not lifted yet: everything stays as it was when they were pointed at */
  const w = $("#who"), mouse = e?.pointerType === "mouse" && !dragging && !S.arrange && pose.mode !== "none", nm = mouse && S.view === "room" ? nameUnder(e) : null, g = mouse && !nm ? e.target.closest?.(".rt[data-id]:not(.open)") : null, t = nm ? nm.t : g && T(g.dataset.id); let at = null, txt = "", why = "";
  if (t && pose.at.has(t.id)) {
    const b = $(".views").getBoundingClientRect(), X = e.clientX - b.x, Y = e.clientY - b.y, off = offerTable() === t && !S.carry ? offerSeats(t) : []; let near = 1e9;
    const pick = S.view === "seat" && !S.carry && S.queue.length && fits(t);
    if (nm) { const c = chairXY(t, nm.i); at = { i: nm.i, id: nm.id, c, r: U.dr * c.s * dotScale(c.s) }; } else t.seats.forEach((s, i) => { const id = s || (off.includes(i) ? nowHH().people[off.indexOf(i)] : null); if (!id && !S.carry && !pick) return; const c = chairXY(t, i), r = U.dr * c.s * dotScale(c.s), d = Math.hypot(c.x - X, c.y - Y); if (d < Math.max(15, 2.4 * r) && d < near) { near = d; at = { i, id, c, r }; } });
  }
  $("#stage").classList.toggle("hand", S.view === "room" && !S.open && !S.carry && !!at?.id);
  const chair = at && !at.id && !S.carry ? at.i : null; overSay = ""; if (chair != null) at = null;
  if (at) { const p = P[at.id]; if (!S.carry) { const g = (groupOf(at.id) || []).filter((x) => x !== at.id); txt = p.n; why = p.needs ? allOf(p) : p.al ? ALLERGY[p.al] : p.nr ? unanswered(p) : p.veg ? "Vegetarian" : !t.seats[at.i] ? "Suggested" : p.of ? cap1(p.of) : g.length && (Couple.apart(DAY1) || !COUPLE.includes(at.id)) ? `with ${g.length > 2 ? `${P[g[0]].n} and ${g.length - 1} more` : andList(names(g))}` : ""; } else if (at.id === S.carry) at = null; else { overSay = sayIn(t, at.i, S.carry); at = null; } }
  peek(e?.pointerType === "mouse" && S.view === "seat" && t && !S.carry && fits(t) && (chair != null || t !== offerTable()) ? t : null, chair);
  nameOver(e?.pointerType === "mouse" && S.view === "room" && t ? t.id : null); pointAt(at && t, at?.i); const q = underTag(at?.id, t); if (!at) return w.classList.remove("on");
  const k = txt + "|" + why; if (w._k !== k) { w._k = k; w.innerHTML = `<b>${esc(txt)}</b>${why ? ` ${esc(why)}` : ""}`; }
  const far = q ? at.r * 1.35 + 3 : at.r * 1.35 + 5, sn = Math.sin(at.c.a), cs = Math.cos(at.c.a), here = [k, t.id, at.i, Math.round(at.c.x), Math.round(at.c.y), q ? Math.round(q.x) : ""].join(); if (w._at === here && w.classList.contains("on")) return; w._at = here;
  // on the outside of its chair, so it never covers the next one round, and never on the one it names: up to the walls and a little over
  // them, on two lines where one is too long, over or under the chair where neither fits. A name across the table from its chair is left where it is
  const [lo, hi] = (pose.V ? [pt(0, 0)[0], pt(RW, RH)[0]] : [pose.R.x, pose.R.x + pose.R.w]).sort((a, b) => a - b).map((v, i) => v + (i ? 12 : -12)), put = (two) => {
    w.classList.toggle("two", !!two); const h = w.offsetWidth / 2, H = w.offsetHeight / 2, m = q && q.y + q.h / 2, beside = Math.abs(cs) > .8, x = !q ? at.c.x + (beside ? Math.sign(cs) : cs) * (far + h) : q.side === "r" ? Math.max(q.x - 9, at.c.x + far) + h : q.side === "l" ? Math.min(q.x + q.w + 9, at.c.x - far) - h : q.x + q.w / 2;
    return { h, H, x, y: !q ? at.c.y + (beside ? sn : Math.sign(sn)) * (far + H) : q.side !== "m" || (m - at.c.y) * sn < 0 ? m : sn < 0 ? Math.min(m, at.c.y - far - H) : Math.max(m, at.c.y + far + H), fits: x - h >= lo && x + h <= hi };
  };
  let o = put(); if (!o.fits) o = put(true); if (!o.fits) { o = put(); o.x = clamp(o.x, lo + o.h, hi - o.h); o.y = at.c.y + (sn < 0 ? -1 : 1) * (far + o.H); }
  w.classList.toggle("mv", w.classList.contains("on")); w.style.transform = `translate(${f2(o.x - o.h)}px,${f2(o.y - o.H)}px)`; w.classList.add("on");
};

/* ===== the names round a table, as things that can be pressed =====
   Used on the card in Seat and on the open table in Room. (0,0) is the middle of the table. W is the width they may use. */
const gapBetween = (t, s, turns) => { const c = chairs(t, turns); if (t.shape === "long") return turns % 2 ? gapOf(t) * s : 99; const ys = c.filter((q) => Math.cos(q[2]) > .26).map((q) => q[1] * s).sort((a, b) => a - b); return Math.min(99, ...ys.slice(1).map((y, i) => y - ys[i])); };
const chairAct = (t) => S.carry ? ["take", `Move ${P[S.carry].m} here`] : S.hi && tableOf(S.hi) === t && lookedAt().length < 2 ? ["along", `Move ${P[S.hi].m} here`] : S.queue.length && fits(t) && (S.view !== "room" || offerTable() === t) ? ["pick", `Seat ${nowHH().short} here`] : ["ask", "Choose who sits here"];
/* a free chair, as it is read: beside whom it is, and who would sit where */
const chairSay = (t, i, k, say) => { const by = [...new Set([nextSeat(t, i, -1), nextSeat(t, i)])].filter((j) => j != null && t.seats[j]).map((j) => P[t.seats[j]].m); return `Free chair${by.length ? ` beside ${andList(by)}` : `, number ${i + 1}`}. ${k === "pick" && wouldSit({ id: t.id, i }, S.queue[0]) || say}`; };
/* where Vegetarian does not fit beside everybody who is, it is veg for all of them: one table, one word */
const besideName = (p, half) => !!underName(p) && textW(p.n, 15, 600) / 2 + (p.al ? 15 : 0) + 8 + textW(underName(p), subSize()) <= half - 6;
/* THE NAME OF SOMEBODY WHO IS BEING SEATED IS NEVER CUT. Where its side is too narrow it goes over two lines as soon as the names above and below leave it their 36 px, and not only where every name could (clear2). On a phone the table in the card makes room for it as well (heroPlan).
   two(j): that one goes over two lines too */
const sideAt = (a) => Math.abs(Math.cos(a)) < .26 ? 0 : Math.sign(Math.cos(a)), fatW = (q, fs = 15) => textW(q.n, fs, 600) + (q.al ? 15 : 0);
const clear2 = (cs, s, i, at, two, tight) => cs.every(([, y, a], j) => { const q = at(j), up = y < cs[i][1]; return j === i || !q || sideAt(a) !== sideAt(cs[i][2]) || Math.abs(y - cs[i][1]) * s >= 18 + (two(j) ? 18 : up && !tight && (q.al || q.needs || q.veg || q.nr) ? 26 : 10); });
const namesHTML = (t, o, veg = false) => {
  const { s, turns = 0, W, off = [], who = [], subs = true, act = true, me = null, hit = null, fs = 15, mm = 120, dots = 0 } = o, said = new Set();
  const lim = Array.isArray(W) ? W : [W / 2, W / 2], sought = S.view === "room" && S.open === t.id && asked() ? new Set(findGuests(asked()).map((q) => q.p.id)) : null;
  const ds = dots || dotScale(s), d = U.dr * s * ds + 9, tight = gapBetween(t, s, turns) < 33, flat = t.shape === "long" && turns % 2 === 0, p = perSide(t);
  const cs1 = chairs(t, turns), nameAt = (i) => P[t.seats[i] || (off.includes(i) ? who[off.indexOf(i)] : null)], step1 = gapOf(t) * s, high = flat && t.sides === 2 && fs === 15 && cs1.some((_, i) => nameAt(i) && textW(nameAt(i).n, fs) + (nameAt(i).al ? 15 : 0) > step1 - 8), row1 = (i) => high && Math.round((cs1[i][0] - Math.min(...cs1.map((q) => q[0]))) / gapOf(t)) % 2 === 1;
  const terse = cs1.some(([x, , a], i) => { const q = nameAt(i), c = Math.cos(a); return q?.nr && !q.al && !q.needs && !q.veg && !flat && !(t.shape === "round" && Math.abs(c) < .26) && textW(unanswered(q), subSize()) > lim[c > 0 ? 1 : 0] - Math.abs(x * s + (c > 0 ? d : -d)) - 4; });
  // the card has 24 to 28 free at its sides, and the words leave 12 of it. On a phone it has 20 or 16, and they go to 8 from its edge (run)
  const sideMax = (lx, c) => Math.max(40, lim[c > 0 ? 1 : 0] - Math.abs(lx) + (o.run ?? (o.one ? 12 : -4)));
  const own2 = (j) => { const c = Math.cos(cs1[j][2]); return !t.seats[j] && nameAt(j).n.includes(" ") && fatW(nameAt(j), fs) > sideMax(cs1[j][0] * s + (c > 0 ? d : -d), c); };
  // on the card the words for an allergy end before its edge, where it is narrow: all of them, or without "allergy", because the red sign says that much. Under the pointer and in their own card they are whole
  const alSay = (s, most) => textW(s, subSize()) <= most ? s : cut(s.replace(/ allergy$/, ""), subSize(), 400, most);
  const all = cs1.map(([x, y, a], i) => {
    const id = t.seats[i] || (off.includes(i) ? who[off.indexOf(i)] : null), far = row1(i), X = x * s, Y = y * s, c = Math.cos(a), r = Math.max(22, U.dr * s * ds + 6), hot = flat ? Math.min(r, gapOf(t) * s / 2) : tight ? Math.max(12, gapBetween(t, s, turns) / 2) : r;
    if (!id) { if (!act) return ""; const [k, say] = chairAct(t); return `<button class="det-dot ${k}" data-act="${k}" data-id="${esc(t.id)}" data-seat="${i}" aria-label="${esc(chairSay(t, i, k, say))}" style="left:${f2(X - r)}px;top:${f2(Y - hot)}px;width:${2 * r}px;height:${2 * hot}px"></button>`; }
    const q = P[id], mid = flat || (t.shape === "round" && Math.abs(c) < .26), up = Math.sin(a) < 0, sug = !t.seats[i];
    const lx = mid ? X : X + (c > 0 ? d : -d), ly = mid ? Y + (up ? -d + 3 : d - 3) + (far ? up ? -19 : 19 : 0) : Y, max = high ? 2 * step1 - 10 : flat ? step1 - (fs < 15 ? 3 : 8) : mid ? sug && o.run != null ? 2 * (Math.min(...lim) + o.run) : clamp(mm, 90, 200) : sideMax(lx, c);
    const line1 = o.one ? max - 4 : Math.min(max - 4, UNDER), why = q.al ? o.one && !mid && gapBetween(t, s, turns) < 56 ? alSay(ALLERGY[q.al], max + 6) : ALLERGY[q.al] : !subs ? "" : q.needs ? underName(q, flat ? max - 1 : mid ? WISH : Math.min(WISH, max + (isPhone() ? 2 : 20)), !mid && gapBetween(t, s, turns) >= 56 ? line1 : 0) : q.veg ? "Vegetarian" : q.nr ? terse ? unanswered(q).replace(" yet", "") : unanswered(q) : "", aside1 = !!o.one && mid && !flat && !tight && !!why && besideName(q, o.by ?? lim[1]), line2 = why && !aside1 && !tight && !high && (!flat || textW(why, subSize()) < max), sub2 = line2 && !mid && why.includes(" ") && textW(why, subSize()) > line1 && gapBetween(t, s, turns) >= 56; // on the card it ends where the buttons end, over two lines if it has to
    // the sign for an allergy stands after the name. A name in the middle over its chair stays in the middle, and the sign hangs beside it, unless the next name is there
    const dia = q.al && !(flat && fs < 15), hang = dia && mid && !high && textW(q.n, fs) / 2 + 21 <= (flat ? Math.min(99, ...cs1.map((c1, j) => nameAt(j) && Math.sign(c1[1]) === Math.sign(y) && c1[0] > x + 1 ? (c1[0] - x) * s - textW(nameAt(j).n, fs) / 2 : 99)) : 99), wide = max - (dia && !hang ? 15 : 0), fat = sug && !mid ? 600 : 400, wrap = !mid && textW(q.n, fs, fat) > wide && q.n.includes(" ") && (gapBetween(t, s, turns) >= 40 || sug && clear2(cs1, s, i, nameAt, own2, tight)), nm = wrap ? twoLines(q.n, fs, wide) : esc(cut(q.n, fs, fat, wide)), cls = ["det-lab", mid ? (up ? "up" : "dn") : c > 0 ? "r" : "l", sug ? "s" : "", q.nr ? "n" : "", q.guest ? "g" : "", hang ? "hang" : "", me && [].concat(me).includes(id) ? "me" : "", hit === id ? "hit" : "", sought ? sought.has(id) ? "fnd" : "un" : "", id === S.carry ? "held" : ""].filter(Boolean).join(" ");
    const rr = U.dr * s * ds, wd = textW(q.n, fs) + (dia ? 15 : 0), tall = Math.min(44, (mid ? 99 : gapBetween(t, s, turns)) - 1), hi = sub2 ? 52 : wrap ? 36 : line2 ? 36 : 20, top = wrap ? 18 : 10;
    const zone = high ? far ? [up ? 14 : 2, 2, up ? 2 : 14, 2] : [up ? 1 : d - 3 + rr, 1, up ? d - 3 + rr : 1, 1] : flat ? [up ? 8 : d - 3 + rr, Math.max(0, (gapOf(t) * s - wd) / 2 - .5), up ? d - 3 + rr : 8, Math.max(0, (gapOf(t) * s - wd) / 2 - .5)] : mid ? [up ? 8 : d - 3 + rr, 14, up ? d - 3 + rr : 8, 14] : c > 0 ? [tall / 2 - top, 12, tall / 2 - hi + top, d + rr] : [tall / 2 - top, d + rr, tall / 2 - hi + top, 12];
    const say1 = why && !aside1 && !line2 && !flat && !wrap && !q.nr && ([veg && q.veg && !q.al ? "" : why, q.veg && !q.al ? "veg" : ""].find((s) => s && wd + 7 + textW(s, subSize()) <= max)), beside1 = !!say1 && !!said.add(q.veg && !q.al ? say1 : ""), inner = `<span class="nmx"><span${wrap ? ` class="nm2"` : ""}>${nm}</span>${dia ? diaMk : ""}${beside1 ? `<span class="sub">${esc(say1)}</span>` : ""}${aside1 ? `<span class="sub by">${esc(why)}</span>` : ""}</span>${line2 ? `<span class="sub">${sub2 ? halves(why, subSize()).filter(Boolean).map(esc).join("<br>") : esc(why)}</span>` : ""}`, label = `${esc(q.n)}${q.needs || why ? `, ${esc((q.needs ? allOf(q) : q.al ? ALLERGY[q.al] : why).toLowerCase())}` : ""}`;
    const at = `style="transform:translate(${f2(lx)}px,${f2(ly)}px) translate(${mid ? "-50%" : c > 0 ? "0" : "-100%"},${mid ? (up ? "-100%" : "0") : line2 && !wrap ? "-10px" : "-50%"});--n:${i};--z:${zone.map((n) => f2(-n) + "px").join(" ")}${fs < 15 ? `;font-size:${fs}px` : ""}"`;
    return act && !sug ? `<button class="${cls}" data-act="person" data-id="${esc(t.id)}" data-seat="${i}" data-pid="${id}" aria-label="${label}" title="${esc(q.n)}" ${at}>${inner}</button>` : act && !isPhone() ? `<button class="${cls}" data-act="own" data-id="${esc(t.id)}" data-seat="${i}" aria-label="${label}. Seat ${who.length > 1 ? `only ${esc(q.n)}` : esc(q.n)} here" title="Seat ${who.length > 1 ? `only ${esc(q.n)}` : esc(q.n)} here" ${at}>${inner}</button>` : `<span class="${cls}" data-seat="${i}" ${at}>${inner}</span>`;
  }).join("");
  return !veg && said.has("veg") && said.has("Vegetarian") ? namesHTML(t, o, true) : all;
};

/* somebody has reached their chair: it is theirs from that moment, however many are still on their way */
const sitDown = (t, i) => {
  const d = $$(`#tables [data-id="${CSS.escape(t.id)}"] .rt-dots > .dot`)[i], p = P[t.seats[i]]; if (!d || !p) return; const st = seatState(t, i, []);
  nameSay(nameTag(p.id), ""); d.dataset.k = dotKey(st, p); d.innerHTML = dotHTML(st, p); d.setAttribute("class", `dot ${st}${p.id === S.hi ? " me hit" : ""}`); if (pose.at.get(t.id)) glowOn(d);
};
/* a soft light behind a chair, that lets go: here. Somebody has just sat down on it, or it is what Undo has put back. Ten pixels round the dot at every size, and never over a name: those are drawn on top of it */
const glowOn = (d) => {
  if (calm || !d) return; $(".wave", d)?.remove(); const w = el("image", "wave"), a = pose.at.get(d.closest(".rt")?.dataset.id), z = a ? a.s * dotScale(a.s) : hero ? hero.plan.s * (hero.plan.ds || dotScale(hero.plan.s)) : 1, r = U.dr + 10 / z;
  for (const [k, v] of Object.entries({ x: -r, y: -r, width: 2 * r, height: 2 * r })) w.setAttribute(k, f2(v)); w.setAttribute("href", LIGHT); d.prepend(w); const f = anim(w, [{ opacity: 0, scale: ".45", easing: "ease-out" }, { opacity: 1, scale: "1", offset: .24 }, { opacity: 1, scale: "1", offset: .45 }, { opacity: 0, scale: "1.06" }], { duration: MS.lit, easing: "linear" }); f?.finished.then(() => w.remove(), () => w.remove()); };
const here = (l) => { for (const [t, i] of l) if (t) for (const d of [$$(`#tables [data-id="${CSS.escape(t.id)}"] .rt-dots > .dot`)[i], hero?.t === t && $(`#hero .tsvg .dot[data-i="${i}"]`)]) glowOn(d); };
/* somebody crossing to a chair: from and to are points on the screen. A dot runs over everything in the room, so it is in sight all the way, also where a table stands between. Only the card and the bar lie
   over it: it comes out from under whatever it sets off behind. It goes the long way first, or up first, and down onto the chair. each: the chair every one of them is going to. over: a phone with the card
   on it has no floor in sight, and there they go over it */
const fly = (pairs, ms0, done, each = [], over = false) => {
  if (calm || !pairs.length) { done?.(); return; }
  let n = pairs.length, home = over ? el("svg", "fly-over") : $("#fliers"); const v = over ? { left: 0, top: 0 } : $(".views").getBoundingClientRect(), on = ({ x, y, ...q }) => ({ ...q, x: x - v.left, y: y - v.top });
  if (over) $("#fly").append(home); else if (!home) { home = el("g"); home.id = "fliers"; $("#tables").after(home); }
  /* who goes together goes one way: when one of them has to go round the table the others go straight, and not round a corner of their own */
  const ways = pairs.map(([a, b], i) => !over && each[i] ? roundTable(on(a), on(b), each[i][0]) || (pairs[i][2] ? arcWay(on(a), on(b)) : null) : null); if (ways.some(Boolean)) pairs.forEach(([a0, b0], i) => { const a = on(a0), b = on(b0), g = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; ways[i] ||= { long: Math.hypot(b.x - a.x, b.y - a.y), at: (u) => [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, g] }; });
  pairs.forEach(([a0, b0], i) => {
    const a = on(a0), b = on(b0), way = ways[i], ms = ms0 || flightMs(a, b, way) * (pairs[i][2] ? 1.3 : 1), x = el("g", "fly"), y = el("g", "fly-y"), z = el("image", "fly-z"), dot = el("circle"); y.append(z, dot); x.append(y); home.append(x); dot.setAttribute("r", f2(b.r));
    const o = { duration: ms, delay: Math.min(i, 3) * 40, fill: "both" }, right = way || b.x > a.x, e = each[i] && nameTag(each[i][0].seats[each[i][1]]), by = e?._from;
    const lag = Math.round(ms / 7), wide = way || !a.up && Math.abs(b.x - a.x) >= Math.abs(b.y - a.y), first = { ...o, duration: ms - lag, easing: FLIGHT }, then = { ...first, delay: o.delay + lag };
    // the tail is the way of the last 25 ms: none at the start, longest in the middle, none when they sit down
    const q = (m) => way ? flown(clamp(m / ms, 0, 1)) : flown(clamp((m - (wide ? 0 : lag)) / (ms - lag), 0, 1)), tail = Array.from({ length: 21 }, (_, k) => q(k / 20 * ms) - q(k / 20 * ms - 25)), most = Math.max(...tail), long = by ? 0 : Math.min(130, (way ? way.long : Math.abs(b.x - a.x)) * most);
    for (const [k, w] of Object.entries({ href: right ? TRAIL_R : TRAIL_L, x: f2(right ? -long : 0), y: f2(-b.r), width: f2(long), height: f2(2 * b.r), preserveAspectRatio: "none" })) z.setAttribute(k, w);
    const k = z.animate(tail.map((v) => ({ transform: `scaleX(${f2(v / most)})`, opacity: f2(.8 * v / most) })), o);
    if (way) { /* one picture for each sixtieth of a second, and the tail turns with the way */ let g1 = null; const at = Array.from({ length: Math.ceil(ms * .06) + 1 }, (_, k, n = Math.ceil(ms * .06)) => way.at(flown(k / n))).map(([px, py, g]) => { if (g1 != null) g += 360 * Math.round((g1 - g) / 360); g1 = g; return [px, py, g]; }); x.animate(at.map(([px, py]) => ({ transform: `translate(${f2(px)}px,${f2(py)}px)` })), o); y.animate(at.map(([, , g]) => ({ transform: `rotate(${f2(g)}deg)` })), o); }
    else { x.animate([{ transform: `translate(${f2(a.x)}px,0px)` }, { transform: `translate(${f2(b.x)}px,0px)` }], wide ? first : then);
      y.animate([{ transform: `translate(0px,${f2(a.y)}px)` }, { transform: `translate(0px,${f2(b.y)}px)` }], wide ? then : first); }
    if (Math.abs(a.r - b.r) > .2) anim(dot, [{ transform: `scale(${(a.r / b.r).toFixed(3)})` }, { transform: "scale(1)" }], { ...o, easing: FLIGHT });
    if (by) {
      // the name keeps to its dot, and goes round the outside of it from the side it was on to the side it will be on
      const q = e._q, c = [q.x + q.w / 2, q.y + q.h / 2], rx = q.w / 2 + 12, ry = q.h / 2 + 11, o0 = [(c[0] + by[0] - a.x) / rx, (c[1] + by[1] - a.y) / ry], o1 = [(c[0] - b.x) / rx, (c[1] - b.y) / ry], g0 = Math.atan2(o0[1], o0[0]), turn = ((Math.atan2(o1[1], o1[0]) - g0) * 180 / Math.PI + 540) % 360 - 180, r0 = Math.hypot(...o0), r1 = Math.hypot(...o1), n = 28;
      e._from = null; nameSay(e, "s");
      anim(e, Array.from({ length: n + 1 }, (_, k) => { const m = k / n * ms, p1 = flown(clamp(m / (ms - lag), 0, 1)), p2 = flown(clamp((m - lag) / (ms - lag), 0, 1)), z = flown(k / n), g = g0 + turn * z * Math.PI / 180, r = r0 + (r1 - r0) * z, [px, py] = way ? way.at(flown(m / ms)) : [a.x + (b.x - a.x) * (wide ? p1 : p2), a.y + (b.y - a.y) * (wide ? p2 : p1)]; return { translate: `${f2(px + r * rx * Math.cos(g) - c[0])}px ${f2(py + r * ry * Math.sin(g) - c[1])}px` }; }), { duration: ms, delay: o.delay, easing: "linear" });
    }
    const air = each[i] && { id: each[i][0].id, seats: [each[i][1]], a: k }; if (air) underway.add(air);
    const end = () => { underway.delete(air); x.remove(); if (!--n) { if (over) home.remove(); done?.(); } }; k.finished.then(() => { if (each[i]) sitDown(...each[i]); end(); }, end);
  });
};
