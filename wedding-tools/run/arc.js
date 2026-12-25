/* ===== the arc: the day as one picture =====
   From the first thing in the morning to the last song, open at the bottom. Each thing is a piece as long as it takes, the ceremony is a seal with two rings. What goes on beside it lies outside: somebody arrives, a thing of their own, or the shorter one of two at the same time.
   A piece that is long enough has its name inside. All others have it outside, along the ring (named).
     arcOf(S, scale)   the day as its picture, and nothing of a page in it: { scale, list, hours }.  list: [{ id, a, b, out, seal, tag, lab }], a and b in degrees from the top, out: it lies outside, tag: its name inside, lab: its name outside.  scale: the one of a moment ago, for as long as somebody turns a piece. Otherwise the ring would turn under their hand
     Arc               the same on the page. It is told where everything belongs, and springs bring it there from wherever it is just now. So nothing is ever cut short, and the next press waits for nothing
       Arc.show(S, { hot, held, only, sub, lag, quick })   hot: what the pointer or the keyboard is on.  held: what is in the hand.  only: (x) => whose piece is full, the others step back.  lag: (x) => ms that it waits
       Arc.at(e)       what lies under the pointer, or null.   Arc.angle(e), Arc.minute(degrees)   where the pointer is, and which minute that is
       Arc.was(x, S)   the place it was in stays there as a dashed line, until Arc.was(null).  S: the day before the change, when the picture is already the one after it
       Arc.begin()     the day draws itself, from the morning to the night. Arc.land(): somebody takes hold of it, so it is there
       Arc.start(id), Arc.ends(), Arc.drag(id, degrees)   where a piece begins, how far it can be turned, and that it is there now
       Arc.like(angles, now)   the pieces go to where they stand in another picture of the same day, until Arc.like(null): so the arc becomes the one on their phone.  angles: Map of id to [from, to].  now: they are there already
       Arc.tint(full, minute)   the colour of that hour. Arc.span(S) says between which two that is */
const { arcOf, Arc } = (() => {
const OPEN = 150, RING = 213.5, OUT = 245.5, THICK = 18.5, DOT = 5.4, SEAL = 35, LEAST = 3.4, RAD = Math.PI / 180, SVG = "http://www.w3.org/2000/svg";
const ARRIVES = new Set(["flowers", "cake", "photographer", "leaves"]), shorter = (x) => (x.what === "Photographer leaves" ? "Photographer" : shortName(x).endsWith("…") ? `${x.what.split(" ")[0].slice(0, 12)}…` : ""), mid = (n, a, b) => Math.min(b, Math.max(a, n));

/* ---------- how long it is drawn, and on what scale ----------
   Dancing goes on from the first dance until the last song, and the evening guests arrive until something else begins. A moment has the width of ten minutes, or nobody could take hold of it */
const until = (x, next, S) => (x.id === "dance" ? Math.max(x.at + 20, S.list.find((y) => y.id === "last")?.at ?? x.at + 180) : x.id === "last" ? x.at + 20 : x.id === "evening" && !x.long ? mid(next ?? x.at + 30, x.at + 10, x.at + 45) : x.at + Math.max(10, x.long));
/* Between getting dressed and dinner most happens, so an hour there is twice as long as one in the morning or at night. Inside of each of the four parts an hour is an hour */
const scaleOf = (S) => {
  const l = S.list, from = l[0]?.at ?? 510, to = Math.max(from + 240, ...l.map((x) => until(x, null, S))), dinner = l.find((x) => x.id === "dinner")?.at, marks = [from, S.at - 90, mid(dinner ?? S.at + 195, S.at + 90, S.at + 300), S.evening + 30, to].map((t) => mid(t, from, to)), wide = marks.slice(1).map((t, i) => Math.max(0, t - marks[i]) * [.47, 1, .78, .41][i]);
  const all = wide.reduce((n, w) => n + w, 0), rest = all - wide[1], k = wide[1] && wide[1] < all * .4 ? all * .6 / rest : 1; let a = -OPEN; const sum = wide[1] && k !== 1 ? all : wide.reduce((n, w) => n + w, 0), knots = [[from, a]];
  wide.forEach((w, i) => { if (!w) return; a += (k === 1 ? w : i === 1 ? all * .4 : w * k) / sum * 2 * OPEN; knots.push([marks[i + 1], a]); }); return knots;
};
const along = (knots, v, from, to) => { let i = 1; while (i < knots.length - 1 && v > knots[i][from]) i++; const a = knots[i - 1], b = knots[i]; return a[to] + (v - a[from]) * (b[to] - a[to]) / (b[from] - a[from]); };
const angleOf = (scale, minute) => along(scale, minute, 0, 1), minuteOf1 = (scale, angle) => along(scale, angle, 1, 0);

const arcOf = (S, scale = scaleOf(S)) => {
  const ang = (t) => angleOf(scale, t), ring = S.list.filter((x) => !x.own && !ARRIVES.has(x.id)), end = new Map(ring.map((x, i) => [x.id, until(x, ring[i + 1]?.at, S)]));
  /* two things at the same time: the shorter one lies outside, as whoever arrives does. Speeches in the middle of dinner are such a thing */
  const under = (x) => x.id !== "ceremony" && ring.some((y) => y !== x && y.at <= x.at && end.get(y.id) >= end.get(x.id) && (y.at < x.at || end.get(y.id) > end.get(x.id))), inner = ring.filter((x) => !under(x)), list = [];
  inner.forEach((x, i) => { const next = inner[i + 1]?.at, to = next > x.at ? Math.min(next, end.get(x.id)) : end.get(x.id), a = ang(x.at) + .36, b = Math.max(ang(to) - .36, a + 1.6); list.push({ id: x.id, a, b, out: false, seal: x.id === "ceremony", tag: x.id === "dance" ? (x.what === "First dance" ? "Dancing" : x.what) : nameOf1(x), lab: shortName(x), lab2: shorter(x) }); });
  /* nothing is so thin that nobody could take hold of it, and nothing lies on something else: what comes next makes way */
  let free = -OPEN; for (const p of list) { p.a = Math.max(p.a, free); p.b = Math.max(p.b, p.a + LEAST); free = p.b + .72; } free = OPEN; for (const p of [...list].reverse()) { if (p.b <= free) break; p.b = free; p.a = Math.min(p.a, p.b - LEAST); free = p.a - .72; }
  const beside = S.list.filter((x) => !inner.includes(x)).map((x) => { const half = DOT / OUT / RAD, long = x.long > 15 ? (ang(x.at + x.long) - ang(x.at)) / 2 : 0; return { id: x.id, c: ang(x.at) + long, half: Math.max(half, long), out: true, seal: false, tag: "", lab: shortName(x), lab2: shorter(x) }; }).sort((x, y) => x.c - y.c);
  for (let n = 0; n < 12; n++) for (let i = 1; i < beside.length; i++) { const p = beside[i - 1], q = beside[i], close = p.half + q.half + 1 - (q.c - p.c); if (close > .01) { p.c -= close / 2; q.c += close / 2; } }
  for (const { c, half, ...x } of beside) list.push({ ...x, a: c - half, b: c + half });
  const [from] = scale[0], [to] = scale.at(-1), step = to - from > 600 ? 180 : to - from > 300 ? 120 : 60, hours = []; for (let t = Math.ceil((from + 15) / step) * step; t < to; t += step) hours.push({ a: ang(t), text: t === 720 ? "noon" : t === 1440 ? "midnight" : String(Math.floor(t / 60) % 12 || 12), word: t % 720 === 0 });
  return { scale, list, hours };
};

/* ---------- drawing ---------- */
const f2 = (n) => n.toFixed(2), pt = (r, deg) => { const q = deg * RAD; return [r * Math.sin(q), -r * Math.cos(q)]; };
/* a piece between two circles, with round corners */
const piece = (r0, r1, a, b, soft) => {
  a *= RAD; b *= RAD; if (b - a < .0008 || r1 - r0 < .2) return ""; const c = Math.min(soft, (r1 - r0) / 2, (b - a) * r0 * .49), at = (x, r) => `${f2(r * Math.sin(x))} ${f2(-r * Math.cos(x))}`, o = Math.asin(c / (r1 - c)), i = Math.asin(c / (r0 + c)), e1 = (r1 - c) * Math.cos(o), e0 = (r0 + c) * Math.cos(i), far = (x) => +(b - a - 2 * x > Math.PI), turn = `${f2(c)} ${f2(c)} 0 0 1 `;
  return `M${at(a + o, r1)}A${r1} ${r1} 0 ${far(o)} 1 ${at(b - o, r1)}A${turn}${at(b, e1)}L${at(b, e0)}A${turn}${at(b - i, r0)}A${r0} ${r0} 0 ${far(i)} 0 ${at(a + i, r0)}A${turn}${at(a, e0)}L${at(a, e1)}A${turn}${at(a + o, r1)}Z`;
};
const line = (r, a, b, back = false) => `M${pt(r, back ? b : a).map(f2).join(" ")}A${f2(r)} ${f2(r)} 0 ${+(b - a > 180)} ${+!back} ${pt(r, back ? a : b).map(f2).join(" ")}`;
const make = (name, attrs = {}, ...kids) => { const e = document.createElementNS(SVG, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; }, put = (e, attrs) => { for (const [k, v] of Object.entries(attrs)) if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); };
/* the day has one colour that gets deeper towards the night: pale for a usual time, full for one that somebody has said */
const tint = (full, u) => { const [a, b, c] = full ? ["--sure0", "--sure1", "--sure2"] : ["--day0", "--day1", "--day2"], [x, y, v] = u < .5 ? [a, b, u * 2] : [b, c, u * 2 - 1]; return `color-mix(in srgb, var(${x}), var(${y}) ${Math.round(v * 100)}%)`; };

/* ---------- the names outside ----------
   Each stands at its piece. Where two would touch they make way for each other, and one that would have to go too far from its piece stands a line further out. Whoever comes or goes has the name beside the dot. For what finds no room at all the middle says it */
const named = (list, wide, px) => {
  /* its whole name inside, or the short one, or none */
  for (const p of list) if (!p.out && !p.seal) { const room = (p.b - p.a) * RAD * RING - 18; p.tag = [p.tag, p.lab].find((t) => t && wide(t, px + .5) < room) || ""; }
  const GAP = 1.7, END = OPEN + 4, mid1 = (p) => (p.a + p.b) / 2, half = (t) => wide(t, px) / 247 / RAD / 2, out = new Map(), lanes = [[], []], put = (p, lane, c, w, t) => { lanes[lane].push([c - w, c + w]); out.set(p.id, { lane, c, by: c - mid1(p), t }); }, free = (n, c, w) => Math.abs(c) + w < END && lanes[n].every(([x, y]) => c + w + GAP < x || c - w - GAP > y);
  const walls = list.filter((p) => p.seal || p.out).map((p) => ({ at: mid1(p), c: mid1(p), w: p.seal ? 7.6 : (p.b - p.a) / 2 - .6 })), far = []; let near = list.filter((p) => !p.out && !p.seal && p.lab && !p.tag).map((p) => ({ p, at: mid1(p), w: half(p.lab), reach: (p.b - p.a) / 2 + 5 }));
  for (;;) {
    for (const x of near) x.c = mid(x.at, x.w - END, END - x.w); const l = [...near, ...walls].sort((x, y) => x.at - y.at);
    for (let n = 0, more = true; more && n < 80; n++) { more = false; for (let i = 1; i < l.length; i++) { const x = l[i - 1], y = l[i], over = x.w + y.w + GAP - y.c + x.c, k = !!x.p + !!y.p; if (over < .01 || !k) continue; if (x.p) x.c -= over / k; if (y.p) y.c += over / k; more = true; } }
    const past = (x) => Math.max(Math.abs(x.c - x.at) - x.reach, Math.abs(x.c) + x.w - END - .01, ...l.filter((y) => y !== x).map((y) => x.w + y.w + GAP * .4 - Math.abs(x.c - y.c))), worst = near.filter((x) => past(x) > 0).sort((x, y) => past(y) - past(x))[0]; if (!worst) break; near = near.filter((x) => x !== worst); far.push(worst.p);
  }
  for (const x of near) put(x.p, 0, x.c, x.w, x.p.lab); for (const x of walls) lanes[0].push([x.c - x.w, x.c + x.w]);
  const beyond = (p) => { for (const t of [p.lab, p.lab2]) if (t) for (let n = 0; n <= 8; n++) for (const c of [mid1(p) + n, mid1(p) - n]) if (free(1, c, half(t))) return put(p, 1, c, half(t), t); };
  for (const p of list) if (p.out && p.lab) { const on = [p.lab, p.lab2].filter(Boolean).flatMap((t) => { const s = (p.b - p.a) / 2 + 1.4 + half(t), way = Math.abs(mid1(p)) > 100 ? -1 : 1; return [[t, s * way], [t, -s * way]]; }).find(([t, by]) => free(0, mid1(p) + by, half(t))); if (on) put(p, 0, mid1(p) + on[1], half(on[0]), on[0]); else beyond(p); }
  far.forEach(beyond); return out;
};

/* ---------- what moves ----------
   x: where it is, to: where it belongs. k: how strongly it is drawn there, d: how soon it comes to rest. wait: how long it stays before that */
const spring = (x, k = 210, d = 24) => ({ x, v: 0, to: x, k, d, wait: 0 });
const step = (s, dt) => { if (s.wait > 0) { s.wait -= dt * 1000; return true; } if (s.x === s.to && !s.v) return false; const n = Math.ceil(dt / .004) || 1, h = dt / n; for (let i = 0; i < n; i++) { s.v += ((s.to - s.x) * s.k - s.v * s.d) * h; s.x += s.v * h; } if (Math.abs(s.to - s.x) < .004 && Math.abs(s.v) < .02) { s.x = s.to; s.v = 0; } return true; };

const Arc = (() => {
  const B = new Map(); let el = null, svg, G = {}, S = null, pic = null, how = {}, frame = 0, last = 0, drawing = false, size = 480, old = "", timer = 0, probe = null, names = new Map(); const WIDE = new Map(), hand = spring(0, 190, 26);
  const mount = (box) => {
    if (box.firstChild) { if (el === box) return; box.replaceChildren(); } el = box; B.clear(); pic = null; old = ""; el.innerHTML = `<svg viewBox="-240 -240 480 480" aria-hidden="true"></svg><div class="mid1"><div class="big1"></div><div class="txt1"><div class="what1"></div><div class="sub1"></div></div></div><div class="date1"></div>`; svg = el.firstChild; WIDE.clear(); names = new Map(); svg.append(G.up = make("path", { id: "lab-up", fill: "none" }), G.down = make("path", { id: "lab-down", fill: "none" }), probe = make("text", { class: "probe" }));
    /* the names were measured before their letters had come */ const again = () => { WIDE.clear(); if (S && el === box) show(S, { ...how, still: !frame }); }, letters = globalThis.document?.fonts; if (letters?.status !== "loaded") letters?.ready.then(again);
    for (const k of ["thread", "hours", "was", "bodies", "hand"]) svg.append(G[k] = make("g", { class: k })); G.thread.append(G.line = make("path", { fill: "none" })); G.was.append(G.ghost = make("path", { fill: "none" })); G.hand.append(G.dot = make("circle", { r: 4.5 }));
  };
  const wide = (t, px) => { const k = `${px} ${t}`; if (!WIDE.has(k)) { probe.style.fontSize = `${px}px`; probe.textContent = t; WIDE.set(k, probe.getComputedTextLength() || t.length * px * .53); } return WIDE.get(k); };
  const body = (p) => {
    let b = B.get(p.id); if (b) return b; const id = `way-${p.id}`, g = make("g", { class: "bd", "data-id": p.id }), hit = make("path", { class: "hit" }), path = make("path", { class: "pc" }), way = make("path", { id, fill: "none" }), on = make("textPath", { href: `#${id}`, startOffset: "50%" }), tag = make("text", { "text-anchor": "middle" }, on), lon = make("textPath", { href: "#lab-up", startOffset: "50%" }), lab = make("text", { class: "lb", "text-anchor": "middle" }, lon); g.append(hit, path, way, tag, lab);
    b = { g, hit, path, way, on, tag, lab, lon, la: spring((p.a + p.b) / 2), ll: spring(0), lo: spring(0, 260, 26), back1: false, a: spring(p.a), b: spring(p.b), r: spring(p.out ? OUT : RING), h: spring(p.out ? DOT : THICK), o: spring(0, 260, 22), g1: spring(0, 420, 25), room: 0, text: "" }; b.o.to = 1;
    if (p.seal) { b.disc = make("circle", { class: "disc" }); b.rings = make("g", { class: "rings" }, make("circle", { cx: -6, r: 9.6 }), make("circle", { cx: 6, r: 9.6 })); g.append(b.disc, b.rings); } G.bodies.append(g); B.set(p.id, b); return b;
  };
  const top = () => { const seal = B.get("ceremony"); if (seal && G.bodies.lastChild !== seal.g) G.bodies.append(seal.g); const up = how.held && B.get(how.held); if (up && G.bodies.lastChild !== up.g) G.bodies.append(up.g); };

  const paint = () => {
    const byId = new Map(S.list.map((x) => [x.id, x])), from = pic.scale[0][1], to = pic.scale.at(-1)[1], k = size / 480;
    for (const [id, b] of B) {
      const x = byId.get(id), out = b.gone, o = Math.max(0, b.o.x), lift = b.g1.x, a = b.a.x, z = b.b.x, r = b.r.x, beside = Math.min(1, Math.max(0, (r - RING) / (OUT - RING))), half = Math.max(0, b.h.x * o + lift * (beside > .5 ? 1.8 : 2.4)); if (out && o < .02) { b.g.remove(); B.delete(id); continue; }
      put(b.path, { d: piece(r - half + (beside < .5 ? lift * 1.2 : 0), r + half + (beside < .5 ? lift * 1.2 : 0), a - lift * .3 * beside, z + lift * .3 * beside, 8 - beside * 2.4) }); if (!x) continue;
      put(b.hit, { d: beside > .5 ? piece(233, 260, Math.min(a, (a + z) / 2 - 3), Math.max(z, (a + z) / 2 + 3), 2) : piece(188, 236, a, z, 2) });
      const seen1 = Math.min(1, Math.max(0, b.lo.x)) * Math.min(1, o); if (seen1 > .01) { const c = b.la.x, back = Math.abs(c) > (b.back1 ? 97 : 103); if (back !== b.back1) { b.back1 = back; b.lon.setAttribute("href", back ? "#lab-down" : "#lab-up"); } b.lab.setAttribute("transform", `rotate(${f2(back ? c - 180 : c)}) translate(0 ${f2((back ? 1 : -1) * (b.ll.x * G.lane + lift * (beside > .5 ? 1 : 3)))})`); } b.lab.style.opacity = f2(seen1); b.lab.style.display = seen1 > .01 ? "" : "none";
      if (b.disc) { const [cx, cy] = pt(r, (a + z) / 2), s = mid((z - a) * RAD * RING / 2 + 2, 24, SEAL) * o + lift * 2; put(b.disc, { cx: f2(cx), cy: f2(cy), r: f2(s) }); b.rings.setAttribute("transform", `translate(${f2(cx)} ${f2(cy)}) scale(${f2(Math.max(0, o) * (.94 + lift * .06))})`); }
      const long = (z - a) * RAD * r; /* below the middle the words turn round, or they would stand on their heads */ if (b.text && beside < .5) { const back = Math.abs((a + z) / 2) > (b.back ? 96 : 102), to = (back ? 1 : -1) * 4.7 / Math.min(1, k * 1.04); b.back = back; put(b.way, { d: line(r + to, a, z, back) }); } b.tag.style.opacity = b.text && beside < .5 && !b.disc && long > b.room + 18 ? Math.min(1, Math.max(0, o * 2.4 - 1.4)) : 0;
    }
    const seal = B.get("ceremony"), sa = seal ? (seal.a.x + seal.b.x) / 2 : 999; for (const e of G.hours.children) e.classList.toggle("off", Math.abs(e.dataset.a - sa) < 12); const [hx, hy] = pt(185, hand.x); put(G.dot, { cx: f2(hx), cy: f2(hy) }); put(G.line, { d: line(RING, from + 1, to - 1) });
    if (drawing && seal) count(Math.min(S.at, Math.round(minuteOf1(pic.scale, seal.a.x) / 10) * 10), false);
  };
  const all1 = (b) => [b.a, b.b, b.r, b.h, b.o, b.g1, b.la, b.ll, b.lo], tick = (now) => { const dt = Math.min(.034, Math.max(0, (now - last) / 1000)) / Move.slow; last = now; let more = step(hand, dt); for (const b of B.values()) for (const s of all1(b)) more = step(s, dt) || more; more = hops() || more; paint(); frame = more ? requestAnimationFrame(tick) : 0; };
  const rest = () => { cancelAnimationFrame(frame); frame = 0; hops(true); for (const b of B.values()) for (const s of all1(b)) { s.x = s.to; s.v = s.wait = 0; } hand.x = hand.to; hand.v = 0; paint(); };
  const go = () => { if (Move.calm.matches) return rest(); if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  /* ---------- the hour in the middle ----------
     Each digit that becomes another one makes way for it, up when it gets later and down when it gets earlier */
  let shown = null; const count = (m, rolls = true) => {
    const box = $(".big1", el), t = clock(m), was = shown; if (was?.t === t) return; shown = { t, m }; if (!rolls || !was || Move.calm.matches) { box.replaceChildren(...[...t].map((c) => cell(c))); return; }
    const up = m >= was.m ? 1 : -1, old1 = [...box.children], cells = [...t].map((c, i) => { const had = old1[i - t.length + old1.length], w = had?.lastChild.textContent; if (w === c) { had.replaceChildren(had.lastChild); had.lastChild.getAnimations().forEach((a) => a.cancel()); return had; } const e = cell(c); if (w) { const o = document.createElement("b"); o.textContent = w; o.className = "old"; e.prepend(o); o.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-56 * up}%)`, opacity: 0 }], { duration: 200 * Move.slow, easing: EASE, fill: "forwards" }).finished.then(() => o.remove(), () => 0); } e.lastChild.animate([{ transform: `translateY(${56 * up}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 280 * Move.slow, easing: "cubic-bezier(.25,1.2,.4,1)" }); return e; }); box.replaceChildren(...cells);
  };
  const cell = (c) => { const e = document.createElement("span"), b = document.createElement("b"); b.textContent = c; e.append(b); return e; };
  const say1 = (q, t) => { const e = $(q, el); if (e.textContent !== t) e.textContent = t; };

  /* a name goes along with its piece. When it finds its place on the other side, or a line further out, it goes and comes again there, and never runs through another one */
  const name1 = (b, nm, now) => { b.hop = null; if (b.lab.textContent !== nm.t) b.lon.textContent = nm.t; b.la.to = nm.c; b.ll.to = nm.lane; if (now) { b.la.x = nm.c; b.ll.x = nm.lane; b.la.v = b.ll.v = 0; } }, hops = (all) => { let n = false; for (const b of B.values()) if (b.hop && (all || b.lo.x < .06)) { name1(b, b.hop, true); b.lo.to = 1; n = true; } return n; };
  const show = (S1, h = {}) => {
    if (!el) return; S = S1; how = h; const w = el.offsetWidth || size, had = pic, grew = w !== size; size = w; pic = arcOf(S, h.held ? pic?.scale : undefined); const k = size / 480, px = k > .93 ? 13 : +(12 / k).toFixed(2), there = new Set(pic.list.map((p) => p.id)), at = new Map(S.list.map((x) => [x.id, x]));
    for (const [id, b] of B) if (!there.has(id) && !b.gone) { b.gone = true; b.o.to = 0; b.o.k = 300; b.o.d = 30; b.g.setAttribute("pointer-events", "none"); }
    if (grew || !had) { WIDE.clear(); G.lane = px + 2.5; put(G.up, { d: line(240.6, -80, 80) }); put(G.down, { d: line(240.6 + px * .71, 100, 260, true) }); }
    if (liked) for (const p of pic.list) { const g = liked.get(p.id); if (!g) continue; const [x, y] = g, w = y > x && !p.out ? (y - x) / 2 : (p.b - p.a) / 2, c = (x + y) / 2; p.a = c - w; p.b = c + w; } if (h.held && h.turn !== undefined) { const p = pic.list.find((y) => y.id === h.held); if (p) { p.b += h.turn - p.a; p.a = h.turn; } } names = named(pic.list, wide, px);
    for (const p of pic.list) {
      const x = at.get(p.id), b = body(p), full = h.only ? h.only(x) : null, sure = !x.usual || h.fresh === x.id, gap = isGap(x), hand1 = h.held === p.id, wait = h.lag?.(x) || 0, quick = h.quick || hand1; if (b.gone) { b.gone = false; b.o.to = 1; b.g.removeAttribute("pointer-events"); }
      for (const [s, to] of [[b.a, p.a], [b.b, p.b]]) { if (Math.abs(s.to - to) > .001 && wait) s.wait = wait; s.to = to; s.k = quick ? 950 : h.held ? 300 : 210; s.d = quick ? 56 : h.held ? 28 : 23; } b.r.to = p.out ? OUT : RING; b.h.to = p.out ? DOT : THICK; b.g1.to = h.hot === p.id || hand1 ? 1 : 0;
      const nm = names.get(p.id); b.lo.to = nm ? 1 : 0; if (!nm) b.hop = null; else { const is = b.lo.x >= .02; b.lab.style.fontSize = `${px}px`; b.la.k = quick ? 950 : 210; b.la.d = quick ? 56 : 24; b.la.wait = wait; if (is && !Move.calm.matches && (b.hop || nm.lane !== b.ll.to || Math.abs(nm.by - b.by) > 6)) { b.hop = nm; b.lo.to = 0; b.lo.k = 700; b.lo.d = 50; } else name1(b, nm, !is); b.by = nm.by; } b.g.classList.toggle("lit", h.hot === p.id || hand1);
      const u = hourOn(x.at), solid = full ?? sure; b.g.style.opacity = h.only && !full ? "var(--aside)" : ""; b.g.classList.toggle("held", hand1); b.path.style.fill = gap ? "var(--hole)" : tint(solid, u); put(b.path, { "stroke-dasharray": gap ? (p.out ? "3 2.6" : "4 4") : "none" }); b.path.style.stroke = gap ? (full ? "var(--indigo)" : "var(--gap)") : "none"; if (b.disc) b.disc.style.fill = tint(full ?? true, u);
      b.g.classList.toggle("on", !!solid && !gap); b.g.classList.toggle("gap", gap); if (b.text !== p.tag || grew || had === null) { b.text = p.tag; b.on.textContent = p.tag; b.tag.style.fontSize = `${f2(px + .5)}px`; b.room = p.tag ? b.tag.getComputedTextLength() || p.tag.length * 7 / k : 0; }
    }
    top(); if (k < .72) pic.hours = []; const key = pic.hours.map((x) => `${f2(x.a)} ${x.text}`).join(); if (key !== old || grew) { old = key; G.hours.replaceChildren(...pic.hours.map(({ a, text, word }) => { const [x, y] = pt(k > .9 ? 176 : 170, a), e = make("text", { x: f2(x), y: f2(y + 4.5 / k), "text-anchor": x < -100 ? "start" : x > 90 ? "end" : "middle" }); e.dataset.a = a; if (!word) e.classList.add("num"); e.style.fontSize = `${f2(k > .93 ? 13 : 12.4 / k)}px`; e.textContent = text; return e; })); }
    const x = at.get(h.hot || h.held) || at.get("ceremony") || S.list[0], p = x && pic.list.find((y) => y.id === x.id); el.classList.toggle("isat", x?.id === (h.hot || h.held) && x?.id !== "ceremony"); if (p) { const c = (p.a + p.b) / 2; if (!el.classList.contains("isat") || !hand.set) hand.x = c; hand.set = true; hand.to = c; } if (x && !drawing) { count(x.at, !h.held && !h.typing); } if (x) { say1(".what1", h.name ?? nameOf1(x)); say1(".sub1", h.sub ?? subOf(x)); } say1(".date1", S.day.day ? dateOf(S.day.day, size) : "");
    if (h.still || !had && !h.begin) rest(); else go();
  };
  /* the seal sets off in the morning and the day opens behind it. Everything can be pressed all the while */
  const begin = () => {
    if (!pic || Move.calm.matches || document.hidden) return; const seal = B.get("ceremony"); clearTimeout(timer); for (const p of pic.list) { const b = B.get(p.id); if (!b || p.seal) continue; b.o.x = 0; b.o.v = 0; b.o.to = 1; b.o.k = 250; b.o.d = 21; b.o.wait = 30 + (p.a + OPEN) / (2 * OPEN) * 560; if (b.lo.to) { b.lo.x = 0; b.lo.v = 0; b.lo.wait = b.o.wait + 90; } }
    if (seal) { drawing = true; const w = seal.b.to - seal.a.to; seal.a.x = -OPEN - w / 2; seal.b.x = -OPEN + w / 2; seal.a.v = seal.b.v = 0; for (const s of [seal.a, seal.b]) { s.k = 58; s.d = 13.6; } } timer = setTimeout(() => { drawing = false; const x = S.list.find((y) => y.id === (how.hot || how.held || "ceremony")); if (x) count(x.at, false); }, 940 * Move.slow); go();
  };
  /* somebody takes hold of it before that is over: then all of it is there at once, and what they hold is where it belongs */
  const land = () => { if (!drawing) return; clearTimeout(timer); drawing = false; rest(); const x = S.list.find((y) => y.id === "ceremony"); if (x) count(x.at, false); };
  const angle = (e) => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / RAD; };
  const was = (x, S0) => { const p = x && pic && (S0 ? arcOf(S0, pic.scale) : pic).list.find((y) => y.id === x.id); if (!p) { G.was?.classList.remove("on"); return; } const [cx, cy] = pt(RING, (p.a + p.b) / 2), s = 24 /* so that it stays clear of the names */; put(G.ghost, { d: p.seal ? `M${f2(cx - s)} ${f2(cy)}a${s} ${s} 0 1 1 ${2 * s} 0a${s} ${s} 0 1 1 ${-2 * s} 0Z` : p.out ? piece(OUT - DOT, OUT + DOT, p.a, p.b, DOT) : piece(RING - THICK, RING + THICK, p.a, p.b, 8) }); G.was.classList.add("on"); };
  const start = (id) => pic.list.find((p) => p.id === id)?.a ?? 0, ends = () => { const p = pic.list.find((y) => y.id === how.held); return [-OPEN + .36, OPEN - (p ? p.b - p.a : 4)]; };
  const drag = (id, deg) => { const b = B.get(id), p = pic.list.find((y) => y.id === id); if (!b || !p) return; p.b += deg - p.a; p.a = deg; b.a.to = p.a; b.b.to = p.b; hand.to = (p.a + p.b) / 2; const nm = names.get(id); if (nm && !b.hop) b.la.to = hand.to + nm.by; go(); };
  let from1 = 0, to1 = 1440; const span = (S) => { from1 = S.list[0]?.at ?? 0; to1 = Math.max(from1 + 60, ...S.list.map((x) => x.at)); }, hourOn = (m) => mid((m - from1) / (to1 - from1), 0, 1);
  /* a small push for what has just come right */
  let liked = null; const like = (m, now) => { liked = m; if (!el || !S) return; show(S, how); if (now) for (const b of B.values()) for (const s of [b.a, b.b]) { s.x = s.to; s.v = 0; } };
  const nudge = (id, v = 8) => { const b = B.get(id); if (b && !Move.calm.matches) { b.g1.v += v; go(); } };
  return { mount, show, begin, land, angle, was, nudge, like, rest, start, ends, drag, span, tint: (full, m) => tint(full, hourOn(m)), minute: (deg) => minuteOf1(pic.scale, deg), degrees: (m) => angleOf(pic.scale, m), at: (e) => e.target.closest?.(".bd")?.dataset.id || null, get svg() { return svg; }, get el() { return el; }, get busy() { return !!frame; } };
})();
return { arcOf, Arc };
})();
