/* ===== the ring: how everybody stands, at a glance =====
   At the top of the right side, above whatever is open there, in the same place and of the same shape as the one in Money. So it is in sight at the moment they press Coming, and that is when it fills.
   From twelve o'clock on: everybody who is coming, everybody they are still waiting for, in the order of the list, and whoever can't come. Purple is settled, light grey is still open, dark grey is out. What is settled is thick, the rest is thin. Three pieces, never more: a small one for each family was the fussiest thing on the page. Whose part is whose shows under the pointer.
   Every group has exactly its share of the circle, so what is drawn and the number in it say the same thing.
   It is about everybody who has been asked, and the two of them are in it, as they are everywhere: 60 for dinner and 7 for the evening are the 67 in it. Whoever has no invitation yet is not in it: with them, adding friends made it fall from 81% to 77%.
   It gives percentages. Under the pointer a percentage turns into people: "12 of 83".
     parts    { yes: [{ h, ps }], waiting: ..., no: ... }        at   { person: { k, z: [from, to] } }  whose part is where, in radians
     a, b     where purple ends and where dark grey begins, as it is drawn now. An answer moves them, from wherever they are at that moment to where they belong
     came     who has answered since the two of them last looked, the newest last. They stand beside those who haven't replied yet, so what is new is one piece
     lights   { name: people }  whose piece is white for a moment
     of       whose piece is lit under the pointer: { h: family, in: part, here: the pointer is on the ring itself }, or a whole group: { k: part }, and { mid } in the middle
     first    "all": the page has just been opened, so what is new is lit once        quick   what is drawn next is an Undo or a Redo */
const ring = { parts: null, at: new Map(), a: 0, b: 0, run: null, came: [], lights: new Map(), of: null, first: "", quick: false }, TURN = 2 * Math.PI;
const AROUND = ["yes", "waiting", "no"], SAYS = { yes: "coming", waiting: "no reply yet", no: "can't come" };
let madeFrom = [], made = null; const ringParts = (S) => {
  if (made && madeFrom[0] === S && madeFrom[1] === ring.came) return made; const at = { yes: [], waiting: [], no: [] }, nth = (p) => ring.came.indexOf(p.id), last = (x) => Math.max(...x.ps.map(nth)), us = { id: "us", invited: "day", people: Couple.seats(S).map((first, i) => ({ id: "us" + i, first })) };
  for (const h of S.households) for (const k of AROUND) { const ps = h.people.filter((p) => standsAt(h, p) === k); if (ps.length) at[k].push({ h, ps }); }
  inOrder("waiting", at.waiting); for (const [k, way] of [["yes", 1], ["no", -1]]) { for (const x of at[k]) x.ps.sort((p, q) => way * (nth(p) - nth(q))); at[k].sort((x, y) => way * (last(x) - last(y))); }
  at.yes.unshift({ h: us, ps: us.people }); madeFrom = [S, ring.came]; return (made = at);
};
const many = (l) => l.reduce((n, x) => n + x.ps.length, 0), allAsked = (at) => AROUND.reduce((n, k) => n + many(at[k]), 0), idsOf = (x) => x.ps.map((p) => p.id);
/* not before somebody has been invited, not while the first invitations go out, and not when a phone has to read a code in a low window */
const ringOn = (S) => { const at = ringParts(S), yes = at.yes.length > 1, no = at.no.length > 0; return (yes || no || at.waiting.length > 0) && !(UI.run && !yes && !no) && !(UI.code && innerHeight - 40 < 860 && !isPhone()); };
const ringEl = (S) => {
  if (!ringOn(S)) return ""; const at = ringParts(S), n = hundredths(AROUND.map((k) => many(at[k]))), of = (k) => n[AROUND.indexOf(k)], pct = (k) => `<span class="rn"><b data-swap="r-${k}" data-n="pct${cap(k)}">${of(k)}</b><i>%</i></span>`;
  /* the ring in one sentence, with everybody it counts: the number for dinner has no evening guests in it. There is always room for two lines, so nothing beside it ever moves */
  const y = many(at.yes), all = allAsked(at), eve = AROUND.some((k) => at[k].some((x) => x.h.invited === "evening")), more = S.households.some((h) => h.people.some((p) => standsAt(h, p) === "notInvited")), inB = `<b data-swap="r-in" data-n="coming">${y}</b>`, allB = `<b data-swap="r-of" data-n="asked">${all}</b>`, most = (t) => `<strong>${t}</strong>`;
  const who = at.yes.length < 2 ? `just you two${more ? "" : " so far"}` : `you ${eve ? "and the evening" : "two"} included`, words = `${most(y === all ? `All ${allB}` : `${inB} of ${allB}`)}${more ? " asked" : ""} are coming, <span>${who}</span>`;
  return `<section class="stand" data-k="ring" data-fly="ring" data-fade="first" aria-label="How everybody stands"><button type="button" class="rg" data-k="rg" data-do="ring"><span class="rd" data-k="rd" data-keep aria-hidden="true"><svg viewBox="0 0 200 200"></svg><span class="rwho"></span></span><span class="rc" data-k="rc">${pct("yes")}<span class="rw">coming</span></span></button>
<div class="rps" data-k="rps"><p class="rof${more && all > 99 ? " long" : ""}" data-k="rof">${words}</p>${["waiting", "no"].map((k) => `<button type="button" class="rp ${k}" data-k="rp-${k}" data-of="${k}"${act("part", k)}${of(k) ? "" : " disabled"}><i></i><span class="rw">${cap(SAYS[k])}</span>${pct(k)}</button>`).join("")}</div></section>`;
};

/* ---------- drawing it ----------
   The shape is Money's (sector, in view.js there). In a circle of 200 every piece lies round 91.5: what is settled is 15.5 thick, the rest 7.5. Half of the gap between two pieces comes out of each of them, never out of somebody else's share: taken off the whole circle they made 80% look like 75%. A circle that is nearly full closes, and one in three hundred is still a line */
const SVG = "http://www.w3.org/2000/svg", MID = 91.5, HALF = { yes: 7.75, waiting: 3.75, no: 3.75 };
const pathIn = (k, cls = k) => { const s = $(".rd svg"); let e = $(`[data-p="${k}"]`, s); if (!e) { e = document.createElementNS(SVG, "path"); e.dataset.p = k; e.setAttribute("class", cls); s.append(e); } return e; };
/* one piece, from a to b, with soft corners */
const pieceOf = ([a, b], half) => {
  const r1 = MID + half, r0 = MID - half, at = (x, r) => `${(100 + r * Math.sin(x)).toFixed(2)} ${(100 - r * Math.cos(x)).toFixed(2)}`, arc = (r, far, way, x, on = r) => `A${r} ${r} 0 ${far} ${way} ${at(x, on)}`;
  if (b - a > TURN - .002) return `M${at(0, r1)}${arc(r1, 1, 1, Math.PI)}${arc(r1, 1, 1, TURN)}ZM${at(0, r0)}${arc(r0, 1, 0, Math.PI)}${arc(r0, 1, 0, TURN)}Z`;
  if ((b - a) * MID < .3) return ""; const c = +Math.min(half > 5 ? 3 : 1.6, (b - a) * r0 / 2.2).toFixed(3), o = Math.asin(c / (r1 - c)), i = Math.asin(c / (r0 + c)), far = (x) => +(b - a - 2 * x > Math.PI), e1 = (r1 - c) * Math.cos(o), e0 = (r0 + c) * Math.cos(i);
  return `M${at(a + o, r1)}${arc(r1, far(o), 1, b - o)}${arc(c, 0, 1, b, e1)}L${at(b, e0)}${arc(c, 0, 1, b - i, r0)}${arc(r0, far(i), 0, a + i)}${arc(c, 0, 1, a, e0)}L${at(a, e1)}${arc(c, 0, 1, a + o, r1)}Z`;
};
const seen = ([a, b]) => { const g = Math.min(1.2 / MID * Math.min(1, (1 - (b - a) / TURN) * 25), (b - a) * .35), w = Math.max(b - a - 2 * g, Math.min(.022, b - a)) / 2, m = (a + b) / 2; return [m - w, m + w]; };
/* everybody's own place in the circle, one after the other */
const placesIn = (at) => { const one = TURN / allAsked(at), out = new Map(); let i = 0; for (const k of AROUND) for (const p of at[k].flatMap(idsOf)) out.set(p, { k, z: [one * i, one * ++i] }); return out; };
const spanOf = (k) => (k === "yes" ? [0, ring.a] : k === "no" ? [ring.b, TURN] : [ring.a, ring.b]);
/* somebody's own piece, as far as their group has come by now. Those who stand side by side are one */
const theirPiece = (ids) => AROUND.map((k) => {
  const [from, to] = seen(spanOf(k)), runs = []; for (const [x, y] of ids.map((id) => ring.at.get(id)).filter((x) => x?.k === k).map((x) => x.z).sort((x, y) => x[0] - y[0])) if (runs.length && x - runs.at(-1)[1] < 1e-6) runs.at(-1)[1] = y; else runs.push([x, y]);
  return runs.map(([x, y]) => pieceOf([Math.max(x, from), Math.min(y, to)], HALF[k])).join("");
}).join("");
const ink = () => {
  if (!ring.parts || !$(".rd svg")) return; const put = (k, d, cls) => { const e = pathIn(k, cls); if (e.getAttribute("d") !== d) e.setAttribute("d", d); };
  for (const k of ["waiting", "no", "yes"]) put(k, pieceOf(seen(spanOf(k)), HALF[k])); for (const [k, ids] of ring.lights) put(k, theirPiece(ids), "lit"); const e = $(".rd .point:not([data-gone])"); if (e) e.setAttribute("d", theirPiece(theirs(ring.of).flatMap(idsOf)));
};
/* An answer moves an end: purple runs on over the light grey, and dark grey comes to meet it. From wherever they are, so the next press cuts nothing short. Undo takes no trip: that is there within 150 ms */
const goRound = (a, b) => {
  ring.run?.cancel(); const a0 = ring.a, b0 = ring.b, quick = ring.quick; ring.run = tween(quick ? NEW : WAY, (v) => { ring.a = a0 + (a - a0) * v; ring.b = b0 + (b - b0) * v; ink(); }, { ease: quick ? "land" : "travel" }); if (ring.run) ring.run.lives = true;
};
/* Here it is: the light that their line has, for as long. Whoever has just answered comes out of the end of their group white, and lets go */
let lits = 0; const lightIn = (ids, light = .92) => {
  if (!ids.length || still() || !$(".rd svg")) return; const k = "new-" + ++lits; ring.lights.set(k, ids); ink(); const e = pathIn(k, "lit"); e.style.opacity = 0;
  move(e, [{ opacity: light, offset: 0, easing: "linear" }, { opacity: light, offset: .4, easing: EASE }, { opacity: 0, offset: 1 }], 600, { ease: "own", fill: "none", lives: true, done: () => { ring.lights.delete(k); e.remove(); } });
};
const drawRing = (S) => {
  if (!field("rg")) { ring.run?.cancel(); ring.parts = null; return; } const was = $(".rd path") && ring.parts, old = ring.at;
  if (was) { const just = ["yes", "no"].flatMap((k) => ringParts(S)[k].flatMap(idsOf).filter((p) => old.get(p)?.k !== k)); if (just.length) ring.came = [...ring.came.filter((p) => !just.includes(p)), ...just]; }
  const at = ringParts(S); if (at === was) return; const one = TURN / allAsked(at), a = one * many(at.yes), b = TURN - one * many(at.no);
  ring.parts = at; ring.at = placesIn(at);
  if (!was || still()) { ring.run?.cancel(); ring.a = a; ring.b = b; ink(); if (!was) news(S); }
  else { const went = [...ring.at].filter(([p, x]) => old.has(p) && old.get(p).k !== x.k).map(([p]) => p); goRound(a, b); if (went.length) { if (ring.of?.h && !ring.of.here) dark(); lightIn(went); if (was.waiting.length && !at.waiting.length) lightIn(at.yes.flatMap(idsOf), .3); } } // dark: another line has moved up under the pointer. That one is lit when the pointer moves. And when the last one has replied, everybody who is coming is light with them
  if (ring.of && wordsOn()) sayWho(ring.of);
};
AFTER.push(drawRing);
/* One flag for the family that is meant: their line and their piece are lit together, and go out together. When something else stands now where the pointer or the keyboard is, both do. "here" is the pointer on the ring itself, and that hasn't gone anywhere */
AFTER.push(() => { const h = ring.of?.h; if (!h || ring.of.here) return; const at = [document.elementFromPoint(...spot), byKeys && document.activeElement].map(pointedAt).find((x) => x?.h === h); if (at) lightRing(at); else dark(); });

/* ---------- what is new ----------
   Ring, numbers and words stand there from the first frame on with what is true now: a number that counts up is wrong for half a second. What has come in since they last looked is lit once, in the ring and in the news at the same moment: once a day, and with every wedding that is picked from the menu */
const cameSince = (S) => S.households.flatMap((h) => h.people.filter((p) => p.reply && h.came.some((c) => c.on > S.looked && c.said.includes(p.id))).map((p) => p.id));
const news = (S) => { const how = ring.first, l = cameSince(S); ring.first = ""; if (how === "all" && l.length) later(200, () => { lightIn(l); lightUp(field("nl")); }); };
const OPENED = "guests-v2-ring", newDay = (name) => { const t = `${name} ${new Date().toDateString()}`; try { if (localStorage.getItem(OPENED) === t) return false; localStorage.setItem(OPENED, t); } catch {} return true; };
const setOff = (S, how) => { ring.run?.cancel(); ring.lights.clear(); Object.assign(ring, { first: how, came: cameSince(S), parts: null, of: null }); $$(".rd path").forEach((e) => e.remove()); };
AT_START.push(() => setOff(Store.S, newDay(Store.name) ? "all" : "")); BEFORE.push((S, why) => { ring.quick = /^(undo|redo)$/.test(why.kind); if (why.kind === "load") setOff(S, "all"); });

/* ---------- a line and its piece ----------
   Whose line the pointer or the keyboard is on, in the list or in the news, has their piece of the ring lit. On one of the percentages the two others step back, as in Money.
   It goes the other way round as well: on the ring itself the piece under the pointer is lit, so is their line, and the middle says who that is. A press opens them.
   On a percentage, and in the middle, it says how many people that is. A press in the middle, or Enter, goes to everybody who is coming */
const fadeIt = (e, a, b, ms) => e.animate([{ opacity: a }, { opacity: b }], { duration: Move.calm.matches ? 1 : ms * Move.slow, easing: EASE, fill: "forwards" });
const theirs = (of) => { const at = ring.parts; return !of?.h || !at ? [] : AROUND.flatMap((k) => (of.in && of.in !== k ? [] : at[k].filter((x) => x.h.id === of.h))); };
/* one alone with their whole name: there can be three Toms */
const whoIn = (x) => { const ps = x.h.people.filter((p) => x.ps.some((y) => y.id === p.id)); return x.h.id === "us" ? Couple.you(Store.S) : ps.length > 1 ? list(ps.map((p) => called(x.h, p))) : inFull(x.h, ps[0]); };
const wordsOn = () => !!$(".rg[data-my-who]"), litLine = (of) => { for (const r of $$("[data-my-lit]")) r.removeAttribute("data-my-lit"); const x = of?.here && theirs(of)[0]; if (x) for (const r of $$(`.lst .r[data-h="${x.h.id}"]`)) r.toggleAttribute("data-my-lit", r.dataset.goes === of.in); };
const sayWho = (of) => {
  const g = field("rg"), at = ring.parts; if (!g || !at) return; const x = of?.here && theirs(of)[0], k = of?.mid ? "yes" : of?.k, was = wordsOn(), e = $(".rwho", g), s = field("ring");
  const html = k ? `<span class="rn">${many(at[k])}</span><span class="rw">of ${allAsked(at)}</span>` : x ? `<b>${esc(whoIn(x))}</b><span>${SAYS[of.in]}</span>` : "", next = !!html && e.says !== html; if (next) e.innerHTML = e.says = html;
  g.toggleAttribute("data-my-who", !!html); if (k) s.dataset.myOf = k; else delete s.dataset.myOf; if (next && was || was !== !!html) move(html ? e : $(".rc", g), [{ opacity: SOFT }, { opacity: 1 }], NEW);
};
/* the piece under the pointer. A little beside it counts too: the ring is thin */
const whoAt = (e) => {
  const d = field("rd"), at = ring.parts; if (!d || !at) return null; const q = d.getBoundingClientRect(), u = 200 / q.width, dx = (e.clientX - q.left) * u - 100, dy = (e.clientY - q.top) * u - 100; if (Math.abs(Math.hypot(dx, dy) - MID) > HALF.yes + 8 * u) return null;
  const x = (Math.atan2(dx, -dy) + TURN) % TURN; for (const k of AROUND) for (const f of at[k]) for (const p of f.ps) if (x < ring.at.get(p.id).z[1]) return { h: f.h.id, in: k, here: true }; return null;
};
/* The piece and its line are lit at once. The words wait until the pointer rests there: the ring lies on the way to Find a guest and Add guests, and a number that blinks at somebody who only passes by has said nothing. From one piece to the next they change at once */
let saying = null; const dark = () => { never(saying); ring.of = null; $$(".rd .point").forEach((e) => e.remove()); litLine(null); sayWho(null); }, lightRing = (of) => {
  const name = (o) => (o ? [o.k, o.h, o.in, o.here, o.mid].join() : ""); if (name(of) === name(ring.of)) return; ring.of = of; litLine(of); never(saying); const says = !!(of?.here || of?.k || of?.mid), on = wordsOn(); if (says && on) sayWho(of); else if (says || on) saying = later(says ? 100 : 80, () => sayWho(ring.of)); const s = $(".rd svg"); if (!s) return;
  for (const e of $$(".point:not([data-gone])", s)) { e.dataset.gone = ""; fadeIt(e, getComputedStyle(e).opacity, 0, NEW).onfinish = () => e.remove(); } const l = theirs(of).flatMap(idsOf); if (l.length) { const e = pathIn("point-" + ++lits, "lit point"); e.setAttribute("d", theirPiece(l)); fadeIt(e, 0, 1, GONE); }
};
const pointedAt = (t) => { const e = t?.closest?.(".lst .r[data-h], .new li, .rp"); return !e ? null : e.dataset.of ? { k: e.dataset.of } : { h: e.dataset.h || e.dataset.k.slice(2), in: e.dataset.goes }; };
addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !document.documentElement.hasAttribute("data-hush")) lightRing(e.target.closest?.(".rg") ? whoAt(e) || { mid: true } : pointedAt(e.target)); }, { passive: true });
addEventListener("focusin", (e) => { if (byKeys) lightRing(pointedAt(e.target)); }); document.documentElement.addEventListener("pointerleave", () => lightRing(null));
Object.assign(ACT, {
  ring: () => { const of = byKeys ? null : whoAt({ clientX: spot[0], clientY: spot[1] }); if (of) ACT.open(of.h, of.in); else ACT.part("yes"); },
  /* One of the percentages: to that part of the list, and its heading is light when it is there. When the list was showing something else it is built anew, and then nothing travels: the heading keeps its height, or stands at the top when none of it was in sight */
  part: (k) => {
    const y = topOf(field("hd-" + k)); if (!noFind() && !UI.fed) return ACT.jump(k, "1"); UI.fed = null; draw({ plain: true }); const l = field("lst"), hd = field("hd-" + k), u = field("ul-" + k); if (!hd || !u) return;
    const at = (top) => holdAt(u, top + hd.offsetHeight), r = u.firstElementChild, sees = () => { const q = between(l), x = homeOf(r); return x.top >= q.top - 1 && x.bottom <= q.bottom + 1; }; if (y !== null) at(y); if (r && (y === null || !sees())) at(l.getBoundingClientRect().top); lightUp($(".edge", hd), 0, true);
  },
});
