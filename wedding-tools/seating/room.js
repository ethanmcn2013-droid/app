/* ===== Room: the same tables, where they will stand on the day =====
   The room itself is drawn by the stage. This file is what you can do to it. */

/* ----- the floor, measured in room units: nothing goes through a wall or on top of anything else ----- */
const DOOR = { get x() { return RW / 2; }, get y() { return RH - 24; }, w: 104, h: 48 };
const vw = { get bw() { return pose.R?.w || 0; } };
const reach0 = (t) => { if (t.shape === "round") return [92, 92]; const L = longLen(t) / 2 + 12; return slanted(t) ? boxAt(L, 58, t.rot / 90) : t.rot % 180 ? [58, L] : [L, 58]; };
const reach = reach0;
/* what stands there and never moves: the way in, and in a venue's own room whatever the venue has drawn in it */
const fixed = () => S.house ? thingsIn(S.house) : [DOOR];
const nameOf = (o) => o === DOOR ? "the door" : o.said ? o.said : o.id ? inText(o) : "the dance floor";
const bound = (t) => { const [rx, ry] = reach0(t); t.x = clamp(t.x, rx, RW - rx); t.y = clamp(t.y, ry, RH - ry); };
const boundFloor = (d) => { d.x = clamp(d.x, d.w / 2, RW - d.w / 2); d.y = clamp(d.y, d.h / 2, RH - d.h / 2); };
const footprint = (o) => {
  if (o.id && o.shape === "round") return { x: o.x, y: o.y, r: 86 }; if (o.r) return { x: o.x, y: o.y, r: o.r };
  const [hw, hh] = o.id ? reach0(o).map((n) => n - 4) : [o.w / 2, o.h / 2];
  return { x: o.x, y: o.y, hw, hh, ...(o.id && slanted(o) && { l: beads(o, o.rot / 90, 3) }) };
};
/* a table that stands at an angle is a row of circles, see beads in stage.js */
const bits = (f) => f.l ? f.l.map((q) => ({ x: f.x + q.dx, y: f.y + q.dy, r: q.r })) : [f];
const touching = (a, b, m = 4) => {
  if (a.l || b.l) return bits(a).some((p) => bits(b).some((q) => touching(p, q, m)));
  if (a.r && b.r) return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + m;
  if (a.r || b.r) { const [c, q] = a.r ? [a, b] : [b, a]; return Math.hypot(Math.max(Math.abs(c.x - q.x) - q.hw, 0), Math.max(Math.abs(c.y - q.y) - q.hh, 0)) < c.r + m; }
  return Math.abs(a.x - b.x) < a.hw + b.hw + m && Math.abs(a.y - b.y) < a.hh + b.hh + m;
};
const hits = (o) => { const f = footprint(o); return [...S.tables, ...(S.dance.on && S.dance.w ? [S.dance] : []), ...fixed()].filter((q) => q !== o && touching(f, footprint(q))); };
/* whatever is nearest to it */
const apartBy = (a, b) => { if (a.l || b.l) return Math.min(...bits(a).flatMap((p) => bits(b).map((q) => apartBy(p, q)))); const hw = (q) => q.r || q.hw, hh = (q) => q.r || q.hh; return a.r && b.r ? Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r : Math.hypot(Math.max(Math.abs(a.x - b.x) - hw(a) - hw(b), 0), Math.max(Math.abs(a.y - b.y) - hh(a) - hh(b), 0)); };
const nearTo = (o) => { const f = footprint(o); return [...S.tables, ...(S.dance.on && S.dance.w ? [S.dance] : []), ...fixed()].filter((q) => q !== o).map((q) => [q, apartBy(f, footprint(q))]).sort((a, b) => a[1] - b[1])[0]?.[0]; };
/* slides to the nearest clear floor. Returns what it was on, false if there is nowhere, null if it was fine */
const clearSpot = (o) => {
  const on = hits(o)[0]; if (!on) return null;
  const x0 = o.x, y0 = o.y;
  for (let r = 10; r < 1700; r += 10) for (let k = 0; k < 32; k++) {
    const a = (k / 32) * 2 * Math.PI, x = x0 + r * Math.cos(a), y = y0 + r * Math.sin(a);
    o.x = x; o.y = y; o.id ? bound(o) : boundFloor(o);
    if (Math.abs(o.x - x) < .5 && Math.abs(o.y - y) < .5) { o.x = Math.round(x); o.y = Math.round(y); if (!hits(o).length) return on; }
  }
  o.x = x0; o.y = y0; return false;
};
/* which way b has to go, and how far, to be clear of a */
const shove = (a, b, m) => {
  if (a.l || b.l) { let far = null; for (const p of bits(a)) for (const q of bits(b)) { const v = shove(p, q, m); if (v && (!far || Math.hypot(...v) > Math.hypot(...far))) far = v; } return far; }
  const dx = b.x - a.x, dy = b.y - a.y;
  if (a.r && b.r) { const d = Math.hypot(dx, dy) || 1, k = a.r + b.r + m - d; return k > 0 ? [(dx || .01) / d * k, dy / d * k] : null; }
  if (!a.r && !b.r) { const kx = a.hw + b.hw + m - Math.abs(dx), ky = a.hh + b.hh + m - Math.abs(dy); return kx <= 0 || ky <= 0 ? null : kx < ky ? [Math.sign(dx || 1) * kx, 0] : [0, Math.sign(dy || 1) * ky]; }
  const c = a.r ? a : b, q = a.r ? b : a, ex = c.x - clamp(c.x, q.x - q.hw, q.x + q.hw), ey = c.y - clamp(c.y, q.y - q.hh, q.y + q.hh), d = Math.hypot(ex, ey), back = a.r ? -1 : 1;
  if (d > .01) { const k = c.r + m - d; return k > 0 ? [back * ex / d * k, back * ey / d * k] : null; }
  const kx = q.hw - Math.abs(c.x - q.x) + c.r + m, ky = q.hh - Math.abs(c.y - q.y) + c.r + m; return kx < ky ? [back * Math.sign(c.x - q.x || 1) * kx, 0] : [0, back * Math.sign(c.y - q.y || 1) * ky];
};
/* names need floor as well. When tables have had to move anyway, the round ones near them share out what there is on that side, until
   everybody's name has a place beside their own table. How far apart two of them stand for that: 290 across, 200 up and down */
const breathe = (o, moved, gap) => {
  if (o.id && o.shape === "round") moved = new Set([...moved, o]); const rest = S.tables.filter((t) => t.shape === "round" && t !== o), was = S.tables.map((t) => [t, t.x, t.y]), near = (a, b) => Math.hypot((a.x - b.x) / 290, (a.y - b.y) / 200), firm = [...fixed(), ...(S.dance.on && S.dance.w && o !== S.dance ? [S.dance] : [])], went = new Set(), tight = () => { let n = 0; for (const a of rest) for (const b of [...rest, ...(o.id && o.shape === "round" ? [o] : [])]) if (a !== b && (moved.has(a) || moved.has(b))) n += Math.max(0, 1 - near(a, b)); return n; };
  const before = tight(); if (before < .02) return [];
  for (let k = 0; k < 90; k++) {
    let busy = false;
    for (const a of [...moved, ...went]) for (const b of rest) {
      if (a === b) continue; const n = near(a, b); if (n >= .995) continue; busy = true;
      const gx = (b.x - a.x) / 84100 || 1e-6, gy = (b.y - a.y) / 40000, g = Math.hypot(gx, gy), d = Math.min(12, (1 - n) * 60), free1 = a !== o, u = free1 ? .5 : 1; b.x += gx / g * d * u; b.y += gy / g * d * u; if (free1) { a.x -= gx / g * d * u; a.y -= gy / g * d * u; went.add(a); } went.add(b);
    }
    for (const b of went) { b.x = clamp(b.x, 170, RW - 170); b.y = clamp(b.y, 128, RH - 128); for (const f of firm) { const v = shove(footprint(f), footprint(b), 10); if (v) { b.x += v[0]; b.y += v[1]; } } const v = shove(footprint(o), footprint(b), Math.min(gap, 70)); if (v) { b.x += v[0]; b.y += v[1]; } bound(b); }
    if (!busy) break;
  }
  for (const t of went) { t.x = Math.round(t.x); t.y = Math.round(t.y); }
  if (tight() < before - .05 && [...went].every((t) => !hits(t).length) && was.every(([t, x, y]) => Math.hypot(t.x - x, t.y - y) <= 170)) return [...went].filter((t) => { const w = was.find((q) => q[0] === t); return Math.hypot(t.x - w[1], t.y - w[2]) > 3; });
  for (const [t, x, y] of was) { t.x = x; t.y = y; } return [];
};
/* the others move over a little, so that what was put down stays there. Nothing is ever pushed far, or through a wall, or onto the
   dance floor or the way in. Null, with everything back where it was, when that is not enough */
const makeWay = (o, gap = 14) => {
  const was = S.tables.map((t) => [t, t.x, t.y]), rest = S.tables.filter((t) => t !== o), firm = [...fixed(), ...(S.dance.on && S.dance.w && o !== S.dance ? [S.dance] : [])], moved = new Set();
  // with room to spare, the ones that move keep a good distance from each other too
  const own = gap > 14 ? Math.min(44, gap * .7) : 6; let ok = !firm.some((f) => touching(footprint(o), footprint(f)));
  for (let k = 0, busy = true; ok && busy; k++) {
    busy = false; if (k > 80) { ok = false; break; }
    const push = (a, b, m) => { const v = shove(footprint(a), footprint(b), m); if (!v) return; b.x += v[0]; b.y += v[1]; bound(b); moved.add(b); busy = true; };
    for (const a of [...moved]) for (const b of rest) if (a !== b) push(a, b, own);
    for (const f of firm) for (const b of [...moved]) push(f, b, 6);
    for (const b of rest) push(o, b, gap);
  }
  for (const t of moved) { t.x = Math.round(t.x); t.y = Math.round(t.y); }
  if (ok && !hits(o).length && was.every(([t, x, y]) => t === o || (Math.hypot(t.x - x, t.y - y) <= 160 && !(moved.has(t) && hits(t).length)))) { if (moved.size) for (const t of breathe(o, moved, gap)) moved.add(t); return [...moved]; }
  for (const [t, x, y] of was) if (t !== o) { t.x = x; t.y = y; } return null;
};
/* put down right on top of another table, the two change places */
const trade = (o, x0, y0) => {
  const q = o.id && S.tables.find((t) => t !== o && Math.hypot(t.x - o.x, t.y - o.y) < 64); if (!q) return null; const was = [o.x, o.y, q.x, q.y];
  [o.x, o.y, q.x, q.y] = [q.x, q.y, x0, y0]; bound(o); bound(q); if (!hits(o).length && !hits(q).length) return q; [o.x, o.y, q.x, q.y] = was; return null;
};
const madeWay = (l) => l.length ? ` ${l.length > 3 ? "The tables round it" : cap1(andList(l.map(nameOf)))} moved over to make room.` : "";
/* how near a side wall the middle of a long table comes before it turns to stand along it: soon after its end has touched the wall */
const wallAt = (t) => Math.max(150, reach0({ ...t, rot: 0 })[0] * (pose.V ? Math.max(1, pose.s / (pose.V.up ? pose.V.ky : pose.V.kx)) : 1) - 60);
/* on a phone a table is drawn longer than its share of the room, so in the hand it stops where it is seen to touch the wall */
const inWalls = (t, [x, y]) => { const V = pose.V; if (!V.up || !t.id) return [x, y]; const [w, h] = half(t, turnsOf(t)).map((v) => v * pose.s * 1.05 + 2); return [clamp(x, V.ox + w, V.ox + RH * V.kx - w), clamp(y, V.oy + h, V.oy + RW * V.ky - h)]; };
const BACK = 160; // room for a chair, and for the name behind it
const sideWall = () => S.house ? "wall" : "windows";
/* a table with chairs on one side, put against the windows: it stands just off the wall, in the middle if that is nearly where it was
   let go, and the others leave a way past in front of it, as wide as there is room for */
const alongWall = (t) => {
  if (t.shape !== "long" || t.sides !== 1 || !(t.rot % 180) || Math.min(t.x, RW - t.x) > wallAt(t)) return null;
  const was = [t.x, t.y], rx = BACK; t.x = t.x < RW / 2 ? rx : RW - rx; if (Math.abs(t.y - RH / 2) < 70) t.y = RH / 2; bound(t);
  for (const gap of [100, 70, 40, 14]) { const l = makeWay(t, gap); if (l) return l; }
  [t.x, t.y] = was; return null;
};
/* the others leave room for its names as well as for its chairs, wherever names are up */
const roomy = (o) => o.id && pose.V && !pose.V.up && pose.s * U.R >= 30 ? breathe(o, new Set(), 14) : [];
/* what putting it down here would do: who else moves, and the words for it. Null when it can't stay here */
const landing = (o, x0, y0) => {
  const w = o.id && alongWall(o); if (w) return { l: w, say: `${cap1(nameOf(o))} is along the ${sideWall()} now.${madeWay(w)}` };
  if (!hits(o).length) { const l = roomy(o); return { l, say: `Moved ${nameOf(o)}.${madeWay(l)}` }; }
  const q = trade(o, x0, y0); if (q) return { l: [q], say: `${cap1(nameOf(o))} and ${nameOf(q)} swapped places.` };
  const l = makeWay(o); return l && { l, say: `Moved ${nameOf(o)}.${madeWay(l)}` };
};
/* what was in the hand is put down. The words for what happened, or "" when there is nowhere for it */
const putDown = (o, x0, y0) => {
  const r = landing(o, x0, y0); if (r) return r.say;
  const on = clearSpot(o); if (on === false) return ""; const n = nearTo(o) || on, l = roomy(o); return `Moved ${nameOf(o)}${n === DOOR && pose.V?.up ? " next to" : ", just clear of"} ${nameOf(n)}.${madeWay(l)}`;
};
/* a long table pushed up to a side wall turns to stand along it, and turns back when it comes away */
const lean = (t, x, y, rot0) => {
  if (t.shape !== "long") return false;
  const near = wallAt(t), far = near + 80, side = Math.min(x, RW - x), end = Math.min(y, RH - y), one = t.sides === 1, up = t.rot % 180, along = one ? x < RW / 2 ? 270 : 90 : rot0 % 180 ? rot0 : stand(), flat = one && y > RH / 2 ? 180 : 0;
  // everybody on one side has the wall behind them and the room in front
  const want = side < (up && !(rot0 % 180) ? far : near) && end > 90 ? along : end < 90 && side > far ? flat : side < far ? t.rot : rot0;
  if (want === t.rot || t.cap > MAXC(t, "long", want) || (want % 180 && 2 * reach0({ ...t, rot: 90 })[1] > RH)) return false;
  t.rot = want; return true;
};
/* the wall held it back while the hand went on. As it turns it comes along to the hand: upright first when it goes to the wall, so no end goes through it */
const catchUp = (g, dx, dy, up) => { if (Math.hypot(dx, dy) > 2) for (const e of g.children) anim(e, [{ translate: `${f2(dx)}px ${f2(dy)}px` }, { translate: "0px 0px" }], { duration: MS.far, easing: up ? TRAVEL : EASE }); };
/* a soft pull to the grid, a stronger one to the middle of another table */
const settle = (t) => {
  const g = [];
  for (const ax of ["x", "y"]) {
    let hit = null;
    for (const o of [...S.tables, ...(S.dance.on ? [S.dance] : [])]) if (o !== t && Math.abs(o[ax] - t[ax]) < 9 && (!hit || Math.abs(o[ax] - t[ax]) < Math.abs(hit[ax] - t[ax]))) hit = o;
    if (hit) { t[ax] = hit[ax]; g.push([ax, hit]); } else { const r = Math.round(t[ax] / 20) * 20; if (Math.abs(r - t[ax]) < 5) t[ax] = r; }
  }
  return g;
};
const drawGuides = (g = []) => { const e = $("#guides"); if (e) e.innerHTML = g.map(([ax, o]) => { const [a, b] = ax === "x" ? [pt(o.x, 0), pt(o.x, RH)] : [pt(0, o.y), pt(RW, o.y)]; return `<line x1="${f2(a[0])}" y1="${f2(a[1])}" x2="${f2(b[0])}" y2="${f2(b[1])}"/>`; }).join(""); };
/* a good empty place: clear all round, in line with other tables if it can be, and never in the way in. False when there isn't one */
const findSpot = (t) => {
  const near = (v, l) => l.some((q) => Math.abs(q - v) < 1), xs0 = S.tables.filter((o) => o !== t).map((o) => o.x), ys0 = S.tables.filter((o) => o !== t).map((o) => o.y), span = (a, b, more) => { const l = []; for (let v = a; v <= b; v += 20) l.push(v); return [...l, ...more.filter((v) => v >= a && v <= b)]; };
  const [rx, ry] = reach0(t), l = [...S.tables.filter((o) => o !== t).map((o) => [o.x, o.y, ...reach0(o)]), ...(S.dance.on && S.dance.w ? [[S.dance.x, S.dance.y, S.dance.w / 2, S.dance.h / 2]] : []), ...fixed().map((q) => [q.x, q.y, q.r || q.w / 2, q.r || q.h / 2])]; let best = -1e9;
  const gx = span(rx, RW - rx, xs0), gy = span(ry, RH - ry, ys0);
  for (const x of gx) for (const y of gy) {
    let m = 40; for (const [ox, oy, a, b] of l) m = Math.min(m, Math.max(Math.abs(ox - x) - a - rx, Math.abs(oy - y) - b - ry));
    if (m < 0) continue; if (near(x, xs0)) m += 12; if (near(y, ys0)) m += 12; if (S.house ? S.house.doors.some((d) => Math.abs(d.x - x) < rx + 70 && Math.abs(d.y - y) < ry + 110) : Math.abs(x - RW / 2) < rx + 70 && y > RH - 190 - ry) m -= 60;
    m -= Math.abs(x - RW / 2) * .004; if (m > best) { best = m; t.x = x; t.y = y; }
  }
  return best > -30 && !hits(t).length;
};

/* no clear floor left: the room gets bigger, a bay at each side or another row by the door, and everything in it stays put */
const growRoom = () => { if (S.house || RW > 2700) return false; /* a real room is as big as it is */ if (RW / RH < 2.3) { RW += 392; for (const t of S.tables) t.x += 196; if (S.dance.x) S.dance.x += 196; } else RH += 190; return true; };
/* 1 when there was a place for it, 2 when the room had to grow, 0 when nothing helps */
const makeRoom = (t) => { if (findSpot(t)) return 1; for (let k = 0; k < 3 && growRoom(); k++) if (findSpot(t)) return 2; bound(t); return clearSpot(t) !== false && !hits(t).length ? 1 : 0; };
const BIGGER = " The room is bigger now, to fit it.";

/* ----- the open table: it grows where it stands and its people appear round it ----- */
const stepper = (t) => `<span class="stepper" role="group" aria-label="Chairs at ${esc(t.name)}"><button data-act="less" data-id="${esc(t.id)}" aria-label="One chair fewer" ${free(t) && t.cap > 4 ? "" : "disabled"}>${ico("minus")}</button><span class="v num">${t.cap} chairs</span><button data-act="more" data-id="${esc(t.id)}" aria-label="One chair more" ${t.cap < MAXC(t) ? "" : "disabled"}>${ico("plus")}</button></span>`;
const nameField = (t, w) => `<input class="nm-in" data-rename value="${esc(t.name)}" maxlength="${TABLE_ROOM}" size="1" style="${w ? `width:${f2(w)}px` : ""}" aria-label="Name of this table" autocomplete="off" spellcheck="false" enterkeyhint="done">`;
/* in a row the field also has the place of the pencil, so the name starts where it stood. It grows with what is typed */
const fieldW = (s, fs, w, row) => clamp(Math.ceil(textW(s, fs, 600)) + (row ? 20 : 12), 72, Math.max(72, w - 16));
const growName = (i) => { const l = i.closest(".lm-f"); if (l) i.style.width = fieldW(i.value, +l.dataset.fs, +l.dataset.w, l.dataset.row) + "px"; };
/* whom to swap with is asked when the hand stays at their own table. Carried straight off, the count simply stays */
const askFor = { pid: null, at: 0 }, askLater = (t) => { if (!byHand() || t.id !== S.from) return false; if (askFor.pid !== S.carry) { askFor.pid = S.carry; askFor.at = performance.now(); } if (performance.now() - askFor.at > 150) return false; setTimeout(() => $("#lens .lm-q.later")?.classList.remove("later"), 160); return true; };
const lensMid = (t, a) => {
  const ph = isPhone(), round = t.shape === "round", up = !round && a.turns % 2, k = a.turns % 4 === 1 ? "l" : "r", by = !up ? "" : t.sides === 2 ? " atop" : ` beside ${k}`, spot = !up ? "" : t.sides === 2 ? `top:${f2(-longLen(t) * a.s / 2 - 26)}px;` : `left:${f2((k === "l" ? -1 : 1) * (U.D * a.s / 2 + 14))}px;`, w = round ? 2 * U.R * a.s - 18 : longLen(t) * a.s - 24, wee = round && !ph && a.s >= 1.3 && w > 108 && w <= 150 /* a smaller plate, as in a big wedding: all in there is a little smaller and closer together, so that its leaf has room to unfold */, one = up ? 17 : [...(wee ? [] : [20]), 17, 15, ...(ph ? [13] : [])].find((f) => textW(t.name, f, 600) <= w - (!ph ? 44 : f > 15 ? 4 : f > 13 ? -4 : -10 /* small letters in a small table go to 4 from its edge, and the name is whole */)), fs = one || (!round ? [15, 13].find((f) => textW(t.name, f, 600) <= w - 60) || 13 : w > 110 ? 15 : 13);
  if (S.renaming && (ph || up || (!one && round))) return `<div class="lm${by}" style="${spot}">${nameField(t, up ? ph ? 120 : 150 : Math.min(w, 220))}${t.sides === 2 && up ? "" : `<span class="lm-c num">${taken(t)} of ${t.cap}</span>`}</div>`;
  if (!S.carry) askFor.pid = null; const ask = S.carry && P[S.carry] && (free(t) ? `Which chair for ${P[S.carry].m}?` : `Who should ${P[S.carry].m} swap with?`);
  const mine = ask && round && !ph && a.s >= 1.3 && byHand() && t.id === S.from; /* lifted out of it: the room of the two buttons stays, so nothing in the middle moves */ const says = mine && wee && !/ guest$/.test(P[S.carry].m) ? ask.replace(P[S.carry].m, P[S.carry].m.split(" ")[0]) : ask; /* on a smaller plate the first name does: the whole one is in the hand, and two lines fit */
  if (ask) return `<div class="lm${by}${round || up ? "" : " flat"}${wee ? " wee" : ""}" style="${spot}${round ? `width:${f2(w)}px` : ""}">${wee && one ? leafHTML(t, 32) : round && one && w > (ph ? 88 : 124) ? leafHTML(t, w * .3) : ""}<span class="lm-n" style="font-size:${fs}px;max-width:${f2(up ? 170 : mine ? w - 40 : w)}px"><span>${!one && round ? twoLines(t.name, fs, w - 40) : esc(t.name)}</span></span><span class="lm-q${askLater(t) ? " later" : ""}"${mine ? ` style="min-height:${wee ? 45.2 : 56.2}px"` : ""}><span>${esc(says)}</span>${byHand() && t.id === S.from ? `<span class="lm-c num" aria-hidden="true">${taken(t)} of ${t.cap}</span>` : ""}</span></div>`;
  // the field has the size and the place of the name, so that nothing else in the table moves when it opens
  const nm = S.renaming ? `<span class="lm-n lm-f" data-fs="${fs}" data-w="${Math.round(w)}"${round ? "" : ` data-row="1"`} style="font-size:${fs}px">${nameField(t, fieldW(t.name, fs, w, !round))}</span>` : `<span class="lm-n" style="font-size:${fs}px;max-width:${f2(up ? 170 : ph ? w + 10 : w - 40)}px"><span>${!one && round ? twoLines(t.name, fs, w - (ph ? 0 : 40)) : esc(t.name)}</span>${ph ? "" : `<button class="lm-e" data-act="rename" aria-label="Rename ${esc(t.name)}" title="Rename ${esc(t.name)}">${ico("edit")}</button>`}</span>`, c = `<span class="lm-c num">${taken(t)} of ${t.cap}</span>`;
  const st = ph || (round && a.s < 1.3) ? "" : `<span class="lm-s"><button data-act="less" data-id="${esc(t.id)}" aria-label="One chair fewer" ${free(t) && t.cap > 4 ? "" : "disabled"}>${ico("minus")}</button><button data-act="more" data-id="${esc(t.id)}" aria-label="One chair more" ${t.cap < MAXC(t) ? "" : "disabled"}>${ico("plus")}</button></span>`;
  if (up) return `<div class="lm${by}" style="${spot}">${nm}${c}${st}</div>`;
  return `<div class="lm${round ? wee ? " wee" : "" : " flat"}" style="${round ? `width:${f2(w)}px` : ""}">${round ? wee && one ? leafHTML(t, 32) : (one && w > (st ? 150 : ph ? 60 : 124) ? leafHTML(t, ph ? Math.max(25, w * .36) : w * (st ? .3 : .36)) : "") : w > 440 && U.D * a.s > 56 ? leafHTML(t, 60) : U.D * a.s > 48 && w > textW(t.name, fs, 600) + (st ? 260 : 130) ? leafHTML(t, 40) : ""}${nm}${c}${st}</div>`;
};
/* its leaf, its name and its count are the same three things on a table that is shut and in the middle of one that is open. They are carried from
   the one to the other, so none of them is ever there twice. Where each is now, from the middle of the table, and how big */
const three = (o, c) => { const v = c && $(".views").getBoundingClientRect(), z = c ? { x: v.x + c.x, y: v.y + c.y } : o.getBoundingClientRect(); /* c: where the table is at this moment, when it is still on its way */ return [["leaf", ".lm .leaf"], ["name", ".lm-n span"], ["cnt", ".lm-c"]].flatMap(([k, q]) => { const e = $(q, o); if (!e?.offsetHeight) return []; const r = e.getBoundingClientRect(); return [{ k, e, x: r.x + r.width / 2 - z.x, y: r.y + r.height / 2 - z.y, n: k === "leaf" ? r.width : parseFloat(getComputedStyle(e).fontSize) * r.height / e.offsetHeight }]; }); };
/* and where each belongs when it is shut. A name on its side or over two lines isn't carried, it fades */
const shutAt = (l) => ({ leaf: l.leaf && !l.leaf.r && [l.leaf.x, l.leaf.y, l.leaf.w], name: l.name.txt && !l.name.r && !l.name.more && [l.name.x, l.name.y - .36 * l.fs, l.fs], cnt: l.cnt.txt && !l.cnt.r && [l.cnt.x, l.cnt.y - .36 * l.cs, l.cs] });
const threeBack = (list, id, lab) => {
  const g = $(`#tables [data-id="${CSS.escape(id)}"]`), q = shutAt(lab), at = (x, y, k) => `translate(${f2(x)}px,${f2(y)}px) scale(${k.toFixed(4)})`; if (!g) return;
  const r = g._lean, k = pose.at.get(id)?.k || 1; for (const w of list) { const s = q[w.k], e = s && $(".rt-" + w.k, g); if (!e) continue; w.e.style.visibility = "hidden"; const lf = w.k === "leaf", opacity = lf ? .82 : 1; if (r && !r.up) { const way = wordWay(r, [w.x / k, w.y / k, w.n / k], s); anim(e, r.at.map((f) => { const [x, y, n] = way(f); return { opacity, transform: lf ? at(x, y, n / 64) : at(x, y + .36 * n, n / s[2]) }; }), r.o); continue; } anim(e, lf ? [{ opacity, transform: at(w.x, w.y, w.n / 64) }, { opacity, transform: at(s[0], s[1], s[2] / 64) }] : [{ opacity, transform: at(w.x, w.y + .36 * w.n, w.n / s[2]) }, { opacity, transform: at(s[0], s[1] + .36 * s[2], 1) }], pace()); }
};
/* the middle of a name that is on the screen, in the room, and how big its letters are. The mark of an allergy and the words after it are no part of it */
const nameMid = (e) => { const s = e.classList.contains("nm") ? e : $(".nmx > span", e), r = s?.getBoundingClientRect(), v = $(".views").getBoundingClientRect(); return r?.width ? { x: r.x + r.width / 2 - v.x, y: r.y + r.height / 2 - v.y, fs: parseFloat(getComputedStyle(s).fontSize) * (s.offsetWidth ? r.width / s.offsetWidth : 1) } : null; };
/* how a table stands at this moment, also when it is on its way, with the names that are beside it on the floor */
const nowAt = (id) => {
  const a = pose.mode === "floor" && pose.at.get(id), g = a && $(`#tables [data-id="${CSS.escape(id)}"]`); if (!g) return null; const m = new DOMMatrix(getComputedStyle(g).transform), r = new DOMMatrix(getComputedStyle($(".rt-ring", g)).transform), k = Math.hypot(m.a, m.b), z = Math.hypot(r.a, r.b) * k;
  return { ...a, id, x: m.e, y: m.f, s: z, by: k, nm: new Map($$("#names.on .nm:not(.wait, .up)").filter((e) => e.dataset.of === id).map((e) => [e.dataset.p, nameMid(e)])) };
};
/* From one open table straight to the next: the one that shuts folds in like any other, its names beside their chairs, while the camera goes on */
const foldIn = (o, id) => {
  const b = o && pose.at.get(id), run = b && rtOf(id)?._lean; if (!run || run.up) return null; const list = three(o, { x: run.at[0].X, y: run.at[0].Y }), labs = $$(".det-lab", o).map((e) => { const c = getComputedStyle(e); return [e, +e.dataset.seat, nameTag(e.dataset.pid), nameMid(e), c.translate, +c.opacity]; });
  return () => { o.classList.add("bye"); o.inert = true; for (const e of $$("[data-pid], [data-seat], [data-act]", o)) for (const k of ["pid", "seat", "act", "id"]) delete e.dataset[k]; $("#lens").append(o); threeBack(list, id, b.lab); for (const [e, i, n, m, at, see] of labs) if (n && m) { e.style.visibility = "hidden"; nameDown(run, n, i, m); } else nameHome(run, e, i, at === "none" ? [0, 0] : at.split(" ").map((v) => parseFloat(v) || 0), see); setTimeout(() => o.remove(), run.all); };
};
/* was: how the table stood on the floor before it opened, or as it was when it closes. Its names and what is in its middle set off from there, at their
   full size and all together, each beside its chair the whole way. A name that is on the floor as well is one name: it goes from there to here, and back.
   hold: chairs somebody is on their way to. Their names come with them. undone: Undo and Redo, where nothing goes anywhere */
const drawLens = (...a) => { lensDrawn(...a); BLOOM.open(a[0]); };
const lensDrawn = (was, hold, undone) => {
  const L = $("#lens"), t = S.view === "room" && S.open && T(S.open), a = t && pose.mode === "floor" && pose.at.get(t.id), chairOf = (x, turns, s0, s1) => { const c = chairs(x, turns); return (e) => { const q = c[+e.dataset.seat] || [0, 0]; return [q[0] * (s0 - s1), q[1] * (s0 - s1)]; }; };
  if (!a?.open) {
    const o = L.firstElementChild, x = o && T(L.dataset.id); if (!o || !x && o.classList.contains("bye")) return; /* that one is folding in, and goes by itself */ const b = !calm && was && x && pose.mode === "floor" && pose.at.get(was.id), list = b ? three(o, was) : [], labs = b ? $$(".det-lab", o).map((e) => { const c = getComputedStyle(e); return [e, nameTag(e.dataset.pid), nameMid(e), c.translate, +c.opacity]; }) : [], run = b && rtOf(was.id)?._lean, lean = run && !run.up ? run : null; L.innerHTML = ""; delete L.dataset.id; if (calm || !b) return;
    o.classList.add("bye"); o.inert = true; L.append(o); threeBack(list, was.id, b.lab); const to = chairOf(x, was.turns, b.s, was.s), same = b.turns === was.turns, end = () => o.remove();
    if (lean) { for (const [e, n, m, at, see] of labs) { const i = +e.dataset.seat; if (n && m) { e.style.visibility = "hidden"; nameDown(lean, n, i, m); } else nameHome(lean, e, i, at === "none" ? [0, 0] : at.split(" ").map((v) => parseFloat(v) || 0), see); } setTimeout(end, lean.all); return; }
    for (const [e, n, m, at] of labs) {
      if (n && m) { e.style.visibility = "hidden"; anim(n, [{ transform: `translate(${f2(m.x - n.offsetWidth / 2)}px,${f2(m.y - n.offsetHeight / 2)}px) scale(${(m.fs / parseFloat(getComputedStyle(n).fontSize)).toFixed(4)})` }, { transform: `${n.style.transform} scale(1)` }], pace()); continue; }
      const [dx, dy] = same ? to(e) : [0, 0]; anim(e, [{ translate: at === "none" ? "0px 0px" : at }, { translate: `${f2(b.x - was.x + dx)}px ${f2(b.y - was.y + dy)}px` }], { ...pace(), fill: "both" });
    }
    anim(o, [{ opacity: 1 }, { opacity: 0 }], { duration: MS.gone, fill: "forwards" })?.finished.then(end, end); return;
  }
  const ot = offerTable() === t && !S.carry, off = ot ? offerSeats(t) : [], fresh = L.dataset.id !== t.id || !!was, back = holdFocus(L), nmi = S.renaming && L.dataset.id === t.id && $("[data-rename]", L), typed = nmi && [nmi.value, nmi.selectionStart, nmi.selectionEnd];
  // the ones who sat here before: when the table grows their names go along. Whoever took another chair is simply there
  const grows = L._cap !== t.cap, stood = fresh || calm ? null : new Map($$(".det-lab", L).map((e) => [e.dataset.pid || "s" + e.dataset.seat, grows || !e.dataset.pid || t.seats[+e.dataset.seat] === e.dataset.pid ? midXY(e) : null])); L._cap = t.cap; const folds = !calm && was && L.dataset.id && L.dataset.id !== t.id ? foldIn(L.firstElementChild, L.dataset.id) : null;
  L.dataset.id = t.id;
  const W = [a.x - pose.Bo.x, pose.Bo.x + pose.Bo.w - a.x];
  L.innerHTML = `<div class="lens-in" style="left:${f2(a.x)}px;top:${f2(a.y)}px">${lensMid(t, a)}${namesHTML(t, { s: a.s, turns: a.turns, W, off, who: ot ? nowHH().people : [], me: S.carry || lookedAt(), hit: S.carry && S.hi, mm: 2 * Math.min(...W) - 24 })}</div>`; nameFoot();
  if (fresh) atRest(L); folds?.(); if (!fresh && !calm) joinLean(L.firstElementChild, t, a); const o = L.firstElementChild, come = $$(".det-lab", o).filter((e) => { const wait = !calm && inSet(hold, t.id, +e.dataset.seat); e.classList.toggle("wait", wait); return !wait; });
  if (fresh && !calm && was) {
    const q = shutAt(was.lab), [X, Y] = [was.x - a.x, was.y - a.y]; for (const s of Object.values(q)) if (s) for (const i of [0, 1, 2]) s[i] *= was.by || 1; const from = chairOf(t, a.turns, was.s, a.s), same = was.turns === a.turns, run = rtOf(t.id)?._lean, lean = run?.up ? run : null;
    const l = three(o), k = was.s / a.s, v = $(".views").getBoundingClientRect(), z = o.getBoundingClientRect(), theirs = come.map((e) => { const p = was.nm?.get(e.dataset.pid), m = p && nameMid(e), x = m && $(".nmx", e); return { e, p, m, x, c: x && x.getBoundingClientRect() }; }); /* all of it is measured before the first of them is set going: asked in between, the browser works out the whole page once more for every name */ for (const w of l) { const s = q[w.k]; if (lean) { const way = wordWay(lean, s || [w.x * k, w.y * k, w.n * k], [w.x, w.y, w.n]); anim(w.e, inStep(lean.at.map((f) => { const [x, y, n] = way(f); return { transform: `translate(${f2(f.X - a.x + x - w.x)}px,${f2(f.Y - a.y + y - w.y)}px) scale(${(n / w.n).toFixed(4)})`, ...(s ? w.k === "cnt" && q.name && q.name[1] > q.cnt[1] ? { opacity: f2(Math.max(clamp(1 - f.m / 80, 0, 1), clamp((f.m - 260) / 120, 0, 1))) } /* its name stood under it, and goes up past it */ : {} : { opacity: f2(clamp((f.m - 40) / 160, 0, 1)) }) }; })), lean.o); continue; } if (s) anim(w.e, [{ transform: `translate(${f2(X + s[0] - w.x)}px,${f2(Y + s[1] - w.y)}px) scale(${(s[2] / w.n).toFixed(4)})` }, { transform: "none" }], pace()); else { comeUp(w.e, 0); anim(w.e, [{ transform: `translate(${f2(X + (k - 1) * w.x)}px,${f2(Y + (k - 1) * w.y)}px) scale(${k.toFixed(4)})` }, { transform: "none" }], pace()); } }
    // what is new in its middle grows with it, or it would lie over the edge while the table is still small. The pencil keeps to the end of the name, and the two buttons stay under the count
    const one = (k) => { const w = l.find((w) => w.k === k); return w && q[k] ? { w, s: q[k] } : null; }, nm = one("name"), ct = one("cnt"); for (const e of $$(".lm-e, .lm-s, .lm-q", o)) { if (lean) { const w = e.matches(".lm-q") ? 90 : 230; anim(e, inStep(lean.at.map((f) => ({ translate: `${f2(f.X - a.x)}px ${f2(f.Y - a.y)}px`, scale: (.86 + .14 * clamp((f.m - w) / 200, 0, 1)).toFixed(3), opacity: f2(clamp((f.m - w) / 120, 0, 1)) }))), lean.o); continue; } const r = e.getBoundingClientRect(), x = r.x + r.width / 2 - z.x, y = r.y + r.height / 2 - z.y, by = e.matches(".lm-e") ? nm : e.matches(".lm-s") ? ct : null, n = by && by === nm ? nm.s[2] / nm.w.n : k, [x0, y0] = by ? [by.s[0] + n * (x - by.w.x), by.s[1] + n * (y - by.w.y)] : [n * x, n * y]; comeUp(e, e.matches(".lm-q") ? .6 : 0); anim(e, [{ transform: `translate(${f2(X + x0 - x)}px,${f2(Y + y0 - y)}px) scale(${n.toFixed(4)})` }, { transform: "none" }], pace()); }
    const more = (e) => { for (const s of $$(".sub", e)) anim(s, [{ opacity: 0 }, { opacity: 0, offset: .28 }, { opacity: .6, offset: .29 }, {}], { duration: MS.new, easing: "linear" }); }; // the second lines come when the chairs are far enough apart for them, two frames after the names
    for (const { e, p, m, x, c } of theirs) {
      const n = m ? p.fs / m.fs : 1;
      if (lean) { const cx = m && c.x + c.width / 2 - v.x, cy = m && c.y + c.height / 2 - v.y; nameWay(lean, e, +e.dataset.seat, m ? [p.x - cx - n * (m.x - cx), p.y - cy - n * (m.y - cy)] : null, n); continue; }
      if (m) { const cx = c.x + c.width / 2 - v.x, cy = c.y + c.height / 2 - v.y; anim(e, [{ translate: `${f2(p.x - cx - n * (m.x - cx))}px ${f2(p.y - cy - n * (m.y - cy))}px` }, { translate: "0px 0px" }], pace()); if (Math.abs(n - 1) > .01) anim(x, [{ transform: `scale(${n.toFixed(4)})` }, { transform: "none" }], pace()); more(e); continue; }
      const [dx, dy] = same ? from(e) : [0, 0]; comeUp(e); more(e); anim(e, [{ translate: `${f2(X + dx)}px ${f2(Y + dy)}px` }, { translate: "0px 0px" }], pace());
    }
  } else if (fresh && !calm) comeUp(o);
  else if (stood) { const c = $(".lens-in", L).getBoundingClientRect(); for (const e of come) { const p = stood.get(e.dataset.pid || "s" + e.dataset.seat), z = midXY(e); if (!p) { if (!stood.has("s" + e.dataset.seat)) comeUp(e, stood.has(e.dataset.pid) ? .6 : 0); } else if (z && undone) { if (Math.hypot(p[0] - z[0], p[1] - z[1]) > 1) comeUp(e); } else if (z) rideTo(e, p, z, t.shape === "round" ? [c.x, c.y] : null); } }
  // a window that changes size, as it does when a phone's keyboard comes up, leaves what was typed alone
  if (S.renaming) { const i = $("[data-rename]", L); if (i && document.activeElement !== i) { i.focus(); if (typed) { i.value = typed[0]; i.setSelectionRange(typed[1], typed[2]); } else i.select(); } }
  else back(".lm-e");
};
/* what comes up under a mouse at rest is not being pointed at, until the mouse has moved */
const atRest = (e) => { removeEventListener("pointermove", atRest.f, true); e.classList.add("rested"); let x = null, y = 0; const f = atRest.f = (v) => { if (x == null) [x, y] = [v.clientX, v.clientY]; else if (Math.hypot(v.clientX - x, v.clientY - y) > 2) { e.classList.remove("rested"); removeEventListener("pointermove", f, true); } }; addEventListener("pointermove", f, true); };
const openTable = (id) => {
  if (!T(id) || S.arrange) return;
  keepName(); const was = nowAt(id); S.open = id; S.renaming = false; S.going = null; if (S.hi && tableOf(S.hi)?.id !== id) S.hi = null;
  drawRoomChrome(); drawStage(); drawLens(was); drawHead(); airAgain(); leafOpens(id);
};
const closeTable = () => {
  if (!S.open) return; const renamed = keepName(), id = S.open, hand = handed || !keys, was = nowAt(id); S.open = null; S.renaming = false; S.hi = null;
  drawRoomChrome(); drawStage(); drawLens(was); airAgain(); if (renamed) drawHead();
  focusOn($(`#tables [data-id="${CSS.escape(id)}"]`), hand);
};
/* who hasn't replied isn't counted for sure */
const mealsAt = (n, nr) => !nr ? plural(n, "meal") : n - nr ? `${plural(n - nr, "meal")} so far` : "No meals so far";
const mealLine = (t) => { // it begins with the table's name, because the button before it may name another one
  const w = t.seats.filter(Boolean).map((s) => P[s]), name = `<b>${esc(t.name)}:</b> `; if (!w.length) return name + "nobody here yet";
  const v = w.filter((p) => p.veg).length, q = w.filter((p) => p.nr).length;
  const k = kindOf(t); return name + (k ? `<span class="mp kd">${k.all ? "all" : "mostly"} ${esc(k.g)}</span>` : "") + [mealsAt(w.length, q), ...w.filter((p) => p.al).map((p) => `<span class="al">${diaMk}${esc(p.n)}, ${esc(ALLERGY[p.al].toLowerCase())}</span>`), v && `${v} vegetarian`, ...w.filter((p) => p.needs).map((p) => esc(needOf(p))), q && `${q} no reply yet`].filter(Boolean).map((s) => `<span class="mp">${s}</span>`).join("");
};
/* with a guest chosen at that table, the bar is about the guest: the name stands at its left end already */
const whoIs = (p) => [p.nr ? unanswered(p) : COUPLE.includes(p.id) ? "" : "Coming", p.al && `<span class="al">${diaMk}${esc(ALLERGY[p.al])}</span>`, p.veg ? "Vegetarian" : p.diet && esc(cap1(p.diet)), p.needs && esc(needSaid(p))].filter(Boolean).map((s) => `<span class="mp">${s}</span>`).join("");
/* only what fits as a whole: it goes from the end, how many meals there are goes last, and then nothing of it is said. A warning has a shorter way to say it, and what stands beside it makes way for it. Before one of the buttons lies on another, the suggestion goes */
const fitMeals = (alone, bare) => {
  const m = $("#roomFoot .meals"), done = $("#roomFoot > .done"); if (!m) return; if (done) done.style.display = bare ? "none" : ""; const p = m.parentNode, or = $("#roomFoot > .or"), out = (e, q) => e.getBoundingClientRect().right > q.getBoundingClientRect().right + 1, over = () => m.scrollWidth > m.clientWidth + 1, l = $$(".mp", m), w = $(".warn", m), links = w ? [...$$(".link", p), ...$$("#roomFoot > .rm")] : []; if (or) or.style.display = alone ? "none" : ""; p.style.display = ""; for (const e of links) e.style.display = ""; m.hidden = false; for (const e of l) e.hidden = false; if (w) w.lastChild.textContent = w.dataset.say;
  for (const e of [...l.filter((e) => e.matches(".kd")), ...l.filter((e) => !e.matches(".kd")).slice(1).reverse()]) { if (!over()) break; e.hidden = true; } if (w?.dataset.or && over()) w.lastChild.textContent = w.dataset.or;
  if (w && or && !alone && over()) return fitMeals(true); for (const e of links) { if (!over()) break; e.style.display = "none"; }
  m.hidden = over(); if (m.hidden && [...p.children].every((e) => e === m || e.style.display === "none")) p.style.display = "none"; // with nothing left to say it leaves its gaps to the others
  const wide = m.hidden && [...p.parentNode.children].filter((e) => e.offsetWidth).pop().getBoundingClientRect().right > p.parentNode.getBoundingClientRect().right + .5; if (or && !alone && m.hidden && (wide || !p.style.display && out(p.lastElementChild, p))) return fitMeals(true);
  if (done && wide && !bare) return fitMeals(alone, true); // that everybody has a seat is said over the room as well
  const r = $("#roomFoot > .rm"); r?.classList.toggle("near", p.getBoundingClientRect().width > 1 && !m.hidden); /* a thin line between the facts and the one thing here that takes something away */
};
const mealShort = (t) => {
  const w = t.seats.filter(Boolean).map((s) => P[s]), k = (f) => w.filter(f).length, l = [[k((p) => p.al), "allergy", "allergies"], [k((p) => p.veg), "vegetarian", "vegetarian"], [k((p) => p.nr), "no reply yet", "no reply yet"]].filter((x) => x[0]).map(([n, a, b]) => plural(n, a, b)); while (l.length > 1 && textW(l.join(", "), 13) > innerWidth - 200) l.pop(); // beside the two buttons, on a phone
  // a small table in a big room can't hold a long name (Hawthorn): then the whole of it stands here
  const a = pose.at.get(t.id), nm = t.shape === "round" && a?.open && textW(t.name, 13, 600) > 2 * U.R * a.s - 8 && `<b>${esc(t.name)}</b>`, say = w.length ? mealsAt(w.length, k((p) => p.nr)) : "Nobody here yet";
  return nm ? `${nm}<span>${say}</span>` : `<b>${say}</b>${w.length ? `<span>${l.join(", ") || "No meal needs"}</span>` : ""}`;
};
/* the foot is written before the table has its size, so once that is known it is looked at again, in the same frame */
const nameFoot = () => { const t = isPhone() && S.open && T(S.open), e = t && $("#roomFoot > .rf-t[data-meals]"), h = e && mealShort(t); if (h && e._m !== h) e.innerHTML = e._m = h; };
/* phone: a table's name and its places, in the sheet */
const tableEdit = (id) => {
  const t = T(id);
  sheet("Change " + t.name, `<div class="ed-row"><span>Name</span>${nameField(t)}</div><div class="ed-row"><span>Chairs</span>${stepper(t)}</div><p class="ed-say" role="status"></p>${keptStill() ? "" : row("removeopen", "", `Remove ${esc(inText(t))}`, "", { sub: taken(t) ? `See where ${taken(t) > 1 ? `its ${taken(t)} guests` : "its guest"} would go first` : "Nobody is sitting here" })}`, `${taken(t)} of ${t.cap} taken`); $("#sheet").dataset.table = id;
};
let nameKeys = false, renamedAt = 0; // whether the field was opened with a key, and when it was last shut
/* one step for however many letters were typed. A name that is empty or taken is refused, with the reason */
const endRename = (keepIt) => {
  const i = $("[data-rename]"), t = T(S.arrange ? S.sel : S.open); if (!i || !t) { S.renaming = false; return true; }
  if (keepIt && !setTableName(t, i.value)) { drawHead(); i.classList.add("bad"); i.select(); return false; }
  if (!keepIt) { S.note = null; i.value = t.name; }
  S.renaming = false; renamedAt = performance.now(); i.classList.remove("bad"); if (S.arrange) i.blur(); keys = nameKeys; nameKeys = false; drawAll(); return true;
};
/* a name being typed is kept however the field is left: only one that can't be used is given up */
const keepName = () => { const i = $("[data-rename]"), t = T(S.arrange ? S.sel : S.open), was = t?.name; if (i && t && !setTableName(t, i.value)) S.note = null; return !!i && t?.name !== was; };
const setCap = (id, d) => {
  const t = T(id); if (!t) return; const i = t.seats.lastIndexOf(null); if (d < 0 ? i < 0 || t.cap <= 4 : t.cap >= MAXC(t)) return;
  const s = snap(), was = S.house && { x: t.x, y: t.y, on: hits(t) }; if (d < 0) t.seats.splice(i, 1); else t.seats.push(...Array(d).fill(null)); t.cap += d; if (!was || t.shape !== "round") bound(t);
  // in a venue's room a table may stand closer to another than we would have put it, and it stays there
  let moved = was && hits(t).every((q) => was.on.includes(q)) ? null : clearSpot(t), grew = false; if (keptStill() && (moved || Math.hypot(t.x - was.x, t.y - was.y) > .5)) moved = false; else if (moved === false && makeRoom(t)) { grew = true; moved = null; }
  if (moved === false) { restore(s); S.note = { text: `There is no floor left to make ${inText(T(id))} bigger.` }; return drawAll(); }
  remember(`${cap1(inText(t))} with ${plural(t.cap, "chair")}`, s);
  S.note = { text: `${cap1(inText(t))} has ${plural(t.cap, "chair")}${moved ? `, and moved ${moved === DOOR && pose.V?.up ? "away from" : "clear of"} ${nameOf(moved)}` : ""}.${grew ? BIGGER : ""}` }; drawAll(grew ? { how: "travel" } : {});
};

/* ----- what is round the room ----- */
const thumb = (key) => {
  const L = LAYOUTS[key], k = 46 / RW0, ky = 25 / RH0;
  if (turned()) return `<svg class="up" width="34" height="42" viewBox="0 0 34 42" aria-hidden="true"><rect class="lr" x=".5" y=".5" width="33" height="41" rx="4"/>${Object.values(L.at).map(([x, y, s, sd]) => { const X = 33 - y * 32 / RH0, Y = 1 + x * 40 / RW0, h = sd === 1 ? 13 : 9; return s === "long" ? sd === 1 ? `<rect class="lf" x="${f2(X - 1)}" y="${f2(Y - h / 2)}" width="2" height="${h}" rx="1"/>` : `<rect class="lf" x="${f2(X - 5)}" y="${f2(Y - 1)}" width="10" height="2" rx="1"/>` : `<circle class="lf" cx="${f2(X)}" cy="${f2(Y)}" r="2.1"/>`; }).join("")}</svg>`;
  return `<svg width="48" height="27" viewBox="0 0 48 27" aria-hidden="true"><rect class="lr" x=".5" y=".5" width="47" height="26" rx="4"/>${Object.values(L.at).map(([x, y, s, sd]) => { const X = f2(1 + x * k), Y = f2(1 + y * ky); return s === "long" ? sd === 1 ? `<rect class="lf" x="${f2(X - 7)}" y="${f2(Y - 1)}" width="14" height="2" rx="1"/>` : `<rect class="lf" x="${f2(X - 1)}" y="${f2(Y - 3.6)}" width="2" height="7.2" rx="1"/>` : `<circle class="lf" cx="${X}" cy="${Y}" r="2.1"/>`; }).join("")}</svg>`;
};
const layoutBtns = () => roomsBtn() + Object.entries(LAYOUTS).map(([k, L]) => `<button class="lob" data-act="layout" data-k="${k}" aria-pressed="${S.layout === k && !S.house}" aria-label="${L.label}" title="${L.label}. Every table moves, and everybody keeps their chair">${thumb(k)}<span>${L.label}</span></button>`).join("");
const danceBtn = () => S.house ? "" : `<button class="btn" data-act="dance">${ico("dance")}${S.dance.on ? "Remove dance floor" : "Add a dance floor"}</button>`;
/* a phone has room for four buttons with whole names; the layouts come up as pictures */
const phoneTools = () => keptStill() ? `<div class="arr-ph"><p class="rf-t"><span>${esc(keptStill())}</span></p><div class="row"><button class="btn" data-act="layouts">${ico("arrange")}Layouts</button></div></div>` : `<div class="arr-ph"><div class="row"><button class="btn" data-act="add" data-k="round">${ico("plus")}Round table</button><button class="btn" data-act="add" data-k="long">${ico("plus")}Long table</button></div><div class="row">${danceBtn()}<button class="btn" data-act="layouts">${ico("arrange")}Layouts</button></div></div>`;
const layoutSheet = () => sheet("Layouts", roomRows() + Object.entries(LAYOUTS).map(([k, L]) => row("layout", `data-k="${k}"`, L.label, S.layout === k && !S.house ? "Now" : "", { now: S.layout === k && !S.house, pic: `<span class="pic lay">${thumb(k)}</span>` })).join(""), "Every table moves. Everybody keeps their chair");
const inspHTML = (t) => {
  const n = taken(t), ph = isPhone(), long = t.shape === "long";
  const half = (k, on, l) => `<button data-act="shape" data-k="${k}" aria-pressed="${on}"><span>${on ? ico("check") : ""}${l}</span></button>`, seg = `<span class="seg" role="group" aria-label="Shape">${half("round", !long, "Round")}${half("long", long, "Long")}</span>`;
  const turn = ph || long ? `<button class="btn" data-act="turn" aria-label="Turn ${esc(t.name)}" ${long ? "" : "disabled"}>${ico("rotate")}Turn</button>` : "" /* nobody turns a round table. It comes last, so Remove has one place */, rm = `<button class="btn" data-act="remove" aria-label="Remove ${esc(t.name)}">Remove</button>`;
  const nm = `<span class="nm-f">${nameField(t)}</span>`, x = `<button class="x" data-act="desel" aria-label="Done with ${esc(t.name)}">${ico("close")}</button>`, lk = keptStill(); // on a phone
  if (lk) return ph ? `<div class="insp" id="insp"><div class="row">${nm}${stepper(t)}${x}</div><div class="row"><p class="rf-t"><span>${esc(lk)}</span></p></div></div>` : `<div class="insp" id="insp">${nm}${stepper(t)}<span class="why-not">${esc(lk)}</span></div>${shutBtn(t.name)}`;
  return ph ? `<div class="insp" id="insp"><div class="row">${nm}${stepper(t)}${x}</div><div class="row">${seg}${turn}${rm}</div></div>` : `<div class="insp" id="insp">${nm}${stepper(t)}${seg}${rm}${turn}<span class="why-not">${n ? `${plural(n, "guest")} here` : ""}</span></div>${shutBtn(t.name)}`;
};
/* the dance floor is chosen like a table */
const danceInsp = () => { const x = `<button class="x" data-act="desel" aria-label="Done with the dance floor">${ico("close")}</button>`, nm = `<b class="nm-f nm-is">Dance floor</b>`; return isPhone() ? `<div class="insp" id="insp"><div class="row">${nm}${x}</div><div class="row">${danceBtn()}</div></div>` : `<div class="insp" id="insp">${nm}${danceBtn()}</div>${shutBtn("the dance floor")}`; };
/* what is chosen is let go at the right end of the bar, where an open table is closed as well */
const shutBtn = (name) => escBtn("desel", "Close", `Close ${esc(name)}`);
/* a button of the bar with Esc on it. While Find has the cursor Esc is Find's: the sign is faint, and the word stays where it is */
const escBtn = (act, word, label = "") => `<button class="btn" data-act="${act}" style="min-width:${Math.ceil(textW(word, 15)) + 70}px"${label ? ` aria-label="${label}"` : ""}>${esc(word)}<kbd aria-hidden="true">Esc</kbd></button>`;
const widest = [0, 0], steady = (k, l) => widest[k] = Math.max(widest[k], ...l.map(Math.ceil));
/* the way in and out of arranging is one place, at the end of the bar under the room, and one width */
const arrBtn = () => `<button class="btn arr1" data-act="arrange">${ico("arrange")}Arrange the room</button>`, doneBtn = () => S.going ? "" : `<button class="btn pri arr1" data-act="arrdone">${isPhone() ? "Done" : "Done arranging"}</button>`;
/* The left end of the bar is who is next and the button that seats them. It stands still, with the same Enter, whatever is open behind it. At a table that is open and has room for them it seats them there, and the suggestion comes after it. What else an open table adds comes after that */
/* Somebody has just been seated from the big button. For 450 ms it says so and seats nobody else: a second press in a hurry was the same press, and the next family was under the pointer already. One press every half second counts every time, with Enter too */
let sat1 = null; const justNow = () => !isPhone() && !!sat1 && performance.now() < sat1.till;
const didSeat = (l, t) => { if (isPhone()) return; clearTimeout(sat1?.off); const n = andList(names(l)), are1 = l.length > 1 ? "are" : "is", at = inText(t); sat1 = { l: [`${n} ${are1} at ${at}`, `${n} at ${at}`, `Seated at ${at}`, "Seated"], till: performance.now() + 450, off: setTimeout(() => { sat1 = null; if (S.view === "room") drawRoomChrome(); }, 450) }; };
const bigBtn = (act, words, o = ` style="min-width:${Math.ceil(textW(words.replace(/&#39;/g, "'").replace(/&amp;/g, "&"), 15, 600)) + KEYED}px"`) => `<button class="btn pri" data-act="${act}"${o}>${words}<kbd aria-hidden="true">Enter</kbd></button>`, leadW = () => steady(0, S.queue.map((h) => Math.min(280, textW(titleIn(HH[h]), 15, 600))));
/* in the smallest window of a computer the buttons need the room */
const removeWord = (t) => fitText([`Remove ${inText(t)}`, "Remove table"], innerWidth > 960 || innerWidth <= 900 ? 150 : 96);
/* With long names what stands at the left would push the rest out of the bar. The rest is Close, and from 1501 on the way into arranging beside it (room.css) */
const barLess = () => ($("#roomFoot").clientWidth || innerWidth) - textW("Close", 15) - 70 - (innerWidth > 1500 ? 187 : 0);
/* What the name and the button may take is the same with a table open and without: they leave room for the longest "Remove …" and for All names. When they need more than that, the way to bring others along gets shorter first. Then the button has half of what is left, or what the name leaves, and its words get shorter for that. Last of all the name ends in three dots.
     l: the words, the longest first.   w: how wide the button is for the others who wait.   more: what else stands beside the name.   150: Next up, and the gaps between them all with a table open and nothing said about it.   299: the same without one, and Arrange the room.   The other 144: All names, where the room is large enough for it (drawNames).   44: the edges of a button, and the gap before it */
const leadFits = (l, w, more) => {
  const wideOf1 = (s) => Math.ceil(textW(s, 15, 600)) + KEYED, all = Math.max(w, wideOf1(l[0])), name = Math.max(leadW(), Math.ceil(textW(titleIn(nowHH()), 15, 600))), full = $("#roomFoot").clientWidth || innerWidth, m = !S.open && mates(), least0 = full - 299 - (leadFits.bare ? 0 : 144), keys = S.open ? 0 : leadFits.keys?.() || 0, tight = !!m && textW(matesText(m, 280), 15) > least0 - keys - 44 - name - all + 1, least = least0 - (tight ? 0 : keys), spare = least - 44 - name - all + 1; let bring = m ? matesText(m, 280) : ""; if (bring && textW(bring, 15) > spare) bring = matesText(m, spare);
  const most = Math.min(barLess() - (keptStill() ? 0 : Math.max(...S.tables.map((t) => Math.ceil(textW(removeWord(t), 15))))) - 150, least - (bring && Math.floor(textW(bring, 15)) + 44)) - (more && textW(more, 15) + 12);
  if (name + all <= most) return { words: l[0], wide: all, name: `min-width:${leadW()}px`, bring }; const half = Math.max(most - name, most / 2), words = fitText(l, half - KEYED), wide = Math.max(Math.min(all, Math.floor(half)), wideOf1(words)), n = Math.max(64, Math.floor(most - wide)); return { words, wide, name: `min-width:${n}px;max-width:${n}px`, bring };
};
/* the two filters in the key: they are never pushed out of the bar, the words before them get shorter first. 46: the sign, and the gaps round it */
leadFits.keys = () => (findGuests("allergy").length ? textW("Allergy", 15) + 46 : 0) + (counts().waiting ? textW("No reply yet", 15) + 46 : 0);
const bringBtn = (words) => words && `<button class="btn" data-act="bring">${words}</button>`;
const leadHTML = (here) => { // here: they fit at the table that is open, and it isn't the suggested one
  const hh = nowHH(), ot = offerTable(), m = moreTable(), wide = () => steady(1, S.queue.map((h) => textW(seatAt(T(S.offer[h]) || ot, HH[h]), 15, 600) + KEYED)), two = (act, l, w = 0, more = "") => { const f = leadFits(l, w, more); return `<p class="rf-t"><span class="eyebrow">${movedFrom() ? "Moving" : "Next up"}</span><b style="${f.name}">${esc(titleIn(hh))}</b>${more && `<span>${more}</span>`}</p>` + (justNow() ? bigBtn(act, esc(f.words), ` style="min-width:${f.wide}px"`).replace('class="btn pri"', 'class="btn pri sat"').replace("</button>", `<i class="did" aria-hidden="true">${ico("check")}${esc(fitText(sat1.l, f.wide - 46, 15, 600))}</i></button>`) : bigBtn(act, esc(f.words), ` style="min-width:${f.wide}px"`)) + bringBtn(f.bring); };
  if (!hh) return nobody() ? `<p class="rf-t"><b>Nobody to seat yet</b></p>${NEXT.guests ? bigBtn("guests", "Add your guests") : ""}` : `<p class="rf-t done"><b>${ico("check")}${isPast() ? "Everybody had a seat" : "Everybody has a seat"}</b></p>${bigBtn("toprint", "Print the seating sign")}`;
  if (here) return two("seathere", [`${seatWho()} here`, "Seat here"], ot ? wide() : 0) + (m || ot ? `<button class="btn or" data-act="${m ? "addchair" : "roomkeep"}">${m ? `${addWord(m)} at ${esc(inText(m))}` : esc(seatAt(ot))}</button>` : "");
  if (m) return two("addchair", [`${addWord(m)} at ${inText(m)}`, addWord(m)]);
  if (!ot) return two("toseat", [`Seat ${them()}`, "Seat them"], 0, "No table has room yet");
  return two("roomkeep", [seatAt(ot), `Seat at ${inText(ot)}`], wide());
};
const roomFootHTML = () => {
  const ph = isPhone(), hh = nowHH(), ot = offerTable(), end = ph ? "" : arrBtn();
  if (S.going) {
    const g = S.going, t = T(g.id), n = g.moves.length, say = `<p class="rf-t two"><b>${n > 1 ? `Where the ${n} guests at ${esc(inText(t))} would go` : `Where ${esc(P[g.moves[0].pid].m)} would go`}</b><span>${esc(goText(g, ph ? innerWidth - 40 : ($("#roomFoot").clientWidth || innerWidth) - textW(`Keep ${inText(t)}`, 15) - 364))}</span></p>`, no = ph ? `<button class="btn" data-act="staygo">Keep ${esc(inText(t))}</button>` : escBtn("staygo", `Keep ${inText(t)}`), yes = `<button class="btn pri" data-act="moveout">Move them and remove it${ph ? "" : `<kbd aria-hidden="true">Enter</kbd>`}</button>`;
    return ph ? `<div class="arr-ph">${say}<div class="row">${no}${yes}</div></div>` : `${say}<div class="grp">${no}${yes}</div>`;
  }
  if (S.arrange) {
    const on = S.sel === "dance" ? danceInsp() : T(S.sel) ? inspHTML(T(S.sel)) : "";
    return (ph ? on || phoneTools() : `<div class="arr-w${on ? " one" : ""}">${on || `<div class="grp"><span class="lbl">Whole room</span>${layoutBtns()}</div>${danceBtn()}`}</div>${doneBtn()}`);
  }
  if (S.carry && ph && P[S.carry].guest) return `<p class="rf-t"><b>${esc(P[S.carry].n)}</b><span>Tap a table</span></p><button class="btn fit" data-act="namethem">Add their name</button><button class="btn fit" data-act="dropcarry">Cancel</button>`;
  if (S.carry) { const p = P[S.carry], t0 = tableOf(p.id), rub = !ph && t0 && clash(t0), by = rub && rub.includes(p.id) ? `Still beside ${P[rub.find((id) => id !== p.id)].m}` : ""; const up1 = !ph && byHand(), drag1 = S.open && !ph && hold0?.on, full = $("#roomFoot").clientWidth || innerWidth, stays = `Leave ${p.m} at ${inText(tableOf(p.id))}`, more1 = (p.guest ? textW("Add their name", 15) + 36 : 0) + textW("Beside…", 15) + textW("Not beside…", 15) + 72, asks0 = textW(`Where should ${p.m} sit?`, 15, 600) + tellW(p) + 44, out = textW(stays, 15) + 70 + more1 + asks0 <= full ? stays : "Cancel", left0 = full - asks0 - more1 - textW(out, 15) - 70, too = !ph && !S.open && bothOf(p.id), tooW = too ? textW(too.t, 13) + TELL : 0, both1 = tooW && left0 >= tooW + textW(`${press1()} a table`, 15), left = left0 - (both1 ? tooW : 0); const with1 = held?.wait && held.goal?.swap ? P[held.goal.t.seats[held.goal.i]] : null; if (with1) return `<p class="rf-t"><b>Swap with ${esc(with1.m)}</b><span>${esc(`${with1.m} goes to ${p.s} chair at ${inText(tableOf(p.id))}`)}</span></p><span class="grp"><button class="btn" data-act="byname">Beside…</button><button class="btn" data-act="notby">Not beside…</button>${escBtn("dropcarry", out)}</span>`; return `<p class="rf-t"><b>${drag1 ? `Let go on ${free(T(S.open)) ? "a free chair, or " : ""}a name to swap` : S.open ? free(T(S.open)) ? `${press1()} a free chair` : `${press1()} a name to swap` : `Where should ${esc(p.m)} sit?`}</b><span${by && !drag1 && !S.open ? ' class="warn"><i></i' : ""}>${drag1 ? `Or take ${esc(p.m)} to another table` : S.open ? free(T(S.open)) ? "Or a name, to swap with them" : ph || !tableOf(p.id) ? `They go to ${esc(p.s)} chair` : `Whoever you choose goes to ${esc(p.s)} chair at ${esc(inText(tableOf(p.id)))}` : ph ? hold0?.on ? "Let go over a table" : "Tap a table, or swap at a full one" : esc((up1 ? [by, farOff(p) && doorTable(p.id) && doorText(doorTable(p.id)).slice(0, -1), p.needs && needSaid(p)] : [...(by ? [`${by}. ${press1()} a table with a free chair, or somebody to swap with`, `${by}. ${press1()} a table with a free chair`, `${by}. ${press1()} a table`, by] : []), farOff(p) && doorTable(p.id) && `Wants to be near the door. ${doorText(doorTable(p.id)).slice(0, -1)}`, farOff(p) && doorTable(p.id) && doorText(doorTable(p.id)).slice(0, -1), p.needs && `${needSaid(p)}. ${press1()} a table, or somebody to swap with`, p.needs && needSaid(p), `${press1()} a table with a free chair, or a full one to swap there`, `${press1()} a table, or somebody to swap with`, `${press1()} a table`]).filter(Boolean).map((s) => ph ? s : s + ".").find((s) => textW(s, 15) <= left - (by ? 16 : 0)) || "")}</span>${ph || S.open ? "" : (both1 ? bothBtn(p.id) : "") + tellBtns(p)}</p>${ph ? "" : `<span class="grp">${p.guest ? `<button class="btn" data-act="namethem">Add their name</button>` : ""}<button class="btn" data-act="byname">Beside…</button><button class="btn" data-act="notby">Not beside…</button>`}${ph ? `<button class="btn" data-act="dropcarry">Cancel</button>` : `${escBtn("dropcarry", out)}</span>`}`; }
  if (S.show && !S.open) return ph ? `<p class="rf-t"><b>${needText(S.show).split(" ").slice(0, 2).join(" ")}</b><span>${needText(S.show).split(" ").slice(2).join(" ")}</span></p><button class="btn fit" data-act="neednames">See names</button><button class="btn fit" data-act="endshow">Close</button>` : /* in the place of who is next, at every size: with both, the key slid away from under the pointer */ `<p class="rf-t"><b>${needText(S.show)}</b></p><span class="lk2"><button class="link" data-act="endshow">Show everybody</button><button class="link" data-act="copynames">Copy the names</button></span>${legendHTML()}${end}`;
  const o = T(S.open);
  if (o) {
    const m = mates(), hi = S.hi && S.just !== S.hi && tableOf(S.hi) === o ? P[S.hi] : null, c = clash(o), warn = (s, or = "") => `<span class="warn" data-say="${esc(s)}" data-or="${esc(or)}"><i></i><span>${esc(s)}</span></span>`, rubs1 = c && warn(`${P[c[0]].n} and ${P[c[1]].m} are side by side`);
    if (ph) {
      const w = innerWidth - 226, here = hh && fits(o), odd = here && !m && !hi ? notBeside(o) : "", say = rubs1 || (odd ? warn(odd, "Not side by side") : "");
      const act = m ? `<button class="btn act" data-act="bring">${matesText(m, w)}</button>` : hi ? hi.guest ? `<button class="btn act" data-act="namethem">Add their name</button>` : `<button class="btn act" data-act="person" data-pid="${hi.id}">${esc(fitText([`Move ${hi.m}`, "Move"], w))}</button>` : here ? `<button class="btn act pri" data-act="seathere">${esc(fitText([`Seat ${them()} here`, "Seat them here"], w))}</button>` : "";
      return `${act && !say ? act : `<p class="rf-t"${say ? "" : " data-meals"}>${say || mealShort(o)}</p>`}<button class="btn fit" data-act="edittable" data-id="${esc(o.id)}" aria-label="Edit ${esc(o.name)}">Edit table</button><button class="btn fit" data-act="close" aria-label="Close ${esc(o.name)}">Close</button>`;
    }
    // with a guest chosen the bar is about the guest, in the same two places: who, and what a press does
    const one = hi || (m && P[S.just]), two = hi ? lookedAt() : [], all = two.length > 1, does = !one ? "" : all ? `<button class="btn" data-act="change" data-h="${houseOf(hi.id)}">${moveAll(two.length)}</button>` : m ? `<button class="btn" data-act="bring">${matesText(m, 280)}</button>` : hi.guest ? `<button class="btn" data-act="namethem">Add their name</button>` : `<button class="btn" data-act="person" data-pid="${hi.id}">${esc(fitText([`Move ${hi.m}`, "Move"], 280))}</button>`;
    // 196: Having a look, the gaps between them all, and the edges of the button
    const nm = !one ? "" : all ? andList(names(two)) : one.n, most = one && Math.floor(barLess() - textW(does.replace(/<[^>]+>/g, ""), 15) - (hi ? tellW(hi) : textW(removeWord(o), 15) + 28) - 196), lead = one ? `<p class="rf-t"><span class="eyebrow look">${hi ? "Having a look" : "Moved"}</span><b${textW(nm, 15, 600) > most ? ` style="max-width:${Math.max(64, most)}px"` : ""}>${esc(nm)}</b></p>${does}`
      : leadHTML(hh && fits(o) && !isUp(o));
    const odd = !one && hh ? notBeside(o) : "", tip = all ? "" : hi && !hi.guest ? free(o) ? `${press1()} a free chair to move ${esc(hi.m)} along` : "" : `${press1()} ${S.hi && free(o) ? `${esc(P[S.hi].m)} for another table, or a free chair to move along` : S.hi && tableOf(S.hi) === o ? `${esc(P[S.hi].m)} for another table` : `a name to move one guest${free(o) ? ", or a free chair to fill it" : ""}`}`;
    return `${lead}<p class="rf-t of1"><span class="meals">${rubs1 || (all ? "No reply yet" : hi ? whoIs(hi) : mealLine(o))}</span>${hi ? tellBtns(hi, all ? two : undefined) : c ? keptApart(o) : ""}</p>${hi || keptStill() ? "" : `<button class="link rm" data-act="removeopen">${esc(removeWord(o))}</button>`}<span class="hint${odd ? " say" : ""}">${odd ? warn(odd) : tip}</span>${escBtn("close", "Close", `Close ${esc(o.name)}`)}${end}`;
  }
  const arr = `<button class="btn fit" data-act="arrange">Arrange</button>`;
  const m = moreTable();
  if (ph) return arr + (!hh ? `<button class="btn pri" data-act="toprint">Print the sign</button>` : m ? `<button class="btn pri" data-act="addchair">${addWord(m)} at ${esc(inText(m))}</button>` : !ot ? `<button class="btn pri" data-act="toseat">Seat ${esc(them())}</button>` : `<button class="btn pri" data-act="roomkeep">${esc([`Seat ${them()} at ${inText(ot)}`, `Seat ${hh.people.length > 1 ? "them" : them()} at ${inText(ot)}`].find((s) => textW(s, 15, 600) < innerWidth - 154) || `Seat at ${inText(ot)}`)}</button>`);
  const why = !hh ? "" : m ? nearText(m) : ot ? onlyBack(ot) || crowdText(ot, hh.people) : "";
  return `${leadHTML()}${mates() ? hh ? "" : bringBtn(matesText(mates(), 280)) : why ? `<span class="rf-why"><span>${esc(why)}.</span></span>` : ""}${legendHTML()}${end}`;
};
const KEYED = 84; // a button's own edges, and the key that is drawn on it
let opened = false; // said until the first table has been opened, or the first guest moved
const roomHint = () => S.going && !(isPhone() && !S.arrange) ? "Nothing has moved yet" : S.arrange ? keptStill() ? esc(keptStill()) : S.sel ? press1() === "Tap" ? "Drag it, or change it below" : "Drag it, or use the arrow keys" : "Drag a table. Everybody keeps their chair" : opened || S.open || S.need ? "" : restHint();
const roomAside = () => {
  if (S.open) opened = true; const hint = roomHint().replace(/\. .+/, '<span class="tail">$&</span>'), ph = isPhone();
  if (S.arrange) return `${ph ? `<b class="arr-t">Arrange the room</b>` : ""}<span class="hint">${hint}</span>${ph ? S.going ? `<button class="btn" data-act="arrdone">Done</button>` : doneBtn() : ""}`;
  if (S.going && !ph) return `<span class="hint">${hint}</span>`;
  if (ph && P[S.carry] && tellsOf(P[S.carry]).length) return `<span class="ph-tells">${tellFoot(P[S.carry], "link")}</span>`; // somebody is in the hand, and the same two things can be told as beside their name at a computer
  if (ph && S.note?.once) return `<span class="hint">${esc(S.note.text)}</span>`;
  return `${hint ? `<span class="hint first">${hint}</span>` : ""}${S.need ? needLine() : guestLine()}`;
};
const drawRoomChrome = () => { const f = $("#roomFoot"); if (!f) return; const typing = document.activeElement?.matches?.("#roomFoot [data-rename]") && T(S.sel); f.classList.toggle("arr", S.arrange); if (typing && f.contains(document.activeElement) && f._t === S.sel) { const st = $(".stepper", f); if (st) st.outerHTML = stepper(typing); f._h = null; return; } f._t = S.sel;
  /* how many signs the key had room for before somebody pressed one of them. It keeps those and no more, so none of them slides away from under the pointer */
  const need = !!S.show && !S.open && !S.carry && !S.arrange && !isPhone(), l = $(".legend", f); if (need && !f._need) { const y = l?.getBoundingClientRect().top; f._keys = l ? [...l.children].filter((e) => e.getBoundingClientRect().top < y + 24).length : 0; } f._need = need;
  setHTML(f, roomFootHTML(), '.grp:not(.adds) .btn:not([data-act="remove"]), .btn:not([data-act="remove"])'); /* never Remove: somebody who goes on pressing would take the table away */ if (need && f._keys) [...$(".legend", f)?.children || []].forEach((e, i) => { e.style.display = i < f._keys ? "" : "none"; }); fitMeals(); };
const drawRoom = (o = {}) => {
  const v = $("#v-room");
  if (!$("#canvas")) v.innerHTML = `<div class="canvas" id="canvas"></div><div class="room-foot" id="roomFoot"></div>`;
  const id = S.open || $("#lens").dataset.id, back = o.how === "back", was = !back && id && (S.open ? $("#lens").dataset.id !== id : T(id)) && nowAt(id); drawRoomChrome(); drawStage(o); drawLens(was, o.hold, back); lookAhead();
};
const roomKeep = (s, b1, own) => {
  if (!S.queue.length || typeof s !== "string" && justNow()) return; const who = HH[S.queue[0]].people; settling(); /* the last ones are in their chairs at once, and this press counts */ const t = own || offerTable(); if (!t) return go("seat");
  // at a table that is open they are there already, in the colour of a suggestion. From the bar they go over from the button
  hold300(); const home = !own && isBack1(t, nowHH()), b0 = S.open === t.id ? null : typeof s === "string" && b1 || $('#roomFoot :is([data-act="roomkeep"], [data-act="addchair"])')?.getBoundingClientRect(), r = own ? withMore(own) : commitKeep(typeof s === "string" ? s : undefined); if (!r) return; didSeat(who, r.t); if (S.open && S.open !== r.t.id) S.open = null;
  if (home && S.queue.length) { drawAll(); return here(r.seats.map((i) => [r.t, i])); }
  if (calm || !b0?.width) return drawAll({ pop: { id: r.t.id, seats: r.seats } });
  const last = !S.queue.length; drawAll({ hold: { id: r.t.id, seats: r.seats } });
  const to = r.seats.map((i) => onStage(r.t, i)), r0 = to[0].r; const way = to.map((b, k) => [{ x: b0.left + b0.width / 2 + 16 * (k - (to.length - 1) / 2), y: b0.top + r0 + 1, r: r0, up: true }, b]); fly(way, 0, () => drawStage(), r.seats.map((i) => [r.t, i])); if (last && !S.open) lightUp(r.t, r.seats, flightTo(r.t, way[0]));
};
const seatHere = () => { const h = S.queue[0], t = T(S.open); if (!h || !fits(t) || justNow()) return; settling(); const s = snap(); S.offer[h] = t.id; S.mine[h] = true; roomKeep(s); };

/* ----- arranging ----- */
const setArrange = (on) => { keepName(); S.arrange = on; S.sel = S.open = S.carry = S.going = null; S.show = ""; S.renaming = false; if (on) S.note = null; if (S.view !== "room") return; drawAll();
  // on a phone the wall has to be out of the way before there is room for the first row
  if (on && isPhone()) comeUp($(".arr-ph > .row"), 0); };
/* where it would be if it were let go now, when that is not where it is held */
const ghost = (o, end) => {
  const e = $("#ghost"); if (!e) return; const V = pose.V, on = !!end && !!V && Math.hypot(end[0] - o.x, end[1] - o.y) * V.kx > 7;
  if (on) {
    const [x, y] = pt(end[0], end[1]).map((v, i) => v + (dr?.off[i] || 0)), tq = turnsOf({ rot: end[2] }), [w, h, r] = o.id ? outline({ ...o, rot: end[2] }, whole(tq))[0].map((v) => v * pose.s) : [(V.up ? o.h : o.w) * V.kx, (V.up ? o.w : o.h) * V.ky, 0], q = e.firstElementChild, first = !e.classList.contains("on");
    for (const [k, v] of Object.entries({ x: -w / 2, y: -h / 2, width: w, height: h, rx: r })) q.setAttribute(k, f2(v));
    if (first) e.style.transition = "none"; e.style.transform = `translate(${f2(x)}px,${f2(y)}px)${o.id && slant(tq) ? ` rotate(${f2(slant(tq) * 90)}deg)` : ""}`; if (first) { void e.getBoundingClientRect(); e.style.transition = ""; }
  }
  e.classList.toggle("on", on);
};
/* a table that goes to the next wall is carried there, over the others and by way of the corner, while they make way for it */
const carryRound = (t, was) => {
  const g = $(`#tables [data-id="${CSS.escape(t.id)}"]`), a = pose.at.get(t.id), B = pose.B; aloft = null; if (calm || !g || !was || !B) return; aloft = t.id;
  // at every moment all of it, chairs too, is inside the walls
  const turn = ((a.turns - was.k + 6) % 4 - 2) * Math.PI / 2, c = (a.turns - was.k) % 2 === 0 ? [(a.x + was.x) / 2, (a.y + was.y) / 2] : a.turns % 2 ? [a.x, was.y] : [was.x, a.y], [hx, hy] = a.turns % 2 ? [U.D / 2, longLen(t) / 2] : [longLen(t) / 2, U.D / 2], r = U.dr + 3, edge = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy], ...chairs(t, a.turns).flatMap(([x, y]) => [[x - r, y], [x + r, y], [x, y - r], [x, y + r]])];
  const way = soft((u, k) => {
    const v = 1 - u, C = Math.cos(-turn * v), N = Math.sin(-turn * v), z = a.s * (k && k < 1 ? 1.05 : 1), X = edge.map(([x, y]) => (x * C - y * N) * z), Y = edge.map(([x, y]) => (x * N + y * C) * z);
    return { transform: `translate(${f2(clamp(v * v * was.x + 2 * v * u * c[0] + u * u * a.x, B.x + 3 - Math.min(...X), B.x + B.w - 3 - Math.max(...X)))}px,${f2(clamp(v * v * was.y + 2 * v * u * c[1] + u * u * a.y, B.y + 3 - Math.min(...Y), B.y + B.h - 3 - Math.max(...Y)))}px)` };
  }, 24, gently);
  g.parentNode.append(g); g.classList.add("aloft"); pickedUp(g);
  anim(g, way, { duration: CARRY, easing: "linear" }).finished.then(() => 0, () => 0).then(() => { if (aloft !== t.id) return; aloft = null; g.classList.remove("aloft"); g._down = true; if (S.view === "room") drawStage(); });
};
const select = (id) => { if (S.sel === id) return; const i = $("#roomFoot [data-rename]"); if (i && document.activeElement !== i) keepName(); else if (i && !endRename(true)) endRename(false); S.sel = id; drawRoomChrome(); drawStage(); drawHead(); };
const TREES = ["Willow", "Beech", "Cedar", "Holly", "Maple", "Aspen", "Linden", "Pine", "Larch", "Juniper", "Poplar", "Sycamore"];
const addTable = (kind, cap = kind === "round" ? 8 : 10, label) => {
  if (still1()) return null;
  const used = new Set(S.tables.map((t) => plain(t.name))); let n = S.tables.length + 1; while (used.has("table " + n)) n++;
  let k = 1; while (T("n" + k)) k++;
  const s = snap(), t = { id: "n" + k, name: TREES.find((x) => !used.has(plain(x)) && !Object.values(P).some((p) => plain(p.n.split(" ")[0]) === plain(x))) || "Table " + n, cap, shape: kind, sides: 2, rot: kind === "long" ? stand() : 0, x: RW / 2, y: RH / 2, seats: Array(cap).fill(null), ...(S.house && S.tables.some((t) => t.no) && { no: Math.max(...S.tables.map((t) => t.no || 0)) + 1 }) };
  let ok = findSpot(t); if (!ok && kind === "long") { t.rot = 0; ok = findSpot(t); }
  let grew = false; if (!ok) { t.rot = kind === "long" ? stand() : 0; ok = makeRoom(t); grew = ok === 2; }
  if (!ok) { S.note = { text: S.house ? "There is no clear floor for another table in this room." : "There is no clear floor for another table. Move one, or take the dance floor out." }; drawHead(); return null; }
  remember(label || `Adding ${t.name}`, s); S.tables.push(t); S.layout = null; t.grew = grew; S.note = { text: `Added ${t.name}, with ${plural(cap, "chair")}.${grew ? BIGGER : ""}` };
  return t;
};
const add = (k) => { const t = addTable(k); if (!t) return; const grew = t.grew; delete t.grew; S.sel = t.id; twice = pressAt && { k, ...pressAt, till: performance.now() + (finger ? 300 : 700) }; drawAll(grew ? { how: "travel" } : {}); const i = !isPhone() && !(pressAt && finger) && $("#roomFoot [data-rename]"); if (i) { i.focus({ preventScroll: true }); i.select(); } /* its name comes next, and typing writes over the one it was given */ };
/* the button has given way to the new table's name by the time a second press arrives in the same place. It still means another table */
let twice = null, pressAt = null;
document.addEventListener("pointerdown", (e) => {
  const q = twice; twice = null; pressAt = { x: e.clientX, y: e.clientY }; if (!q || performance.now() > q.till || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 24 || !e.target.closest?.("#roomFoot") || e.target.closest("[data-act=add]")) return;
  const eat = (x) => { x.preventDefault(); x.stopPropagation(); }, l = ["mousedown", "click"]; eat(e); for (const n of l) addEventListener(n, eat, { capture: true, once: true }); setTimeout(() => l.forEach((n) => removeEventListener(n, eat, true)), 400); add(q.k);
}, true);
/* nothing has moved, not even by a pixel, since then */
/* the mark on a layout says how the room stands, whichever way it got there: a table added and taken away again leaves it as it was */
const layoutNow = () => { if (S.house) return; const s = snap(); let is = null; for (const k of Object.keys(LAYOUTS)) { applyLayout(k); const same = sameRoom(s); restore(s); if (same) { is = k; break; } } S.layout = is; };
const sameRoom = (s) => { const { tables, dance } = JSON.parse(s), near = (a, b) => Math.abs(a - b) < 1, is = new Map(tables.map((t) => [t.id, t])); return S.tables.every((t) => { const q = is.get(t.id); return q && near(t.x, q.x) && near(t.y, q.y) && t.shape === q.shape && (t.rot || 0) % 180 === (q.rot || 0) % 180 && t.cap === q.cap && t.sides === q.sides; }) && dance.on === S.dance.on && (!dance.on || (near(dance.x, S.dance.x) && near(dance.y, S.dance.y))); };
const setLayout = (k) => {
  if (still1()) return; const s = snap(), w = RW * RH, had = JSON.stringify(S.tables.map((t) => t.cap)), left = leaveHouse(), kept = applyLayout(k);
  const lost = S.tables.filter((t) => { bound(t); return clearSpot(t) === false && !makeRoom(t); }), grew = RW * RH > w && !left;
  if (lost.length || S.tables.some((t) => hits(t).length)) { restore(s); S.note = { text: `${LAYOUTS[k].label} would not fit with ${plural(S.tables.length, "table")} this size.` }; return drawAll(); }
  if (sameRoom(s)) { restore(s); S.layout = k; save(); if (!S.note?.text.startsWith(LAYOUTS[k].label)) S.note = { text: "The room is laid out like this now." }; return drawAll(); }
  remember(LAYOUTS[k].label, s); S.sel = null;
  S.note = { text: `${LAYOUTS[k].label}${left ? ", in a room of your own" : ""}. Everybody kept their chair${kept.length ? `, and ${andList(kept.map((id) => inText(T(id))))} stayed long to fit them` : had !== JSON.stringify(S.tables.map((t) => t.cap)) ? ", and empty chairs over 14 went" : ""}.${grew ? " The room is bigger now, to fit them all." : ""}` }; drawAll({ how: "travel" });
};
const setShape = (k) => {
  const t = T(S.sel); if (!t || t.shape === k || still1()) return; const s = snap();
  if (k === "round" && taken(t) > 14) { S.note = { text: `A round table holds 14 at most, and ${taken(t)} people sit at ${inText(t)}.` }; return drawHead(); }
  t.shape = k; t.rot = 0; if (k === "long") t.sides = t.id === "top" ? 1 : 2; trimTo(t, MAXC(t)); if (k === "long" && t.cap > MAXC(t)) t.sides = 2; if (k === "long" && t.sides === 2) t.rot = stand(); bound(t);
  if (clearSpot(t) === false && !makeRoom(t)) { restore(s); S.note = { text: "There is no clear floor for that shape." }; return drawAll(); }
  remember(`${cap1(inText(t))} ${k === "round" ? "round" : "long"}`, s); S.layout = null; S.note = { text: `${cap1(inText(t))} is ${k === "round" ? "round" : "a long table"} now.` }; drawAll();
};
/* a table with its back to a wall goes round the walls, to the next one that has room for it */
const nextWall = (t) => {
  const up = t.rot % 180, by = up ? Math.min(t.x, RW - t.x) : Math.min(t.y, RH - t.y), at = up ? (t.x < RW / 2 ? 3 : 1) : t.y < RH / 2 ? 0 : 2; if (t.sides !== 1 || by > BACK + 4) return null;
  const was = [t.x, t.y, t.rot, t.cap], long = (c) => 2 * reach0({ ...t, rot: 90, cap: c })[1] <= RH;
  for (const k of [1, 2, 3]) {
    const w = (at + k) % 4; if (w === 2 || (w % 2 && !long(t.cap))) continue; t.rot = w * 90; // never across the way in
    if (w % 2) { t.x = w === 1 ? RW : 0; t.y = RH / 2; const l = alongWall(t); if (l) return `${cap1(nameOf(t))} is along the ${sideWall()} now.${madeWay(l)}`; }
    else { t.x = RW / 2; t.y = 116; bound(t); const l = makeWay(t); if (l) return `${cap1(nameOf(t))} ${S.house ? "has the wall behind it" : "faces the door"} now.${madeWay(l)}`; }
    [t.x, t.y, t.rot] = was;
  }
  return null;
};
const turnTable = () => {
  const t = T(S.sel); if (!t || t.shape !== "long" || still1()) return; const s = snap(), from = pose.at.get(t.id), was = from && { x: from.x, y: from.y, k: from.turns }, round = nextWall(t); if (round) { remember(`Turning ${inText(t)}`, s); S.layout = null; S.note = { text: round }; aloft = calm ? null : t.id;
    // from one wall to the one across from it is the longest way, and it takes a little longer
    const [x, y] = pt(t.x, t.y); CARRY = was ? clamp(.6 * Math.hypot(x - was.x, y - was.y), 360, 600) : 360; drawAll(); return carryRound(t, was); }
  const rot0 = t.rot || 0, one = t.sides === 1, most = MAXC(t, "long", 90), fit = (r) => !(r % 180) || (taken(t) <= most && 2 * reach0({ ...t, rot: 90, cap: Math.min(t.cap, most) })[1] <= RH);
  // a quarter at a time. With chairs on both sides, half way round is the same table again
  const to = (one ? [90, 180, 270].map((d) => (rot0 + d) % 360) : slanted(t) ? [(rot0 + 90) % 180, 0, 90] : [rot0 % 180 ? 0 : stand()]).find(fit);
  if (to == null) { S.note = { text: `${cap1(inText(t))} is too long to stand that way.` }; return drawHead(); }
  t.rot = to; if (t.cap > MAXC(t)) trimTo(t, MAXC(t));
  bound(t); const way = hits(t).length ? makeWay(t) : [];
  if (!way && clearSpot(t) === false && !makeRoom(t)) { restore(s); S.note = { text: "There is no clear floor to turn it on." }; return drawAll(); }
  // by a wall, everybody on one side has their back to it
  if (one && !slanted(t)) t.rot = t.rot % 180 ? (Math.min(t.x, RW - t.x) < 200 ? (t.x < RW / 2 ? 270 : 90) : t.rot) : Math.min(t.y, RH - t.y) < 150 ? (t.y < RH / 2 ? 0 : 180) : t.rot;
  remember(`Turning ${inText(t)}`, s); S.layout = null; S.note = { text: `Turned ${inText(t)}.${madeWay(way || [])}` }; drawAll();
};
/* a table with people at it can go too. Everybody is found a chair first, and shown it before anything happens. People who came
   together stay together, neighbours go to one table for as long as it has room, and nobody is sent to the top table */
const rehome = (t) => {
  const l = t.seats.map((id, i) => id && { id, i }).filter(Boolean), us = [], done = new Set();
  l.forEach((q, k) => {
    if (done.has(q)) return; const g = groupOf(q.id), nx = l[k + 1];
    const u = g ? l.filter((x) => g.includes(x.id)) : nx && !groupOf(nx.id) && nx.i === q.i + 1 && !GROUP.size ? [q, nx] : [q];
    u.forEach((x) => done.add(x)); us.push(u);
  });
  const to = S.tables.filter((x) => x !== t && x.id !== "top").map((x) => ({ x, left: free(x), who: [] })), all = to.reduce((n, q) => n + q.left, 0); if (all < l.length) return { short: all };
  const give = (q, u) => { q.who.push(...u); q.left -= u.length; }, fill = (list) => list.filter((u) => { const q = to.filter((q) => q.left >= u.length).sort((a, b) => !!b.who.length - !!a.who.length || b.left - a.left)[0]; if (q) give(q, u); return !q; });
  const one = to.filter((q) => q.left >= l.length).sort((a, b) => seatsFor(b.x, l.length).together - seatsFor(a.x, l.length).together || a.left - b.left)[0];
  if (one) give(one, l); else fill(fill(us).flat().map((p) => [p]));
  const moves = []; for (const q of to) if (q.who.length) {
    const seats = seatsFor(q.x, q.who.length).seats, as = (who) => ({ ...q.x, seats: q.x.seats.map((s, i) => seats.includes(i) ? who[seats.indexOf(i)].id : s) }); let who = q.who;
    for (let k = 0; k < who.length && clash(as(who)); k++) who = [...who.slice(1), who[0]];
    who.forEach((p, k) => moves.push({ pid: p.id, from: p.i, id: q.x.id, seat: seats[k] }));
  }
  return { id: t.id, moves };
};
const goTo = (g) => [...new Set(g.moves.map((m) => m.id))].map((id) => [T(id), g.moves.filter((m) => m.id === id).length]).sort((a, b) => b[1] - a[1]);
/* the same on a phone, where there is no room for names on the floor: each table that takes somebody in, and who they are */
const goSheet = (g) => {
  const t = T(g.id), n = g.moves.length;
  sheet(`Remove ${inText(t)}`, goTo(g).map(([x, k]) => { const m = g.moves.filter((q) => q.id === x.id); return `<div class="bs-row flat"><span class="pic">${tableSVG(x, { s: x.shape === "long" ? 50 / longLen(x) : .3, off: m.map((q) => q.seat) })}</span><span class="tx"><b>${esc(x.name)}</b><span>${esc(andList(m.map((q) => P[q.pid].n)))}</span></span><span class="rt-tx num">${k}</span></div>`; }).join(""), n > 1 ? `Its ${n} guests would sit here instead.${goSay(g)}${goNext(g)}` : `${P[g.moves[0].pid].n} would sit here instead.${goNext(g)}`, { end: ACT.staygo, foot: `<button class="btn" data-act="closesheet">Keep ${esc(inText(t))}</button><button class="btn pri" data-act="moveout">Move them and remove it</button>` }); $("#sheet").dataset.going = g.id;
};
/* true when everybody who came together goes to one table, false when somebody doesn't, null when nobody did */
const goKept = (g) => { const l = g.moves.filter((m) => (groupOf(m.pid) || []).some((x) => x !== m.pid && g.moves.some((q) => q.pid === x))); return l.length ? l.every((m) => g.moves.every((q) => q.id === m.id || !groupOf(m.pid).includes(q.pid))) : null; };
const goSay = (g, short) => { const k = goKept(g); return k == null ? "" : k ? (short ? " Nobody is split up." : " Nobody who is invited together is split up.") : short ? " Some would be split up." : " Some who are invited together would be at different tables."; };
/* the household that is next may be offered another table once these have moved. It is tried out on a copy, and said before anything happens */
const goNext = (g) => {
  const h = S.queue[0], was = h && offerTable(h), real = S.tables; if (!was) return "";
  S.tables = real.filter((x) => x.id !== g.id).map((x) => ({ ...x, seats: x.seats.map((s, i) => s || g.moves.find((m) => m.id === x.id && m.seat === i)?.pid || null) }));
  const now = offerTable(h); S.tables = real; return !now ? ` That leaves no table with room for ${HH[h].short}.` : now.id !== was.id ? ` That leaves ${inText(now)} for ${HH[h].short}.` : "";
};
/* as much of it as there is room for */
const goText = (g, w) => {
  const l = goTo(g), many = l.length > 1 || g.moves.length > 1, a = many ? cap1(andList(l.map(([t, n]) => `${l.length > 1 ? n : "all"} to ${inText(t)}`))) + "." : `To ${inText(l[0][0])}.`, kept = many ? goSay(g) : "", brief = many ? goSay(g, true) : "", next = goNext(g);
  return [a + kept + next + " One Undo brings it all back.", a + kept + next, a + brief + next, a + kept, a + brief].find((s) => textW(s, isPhone() ? 13 : 15) <= w) || a;
};
/* the table goes, and they are on their new chairs in the same frame. Nobody walks: ten people on their way at once are a crowd in the middle of the room. The chairs they have now carry a light, and for as long
   as that is there so are their names, which stood there before the press, and the count of the tables that took them in keeps the colour it had */
const moveOut = () => {
  const g = S.going, t = g && T(g.id); if (!t) return; const n = g.moves.length, names = andList(goTo(g).map(([x]) => inText(x))), said = calm ? null : $("#tags").cloneNode(true), took = goTo(g).map(([x]) => x), hid = new Set($$("#tables .rt.hid").map((e) => e.dataset.id));
  remember(`Removing ${inText(t)}`);
  for (const m of g.moves) T(m.id).seats[m.seat] = m.pid;
  S.tables = S.tables.filter((x) => x !== t); S.sel = S.going = null; S.layout = null; if (S.look === t.id) S.look = null;
  S.note = { text: `${cap1(inText(t))} is gone. ${n > 1 ? `Its ${n} guests are` : `${P[g.moves[0].pid].n} is`} at ${names} now.` };
  drawAll(); if (calm) return; here(g.moves.map((m) => [T(m.id), m.seat])); const o = { duration: MS.lit, easing: "linear" };
  // the words under them come when the names have gone: whoever sits at the foot of a table has their name in that place
  for (const x of took) { const e = $(`#tables [data-id="${CSS.escape(x.id)}"]`), all = MS.lit + MS.new; anim($(".rt-cnt", e), [{ fill: "var(--accent-text)" }, { fill: "var(--accent-text)", offset: .4 }, {}], o); if (hid.has(x.id)) anim($(".rt-sub", e), [{ opacity: 0 }, { opacity: 0, offset: MS.lit / all }, {}], { duration: all, easing: "linear" }); }
  said.id = "tagsGo"; $("#tags").after(said); const end = () => said.remove(); anim(said, [{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0 }], o).finished.then(end, end);
};
const removeTable = (id = S.sel) => {
  const t = T(id); if (!t || still1()) return; if (id !== S.sel) S.renaming = false;
  if (taken(t)) {
    const g = rehome(t); if (g.short == null) { g.back = S.open === id; S.going = g; S.open = S.hi = null; S.note = null; drawAll(); if (isPhone()) goSheet(g); else if (keys) focusOn($('#roomFoot [data-act="moveout"]')); return; }
    S.note = { text: `${plural(taken(t), "guest")} ${taken(t) > 1 ? "sit" : "sits"} at ${inText(t)}, and the other tables have ${g.short ? plural(g.short, "free chair") : "no free chairs"}. Add a table first.` }; return drawHead();
  }
  remember(`Removing ${inText(t)}`); S.tables = S.tables.filter((x) => x !== t); S.sel = S.open = null; layoutNow(); if (S.look === t.id) S.look = null; S.note = { text: `Removed ${inText(t)}.` }; drawAll();
};
const toggleDance = () => {
  if (S.house) return;
  const s = snap(); S.dance.on = !S.dance.on;
  if (S.dance.on) { if (!S.dance.w) Object.assign(S.dance, LAYOUTS.rounds.dance); boundFloor(S.dance); if (clearSpot(S.dance) === false && !(growRoom() && clearSpot(S.dance) !== false)) { restore(s); S.note = { text: "There is no clear floor big enough for dancing." }; return drawAll(); } }
  if (S.arrange) S.sel = S.dance.on ? "dance" : null;
  remember(S.dance.on ? "Adding the dance floor" : "Removing the dance floor", s); S.note = { text: S.dance.on ? "Added the dance floor." : "Removed the dance floor." }; drawAll();
};

/* ----- hands on the stage: click a table, or drag it while arranging ----- */
let dr = null, justDragged = false;
/* the others where they would be if it were put down now */
const part = () => {
  if (!dr?.moved) return; const { o, at, x, y } = dr, xy = [o.x, o.y, o.rot], l = landing(o, x, y)?.l; let end = l && [o.x, o.y, o.rot || 0];
  // no way to stay just here: the nearest clear floor is where it would go
  if (!l) { [o.x, o.y] = xy; if (clearSpot(o) !== false) end = [o.x, o.y, o.rot || 0]; }
  [o.x, o.y] = xy; if (o.id) o.rot = xy[2]; ghost(o, end); dr.apart = !!l?.length; dr.el.classList.toggle("bad", !end); const sp = pose.V.up && spread(pose.V, pose.s, o.id);
  for (const [t, tx, ty] of at) if (t !== o) { const a = pose.at.get(t.id), [X, Y] = sp ? sp.get(t.id) : pt(t.x, t.y), g = $(`#tables [data-id="${CSS.escape(t.id)}"]`), far = Math.hypot(X - a.x, Y - a.y); if (far < .5) continue; a.x = X; a.y = Y; if (far > 260) { g.style.transition = `transform ${MS.far}ms var(--travel)`; setTimeout(() => { g.style.transition = ""; }, MS.far + 20); } g.style.transform = `translate(${f2(X)}px,${f2(Y)}px)`; lightIn($(".rt-glow", g), t, a, pose.V); }
};
const wireStage = () => {
  const sv = $("#stage");
  sv.addEventListener("pointerdown", (e) => {
    if (run) endRun();
    const quick = !S.arrange && !isPhone() && e.pointerType !== "touch" && !S.open && !S.carry && !S.going && !asked();
    if (!(S.arrange || quick) || S.going || S.view !== "room" || e.button || dr) return;
    const g = e.target.closest(".rt[data-id]"), dn = !quick && !S.house && e.target.closest("#dance"), o = g ? T(g.dataset.id) : dn ? S.dance : null;
    justDragged = false; if (!o || (quick && guestAt(e))) return;
    if (!quick) { e.preventDefault(); select(g ? o.id : "dance"); (g || dn).focus({ preventScroll: true, focusVisible: false }); }
    dr = { o, el: g || $("#dance"), x: o.x, y: o.y, rot: o.rot, px: e.clientX, py: e.clientY, moved: false, s: snap(), at: S.tables.map((t) => [t, t.x, t.y]), apart: false, t: 0, off: [0, 0], quick, stuck: !!keptStill() };
    if (g) { const a = pose.at.get(o.id), [x, y] = pt(o.x, o.y); dr.off = [a.x - x, a.y - y]; }
    if (!quick) sv.setPointerCapture(e.pointerId);
  });
  sv.addEventListener("pointerleave", () => showWho());
  sv.addEventListener("pointermove", (e) => {
    if (!dr) return showWho(e); const dx = e.clientX - dr.px, dy = e.clientY - dr.py;
    if (!dr.moved) { if (Math.hypot(dx, dy) < (dr.quick ? 7 : 4)) return; if (dr.stuck) { if (dr.stuck !== "said") { dr.stuck = "said"; still1(); } return; } if (dr.quick) { sv.setPointerCapture(e.pointerId); S.arrange = "held"; S.sel = dr.o.id; showWho(); drawStage(); } dr.moved = dragging = true; dr.el.classList.add("drag"); if (dr.o.id) { dr.el.parentNode.append(dr.el); pickedUp(dr.el); } }
    const [mx, my] = unpt(dx, dy), o = dr.o; o.x = dr.x + mx; o.y = dr.y + my;
    for (const [t, tx, ty] of dr.at) if (t !== o) { t.x = tx; t.y = ty; }
    const from = o.id && { ...pose.at.get(o.id) }, turned = o.id && lean(o, o.x, o.y, dr.rot); o.id ? bound(o) : boundFloor(o); drawGuides(settle(o)); if (turned) drawStage();
    const [x, y] = inWalls(o, pt(o.x, o.y).map((v, i) => v + dr.off[i])); if (o.id) { const a = pose.at.get(o.id); a.x = x; a.y = y; lightIn($(".rt-glow", dr.el), o, a, pose.V); hideWords(); } dr.el.style.transform = `translate(${f2(x)}px,${f2(y)}px)`; if (turned) catchUp(dr.el, from.x - x, from.y - y, o.rot % 180);
    // held over the others for a moment, they move over to show where it would go. Going past quickly disturbs nobody
    clearTimeout(dr.t); if (dr.apart || !hits(o).length) part(); else { ghost(o, null); dr.t = setTimeout(part, 90); }
  });
  const end = () => {
    if (!dr) return; const d = dr; dr = null; dragging = false; clearTimeout(d.t); d.el.classList.remove("drag", "bad"); drawGuides(); ghost(); if (d.stuck === "said") { justDragged = true; setTimeout(() => { justDragged = false; }, 30); } if (!d.moved) return; d.el._down = !!d.o.id; if (d.quick) { S.arrange = false; S.sel = null; }
    justDragged = true; setTimeout(() => { justDragged = false; }, 30);
    for (const [t, x, y] of d.at) if (t !== d.o) { t.x = x; t.y = y; }
    const say = putDown(d.o, d.x, d.y);
    if (!say) { restore(d.s); S.note = { text: "There is no clear floor there, so it went back." }; return drawAll(); }
    remember(`Moving ${nameOf(d.o)}`, d.s); S.layout = null; S.note = { text: say }; drawAll();
  };
  sv.addEventListener("pointerup", end); sv.addEventListener("pointercancel", () => cancelDrag());
  sv.addEventListener("click", (e) => {
    if (justDragged) return; const on = e.target === sv && document.elementFromPoint(e.clientX, e.clientY) || e.target, g = on.closest(".rt[data-id]"), d = on.closest(".dot");
    // in the room a name and its chair are the guest, and the rest of a table is the table
    const q = S.view === "room" && !isPhone() ? guestAt(e) : null; if (q && S.carry) return moveTo(q.t.id, q.i); if (q && !q.sug) return pickUp(q.id);
    if (g) return tapTable(g.dataset.id, d ? [...d.parentNode.children].indexOf(d) : S.carry || S.open || S.arrange || !T(g.dataset.id) ? undefined : chairAt(e, T(g.dataset.id)));
    if (S.view === "room") { if (S.arrange && !S.going) { if (!on.closest("#dance") && S.sel) select(null); } else if (S.carry) { if (!isPhone()) goHome(); /* a finger that missed has not changed its mind */ } else if (S.going) ACT.staygo(); else if (S.open) closeTable(); }
  });
};
/* puts back whatever is in the hand */
const cancelDrag = () => { if (!dr) return false; const d = dr; dr = null; dragging = false; clearTimeout(d.t); d.el.classList.remove("drag", "bad"); drawGuides(); ghost(); if (d.moved) { d.el._down = !!d.o.id; justDragged = true; setTimeout(() => { justDragged = false; }, 30); restore(d.s); if (d.quick) S.arrange = false; S.sel = d.quick ? null : d.o.id || "dance"; S.note = null; drawAll(); } return true; };
const tapTable = (id, seat) => {
  const t = T(id); if (!t) return; if (S.carry) return moveTo(id, seat);
  if (S.going && !isPhone()) return nameOver(id); // the plan stays, and who sits there is shown with the ones who would come
  if (S.view === "room") {
    if (S.arrange || S.open === id) return S.arrange ? select(id) : performance.now() - renamedAt > 400 && closeTable(); // a press that ends a name does no more than that
    openTable(id); if (seat == null || t.seats[seat] || isPhone()) return;
    return void setTimeout(() => { if (S.view !== "room" || S.open !== id || S.want || S.find || S.carry || S.hi || S.renaming || t.seats[seat] || $("#sheet")) return; const [act] = chairAct(t); act === "pick" ? pickSeat(id, seat) : act === "ask" && askSeat(id, seat); }, calm ? 0 : MS.way);
  }
  if (!S.queue.length) { if (isPhone()) { S.open = id; return go("room"); } S.look = S.look === id || id === "top" ? null : id; S.hi = null; return drawAll(); }
  if (t === kinTable()) return moreTable() && !S.look && !S.hi ? addChair() : tryAt(id); // full, and still where they belong: tried with the chairs it lacks
  if (fits(t)) {
    // on the card already: the second press seats them there, like the big button
    const p = S.pick, h = S.queue[0], own = seat != null && !t.seats[seat], here = t === offerTable() && !S.look && !S.hi; if (here && (!own || (p?.h === h && p.id === id && p.i === seat))) return keep();
    return own ? pickSeat(id, seat) : tryAt(id);
  }
  S.look = S.look === id ? null : id; S.hi = null; S.note = null; drawAll();
};
/* arrow keys: one run of presses is one step to undo */
let run = null;
const nudge = (dx, dy, big) => {
  const floor = S.sel === "dance", t = floor ? S.dance : T(S.sel); if (!t || still1()) return; if (run && run.id !== (t.id || "")) endRun(); if (!run) run = { s: snap(), id: t.id || "", x: t.x, y: t.y };
  const [mx, my] = pose.V?.up ? [dy, -dx] : [dx, dy], d = big ? 40 : 10; t.x += mx * d; t.y += my * d; floor ? boundFloor(t) : bound(t); S.layout = null;
  drawStage(); drawGuides(["x", "y"].map((ax) => [ax, S.tables.find((q) => q !== t && q[ax] === t[ax])]).filter((g) => g[1]));
  clearTimeout(run.t); run.t = setTimeout(endRun, 700);
};
const endRun = () => {
  if (!run) return; const r = run, t = r.id ? T(r.id) : S.dance; run = null; clearTimeout(r.t); drawGuides(); if (!t) return;
  const say = putDown(t, r.x, r.y); if (!say) { restore(r.s); S.note = { text: "There is no clear floor there, so it went back." }; return drawAll(); }
  remember(`Moving ${nameOf(t)}`, r.s); S.note = { text: say }; drawAll();
};
/* arrow keys go from table to table, the way they stand */
const roam = (dx, dy) => {
  const cur = T(document.activeElement?.dataset?.id) || T(S.open); if (pose.mode === "none") return;
  if (!cur) { $("#tables .rt")?.focus(); return; }
  const c = pose.at.get(cur.id); let best = null, bd = 1e9;
  for (const t of S.tables) { if (t === cur) continue; const q = pose.at.get(t.id), a = (q.x - c.x) * dx + (q.y - c.y) * dy, b = Math.abs((q.x - c.x) * dy) + Math.abs((q.y - c.y) * dx); if (a > 10 && a + b * 1.6 < bd) { bd = a + b * 1.6; best = t; } }
  if (!best) return; if (S.open && S.view === "room") openTable(best.id); $(`#tables [data-id="${CSS.escape(best.id)}"]`)?.focus();
};
