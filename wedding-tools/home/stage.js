/* ===== the picture of their day =====
   Everything the wedding is made of stands on one line: what is settled is drawn, what isn't is dashed, what is next glows. Their photo hangs in the free white above the lowest things.
     Stage.put(place)              a div over the whole page, under the words
     Stage.show(view, how, fresh)  how: "still", "arrive" (the first look of a day: what is settled draws itself), "change" (only what is different moves), "come" (after the first question: everything comes up from the ring). fresh: ids that were settled since they last looked
     Stage.open(id | null)         a thing steps forward, the others go back into lilac, and what the app knows about it stands under it
     Stage.hint(id | null), Stage.fly(rect, id), Stage.ring(x), Stage.fit()
     Stage.on = { open(id), act(op, rect), go(href) }
   Where the line lies and how large everything is, start.js measures once for all of the page: UI.at.
   Stage.plan(things, photo, room) is the rule for where everything stands. It knows no page, so it can be tried alone */
const Stage = (() => {
  /* how large each one stands there at 1920 (a scale), its own width and height, and what it covers left and right at five heights above the line: 0 to 60 px, to 130, to 220, to 330, to 480. Measured once from the lines */
  const SIZE = {
    transport: [.62, 340, 141.2, [2, 211], [0, 194]], flowers: [.92, 323.6, 340, [136, 205], [1, 239], [8, 271], [63, 296]], scent: [.37, 226.6, 340, [0, 84], [0, 84]], cake: [1.02, 216.4, 340, [0, 221], [30, 218], [30, 195], [54, 166], [79, 128]],
    photo: [.4, 340.2, 224.8, [6, 136], [0, 136]], suit: [.94, 253.6, 470, [70, 164], [38, 194], [1, 234], [0, 238], [0, 238]], rings: [.36, 340.2, 270.6, [0, 122], [6, 118]], outfits: [1.4, 269.2, 340, [0, 377], [20, 296], [46, 178], [56, 155], [61, 148]],
    table: [.88, 309.6, 340, [0, 272], [4, 267], [15, 255], [58, 213]], venue: [.95, 340.2, 179, [0, 323], [20, 307], [72, 254]], music: [.675, 228, 340, [0, 115], [3, 117], [60, 154], [124, 150]], cine: [.42, 340, 291.2, [0, 140], [42, 143]], invites: [.4, 276.2, 340, [0, 109], [1, 110], [50, 63]],
    champagne: [.56, 329, 340, [7, 184], [0, 178], [8, 178]], violin: [.66, 205.4, 340, [0, 135], [26, 124], [21, 123], [31, 43]], turntable: [.5, 340, 171.4, [0, 170], [16, 170]], van: [.72, 340.2, 195.8, [0, 236], [4, 245], [50, 234]], candles: [.5, 258, 340, [0, 129], [12, 92], [12, 56]],
    gift: [.4, 340.2, 315.6, [6, 130], [0, 136]], key: [.34, 331, 340, [0, 113], [25, 112]], coach: [.62, 340, 273.4, [0, 211], [0, 210], [11, 203]], sign: [.7, 175.6, 340, [26, 122], [2, 120], [4, 122], [66, 85]], shoes: [.46, 340.2, 199.4, [1, 156], [0, 85]],
  };
  const sizeOf = (art) => SIZE[art] || SIZE.gift, HEIGHTS = [0, 60, 130, 220, 330, 480];
  /* the only ones that may stand in front of each other, and how: from left edge to left edge, as Ethan chose the picture */
  const NEAR = { "transport flowers": 34, "flowers scent": 216, "scent cake": 50, "cake photo": 202, "photo suit": 46, "suit rings": 134, "rings outfits": 126, "table music": 138, "venue music": 292 };
  const DEEP = ["venue", "transport", "suit", "outfits", "cake", "flowers", "scent", "table", "music", "photo", "rings"], deep = (art) => { const i = DEEP.indexOf(art); return i < 0 ? 5.5 : i; };
  const TALL = new Set(["suit", "outfits"]), WALL = { w: 264, h: 176, up: 130, edge: 7 }; /* their photo on the wall, and how high above the line it hangs */

  /* ---------- where everything stands ---------- */
  /* how far b's left edge is from a's at the least. free 0: as near as the picture has it, 1: nothing in front of anything */
  const apart = (a, b, f, free) => {
    let d = -1e9; for (let i = 0; i < 5; i++) { const p = a.at[i], q = b.at[i]; if (!p || !q) continue; const gap = i < 2 ? 10 : (TALL.has(a.art) || TALL.has(b.art)) && a.h > 300 && b.h > 300 ? 40 : a.wall || b.wall ? 12 : 14; d = Math.max(d, (p[1] - q[0]) * f + gap); }
    const near = a.art === "big" && b.art === "rings" ? a.r - 76 : a.beside && b.art === "table" ? 74 : NEAR[`${a.art} ${b.art}`]; return near === undefined ? d : near * f + (Math.max(d, near * f) - near * f) * free;
  };
  const stand = (l, f, free, air = 0) => { const x = []; l.forEach((b, j) => { let at = 0; for (let i = 0; i < j; i++) at = Math.max(at, x[i] + apart(l[i], b, f, free) + (i === j - 1 || l[j - 1].wall && i === j - 2 ? air : 0)); if (j && !b.wall && !l[j - 1].wall) at = Math.max(at, x[j - 1] + 30 * f); x.push(at); }); const left = Math.min(...l.map((e, i) => x[i] + e.l * f)); return { x: x.map((v) => v - left), w: Math.max(...l.map((e, i) => x[i] + e.r * f)) - left }; };
  const most = (lo, hi, fits) => { if (fits(hi)) return hi; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; } return lo; };
  /* names stand side by side with air between them, each as near as it can be to its own thing: all of them together, with the smallest shifts there are. null when there is no room for them */
  const spread = (l, gap, W) => {
    let c = 0; const off = l.map((e) => { const o = c; c += e.w + gap; return o; }), max = W - (c - gap), B = [], out = []; if (max < 0) return null;
    l.forEach((e, i) => { B.push({ s: e.t - off[i], n: 1 }); while (B.length > 1 && B.at(-2).s / B.at(-2).n > B.at(-1).s / B.at(-1).n) { const b = B.pop(); B.at(-1).s += b.s; B.at(-1).n += b.n; } });
    for (const b of B) { const m = Math.min(max, Math.max(0, b.s / b.n)); for (let i = 0; i < b.n; i++) out.push(m + off[out.length]); } return out;
  };
  /* things: [{ id, art, name, line, short }], left to right. photo: null or { w, h, big, name, line }. room: { w, k, phone, panel: where what is next begins, low: where it ends, ground: how low the line lies, say(text, bold) => its width }
     gives { w, k, x: { id: left edge }, names: [{ id, x, row, line }], wall: { x, up, w, h, left } | null }, in px from the beginning of the line */
  const plan = (things, photo, room) => {
    const { k, phone, say } = room, W = room.w / k, base = things.map((t) => { const [s, w, h, ...at] = sizeOf(t.art); return { ...t, s, h: h * s, at, l: Math.min(...at.map((p) => p[0])), r: Math.max(...at.map((p) => p[1])), beside: !!photo?.big && t.art === "rings" }; });
    const brief = (t) => t.short && !(phone && t.short.endsWith("…")) ? t.short : t.line, words = (t, short) => Math.max(say(t.name, 1), say(short ? brief(t) : t.line)), gap = 24, fit = (l) => phone || stand(l, 1, 0).w <= W ? 1 : most(.6, 1, (f) => stand(l, f, 0).w <= W);
    let l = base, wall = null, f = fit(l);
    /* the photo of the day itself stands on the line, with the rings at its corner */
    if (photo?.big) { const w = photo.w + 20, n = l.findIndex((t) => t.art === "rings"), at = HEIGHTS.slice(0, 5).map((h) => h < photo.h + 20 ? [0, w] : null); wall = { id: "photo", art: "big", at, l: 0, r: w, h: photo.h + 20 }; l = [...l.slice(0, Math.max(0, n)), wall, ...l.slice(Math.max(0, n))]; f = fit(l); }
    /* the other one hangs where it costs the picture the least width: over whatever is low there. Its words stand under it, at its left end or at its right one. They don't get smaller with the picture, so it is asked twice */
    else if (photo) for (const again of [0, 1]) {
      const w = photo.w + WALL.edge * 2, cap = Math.min(w, words(photo) / k / f + 10); let best = null;
      for (let n = 0; n <= base.length; n++) for (const left of [true, false]) { const one = { id: "photo", art: "wall", wall: true, left, at: [null, left ? [0, cap] : [w - cap, w], [0, w], [0, w]], l: 0, r: w, h: 0 }, all = [...base.slice(0, n), one, ...base.slice(n)], cost = stand(all, 1, 0).w - (left ? 1 : 0) - n * .1; if (!best || cost < best.cost) best = { cost, all, one }; }
      l = best.all; wall = best.one; f = fit(l); if (again || f === 1) break;
    }
    /* a phone's strip is as long as its things and their names need it, and never shorter than the screen */
    const long = phone ? Math.max(room.w, stand(l, 1, 0).w * k, base.reduce((s, t) => s + words(t, true) + gap, -gap) + 40) : room.w, wide = long / k, n = l.length;
    /* the tall ones keep out of what is next, at the top right: everything stands closer for that, and when that isn't enough it is smaller */
    const edge = (S) => phone ? 1e9 : Math.min(1e9, ...l.map((t, i) => TALL.has(t.art) ? room.panel / k - 24 - S.x[i] - t.at[3][1] * f : 1e9)), ok = (S) => S.w <= wide && edge(S) >= 0; while (f > .6 && edge(stand(l, f, 0)) < 0) f -= .02;
    const free = most(0, 1, (v) => ok(stand(l, f, v))), air = most(0, n < 5 ? 130 : n < 8 ? 90 : 70, (v) => ok(stand(l, f, free, v))), S = stand(l, f, free, air), x0 = Math.max(0, Math.min((wide - S.w) / 2, edge(S)));
    const at = {}, z = k * f, out = { w: long, k: z, x: at, names: [], wall: null }; l.forEach((t, i) => { at[t.id] = (x0 + S.x[i]) * k; });
    if (wall) out.wall = wall.wall ? { x: at.photo + WALL.edge * z, up: WALL.up * z, w: photo.w * z, h: photo.h * z, left: wall.left } : { x: at.photo + 10 * z, up: 10, w: photo.w * z, h: photo.h * z, big: true };
    /* and so does the photo: where it would touch what is next, it is smaller */
    if (wall?.wall && !phone && room.low && out.wall.x + out.wall.w + 8 > room.panel) { const room4 = room.ground - out.wall.up - WALL.edge - room.low; if (room4 < out.wall.h && !room.last) { const q = Math.max(.5, room4 / out.wall.h); return plan(things, { ...photo, w: photo.w * q, h: photo.h * q }, { ...room, last: true }); } }
    /* the names. First with all their words, then with the short ones, then every now and then one steps down into a second row */
    const own = l.filter((t) => !t.wall).map((t, i) => { const foot = t.at[0] || t.at[1], lo = at[t.id] + foot[0] * k * f, hi = at[t.id] + foot[1] * k * f; return { id: t.id, t0: t, lo, hi, i }; });
    const under = (e, x, w) => x + w * .3 <= e.hi + 12 && x + w * .7 >= e.lo - 12, aim = (e, w) => e.i ? e.lo + Math.max(0, Math.min(72 * k, (e.hi - e.lo - w) * .28)) : e.lo;
    const row = (l, w) => { const q = l.map((e) => ({ t: aim(e, w(e)), w: w(e) })), x = l.length ? spread(q, gap, long) : []; return x && { x, bad: l.map((e, i) => under(e, x[i], q[i].w) ? 0 : 1).reduce((a, b) => a + b, 0) }; };
    const put = (l, x, r, short) => l.forEach((e, i) => out.names.push({ id: e.id, x: x[i], row: r, line: short ? brief(e.t0) : e.t0.line })), nameOf = (e) => e.t0.id === "photo" ? { ...e, t0: { ...e.t0, name: photo.name, line: photo.line, short: photo.line } } : e, all = own.map(nameOf);
    for (const short of phone ? [true] : [false, true]) { const r = row(all, (e) => words(e.t0, short)); if (r && (!r.bad || phone)) { put(all, r.x, 0, short); return out; } }
    const one = (e) => say(e.t0.name, 1) + 8 + say(e.t0.short || e.t0.line); let best = null;
    for (const skip of [2, 3, 1.5]) for (const from of [1, 0]) { const down = all.filter((e, i) => skip === 1.5 ? i % 3 !== from : i % skip === from), up = all.filter((e) => !down.includes(e)), a = row(up, (e) => words(e.t0, true)), b = row(down, one); if (a && b) { const bad = a.bad + b.bad + down.length * .1; if (!best || bad < best.bad) best = { bad, up, down, a, b }; } }
    if (best) { put(best.up, best.a.x, 0, true); put(best.down, best.b.x, 1, true); } else { const w = long / all.length; put(all, all.map((_, i) => i * w), 0, true); out.tight = w - gap; } out.names.sort((a, b) => all.findIndex((e) => e.id === a.id) - all.findIndex((e) => e.id === b.id));
    return out;
  };

  /* ---------- on the page ---------- */
  const T = new Map(), E = {}, on = {}; const lost = new Set(); let V = null, P = null, G = null, opened = null, over = null, rest = 0, landing = null, alone = false, dx = 0;
  const make = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; }, tall = (ms) => Still.calm() ? 0 : ms, EASE = "cubic-bezier(.22,1,.36,1)";
  const go = (e, href) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; if (on.go) { e.preventDefault(); on.go(href); } };
  /* how wide some words are, in the letters they will have */
  const say = (() => { const g = document.createElement("canvas").getContext("2d"), seen = new Map(); return (text, bold) => { if (!text) return 0; const small = G.small, font = `${bold ? 500 : 400} ${(bold ? 15 : 14) - (small ? 1 : 0)}px ${getComputedStyle(E.root).fontFamily}`, key = font + text; if (!seen.has(key)) { g.font = font; seen.set(key, Math.ceil(g.measureText(text).width) + 1); } return seen.get(key); }; })();
  const put = (place) => {
    E.root = place; place.classList.add("still"); E.strip = make("div", "strip"); E.pic = make("div", "pic"); E.veil = make("div", "veil"); E.ground = make("div", "ground"); E.caps = make("div", "caps"); E.row = make("div", "facts"); E.pic.append(E.veil, E.ground); E.strip.append(E.pic, E.caps); place.append(E.strip, E.row);
    E.pic.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") point(hit(e)); }); E.pic.addEventListener("pointerleave", () => point(null)); E.pic.addEventListener("click", (e) => { const id = hit(e); if (id || opened) on.open?.(id && id !== opened ? id : null); });
    E.caps.addEventListener("pointerover", (e) => { if (e.pointerType !== "touch") point(e.target.closest(".cap")?.dataset.id || null); }); E.caps.addEventListener("pointerleave", () => point(null)); E.caps.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) { point(e.target.dataset.id); if (G?.phone) near(e.target.dataset.id); } }); E.caps.addEventListener("focusout", () => point(null));
    E.caps.addEventListener("click", (e) => { const id = e.target.closest(".cap")?.dataset.id; if (id) on.open?.(id === opened ? null : id); }); document.fonts?.ready.then(() => { if (V) fit(); });
  };
  const order = () => [...T.values()].sort((a, b) => deep(b.art) - deep(a.art));
  const hit = (e) => { if (alone) return null; const r = E.pic.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (opened && T.get(opened)?.hit(x, y)) return opened; const t = order().find((t) => t.hit(x, y)); return t ? t.id : null; };
  const point = (id) => { if (over === id) return; const was = over; over = id; clearTimeout(rest); E.pic.classList.toggle("can", !!id); for (const b of E.caps.children) b.classList.toggle("at", b.dataset.id === id); if (was && was !== opened) T.get(was)?.hot(false); if (id) rest = setTimeout(() => { if (over === id && opened !== id) T.get(id)?.hot(true); }, 70); };

  /* their photo: on the wall in a thin frame, or, after the day, large and on the line */
  const print = () => {
    const box = make("div", "thing print"), img = make("img"), S = { x: 0, y: 0, w: 0, h: 0 }; img.alt = ""; img.decoding = "async"; img.draggable = false; box.append(img); E.pic.append(box); box.style.opacity = 0; img.onload = () => { box.style.opacity = 1; if (!Still.calm()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }; let src = ""; img.onerror = () => { lost.add(src); if (V?.photo) settle(false); };
    const no = () => {}; return { box, S, id: "photo", art: "wall", put: (w, B) => { Object.assign(S, { x: w.x, y: B - w.up - w.h, w: w.w, h: w.h }); box.classList.toggle("wall", !w.big); Object.assign(box.style, { left: S.x + "px", top: S.y + "px", width: S.w + "px", height: S.h + "px" }); const now = w.w * Math.min(2, devicePixelRatio || 1) > 960 ? V.photo.large : V.photo.small || V.photo.large; if (src !== now) img.src = src = now; }, hit: (x, y) => x > S.x - 8 && x < S.x + S.w + 8 && y > S.y - 8 && y < S.y + S.h + 8, off: () => box.remove(), hot: no, hint: no, look: no, draw: no, back: no, blank: no };
  };
  /* its own shape, inside what a wall has room for */
  const shape = (p) => { if (!p || lost.has(p.small) || lost.has(p.large)) return null; const r = Math.min(1.6, Math.max(.72, (p.width || 3) / (p.height || 2))), big = V.phase === "after"; if (big) { const h = Math.min(357, 536 / r); return { w: h * r, h, big, name: p.name, line: p.line }; } const w = r >= 1.2 ? WALL.w : 190 * r; return { w, h: Math.min(190, w / r), name: p.name, line: p.line }; };
  const shown = (v) => (v.phase === "after" && v.photo ? v.things.filter((t) => !/^(outfits|suit)$/.test(t.art)) : v.things), closed = (v) => ["day", "after", "past"].includes(v.phase);
  const wants = (t, v) => ({ ink: t.state === "settled" || t.art === "table" && !!t.half, half: t.art === "table" && t.state !== "settled" && !!t.half, next: t.state === "next", second: t.art === "rings" && closed(v) });

  /* everything goes to its place. glide: what stood somewhere else moves there, instead of being there */
  const settle = (glide) => {
    G = UI.at; const v = V, list = shown(v); P = plan(list, v.photo && shape(v.photo), { w: G.W - G.x * 2, k: G.k, panel: G.side - G.x, low: G.low, ground: G.ground, phone: G.phone, say }); const top = G.phone ? G.top : 0, B = G.ground - top, was = new Map([...T].map(([id, t]) => [id, [t.S.x, t.S.k]]));
    E.strip.style.top = top + "px"; E.strip.style.height = G.phone ? "396px" : ""; E.pic.style.width = E.caps.style.width = G.phone ? P.w + G.x * 2 + "px" : ""; E.ground.style.top = B + "px"; E.ground.style.left = E.ground.style.right = G.x + "px"; E.caps.style.top = B + 9 + "px"; E.caps.style.left = "0"; E.root.classList.toggle("tiny", G.small); E.root.classList.toggle("hand", G.phone);
    for (const t of list) { const e = T.get(t.id); e.put(G.x + P.x[t.id], B, P.k * sizeOf(t.art)[0]); e.box.style.zIndex = opened === t.id ? "" : 0; const old = was.get(t.id); if (glide && old && Math.abs(old[0] - e.S.x) > 1 && !Still.calm()) e.box.animate([{ transform: `translateX(${old[0] - e.S.x}px)` }, { transform: "none" }], { duration: 480, easing: EASE }); } if (P.wall) T.get("photo")?.put({ ...P.wall, x: G.x + P.wall.x }, B); else if (T.has("photo")) T.get("photo").box.style.display = "none";
    names(); if (alone) lonely(); if (opened) facts();
  };
  /* the names are the buttons. They stand in the page from left to right, so the Tab key goes that way too */
  const names = () => {
    const l = shown(V), had = new Map([...E.caps.children].map((b) => [b.dataset.id, b])), all = [...P.names]; if (P.wall && !P.wall.big) { const w = Math.max(say(V.photo.name, 1), say(V.photo.line)), x = P.wall.left ? P.wall.x : P.wall.x + P.wall.w - w, i = all.findIndex((n) => n.x > x); all.splice(i < 0 ? all.length : i, 0, { id: "photo", x, wall: true, line: V.photo.line }); }
    for (const [i, n] of all.entries()) {
      const t = n.id === "photo" ? { name: V.photo.name, say: `${V.photo.name}${V.photo.line ? `, ${V.photo.line}` : ""}. Your photo.`, state: "settled" } : l.find((t) => t.id === n.id); let b = had.get(n.id); if (!b) { b = make("button", "cap"); b.type = "button"; b.dataset.id = n.id; b.append(make("b"), make("span")); } had.delete(n.id);
      b.children[0].textContent = t.name; b.children[1].textContent = n.line; b.className = `cap${t.state === "settled" ? " is-ink" : ""}${t.hot ? " now" : ""}${n.row ? " low" : ""}${n.wall ? " under" : ""}${opened === n.id ? " up" : ""}`; b.setAttribute("aria-label", t.say || t.name); b.setAttribute("aria-expanded", String(opened === n.id));
      b.style.left = G.x + n.x + "px"; b.style.top = n.wall ? -9 - P.wall.up + WALL.edge * P.k + 4 + "px" : ""; b.style.maxWidth = P.tight ? P.tight + "px" : ""; if (E.caps.children[i] !== b) E.caps.insertBefore(b, E.caps.children[i] || null);
    }
    for (const b of had.values()) b.remove();
  };

  /* ---------- a thing steps forward ---------- */
  const facts = () => {
    const id = opened, t = id === "photo" ? { name: V.photo.name, facts: [{ what: V.photo.name, more: V.photo.line, word: "Open the Timeline", href: V.photo.href }] } : V.things.find((t) => t.id === id); if (!t) return; const at = [...E.row.querySelectorAll("a, button")].indexOf(document.activeElement); E.row.replaceChildren(); if (G.phone) E.row.append(make("h2", "", t.name));
    const cols = make("div", "cols"), twice = V.next?.thing === id && !G.phone, press = (b, op) => b.addEventListener("click", () => on.act?.(op, b.getBoundingClientRect()));
    if (!twice) for (const c of t.choices || []) { const b = make("button", "pick"); b.type = "button"; b.append(make("b", "", c.name), make("b", "", c.price), make("span", "", c.note), make("span", "", c.leaves)); press(b, c.op); cols.append(b); }
    for (const f of t.facts || []) { const a = make("a", "fact"); a.href = f.href; a.append(make("b", "", f.what), make("span", "", f.more), make("i", "", f.word)); a.addEventListener("click", (e) => go(e, f.href)); cols.append(a); }
    if (t.do && !twice && !(t.choices || []).length) { const d = make("div", "do"), b = make("button", "btn soft", t.do.word); b.type = "button"; press(b, t.do.op); d.append(b); cols.append(d); } E.row.append(cols);
    if (at >= 0) { const l = E.row.querySelectorAll("a, button"); (l[Math.min(at, l.length - 1)] || E.caps.querySelector(`[data-id="${id}"]`))?.focus({ preventScroll: true }); } if (G.phone) { E.row.style.left = G.x + "px"; E.row.style.top = G.next + "px"; E.row.style.maxWidth = ""; return; } const all = G.W - G.x * 2; E.row.style.maxWidth = all + "px"; E.row.classList.remove("wide"); E.row.classList.toggle("wide", E.row.scrollWidth > all + 1); const w = E.row.offsetWidth, n = P.names.find((n) => n.id === id), x = n ? n.x : P.wall.x; E.row.style.left = Math.max(G.x, Math.min(G.x + x, G.W - G.x - w)) + "px"; E.row.style.top = G.ground + (n ? 9 + 10 + 28 : 14) + "px";
  };
  const open = (id) => {
    if (id && !T.has(id)) id = null; if (id === opened) { if (id) facts(); return; } const was = opened, inside = E.row.contains(document.activeElement); opened = id; if (was) { const t = T.get(was); t?.box.classList.remove("up"); t?.hot(false); if (t) t.box.style.zIndex = 0; } E.root.classList.toggle("one", !!id);
    for (const b of E.caps.children) { b.classList.toggle("up", b.dataset.id === id); b.setAttribute("aria-expanded", String(b.dataset.id === id)); b.tabIndex = id && b.dataset.id !== id ? -1 : 0; } if (!id) { E.row.replaceChildren(); if (inside) E.caps.querySelector(`[data-id="${was}"]`)?.focus({ preventScroll: true }); return; }
    const t = T.get(id); t.box.classList.add("up"); t.box.style.zIndex = ""; if (V.things.find((x) => x.id === id)?.state === "settled") t.hot(false); else t.hint(true); facts(); if (G.phone) near(id);
    if (!Still.calm()) [...E.row.querySelectorAll("h2, .cols > *")].forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: 80 + 20 * i, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
  };
  /* on a phone the strip goes to where it is */
  const near = (id, how = "smooth") => { const t = T.get(id); if (!t || !G.phone) return; E.strip.scrollTo({ left: t.S.x + (t.w ? t.w * t.S.k : t.S.w) / 2 - G.W / 2, behavior: Still.calm() ? "auto" : how }); };

  /* ---------- what is new ---------- */
  const show = (v, how = "still", fresh = []) => {
    const first = !V, before = V && new Map(shown(V).map((t) => [t.id, wants(t, V)])), was = alone; alone = how !== "come" && !!UI.asks; V = v; const list = shown(v), born = new Set();
    for (const [id, t] of [...T]) if (id === "photo" ? !v.photo : list.find((x) => x.id === id)?.art !== t.art) { T.delete(id); if (opened === id) open(null); if (Still.calm()) t.off(); else t.box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = t.off; }
    for (const t of list) if (!T.has(t.id)) { const [, w, h] = sizeOf(t.art), e = Still.thing(E.pic, t.art, w, h); e.id = t.id; if (t.art === "rings") e.box.classList.add("sole"); T.set(t.id, e); born.add(t.id); } const hung = v.photo && !T.has("photo"); if (hung) T.set("photo", print());
    if (born.size || hung) { for (const t of order().reverse()) E.pic.append(t.box); E.pic.append(E.veil, E.ground); }
    /* the question is gone without an answer: the ring is one of the things again */
    if (was && !alone && how !== "come") { const r = T.get("rings"); E.root.classList.remove("lone"); dx = 0; r.box.style.translate = r.box.style.transformOrigin = ""; r.S.alone = false; r.S.k = 0; }
    for (const t of list) { const e = T.get(t.id), w = wants(t, v); if (born.has(t.id) || how === "still" && !fresh.includes(t.id)) Object.assign(e.S, w); if (e.art === "table" && (first || how === "still")) e.light(t.state === "settled", -1); } settle(!first && how === "change"); if (how === "still" && !first) for (const t of list) T.get(t.id).look({});
    if (first && G.phone) near(v.next?.thing || "photo", "auto"); if (alone) return; if (how === "come") return come(list); if (how === "arrive") return arrive(list, v, fresh); const wait = landing && now() - landing.t0 < 900 ? Math.max(0, landing.at - now()) : 0, aim = landing?.id; landing = null; let did = false;
    for (const t of list) { const e = T.get(t.id), w = wants(t, v), b = before?.get(t.id), ms = t.id === aim ? wait : 0; if (first ? fresh.includes(t.id) : born.has(t.id)) { if (w.ink && t.art !== "rings") { e.S.ink = true; e.blank(); e.draw(1000, ms + 60); } rise(e.box, ms); did = true; continue; } if (!b || how === "still" && !fresh.includes(t.id)) continue; did = turn(e, b, w, ms, t) || did; }
    if (!did && aim && how === "change" && !Still.calm()) { const e = T.get(aim); if (e?.S.ink) { setTimeout(() => e.hot(true), wait); setTimeout(() => { if (over !== aim) e.hot(false); }, wait + 1100); } }
  };
  const now = () => performance.now(), rise = (box, delay = 0) => { if (!Still.calm()) box.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay, easing: EASE, fill: "backwards" }); };
  /* one thing from how it stood to how it stands now. True when that is something one can see */
  const turn = (e, b, w, ms, t) => {
    if (e.art === "rings") { if (w.second && !b.second) { e.close(1000); return true; } if (w.next !== b.next || !w.second && b.second) e.look(w); return false; }
    if (e.art === "table") { const had = !b.ink ? 0 : b.half ? 1 : 2, has = !w.ink ? 0 : w.half ? 1 : 2; if (had === has) { if (w.next !== b.next) e.look(w); return false; } e.S.next = w.next; if (has === 2) { if (had === 1) e.lay(860, ms); else { e.S.half = false; e.draw(1000, ms); } e.light(true, ms + 760); } else { e.light(false); if (has === 1 && had === 2) e.clear(); else if (has === 1) { e.S.half = true; e.draw(1000, ms); } else { e.S.half = false; e.back(); } } return true; }
    if (w.ink === b.ink) { if (w.next !== b.next) e.look(w); return false; } e.S.next = w.next; if (w.ink) e.draw(1000, ms); else e.back(); return true;
  };
  /* the first look of a day: what is settled draws itself, from left to right, in nine tenths of a second. What was settled since then does it a moment later, so that one sees it */
  const arrive = (list, v, fresh) => {
    const l = list.filter((t) => t.art !== "rings" && wants(t, v).ink), table = T.get("table"); for (const t of list) Object.assign(T.get(t.id).S, wants(t, v)); if (Still.calm()) { for (const t of list) T.get(t.id).look({}); table?.light(!!list.find((t) => t.id === "table" && t.state === "settled")); return; }
    l.forEach((t, i) => { const e = T.get(t.id), late = fresh.includes(t.id); e.ready.then(() => { e.blank(); e.draw(late ? 900 : 620, late ? 420 : 30 + i * (200 / Math.max(1, l.length - 1)), 300); }); }); table?.light(!!list.find((t) => t.id === "table" && t.state === "settled"), 760);
    const r = T.get("rings"); if (r && v.phase === "day") r.ready.then(() => { r.look({ second: false }); setTimeout(() => r.close(1000), 260); });
  };

  /* ---------- the first evening: one ring on the line, and the months along it ---------- */
  const lonely = () => { const r = T.get("rings"); if (!r) return; const B = G.ground - (G.phone ? G.top : 0), w = G.W - G.x * 2, k = G.phone ? .96 : Math.min(1.08, (w / 24 + G.x) / 102, (B - (G.big ? 260 : 190)) / 271); E.root.classList.add("lone"); r.S.alone = true; r.S.second = false; dx = 0; r.box.style.translate = ""; r.put(G.phone ? (P.w + G.x * 2) / 2 - 100 * k : G.W / 2 - 100 * k, B, k); r.look({}); if (G.phone) E.strip.scrollLeft = r.S.x + 100 * k - G.W / 2; };
  /* it rolls along the line to what is pointed at, leans into it and comes to rest */
  const ring = (x) => {
    const r = T.get("rings"); if (!r || !alone || G.phone) return; const to = x === null || x === undefined ? 0 : x - (r.S.x + 100 * r.S.k), way = Math.sign(to - dx); if (Math.abs(to - dx) < 1) return; dx = to; const s = r.box.style; s.transformOrigin = `${8 + 100 * r.S.k}px calc(100% - 8px)`; s.transition = Still.calm() ? "none" : "translate .56s cubic-bezier(.3,.9,.3,1)"; s.translate = `${to}px 0`;
    if (!Still.calm()) r.box.animate([{ rotate: "0deg" }, { rotate: `${way * 7}deg`, offset: .3 }, { rotate: `${way * -2.4}deg`, offset: .68 }, { rotate: "0deg" }], { duration: 640, easing: "ease-in-out" });
  };
  const come = async (list) => {
    const r = T.get("rings"), a = r.box, x1 = G.x + P.x.rings, k1 = P.k * SIZE.rings[0], B = G.ground - (G.phone ? G.top : 0), k = G.phone ? .96 : Math.min(1.08, ((G.W - G.x * 2) / 24 + G.x) / 102, (B - (G.big ? 260 : 190)) / 271), x0 = G.phone ? (P.w + G.x * 2) / 2 - 100 * k : G.W / 2 - 100 * k, others = list.filter((t) => t.art !== "rings");
    /* it sets off from where it is just now, and upright: a lean that is still going on would lift it off the line */
    const from = parseFloat(getComputedStyle(a).translate) || 0; a.style.transition = "none"; for (const m of a.getAnimations()) m.cancel(); a.style.translate = a.style.transformOrigin = ""; if (!Still.calm()) { r.S.alone = true; r.put(x0, B, k); r.look({}); await a.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${x1 - x0 - (1 - k1 / k) * (340.2 * k + 16) / 2}px) scale(${k1 / k})` }], { duration: 600, easing: "cubic-bezier(.5,0,.2,1)" }).finished.catch(() => 0); }
    a.style.transition = ""; dx = 0; r.S.alone = false; r.S.k = 0; r.put(x1, B, k1); r.look({}); E.root.classList.remove("lone"); if (Still.calm()) return; for (const t of others) { const e = T.get(t.id), far = Math.abs(e.S.x - x1) * .5; rise(e.box, far); E.caps.querySelector(`[data-id="${t.id}"]`)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 460, delay: far + 120, fill: "backwards" }); } if (T.has("photo")) rise(T.get("photo").box, 400);
  };

  /* ---------- from the pressed button to the thing ---------- */
  const fly = (from, id) => {
    const t = T.get(id); if (!t || !t.w) return 0; if (G.phone) { near(id); landing = { id, t0: now(), at: now() + tall(260) }; return tall(260); } if (Still.calm() || !from) return 0;
    const r = E.root.getBoundingClientRect(), [u, v] = t.art === "table" ? [.13, .37] : [.34, .97], x0 = from.left + from.width / 2 - r.left, y0 = from.top + from.height / 2 - r.top, x1 = t.S.x + t.w * t.S.k * u, y1 = t.S.y + t.h * t.S.k * v, i = make("i", "pen"), at = (x, y, k) => ({ transform: `translate(${x - 4}px,${y - 4}px) scale(${k})` });
    E.root.append(i); i.animate([at(x0, y0, 1), { ...at(x0 + (x1 - x0) * .42, Math.min(y0, y1) + Math.abs(y1 - y0) * .36 - 16, 1.35), offset: .45 }, at(x1, y1, 1)], { duration: 230, easing: "cubic-bezier(.45,.05,.55,1)" }).onfinish = () => i.remove(); landing = { id, t0: now(), at: now() + 190 }; return 190;
  };
  const hint = (id) => { for (const [k, t] of T) if (k !== opened && t.hinted && k !== id) { t.hinted = false; t.hint(false); } const t = id && T.get(id); if (t && !t.hinted && id !== opened) { t.hinted = true; t.hint(true); } };
  const fit = () => { if (V) settle(false); };
  /* everything that is on its way is at its end */
  const land = () => { if (!V || alone) return; landing = null; for (const t of shown(V)) { const e = T.get(t.id); e.look(wants(t, V)); if (e.art === "table") e.light(t.state === "settled", -1); } };
  return { on, put, show, open, hint, fly, ring, fit, land, plan, SIZE };
})();
