/* ===== the venue: its own room, a room it has changed, and one number =====
   What is said between the two of them and the venue is in core/venue.js, and the plan in the venue's room is worked out there. This file draws its walls, offers its rooms, shows what it has changed and tells it how many are coming.
   Without a venue nothing of it is on the page. What a venue has written is somebody's words: every one of them goes through esc() before it is HTML */

/* ----- its room ----- */
/* a venue may say that its tables stay where they are. Then the room says so wherever somebody tries, and people can still be seated */
const keptStill = () => S.house && !S.house.can && CORE.core.venue.is ? `${S.house.venue} sets the tables in this room.` : "";
const still1 = () => { const s = keptStill(); if (s) { S.note = { text: S.arrange && S.view === "room" ? "The tables stay where they are. You can still seat people." : s }; drawHead(); } return !!s; };
/* what Seat offers there when no table has room for whoever is next, and none can be added: the top table when it has the chairs, or one after the other, or later */
const noTableHere = (kb, later) => { const top = S.tables.find((t) => fits(t)), apart = nowHH().people.length > 1 && S.tables.some(free), main = top ? ["trytop", `Try ${inText(top)}`] : apart ? ["split", "Seat separately"] : ["later", "Later"], more = [top && apart && `<button class="btn-2" data-act="split"><span class="lb">Seat separately</span></button>`, main[0] !== "later" && later].filter(Boolean); return `<button class="btn-keep" data-act="${main[0]}"><span class="lb">${esc(main[1])}</span>${kb("Enter")}</button>${more.length ? `<div class="acts-2${more.length > 1 ? "" : " one"}">${more.join("")}</div>` : ""}`; };
/* and on the card a table that isn't there, in dashes */
const noTableDrawn = () => (!keptStill() || hero || !S.queue.length || signUp() ? "" : `<div class="vn-no"><svg width="184" height="184" viewBox="-92 -92 184 184" aria-hidden="true"><circle r="54"/>${[...Array(8).keys()].map((i) => `<circle class="c" cx="${f2(78 * Math.sin(i * Math.PI / 4))}" cy="${f2(-78 * Math.cos(i * Math.PI / 4))}" r="7"/>`).join("")}</svg></div>`);
/* a room of their own again: what only the venue's gave the tables goes */
const leaveHouse = () => { if (!S.house) return false; S.house = null; for (const t of S.tables) { delete t.no; delete t.of; delete t.gap; } S.dance.on = true; return true; };
/* what stands in it and never moves: the floor its doors need, its pillars, its fire, and the bar and the rest */
const stands = new WeakMap(), SAID = { bar: "the bar", band: "the band", cake: "the cake", dance: "the dance floor" };
const thingsIn = (h) => {
  if (stands.has(h)) return stands.get(h); const D = .4 * h.k, along = (w) => w === "n" || w === "s", IN = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
  const l = [
    ...h.doors.map((d) => { const b = CORE.core.venue.doorway(d); return { x: b.x, y: b.y, w: 2 * b.hw, h: 2 * b.hh, k: "door", said: "the door" }; }),
    ...h.pillars.map((p) => ({ x: p.x, y: p.y, r: p.w / 2, k: "pillar", said: "the pillar" })),
    ...h.fires.map((f) => ({ x: f.x + IN[f.wall][0] * D / 2, y: f.y + IN[f.wall][1] * D / 2, w: along(f.wall) ? f.w : D, h: along(f.wall) ? D : f.w, k: "fire", said: "the fireplace" })),
    ...h.items.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, k: "item", of: o.kind, said: SAID[o.kind] || "what stands there" })),
  ];
  stands.set(h, l); return l;
};

/* Its walls, with a gap for every door, and what stands in it: thin lines, quieter than any table. V is the room on the screen, as floorView gives it. mode "small": one of the rooms being offered, so without words */
const WALLS = ["n", "e", "s", "w"], CAP = { bar: "Bar", band: "Band", cake: "Cake", dance: "Dance floor" };
const houseGround = (V, mode, h) => {
  const W = V.w, H = V.h, q = (x, y) => { const [a, b] = pt(x, y, V); return `${f2(a)} ${f2(b)}`; }, [x0, y0] = pt(0, V.up ? H : 0, V), w0 = (V.up ? H : W) * V.kx, h0 = (V.up ? W : H) * V.ky, rx = 14 * (V.up ? 1 : Math.max(.5, V.kx)), small = mode === "small";
  const rr = rx / V.kx, ry = rx / V.ky, [ax, ay] = V.up ? [ry, rr] : [rr, ry], IN = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }, inn = (k) => (V.up ? [-IN[k][1], IN[k][0]] : IN[k]); // into the room, on the screen
  let g = `<rect class="fl-in" x="${f2(x0)}" y="${f2(y0)}" width="${f2(w0)}" height="${f2(h0)}" rx="${f2(rx)}"/>`;
  if (!small) g += `<defs><pattern id="gridDots" width="${f2(40 * V.kx)}" height="${f2(40 * V.ky)}" patternUnits="userSpaceOnUse" x="${f2(V.ox)}" y="${f2(V.oy)}"><circle cx="1" cy="1" r="1" fill="var(--rule)"/></pattern></defs><rect class="fl-grid" x="${f2(x0)}" y="${f2(y0)}" width="${f2(w0)}" height="${f2(h0)}" rx="${f2(rx)}" fill="url(#gridDots)"/>`;
  /* once round, clockwise */
  const way = { n: [[ax, 0], [W - ax, 0]], e: [[W, ay], [W, H - ay]], s: [[W - ax, H], [ax, H]], w: [[0, H - ay], [0, ay]] }; let d = `M${q(...way.n[0])}`;
  WALLS.forEach((k, i) => {
    const [a, b] = way[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], P = (m) => q(a[0] + u[0] * m, a[1] + u[1] * m); let m = 0;
    for (const [p, z] of h.doors.filter((o) => o.wall === k).map((o) => { const c = (o.x - a[0]) * u[0] + (o.y - a[1]) * u[1]; return [clamp(c - o.w / 2, 0, len), clamp(c + o.w / 2, 0, len)]; }).sort((p, z) => p[0] - z[0])) { if (p > m) d += `L${P(p)}`; if (z > m) { d += `M${P(z)}`; m = z; } }
    d += `L${P(len)}A${f2(rx)} ${f2(rx)} 0 0 1 ${q(...way[WALLS[(i + 1) % 4]][0])}`;
  });
  g += `<path class="fl-wall" d="${d}"/>`;
  const along = (k) => (k === "n" || k === "s" ? [1, 0] : [0, 1]), ends = (o) => { const [x, y] = along(o.wall), r = o.w / 2; return [[o.x - x * r, o.y - y * r], [o.x + x * r, o.y + y * r]]; };
  if (h.windows.length) { const w = h.windows.map((o) => { const [a, b] = ends(o); return `M${q(...a)}L${q(...b)}`; }).join(""); g += `<path class="fl-win" d="${w}"/><path class="fl-win in" d="${w}"/>`; }
  /* a double door, opening in. Each leaf is half as wide as the gap */
  let leaf = "", arc = ""; for (const o of h.doors) { const r = o.w / 2, n = IN[o.wall], u = [-n[1], n[0]]; for (const k of [-1, 1]) { const x = o.x + u[0] * r * k, y = o.y + u[1] * r * k, tip = [x + n[0] * r, y + n[1] * r]; leaf += `M${q(x, y)}L${q(...tip)}`; arc += `M${q(...tip)}A${f2(r * V.kx)} ${f2(r * V.ky)} 0 0 ${k < 0 ? 1 : 0} ${q(o.x, o.y)}`; } }
  if (leaf) g += `<path class="fl-door" d="${leaf}"/><path class="fl-door arc" d="${arc}"/>`;
  const box = (o) => { const [x, y] = pt(o.x, o.y, V), w = (V.up ? o.h : o.w) * V.kx, h = (V.up ? o.w : o.h) * V.ky; return { x, y, w, h }; }, rect = (b, c, by, r) => (b.w > 2 * by && b.h > 2 * by ? `<rect class="${c}" x="${f2(b.x - b.w / 2 + by)}" y="${f2(b.y - b.h / 2 + by)}" width="${f2(b.w - 2 * by)}" height="${f2(b.h - 2 * by)}" rx="${r}"/>` : "");
  const all = thingsIn(h); let text = "";
  const cap = (x, y, t, r = 0) => { text += `<text class="fl-cap" data-own="1" data-at="${f2(x)} ${f2(y)} ${r}" transform="translate(${f2(x)} ${f2(y)})${r ? ` rotate(${r})` : ""}">${t}</text>`; };
  for (const o of all) {
    if (o.k === "pillar") { const [x, y] = pt(o.x, o.y, V); g += `<ellipse class="fl-pl" cx="${f2(x)}" cy="${f2(y)}" rx="${f2(Math.max(2, o.r * V.kx))}" ry="${f2(Math.max(2, o.r * V.ky))}"/>`; }
    if (o.k === "fire") { const b = box(o); g += rect(b, "fl-th", 0, 3) + rect(b, "fl-fire", Math.min(b.w, b.h) * .28, 2); }
    if (o.k !== "item") continue; const b = box(o), long = b.w >= b.h, least = Math.min(b.w, b.h), most = Math.max(b.w, b.h);
    let e = ""; if (o.of === "cake") for (const z of [1, .68, .36]) { if (least * z / 2 >= 2) e += `<ellipse class="fl-th" rx="${f2(b.w / 2 * z)}" ry="${f2(b.h / 2 * z)}"/>`; }
    else { const at = { ...b, x: 0, y: 0 }; e = rect(at, o.of === "dance" ? "df" : "fl-th", 0, o.of === "bar" ? 6 : 4); if (o.of === "bar") e += rect(at, "fl-th in", Math.min(5, least * .2), 3); if (o.of === "band") { const n = Math.max(2, Math.round(most / 26)); let l = ""; for (let i = 1; i < n; i++) l += long ? `M${f2(-b.w / 2 + b.w * i / n)} ${f2(-b.h / 2)}v${f2(b.h)}` : `M${f2(-b.w / 2)} ${f2(-b.h / 2 + b.h * i / n)}h${f2(b.w)}`; e += `<path class="fl-ln" d="${l}"/>`; } }
    const t = CAP[o.of], tw = textW(t || "", 13); g += `<g class="fl-it" data-it="${o.of}" style="transform:translate(${f2(b.x)}px,${f2(b.y)}px)">${e}</g>`;
    if (!t || small) continue; if (o.of === "cake" || least < 17 || most < tw + 10) { if (V.kx > .5) cap(b.x, b.y + b.h / 2 + 15, t); } else if (b.w >= tw + 10) cap(b.x, b.y + 4.5, t); else cap(b.x + (b.x < x0 + w0 / 2 ? 4.5 : -4.5), b.y, t, b.x < x0 + w0 / 2 ? -90 : 90);
  }
  if (!small && (V.up || V.kx > .5)) {
    const by = (o, deep, t) => { const [x, y] = pt(o.x, o.y, V), [a, b] = inn(o.wall), k = deep * (a ? V.kx : V.ky); if (a) cap(x + a * (k + (V.up ? 18 : 17)), y, t, a > 0 ? -90 : 90); else cap(x, y + (b > 0 ? k + 21 : -k - 11), t); };
    for (const o of h.doors) by(o, o.w / 2, "Door"); for (const o of h.fires) by(o, .4 * h.k, "Fireplace");
    for (const k of WALLS) { const l = h.windows.filter((o) => o.wall === k).sort((a, b) => a.x - b.x || a.y - b.y); if (l.length) by(l[(l.length - 1) >> 1], 0, l.length > 1 ? "Windows" : "Window"); }
  }
  return g + text + (small ? "" : `<g id="dance" class="dance"></g><g class="guides" id="guides"></g>`);
};

/* The number of every table: the venue's own in its room, because that is what stands in its plan. One they have put in themselves comes after those */
const numbers = () => { let n = Math.max(0, ...S.tables.map((t) => t.no || 0)); return new Map(S.tables.map((t, i) => [t.id, t.no || (n ? ++n : i + 1)])); };
/* The walls of that room on paper, for the plan. pg: the page. at: where a point of the room is on it, k: how large. Then the ink, a softer one for words and a pale one for lines, the size of the words, how wide some are, and how much larger than they are the tables are drawn (g). seen: from lines, each a list of points, a path of what is to be seen of them, because on that paper flowers hang over two corners of the room.
   What stands in it is drawn like the dance floor: a pale line on white, and its word in the same slanted letters, inside when it fits, or beside it where nothing else is */
const wallsOnPaper = (pg, h, at, k, W, H, [BLACK, GREY, PALE], z, wide, g = 1, seen = (lines) => lines.map((l) => l.map(([x, y], i) => `${i ? "L" : "M"}${f2(x)} ${f2(y)}`).join("")).join("")) => {
  const sits = S.tables.flatMap((t) => { const tu = t.shape === "round" ? 0 : (t.rot || 0) / 90, [hx, hy] = half(t, tu); return slant(tu) ? beads(t, tu).map((q) => [t.x + q.dx * g, t.y + q.dy * g, q.r * g, q.r * g]) : [[t.x, t.y, hx * g, hy * g]]; }), floor = S.dance.on && S.dance.w ? [[S.dance.x, S.dance.y, S.dance.w / 2, S.dance.h / 2]] : [], all = [...sits, ...floor], [L, T0] = at(0, 0), [R, B] = at(W, H);
  const say = (t, x, y, hw, hh, way) => { const tw = wide(t, z) / 2, th = z * .5, G = 1.4, by = { s: [0, hh + th + G], n: [0, -hh - th - G], e: [hw + tw + G, 0], w: [-hw - tw - G, 0] }, spot = way.map((d) => [x + by[d][0], y + by[d][1]]).find(([a, b]) => a - tw > L + 1 && a + tw < R - 1 && b - th > T0 + 1 && b + th < B - 1 && !all.some(([X, Y, w, e]) => { const [p, q] = at(X, Y); return Math.abs(p - a) < w * k + tw + .4 && Math.abs(q - b) < e * k + th; })); if (spot) pg.text(t, spot[0], spot[1] + z * .3, z, "i", { at: "m", c: GREY }); };
  const TO = { n: ["s", "e", "w"], s: ["n", "e", "w"], w: ["e", "s", "n"], e: ["w", "s", "n"] };
  const IN = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }, p = (x, y) => { const [a, b] = at(x, y); return `${f2(a)} ${f2(b)}`; }, way = { n: [[0, 0], [W, 0]], e: [[W, 0], [W, H]], s: [[W, H], [0, H]], w: [[0, H], [0, 0]] }; let leaf = "", arc = ""; const walls = [];
  for (const s of WALLS) { const [a, b] = way[s], len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], P = (m) => at(a[0] + u[0] * m, a[1] + u[1] * m); let m = 0; for (const [q, z] of h.doors.filter((o) => o.wall === s).map((o) => { const c = (o.x - a[0]) * u[0] + (o.y - a[1]) * u[1]; return [clamp(c - o.w / 2, 0, len), clamp(c + o.w / 2, 0, len)]; }).sort((q, z) => q[0] - z[0])) { if (q > m) walls.push([P(m), P(q)]); m = Math.max(m, z); } if (m < len) walls.push([P(m), P(len)]); }
  /* walls that meet in a corner are one line, so a corner is never left open */
  const met = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .01, lines = []; for (const l of walls) lines.length && met(lines.at(-1).at(-1), l[0]) ? lines.at(-1).push(l[1]) : lines.push(l); if (lines.length > 1 && met(lines.at(-1).at(-1), lines[0][0])) { const l = lines.pop(); lines[0] = [...l, ...lines[0].slice(1)]; }
  const wall = seen(lines), parts = wall.split("M").slice(1).flatMap((s) => { const l = s.split("L").map((q) => q.split(" ").map(Number)); return l.slice(1).map((q, i) => [l[i], q]); }), stands = (x, y) => parts.some(([a, b]) => x > Math.min(a[0], b[0]) - 1 && x < Math.max(a[0], b[0]) + 1 && y > Math.min(a[1], b[1]) - 1 && y < Math.max(a[1], b[1]) + 1);
  pg.shape(wall, 0, BLACK, .5, { cap: "square", low: true });
  for (const o of h.doors) { const r = o.w / 2, n = IN[o.wall], u = [-n[1], n[0]]; for (const j of [-1, 1]) { const x = o.x + u[0] * r * j, y = o.y + u[1] * r * j, tip = [x + n[0] * r, y + n[1] * r]; leaf += `M${p(x, y)}L${p(...tip)}`; arc += `M${p(...tip)}A${f2(r * k)} ${f2(r * k)} 0 0 ${j < 0 ? 1 : 0} ${p(o.x, o.y)}`; } } if (leaf) { pg.shape(leaf, 0, BLACK, .4, { cap: "round" }); pg.shape(arc, 0, PALE, .2); }
  /* a window is the wall drawn open: white inside, with a thin line on both sides */
  for (const o of h.windows) { const v = o.wall === "n" || o.wall === "s", [x, y] = at(o.x, o.y), w = o.w * k; if (!stands(x, y)) continue; const // no window hangs where the flowers hide the wall
       [X, Y, A, B] = v ? [x - w / 2, y - .8, w, 1.6] : [x - .8, y - w / 2, 1.6, w]; pg.box(X, Y, A, B, 0, "#fff", 0, 0, { low: true }); pg.shape(seen([[[X, Y], [X + A, Y], [X + A, Y + B], [X, Y + B], [X, Y]]], 4), 0, BLACK, .25, { low: true }); }
    for (const o of h.doors) { const [x, y] = at(o.x, o.y), d = o.w / 2 * k; say("Door", x, y, d, d, TO[o.wall].slice(0, 1)); }
  for (const o of thingsIn(h)) {
    const [x, y] = at(o.x, o.y); if (o.k === "pillar") { const r = Math.max(1, o.r * k), q = r * .7; pg.dot(x, y, r, "#fff", BLACK, .4); pg.shape(`M${f2(x - q)} ${f2(y - q)}L${f2(x + q)} ${f2(y + q)}M${f2(x + q)} ${f2(y - q)}L${f2(x - q)} ${f2(y + q)}`, 0, BLACK, .25); } // a cross in it: a full one would be a chair to lay
    if (o.k !== "fire" && o.k !== "item") continue; const w = o.w * k, e = o.h * k, fire = o.k === "fire", t = fire ? "Fireplace" : CAP[o.of], round = o.of === "cake"; if (round) for (const q of [1, .66, .34]) pg.dot(x, y, w / 2 * q, "#fff", PALE, .3); else { pg.box(x - w / 2, y - e / 2, w, e, 0, "#fff", PALE, .3); const low = Math.min(w, e); if (low > 3.4 && (o.of === "bar" || fire)) pg.box(x - w / 2 + .8, y - e / 2 + .8, w - 1.6, e - 1.6, 0, 0, PALE, .16); if (o.of === "band") { const n = Math.max(3, Math.round(Math.max(w, e) / 3.4)), across = w >= e; let d = ""; for (let i = 1; i < n; i++) d += across ? `M${f2(x - w / 2 + w * i / n)} ${f2(y - e / 2)}v${f2(e)}` : `M${f2(x - w / 2)} ${f2(y - e / 2 + e * i / n)}h${f2(w)}`; pg.shape(d, 0, "#cfe0d5", .16); } }
    if (!t) continue; if (!round && !fire && w > wide(t, z) + 2 && e > z * 1.1) { if (o.of === "band") pg.box(x - wide(t, z) / 2 - 1.6, y - z * .7, wide(t, z) + 3.2, z * 1.4, 0, "#fff"); pg.text(t, x, y + z * .3, z, "i", { at: "m", c: GREY }); } else say(t, x, y, w / 2, e / 2, fire ? TO[h.fires.find((f) => Math.abs(f.x - o.x) < o.w && Math.abs(f.y - o.y) < o.h)?.wall || "n"] : o.x < W / 2 ? ["s", "n", "e", "w"] : ["s", "n", "w", "e"]);
  }
};

/* ----- a room drawn small, with their people where they would sit -----
   The same walls, the same tables and the same chairs as in Room. What is offered looks like what they get, and it grows into it when they take it.
   k: how large a unit of the room is on the screen.   lit: the venue's names for tables, and "floor:bar" for the rest, that are to be seen first.   was: the plan before, for where things stood */
const smallView = (r, w, h, k) => ({ up: false, kx: k, ky: k, ox: (w - r.w * k) / 2, oy: (h - r.h * k) / 2, w: r.w, h: r.h }), fitIn = (r, w, h) => Math.min((w - 2 * EDGE) / r.w, (h - 2 * EDGE) / r.h, REAL);
const boards = (w, h, k) => { const n = Math.max(2, Math.round(w / Math.max(9, 40 * k))), m = Math.max(2, Math.round(h / Math.max(9, 40 * k))), cw = w / n, ch = h / m; let a = "", b = ""; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const X = -w / 2 + i * cw, Y = -h / 2 + j * ch; if ((i + j) % 2) b += `M${f2(X)} ${f2(Y)}h${f2(cw)}v${f2(ch)}h${f2(-cw)}z`; if (cw > 14) for (const z of [1, 2]) a += (i + j) % 2 ? `M${f2(X + cw * z / 3)} ${f2(Y)}v${f2(ch)}` : `M${f2(X)} ${f2(Y + ch * z / 3)}h${f2(cw)}`; } return `<path class="df-b" d="${b}"/><path class="df-ln" d="${a}"/>`; };
/* the name of a round table and, with two, how many sit there, as large as it lets them. In a very small one there is nothing */
const onRound = (t, k, two, most = 15) => { const R = U.R * k, c = `${taken(t)} of ${t.cap}`, room = (y) => 2 * Math.sqrt(Math.max(0, R * R - y * y)) - 6; for (let fs = most; fs >= (two ? 12 : 10); fs -= .5) { const cs = Math.min(13, fs); if (textW(t.name, fs, 600) <= room(fs * (two ? .8 : .45)) && (!two || R > fs + 6 && textW(c, cs) <= room(cs + 3))) return { fs, cs, name: { x: 0, y: two ? -3 : f2(fs * .35), txt: t.name }, cnt: { x: 0, y: cs + 1, txt: two ? c : "" } }; } return null; };
const smallRoom = (r, w, h, k, { lit = null, was = null, words = false, id = "0" } = {}) => {
  const V = smallView(r, w, h, k), at = (t) => { const [x, y] = pt(t.x, t.y, V); return `translate(${f2(x)}px,${f2(y)}px)`; }, d = r.dance, box = (c, x, y, w, h, rx) => `<rect class="${c}" x="${f2(x - w / 2)}" y="${f2(y - h / 2)}" width="${f2(w)}" height="${f2(h)}" rx="${rx}"/>`;
  let out = houseGround(V, words ? "" : "small", r.house).replace(/ id="(dance|guides|gridDots)"/g, "").replace(/<defs>.*?<\/defs><rect class="fl-grid".*?\/>/, "").replace(/<g class="(dance|guides)"><\/g>/g, "");
  /* where it stood before, as an empty outline */
  let old = ""; if (was) { const z = r.house.k / was.house.k * k, V0 = { ...V, kx: z, ky: z }, go = (o) => { const [x, y] = pt(o.x, o.y, V0); return `translate(${f2(x)}px,${f2(y)}px)`; }; for (const t of was.tables) if (was.gone.has(t.of) || lit.has(t.of) && was.moved(t)) { const tu = (t.rot || 0) / 90, sl = t.shape === "round" ? 0 : slant(tu), [[bw, bh, br]] = outline(t, tu - sl); old += `<g class="vp-was" style="transform:${go(t)}${sl ? ` rotate(${f2(sl * 90)}deg)` : ""}">${box("", 0, 0, bw * k, bh * k, f2(br * k))}</g>`; } if (was.dance.on && lit.has("floor:dance")) old += `<g class="vp-was" style="transform:${go(was.dance)}">${box("", 0, 0, was.dance.w * z, was.dance.h * z, 6)}</g>`; for (const o of was.house.items) if (lit.has("floor:" + o.kind)) old += `<g class="vp-was" style="transform:${go(o)}">${box("", 0, 0, o.w * z, o.h * z, o.kind === "cake" ? f2(o.w * z / 2) : 5)}</g>`; }
  if (d.on && d.w) { const dw = d.w * k, dh = d.h * k, tw = textW("Dance floor", 13) + 26; out += `<g class="vp-dance${lit?.has("floor:dance") ? " new1" : ""}" data-of="floor:dance" style="transform:${at(d)}">${box("df", 0, 0, dw, dh, 6)}${boards(dw, dh, k)}${words && dw > tw ? box("df-pl", 0, 0, tw, 28, 14) + `<text class="df-lab" y="4.5">Dance floor</text>` : ""}</g>`; }
  const light = r.tables.filter(taken).map((t) => { const [hx, hy] = half(t, (t.rot || 0) / 90), X = (hx + 62) * k, Y = (hy + 62) * k, [x, y] = pt(t.x, t.y, V); return `<g class="rt-glow" style="opacity:${f2(glowOf(t))}">${inLight() ? `<image href="${shadeOf(outline(t, (t.rot || 0) / 90)[0], hx + 62, hy + 62)}" x="${f2(x - X)}" y="${f2(y - Y)}" width="${f2(2 * X)}" height="${f2(2 * Y)}" preserveAspectRatio="none"/>` : `<use href="#vpGlow" transform="translate(${f2(x - X)} ${f2(y - Y)}) scale(${f2(X / 50)} ${f2(Y / 50)})"/>`}</g>`; }).join("");
  /* the names are all of one size, as in Room, with the number under them where most have the place for it. Only a name far longer than the others is smaller */
  const rounds = words ? r.tables.filter((t) => t.shape === "round") : [], two = 2 * rounds.filter((t) => onRound(t, k, true)).length > rounds.length, named = (t, most) => (two && onRound(t, k, true, most)) || onRound(t, k, false, most), one = Math.min(15, ...rounds.map((t) => named(t)?.fs || 0).filter((fs) => fs >= 12));
  const [x0, y0] = pt(0, 0, V), tables = r.tables.map((t) => {
    const tu = (t.rot || 0) / 90, sl = t.shape === "round" ? 0 : slant(tu), tn = tu - sl, gap = t.shape === "round" ? 2 * Math.PI * U.rs / t.cap : gapOf(t), z = Math.min(dotScale(k), .43 * gap / U.dr), [[bw, bh, br]] = outline(t, tn), sm = U.dr * k * z < 6 ? " sm" : "";
    const lab = !words ? null : t.shape === "round" ? named(t, one) : labelOf(t, k, tu), inside = lab && !lab.out, put1 = (q, c, fs, txt) => txt ? `<text class="${c}" style="font-size:${fs}px;transform:translate(${f2(q.x)}px,${f2(q.y)}px)${q.r ? ` rotate(${q.r}deg)` : ""}">${txt}</text>` : "";
    return `<g class="vp-t${lit?.has(t.of) ? " new1" : ""}" data-of="${esc(t.of ?? "")}" style="transform:${at(t)}"><g style="transform:scale(${f2(k * 1000) / 1000})${sl ? ` rotate(${f2(sl * 90)}deg)` : ""};--z:${f2(k * z)}"><rect class="rt-body" x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx="${br}"/>${chairs(t, tn).map(([x, y], i) => { const p = P[t.seats[i]], st = seatState(t, i, []); return `<g class="dot ${st}${sm}" transform="translate(${f2(x)} ${f2(y)}) scale(${f2(z)})">${dotHTML(st, p)}</g>`; }).join("")}</g>${inside ? put1(lab.name, "rt-name", lab.fs, lab.name.more ? `<tspan x="0">${esc(lab.name.txt)}</tspan><tspan x="0" dy="${lab.name.lh}">${esc(lab.name.more)}</tspan>` : esc(lab.name.txt)) + put1(lab.cnt, "rt-cnt", lab.cs, lab.cnt.txt) : ""}</g>`;
  }).join("");
  return `<svg class="vp-svg" width="${f2(w)}" height="${f2(h)}" viewBox="0 0 ${f2(w)} ${f2(h)}" aria-hidden="true"><clipPath id="vpc${id}"><rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(r.w * k)}" height="${f2(r.h * k)}" rx="${f2(14 * Math.max(.5, k))}"/></clipPath>${out}<g clip-path="url(#vpc${id})">${light}</g>${old}${tables}</svg>`;
};

/* ----- the page on which a room is chosen, and the one that shows what the venue has changed -----
   It lies over Seat and Room as long as it is there, on the same ground. on: "rooms" or "new".   first: they have come upon it, and haven't asked for it.   busy: the room the venue is being asked about.   say: what it answered, if it was no yes */
const sign1 = (k) => (isPhone() ? "" : `<kbd>${k}</kbd>`);
const vp = { on: "", first: false, busy: "", say: "", at: "", away: false };
const venueName = () => CORE.core.venue.is?.venue || "Your venue", onShow = () => !document.hidden, COUNT = ["no", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], keyOf = (r) => (r ? `${r.id} ${r.version}` : "");
const dayOf1 = (d) => { const x = new Date(`${d}T00:00:00Z`); return !d || Number.isNaN(+x) ? "" : d === D.S.day.today ? "today" : `${x.getUTCDate()}\u00a0${MONTH[x.getUTCMonth()]}`; }, onDay = (d) => { const t = dayOf1(d); return !t ? "" : t === "today" ? " today" : ` on ${t}`; };
/* what they can choose from: a room that was made for them stands in front, and the one they have is among them also when it isn't offered any more */
const madeFor = (v) => (v?.changed && v.changed.id !== v.chosen?.id && !v.choices.some((r) => r.id === v.changed.id) ? v.changed : null), roomsNow = () => { const v = CORE.core.venue.is, own = madeFor(v); return !v ? [] : [...(own ? [own] : []), ...(v.chosen && !v.choices.some((r) => r.id === v.chosen.id) ? [v.chosen] : []), ...v.choices.map((r) => (v.changed?.id === r.id ? v.changed : r))]; };
const isHere = (r) => !!r && S.house?.id === String(r.id) && S.house.version === (+r.version || 0), wasHere = (r) => !!r && S.house?.id === String(r.id), asksFirst = () => { const v = CORE.core.venue.is; return !!v && !v.chosen && !S.house && !S.passed && !vp.away && roomsNow().length > 0; };
/* what taking it would do to them. Nothing is done yet */
const wouldBe = (r) => CORE.core.venue.take(r, roomNow(), D.S.people), seatedNow = () => S.tables.reduce((n, t) => n + t.seats.filter((id) => id && !COUPLE.includes(id)).length, 0);
const againText = (n) => `${n === 1 ? "One person has" : `${n} people have`} to be seated again`, keepText = (got) => !seatedNow() ? "" : got.back.length ? `<span class="warn"><i></i><span>${againText(got.back.length)}</span></span>` : "Everybody keeps their table";
const chairsIn = (r) => r.tables.reduce((n, t) => n + t.cap, 0), roomText = (r, got) => { const t = got.room.tables.length, c = chairsIn(got.room), need = counts().coming; return !(r.plan?.tables || []).length ? "Your own tables go in it" : `${plural(t, "table")}, ${plural(c, "chair")}${c < need ? `, and ${need} are coming` : ""}`; };
const roomsHTML = () => {
  const v = CORE.core.venue.is, l = roomsNow(), n = l.length, N = esc(venueName()), had = !!v.chosen || !!S.house, off = had || !vp.first ? ["vpclose", "Close"] : ["norooms", n > 1 ? "None of these" : "Not this one"], as = clamp(Math.min(...l.map((r) => { const L = CORE.core.venue.lay(r); return L.w / L.h; })), 1.5, 2), title = had || !vp.first ? n > 1 ? `The rooms at ${N}` : `The room at ${N}` : `${N} has ${COUNT[n] || n} ${n > 1 ? "rooms" : "room"} for you`;
  return `<div class="vp-h"><div><h2>${title}</h2><p>${had ? "Take another one, and your guests go with you." : seatedNow() ? "Choose the one you will be in, and your guests go with you." : "Choose the one you will be in. You can change it later."}${isPhone() ? ` <button class="link" data-act="${off[0]}">${off[1]}</button>` : ""}</p></div>${isPhone() ? "" : escBtn(...off)}</div>
<div class="vp-l" style="--n:${n === 4 ? 2 : Math.min(3, n)};--as:${f2(as)}">${l.map((r, i) => { const got = wouldBe(r), here = isHere(r), k = keyOf(r), mine = r === madeFor(v), busy = vp.busy === k, said = vp.at === k ? vp.say : "";
    return `<button class="vp-r${here ? " here" : ""}${busy ? " busy" : ""}" data-act="takeroom" data-k="${esc(k)}"${here ? ` aria-current="true"` : ""}${vp.busy && !busy ? " disabled" : ""}><span class="vp-p" data-i="${i}"></span><span class="vp-n"><b>${esc(r.name || "The room")}</b><span class="num">${roomText(r, got)}</span></span><span class="vp-w">${[esc(r.note || ""), r.canMove === false && !/tables stay/i.test(r.note || "") && "The tables stay where they are."].filter(Boolean).join(" ")}</span><span class="vp-k" role="status">${busy ? `Asking ${N}` : said ? `<span class="warn"><i></i><span>${esc(said)}</span></span>${got.back.length ? keepText(got) : ""}` : here ? `<span class="vp-on">${ico("check")}Your room now</span>` : wasHere(r) ? "They have changed it since you took it" : v.chosen && !S.house && v.chosen.id === r.id ? `${N} has you down for this one` : mine ? "Made for the two of you" : keepText(got)}</span></button>`; }).join("")}</div>
<p class="vp-f"><span>${N} sees which room you choose, and nothing else from your plan.</span>${S.house ? `<button class="link" data-act="ownroom">Use a room of your own</button>` : ""}</p>`;
};
/* which room the second page is about: a new one, or the one the venue has them down for while their tables stand somewhere else */
const newRoom = () => { const v = CORE.core.venue.is; return v?.changed || (v?.chosen && !isHere(v.chosen) ? v.chosen : null); };
/* the room as it was, to be compared with. Only when it is the same one */
const oldRoom = (r) => { const v = CORE.core.venue.is, c = v?.chosen; return S.house && c && c.id === r.id && !CORE.core.venue.alike(c, r) ? c : null; };
const newHTML = () => {
  const v = CORE.core.venue.is, r = newRoom(), N = esc(venueName()), old = oldRoom(r), got = wouldBe(r), name = esc(r.name || "The room"), waits = !!v.changed, d = old ? CORE.core.venue.differences(old, r, (t) => got.room.tables.find((x) => x.of === String(t.id))?.name).say : [], keep = keepText(got), day = dayOf1(r.on);
  const title = !waits ? name : old ? `${name} has changed` : S.house ? `${N} made a room for you` : `${name}, made for you`, sub = !waits ? `${N} has you down for this room.` : old ? d.length ? "" : "Something small is different." : r.note ? esc(r.note) : roomText(r, got);
  return `<article class="hh fin vp-c" aria-label="${title}"><div class="hh-top"><span>${N}</span>${waits && day ? `<span>${cap1(day)}</span>` : ""}</div><h2 class="hh-name">${title}</h2>${sub ? `<p class="hh-sub">${sub}</p>` : ""}
<div class="vp-p big" data-i="0" style="--as:${f2(got.room.w / got.room.h)}"></div>${d.length ? `<ul class="vp-d">${d.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
<p class="vp-k" role="status">${vp.busy ? `Asking ${N}` : vp.say ? `<span class="warn"><i></i><span>${esc(vp.say)}</span></span>${got.back.length ? keep : ""}` : keep}</p><p class="vp-f">${waits ? `${N} sees your answer, and nothing else from your plan.` : "Undo brings your own room back."}</p>
<div class="acts"><button class="btn-keep" data-act="usenew"${vp.busy ? " disabled" : ""}><span class="lb">${old ? "Use it" : "Use this room"}</span>${sign1("Enter")}</button><div class="acts-2 one"><button class="btn-2" data-act="keepours"${vp.busy ? " disabled" : ""}><span class="lb">Keep ours</span>${sign1("Esc")}</button></div></div></article>`;
};
/* its pictures, once it is known how large they are */
const drawPics = (come) => {
  const box = $("#vpage"), pics = $$(".vp-p", box); if (!pics.length) return; const l = vp.on === "rooms" ? roomsNow() : [newRoom()], got = l.map((r) => wouldBe(r).room), size = pics.map((p) => p.getBoundingClientRect());
  /* rooms beside each other are drawn to one measure, so that a small one looks small. Never smaller than half of its own place */
  const metre = Math.min(...got.map((r, i) => fitIn(r, size[i].width, size[i].height) * r.house.k));
  pics.forEach((p, i) => {
    const r = got[i], { width: w, height: h } = size[i]; if (!(w > 20 && h > 20)) return; const most = fitIn(r, w, h), k = vp.on === "rooms" ? clamp(metre / r.house.k, most * .5, most) : most, old = vp.on === "new" && oldRoom(l[i]); let o = { id: String(i), words: vp.on === "new" && !isPhone() };
    if (old) { const d = CORE.core.venue.differences(old, l[i]), L = CORE.core.venue.lay(old), now = new Map((l[i].plan?.tables || []).map((t) => [String(t.id), t])), had = new Map((old.plan?.tables || []).map((t) => [String(t.id), t])); o = { ...o, lit: d.lit, was: { ...L, gone: new Set(d.gone.map((t) => String(t.id))), moved: (t) => { const a = had.get(t.of), b = now.get(t.of); return !!a && !!b && (Math.hypot(a.x - b.x, a.y - b.y) > .04 || ((a.rot || 0) - (b.rot || 0)) % 360 !== 0); } } }; }
    const key = [keyOf(l[i]), f2(w), f2(h), f2(k * 100), snap(), listRev, vp.on].join("|"); if (p._k === key) return; p._k = key; p._r = r; p._v = smallView(r, w, h, k); p.innerHTML = smallRoom(r, w, h, k, o); wordsClear(p);
    if (come && old && !calm) for (const g of $$(".vp-t, .vp-dance", p)) { const of = g.dataset.of, a = of === "floor:dance" ? o.was.dance.on && o.was.dance : o.was.tables.find((t) => t.of === of), b = of === "floor:dance" ? r.dance : r.tables.find((t) => t.of === of); if (!a) { comeUp(g, 0); continue; } if (!b || !o.lit.has(of)) continue; const z = r.house.k / o.was.house.k; anim(g, [{ transform: g.style.transform.replace(/translate\([^)]*\)/, `translate(${f2(p._v.ox + a.x * z * k)}px,${f2(p._v.oy + a.y * z * k)}px)`) }, { transform: g.style.transform }], { duration: MS.far, easing: TRAVEL }); }
  });
};
/* Whose table it is stands under it, and a venue may put two of them closer together than two such lines are wide. Then each goes a little to its own side, by no more than what they have free beside them, and where that isn't enough neither is said */
const apartUnder = (at) => {
  const l = [...at.values()].filter((a) => a.lab?.sub).sort((a, b) => a.x - b.x), half1 = (a) => textW(a.lab.sub.txt, subSize()) / 2, gap = (a, b) => b.x + b.lab.sub.x - half1(b) - a.x - a.lab.sub.x - half1(a), near = l.flatMap((a, i) => l.slice(i + 1).filter((b) => Math.abs(a.y + a.lab.sub.y - b.y - b.lab.sub.y) < 18 && gap(a, b) < 12).map((b) => [a, b]));
  for (let n = 0; n < 3; n++) for (const [a, b] of near) { const d = Math.min(7, (12 - gap(a, b)) / 2); if (d > 0) { a.lab.sub.x = f2(Math.max(-7, a.lab.sub.x - d)); b.lab.sub.x = f2(Math.min(7, b.lab.sub.x + d)); } }
  for (const a of near.filter(([a, b]) => gap(a, b) < 8).flat()) delete a.lab.sub;
};
/* a word on the floor that would lie under a table isn't said */
const wordsClear = (p) => { const l = $$(".vp-t, .vp-dance", p).map((g) => g.getBoundingClientRect()); for (const c of $$(".fl-cap", p)) { const b = c.getBoundingClientRect(); if (l.some((q) => b.left < q.right + 2 && b.right > q.left - 2 && b.top < q.bottom && b.bottom > q.top)) c.remove(); } };
const drawVP = (o = {}) => {
  const v = CORE.core.venue.is; if (vp.on && (!v || (vp.on === "new" ? !newRoom() : !roomsNow().length))) vp.on = "";
  let e = $("#vpage"); if (!vp.on || S.view === "print") { if (e) { e.remove(); $(".views").classList.remove("vp"); drawLine(); } return; }
  if (!e) { e = document.createElement("section"); e.id = "vpage"; $(".views").append(e); $(".views").classList.add("vp"); e.setAttribute("role", "region"); }
  e.className = "vpage " + vp.on; e.setAttribute("aria-label", venueName()); drawLine(); if (!$("#vpGlow")) { const d = document.createElement("div"); d.className = "vp-defs"; d.setAttribute("aria-hidden", "true"); d.innerHTML = `<svg width="0" height="0"><defs><image id="vpGlow" href="${GLOW}" width="100" height="100" preserveAspectRatio="none"/></defs></svg>`; $(".views").append(d); }
  const pics = new Map($$(".vp-p", e).map((p) => [p.dataset.i, p])), html = vp.on === "rooms" ? roomsHTML() : newHTML();
  if (setHTML(e, html)) for (const p of $$(".vp-p", e)) { const was = pics.get(p.dataset.i); if (was) p.replaceWith(was); } // the words are others, and the drawing is the same until it is found to be another one
  drawPics(o.come); if (o.come && !o.first) for (const x of $$(vp.on === "new" ? ".vp-c > :not(.acts), .acts .btn-keep > *, .acts-2" : ".vp-h, .vp-l, .vpage > .vp-f", $(".views"))) comeUp(x); // the card and a filled button are there in full from the first frame, as everywhere
};
const openVP = (on, o = {}) => { if (!onShow() && !o.first) return; closeSheet(false); if (S.carry) goHome(); if (S.find) endFind(); Object.assign(vp, { on, first: !!o.first, busy: "", say: "", at: "" }); if (S.view === "print") go("room"); drawVP({ come: true, ...o }); if (!o.first || keys) focusOn($(on === "rooms" ? "#vpage .vp-r" : "#vpage .btn-keep")); };
const closeVP = (o = {}) => { if (!vp.on) return; Object.assign(vp, { on: "", busy: "", say: "", at: "" }); drawVP(); if (o.quiet) return; drawAll(); comeUp($("#stage")); if (keys) focusOn($("#hh") || $("#stage")); };

/* ----- it is theirs: the tables stand in it, and the drawing they pressed on grows into the room ----- */
const wallsOf = (p) => { const b = p?._v && p.firstElementChild?.getBoundingClientRect(); return b?.width ? { x: b.left + p._v.ox, y: b.top + p._v.oy, w: p._v.w * p._v.kx, at: b, pic: p.matches(".big") ? null : p.firstElementChild } : null; };
const growFrom = (r0) => {
  const B = pose.B, st = $("#stage"); if (calm || !r0 || isPhone() || !B || !pose.V || !st) return comeUp(st);
  const b = $(".views").getBoundingClientRect(), s = r0.w / B.w, x = r0.x - b.left - B.x * s, y = r0.y - b.top - B.y * s, o = { duration: MS.far, easing: TRAVEL };
  for (const a of st.getAnimations()) a.cancel(); // it doesn't come up: it has been there all the time, only smaller
  anim(st, [{ transformOrigin: "0 0", transform: `translate(${f2(x)}px,${f2(y)}px) scale(${s.toFixed(4)})` }, { transformOrigin: "0 0", transform: "translate(0px,0px) scale(1)" }], o);
  /* the small drawing has larger chairs, and no names. It goes along, exactly on the large one, and gives way to it */
  const e = r0.pic; if (!e) return; const px = r0.at.x - b.left, py = r0.at.y - b.top, z = 1 / s; e.classList.add("vp-go"); e.style.left = f2(px) + "px"; e.style.top = f2(py) + "px"; $(".views").append(e); const end = () => e.remove();
  anim(e, [{ transform: "translate(0px,0px) scale(1)" }, { transform: `translate(${f2((px - x) * z - px)}px,${f2((py - y) * z - py)}px) scale(${z.toFixed(4)})` }], o); anim(e, [{ opacity: 1 }, { opacity: 0 }], { duration: MS.way, fill: "both" }).finished.then(end, end);
};
const moveIn = (r, say, from) => {
  const had = seatedNow(), s = snap(), got = wouldBe(r); restore(JSON.stringify(got.room)); S.passed = false; remember(r.name || "The room", s);
  S.note = { text: `${say}${!had ? "" : got.back.length ? ` ${againText(got.back.length)}.` : " Everybody kept their table."}`, first: say }; Object.assign(vp, { on: "", busy: "", say: "", at: "" });
  { const v = S.view; S.view = "room"; save(); S.view = v; } // before anything is drawn: who waits for a chair now is worked out from the wedding. And the step is one of Room's, where they see what came of it
  if (!onShow()) return; hold300(); if (S.view === "room") { drawAll({ still: true }); $$(WORDS.room).forEach((e) => comeUp(e)); } else go("room", { keep: true, still: true }); drawVP(); growFrom(from); if (keys) focusOn($('#tables [data-id][tabindex="0"]'));
};
/* the venue is asked first, and the tables only move when it says yes. ask: how it is asked. then: what is done with a yes */
const askVenue = async (r, ask, then) => {
  if (vp.busy || CORE.core.venue.busy) return; const k = keyOf(r), n = CORE.name; Object.assign(vp, { busy: k, say: "", at: k }); drawVP(); const a = await ask(); if (a.busy) return; if (CORE.name !== n) return; const here = !!vp.on; vp.busy = "";
  if (a.ok) return then(CORE.core.venue.is || {}); if (here) vp.say = a.message; const v = CORE.core.venue.is, left = vp.on === "new" ? newRoom() : roomsNow().length; if (!here || !left) { Object.assign(vp, { on: "", say: "" }); S.note = { text: a.message }; if (onShow()) drawAll(); return; }
  /* it has a newer one by now: that one is shown, and it says so beside it */
  const now = vp.on === "new" ? newRoom() : (v ? roomsNow() : []).find((x) => x.id === r.id); vp.at = keyOf(now || r); if (onShow()) drawVP({ come: !!now && keyOf(now) !== k });
};

/* ----- the one line about the venue -----
   One thing at a time, what waits for them first. In a tall window it stands between the tabs and how they stand; in a low one and on a phone it has a row of its own for as long as there is something to do */
const venueNumber = () => CORE.core.venue.number(CORE.W);
const venueLine = () => {
  const v = CORE.core.venue.is; if (!v || S.view === "print" && isPhone()) return null; const N = venueName(), c = v.changed, q = venueNumber(), { today, finalBy } = D.S.day, by = finalBy && finalBy >= today ? dayOf1(finalBy) : "";
  if (c) { const own = c.id === v.chosen?.id; return { k: "new", l: [own ? `${N} changed the room${onDay(c.on)}` : `${N} made a room for you`, own ? `${N} changed the room` : "", own ? "The room has changed" : "There is a room for you"], act: "seenew", say: "See it" }; }
  if (!vp.on && S.view !== "print" && asksFirst()) return null;
  if (CORE.core.venue.wants(CORE.W)) return { k: "ask", l: [`${N} would like your number${by ? ` by ${by}` : ""}`, by && `They need your number by ${by}`, by && `Your number by ${by}`, "They need your number"], act: "number", say: "Tell them" };
  if (q.off) return { k: "off", l: [`You told ${N} ${q.sent.n}${onDay(q.sent.on)}. It is ${q.now} now`, `You told them ${q.sent.n}. It is ${q.now} now`], act: "number", say: "Tell them" };
  if (v.chosen && !isHere(v.chosen) && !S.passed) return { k: "stands", l: [`${N} has you down for ${v.chosen.name || "their room"}`, `They have you down for ${v.chosen.name || "their room"}`], act: "seenew", say: "See it" };
  if (q.sent) return { k: "told", l: [`You told ${N} ${q.sent.n}${onDay(q.sent.on)}`, `You told them ${q.sent.n}${onDay(q.sent.on)}`], act: "number", say: "Change it", quiet: true };
  return null;
};
let line0 = "";
const drawLine = () => {
  const q = vp.on || S.arrange && isPhone() ? null : venueLine(), head = $(".head"), tall = !isPhone() && innerHeight > 780; let e = $("#vline"); const none = () => { if (e) { e.remove(); head.classList.remove("vl"); } line0 = ""; return false; };
  if (!q) return none(); if (!e) { e = document.createElement("p"); e.id = "vline"; e.setAttribute("role", "status"); head.append(e); }
  const all = q.l.filter(Boolean), more = textW(q.say, 15) + (q.quiet ? 16 : 36), a = $("#aside"), taken1 = tall ? [...a.children].reduce((w, c) => (c.matches(".hint.first") ? w : w + c.getBoundingClientRect().width + 20), 0) : 0, room = tall ? a.getBoundingClientRect().width - 32 - taken1 - 60 - more : head.clientWidth - (isPhone() ? 32 : 0) - 28 - more, here = all.find((t) => textW(t, 15) <= room), row = !tall || !here;
  if (row && q.quiet) return none(); head.classList.toggle("vl", row); const say = here || all.at(-1); e.className = `${row ? "row" : "in"}${q.quiet ? " quiet" : ""}`;
  setHTML(e, `<span>${esc(say)}</span><button class="link" data-act="${q.act}">${q.say}</button>`); const k = q.k + say; if (line0 !== k) { if (line0 !== "") comeUp(e); else comeUp(e, 0); line0 = k; } return row;
};

/* ----- the number -----
   How many will be there, the two of them included, as Guests counts it. They may know better and say another one. It is all the venue is told, and that stands beside the button */
let numNow = 0;
const numText = (q) => { const more = [[q.open, "hasn't", "haven't", "replied yet"], [q.later, "isn't", "aren't", "invited yet"]].filter(([n]) => n).map(([n, one, all, what], i) => `${n === 1 ? (i ? "one" : "One more") : `${n}${i ? "" : " more"}`} ${n === 1 ? one : all} ${what}`); return `${q.now} ${q.now === 1 ? "has" : "have"} said yes to dinner, the two of you included.${more.length ? ` ${more.join(", and ")}.` : ""}`; };
const numberSheet = () => {
  const v = CORE.core.venue.is; if (!v) return; const q = venueNumber(), N = venueName(), { today, finalBy } = D.S.day, by = finalBy && finalBy >= today ? dayOf1(finalBy) : ""; numNow = q.off || !q.sent ? q.now : q.sent.n;
  sheet("How many will be there?", `<div class="vn"><button class="vn-b" data-act="numless" aria-label="One fewer">${ico("minus")}</button><input class="vn-in num" data-number inputmode="numeric" maxlength="4" autocomplete="off" aria-label="How many will be there" value="${numNow}"><button class="vn-b" data-act="nummore" aria-label="One more">${ico("plus")}</button></div><p class="vn-s">${numText(q)}</p><p class="vn-e" role="status"></p>`,
    q.sent ? `You told ${N} ${q.sent.n}${onDay(q.sent.on)}.` : by ? `${N} would like to know by ${by}.` : `${N} would like to know.`, { foot: `<p class="vn-w">${esc(N)} sees this number and nothing else.</p><button class="btn pri" data-act="sendnum"><span class="lb"></span>${sign1("Enter")}</button>` });
  $("#sheet").classList.add("vn-sheet"); if (!isPhone()) { const b = $("#sheet .bs"), v = $(".views").getBoundingClientRect(); b.style.maxHeight = "none"; b.style.top = f2(clamp(parseFloat(b.style.top), v.top, Math.max(v.top, v.bottom - 12 - b.offsetHeight))) + "px"; } numShown(); const i = $("[data-number]"); if (!isPhone()) { i.focus({ preventScroll: true }); i.select(); }
};
const numShown = (typed) => { const i = $("[data-number]"), b = $('#sheet [data-act="sendnum"]'); if (!i || !b) return; if (!typed) i.value = numNow || ""; const sent = CORE.core.venue.is?.sent?.n, ok = Number.isInteger(numNow) && numNow > 0 && numNow <= 2000; $(".lb", b).textContent = ok ? sent === numNow ? `Still ${numNow}` : `Tell them ${numNow}` : "Tell them"; b.disabled = !ok || CORE.core.venue.busy; $('[data-act="numless"]').disabled = numNow < 2; const l = $(".vn-e"); if (l) l.textContent = ""; };
const sendNumber = async () => {
  const n = numNow, b = $('#sheet [data-act="sendnum"]'), box = $("#sheet"); if (!b || b.disabled || CORE.core.venue.busy) return; if (CORE.core.venue.is?.sent?.n === n && !CORE.core.venue.is.asked) return closeSheet(); b.disabled = true; $(".lb", b).textContent = "Telling them"; const name = CORE.name, a = await CORE.core.venue.send(n); if (a.busy || CORE.name !== name) return; const here = box.isConnected && $("#sheet") === box;
  if (!a.ok) { if (here) { numShown(); const l = $(".vn-e"); if (l) l.innerHTML = `<span class="warn"><i></i><span>${esc(a.message)}</span></span>`; } else { S.note = { text: a.message }; if (onShow()) drawHead(); } return; }
  const said = `You told ${venueName()} ${n}.`; save(); mine(() => D.told(n, said)); sit(); if (here) closeSheet(); if (onShow()) drawLine(); S.note = onShow() && $("#vline.quiet") ? null : { text: said, apart: true }; if (onShow()) drawAll(); // the line under the tabs says it where there is room for one, or else it is said beside Undo
};

/* ----- what can be done here ----- */
const VENUE_ACT = {
  rooms: () => { S.sel = null; openVP("rooms"); }, vpclose: () => closeVP(), seenew: () => openVP("new"),
  norooms: () => { S.passed = true; save(); S.note = { text: `You find ${roomsNow().length > 1 ? "their rooms" : "their room"} again in Room, under Arrange the room.` }; closeVP(); },
  takeroom: (b) => { const k = b.dataset.k, r = roomsNow().find((x) => keyOf(x) === k); if (!r || vp.busy) return; if (isHere(r)) return closeVP(); const p = $(".vp-p", b), v = CORE.core.venue.is, own = !!v.changed && keyOf(v.changed) === k, had = v.chosen && keyOf(v.chosen) === keyOf(r), done = (v) => moveIn(v.chosen || r, `${(v.chosen || r).name || "This"} is your room now.`, wallsOf(p)); had ? done(v) : askVenue(r, () => (own ? CORE.core.venue.answer(true, r) : CORE.core.venue.choose(r)), done); },
  usenew: () => { const v = CORE.core.venue.is, r = newRoom(); if (!r || vp.busy) return; const old = oldRoom(r), p = $("#vpage .vp-p"), done = (v) => moveIn(v.chosen || r, old ? `This is ${(v.chosen || r).name || "the room"} as ${venueName()} has it now.` : `${(v.chosen || r).name || "This"} is your room now.`, wallsOf(p)); v.changed ? askVenue(r, () => CORE.core.venue.answer(true, r), done) : done(v); },
  keepours: () => { const v = CORE.core.venue.is, r = newRoom(); if (!r || vp.busy) return; if (!v.changed) { S.passed = true; save(); S.note = { text: "Your room stays as it is." }; return closeVP(); } askVenue(r, () => CORE.core.venue.answer(false, r), () => { S.note = { text: `Your room stays as it is, and ${venueName()} knows.` }; closeVP(); }); },
  ownroom: () => { const s = snap(); Object.assign(vp, { on: "" }); leaveHouse(); const kept = applyLayout("rounds"); for (const t of S.tables) bound(t); remember("A room of your own", s); S.sel = null; S.note = { text: `This is a room of your own now. Everybody kept their chair.${stillSays()}` }; drawVP(); if (S.view === "room") drawAll({ still: true }); else go("room", { keep: true, still: true }); comeUp($("#stage")); },
  trytop: () => { const t = S.tables.find((t) => fits(t)); if (t) tryAt(t.id); },
  number: numberSheet, numless: () => { numNow = Math.max(1, numNow - 1); numShown(); }, nummore: () => { numNow = Math.min(2000, numNow + 1); numShown(); }, sendnum: sendNumber,
};
/* what the frame round the page and the keys have to know of it */
const venueBack = () => (vp.busy ? null : vp.on === "rooms" ? VENUE_ACT[vp.first && !CORE.core.venue.is?.chosen && !S.house ? "norooms" : "vpclose"]() : VENUE_ACT.keepours());
document.addEventListener("input", (e) => { if (!e.target.matches?.("[data-number]")) return; const t = e.target.value.replace(/\D/g, "").slice(0, 4); if (t !== e.target.value) e.target.value = t; numNow = +t || 0; numShown(true); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) venueAway(); if (e.ctrlKey || e.metaKey || e.altKey) return; const a = document.activeElement, k = e.key, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (a?.matches?.("[data-number]")) { if (k === "Enter") { stop(); if (!e.repeat) sendNumber(); } else if (k === "ArrowUp" || k === "ArrowDown") { stop(); VENUE_ACT[k === "ArrowUp" ? "nummore" : "numless"](); } return; }
  if (!vp.on || $("#sheet") || a?.matches?.("input, textarea")) return;
  if (k === "Escape") { stop(); e.isTrusted ? venueBack() : vp.first ? venueAway() || drawAll() : venueBack(); } /* Back on a phone is no answer */ else if (k === "Enter" && !(a?.closest?.("#vpage, .head, .sb, .tb") && a.matches("button, [role=tab]") && !(handed && vp.on === "new"))) { stop(); if (!e.repeat && vp.on === "new") $("#vpage .btn-keep")?.click(); }
  else if (/^Arrow/.test(k) && vp.on === "rooms" && a?.getAttribute?.("role") !== "tab") { stop(); const l = $$("#vpage .vp-r:not(:disabled)"), i = l.indexOf(a), n = l[i < 0 ? 0 : clamp(i + (/Right|Down/.test(k) ? 1 : -1), 0, l.length - 1)]; keys = true; if (n) focusOn(n, false); }
}, true);
/* Whoever does something else while the page is up wants that: it makes way, and comes again another time. Which screen they are on makes no difference */
const venueAway = () => { if (!vp.on || vp.busy) return; if (vp.first) vp.away = true; vp.on = ""; drawVP(); };
document.addEventListener("click", (e) => { const b = vp.on && e.target.closest?.("[data-act]"); if (b && !b.closest("#vpage, #sheet .bs-h") && !/^(tab|find|endfind|closesheet|menu|shell|weddings|number|numless|nummore|sendnum|seenew)$/.test(b.dataset.act)) venueAway(); }, true);
/* after everything that is drawn: is there something of the venue's to be said, and does the page still stand */
const drawVenue = (o = {}) => { if (!CORE.core.venue.is) { if (vp.on || $("#vline")) { vp.on = ""; drawVP(); drawLine(); } return; } if (vp.on === "rooms" && vp.first && !vp.busy && !asksFirst()) vp.on = ""; if (!vp.on && S.view !== "print" && asksFirst() && onShow()) openVP("rooms", { first: true }); else drawVP(); };
/* something of the venue is another one: they changed the room, they ask, they have taken an offer back, or another window has answered */
CORE.core.venue.on((why) => {
  if (why.kind === "busy" || why.kind === "answered" || typeof D === "undefined" || !D.S) return; if (!onShow()) { vp.stale = true; return; } const v = CORE.core.venue.is, l = vp.on && (vp.on === "new" ? newRoom() : roomsNow().length);
  if (vp.on && !vp.busy && !l) { vp.on = ""; S.note = { text: v ? `${venueName()} doesn't offer ${why.kind === "set" || why.kind === "news" ? "this" : "it"} any more.` : "That isn't there any more." }; return drawAll(); }
  if ($("#sheet.vn-sheet") && !v) closeSheet(); if (!dragging) drawAll();
});
document.addEventListener("visibilitychange", () => { if (!onShow() || typeof D === "undefined" || !D.S || dragging) return; if (vp.stale) { vp.stale = false; return drawAll(); } if (CORE.core.venue.is) { drawVenue(); drawLine(); } });

/* ----- where the rooms are found again: first among the layouts ----- */
const roomThumb = (r) => {
  const L = CORE.core.venue.lay(r), up = turned(), [bw, bh] = up ? [34, 42] : [48, 27], [w, h] = up ? [L.h, L.w] : [L.w, L.h], k = Math.min((bw - 1) / w, (bh - 1) / h), x0 = (bw - w * k) / 2, y0 = (bh - h * k) / 2, at = (x, y) => (up ? [x0 + (L.h - y) * k, y0 + x * k] : [x0 + x * k, y0 + y * k]);
  return `<svg${up ? ` class="up"` : ""} width="${bw}" height="${bh}" viewBox="0 0 ${bw} ${bh}" aria-hidden="true"><rect class="lr" x="${f2(x0)}" y="${f2(y0)}" width="${f2(w * k)}" height="${f2(h * k)}" rx="3"/>${L.tables.map((t) => { const [x, y] = at(t.x, t.y), l = Math.max(5, longLen(t) * k * .8); return t.shape === "round" ? `<circle class="lf" cx="${f2(x)}" cy="${f2(y)}" r="1.7"/>` : `<rect class="lf" x="${f2(-l / 2)}" y="-1" width="${f2(l)}" height="2" rx="1" transform="translate(${f2(x)} ${f2(y)}) rotate(${t.rot + (up ? 90 : 0)})"/>`; }).join("")}</svg>`;
};
const roomsBtn = () => { const l = roomsNow(), r = l.find(wasHere) || l[0]; return r ? `<button class="lob house" data-act="rooms" aria-pressed="${!!S.house}" title="${esc(l.length > 1 ? `The rooms at ${venueName()}` : `The room at ${venueName()}`)}">${roomThumb(r)}<span>${esc(venueName())}</span></button>` : ""; };
const roomRows = () => { const l = roomsNow(); return l.map((r) => row("rooms", "", esc(r.name || "The room"), wasHere(r) ? "Now" : "", { now: wasHere(r), pic: `<span class="pic lay">${roomThumb(r)}</span>`, sub: esc(venueName()) })).join(""); };
/* Undo brings their tables back. What they told the venue it can't, and that is said in the same moment: by the line under the tabs, or beside Undo where the line has something else to say */
const stillSays = () => { const c = CORE.core.venue.is?.chosen; return !c || isHere(c) || venueLine()?.k === "stands" && !(S.arrange && isPhone()) ? "" : ` ${venueName()} still has you down for ${c.name || "their room"}.`; };
const stillDown = (was) => (was?.id === S.house?.id && was?.version === S.house?.version ? "" : stillSays());
