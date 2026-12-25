/* ===== 5. the run sheet, A4 =====
   The wedding day hour by hour, on paper, for whoever looks after it. It is two papers in one. Lying it is folded once in the middle and goes into a handbag: in front, on the right half, stands the day, and on the back whom to call, who can't
   eat what and who sits where. Standing it hangs on the wall where everybody gets ready, and has the day alone, as large as it can be.
   It is the sister of the sign, with the same names, sprays and letters: "Follow the leaf, Aoife. Those are yours." It is the leaf of the table she sits at herself, so on the back it leads her to her own chair.
   What is on it comes from the rules of the run sheet, sheetOf(W, id), and from nowhere else: no amount of money is in there, and no guest's number or address.
   kit: the functions of print.js, by the names they have there. What comes back is what print.js needs of every paper: its pages, what it is called, and what is said about it */
const runSheet = (kit) => {
const { paper, crown, wideOf, fitName, inLines, treeOf, inFigures, isWide, SPRAY, INK, SOFT, PALE, PT } = kit, RUN = CORE.rules.run, HAIR = "#c5dacd", DEEP = "#1c4a361c";
const LEAST = 9.5 * PT, SMALL = .84, RITE = 1.3, NIB = 2.05; // LEAST: no letter in the handbag gets smaller, because one reads it at arm's length, in a dim church. SMALL: what stands beside or under a line, so much of its size. The ceremony is the one line that stands out: its hour is RITE as large, and the word is written with the pen of the two names, NIB as large

/* ----- whose it is ----- */
/* undefined: whoever has it, or else whoever looks after the most. null: nobody in particular, so there is no leaf on it and no line about one */
let whose, seen = [], turned = 0; const day = () => RUN.of(CORE.W), all = (W) => W.people.households.flatMap((h) => h.people);
const people = () => {
  const W = day(), D = RUN.dayOf(W), l = new Map(D.given.map((g) => [g.id, { id: g.id, name: g.name, n: 0, has: 1 }])); for (const x of D.list) for (const p of x.who) if (!p.out) { const q = l.get(p.id) || { id: p.id, name: p.name, n: 0, has: 0 }; q.n++; l.set(p.id, q); }
  const by = new Map(all(W).map((p) => [p.id, p.first])); return [...l.values()].map((p) => ({ ...p, first: by.get(p.id) || p.name.trim().split(/\s+/)[0] })).sort((a, b) => b.has - a.has || b.n - a.n);
};
const forWhom = () => { const l = people(); return whose === null ? null : l.find((p) => p.id === whose) || l[0] || null; };
/* the same for as long as nothing it is made of has changed. Print lays a paper out again when its key is another one */
const rev = () => { const W = CORE.W, now = [W.day, W.people, W.money, W.room, W.run]; if (now.some((x, i) => x !== seen[i])) { seen = now; turned++; } return turned; }, key = () => (RUN ? `r${rev()}.${whose === null ? 0 : whose || ""}` : "");
/* what the rules say one may have. to: whose it is, by the name it has there. leaf and seat: where they sit themselves */
const sheet = () => {
  const W = day(), me = forWhom(), id = me?.id || "nobody", s = RUN.sheetOf({ ...W, run: { ...W.run, given: [{ id, name: me?.name || "Nobody", on: W.day.today }] } }, id), D = RUN.dayOf(W), t = me && W.room.tables.find((q) => q.seats.includes(id)), eats = new Map([...all(W), ...W.people.us.map((p, i) => ({ id: D.food.find((q) => !all(W).some((o) => o.id === q.id))?.id || `us${i}`, ...p }))].map((p) => [p.id, p]));
  return { ...s, to: me && { ...me, short: s.to.name }, asks: D.asks, leaf: t ? treeOf(t) : "elm", seat: t && [t.name, (D.tables.find((q) => q.id === t.id)?.ids || []).indexOf(id)], food: s.food.map((p, i) => ({ ...p, says: saysOf(eats.get(D.food[i]?.id), p) })), needs: (s.needs || []).map((p) => ({ ...p, says: cap1(p.needs) })), tables: W.room.tables.some((q) => q.seats.some((k) => k && !COUPLE.includes(k))) ? s.tables.map((q) => ({ ...q, leaf: treeOf(W.room.tables.find((k) => k.name === q.name) || { id: "", name: q.name }) })) : [] };
};
/* "Nut allergy, vegetarian". An allergy is always said with that word */
const saysOf = (p, q) => { const al = p?.allergy || (q.allergy ? q.eats : ""), more = p ? p.diet : q.allergy ? "" : q.eats, a = al && (kit.allergySays(al) || (allergy(al), IN_FULL[al] === ALLERGY[al] && !/allerg|coeliac/i.test(ALLERGY[al]) ? `${ALLERGY[al].replace(/([^su])s$/i, "$1")} allergy` : IN_FULL[al])); return a && more ? `${a}, ${low1(more)}` : a || cap1(more || ""); };

/* ----- the day, line by line ----- */
/* the hour in two halves, so that all of them hang from their colon; what it is; and at the right who looks after it, or whom one rings about it. A supplier's number stands there once, and never beside somebody else's name. late: the evening begins */
const linesOf = (s, list) => {
  let half = ""; const rung = new Set(); return list.map((x) => {
    const [h, m] = RUN.clock(x.at).split(":"), ap = Math.floor(x.at / 720) % 2 ? "pm" : "am", say = ap !== half, mine = x.mine && !!s.to, l = x.who.filter((n) => !mine || n !== s.to.short), who = l.length > 3 ? `${l.slice(0, 2).join(", ")} and ${l.length - 2} more` : andList(l), firm = x.call && (mine || !who) ? x.call : null, n = x.n && !/\d/.test(x.what) ? x.n : 0, fresh = firm && !rung.has(firm.phone); half = ap; if (firm) rung.add(firm.phone);
    return { h, m: ":" + m, ap: say ? ap : "", what: x.id === "dinner" && n ? `${x.what} for ${n}` : x.id === "evening" && n ? `${x.what}, ${n} more` : x.what, side: firm ? [[firm.who, "i"], ...(fresh ? [[firm.phone, "s"]] : [])] : who ? [[mine ? `with ${who}` : who, "i"]] : [], sub: [firm && who && `with ${who}`, x.where, x.note].filter(Boolean), mine, rite: x.id === "ceremony", late: x.id === "evening" };
  });
};
/* Those lines in letters u high, on a paper w wide: where everything stands, and how high each of them is without any air. o.phone: with the numbers. Nothing is put on the page here */
const setDay = (l, w, u, o) => {
  const small = SMALL * u, half = (o.phone ? SMALL : .74) * u, big = (r) => (r.rite ? RITE * u : u), HL = Math.max(...l.map((r) => wideOf(r.h, big(r), r.rite ? "b" : "s"))), HR = Math.max(...l.map((r) => wideOf(r.m, big(r), r.rite ? "b" : "s") + (r.ap ? .2 * u + wideOf(r.ap, half) : 0))), X = HL + HR + .75 * u, room = w - X, long = (q) => q.reduce((n, p) => n + p.w, (q.length - 1) * .5 * u);
  const rows = l.map((r) => {
    let z = big(r), best = null, f = r.rite ? "b" : r.mine || o.bold ? "s" : "r"; const own = room - (r.mine ? 2.3 * u : 0), side = r.side.filter((q) => o.phone || q[1] === "i").map(([t, f]) => ({ t, f, w: wideOf(t, small, f) })), nib = (x) => { const k = r.rite ? Math.min(NIB, x / wideOf(r.what, u, "p") * .999) : 0; return k >= 1.6 ? k : 0; }, beside = nib(own - (side.length ? long(side) + u : 0)), pen = beside || nib(own); // the pen gets a little finer where somebody stands beside it, or they stand under it, before the word is written like the others
    if (pen) { best = { way: beside && side.length ? [side] : [], t: [r.what], n: 1 }; z = pen * u; f = "p"; }
    else for (const way of side.length > 1 ? [[side], side.map((q) => [q])] : side.length ? [[side]] : [[]]) { const sw = Math.max(0, ...way.map(long)), max = own - (sw && sw + 1.1 * u); if (max < room * .36) continue; const t = inLines(r.what, z, f, max), n = Math.max(t.length, way.length); if (t.every((q) => wideOf(q, z, f) <= max * 1.001) && (!best || n < best.n)) best = { way, t, n }; }
    const under = best && (!pen || beside) ? [] : long(side) <= room ? [side] : side.flatMap((q) => cutIn(q.t, small, q.f, room).map((t) => [{ t, f: q.f, w: wideOf(t, small, q.f) }])); if (!best) { const t = inLines(r.what, z, f, own); z *= Math.min(1, own / Math.max(...t.map((q) => wideOf(q, z, f)))); best = { way: [], t, n: t.length }; } // no room beside it: then it stands under it
    const sub = [...under, ...r.sub.flatMap((s) => inLines(s, small, "i", room)).map((t) => [{ t, f: "i", w: wideOf(t, small, "i") }])]; return { ...r, ...best, z, f, sub, zh: big(r), rise: (pen ? .8 : .92) * z, lead: 1.12 * z, high: (pen ? (sub.length ? 1.28 : 1.22) : 1.22) * z + (best.n - 1) * 1.12 * z + sub.length * 1.18 * small };
  });
  return { rows, u, X, HL, small, half, long, room, high: rows.reduce((n, r) => n + r.high, 0), airs: rows.reduce((n, r, i) => n + 1 + (r.rite ? (i ? 1.5 : .7) : r.late && i ? 1.1 : 0), 0) };
};
/* As large as the letters can be there. Air goes first: down to a tenth of a line between two of them (o.air), and only then do the letters get smaller. null: it doesn't fit, not even in the smallest */
const fitDay = (l, w, h, most, least, o) => {
  const at = (u) => { const d = setDay(l, w, u, o); return d.high + d.airs * (o.air || .1) * u <= h ? d : null; }; let u = most, d = null; for (; u >= least - 1e-6 && !(d = at(u)); u -= .5 * PT); if (!d) return at(least); for (let k = 1, q; k < 5 && u + .1 * PT * k <= most + 1e-6 && (q = at(u + .1 * PT * k)); k++) d = q; return d;
};
/* the hairlines between them, all at once. Toward both ends they get paler until they are gone, so it is no table */
const hairs = (pg, x1, x2, ys) => { const n = 8, d = 14 / n, k = (v) => v.toFixed(2), bit = (a, b) => ys.map((y) => `M${k(a)} ${k(y)}L${k(b)} ${k(y)}`).join(""); if (!ys.length) return; pg.shape(bit(x1 + 14, x2 - 14), 0, HAIR, .24); for (let i = 0; i < n; i++) pg.shape(bit(x1 + i * d, x1 + (i + 1) * d) + bit(x2 - i * d, x2 - (i + 1) * d), 0, HAIR + Math.round(255 * (i + .5) / n).toString(16).padStart(2, "0"), .24); };
/* The leaf is what the sheet is about, so it is a little deeper than on the sign: the blades of it once more over it, in the ink of the words, so thin that every vein stays */
const deepen = (pg, k) => { const q = pg.it.at(-1), { list, box } = kit.leafArt(k, true); for (const [d, f, , st] of list) if (f && !st) pg.it.push({ d: d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${(q.x + (x - box[0]) * q.s).toFixed(2)} ${(q.y + (y - box[1]) * q.s).toFixed(2)}`), fill: DEEP }); };
/* and there it stands: x and y the top left of its place, h how high that is */
const putDay = (pg, d, x, y, w, h, s, o = {}) => {
  const { rows, u, X, HL, small, half, long, room } = d, air = Math.min((h - d.high) / d.airs, 1.25 * u), lines = []; let v = y + Math.max(0, h - d.high - air * d.airs) * .3;
  const say = (q, xx, yy, k = 1) => { for (const p of q) { pg.text(p.t, xx, yy, small * k, p.f, { c: p.f === "s" ? INK : SOFT }); xx += p.w * k + .5 * u * k; } };
  rows.forEach((r, i) => {
    const more = i ? (r.rite ? .8 : r.late ? 1.1 : 0) * air : 0; if (i) lines.push(v + more * .4); v += more; const by = v + air / 2 + r.rise, f = r.rite ? "b" : "s"; pg.text(r.h + r.m, x + HL - wideOf(r.h, r.zh, f), by, r.zh, f); if (r.ap) pg.text(r.ap, x + HL + wideOf(r.m, r.zh, f) + .2 * u, by, half, "r", { c: SOFT });
    r.t.forEach((t, j) => pg.text(t, x + X - (r.f === "p" ? .09 * r.z : 0), by + j * r.lead, r.z, r.f)); if (r.mine) { const lx = x + X + wideOf(r.t.at(-1), r.z, r.f) + 1.25 * u, ly = by + (r.t.length - 1) * r.lead + .23 * u; pg.leaf(s.leaf, lx, ly, 1.7 * u, 1.05 * u, true); deepen(pg, s.leaf); if (o.tick) pg.dot(x - 4.4, by - .3 * u, .34 * u, "#ffffff", PALE, .24); }
    r.way.forEach((q, j) => say(q, x + w - long(q), by + j * r.lead)); r.sub.forEach((q, j) => say(q, x + X, by + (r.f === "p" ? .28 * r.z : 0) + (r.n - 1) * r.lead + (j + 1) * 1.18 * small, Math.min(1, room / Math.max(.1, long(q)))));
    v += r.high + air + (r.rite ? .7 * air : 0);
  });
  hairs(pg, x, x + w, lines); return v;
};
/* a long day in n parts, one for each page: about as high as each other, and where it can be, before the ceremony or where nothing happens for a while */
const inParts = (s, n, w, o) => {
  const l = s.list, H = setDay(linesOf(s, l), w, 11 * PT, o).rows.map((r) => r.high + 2), sum = H.reduce((a, b) => a + b, 0), cuts = [0]; for (let k = 1; k < n; k++) { let best = cuts.at(-1) + 1, least = 1e9, v = 0; l.forEach((x, i) => { if (i > cuts.at(-1)) { const c = Math.abs(v / sum - k / n) * 6 - Math.min(150, x.at - l[i - 1].at) / 300 - (x.id === "ceremony" ? .3 : 0); if (c < least) { least = c; best = i; } } v += H[i]; }); cuts.push(Math.min(best, l.length - 1)); }
  return cuts.map((c, i) => l.slice(c, cuts[i + 1])).filter((q) => q.length);
};

/* ----- the back: whom to call, who can't eat what, who sits where ----- */
const pen = (pg, t, x, y) => pg.text(t, x, y, 18 * PT, "p");
/* whom to call: what they are there for, and the number. Who it is stands beside that, or where one of them has no room for it, under it with all of them */
const callsIn = (s, w, u) => {
  const it = Math.max(LEAST, .92 * u), l = s.calls.map((c) => { const p = wideOf(c.phone, u, "s"); return { ...c, a: wideOf(c.name, u), b: wideOf(c.who, it, "i"), c: p, n: cutIn(c.name, u, "r", w - p - .8 * u), l: cutIn(c.who, it, "i", w) }; }), one = l.every((c) => c.a + c.b + c.c + 1.9 * u <= w), airy = w > 100, high = (c) => (one ? 1.42 : 1.48 + 1.14 * (c.l.length + c.n.length - 1)) * u + (airy ? .3 * u : 0);
  return { high: l.reduce((n, c) => n + high(c), 0) - .3 * u, draw: (pg, x, y) => { const lines = []; let v = y; l.forEach((c, i) => { if (i) lines.push(v - .2 * u); const yy = v + .95 * u; (one ? [c.name] : c.n).forEach((t, j) => pg.text(t, x, yy + 1.14 * u * j, u)); pg.text(c.phone, x + w, yy, u, "s", { at: "e" }); if (one) pg.text(c.who, x + c.a + .7 * u, yy, it, "i", { c: SOFT }); else c.l.forEach((t, j) => pg.text(t, x, yy + 1.14 * u * (j + c.n.length), it, "i", { c: SOFT })); v += high(c); }); if (airy) hairs(pg, x, x + w, lines); } };
};
/* what somebody needs: who and at which table, and under it "A seat near the door". They stand beside each other, c in a row */
const needsIn = (s, w, u, c = 2) => {
  const it = Math.max(LEAST, .92 * u), gap = 8, cw = (w - gap * (c - 1)) / c, l = s.needs.map((p) => ({ n: p.name, m: p.table ? `, ${p.table}` : s.tables.length ? ", no table yet" : "", l: cutIn(p.says, it, "i", cw) })), rows = Array.from({ length: Math.ceil(l.length / c) }, (_, i) => l.slice(i * c, (i + 1) * c)), high = (r) => (1.62 + 1.14 * Math.max(...r.map((p) => p.l.length))) * u;
  return { high: rows.reduce((n, r) => n + high(r), 0) - .5 * u, draw: (pg, x, y) => { let v = y; for (const r of rows) { r.forEach((p, i) => { const xx = x + i * (cw + gap), n = wideOf(p.n, u), k = Math.min(1, cw / (n + wideOf(p.m || " ", u))); pg.text(p.n, xx, v + .95 * u, u * k); if (p.m) pg.text(p.m, xx + n * k, v + .95 * u, u * k, "r", { c: SOFT }); p.l.forEach((t, j) => pg.text(t, xx, v + (.95 + 1.14 * (j + 1)) * u, it, "i", { c: SOFT })); }); v += high(r); } } };
};
/* who can't eat what: allergies first, and each thing is said once, with everybody it is true of beside it. c: in so many columns */
const foodIn = (s, w, u, c = 1) => {
  const by = new Map(); for (const p of [...s.food].sort((a, b) => b.allergy - a.allergy)) { if (!by.has(p.says)) by.set(p.says, []); by.get(p.says).push([p.name, p.table || (s.tables.length ? "no table yet" : ""), p.allergy]); } const gap = 8, cw = (w - gap * (c - 1)) / c, f = (g) => (g[1][0][2] ? "s" : "r"), groups = [...by], A = Math.min(.46 * cw, Math.max(...groups.map((g) => wideOf(g[0], u, f(g))))) + .8 * u, lh = 1.32 * u;
  const airy = c === 1 && w > 100, gapOf = (airy ? .5 : .22) * u, rows = groups.flatMap((g) => { const t = cutIn(g[0], u, f(g), A - .7 * u), who = g[1].flatMap(([n, m]) => (m && wideOf(`${n}, ${m}`, u) * .985 > cw - A ? [...cutIn(n + ",", u, "r", cw - A).map((t) => [t, ""]), ["", m]] : [[n, m && ", " + m]])); return Array.from({ length: Math.max(t.length, who.length) }, (_, i) => ({ t: t[i] || "", f: f(g), p: who[i], top: !i, say: t[0] })); }), each = Math.ceil(rows.length / c), cols = Array.from({ length: c }, (_, i) => rows.slice(i * each, (i + 1) * each));
  const tall = (q) => q.reduce((n, r, i) => n + lh + (i && r.top ? gapOf : 0), 0); return { high: Math.max(...cols.map(tall)) - .3 * u, tight: groups.some((g) => g[1].some(([n, m]) => wideOf(m ? `${n}, ${m}` : n, u) * .99 > cw - A)), draw: (pg, x, y) => cols.forEach((q, j) => { let v = y; const xx = x + j * (cw + gap), lines = []; q.forEach((r, i) => { if (i && r.top) { v += gapOf; if (airy) lines.push(v - .1 * u); } const t = r.t || (!i ? r.say : ""); if (t) pg.text(t, xx, v + .95 * u, u * Math.min(1, (A - .6 * u) / wideOf(t, u, r.f)), r.f); if (r.p) { const [a, m] = r.p, n = a ? wideOf(a, u) : 0, k = Math.min(1, (cw - A) / wideOf(a + m, u)); if (a) pg.text(a, xx + A, v + .95 * u, u * k); if (m) pg.text(m, xx + A + n * k, v + .95 * u, u * k, "r", { c: SOFT }); } v += lh; }); hairs(pg, x, x + w, lines); }) };
};
/* who sits where, in c columns: each table with its leaf, and whoever sits there one under the other. The columns are as even as they can be, and no table is cut in two. Only a very long name goes over two lines. Where any other would have to, there are too many columns: null, unless o.cut allows it. o.h: how high it may be. o.tight: with less air. o.more: the second half of the columns may be so much higher */
/* the tables in c columns that are about as high as each other: the highest first, each into the lowest column, and then one goes over or two change places for as long as that makes the highest column lower */
const packIn = (l, c) => {
  const col = Array(c).fill(0), at = []; [...l.keys()].sort((a, b) => l[b].high - l[a].high).forEach((i) => { at[i] = col.indexOf(Math.min(...col)); col[at[i]] += l[i].high; });
  for (let n = 0; n < 80; n++) { const top = col.indexOf(Math.max(...col)); let best = col[top] - .05, go = null; l.forEach((t, i) => { if (at[i] === top) for (let k = 0; k < c; k++) if (k !== top) for (const j of [-1, ...l.keys()]) if (j < 0 || at[j] === k) { const d = t.high - (j < 0 ? 0 : l[j].high), m = Math.max(col[top] - d, col[k] + d); if (d > 0 && m < best) { best = m; go = [i, k, j, d]; } } }); if (!go) break; const [i, k, j, d] = go; at[i] = k; if (j >= 0) at[j] = top; col[top] -= d; col[k] += d; }
  return Array.from({ length: c }, (_, k) => l.filter((_, i) => at[i] === k)).filter((q) => q.length).sort((a, b) => l.indexOf(a[0]) - l.indexOf(b[0]));
};
/* a name over as many lines as it needs. A word that is wider than all of the room is cut, with a hyphen */
const chop = (w, z, f, max) => { if (wideOf(w.trim(), z, f) <= max) return [w]; const o = []; let t = ""; for (const c of w) { if (t && wideOf(t + c + "-", z, f) > max) { o.push(t + "-"); t = ""; } t += c; } return [...o, t]; };
const cutIn = (s, z, f, max) => s.split(/(?<=[\s-])/).flatMap((w) => chop(w, z, f, max)).reduce((l, w) => { const t = (l.at(-1) || "") + w; if (l.length && wideOf(t.trim(), z, f) <= max) l[l.length - 1] = t; else l.push(w); return l; }, []).map((t) => t.trim());
const seatsIn = (s, c, w, u, o = {}) => {
  const { more = 0, gap = 4.5, tight } = o, cw = (w - gap * (c - 1)) / c, A = 1.7 * u, room = cw - A, lh = (tight ? 1.15 : 1.22) * u, one = tight ? 1.4 : 1.5, air = (tight ? .75 : 1.05) * u; if ((s.tables.reduce((n, t) => n + t.who.length * lh + one * u + air, 0)) / c > o.h + more / 2 + air) return null; // not even with every name in one line
  const l = s.tables.map((t) => { const who = t.who.map((n) => cutIn(n, u, "r", room)), top = cutIn(t.name, 1.08 * u, "s", room); return { ...t, who, top, high: (one + (top.length - 1) * 1.16) * u + who.flat().length * lh + air }; }), all = l.flatMap((t) => t.who);
  if (l.reduce((n, t) => n + t.high, 0) / c > o.h + more / 2 + air || !o.cut && all.some((n) => (n.length > 1 ? wideOf(n.join(" "), 1) < 7 : 0) || n.some((q) => wideOf(q, u) > room * 1.04))) return null;
  const cut = (most) => { const o = [[]]; let v = 0; for (const t of l) { if (v && v + t.high > most + (o.length > c / 2 ? more : 0)) { o.push([]); v = 0; } o.at(-1).push(t); v += t.high; } return o; }; let a = Math.max(...l.map((t) => t.high)), b = l.reduce((n, t) => n + t.high, 0); while (b - a > .2) { const m = (a + b) / 2; if (cut(m).length > c) a = m; else b = m; } let cols = cut(b); if (!more) { const q = packIn(l, c), h = Math.max(...q.map((o) => o.reduce((n, t) => n + t.high, 0))); if (h < b * .96) { cols = q; b = h; } } const word = (pg, n, x, y, z, f) => pg.text(n, x, y, z * Math.min(1, room / wideOf(n, z, f)), f);
  return { high: b - air, cols, half: c / 2, draw: (pg, x, y, seat, part = cols) => part.forEach((q, i) => { let v = y; const xx = x + i * (cw + gap), tx = xx + A; for (const t of q) { pg.leaf(t.leaf, xx + .66 * u, v + 1.16 * u, 1.36 * u, 1.04 * u, true); t.top.forEach((n, i) => word(pg, n, tx, v + (.98 + i * 1.16) * u, 1.08 * u, "s")); v += (one + (t.top.length - 1) * 1.16) * u; t.who.forEach((n, j) => n.forEach((q, i) => { word(pg, q, tx + (i ? .7 * u : 0), v + .9 * u, u, seat && seat[0] === t.name && seat[1] === j ? "b" : "r"); v += lh; })); v += air; } }) };
};
const NOTE = 9.2; const notes = (pg, x, y, w, end) => { pen(pg, "Notes", x, y + 5.6); for (let v = y + 5.6 + 1.25 * NOTE; v <= end; v += NOTE) for (let xx = x; xx <= x + w; xx += 1.3) pg.dot(xx, v, .13, PALE); };
/* What comes after the day, as halves of a sheet: draw(pg). All of it on one half where that can be; else the tables get a sheet of their own, both its sides. More than 25 tables stay out of a handbag: then it says where they are */
const L = 14, RIGHT = 13, TOP = 19.5, END = 184.5, DOWN = 5.4; // DOWN: from the foot of a heading in the pen to what stands under it
const folk = (s) => {
  const w = 148.5 - L - RIGHT, cw = (w - 8) / 2, many = s.tables.length > 25, seats = s.tables.length > 0 && !many, some = [s.calls.length && ["To call", callsIn], s.food.length && ["Can\u2019t eat", foodIn], s.needs.length && ["Needs", needsIn]].filter(Boolean);
  // over the tables two of them stand beside each other, and a third under both
  const aside = (u) => { const b = some.map(([t, f], i) => ({ t, x: L + (i === 1 ? cw + 8 : 0), q: i > 1 || some.length < 2 ? f(s, w, u) : f(s, cw, u, 1), y: 0 })), end = (l) => Math.max(0, ...l.map((o) => o.y + DOWN - .6 + o.q.high)); if (b[2]) b[2].y = end(b.slice(0, 2)) + 5 + 1.2 * u; return { high: end(b), draw: (pg, y) => b.forEach((o) => { pen(pg, o.t, o.x, y + o.y); o.q.draw(pg, o.x, y + o.y + DOWN - .6); }) }; };
  if (!seats && !some.length) return [];
  if (seats) for (const tight of [false, true]) for (let u = 11.6 * PT; u >= (tight ? LEAST : 10 * PT) - 1e-6; u -= .1 * PT) { const a = aside(u), y = some.length ? TOP + a.high + 6.4 + 1.4 * u : TOP; for (const c of [3, 4, 5]) { const q = seatsIn(s, c, w, u, { tight, h: END - y - DOWN }), end = q ? y + DOWN + q.high : 1e9; if (end <= END) return [(pg) => { a.draw(pg, TOP); pen(pg, "Who sits where", L, y); q.draw(pg, L, y + DOWN, s.seat); if (END - end > 40) notes(pg, L, end + 11, w, END); }]; } }
  // whom to call and who can't eat what have the whole half to themselves: one under the other, and larger. A long list of people goes in two columns
  const end = END - (many ? 14 : 0), GAP = 12.5; let top = null; for (let u = 14 * PT; !top; u -= .1 * PT) for (const c of s.food.length > 9 ? [2] : [1, 2]) { const b = some.map(([t, f]) => [t, f(s, w, u, f === needsIn ? 2 : c)]), high = b.reduce((n, q) => n + q[1].high + DOWN + GAP, -GAP); if (TOP + high <= end && (u <= LEAST || !b.some((q) => q[1].tight)) || u < 6 * PT) { top = { high, draw: (pg) => { let y = TOP; for (const [t, q] of b) { pen(pg, t, L, y); q.draw(pg, L, y + DOWN); y += q.high + DOWN + GAP; } } }; break; } }
  const o = [(pg) => { let y = TOP - 6; if (some.length) { top.draw(pg); y = TOP + top.high + 8; } if (many) { pg.text(`The ${s.tables.length} tables are on the seating sign by the door.`, L, y + 4, 12 * PT, "i", { c: SOFT }); y += 11; } if (END - y > 32) notes(pg, L, y + 3, w, END); }];
  const room = END - 41, wide = (u, how) => { for (const c of [6, 8, 10]) { const gap = c > 8 ? 3.2 : 4.5, q = seatsIn(s, c, 2 * w + gap, u, { ...how, gap, h: room, more: 41 - TOP + 5 }); if (q && q.high <= room) return q; } return null; };
  if (seats) for (const [most, least, how] of [[13, 10.5, {}], [13, 9.5, { tight: true }], [9.5, 0, { tight: true, cut: true }]]) { let q = null; for (let u = most * PT; !q && u >= least * PT - 1e-6 && u > .5; u -= .2 * PT) q = wide(u, how); if (q) { o.push((pg) => { head(pg, "WHO SITS WHERE", true); q.draw(pg, L, 41, s.seat, q.cols.slice(0, q.half)); }, (pg) => q.draw(pg, L, TOP - 5, s.seat, q.cols.slice(q.half))); break; } }
  return o;
};

/* ----- the pages ----- */
/* half of a lying sheet as a paper of its own: x0 is where it begins */
const beside = (d, x0) => d.replace(/([MLHCSQTA])([^A-Za-z]*)/g, (_, c, n) => c + (n.match(/-?[\d.]+/g) || []).map((v, i) => ((c === "H" || (c === "A" ? i % 7 === 5 : !(i % 2))) ? (+v + x0).toFixed(2) : v)).join(" "));
const onHalf = (pg, x0, draw) => { const h = paper(pg.w / 2, pg.h); draw(h); for (const q of h.it) pg.it.push(!x0 ? q : { ...q, ...(q.d ? { d: beside(q.d, x0) } : {}), ...(q.x == null ? {} : { x: q.x + x0 }), ...(q.rx == null ? {} : { rx: q.rx + x0 }) }); };
/* the names, as on the sign, at a quarter of it. small: less of it, where the day needs the room */
const head = (pg, title, small) => (small ? titled(pg, title, .2, 27.4, 13, 9.6 * PT) : titled(pg, title, .25, 39.4, 17, 11 * PT));
/* The crown of the sign, but the small title is never under LEAST, and where the names take two lines it moves up out of their way */
const titled = (pg, title, ...how) => { let a = null; const n = pg.it.length, at = crown({ ...pg, text: (...q) => { if (q[0] !== title) return pg.text(...q); a = q; } }, title, ...how), l = pg.it.slice(n).filter((q) => q.f === "p"); if (a) pg.text(title, a[1], l.length > 1 ? Math.min(a[2], l[0].y - 1.24 * l[0].z) : a[2], Math.max(LEAST, a[3]), ...a.slice(4)); return at; };
const foot = (pg, fs, t, z, y) => { for (const k of ["c", "d"]) pg.art(k, k === "c" ? 0 : pg.w - SPRAY.d[0] * fs, pg.h - SPRAY[k][1] * fs, SPRAY[k][0] * fs, SPRAY[k][1] * fs); if (t) pg.text(t, pg.w / 2, y, z * Math.min(1, (pg.w - 1.9 * SPRAY.d[0] * fs) / wideOf(t, z, "i")), "i", { at: "m", c: SOFT }); };
/* nobody has said when the ceremony is: then all of it is only how a wedding usually goes, and the paper says so. What comes back is how much further down the day begins */
const usually = (pg, s, y, z) => { if (s.asks !== "hour") return 0; pg.text("The hours are the usual ones for now.", pg.w / 2, y + 1.42 * z, z, "i", { at: "m", c: SOFT }); return 1.3 * z; };
/* a change that was made afterwards isn't on it, so it says from which day it is */
const stamp = (pg, x, y, z) => { const d = CORE.W.day.today && new Date(CORE.W.day.today + "T00:00:00Z"); if (d) pg.text(`Printed on ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`, x, y, z, "i", { at: "m", c: PALE }); };
const yours = (s, l) => (s.to && l.some((x) => x.mine) ? `Follow the leaf, ${s.to.short}. Those are yours.` : "");
/* Where it is folded: a fine dotted mark at the upper and at the lower edge. Toward it the flowers get paler on both sides, until they are gone: a fold that is a little off then takes nothing with it */
const fold = (pg) => {
  const x = pg.w / 2, n = 18, soft = (t) => t * t * (3 - 2 * t); for (let i = 0; i < n; i++) { const d = .4 + 5 * (i + 1) / n; pg.box(x - d, 0, 2 * d, pg.h, 0, "#ffffff" + Math.round(255 * (1 - soft(i / n) / soft((i + 1) / n))).toString(16).padStart(2, "0")); }
  for (const y of [1.4, pg.h - 8]) for (let i = 0; i < 7; i++) pg.dot(x, y + i * 1.1, .18, PALE);
};
const lying = (s) => {
  const x = 17, w = 115.5, o = { phone: true, tick: true }, l = linesOf(s, s.list), half = [], low = s.asks === "hour" ? 4.6 : 0; let d;
  if (!l.length) half.push((pg) => { head(pg, "RUN SHEET"); foot(pg, .18); });
  else if ((d = fitDay(l, w, 135 - low, 14 * PT, LEAST / SMALL, o))) half.push((pg) => { usually(pg, s, head(pg, "RUN SHEET"), 10.4 * PT); putDay(pg, d, x, 52.5 + low, w, 135 - low, s, o); foot(pg, .18, yours(s, s.list), 13 * PT, 202.4); });
  else if ((d = fitDay(l, w, 152 - low, 12 * PT, LEAST / SMALL, o))) half.push((pg) => { usually(pg, s, head(pg, "RUN SHEET", true), 9.6 * PT); putDay(pg, d, x, 38 + low, w, 152 - low, s, o); foot(pg, .16, yours(s, s.list), 12 * PT, 203); });
  else for (let n = 2; ; n++) { const p = inParts(s, n, w, o), q = p.map((k, i) => fitDay(linesOf(s, k), w, i ? 158 : 148 - low, 13 * PT, n > 11 ? 5 * PT : LEAST / SMALL, o)); if (!q.every(Boolean) && n < 12) continue; p.forEach((k, i) => half.push((pg) => { if (i) pen(pg, "The rest of the day", x, 23); else usually(pg, s, head(pg, "RUN SHEET", true), 9.6 * PT); putDay(pg, q[i], x, i ? 28 : 40 + low, w, i ? 158 : 148 - low, s, o); foot(pg, .16, i ? "" : yours(s, s.list), 12 * PT, 203); })); break; }
  const l2 = [...half, ...folk(s).map((f) => (pg) => { f(pg); foot(pg, .18); })], pages = []; if (l2.length % 2) l2.push((pg) => { notes(pg, L, 16, pg.w - L - RIGHT, END); foot(pg, .18); });
  for (let i = 0; i < l2.length; i += 2) { const pg = paper(297, 210); onHalf(pg, 148.5, l2[i]); onHalf(pg, 0, l2[i + 1]); stamp(pg, 148.5 / 2, 203.4, LEAST); fold(pg); pages.push(pg); } return pages;
};
/* For the wall: the measures of the sign, which is just so much larger. One reads it from two metres, so before the letters get smaller than 17 points it takes a second sheet */
const standing = (s) => {
  const x = 21, w = 168, low = s.asks === "hour" ? 6.6 : 0, Y = 75.5 + low, h = 193 - low, o = { bold: true, air: .15 }; if (!s.list.length) { const pg = paper(210, 297); titled(pg, "RUN SHEET", .3535, 56.4, 25, 15 * PT); foot(pg, .26); return [pg]; }
  for (let n = 1; ; n++) { const p = inParts(s, n, w, o), q = p.map((k) => fitDay(linesOf(s, k), w, h - (n > 1 ? 9 : 0), 27 * PT, n > 9 ? 6 * PT : 17 * PT, o)); if (!q.every(Boolean) && n < 10) continue; const u = Math.min(...q.map((d) => d.u)); return p.map((k, i) => { const pg = paper(210, 297), d = setDay(linesOf(s, k), w, u, o); usually(pg, s, titled(pg, "RUN SHEET", .3535, 56.4, 25, 15 * PT), 14 * PT); putDay(pg, d, x, Y, w, h - (n > 1 ? 9 : 0), s); if (i < p.length - 1) pg.text("The rest of the day is on the next sheet.", 105, Y + h - 1, 14 * PT, "i", { at: "m", c: SOFT }); foot(pg, .26, yours(s, k), 18 * PT, 283.6); stamp(pg, 105, 291.4, 10 * PT); return pg; }); }
};
const pages = inFigures(() => (isWide("run") ? lying : standing)(sheet()));

/* ----- what is said about it on Print ----- */
const mine = () => S.doc === "run", list = () => RUN.dayOf(day()).list, called = (p) => (people().some((q) => q.id !== p.id && q.first === p.first) ? p.name : p.first);
const doc = { name: "Run sheet", tab: "Run sheet", get say() { return isWide("run") ? "For a handbag: the day, hour by hour." : "For the wall where you all get ready."; }, file: "run-sheet", on: "on the sheet" };
/* Whose it is: whoever has it first, then who looks after the most, and at last everybody. flat: how a phone says it, with room for three.
   The picture is the sheet itself as it would be for each of them, small, with the leaf in their lines: always the one for the wall, because the front of the other is the same day. So it has a frame of its own and stays still while the other pictures turn with the sheet. It is kept until something on it changes. front: drawn by hand, for a Print page that has no such small prints (mini) */
const shown = (n) => { const l = people(), me = forWhom(), q = l.slice(0, n); if (me && !q.some((p) => p.id === me.id)) q[q.length - 1] = me; return q; };
const front = (i) => {
  const on = [[1, 4], [2, 5], [0, 3], [1, 3]][i] || [], leaf = (x, y, r, k) => `<path class="g" transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0 0C1.6-2.4 5-2.6 7 0 5 2.6 1.6 2.4 0 0z"/>`, line = (x, y, l, c = "l") => `<path class="${c}" d="M${x} ${y.toFixed(1)}h${l}"/>`;
  return `<svg class="ts" viewBox="0 0 20 28" style="--w:20;--h:28" aria-hidden="true"><rect class="p" width="20" height="28" rx="1.4"/>${leaf(.8, .9, 12, .8) + leaf(.8, .9, 70, .8) + leaf(19.2, .9, 168, .8) + leaf(19.2, .9, 110, .8) + line(6.8, 5.8, 6.4, "t")}${[8.6, 6.6, 9.4, 7.4, 8.8, 6].map((l, r) => line(2.6, 10.2 + r * 2.9, 1.8, "t") + line(6.4, 10.2 + r * 2.9, on.includes(r) ? 3.4 : l) + (on.includes(r) ? leaf(11, 10.8 + r * 2.9, -20, .9) : "")).join("")}</svg>`;
};
const kept = new Map(), hers = (id, i) => {
  const k = kit.now() + rev(), was = whose; if (kept.of !== k) { kept.clear(); kept.of = k; } if (!kept.has(id)) { whose = id || null; try { kept.set(id, kit.mini({ wide: false }, .72) || front(i)); } finally { whose = was; } } return kept.get(id);
};
const whose1 = (flat) => {
  if (!mine() || !people().length) return ""; const me = forWhom(), id = me ? me.id : ""; let l = shown(flat ? 2 : 4); if (flat && l.map(called).join("").length > 15) l = [me || l[0]];
  return flat ? flat("whose", "Whose it is", [...l.map((p) => [p.id, esc(called(p))]), ["", "Everybody"]], id) : kit.pair("whose", "Whose it is", [...l.map((p, i) => [p.id, esc(called(p)), hers(p.id, i)]), ["", "Everybody", hers("", -1)]], id).replace(/^<div class="pr2"(.*?) data-pair="whose">([^]*)$/, '<div data-pair="whose"><div class="pr2"$1>$2</div>');
};
/* instead of who is missing: how much is on it, and how much of that is theirs */
const says = () => { const l = list(), me = forWhom(), n = l.filter((x) => x.who.some((p) => (me ? p.id === me.id : !p.out))).length; return `${plural(l.length, "thing")}${RUN.dayOf(day()).asks === "hour" ? ", at the usual hours" : n ? `, ${n} of them ${me ? `${esc(called(me))}\u2019s` : "with somebody"}` : ""}`; };
const tips = () => (isWide("run") ? ["Print it at home and fold it once.", "Both sides then stand the right way up."] : ["Print it on thick paper if you have it.", "Hang it by the mirror, at eye level."]).map((t, i) => `<p${i ? ` class="tall"` : ""}>${t}</p>`).join("");
const sum = () => `<b>${plural(list().length, "thing")}</b>`;
/* a few words to send with it */
const note = () => { const me = forWhom(); return me && list().length ? { to: called(me), text: `Here is our day${WEDDAY && `, ${WEDDAY}`}, hour by hour. ${list().some((x) => x.who.some((p) => p.id === me.id)) ? "Yours have a leaf beside them. " : ""}Print it on one sheet and fold it once, and it goes into your handbag.` } : null; };
const text = () => RUN.textOf(sheet());
return { pages, key, doc, whose: whose1, says, n: () => list().length, tips, sum, note, text, on: mine, any: () => list().length > 0, pick: (id) => { whose = id || null; }, is: () => forWhom()?.id || "" };
};
