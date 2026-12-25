/* ===== the things of the wedding, each one a drawing =====
   Real lines (money/art, the same files as in Money) on canvases of their own, so that one can draw itself, fade and step forward without its neighbours. What is settled is ink, pale at the top and full at its foot. What is open is a dashed outline with a breath of violet in it.
     const t = Still.thing(place, art, w, h)   w and h in the drawing's own units, so its place is known before its lines are there
     t.put(x, foot, k)           where it stands and how large.  t.look({ ink, half, second, next })  how it stands there, at once
     t.draw(ms, delay)           it draws itself in fresh ink, which then dries.  t.back()  to the dashes again
     t.hint(on)                  an open one sketches itself, faintly.  t.hot(on)  a settled one runs through its lines once more.  t.hit(x, y)  is the pointer on it
   The table is two drawings: the cloth is there as soon as dinner is booked (half), what stands on it comes with the menu: t.lay(), t.clear(), and t.light() for its candles. Of the rings the first one is always ink, the second one closes on the day: t.close().
   A drawing that can't be fetched leaves its place empty. Its name stands under it all the same */
const Still = (() => {
  const CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}~", AT = {}; for (let i = 0; i < 90; i++) AT[CH[i]] = i;
  const TAU = 2 * Math.PI, PAD = 8, clip = (v) => Math.min(1, Math.max(0, v)), now = () => performance.now();
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, light = () => document.documentElement.dataset.theme === "light";
  /* page: the ground itself, so that a thing covers what stands behind it. fade: from the top of a thing to its foot */
  const LOOKS = {
    light: { ink: "#261c78", hot: "#4f46e5", faint: .4, d1: "rgba(99,88,246,.95)", d2: "rgba(99,88,246,.44)", n1: "#4f46e5", n2: "rgba(79,70,229,.6)", tip: "#7a70ff", wash: "#f6f4ff", wash2: "#eceafe", glow: "rgba(99,88,246,.42)", fade: [[0, "#a49cf6"], [.34, "#7d73f0"], [.66, "#4a3fc9"], [.88, "#2a2085"], [1, "#1f175f"]] },
    dark: { ink: "#f4f3ff", hot: "#9a9bff", faint: .5, d1: "rgba(176,177,255,.86)", d2: "rgba(176,177,255,.4)", n1: "#a9aaff", n2: "rgba(169,170,255,.62)", tip: "#fff", wash: "#22222e", wash2: "#2c2c42", glow: "rgba(139,140,248,.5)", fade: [[0, "#7f7cc9"], [.34, "#9896ee"], [.66, "#bdbcff"], [.88, "#ecebff"], [1, "#fff"]] },
  };

  /* ---------- the lines ---------- */
  const unpack = (s, wide) => {
    let i = 0, lx = 0, ly = 0; const out = [], num = () => { let v = 0, m = 1, r; do { r = AT[s[i++]]; v += (r % 45) * m; m *= 45; } while (r >= 45); return v & 1 ? -(v + 1) / 2 : v / 2; };
    while (i < s.length) { const n = num(), P = new Float32Array(n * 4); for (let k = 0; k < n; k++) { lx += num(); ly += num(); P[k * 4] = lx / 10; P[k * 4 + 1] = ly / 10; if (wide) { P[k * 4 + 2] = AT[s[i++]] / 24; P[k * 4 + 3] = AT[s[i++]] / 24; } } out.push(P); }
    return out;
  };
  const trace = (L) => { const p = new Path2D(); for (const P of L) { p.moveTo(P[0], P[1]); for (let i = 4; i < P.length; i += 4) p.lineTo(P[i], P[i + 1]); } return p; };
  const poly = (l, w = .8) => { const P = new Float32Array(l.length * 4); l.forEach(([x, y], i) => P.set([x, y, w, w], i * 4)); return P; };
  /* the suit hangs on a stand: a neck in the collar, a pole that comes out from under the jacket, and its foot */
  const stand = (o) => {
    const X = 124, F = 466, round = (cy, rx, ry, a = 0, b = TAU, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [X + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
    const pole = poly([[X - 3.6, 316], [X - 3.6, F - 7], [X + 3.6, F - 7], [X + 3.6, 316]]), foot = poly(round(F - 4, 50, 7)); o.h = 470; o.under = [pole, foot]; o.e.splice(0, 0, foot); o.es += 1; o.d.splice(0, 0, foot.slice()); o.ds += 1;
    /* the pole stops where the jacket begins, for the lines. Its body goes on behind it, so nothing shows through between the two */
    const seen = [[X - 3.6, 334], [X - 3.6, F - 7]], right = [[X + 3.6, F - 7], [X + 3.6, 334]]; for (const l of [seen, right]) { o.e.push(poly(l)); o.d.push(poly(l)); } for (const x of [-1.6, .4, 2.2]) o.l.push(poly([[X + x, 335], [X + x, F - 8]], x > 0 ? 1.1 : .5));
    for (let i = 1; i < 7; i++) o.l.push(poly(round(F - 4, 50 - i * 6.6, 7 - i * .95, .12 * Math.PI, .88 * Math.PI, 30), .55 + .08 * i)); o.l.push(poly(round(F - 2.6, 50, 7, .04 * Math.PI, .96 * Math.PI, 40), 1.5));
  };
  /* the guitar alone. In the drawing an amplifier stands behind it, and one line goes round both: so its own is made of the part before the amplifier, the edge between the two, and the part after it */
  const guitar = (o) => {
    const O = o.e[0], side = o.e[28], n = side.length / 4, down = side[1] < side[(n - 1) * 4 + 1], S = []; for (let i = 0; i < n; i++) { const j = (down ? i : n - 1 - i) * 4; S.push([side[j], side[j + 1]]); }
    const pts = (a, b) => { const l = []; for (let i = a; i <= b; i++) l.push([O[i * 4], O[i * 4 + 1]]); return l; }, rim = poly([...pts(0, 107), ...S, ...pts(190, 370)]), p = trace([rim]), g = document.createElement("canvas").getContext("2d"), mine = (P) => { const m = (P.length >> 3) * 4; return g.isPointInPath(p, P[m], P[m + 1]); };
    o.w = 228; o.l = o.l.filter(mine); o.e = [rim, ...o.e.slice(2).filter((P) => P !== side && mine(P))]; o.es = 1; o.d = [rim.slice(), ...o.d.slice(1).filter(mine)]; o.ds = 1;
  };
  const got = new Map(), bring = (art) => {
    if (!got.has(art)) got.set(art, Promise.resolve().then(() => DRAWN[art]()).then((m) => { const z = m.default, o = { n: art, w: z.w, h: z.h, es: z.es, ds: z.ds, l: unpack(z.l, 1), e: unpack(z.e), d: unpack(z.d), y: z.y ? unpack(z.y) : [], plans: {} }; if (art === "suit") stand(o); if (art === "music") guitar(o); if (art === "venue") o.l = o.l.filter((P) => P.length > 8 || P[1] < 160 || Math.abs(P[4] - P[0]) < 8); /* the ground under the marquee: the line is that here */ o.out = trace(o.e.slice(0, o.es)); if (o.under) { o.out = trace(o.e.slice(1, o.es)); o.back = trace(o.under); } o.d1 = trace(o.d.slice(0, o.ds)); o.d2 = trace(o.d.slice(o.ds)); o.dy = trace(o.y); return o; }).catch(() => { got.delete(art); return null; }));
    return got.get(art);
  };

  /* ---------- how a hand gets round: the outline first, then the engraving from the ground up ---------- */
  /* the table is cut along the front rim of its top: under it the cloth, above it what stands on it */
  const RIM = (x) => { const u = (x - 152.5) / 129; return 119 + (Math.abs(u) < 1 ? 23 * Math.sqrt(1 - u * u) : 0); }, above = (x, y) => y < RIM(x) - 1.6;
  const cut = (P) => { const out = []; let from = 0, was = above(P[0], P[1]); for (let i = 1; i < P.length / 4; i++) { const is = above(P[i * 4], P[i * 4 + 1]); if (is !== was) { out.push([P.slice(from * 4, (i + 1) * 4), was]); from = i; was = is; } } out.push([P.slice(from * 4), was]); return out; };
  const plan = (z) => {
    const lit = light(), key = lit ? "l" : "d"; if (z.plans[key]) return z.plans[key];
    const L = [], on = lit ? 3 : 2, thin = !lit && z.n === "cake" ? .5 : lit && /suit|outfits|table/.test(z.n) ? .86 : 1; let n0 = 0;
    const add = (P, kind, late) => {
      const n = P.length / 4; if (n < 2) return; const back = (P[0] > P[(n - 1) * 4]) !== (n0++ % 2 === 1), x = new Float32Array(n), y = new Float32Array(n), w = new Float32Array(n), d = new Float32Array(n);
      for (let i = 0; i < n; i++) { const j = (back ? n - 1 - i : i) * 4; x[i] = P[j]; y[i] = P[j + 1]; w[i] = kind === 2 ? P[j + on] * thin : 0; d[i] = i ? d[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) : 0; }
      const len = d[n - 1]; if (len < .4) return; const up = clip((z.h - Math.max(y[0], y[n - 1], y[n >> 1])) / z.h), long = clip(len / (z.w * .8));
      L.push({ x, y, w, d, len, n, kind, late, q: 0, ...(kind === 0 ? { at: .06 * up, dur: .3 + .2 * long } : kind === 1 ? { at: .12 + .52 * up, dur: .2 + .16 * long } : { at: .1 + .46 * up, dur: .24 + .2 * long }) });
    };
    const all = z.n === "table" ? (P, kind) => { for (const [Q, late] of cut(P)) add(Q, kind, late); } : (P, kind) => add(P, kind, false);
    for (const P of z.l) all(P, 2); z.e.forEach((P, i) => all(P, i < z.es ? 0 : 1));
    L.early = L.filter((r) => !r.late); L.later = L.filter((r) => r.late).map((r) => { const up = clip((142 - Math.max(r.y[0], r.y[r.n - 1], r.y[r.n >> 1])) / 142), long = clip(r.len / 200); return { ...r, at: (r.kind === 0 ? .02 : r.kind === 1 ? .1 : .16) + .44 * up, dur: .2 + .2 * long }; });
    return z.plans[key] = L;
  };
  const reach = (r, t) => r.len * (1 - Math.pow(1 - clip((t - r.at) / r.dur), 1.7)), spot = (r, s, q) => { while (q + 1 < r.n - 1 && r.d[q + 1] < s) q++; const v = (s - r.d[q]) / Math.max(1e-6, r.d[q + 1] - r.d[q]); return [q, r.x[q] + (r.x[q + 1] - r.x[q]) * v, r.y[q] + (r.y[q + 1] - r.y[q]) * v]; };
  /* what was drawn between t0 and t1. Lines of one width go down together. tip: only the last bit of each, where the hand is */
  const FULL = [1, .92, .96], strokes = (g, L, t0, t1, thin, more = 0, tip = 0) => {
    const B = new Map(), path = (kind, w) => { const b = Math.max(.12, Math.round((w || thin) * 10) / 10) + more, k = kind + "|" + b; let q = B.get(k); if (!q) B.set(k, q = { kind, w: b, p: new Path2D() }); return q.p; };
    for (const r of L) { const b = reach(r, t1), a = tip ? Math.max(0, b - tip) : reach(r, t0); if (b <= a || tip && b >= r.len) continue; const [q0, ax, ay] = spot(r, a, tip ? 0 : r.q), [q1, bx, by] = spot(r, b, q0); if (!tip) r.q = q0; let P = path(r.kind, r.w[q0]); P.moveTo(ax, ay); for (let q = q0 + 1; q <= q1; q++) { P.lineTo(r.x[q], r.y[q]); const N = path(r.kind, r.w[q]); if (N !== P) { P = N; P.moveTo(r.x[q], r.y[q]); } } P.lineTo(bx, by); }
    g.lineCap = g.lineJoin = "round"; for (const { kind, w, p } of B.values()) { g.globalAlpha = FULL[kind]; g.lineWidth = w; g.stroke(p); } g.globalAlpha = 1;
  };

  /* ---------- the rings, one at a time: fine lines between an inner and an outer ellipse, thicker away from the light. The stone comes from the drawing ---------- */
  const RING = { a: { i: [88.5, 159, 64.5, 92], o: [100, 160, 100, 110] }, b: { i: [246, 152, 69, 100], o: [236.5, 153, 103.5, 118] } }, ringAt = (R, u, t) => { const m = (j) => R.i[j] + (R.o[j] - R.i[j]) * u; return [m(0) + m(2) * Math.cos(t), m(1) + m(3) * Math.sin(t)]; };
  const ringBand = (R) => { const p = new Path2D(); for (const u of [1, 0]) { for (let i = 0; i <= 120; i++) { const q = ringAt(R, u, i / 120 * TAU); if (i) p.lineTo(...q); else p.moveTo(...q); } p.closePath(); } return p; };
  const stoneOf = (z) => z.stone ||= (() => { const S = z.e[0], pts = []; for (let i = 0; i < S.length; i += 4) if (S[i] < 104 && S[i + 1] < 58) pts.push([S[i], S[i + 1]]); const rim = new Path2D(); pts.forEach((p, i) => i ? rim.lineTo(...p) : rim.moveTo(...p)); rim.closePath(); const is = (P) => { let m = -1e9, r = -1e9; for (let i = 0; i < P.length; i += 4) { m = Math.max(m, P[i + 1]); r = Math.max(r, P[i]); } return m < 60 && r < 105; }; return { rim, l: z.l.filter(is), e: z.e.slice(z.es).filter(is) }; })();
  const ringInk = (g, which, k, col, t0 = 0, t1 = 1) => {
    const R = RING[which], n = k > 1 ? 17 : 13, N = 240, B = new Map(), path = (w) => { let p = B.get(w); if (!p) B.set(w, p = new Path2D()); return p; };
    for (let q = 0; q <= n; q++) { const u = q / n, lag = .16 * (1 - u), f = (t) => clip((t - lag) / .84), a = Math.floor(f(t0) * N), b = Math.floor(f(t1) * N); let was = null, p = null;
      for (let i = a; i < b; i++) { const a0 = 1.9 + i / N * TAU, a1 = 1.9 + (i + 1) / N * TAU, across = Math.sin(u * Math.PI), lit = .5 + .5 * Math.cos(a0 + 2.2), spec = Math.max(0, Math.cos(2 * (a0 + 2.2))), w = Math.round((q === 0 || q === n ? 1.15 : Math.max(.2, (1.9 - 1.5 * lit * across - .5 * spec * across) * (k > 1 ? .8 : 1))) * 10) / 10; if (w !== was) { p = path(w); p.moveTo(...ringAt(R, u, a0)); was = w; } p.lineTo(...ringAt(R, u, a1)); } }
    g.strokeStyle = col; g.lineCap = "butt"; g.lineJoin = "round"; for (const [w, p] of B) { g.lineWidth = w; g.stroke(p); } g.lineCap = "round";
  };
  const stoneInk = (g, z, k, col, page) => { const s = stoneOf(z); g.fillStyle = page; g.fill(s.rim); g.strokeStyle = col; g.lineWidth = 1.15 / Math.max(.5, k); g.lineJoin = "round"; g.stroke(s.rim); for (const P of s.l) for (let i = 4; i < P.length; i += 4) { g.lineWidth = Math.max(.15, P[i + 3]); g.beginPath(); g.moveTo(P[i - 4], P[i - 3]); g.lineTo(P[i], P[i + 1]); g.stroke(); } g.lineWidth = 1.05; for (const P of s.e) g.stroke(trace([P])); };

  const FLAME = '<svg viewBox="0 0 14 27" aria-hidden="true"><path class="fl" d="M7 0C8.6 6.6 13 10.4 13 17.2a6 6.6 0 0 1-12 0C1 11.4 5.6 8 7 0Z"/><path class="in" d="M7.1 10.6c.7 3 2.9 4.7 2.9 7.8a3 3.500 0 0 1-6 0c0-2.700 2.500-4.300 3.100-7.800Z"/></svg>';

  /* ---------- one thing ---------- */
  const thing = (place, art, w, h) => {
    const rings = art === "rings", table = art === "table", box = document.createElement("div"), S = { k: 1, x: 0, y: 0, ink: false, half: false, second: false, next: false, alone: false, job: 0, turn: 0, due: null }, L = {}; let z = null, C = LOOKS.light, d = 2, was = "";
    box.className = "thing"; box.setAttribute("aria-hidden", "true"); place.append(box);
    const lit = table ? [66.8, 239].map((u) => { const e = document.createElement("i"); e.className = "lit"; e.innerHTML = FLAME; e.dataset.u = u; box.append(e); return e; }) : [];
    const page = () => getComputedStyle(box).color; /* the colour of the ground, from the sheet (stage.css) */
    const layer = (n) => { let c = L[n]; if (!c) { c = L[n] = document.createElement("canvas"); c.className = n; c.style.opacity = 0; const order = ["glow", "body", "dash", "hint", "ink", "hot", "tip"], after = Object.keys(L).filter((m) => order.indexOf(m) > order.indexOf(n)).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]; box.insertBefore(c, after ? L[after] : lit[0] || null); } c.width = Math.ceil((w * S.k + PAD * 2) * d); c.height = Math.ceil((h * S.k + PAD * 2) * d); return c; };
    const drop = (...l) => { for (const n of l) if (L[n]) { L[n].width = 0; L[n].remove(); delete L[n]; } };
    const pen = (c) => { const g = c.getContext("2d"); g.setTransform(d * S.k, 0, 0, d * S.k, PAD * d, PAD * d); g.lineJoin = g.lineCap = "round"; return g; }, wipe = (c) => { const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); };
    const show = (n, v, ms = 0, then) => { const c = L[n]; if (!c) return; const from = getComputedStyle(c).opacity; c.style.opacity = v; for (const a of c.getAnimations()) a.cancel(); if (ms && !calm() && +from !== v) { const a = c.animate([{ opacity: from }, { opacity: v }], { duration: ms, easing: "cubic-bezier(.4,0,.2,1)" }); if (then) a.onfinish = then; } else then?.(); };
    const set = () => { const P = plan(z); return table && S.half ? P.early : P; };
    const shade = (g) => { if (rings) return C.ink; const G = g.createLinearGradient(0, 0, 0, h); for (const [at, c] of C.fade) G.addColorStop(at, c); return G; };

    /* the paper behind it, with a little of it all round, so that it keeps clear of what it stands in front of */
    const body = () => { const g = pen(layer("body")), halo = 4 / S.k; g.fillStyle = g.strokeStyle = page(); if (z.back) { g.lineWidth = 2 / S.k; g.fill(z.back); g.stroke(z.back); } if (rings) for (const r of S.alone ? ["a"] : ["b", "a"]) { const p = ringBand(RING[r]); g.fill(p, "evenodd"); g.lineWidth = halo; g.stroke(p); } else { g.fill(z.out, "nonzero"); g.lineWidth = halo; g.stroke(z.out); } L.body.style.opacity = 1; };
    /* the dashes. late: only what stands on the table. next: a deeper violet, and a light round it */
    const dashes = () => {
      const k = S.k, g = pen(layer("dash")), late = table && S.half && S.ink, a = S.next ? C.n1 : C.d1, b = S.next ? C.n2 : C.d2;
      if (rings) { if (S.second || S.alone) return; const R = RING.b; g.fillStyle = S.next ? C.wash2 : C.wash; g.fill(ringBand(R), "evenodd"); g.setLineDash([4.6 / k, 3.6 / k]); g.lineWidth = (S.next ? 1.6 : 1.25) / k; g.strokeStyle = a; for (const u of [0, 1]) { g.beginPath(); for (let i = 0; i <= 160; i++) { const p = ringAt(R, u, i / 160 * TAU); if (i) g.lineTo(...p); else g.moveTo(...p); } g.stroke(); } return; }
      if (late) { const p = new Path2D(); p.moveTo(-20, -20); p.lineTo(w + 20, -20); p.lineTo(w + 20, 119); for (let i = 0; i <= 60; i++) { const x = 281.5 - 258 * i / 60; p.lineTo(x, RIM(x) - .6); } p.lineTo(-20, 119); p.closePath(); g.clip(p); }
      g.fillStyle = S.next ? C.wash2 : C.wash; if (z.back) g.fill(z.back); g.fill(z.out, "nonzero"); g.setLineDash([4.6 / k, 3.6 / k]); g.lineWidth = (S.next ? 1.6 : 1.25) / k; g.strokeStyle = a; g.stroke(z.d1); g.lineWidth = 1.25 / k; g.strokeStyle = b; g.stroke(z.d2); g.setLineDash([]); g.stroke(z.dy);
    };
    const glow = () => { if (!S.next || S.ink && !(table && S.half)) { show("glow", 0, 200, () => drop("glow")); return; } const c = layer("glow"), m = 34, q = 1; c.style.cssText = `inset:${-m}px;width:calc(100% + ${m * 2}px);height:calc(100% + ${m * 2}px);opacity:0`; c.width = Math.ceil((w * S.k + PAD * 2 + m * 2) * q); c.height = Math.ceil((h * S.k + PAD * 2 + m * 2) * q); const g = c.getContext("2d"); g.setTransform(q * S.k, 0, 0, q * S.k, (PAD + m) * q, (PAD + m) * q); g.shadowColor = C.glow; g.shadowBlur = 26 * q; g.fillStyle = page(); if (rings) g.fill(ringBand(RING.b), "evenodd"); else { g.fill(z.out, "nonzero"); if (table && S.half) { const G = g.createLinearGradient(0, 60, 0, 150); G.addColorStop(0, "#000"); G.addColorStop(1, "transparent"); g.shadowColor = "transparent"; g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(-60, -60, w + 120, h + 120); } } show("glow", 1, 420); };
    const inked = () => { const g = pen(layer("ink")), col = shade(g); if (rings) { if (S.second) ringInk(g, "b", S.k, col); g.save(); g.fillStyle = page(); g.fill(ringBand(RING.a), "evenodd"); g.restore(); ringInk(g, "a", S.k, col); stoneInk(g, z, S.k, col, page()); return; } const P = set(); g.strokeStyle = col; for (const r of P) r.q = 0; strokes(g, P, 0, 1, 1.05 / S.k); };
    /* as it stands there now, all of it, and nothing on its way */
    const paint = () => { if (!z) return; C = LOOKS[light() ? "light" : "dark"]; const r = devicePixelRatio || 1; d = r >= 1.5 ? Math.min(2, r) : r * 2; was = [S.k, d, light(), page()].join(); stop(); drop("hot", "tip", "hint"); body(); const ink = S.ink || rings, dash = rings ? !S.second && !S.alone : !S.ink || table && S.half; if (dash) { dashes(); L.dash.style.opacity = 1; } else drop("dash"); if (ink) { inked(); L.ink.style.opacity = 1; } else drop("ink"); glow(); };

    /* ---------- what moves ---------- */
    const stop = () => { cancelAnimationFrame(S.job); S.job = 0; S.busy = false; S.turn++; };
    const run = (ms, f) => new Promise((ok) => { const me = S.turn; if (calm() || ms <= 0) { f(1); return ok(true); } const t0 = now(), step = () => { if (me !== S.turn) return ok(false); const t = Math.min(1, (now() - t0) / ms); f(t); if (t < 1) S.job = requestAnimationFrame(step); else { S.job = 0; ok(true); } }; S.job = requestAnimationFrame(step); });
    const wait = (ms) => ms > 0 && !calm() ? new Promise((ok) => setTimeout(ok, ms)) : null;
    /* lines in fresh ink on a sheet of their own, with a light tip where the hand is. half: told once, when half of it is there */
    const write = async (P, ms, half) => { const c = layer("hot"), g = pen(c), tip = layer("tip"); for (const e of [c, tip]) { for (const a of e.getAnimations()) a.cancel(); e.style.opacity = 1; } let t0 = 0, told = false; for (const r of P) r.q = 0; g.strokeStyle = C.hot; const ok = await run(ms, (t) => { strokes(g, P, t0, t, 1.05 / S.k); t0 = t; wipe(tip); if (t < 1) { const q = pen(tip); q.strokeStyle = C.tip; strokes(q, P, 0, t, 1.05 / S.k, 1 / S.k, 7 / S.k); } if (t > .45 && !told) { told = true; half?.(); } }); if (ok) drop("tip"); return ok; };
    /* the ink dries from below: the full drawing comes up under the fresh lines, and those go */
    const dry = (ms) => { const me = S.turn; inked(); show("ink", 1, ms); setTimeout(() => { if (me === S.turn && !S.on) show("hot", 0, 300, () => { if (me === S.turn) drop("hot"); }); }, calm() ? 0 : ms * .7); };
    const draw = async (ms = 1000, delay = 0, ink = 520) => { if (!z) { S.ink = true; S.due = [ms, now() + delay, ink]; return; } stop(); const me = S.turn; S.ink = true; if (rings) return paint(); S.busy = true; if (!L.dash) { drop("ink"); } else show("ink", 0, 0); await wait(delay); if (me !== S.turn) return; show("hint", 0, 460, () => drop("hint")); if (!(table && S.half)) show("glow", 0, 300, () => drop("glow")); if (await write(set(), ms, () => { if (table && S.half) dashes(); else show("dash", 0, ms * .4, () => { if (me === S.turn) drop("dash"); }); })) { S.busy = false; dry(ink); } };
    /* before it draws itself on the first look of a day: only its paper stands there */
    const blank = () => { if (z && !rings) { show("ink", 0); if (!(table && S.half)) show("dash", 0); } };
    const back = () => { stop(); S.ink = false; if (!z) return; drop("tip", "hint"); dashes(); show("dash", 1, 260); show("ink", 0, 260, () => drop("ink")); show("hot", 0, 260, () => drop("hot")); glow(); };
    const lay = async (ms = 860, delay = 0) => { if (!z) { S.half = false; S.ink = true; return; } stop(); const me = S.turn; S.busy = true; await wait(delay); if (me !== S.turn) return; show("glow", 0, 300, () => drop("glow")); S.half = false; if (await write(plan(z).later, ms, () => show("dash", 0, ms * .4, () => { if (me === S.turn) drop("dash"); }))) { S.busy = false; inked(); show("ink", 1); if (!S.on) show("hot", 0, 560, () => { if (me === S.turn) drop("hot"); }); } };
    const clear = () => { stop(); S.half = S.ink = true; if (!z) return; drop("tip"); dashes(); show("dash", 1, 260); inked(); show("ink", 1); show("hot", 0, 200, () => drop("hot")); glow(); };
    const close = async (ms = 900) => { if (!z) { S.second = true; return; } stop(); S.busy = true; const me = S.turn, c = layer("hot"), g = pen(c); c.style.opacity = 1; let t0 = 0; const ok = await run(ms, (t) => { const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; ringInk(g, "b", S.k, C.hot, t0, e); t0 = e; }); if (!ok) return; S.busy = false; S.second = true; inked(); show("ink", 1); show("dash", 0, 200, () => { if (me === S.turn) drop("dash"); }); show("hot", 0, 600, () => { if (me === S.turn) drop("hot"); }); };
    const hint = (on) => { if (!z || S.ink || rings) return; if (!on) { stop(); show("hint", 0, 200, () => drop("hint")); return; } stop(); const c = layer("hint"), g = pen(c), P = plan(z); for (const a of c.getAnimations()) a.cancel(); c.style.opacity = C.faint; for (const r of P) r.q = 0; let t0 = 0; g.strokeStyle = C.hot; run(620, (t) => { strokes(g, P, t0, t, 1.05 / S.k); t0 = t; }); };
    const hot = (on) => { S.on = on; if (!z || S.busy) return; if (!S.ink && !rings) return hint(on); if (!on) { if (L.hot) { stop(); drop("tip"); show("hot", 0, 240, () => drop("hot")); } return; } if (rings) { const g = pen(layer("hot")); if (S.second) ringInk(g, "b", S.k, C.hot); ringInk(g, "a", S.k, C.hot); show("hot", 1, 160); return; } stop(); write(set(), 640); };
    const candles = (on, slow = 0) => lit.forEach((e, i) => { if (e.classList.contains("on") === on) return; e.classList.toggle("on", on); if (calm() || slow < 0 || !on) return; const at = slow + i * 110; e.firstChild.animate([{ transform: "scale(.2,0)" }, { transform: "scale(.86,1.34)", offset: .34 }, { transform: "scale(1.1,.9)", offset: .62 }, { transform: "scale(.98,1.04)", offset: .82 }, { transform: "none" }], { duration: 620, delay: at, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" }); e.animate([{ opacity: 0 }, { opacity: 1 }], { pseudoElement: "::before", duration: 700, delay: at, easing: "ease-out", fill: "backwards" }); });

    const probe = document.createElement("canvas").getContext("2d"), hit = (x, y) => { const u = (x - S.x) / S.k, v = (y - S.y) / S.k; if (u < -10 || v < -10 || u > w + 10 || v > h + 10) return false; if (rings) return Object.values(RING).some(({ o: [a, b, c, e] }) => ((u - a) / c) ** 2 + ((v - b) / e) ** 2 < 1.05) || v < 62 && u < 110; if (!z) return true; if (probe.isPointInPath(z.out, u, v)) return true; probe.lineWidth = 12 / S.k; return probe.isPointInStroke(z.out, u, v); };
    const put = (x, foot, k) => { S.k = k; S.x = x; S.y = foot - h * k; box.style.left = x - PAD + "px"; box.style.top = S.y - PAD + "px"; box.style.width = w * k + PAD * 2 + "px"; box.style.height = h * k + PAD * 2 + "px"; for (const e of lit) { e.style.left = PAD + e.dataset.u * k + "px"; e.style.top = PAD + 1 + "px"; } if (z && was !== [k, d, light(), page()].join()) paint(); };
    const look = (o) => { Object.assign(S, o); paint(); };
    const ready = bring(art).then((v) => { z = v; if (!z) return; const due = S.due; S.due = null; if (due) { S.ink = false; paint(); S.ink = true; draw(due[0], Math.max(0, due[1] - now()), due[2]); } else { paint(); if (!calm()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); } });
    return { box, art, S, ready, w, h, put, look, draw, back, blank, lay, clear, close, hint, hot, hit, light: candles, off: () => { stop(); box.remove(); } };
  };
  return { thing, bring, calm };
})();
