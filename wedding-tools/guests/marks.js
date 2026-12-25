/* ===== the ring of marks =====
   One mark for everybody who is asked, the two of them included. From twelve o'clock on: who is coming, then who hasn't replied, who hasn't been invited, who can't come.
   A mark says how somebody stands by its colour and by its length, so it can be read without colour too: long and purple is coming, short and pale is no reply yet, an outline has no invitation yet, a point can't come. Whoever comes for the evening only is as long as everybody else: they light up when somebody points at the words that count them.
   A place in it belongs to nobody for good: when Eoghan says yes the next free place turns purple, and nothing else in the ring has to move. RG.list says who has which place now.
   It is drawn on a canvas, and every mark is on springs: whatever is pressed next, it goes on from where it is.
     RG.slots   one for each place: a angle, l length, lift, each with its speed. c its colour now. trip: it is on its way round to another place, outside the ring
     RG.sky     who is in the air: { id, k0 where they stood, to where they go, day, from, t0, ms }. They have left the tab they were on in the frame of the press, and are counted where they go when they land there: on the tab, in the ring and under its number alike
     RG.gone    the marks that have just let go, for as long as that can be seen      RG.rings  the ring in the water where a point has landed
     RG.wheels  the numbers that turn, each on a spring of its own: the one in the middle, and the ones on the tabs
     launch     { v, ids, at }  who has just been answered for, with what, and where the marks in that button were. Each of them goes on from there to their place: a stroke for whoever comes, a point for whoever can't
   What is saved, the sentence, Undo and what is read aloud are true in the frame of the press. Only what is seen takes its time, and with reduced motion it doesn't */
const RG = { list: null, slots: [], came: [], sky: [], gone: [], rings: [], waves: [], wheels: new Map(), tell: 0, id: 0, t: 0, of: null, cv: null, name: "", tone: null, size: 0, hold: 0 }, ROUND = 2 * Math.PI;
let launch = null; const SAY = { yes: "coming", waiting: "no reply yet", notInvited: "not invited yet", no: "can't come" }, STAND = ["yes", "waiting", "notInvited", "no"];

/* ---------- who stands where ---------- */
const standing = (S) => {
  const at = { yes: [], waiting: [], notInvited: [], no: [] }, nth = (x) => RG.came.indexOf(x.id), put = (h, l) => { for (const p of l) at[standsAt(h, p)].push({ id: p.id, h: h.id, eve: h.invited === "evening" }); };
  for (const { h } of inOrder("waiting", S.households.map((h) => ({ h, ps: h.people })))) put(h, h.people);
  at.yes.unshift(...Couple.seats(S).map((_, i) => ({ id: "us" + i, h: "us", eve: false }))); at.yes.sort((a, b) => nth(a) - nth(b) || a.eve - b.eve); // the two of them and dinner, then the evening, and at the end whoever has just said yes
  const f = facts(S), free = making(S) ? Math.min(400, Math.max(0, (f.seats || 60) - f.dinnerMost)) : 0; // while the list is made the ring is the room: a point for each chair that is still free
  return [...STAND.flatMap((k) => at[k].map((x) => ({ ...x, k }))), ...Array.from({ length: free }, (_, i) => ({ id: "free" + i, h: "", eve: false, k: "free" }))];
};
/* how long each kind is, as a part of a whole one. A point is as long as it is wide */
const longOf = (m) => (m.k === "yes" ? 1 : m.k === "no" || m.k === "free" ? 0 : .56);

/* ---------- colours: hex in marks.css, so that both looks have their own ---------- */
const rgb = (t) => { const s = t.trim().replace("#", ""), h = s.length === 3 ? [...s].map((c) => c + c).join("") : s; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }, blend = (a, b, e) => a.map((x, i) => x + (b[i] - x) * e);
const tones = () => { const e = $(".mring"); if (!e) return RG.tone; const c = getComputedStyle(e), v = (k) => rgb(c.getPropertyValue(`--mk-${k}`) || "#4f46e5"); return (RG.tone = { yes: v("yes"), first: v("first"), waiting: v("waiting"), notInvited: v("new"), no: v("no"), free: v("free"), thin: v("thin"), lit: v("lit"), up: v("up"), out: v("out") }); };
new MutationObserver(() => { RG.tone = null; kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

/* ---------- the springs ---------- */
const spring = (o, x, v, to, k, d, dt) => { if (o[x] === to && !o[v]) return false; /* at rest: with 320 of them that is nearly all */ for (let h = dt / 4, i = 0; i < 4; i++) { o[v] += (k * (to - o[x]) - d * o[v]) * h; o[x] += o[v] * h; } const over = Math.abs(to - o[x]) < .0004 && Math.abs(o[v]) < .004; if (over) { o[x] = to; o[v] = 0; } return !over; };
const soft = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }, outOf = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
/* a knock goes round the ring from where somebody has landed, and is gone after a few marks. d: how many marks away, as if there were always 83 */
const knock = (i, p = 13, far = 7) => RG.waves.push({ i, p, far, t: performance.now() });
const pushOf = (i, n, now) => { let y = 0; for (const w of RG.waves) { const one = Math.abs(i - w.i), d = Math.min(one, n - one) * 83 / n, t = (now - w.t) / Move.slow - d * 13; if (one && t > 0 && t < 900) y += w.p * Math.exp(-d / w.far) * Math.sin(t / 330 * ROUND) * Math.exp(-t / 180); } return y; };
const kick = () => { if (!RG.id) { RG.t = performance.now(); RG.id = requestAnimationFrame(beat); } };
const beat = () => {
  RG.id = 0; const now = performance.now(), dt = Math.min(.05, Math.max(.001, (now - RG.t) / 1000 / Move.slow)), n = RG.slots.length, calm = Move.calm.matches; RG.t = now; let on = false;
  if (RG.sky.length) { on = true; const box = $(".mring")?.getBoundingClientRect(); for (const f of [...RG.sky]) { const t = (now - f.t0) / f.ms / Move.slow; if (calm || t >= 1 || !box) lands(f); else if (t > 0) drawFly(f, t, box, n); } }
  for (let i = 0; i < n; i++) {
    const m = RG.slots[i], home = (i + .5) / n; if (m.next && (calm || now >= m.due)) turn(m); if (m.next) on = true;
    if (calm) { const { trip } = m; Object.assign(m, { a: home, l: longOf(m), lift: m.up ? 1 : 0, mix: 1, lit: 0, hit: 0, trip: null, see: seenAs(m) }); if (trip) settled(m); continue; }
    if (m.trip) { on = true; travels(m, home, now); } else { if (now < RG.hold) on = true; else on = spring(m, "a", "av", home, 150, 22, dt) || on; const dot = !longOf(m); on = spring(m, "l", "lv", longOf(m), dot ? 260 : 300, dot ? 27 : 17, dt) || on; if (m.mix < 1) { m.mix = Math.min(1, m.mix + dt / (dot ? .34 : .16)); on = true; } }
    on = spring(m, "hit", "hitV", 0, 330, 13, dt) || on; if (m.pop || m.popV) on = spring(m, "pop", "popV", 0, 260, 15, dt) || on; on = spring(m, "lift", "liftV", m.up ? (m.tip ? 1.7 : 1) : 0, 420, 30, dt) || on;
    const see = seenAs(m); if (Math.abs(see - m.see) > .004) { m.see += (see - m.see) * (1 - Math.exp(-dt / .055)); on = true; } else m.see = see; if (m.lit > 0) { m.lit = Math.max(0, m.lit - dt / .7); on = true; }
  }
  RG.waves = RG.waves.filter((w) => now - w.t < 1400 * Move.slow); RG.gone = RG.gone.filter((g) => now - g.t0 < LETGO * Move.slow); RG.rings = RG.rings.filter((g) => now - g.t0 < RIPPLE * Move.slow); if (RG.waves.length || RG.gone.length || RG.rings.length) on = true;
  for (const [e, w] of RG.wheels) { if (!e.isConnected) { RG.wheels.delete(e); continue; } if (calm) { w.x = w.to; w.v = 0; } else if (w.x !== w.to || w.v) on = spring(w, "x", "v", w.to, 340, 32, dt) || on; if (w.big) on = layTo(e, w, calm ? 0 : dt) || on; drawNum(e, w); }
  drawMarks(now); if (on && !calm) RG.id = requestAnimationFrame(beat);
};
/* Whoever is pointed at stays as they are and the others step back, for as long as the hand is on it. A line of the list only lifts its own marks: the pointer is there all day, and the ring is never pale at rest */
const seenAs = (m) => { const of = RG.of; return !of || of.h != null ? 1 : of.k ? (of.k === m.k ? 1 : .38) : of.eve || of.i != null ? (m.up ? 1 : .46) : 1; };
/* a place gets another meaning */
const toneOf = (m) => { const t = RG.tone || tones(), a = m.from || t[m.k], b = t[m.k], e = m.mix; return e >= 1 ? b : blend(a, b, e); };
const turn = (m) => { m.from = toneOf(m); m.mix = 0; const was = m.k; Object.assign(m, m.next); m.next = null; if (m.k === "yes" && was !== "yes") m.lit = was === "free" ? (RG.slots.length > 140 ? 0 : .55) : 1; };

/* ---------- a mark lets go ----------
   Can't come is as clear as Coming, and softer. The point in the button flies to the ring in the same arc. Meanwhile their own mark lets go and the others close up, and the point drops in beside the ones who can't come either: it is large when it lands, a ring goes out from it, and the line under the number says how many that makes. Undo sends it back to the button, and the mark grows again where it was
   When the answer comes from elsewhere (they said it on their own page) there is no button, and the mark makes the way itself: out of the ring, round outside the others, and in again as a point
     trip  { t0, a0 where it was, l0 how long, k0 what it was }   at 0 it lets go, at 1 it has settled */
const LETGO = 300, RIPPLE = 620;
const TRIP = 560, travels = (m, home, now) => {
  const { t0, a0, l0 } = m.trip, t = (now - t0) / TRIP / Move.slow; if (t <= 0) return; const by = home - a0, way = by - Math.round(by); // the shorter way round
  m.a = a0 + way * soft((t - .24) / .6); m.l = l0 + (longOf(m) - l0) * soft((t - .12) / .36); m.mix = soft((t - .04) / .36); m.out = 12 * outOf(t / .26) * (1 - soft((t - .76) / .24)) + 5 * Math.sin(Math.PI * soft((t - .24) / .6)) - 2.2 * Math.sin(Math.PI * Math.max(0, (t - .9) / .1));
  if (t >= 1) { Object.assign(m, { a: home, av: 0, l: longOf(m), lv: 0, mix: 1, out: 0 }); settled(m); }
}, settled = (m) => { const { k0 } = m.trip || {}; m.trip = null; m.out = 0; const i = RG.slots.indexOf(m); if (!still() && i >= 0) knock(i, 4, 2.2); if (m.k === "no") RG.no = true; countNow(); if (m.k === "no" && k0 !== "no") takeIn("no"); };

/* ---------- drawing ---------- */
const block = (x, a0, a1, r0, r1, q) => {
  q = Math.max(.2, Math.min(q, (r1 - r0) / 2 - .01, (a1 - a0) * r0 / 2 - .01)); const o = Math.asin(q / (r1 - q)), i = Math.asin(q / (r0 + q)), T = Math.PI / 2, at = (r, a) => [r * Math.cos(a), r * Math.sin(a)]; a0 -= T; a1 -= T;
  x.beginPath(); x.arc(0, 0, r1, a0 + o, a1 - o); x.arc(...at(r1 - q, a1 - o), q, a1 - o, a1 + T); x.arc(...at(r0 + q, a1 - i), q, a1 + T, a1 - i + 2 * T); x.arc(0, 0, r0, a1 - i, a0 + i, true); x.arc(...at(r0 + q, a0 + i), q, a0 + i + 2 * T, a0 + 3 * T); x.arc(...at(r1 - q, a0 + o), q, a0 - T, a0 + o); x.closePath();
};
/* the sizes of a ring this large, with this many in it: long is a whole mark, wide how wide it is, and a line of air between two. With few in it they are parts of a circle, with many they are fine lines */
const shapeOf = (n) => { const R = RG.size / 2, long = Math.max(20, R * .185), mid = R - long / 2, one = ROUND * mid / n, air = Math.max(one * .36, Math.min(6, one * .42)); return { R, long, mid, wide: Math.max(1.4, one - (n < 48 ? 7 : Math.min(air, 7))), one }; }, dotOf = (s, k) => (k === "no" ? Math.min(10, Math.max(s.wide, Math.min(4, s.one * .8))) : Math.min(s.wide, 7)); // whoever can't come is a point as wide as a mark, and a chair that is still free a smaller one
const PAD = 24, drawMarks = (now) => {
  const c = RG.cv; if (!c?.isConnected || !RG.size) return; const k = c.width / (RG.size + 2 * PAD), x = c.getContext("2d"), n = RG.slots.length, t = RG.tone || tones(), s = shapeOf(n), { R, long, mid, wide } = s;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  const all = RG.slots.map((_, i) => i), share = RG.slots.filter((m) => m.k === "yes").length / n || 1; /* the purple deepens on its way round, so whoever has just answered is the strongest of them. With only a few on it they are all one purple */ if (RG.slots.some((m) => m.trip)) all.sort((a, b) => !!RG.slots[a].trip - !!RG.slots[b].trip); // whoever is on the way round is drawn over the others
  for (const i of all) {
    const m = RG.slots[i]; if (m.hid) continue; const a = m.a * ROUND, dot = dotOf(s, m.k) * (1 + (m.pop || 0)), high = Math.max(dot, long * m.l), push = pushOf(i, n, now) + m.hit + m.lift * 7 + (m.out || 0), w = (longOf(m) && !m.trip ? wide : dot + (Math.max(wide, dot) - dot) * Math.min(1, Math.max(0, m.l / .5))) / 2 / mid, r1 = R + push - (long - high) / 2, r0 = r1 - high; let col = toneOf(m); if (m.k === "yes") { const u = (1 - Math.min(1, m.a / share)) * Math.min(1, share * 2) * m.mix; col = blend(col, t.first.map((v, j) => col[j] + v - t.yes[j]), u); }
    x.shadowBlur = m.lit > 0 ? 26 * k * m.lit : 0; x.shadowColor = m.lit > 0 ? `rgba(${(m.k === "no" ? t.out : t.lit).join()},${(.9 * m.lit).toFixed(3)})` : "transparent"; if (m.k === "no" && m.lit > 0) col = blend(col, t.out, Math.min(1, m.lit * 1.4)); if (m.lift > .01) col = blend(col, t.up, (m.k === "yes" ? .8 : .55) * Math.min(1, m.lift)); x.globalAlpha = m.see;
    block(x, a - w, a + w, Math.max(4, r0), r1, longOf(m) || m.trip ? Math.min(5, wide / 2) : dot / 2); const css = `rgb(${col.map(Math.round).join()})`; if (m.k === "notInvited" && !m.trip && wide < 6) { x.fillStyle = `rgb(${blend(t.thin, t.up, .55 * Math.min(1, m.lift)).map(Math.round).join()})`; x.fill(); } else if (m.k === "notInvited" && !m.trip) { x.strokeStyle = css; x.lineWidth = Math.min(1.5, wide / 2.4); x.stroke(); } else { x.fillStyle = css; x.fill(); }
  }
  x.globalAlpha = 1; x.shadowBlur = 0; x.shadowColor = "transparent";
  for (const g of RG.gone) { const e = Math.max(0, (now - g.t0) / LETGO / Move.slow), dot = dotOf(s, "no"), high = Math.max(dot, long * g.l * (1 - soft(e * 1.3))), w = (wide + (dot - wide) * soft(e * 1.3)) / 2 / mid, r1 = R + g.lift * 7 + (20 - g.lift * 7) * outOf(e) - (long - high) / 2; x.globalAlpha = 1 - soft((e - .45) / .55); block(x, g.a * ROUND - w, g.a * ROUND + w, r1 - high, r1, Math.min(5, Math.min(high, wide) / 2)); x.fillStyle = `rgb(${blend(g.from, t.out, soft(e * 2)).map(Math.round).join()})`; x.fill(); }
  for (const g of RG.rings) { const e = Math.max(0, (now - g.t0) / RIPPLE / Move.slow), i = RG.list?.findIndex((q) => q.id === g.id) ?? -1, a = (RG.slots[i]?.a ?? g.a) * ROUND; x.globalAlpha = .75 * (1 - e) ** 1.4; x.beginPath(); x.arc(mid * Math.sin(a), -mid * Math.cos(a), 5 + 25 * outOf(e), 0, ROUND); x.lineWidth = .6 + 2.4 * (1 - e); x.strokeStyle = `rgb(${t.out.join()})`; x.stroke(); }
  x.globalAlpha = 1;
};

/* ---------- the numbers ----------
   A number on a spring, so it turns on from wherever it is: 60, 61, 62, one for each who lands. Each of its places is two figures over each other, and turns when it has to, as in a milometer. The large one has the figures as they are written, a plain 1 and a wide 0, and what is inked stands in the middle of the ring. Its places are as wide as the figures it is going to rest on, and go there once: on the way from 60 to 62 the narrow 1 that passes moves nothing */
let inks = null, measured = 0; const inkOf = (e) => { if (inks) return inks; const c = getComputedStyle(e), key = `${c.fontSize} ${++measured}`; const x = document.createElement("canvas").getContext("2d"), px = parseFloat(c.fontSize); x.font = `600 100px ${c.fontFamily}`; const l = [..."0123456789"].map((d) => { const m = x.measureText(d); return { w: m.width / 100, a: -m.actualBoundingBoxLeft / 100, z: (m.width - m.actualBoundingBoxRight) / 100 }; }); return (inks = { key, l, px }); };
let tab1 = 0; const tabOf = (e) => { if (tab1) return tab1; const c = getComputedStyle(e); const s = document.createElement("span"); s.textContent = "0"; s.style.cssText = "position:absolute;visibility:hidden"; e.append(s); const w = s.getBoundingClientRect().width / parseFloat(c.fontSize); s.remove(); return (tab1 = w); };
const lenOf = (w) => String(Math.max(Math.ceil(w.x - .001), w.to, 0)).length, layTo = (e, w, dt) => {
  const I = inkOf(e), l = lenOf(w), n = w.x === w.to && !w.v ? w.to : w.goal ?? w.to, to = [...String(n).slice(-l).padStart(l)].map((d) => (d === " " ? { w: 0, a: 0, z: 0 } : I.l[+d])); if (!w.lay || !dt) { w.lay = to.map((q) => ({ ...q })); return false; } while (w.lay.length < l) w.lay.unshift({ w: 0, a: 0, z: 0 }); while (w.lay.length > l) w.lay.shift();
  let on = false; const by = 1 - Math.exp(-dt / .07); w.lay.forEach((q, i) => { for (const k of ["w", "a", "z"]) { const d = to[i][k] - q[k]; if (Math.abs(d) < .0012) q[k] = to[i][k]; else { q[k] += d * by; on = true; } } }); return on;
};
const drawNum = (e, w) => {
  if (w.big && !w.lay) layTo(e, w, 0); const says = `${w.x} ${w.to} ${w.big ? inkOf(e).key + w.lay.map((q) => q.w.toFixed(3)) : ""}`; if (e.says === says) return; e.says = says; const l = lenOf(w); if (w.big) while (w.lay.length < l) w.lay.unshift({ w: 0, a: 0, z: 0 }); /* from 9 to 10: the new place opens from nothing */ const x = Math.max(0, w.x), whole = Math.floor(x + 1e-6), rest = Math.max(0, x - whole); if (e.childElementCount !== l || !e.firstElementChild?.matches(".dg")) e.innerHTML = '<span class="dg"><span></span><i></i></span>'.repeat(l);
  const I = w.big, T = I ? 0 : tabOf(e);
  [...e.children].forEach((c, i) => { const base = 10 ** (l - 1 - i), a = Math.floor(whole / base), on = base === 1 || (whole + 1) % base === 0 ? rest : 0, [p, q] = c.children, say = (v) => (v || base === 1 ? String(v % 10) : ""), s0 = say(a), s1 = on ? say(a + 1) : ""; if (p.textContent !== s0) p.textContent = s0; if (q.textContent !== s1) q.textContent = s1; p.style.transform = on ? `translateY(${(-on * 100).toFixed(2)}%)` : ""; q.style.transform = on ? `translateY(${(100 - on * 100).toFixed(2)}%)` : "";
    if (I) c.style.width = `${(w.lay[i].w + .18).toFixed(4)}em`; /* a tenth more on either side, so that a wide figure isn't cut in a narrow place (marks.css) */ else c.style.width = `${(T * (s0 ? s1 || !on ? 1 : 1 - soft(on) : s1 ? soft(on) : 0)).toFixed(3)}em`; });
  if (I) e.style.translate = `${((w.lay.at(-1).z - w.lay[0].a) / 2).toFixed(4)}em`;
};
const wheelTo = (e, n, big = false, goal = n) => { if (!e) return; let w = RG.wheels.get(e); if (!w || w.of !== Store.name) RG.wheels.set(e, (w = { x: n, v: 0, to: n, big, of: Store.name })); w.goal = goal; if (w.to !== n) { w.to = n; if (still()) { w.x = n; w.v = 0; w.lay = null; } kick(); } drawNum(e, w); };
document.fonts.addEventListener("loadingdone", () => { inks = null; tab1 = 0; for (const [e, w] of RG.wheels) if (e.isConnected) { e.says = ""; w.lay = null; drawNum(e, w); } });
/* Who is on their way: [from, to, for dinner]. They have left the tab they were on in the first frame, because the press counts at once. Where they go, they are counted when they land: the tab, the number in the ring and the line under it turn together, one by one */
const onWay = () => [...RG.sky.filter((f) => !f.back).map((f) => [f.k0, f.to, f.day]), ...RG.slots.filter((m) => m.trip && !m.trip.back).map((m) => [m.trip.k0, m.k, m.trip.day])];
const countOf = (f, k) => { const l = RG.list ? onWay() : []; return (k === "yes" ? f.coming : f[k] || 0) - l.filter(([, b]) => b === k).length; };
const factsSeen = (S) => { const f = { ...facts(S) }; if (RG.list) for (const [a, b, day] of onWay()) { const one = day ? "day" : "evening"; for (const [k, by] of [[a, 1], [b, -1]]) { f[k] += by; f[one + cap(k)] += by; if (k === "no" && a !== "yes" && day) f.dinnerMost -= by; if (k === "yes") { f.coming += by; if (day) f.dinnerNow += by; } } } return f; };
let counting = false; const countNow = () => { if (counting) return; counting = true; queueMicrotask(() => { counting = false; if (!field("mring")) return; const S = Store.S, f = facts(S), l = onWay(), two = making(S); for (const e of $$(".tab .tn")) wheelTo(e, two ? f.guests + f.two : countOf(f, e.closest(".tab").dataset.part)); wheelTo($(".mnum"), midText(S).n + l.filter(([a, , day]) => a === "yes" && day).length - l.filter(([, b, day]) => b === "yes" && day).length, true, midText(S).n); quietNow(S); moreNow(S); if (onDesk()) tabLine(S); }); };

/* ---------- what stands in the middle ---------- */
const midText = (S, f = facts(S)) => {
  const early = !f.yes, n = early ? f.dinnerMost : f.dinnerNow, eve = early ? f.eveningMost : f.eveningYes, place = S.place || "The venue"; if (!f.guests) return { n: 2, say: "Just you two, so far", more: "" };
  return { n, say: early ? "for dinner, if everybody comes" : isOver(S) ? "were at dinner" : "coming to dinner", eve: !f.seatsShort && eve > 0, nEve: !early && !f.seatsShort && eve, more: f.seatsShort ? `${place} seats ${f.seats}, ${f.seatsShort} too few` : eve ? `and ${eve} more for the evening` : early ? (f.seats ? `${place} seats ${f.seats}` : "") : !(f.waiting + f.notInvited) ? "Everybody has replied" : !f.dayOpen && !isOver(S) ? "Everybody for dinner has replied" : "" };
};
/* how many it will be when nobody says no. It stands under No reply yet, and in the ring while that tab is pointed at */
const mostText = (S, f = facts(S)) => (f.yes && f.dayOpen && !isOver(S) ? `${f.dinnerMost} if ${lastOnes(S).replace(/<[^>]*>/g, "") || "everybody says yes"}` : "");
const wordsIn1 = (e, t) => { if (!e || e.says1 === t) return; const was = e.says1; e.says1 = t; e.textContent = t; if (was !== undefined && t) move(e, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], 260, { lives: true }); };
/* The line under it has a number that turns as well: the evening's, and for two seconds after a Can't come how many that makes. Its words stay where they are while it turns */
const numIn1 = (e, key, was, n, then) => { if (e.says1 !== key) { const had = e.says1; e.says1 = key; e.innerHTML = `${was}<b class="mn"></b>${then}`; if (had !== undefined) move(e, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], 260, { lives: true }); } const b = $(".mn", e), w = RG.wheels.get(b), up = w && w.to !== n; wheelTo(b, n); if (up) move(b, [{ transform: "scale(1)" }, { transform: "scale(1.32)", offset: .35 }, { transform: "scale(1)" }], 420, { lives: true }); };
const moreNow = (S) => { const f = RG.list ? factsSeen(S) : facts(S), t = midText(S, f), e = $(".mmore"), most = RG.of?.k === "waiting" && mostText(S), no = !most && RG.tell > 0 && RG.no && !isPhone() /* on a phone it stays the line it is, and only its number turns */; /* not before the first of them has landed */ if (!e) return; if (no) numIn1(e, "no", "", f.no, " can't come"); else if (!most && t.nEve) numIn1(e, "eve", isPhone() ? "" : "and ", t.nEve, isPhone() ? " more in the evening" : " more for the evening"); else wordsIn1(e, most || t.more); e.toggleAttribute("data-my-eve", !!t.eve && !most && !no); e.toggleAttribute("data-my-no", no); };
const tellNo = (ms) => { clearTimeout(RG.tell); RG.tell = setTimeout(() => { RG.tell = 0; RG.no = false; if ($(".mmore")) moreNow(Store.S); }, ms * Move.slow); };
const ringMark = (S) => `<section class="mring" data-k="mring" aria-label="${esc(((t) => `${t.n} ${t.say}. ${t.more}`)(midText(S)))}"><div class="mcv" data-k="mcv" data-keep aria-hidden="true"></div><div class="mmid" data-k="mmid" data-keep aria-hidden="true"><div class="mone"><div class="mnum"></div><p class="msay"></p><p class="mmore"></p></div><div class="mwho"><b></b><span></span></div></div></section>`;

/* ---------- an answer flies ----------
   The marks in the button are theirs, one for each of them, and they are what flies: up in a high arc, thick at the head and thin at the tail, and into its place from outside, where it is as long and as wide as a mark. A point does the same with a short tail. The place can be on its way as well, so it is drawn anew in every frame */
const FLY = 430, SETS = 20, APART = 90, flight = bend(.36, .08, .56, .9), svgFor = () => $(".msky", ghosts()) || ghosts().appendChild(Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "svg"), { classList: "msky" }));
/* The way it takes: up out of the button, along the upper edge of its own line, where nothing is written, past the end of the list, and from outside into the ring. So it never crosses anything that can be read. It gives the point at 0 to 1 of the way */
const flyWay = (A, on1, s, a, end, X, Y) => {
  const out = on1(s.R + s.long * .9), y = A.box ? A.box.t - 6 : A.y - 22, x0 = A.x + 24, E = { x: Math.max(x0 + 10, (A.edge ?? A.x + 200) + 6), y }, l = [A];
  const bow = (p, q, r, e, n) => { for (let i = 1; i <= n; i++) { const v = i / n, w = 1 - v, g = (k) => w ** 3 * p[k] + 3 * w * w * v * q[k] + 3 * w * v * v * r[k] + v ** 3 * e[k]; l.push({ x: g("x"), y: g("y") }); } };
  bow(A, { x: A.x + 1, y: y + 5 }, { x: A.x + 7, y }, { x: x0, y }, 8); l.push(E);
  /* a place that can be seen from there is gone to in one bow. To the others it goes round outside the ring, the shorter way, and never across it */
  const aE = Math.atan2(E.x - X, Y - E.y), see = Math.acos(Math.min(1, s.R / Math.hypot(E.x - X, E.y - Y))), d = ((a - aE + 3 * Math.PI) % ROUND) - Math.PI;
  if (Math.abs(d) < see * .8) bow(E, { x: E.x + Math.max(24, Math.min(X - s.R - E.x, (out.x - E.x) * .55)), y }, out, end, 24);
  else { const r = s.R + s.long * .5, up = Math.sign(d) * Math.sin(aE) > 0 ? 1 : -1, F = { x: E.x + 6, y: y + up * 30 }, p = [{ x: F.x, y: F.y - up * 40 }, F]; /* round the corner at the end of the list, and not over it */ l.at(-1).x = Math.max(x0, E.x - 20); bow(l.at(-1), { x: E.x + 4, y }, { x: F.x, y: y + up * 8 }, F, 8); for (let u = see * .85; u < Math.abs(d) - .28; u += .34) { const q = aE + Math.sign(d) * u; p.push({ x: X + r * Math.sin(q), y: Y - r * Math.cos(q) }); } p.push(on1(s.R + s.long * .5), end, { x: 2 * end.x - out.x, y: 2 * end.y - out.y });
    for (let i = 1; i < p.length - 2; i++) for (let j = 1; j <= 8; j++) { const v = j / 8, [o, m, n, z] = [p[i - 1], p[i], p[i + 1], p[i + 2]], g = (k) => .5 * (2 * m[k] + (n[k] - o[k]) * v + (2 * o[k] - 5 * m[k] + 4 * n[k] - z[k]) * v * v + (3 * m[k] - o[k] - 3 * n[k] + z[k]) * v ** 3); l.push({ x: g("x"), y: g("y") }); } }
  const far = [0]; for (let i = 1; i < l.length; i++) far.push(far[i - 1] + Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y)); const all = far.at(-1);
  return (v) => { const d = Math.max(0, Math.min(1, v)) * all; let i = 1; while (i < l.length - 1 && far[i] < d) i++; const k = (d - far[i - 1]) / (far[i] - far[i - 1] || 1), p = l[i - 1], q = l[i]; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; };
};
/* it can be seen from the edge of the button on: inside, the white stroke is the one that leaves (tabs.css) */
let clips = 0; const outOfBox = (f) => { const b = f.from.box, v = svgFor(); if (!b) return; const c = document.createElementNS("http://www.w3.org/2000/svg", "clipPath"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); c.id = `mclip${++clips}`; p.setAttribute("clip-rule", "evenodd"); p.setAttribute("d", `M-99-99H9999V9999H-99ZM${b.l} ${b.t}H${b.r}V${b.b}H${b.l}Z`); c.append(p); v.append(c); f.e.setAttribute("clip-path", `url(#${c.id})`); f.clip = c; };
const drawFly = (f, t, box, n) => {
  const i = RG.list.findIndex((x) => x.id === f.id); if (i < 0) return; if (!f.e) { f.e = document.createElementNS("http://www.w3.org/2000/svg", "path"); if (f.to === "no") f.e.setAttribute("class", "no"); svgFor().append(f.e); outOfBox(f); const e = f.e, rm = e.remove.bind(e), c = f.clip; e.remove = () => { c?.remove(); rm(); }; } const s = shapeOf(n), no = f.to === "no", fat = no && !isPhone() /* on a phone both answers are the same thin line of ink, and a no ends as a point */, a = (f.a ?? (i + .5) / n) * ROUND, X = box.left + box.width / 2, Y = box.top + box.height / 2, on1 = (r) => ({ x: X + r * Math.sin(a), y: Y - r * Math.cos(a) });
  const way = flyWay(f.from, on1, s, a, on1(no ? s.mid : s.R - s.long), X, Y);
  const at = (x) => { const u0 = flight(Math.max(0, Math.min(1, x))), v = f.back ? 1 - u0 : u0; return way(v); };
  /* its head is where the time is, and its tail a moment behind: the faster it is, the longer. At the end it is as long as a mark */
  const long = (no ? (fat ? 30 : s.long) * (1 - soft((t - .7) / .3)) : s.long) * Math.min(1, t * 5), l = [at(t)]; let len = 0, back = t; while (back > 0 && len < 260 && l.length < 22) { back -= .016; const p = at(back), q = l.at(-1); len += Math.hypot(p.x - q.x, p.y - q.y); l.push(p); if (len >= long && (fat || back < t - .135)) break; }
  const want = fat ? Math.min(len, long) : t > .78 ? long + Math.max(0, len - long) * (1 - (t - .78) / .22) : len; if (len > want) { let left = want, k = 1; for (; k < l.length; k++) { const g = Math.hypot(l[k].x - l[k - 1].x, l[k].y - l[k - 1].y); if (g >= left) { l[k] = { x: l[k - 1].x + (l[k].x - l[k - 1].x) * left / g, y: l[k - 1].y + (l[k].y - l[k - 1].y) * left / g }; break; } left -= g; } l.length = Math.min(l.length, k + 1); }
  const N = l.length - 1, ink = (Math.max(2.4, Math.min(s.wide, 15) / 2) + (Math.max(1.25, Math.min(s.wide, 15) / 2) - Math.max(2.4, Math.min(s.wide, 15) / 2)) * soft((t - .82) / .18)) * Math.min(1, .7 + t * 2), r0 = fat ? 3.5 + 2.5 * soft(t * 4) + (dotOf(s, "no") * .7 - 6) * soft((t - .8) / .2) : no ? ink + (dotOf(s, "no") * .7 - ink) * soft((t - .8) / .2) : ink, thin = fat ? .1 : t > .7 ? .16 + .84 * soft((t - .7) / .3) : .16, L = [], M = []; l.forEach((p, k) => { const q = l[Math.max(0, k - 1)], o = l[Math.min(N, k + 1)], g = Math.hypot(q.x - o.x, q.y - o.y) || 1, w = Math.max(1.25, r0 * (1 - (1 - thin) * (k / Math.max(1, N)) ** .8)) /* never finer than 2.5 px, also with 320 guests */, nx = (q.y - o.y) / g * w, ny = -(q.x - o.x) / g * w; L.push([p.x + nx, p.y + ny]); M.unshift([p.x - nx, p.y - ny]); });
  const pt = (p) => p.map((v) => v.toFixed(1)).join(" "), rt = Math.max(1.25, r0 * thin), h = l[0]; f.e.setAttribute("d", len < 1.5 ? `M${pt([h.x - r0, h.y])}a${r0} ${r0} 0 1 1 ${2 * r0} 0a${r0} ${r0} 0 1 1 ${-2 * r0} 0Z` : `M${L.map(pt).join("L")}A${rt} ${rt} 0 0 0 ${pt(M[0])}L${M.map(pt).join("L")}A${r0} ${r0} 0 0 0 ${pt(L[0])}Z`); f.e.style.opacity = f.back ? Math.min(1, (1 - t) * 6) : 1;
};
/* it is there: at its full length at once, a little too far in, with its light on, and the ones beside it feel it */
const lands = (f) => {
  f.e?.remove(); RG.sky = RG.sky.filter((x) => x !== f); if (f.back) return; const i = RG.list?.findIndex((x) => x.id === f.id) ?? -1, m = RG.slots[i]; if (!m) return countNow(); if (f.to === "no") { m.hid = false; if (!still()) { Object.assign(m, { mix: 1, lit: 1, hitV: -200, pop: .7, popV: 0 }); RG.rings.push({ id: f.id, a: m.a, t0: performance.now() }); knock(i, 9, 4); } RG.no = true; countNow(); takeIn("no"); if (!RG.sky.length && f.last) round(); return; } if (m.next) turn(m); if (still()) Object.assign(m, { l: longOf(m), mix: 1 }); else { Object.assign(m, { l: longOf(m), lv: 0, mix: 1, lit: 1, hitV: -330 }); knock(i); }
  countNow(); takeIn("yes"); if (!RG.sky.length && f.last) round();
};

/* ---------- after every drawing ---------- */
const fresh1 = (a) => ({ a, av: 0, l: 0, lv: 0, lift: 0, liftV: 0, hit: 0, hitV: 0, out: 0, trip: null, mix: 1, lit: 0, pop: 0, popV: 0, hid: false, see: 1, up: false, k: "waiting", eve: false, next: null, due: 0 });
const sizeRing = () => { const d = field("mcv"), e = $(".mring"); if (!d || !e) return false; let c = d.firstChild; if (!c) { c = document.createElement("canvas"); d.append(c); RG.tone = null; } RG.cv = c; const s = e.offsetWidth, k = Math.max(1, window.devicePixelRatio || 1) * (window.devicePixelRatio > 1.4 ? 1 : 1.5), px = Math.round((s + 2 * PAD) * k); if (c.width !== px) { c.width = c.height = px; } RG.size = s; return true; };
AFTER.push((S) => {
  const go = launch; launch = null; if (!sizeRing()) { RG.list = null; for (const f of RG.sky) f.e?.remove(); RG.sky = []; RG.gone = []; RG.rings = []; return; } const now = performance.now(), had = RG.list, new1 = !had || RG.name !== Store.name, undo = !!ring.quick, was = new Map(new1 ? [] : had.map((x) => [x.id, x]));
  const at = new Map(S.households.flatMap((h) => h.people.map((p) => [p.id, standsAt(h, p)]))); RG.came = new1 ? [] : [...RG.came.filter((id) => at.get(id) === "yes"), ...[...at].filter(([id, k]) => k === "yes" && was.has(id) && was.get(id).k !== "yes").map(([id]) => id)];
  const L = standing(S), n = L.length, t = midText(S), e = $(".mring"); RG.list = L; RG.name = Store.name;
  if (new1) { // the first time: the ring fills once, from twelve o'clock round
    for (const f of RG.sky) f.e?.remove(); RG.sky = []; RG.waves = []; RG.gone = []; RG.rings = []; clearTimeout(RG.tell); RG.tell = 0; RG.no = false; RG.slots = L.map(({ k, eve }, i) => Object.assign(fresh1((i + .5) / n), { k, eve, l: longOf({ k, eve }) })); if (!still()) RG.slots.forEach((m, i) => { const { k, eve } = m; if (longOf(m)) Object.assign(m, { k: "free", l: 0, next: { k, eve }, due: now + 80 + i / n * 420 }); });
  } else {
    const order = had.map((x) => x.id), ids = new Set(L.map((x) => x.id)), own = new Map(); for (let i = order.length - 1; i >= 0; i--) if (!ids.has(order[i])) { RG.slots.splice(i, 1); order.splice(i, 1); }
    RG.sky = RG.sky.filter((f) => f.back || at.get(f.id) === f.to || (f.e?.remove(), false)); // an answer that is taken back while it is in the air is let go. The others fly on
    /* whoever can't come takes their mark along, and with Undo it comes back the same way */
    for (const x of L) { const o = was.get(x.id); if (!o || o.k === x.k || (x.k === "no" ? false : o.k !== "no" || x.k === "yes")) continue; const i = order.indexOf(x.id); own.set(x.id, RG.slots.splice(i, 1)[0]); order.splice(i, 1); }
    const last1 = !facts(S).waiting && had.some((x) => x.k === "waiting"), between1 = (i) => ((RG.slots[i - 1]?.a ?? 0) + (RG.slots[i]?.a ?? 1)) / 2;
    let q = 0; L.forEach((x, i) => { const m = own.get(x.id), k0 = m && was.get(x.id).k; if (m?.next) turn(m);
      if (m && !still() && x.k === "no" && go?.v === "no" && go.ids.includes(x.id)) { RG.gone.push({ a: m.a, l: m.l, lift: m.lift, from: blend(toneOf(m), (RG.tone || tones()).up, (k0 === "yes" ? .8 : .55) * Math.min(1, m.lift)), t0: now + 50 * q * Move.slow }); /* in the colour and at the place in which it can be seen at this moment */ RG.slots.splice(i, 0, Object.assign(fresh1(between1(i)), { k: "no", eve: x.eve })); RG.sky.push({ id: x.id, k0, to: "no", day: !x.eve && x.h !== "us", from: go.at[q % go.at.length], nth: q, t0: now + (SETS + APART * q++) * Move.slow, ms: FLY, last: last1 }); }
      else if (m && !still() && undo && k0 === "no") { const b = $(`.lst .r[data-h="${x.h}"] .ans .a2`), r = b && homeOf(b); if (r && !m.hid) RG.sky.push({ id: x.id, back: true, to: "no", day: false, a: m.a, from: marksIn(b, r)[0], nth: q, t0: now + 70 * q++ * Move.slow, ms: 380 }); RG.slots.splice(i, 0, Object.assign(fresh1(between1(i)), { k: x.k, eve: x.eve, lit: .5 })); }
      else if (m) { m.from = toneOf(m); Object.assign(m, { trip: still() ? null : { t0: now + (20 + 50 * q++) * Move.slow, a0: m.a, l0: m.l, k0, day: !x.eve && x.h !== "us", back: undo }, k: x.k, eve: x.eve, mix: still() ? 1 : 0, lit: 0 }); RG.slots.splice(i, 0, m); } else if (!was.has(x.id)) RG.slots.splice(i, 0, Object.assign(fresh1(between1(i)), { k: x.k, eve: x.eve, lit: 1 })); });
    if ([...own.keys()].some((id) => at.get(id) === "no" || was.get(id).k === "no")) { if (undo) { clearTimeout(RG.tell); RG.tell = 0; RG.no = false; } else { if (still()) RG.no = true; tellNo(SETS + APART * q + FLY + 1900); } } /* what has been taken back is not told: the line is at once what it was */
    if (own.size && !still()) RG.hold = now + 150 * Move.slow; // the others close up when it has let go
    const fly1 = go?.v === "yes" && !undo && !still() ? L.filter((x) => go.ids.includes(x.id) && x.k === "yes" && was.get(x.id)?.k !== "yes") : [], back = undo && !still() ? had.filter((x) => x.k === "yes" && at.has(x.id) && at.get(x.id) !== "yes") : [], step = fly1.length > 5 ? 55 : APART;
    fly1.forEach((x, i) => { const one = { id: x.id, k0: was.get(x.id).k, to: "yes", day: !x.eve, from: go.at[i % go.at.length], nth: i, t0: now + (SETS + i * step) * Move.slow, ms: FLY, last: last1 && i === fly1.length - 1 }; RG.sky.push(one); });
    const air = new Map(RG.sky.filter((f) => !f.back).map((f) => [f.id, f.to])); let j = 0;
    L.forEach((x, i) => { const m = RG.slots[i], w = m.next || m, to = air.get(x.id); m.hid = to === "no"; if (to) { if (to === "yes" && m.k !== "yes") { m.next = { k: "yes", eve: x.eve }; m.due = Infinity; } return; } if (w.k === x.k && w.eve === x.eve && m.due !== Infinity) return; if (m.k === x.k && m.eve === x.eve) return void (m.next = null); m.next = { k: x.k, eve: x.eve }; m.due = now + Math.min(j++ * (undo ? 24 : 60), 420) * Move.slow; });
    back.forEach((x, i) => { const b = $(`.lst .r[data-h="${x.h}"] .ans .a1`), r = b && homeOf(b); if (r) { RG.sky.push({ id: x.id, back: true, to: "yes", day: false, from: marksIn(b, r)[0] /* all of them into the one stroke again */, nth: i, t0: now + i * 70 * Move.slow, ms: 380 }); } });
  }
  liftAll(); wordsIn1($(".msay", e), t.say); moreNow(S); if (RG.of) sayMark(RG.of); countNow(); kick(); if (still()) beat();
});
const round = () => { const n = RG.slots.length; for (let i = 0; i < n; i++) setTimeout(() => { const m = RG.slots[i]; if (m && m.k === "yes") { m.lit = 1; m.lv += 4; kick(); } }, i / n * 700 * Move.slow); }; // the last one has replied: a light goes once all the way round
/* the tab takes it in */
const takeIn = (k, delay = 0) => { const e = $(`.tab[data-part="${k}"] .tm`) || $(`.tab[data-part="${k}"] .tn`); /* Not invited has no mark, and its number takes them in */ if (e) move(e, [{ transform: "scale(1)" }, { transform: "scale(1.4)", offset: .28 }, { transform: "scale(.92)", offset: .62 }, { transform: "scale(1)" }], 460, { delay, lives: true }); };
/* where the marks in a button are: that is where they set off from. at: where the button is at home */
const marksIn = (b, at = b.getBoundingClientRect()) => { const q = b.getBoundingClientRect(), y = at.top + at.height / 2, l = $$(".bm > i", b).map((e) => e.getBoundingClientRect()).filter((r) => r.width), end = l.at(-1), box = { l: q.left, r: q.right, t: at.top, b: at.top + at.height }, edge = b.closest(".rw1, .lst")?.getBoundingClientRect().right, one = { x: end ? end.left + end.width / 2 : q.left + 24, y, box, edge }; return end ? l.map(() => one) : [one]; }; /* they all leave from the one stroke, and the tick is drawn where it stood */

/* ---------- whose mark it is ----------
   Point near a mark, and the middle says who that is: their whole family stands out. On a line of the list it is the same the other way round, and on the words that count the evening it is all of them. A press on a mark goes to the part of the list it is in */
const sayMark = (of) => {
  const e = $(".mring"), i = of?.i, x = i != null && RG.list?.[i]?.h ? RG.list[i] : null, w = $(".mwho", e); if (!e) return; e.toggleAttribute("data-my-who", !!x); if (!x || !w) return; const h = x.h === "us" ? null : houseBy(Store.S, x.h), p = h?.people.find((q) => q.id === x.id), t = h ? (p ? inFull(h, p) : "") : Couple.seats(Store.S)[+x.id.slice(2)];
  if (w.says !== t + x.k) { w.says = t + x.k; $("b", w).textContent = t; $("span", w).textContent = h ? cap(SAY[x.k]) + (x.eve ? ", evening only" : "") : "One of you two"; }
};
const pointAt = (of) => { const key = (o) => (o ? `${o.i ?? ""}|${o.h ?? ""}|${o.k ?? ""}|${o.eve ?? ""}` : ""); if (key(of) === key(RG.of)) return; RG.of = of; liftAll(); sayMark(of); moreNow(Store.S); kick(); };
const liftAll = () => { const of = RG.of, h = of?.h ?? (of?.i != null ? RG.list?.[of.i]?.h : null); RG.slots.forEach((m, i) => { const x = RG.list?.[i]; m.up = of?.eve ? !!x?.eve && x.k === (facts(Store.S).yes ? "yes" : x.k) : !!h && x?.h === h && (!of.in || x.k === of.in); m.tip = m.up && i === of?.i; /* the one under the pointer stands out a little further than the family */ }); };
const markAt = (e) => { const q = $(".mring")?.getBoundingClientRect(), n = RG.slots.length; if (!q || !n) return null; const x = e.clientX - q.left - q.width / 2, y = e.clientY - q.top - q.height / 2, r = Math.hypot(x, y), { R, long } = shapeOf(n); if (r > R + 22 || r < R - long - 26) return null; const i = Math.floor((Math.atan2(x, -y) + ROUND) % ROUND / ROUND * n); return RG.list?.[i]?.h ? { i } : null; };
addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || !RG.list) return; const on = e.target.closest?.(".rt.now"), eve = e.target.closest?.(".mmore[data-my-eve]"), r = e.target.closest?.(".lst .r[data-h], .new li, .tab"); const at = eve ? { eve: true } : r ? (r.dataset.part ? { k: r.dataset.part } : { h: r.dataset.h || r.dataset.k?.slice(2), in: r.dataset.goes }) : on ? markAt(e) : null, m = $(".mring"); if (m) m.style.cursor = at?.i != null ? "pointer" : ""; pointAt(at); }, { passive: true });
document.documentElement.addEventListener("pointerleave", () => pointAt(null));
addEventListener("click", (e) => { const on = e.target.closest?.(".mring"), at = on && markAt(e), x = at && RG.list[at.i]; if (x?.h) ACT.tab(x.k, x.h); });
addEventListener("resize", () => { if (sizeRing()) { RG.t = performance.now(); inks = null; drawMarks(RG.t); countNow(); } });
