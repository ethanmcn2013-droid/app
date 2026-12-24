/* === venue ===
   What a couple and their venue say to each other. Three things go between them: the rooms the venue offers, a room it has changed since, and one number, how many will be there. Nothing else ever does.
     venue: null | { venue, choices: Room[], chosen: Room | null, changed: Room | null, asked: day | null, sent: { n, on } | null }
     Room:  { id, version, name, note, on, room: { w, h in metres, fixtures }, plan: { tables: [{ id, shape: "round" | "long" | "top", seats, x, y, rot, no, name? }], items }, canMove }
     door:  { choose({ id, version }), answer(yes, { id, version }), send(n) }, each a promise of { ok: true, value } or { ok: false, message, venue? }. venue: how it stands now, when a newer room is why it was refused
   Whoever shows the tools calls set(venue, door) before they start, and again whenever anything of it is another one. In the demo nobody does. There a venue in memory answers (venue-demo.js)
     take(room, was, people)     the couple's plan in the venue's room: { room, kept, back }. It is worked out and nothing is done, so that it can be said before they press
     differences(a, b)           what the venue has changed, in words, and what to light up
   A venue's words are somebody's words: they are text here, and whoever draws them sees to it that they stay text */
const Venue = (() => {
  const RAD = Math.PI / 180, num = (v, or = 0) => (Number.isFinite(+v) && v !== null && v !== "" ? +v : or), hold = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v))), word = (t, most = 60) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, most).trim();

  /* ---------- how it stands, and the door ---------- */
  const LOST = "That didn't go through. Nothing has changed. Try again.", WAIT = 15e3; // no answer for that long is none
  let is = null, door = null, known = false, busy = false, play = null; const seen = new Set(), tell = (kind, more) => seen.forEach((f) => f({ kind, ...more }));
  const full = (v) => (v ? { venue: "", choices: [], chosen: null, changed: null, asked: null, sent: null, ...v } : null), now = () => { if (!known) play?.begin(); return is; };
  const set = (v, d) => { known = true; is = full(v); if (d !== undefined) door = d; tell("set"); };
  /* One question at a time: a second press while the first is on its way does nothing. The tables only move when the answer is yes. One that comes after all, when they have been told that nothing came, is still true: it is
     remembered, and it is said where the tables stand that the venue has them down for another room */
  const ask = async (f, then) => {
    if (!now() || !door || busy) return { ok: false, busy, message: busy ? "" : LOST }; busy = true; tell("busy"); let late = false, timer = 0; const d = door;
    const said = (async () => f(d))().then((r) => (r && typeof r === "object" ? r : null), () => null), r = (await Promise.race([said, new Promise((ok) => { timer = setTimeout(() => { late = true; ok(null); }, play?.on ? play.wait : WAIT); })])) || { ok: false, message: LOST }; clearTimeout(timer);
    const settled = (r) => { if (r?.ok) is = full(then(is || {}, r.value)); else if (r && "venue" in r) is = full(r.venue); }; if (late) said.then((r) => { if (r?.ok) { settled(r); tell("late"); } }); else settled(r);
    busy = false; tell("answered", { ok: !!r.ok }); return r.ok ? r : { ...r, ok: false, message: word(r.message, 200) || LOST };
  };
  const ref = ({ id, version }) => ({ id, version }), alike = (a, b) => !!a && !!b && a.id === b.id && a.version === b.version;
  const choose = (r) => ask((d) => d.choose(ref(r)), (v, value) => ({ ...v, chosen: value && value.id ? value : r, changed: null }));
  const answer = (yes, r) => ask((d) => d.answer(!!yes, ref(r)), (v, value) => ({ ...v, changed: null, ...(yes && { chosen: value && value.id ? value : r }) }));
  const send = (n) => (Number.isInteger(n) && n > 0 && n <= 2000 ? ask((d) => d.send(n), (v, value) => ({ ...v, asked: null, sent: value && Number.isInteger(value.n) ? value : { n, on: Core.W.day.today } })) : Promise.resolve({ ok: false, message: "It has to be a number of people." }));

  /* ---------- the venue's room, in the units of ours ----------
     Everything here is measured in how a table is drawn: a round one is 52 to its edge and 82 with its chairs, whatever it measures at the venue. So a metre is as small as it can be without one table being drawn on another, and never
     more than 100, where nothing is drawn larger than it is. A room that is higher than wide lies on its side. On an upright phone it stands again as the venue drew it */
  const GAP = 48, NEAR = 82, SIDE = 51, FRONT = 28, long1 = (t) => t.shape !== "round", lenOf = (t, gap = t.gap || (t.sides === 1 ? 66 : GAP)) => Math.max(2, t.sides === 1 ? t.cap : Math.ceil(t.cap / 2)) * gap + 8;
  /* a table with its chairs as a circle, or as a box that is turned */
  const body = (t) => { if (!long1(t)) return { x: t.x, y: t.y, r: NEAR }; const a = t.rot * RAD, c = Math.cos(a), s = Math.sin(a), one = t.sides === 1, q = one ? (FRONT - SIDE) / 2 : 0; return { x: t.x - s * q, y: t.y + c * q, hw: lenOf(t) / 2, hh: one ? (FRONT + SIDE) / 2 : SIDE, c, s }; };
  const flat = (x, y, w, h) => ({ x, y, hw: w / 2, hh: h / 2, c: 1, s: 0 }), reach = (b, x, y) => (b.r ? b.r : b.hw * Math.abs(b.c * x + b.s * y) + b.hh * Math.abs(b.c * y - b.s * x)); // how far it goes in a direction
  /* how deep one stands in another, 0 when it doesn't */
  const deep = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y; if (a.r && b.r) return Math.max(0, a.r + b.r - Math.hypot(dx, dy));
    if (a.r || b.r) { const [o, q] = a.r ? [a, b] : [b, a], X = o.x - q.x, Y = o.y - q.y, ex = Math.abs(X * q.c + Y * q.s) - q.hw, ey = Math.abs(Y * q.c - X * q.s) - q.hh; return Math.max(0, o.r - (ex <= 0 && ey <= 0 ? Math.max(ex, ey) : Math.hypot(Math.max(ex, 0), Math.max(ey, 0)))); }
    let least = 1e9; for (const [x, y] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) { const o = reach(a, x, y) + reach(b, x, y) - Math.abs(dx * x + dy * y); if (o <= 0) return 0; least = Math.min(least, o); } return least;
  };
  /* inside the walls, with its chairs */
  const inside = (t, w, h, air = 6) => { const b = body(t), rx = reach(b, 1, 0), ry = reach(b, 0, 1), x = hold(b.x, air + rx, w - air - rx), y = hold(b.y, air + ry, h - air - ry); return { ...t, x: t.x + x - b.x, y: t.y + y - b.y }; };
  /* Two people at one wedding: one of them takes this room, and the other has moved a table in the one before, without a connection. Then it stands where that room had it, and here that may be through a wall. It is held inside, and
     whatever is inside stays where it is */
  const walled = (R, w, h) => { const to = (o, x, y) => { if (Math.hypot(x - o.x, y - o.y) > 1) { o.x = Math.round(x); o.y = Math.round(y); } }, d = R.dance; for (const t of R.tables) { const i = inside(t, w, h); to(t, i.x, i.y); } if (d?.on && d.w) to(d, hold(d.x, d.w / 2, w - d.w / 2), hold(d.y, d.h / 2, h - d.h / 2)); };
  const WALL = { n: "w", s: "e", w: "s", e: "n" }, FLOOR = ["dance", "band", "bar", "cake"], laid = new WeakMap();
  const lay = (r) => {
    if (laid.has(r)) return laid.get(r); const W0 = hold(num(r.room?.w, 24), 3, 100), H0 = hold(num(r.room?.h, 16), 3, 100), side = H0 > W0 * 1.1, [mw, mh] = side ? [H0, W0] : [W0, H0], at = (x, y) => (side ? [y, W0 - x] : [x, y]), xy = (o) => at(hold(num(o.x, W0 / 2), 0, W0), hold(num(o.y, H0 / 2), 0, H0));
    const items = (r.plan?.items || []).filter((o) => FLOOR.includes(o.kind)).slice(0, 40).map((o) => { const [x, y] = xy(o), a = hold(num(o.w, 1), .1, 60), b = hold(num(o.h, 1), .1, 60), [w, h] = side ? [b, a] : [a, b]; return { kind: o.kind, x: hold(x, w / 2, mw - w / 2), y: hold(y, h / 2, mh - h / 2), w, h }; });
    const fixed = (r.room?.fixtures || []).filter((f) => ["door", "window", "pillar", "fire"].includes(f.kind)).slice(0, 60).map((f) => { const [x, y] = xy(f), said = "nsew".includes(f.wall || "?") ? (side ? WALL[f.wall] : f.wall) : "", wall = said || [["n", y], ["s", mh - y], ["w", x], ["e", mw - x]].sort((a, b) => a[1] - b[1])[0][0], on = f.kind !== "pillar"; return { kind: f.kind, x: on && wall === "w" ? 0 : on && wall === "e" ? mw : x, y: on && wall === "n" ? 0 : on && wall === "s" ? mh : y, w: hold(num(f.w, 1), .05, 30), wall }; });
    const plan = (r.plan?.tables || []).slice(0, 80), nos = plan.map((t) => num(t.no)), good = nos.every((n) => Number.isInteger(n) && n > 0) && new Set(nos).size === nos.length;
    const tables = plan.map((t, i) => ({ t, i, no: num(t.no) > 0 ? num(t.no) : 1e6 })).sort((a, b) => a.no - b.no || a.i - b.i).map(({ t }) => { const [x, y] = xy(t), shape = t.shape === "round" ? "round" : "long", rot = shape === "round" ? 0 : ((Math.round(num(t.rot)) - (side ? 90 : 0)) % 360 + 360) % 360; return { of: String(t.id), top: t.shape === "top", name: word(t.name, 24), ...(good && { no: num(t.no) }), shape, sides: t.shape === "top" ? 1 : 2, rot, x, y, cap: hold(Math.round(num(t.seats, 8)), 1, 60) }; });
    /* everything k units to the metre. A long table that is drawn longer than the room is wide has its chairs closer together */
    const draw = (k) => {
      const w = Math.round(mw * k), h = Math.round(mh * k), l = tables.map(({ x, y, ...t }) => {
        const q = { ...t, x: x * k, y: y * k, ...(t.sides === 1 && { gap: GAP }) }; if (!long1(q)) return inside(q, w, h); const a = q.rot * RAD, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), D = 2 * SIDE, most = Math.min(c > .01 ? (w - 14 - D * s) / c : 1e9, s > .01 ? (h - 14 - D * c) / s : 1e9), n = Math.max(2, q.sides === 1 ? q.cap : Math.ceil(q.cap / 2)); if (lenOf(q) > most) q.gap = Math.max(1, Math.floor((most - 8) / n * 10) / 10); return inside(q, w, h);
      });
      const hard = [...items.map((o) => flat(o.x * k, o.y * k, o.w * k, o.h * k)), ...fixed.filter((f) => f.kind === "pillar").map((f) => ({ x: f.x * k, y: f.y * k, r: f.w * k / 2 }))], all = l.map(body); let bad = 0;
      all.forEach((a, i) => { for (let j = i + 1; j < all.length; j++) bad += Math.max(0, deep(a, all[j]) - 2); for (const o of hard) bad += Math.max(0, deep(a, o) - 2); bad += Math.max(0, Math.hypot(l[i].x - tables[i].x * k, l[i].y - tables[i].y * k) - 24); }); return { k, w, h, l, bad };
    };
    let best = null; for (let k = 58; k <= 100 && !(best && best.bad < 1); k += 2) { const d = draw(k); if (!best || d.bad < best.bad - 1) best = d; }
    const { k, w, h, l } = best, u = (v) => Math.round(v * k * 10) / 10, of = (kind) => fixed.filter((f) => f.kind === kind).map((f) => ({ x: u(f.x), y: u(f.y), w: u(f.w), wall: f.wall })), first = items.findIndex((o) => o.kind === "dance");
    const out = {
      w, h, tables: l.map((t) => ({ ...t, x: Math.round(t.x), y: Math.round(t.y) })), dance: first < 0 ? { on: false } : { x: Math.round(items[first].x * k), y: Math.round(items[first].y * k), w: Math.round(items[first].w * k), h: Math.round(items[first].h * k), on: true },
      house: { id: String(r.id), version: num(r.version), name: word(r.name) || "The room", venue: word(now()?.venue) || "Your venue", can: r.canMove !== false || !plan.length, k, side, doors: of("door"), windows: of("window"), pillars: of("pillar"), fires: of("fire"), items: items.filter((_, i) => i !== first).map((o) => ({ kind: o.kind, x: u(o.x), y: u(o.y), w: u(o.w), h: u(o.h) })) },
    };
    laid.set(r, out); return out;
  };

  /* ---------- the couple's plan in the venue's room ---------- */
  const OWN = (name) => name !== "Top table" && !TREES.includes(name) && !/^Table \d+$/.test(name), fold = (t) => G.fold(t || "");
  /* The people of one table on the chairs of another. The order round the table stays as it is, and whoever sits side by side goes on doing so. Is one too small, the couple never go, and a family is not divided for the sake of one chair.
     hid: whose household somebody is */
  const onto = (t, n, hid) => {
    const l = t.seats.filter(Boolean), need = l.length - n.cap, two = l.some((id) => PAIR.includes(id)); let out = new Set();
    if (need > 0) {
      const by = new Map(); for (const id of l) if (!PAIR.includes(id)) by.set(hid(id), [...(by.get(hid(id)) || []), id]); const last = [...by.values()].reverse(), sums = new Map([[0, []]]);
      for (const f of last) for (const [n, fs] of [...sums]) if (n + f.length <= need + 1 && !sums.has(n + f.length)) sums.set(n + f.length, [...fs, f]);
      const whole = sums.get(need) || sums.get(need + 1); if (whole) out = new Set(whole.flat()); else for (const id of last.flat()) if (out.size < need) out.add(id); // from the end of the table
    }
    const stay = t.seats.map((id) => (out.has(id) ? null : id)), all = stay.filter(Boolean); let seats;
    if (stay.length === n.cap) seats = stay;
    else if (two && n.sides === 1) { const i = Math.min(...PAIR.map((id) => all.indexOf(id)).filter((i) => i >= 0)), from = hold(Math.round(n.cap / 2) - 1 - i, 0, n.cap - all.length); seats = [...Array(Math.floor(from)).fill(null), ...all]; seats.push(...Array(n.cap - seats.length).fill(null)); } // the two of them stay in the middle
    else if (stay.length < n.cap) { const p = t.shape === "long" && t.sides === 2 && n.shape === "long" ? Math.ceil(stay.length / 2) : stay.length; seats = [...stay.slice(0, p), ...Array(n.cap - stay.length).fill(null), ...stay.slice(p)]; } // whoever sits face to face goes on doing so
    else { seats = stay; while (seats.length > n.cap) seats.splice(seats.lastIndexOf(null), 1); }
    return { seats, out: [...out] };
  };
  /* a room the venue shows without a table in it: the couple's own go in, each as near as can be to where it stood in the room before. One that finds no floor stays outside */
  const place = (L, was) => {
    const { w, h, house, dance } = L, solid = [...(dance.on ? [flat(dance.x, dance.y, dance.w, dance.h)] : []), ...house.items.map((o) => flat(o.x, o.y, o.w, o.h)), ...house.pillars.map((o) => ({ x: o.x, y: o.y, r: o.w / 2 })), ...house.doors.map((d) => doorway(d))], put = [], RW = was.w || 1580, RH = was.h || 760;
    for (const t of [...was.tables].sort((a, b) => (b.id === "top") - (a.id === "top"))) {
      const n = t.seats.filter(Boolean).length, own = t.sides === 1 && long1(t) ? { ...t, gap: GAP } : t, ways = [own, ...(long1(t) ? [{ ...own, rot: (t.rot || 0) % 180 ? 0 : 90 }, { ...t, shape: "round", sides: 2, rot: 0, gap: undefined }] : [])], x0 = t.x / RW * w, y0 = t.y / RH * h; let best = null;
      for (const q of ways) { if (best) break; const b0 = body(q); if (2 * reach(b0, 1, 0) + 12 > w || 2 * reach(b0, 0, 1) + 12 > h) continue; /* longer than the wall is */ for (let gx = 6; gx <= w; gx += 24) for (let gy = 6; gy <= h; gy += 24) { const c = { ...q, x: gx, y: gy }, i = inside(c, w, h); if (Math.hypot(i.x - gx, i.y - gy) > 1) continue; const d = Math.hypot(gx - x0, gy - y0); if (best && d >= best.d) continue; const b = body(c); if (![...solid, ...put.map((x) => body(x))].some((o) => deep(b, o) > 0)) best = { d, c }; } }
      if (!best && (t.id === "top" || t.seats.some((id) => PAIR.includes(id)))) best = { c: inside({ ...ways.at(-1), x: w / 2, y: h / 2 }, w, h) }; if (best) put.push({ ...best.c, x: Math.round(best.c.x), y: Math.round(best.c.y), was: t, n });
    }
    return put.map(({ was: t, n, seats, id, name, no, of, ...q }) => ({ ...q, of: null, name: "", top: false, own: t }));
  };
  /* the floor a door needs to open */
  const doorway = (d) => { const r = Math.max(d.w / 2, 46), [x, y] = { n: [0, r / 2], s: [0, -r / 2], w: [r / 2, 0], e: [-r / 2, 0] }[d.wall]; return d.wall === "n" || d.wall === "s" ? flat(d.x + x, d.y + y, d.w, r) : flat(d.x + x, d.y + y, r, d.w); };
  const take = (r, was, people) => {
    const L = lay(r), H = L.house, may = mayCome(people), hid = (id) => may.get(id)?.h.id || id, sits = (t) => t.seats.filter(Boolean).length, home = was.house?.id === H.id;
    const had = was.tables.map((t, i) => ({ t, i, to: null })), ours = had.find((o) => o.t.seats.some((id) => PAIR.includes(id))) || had.find((o) => o.t.id === "top") || had[0], news = (L.tables.length ? L.tables : place(L, was)).map((n, i) => ({ n, i, from: null }));
    const pair = (o, n) => { if (o && n && !o.to && !n.from) { o.to = n; n.from = o; } };
    if (L.tables.length) {
      /* the couple have the venue's top table. When it has none, it is the table with the number of theirs, or the first with a chair for each of them */
      pair(ours, news.find((x) => x.n.top) || (home && news.find((x) => ours && x.n.of === ours.t.of)) || news.filter((x) => x.n.cap > 1).find((x) => (x.n.no || x.i + 1) === (ours?.i ?? 0) + 1) || news.find((x) => x.n.cap > 1) || news[0]);
      if (home) for (const o of had) pair(o, o.t.of != null && news.find((x) => !x.from && x.n.of === o.t.of));
      for (const o of had) if (!o.to) pair(o, news.find((x) => !x.from && fold(x.n.name || `Table ${x.n.no || x.i + 1}`) === fold(o.t.name)));
      for (const o of had) if (!o.to) pair(o, news.find((x) => !x.from && (x.n.no || x.i + 1) === (o.t.no || o.i + 1)));
      /* whoever sits at a table that has no other of its number goes to one that nobody has, the largest first. One with nobody at it makes way */
      for (const o of had.filter((o) => !o.to && sits(o.t)).sort((a, b) => sits(b.t) - sits(a.t))) { const l = news.filter((x) => !x.from || x.from !== ours && !sits(x.from.t)).sort((a, b) => Math.min(b.n.cap, sits(o.t)) - Math.min(a.n.cap, sits(o.t)) || a.i - b.i); if (l[0]) { if (l[0].from) l[0].from.to = null; l[0].from = null; pair(o, l[0]); } }
    } else for (const x of news) pair(had.find((o) => o.t === x.n.own), x);

    /* They keep what they call their tables. The venue's word for one counts where they have none of their own */
    const used = new Set(), ids = new Set(was.tables.map((t) => t.id)), free = (name) => name && !used.has(fold(name)), only = news.length === 1; let nr = 0, tree = 0, table = 0;
    const next = () => { while (tree < TREES.length) { const n = TREES[tree++]; if (free(n) && !was.tables.some((t) => fold(t.name) === fold(n)) && !news.some((x) => fold(x.n.name) === fold(n))) return n; } for (;;) { const n = `Table ${++table}`; if (free(n)) return n; } }, id1 = () => { while (ids.has("n" + ++nr)); ids.add("n" + nr); return "n" + nr; };
    for (const x of [...news].sort((a, b) => !!b.from - !!a.from)) { const o = x.from?.t, own = o && (OWN(o.name) || !x.n.name) ? o.name : "", name = [own, x.n.name, o?.name].find(free) || ""; x.name = name; if (name) used.add(fold(name)); } for (const x of news) if (!x.name) { x.name = x.n.top && free("Top table") ? "Top table" : next(); used.add(fold(x.name)); }
    const couples = news.find((x) => x.from === ours) || null; let back = [], kept = 0;
    const tables = news.map((x) => {
      const o = x.from?.t, { n } = x, cap = x === couples ? Math.max(2, n.cap) : n.cap, m = { ...n, cap }, p = o ? onto(o, m, hid) : { seats: Array(cap).fill(null), out: [] }; back.push(...p.out); kept += p.seats.filter(Boolean).length;
      /* "top" is what the couple's table is called inside, and nobody is ever suggested to sit there. In a room with one table they all sit at it */
      const id = x === couples && !only ? "top" : o && o.id !== "top" ? o.id : id1();
      return { id, name: x.name, cap, shape: n.shape, sides: n.sides, rot: n.rot || 0, x: n.x, y: n.y, seats: p.seats, ...(n.no && { no: n.no }), ...(n.of != null && { of: n.of }), ...(n.gap && (n.sides === 1 || n.gap !== GAP) && { gap: n.gap }) };
    });
    for (const o of had) if (!o.to) back.push(...o.t.seats.filter(Boolean)); const lost = back.filter((id) => PAIR.includes(id));
    /* the two of them always have a chair */
    for (const id of lost) { const t = tables.find((t) => t.seats.includes(null)) || tables.find((t) => t.seats.some((x) => x && !PAIR.includes(x))); if (!t) continue; let i = t.seats.indexOf(null); if (i < 0) { i = t.seats.findLastIndex((x) => x && !PAIR.includes(x)); back.push(t.seats[i]); kept--; } t.seats[i] = id; kept++; } back = back.filter((id) => !PAIR.includes(id));
    /* whoever has no chair now waits in front of the others: they were seated already */
    const split = new Set(was.queue.filter((k) => k.includes(":")).map((k) => k.slice(0, k.indexOf(":")))), again = [...new Set(back.map((id) => (split.has(hid(id)) ? `${hid(id)}:${id}` : hid(id))))], here = new Map(tables.map((t) => [t.id, t])), there = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, id]) => typeof id !== "string" || here.has(id)));
    const { passed, ...rest } = was, room = { ...rest, tables, queue: [...again, ...was.queue.filter((k) => !again.includes(k))], offer: {}, mine: there(was.mine), dance: { ...L.dance }, w: L.w, h: L.h, freed: was.freed.filter((x) => here.get(x.at)?.seats.length === was.tables.find((t) => t.id === x.at)?.seats.length), house: H };
    return { room, kept, back };
  };
  /* the same tables without a venue: what only its room gave them goes */
  const leave = (room) => { const { house, ...rest } = room; return { ...rest, tables: room.tables.map(({ no, of, gap, ...t }) => t) }; };

  /* ---------- what the venue has changed ---------- */
  const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], many = (n) => NUMBER[n] || String(n), up1 = (t) => t[0].toUpperCase() + t.slice(1), THING = { dance: "dance floor", band: "band", bar: "bar", cake: "cake" }, FIX = { door: "door", window: "window", pillar: "pillar", fire: "fireplace" };
  /* named: what the couple call one of its tables, when they have a name for it */
  const differences = (a, b, named) => {
    const say = [], lit = new Set(), gone = [], T = (r) => new Map((r?.plan?.tables || []).map((t) => [String(t.id), t])), A = T(a), B = T(b), added = [], moved = [], seats = [], shape = [], call = (t) => { const own = named?.(t) || word(t.name, 24); return own === "Top table" ? "the top table" : own || (t.shape === "top" ? "the top table" : t.no > 0 ? `table ${t.no}` : "a table"); };
    for (const [id, t] of B) { const o = A.get(id); if (!o) { added.push(t); lit.add(id); continue; } const far = Math.hypot(t.x - o.x, t.y - o.y) > .04 || ((t.rot || 0) - (o.rot || 0)) % 360 !== 0; if (o.shape !== t.shape) shape.push(t); else if (+o.seats !== +t.seats) seats.push([o, t]); else if (far) moved.push(t); if (far || o.shape !== t.shape || +o.seats !== +t.seats) lit.add(id); } for (const [id, t] of A) if (!B.has(id)) gone.push(t);
    const n = added.length - gone.length, few = Math.min(added.length, gone.length); if (n) say.push(`${many(Math.abs(n))} ${Math.abs(n) > 1 ? "tables" : "table"} ${n > 0 ? "more" : "fewer"}`); if (few) say.push(few > 1 ? `${many(few)} tables are other ones` : "one table is another one");
    if (seats.length === 1) say.push(`${call(seats[0][1])} has ${seats[0][1].seats} chairs instead of ${seats[0][0].seats}`); else if (seats.length) { const d = seats.reduce((n, [o, t]) => n + +t.seats - +o.seats, 0); say.push(`${many(seats.length)} tables have ${d > 0 ? "more" : d < 0 ? "fewer" : "other"} chairs`); }
    if (shape.length) say.push(shape.length > 1 ? `${many(shape.length)} tables have another shape` : `${call(shape[0])} has another shape`); if (moved.length) say.push(moved.length > 1 ? moved.length === B.size && B.size > 2 ? "every table has moved" : `${many(moved.length)} tables have moved` : `${call(moved[0])} has moved`);
    const kinds = (l) => { const m = new Map(); for (const o of l || []) m.set(o.kind, [...(m.get(o.kind) || []), o]); return m; }, both = (p, q) => new Set([...p.keys(), ...q.keys()]);
    const I = kinds(a?.plan?.items), J = kinds(b?.plan?.items); for (const k of both(I, J)) { const o = I.get(k) || [], t = J.get(k) || [], name = THING[k]; if (!name) continue; if (t.length > o.length) say.push(o.length ? `there is another ${name}` : `there is a ${name} now`); else if (t.length < o.length) say.push(t.length ? `one ${name} is gone` : `the ${name} is gone`); else t.forEach((x, i) => { const y = o.find((z) => z.id != null && z.id === x.id) || o[i], size = x.w * x.h - y.w * y.h, other = Math.abs(x.w - y.w) > .04 || Math.abs(x.h - y.h) > .04, turned = other && Math.abs(x.w - y.h) < .04 && Math.abs(x.h - y.w) < .04, far = Math.hypot(x.x - y.x, x.y - y.y) > .04; if (other && !turned) say.push(`the ${name} ${Math.abs(size) < .1 ? "has another shape" : size > 0 ? "is larger" : "is smaller"}`); else if (far || turned) say.push(`the ${name} has ${far ? "moved" : "been turned"}`); }); if (t.length !== o.length || t.some((x, i) => JSON.stringify(x) !== JSON.stringify(o[i]))) lit.add("floor:" + k); }
    const [W0, H0, W1, H1] = [a?.room?.w, a?.room?.h, b?.room?.w, b?.room?.h].map((v) => num(v)); if (Math.abs(W0 - W1) > .04 || Math.abs(H0 - H1) > .04) { const m = (v) => String(Math.round(v * 10) / 10); say.push(`the room is ${m(W1)} by ${m(H1)} metres now`); }
    const F = kinds(a?.room?.fixtures), E = kinds(b?.room?.fixtures); for (const k of both(F, E)) { const o = F.get(k) || [], t = E.get(k) || [], name = FIX[k]; if (!name) continue; const d = t.length - o.length; if (d) say.push(Math.abs(d) > 1 ? `${many(Math.abs(d))} ${name}s ${d > 0 ? "more" : "fewer"}` : `one ${name} ${d > 0 ? "more" : "fewer"}`); else if (t.some((x) => !o.some((y) => Math.hypot(x.x - y.x, x.y - y.y) < .04 && Math.abs(x.w - y.w) < .04))) say.push(o.length > 1 ? `a ${name} is somewhere else` : `the ${name} is somewhere else`); }
    if (a && (a.canMove !== false) !== (b.canMove !== false)) say.push(b.canMove === false ? "the tables stay where they are put now" : "you can move the tables yourselves now"); if (a && word(a.name) !== word(b.name)) say.push(`it is called ${word(b.name)} now`);
    return { say: say.map(up1), lit, gone };
  };

  /* ---------- the number ----------
     How many will be there, the two of them included, as Guests counts it: everybody who has said yes to dinner. told: what they told last. Is what they told another number than the count was then, because they know of two more, that
     stays so, and only somebody who comes or can't come since then makes it out of date */
  const number = (W) => { const f = G.facts(guestsOf(W)), t = W.people.told, sent = now()?.sent || null, base = sent && (t?.final && t.adults + t.children === sent.n ? sent.n - (t.plus || 0) : sent.n); return { now: f.dinnerNow, most: f.dinnerMost, open: f.dayWaiting, later: f.dayNotInvited, sent, off: !!sent && f.dinnerNow !== sent.n && f.dinnerNow !== base }; };
  /* What is kept of it with the list, as "I've sent it" in Guests writes it down: who was in it, and what they eat. It is the last word, whatever day it is, so dinner costs that number from now on.
     plus: by how many it is another number than the count. They know of two more who aren't on the list, or of one who won't stay for dinner */
  const written = (W, n) => { const S = { ...guestsOf(W), told: null }, f = G.facts(S), plus = n - f.dinnerNow, adults = Math.max(0, f.dinnerAdults + plus); G.CHANGE.tell(S); return { ...(S.told || { on: S.today, evening: 0, ids: [], food: {}, us: ["", ""] }), adults, children: n - adults, final: true, ...(plus && { plus }), no: (W.people.told?.no || 0) + 1 }; };
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  /* it is asked for when the venue has asked, and in the four weeks before the day whether it has or not */
  const wants = (W) => { const v = now(), { today, day } = W.day; return !!v && (!!v.asked || !v.sent && !!today && !!day && days(today, day) >= 0 && days(today, day) <= 28); };

  return { set, get is() { return now(); }, get busy() { return busy; }, on: (f) => { seen.add(f); return () => seen.delete(f); }, choose, answer, send, alike, lay, take, leave, differences, number, written, wants, doorway, deep, body, walled,
    /* a venue in memory, for the demo (venue-demo.js). The app leaves that file out */ get play() { return play; }, demo: (make) => { play = make({ now, get is() { return is; }, set is(v) { is = full(v); }, set door(d) { door = d; }, get known() { return known; }, news: () => tell("news") }); } };
})();
Core.venue = Venue; // CORE.core.venue: there the app hands over what the venue has told them (wedding-tools/host/open.mjs), and there the tools find it
