/* ===== Seat: one household at a time =====
   The card is a frame that never moves. Its page turns, its buttons stay where they are. The drawing takes whatever height is left. */
let busy = false, readyAt = 0;
const lookTable = () => S.look && T(S.look) || null;
const cardTable = () => lookTable() || (S.carry ? kinTable() : moreTable()) || offerTable() || (S.queue.length ? null : T("top") || S.tables[0]);
const them = (h = nowHH()) => h ? h.short : "";
/* who they are, by name: it is the title of the card. From four on it is the first two of them, and how many more */
/* as Guests writes it: the words they were invited by when those name everybody, and otherwise everybody, each surname once. Deirdre and Paul Costello, Fergal Dunne */
const titleOf = (h) => {
  const l = h.people.map((id) => P[id]), last = surname(h), n = l.length, said = (p) => ` ${h.name.replace(/[,&]/g, " ").replace(/\s+/g, " ")} `.includes(` ${p.full.split(" ")[0]} `); if (n < 2 || l.some((p) => p.guest)) return h.name;
  if (!last) return l.every(said) ? h.name : n > 3 ? `${l[0].n}, ${l[1].n} and ${n - 2} more` : fullNames(h.people);
  return `${firstNames(h)} ${n > 3 ? h.short.replace(/^the /, "") : last}`;
};
/* the one they all have, and the title without it */
const surname = (h) => { const l = h.people.map((id) => P[id]), last = l[0].last; return last && l.length > 1 && l.every((p) => !p.guest && p.last === last) ? last : ""; };
const firstNames = (h) => { const l = h.people.map((id) => P[id].full.slice(0, -P[id].last.length - 1)); return l.length > 3 ? `${l[0]}, ${l[1]} and ${l.length - 2} more` : andList(l); };
/* where a line has to hold more than the name: the first names, when all of it is too long */
const titleIn = (h) => { const s = titleOf(h); return textW(s, 15, 600) > 280 && h.people.length < 4 ? andList(names(h.people)) : s; };
const are = (h = nowHH()) => h.people.length > 1 ? "are" : "is";
/* one action, one name for it, on every screen. Shorter only where the whole of it doesn't fit */
const seatWho = (h = nowHH()) => `Seat ${h.people.length > 1 ? "them" : P[h.people[0]].n}`, isBack1 = (t, h) => !!S.had && HH[S.had.h] === h && backAt(t, S.had.h), seatAt = (t, h = nowHH()) => isBack1(t, h) ? `Put ${h.people.length > 1 ? "them" : P[h.people[0]].n} back at ${inText(t)}` : `${seatWho(h)} at ${inText(t)}`;

/* ----- the drawing of one table with everybody's names ----- */
/* what is said beside the name at the top may go as far as this from the middle: the sign in the corner can hang down as far as that line */
const halfOf = (W) => { const c = isPhone() ? null : $(".sign-cap")?.getBoundingClientRect(), h = $("#hero")?.getBoundingClientRect(); return W / 2 - (c?.height && h && c.bottom > h.top + 2 ? Math.max(c.width, 56) + 8 : 0); };
/* how far a name runs past the box of the drawing on a phone: to 8 px from the edge of the card */
const heroRun = () => innerHeight < 800 ? 8 : 12;
/* Whoever is being seated is never cut on a phone either. A name with no place to break ("Rosaleen K"), or no room for two lines, has the table go aside for it, by 16 at the most and only into room that nobody's name needs. When that is not enough it is drawn a little smaller */
const asideFor = (t, off, who, W, s0) => {
  const c = chairs(t), half = W / 2 + heroRun(), at = (i) => P[t.seats[i] || who[off.indexOf(i)]], own = off.filter((i) => sideAt(c[i][2])), dot = (s) => U.dr * s * dotScale(s) + 9.5, from = (i, s = s0) => Math.abs(c[i][0]) * s + dot(s), long = (i) => own.includes(i) && at(i).n.includes(" ") && from(i) + fatW(at(i)) > half;
  const w = (i) => { const q = at(i), h = long(i) && clear2(c, s0, i, at, long, gapBetween(t, s0, 0) < 33) ? halves(q.n, 15) : []; return h[1] ? Math.max(...h.map((x) => textW(x, 15, 600))) + (q.al ? 15 : 0) : fatW(q); };
  const over = (d) => Math.max(0, ...own.filter((i) => sideAt(c[i][2]) === d).map((i) => from(i) + w(i) - half)), free = (d) => half - Math.max(0, ...c.map(([, , a], i) => sideAt(a) === d && at(i) ? Math.min(half, from(i) + (t.seats[i] ? textW(at(i).n, 15) + (at(i).al ? 15 : 0) : w(i))) : 0));
  const [l, r] = [over(-1), over(1)], by = r > l ? -Math.min(r, 16, free(-1)) : Math.min(l, 16, free(1)), left = Math.max(l - by, r + by); if (left < .5) return { s: s0, by };
  let s = s0; while (s > .64 && own.some((i) => from(i, s) + w(i) > half + (sideAt(c[i][2]) < 0 ? by : -by))) s -= .01; return { s, by };
};
const heroPlan = (t, off, who, W, H) => {
  const ph = isPhone(), nm = (i, f = textW) => { const p = P[t.seats[i] || who[off.indexOf(i)]]; return p ? f(p.n, 15) + (p.al ? 15 : 0) : 0; }, sub = (i) => { const p = P[t.seats[i]]; return p && (p.al || p.veg || p.nr) ? 16 : 0; };
  if (t.shape === "round") {
    const c = chairs(t), side = (f) => c.map(([x, , a], i) => Math.abs(Math.cos(a)) < .26 ? 9 : nm(i) ? (W / 2 - 14 - Math.min(nm(i, f), 118)) / (Math.abs(x) + U.dr) : 9);
    // one size and one place for every round table: from one to the next only the names change
    const mids = c.map(([, y, a], i) => [Math.abs(Math.cos(a)) < .26, y, i]).filter((q) => q[0]), line = (i) => { const p = P[t.seats[i]]; return p && besideName(p, halfOf(W)) ? 24 : 24 + sub(i); }, up = Math.max(24, ...mids.filter((q) => q[1] < 0).map((q) => line(q[2]))), dn = Math.max(24, ...mids.filter((q) => q[1] > 0).map((q) => line(q[2])));
    // a name goes over two lines sooner than it makes the whole table small
    const most = Math.min(W > 600 ? 2.7 : ph ? 1.4 : W > 460 ? 2.2 : 1.95, (H - up - dn - 8) / (2 * (U.rs + U.dr))), one = Math.min(...side(textW)), s1 = Math.max(.64, Math.min(most, one < most * (ph ? .8 : .97) ? Math.max(one, Math.min(...side(wrapW))) : ph ? one : most)), { s, by } = ph && off.length ? asideFor(t, off, who, W, s1) : { s: s1, by: 0 };
    return { s, turns: 0, cx: W / 2 + by, cy: up + (H - up - dn) / 2 + clamp((H - up - dn) / 2 - (U.rs + U.dr) * (ph ? s : most) - 1, 0, 7) };
  }
  const L = longLen(t), wide = Math.max(...t.seats.map((_, i) => nm(i))), s = Math.min(W > 460 ? 1.9 : 1.4, W / L), two = t.sides === 2;
  // lying down, when every name fits over its own chair; standing up when they don't
  const over = 24 + Math.max(...t.seats.map((_, i) => sub(i)));
  for (const fs of [15, 13]) {
    const w = fs === 15 ? wide : Math.max(...t.seats.map((x, i) => { const p = P[x || who[off.indexOf(i)]]; return p ? textW(p.n, fs) : 0; }));
    if (w > gapOf(t) * s - 4) continue; const k = Math.min(s, (H - over * (two ? 2 : 1) - 8) / (two ? 102 : 79)); if (w > gapOf(t) * k - 4) continue;
    // with chairs on one side only, the table itself is drawn deeper, with its name and its leaf on it like any other
    const deep = two ? 0 : Math.max(0, Math.min(H - over - 8 - 79 * k - (H > 340 ? 40 : 0), W * (H > 340 ? .5 : .42) - U.D * k)) / k;
    return { s: k, fs, deep, ds: deep * k > 70 ? clamp((16 * k - 2.5) / (10.6 * k), dotScale(k), 1.5) : 0, turns: 0, cx: W / 2, cy: over + (H - over * (two ? 2 : 1)) / 2 + (two ? 0 : (U.off + U.dr - U.D / 2 - deep) / 2 * k) };
  }
  const k = clamp(H / (L + 6), .28, 1.3), low = two ? 0 : (U.off + 16 + Math.min(wide, 120) / k - U.D / 2) / 2 * k;
  return { s: k, turns: 1, cx: W / 2 - Math.max(0, low), cy: H / 2 };
};
const midHTML = (t, plan, add) => {
  const cnt = `${taken(t)} of ${t.cap}`, after = "";
  if (t.shape === "round") { const w = 2 * U.R * plan.s - 14, fs = [20, 17, 15].find((f) => textW(t.name, f, 600) <= w - (f > 15 ? 8 : 0)); const wee = w <= 96 && fs, f1 = wee ? Math.min(fs, 15) : fs; return `<div class="mid${wee ? " wee" : ""}" style="width:${f2(w)}px">${fs ? leafHTML(t, wee ? clamp(w * .5, 30, 42) : w * .46) : ""}<b style="font-size:${f1 || (w > 110 ? 15 : 13)}px">${fs ? esc(t.name) : twoLines(t.name, w > 110 ? 15 : 13, w - 8)}</b><span class="num">${cnt}</span>${after}</div>`; }
  if (plan.deep * plan.s > 70) return `<div class="mid" style="top:${f2(plan.deep * plan.s / 2)}px">${leafHTML(t, Math.round(clamp(plan.deep * plan.s * .42, 84, 124)))}<b style="font-size:20px">${esc(cut(t.name, 20, 600, longLen(t) * plan.s - 32))}</b><span class="num">${cnt}</span>${after}</div>`;
  const l = labelOf(t, plan.s, plan.turns, 200), at = (q) => `transform:translate(${f2(q.x)}px,${f2(q.y - (q.r ? 0 : 5))}px) translate(-50%,-50%) rotate(${q.r || 0}deg)`;
  if (!plan.turns && l.low) return `<div class="mid" style="top:${f2(U.D * plan.s / 2 + 18)}px"><b style="font-size:15px">${esc(l.name.txt)}</b><span class="num">${cnt}</span></div>`;
  if (plan.turns && (l.low || !add)) return `<div class="mid out" style="left:${f2(-(U.D / 2) * plan.s - 14)}px">${leafHTML(t, 44)}<b style="font-size:15px">${esc(t.name)}</b><span class="num">${cnt}</span>${after}</div>`;
  if (plan.turns && t.sides === 1) return `<div class="mid out" style="left:${f2(-(U.D / 2) * plan.s - 14)}px">${leafHTML(t, 44)}<b style="font-size:17px">${esc(t.name)}</b><span class="num">${cnt}</span>${after}</div>`;
  if (!plan.turns) { const w = Math.min(44, U.D * plan.s * .74), room = longLen(t) * plan.s - w - textW(cnt, 13, 400) - 44, fs = textW(t.name, 17, 600) <= room ? 17 : 15; return `<div class="mid row">${leafHTML(t, w)}<b style="font-size:${fs}px">${esc(cut(t.name, fs, 600, room))}</b><span class="num">${cnt}</span></div>`; }
  return `${l.leaf ? `<span class="mid-l" style="${at(l.leaf)}">${leafHTML(t, l.leaf.w)}</span>` : ""}<b class="mid-l" style="font-size:${l.fs}px;${at(l.name)}">${esc(l.name.txt)}</b><span class="mid-l num" style="${at(l.cnt)}">${cnt}</span>`;
};
let hero = null;
const heroHTML = (W, H) => {
  const t = cardTable(); hero = null; if (!t || W < 40) return "";
  // everybody has a seat: the sign is there instead
  if (signUp()) return "";
  const hh = nowHH(), look = t === lookTable(), off = look || !hh || S.carry ? [] : offerSeats(t), who = off.length ? hh.people : [], plan = heroPlan(t, off, who, W, H);
  hero = { t, off, plan };
  const reach = plan.turns && t.sides === 1 ? 2 * (W - plan.cx) : t.shape === "round" ? [plan.cx, W - plan.cx] : W;
  return `<div class="hero-in${t.shape === "long" && !plan.turns ? " flat" : ""}" style="left:${f2(plan.cx)}px;top:${f2(plan.cy)}px"><div class="hero-ring">${tableSVG(t, { s: plan.s, turns: plan.turns, off, me: S.carry || lookedAt(), hit: S.carry && S.hi, deep: plan.deep, dots: plan.ds })}</div>${midHTML(t, plan, off.length)}${namesHTML(t, { s: plan.s, turns: plan.turns, W: reach, off, who, me: S.carry || lookedAt(), hit: S.carry && S.hi, fs: plan.fs, mm: W - 190, one: t.shape === "round", ...(isPhone() && { run: heroRun() }), by: halfOf(W) - Math.abs(W / 2 - plan.cx), dots: plan.ds })}</div>`;
};
const drawHero = () => {
  const h = $("#hero"); if (!h) { hero = null; return; }
  h.innerHTML = heroHTML(h.clientWidth, h.clientHeight) || noTableDrawn(); const disc = !isPhone() && hero && $(".tsvg .rt-body", h); if (disc) Object.assign(disc.dataset, { act: "disc", id: hero.t.id }); BLOOM.card(); GARLAND.card();
};

/* a phone has no tables beside the card, so the table on the card is the one that travels. It goes to its own place in the
   room and the others gather round it; coming back, it grows into the card again */
const cardXY = () => {
  const r = $("#hero .hero-ring")?.getBoundingClientRect(), b = $(".views").getBoundingClientRect(); if (!hero || !r?.width) return null;
  const x = r.x + r.width / 2, y = r.y + r.height / 2, word = (s) => { const e = $(s), q = e?.getBoundingClientRect(); return q?.width ? { x: q.x + q.width / 2 - x, y: q.y + q.height / 2 - y, z: parseFloat(getComputedStyle(e).fontSize) } : null; };
  return { id: hero.t.id, x: x - b.x, y: y - b.y, s: hero.plan.s, turns: hero.plan.turns, words: [word("#hero :is(.mid b, b.mid-l)"), word("#hero :is(.mid .num, .num.mid-l)")] };
};
const sameWay = (a, b, t) => a && b && t && (t.shape === "round" || a.turns % 2 === b.turns % 2);
const fromCard = (c) => {
  const p = c && pose.at.get(c.id); if (calm || !sameWay(c, p, T(c?.id))) return;
  for (const t of S.tables) {
    const g = $(`#tables [data-id="${CSS.escape(t.id)}"]`), q = pose.at.get(t.id), [, ring, name, cnt, sub] = g.children, o = { duration: MS.far, easing: TRAVEL };
    if (t.id !== c.id) { comeUp(g, 0); continue; }
    anim(g, [{ transform: `translate(${f2(c.x)}px,${f2(c.y)}px)` }, { transform: `translate(${f2(q.x)}px,${f2(q.y)}px)` }], o); anim(ring, [{ transform: `scale(${c.s})` }, { transform: `scale(${q.s})` }], o);
    // its name and its count go with it, from the size they had on the card
    if (!q.bare) [name, cnt].forEach((e, i) => { const w = c.words[i]; if (w) anim(e, [{ transform: `translate(${f2(w.x)}px,${f2(w.y + w.z * .35)}px) scale(${f2(w.z / parseFloat(e.style.fontSize))})` }, { transform: getComputedStyle(e).transform }], o); else comeUp(e, 0); });
    // who sits there is written under the table once it stands
    if (sub.classList.contains("on") && !S.open) comeUp(sub, 0);
  }
  comeUp($("#ground"), 0);
};
const toCard = (a) => {
  const h = $("#hero .hero-in"), c = cardXY(); if (calm || !h || !sameWay(a, c, T(c?.id))) return;
  const grow = [{ transform: `translate(${f2(a.x - c.x)}px,${f2(a.y - c.y)}px) translate(-50%,-50%) scale(${f2(a.s / c.s)})` }, { transform: "translate(-50%,-50%)" }], mid = $(".mid:not(.out)", h);
  for (const e of [$(".hero-ring", h), mid]) anim(e, grow, { duration: MS.far, easing: TRAVEL }); comeUp(mid, 0);
  $$(".mid.out, .mid-l, .det-lab", h).forEach((e) => comeUp(e, 0));
};

/* ----- the sign at the door -----
   It is on the corner of the card from the start, no bigger than a stamp, with everybody who has a seat so far on it: it is what all
   of this is for. When the last chair is taken it comes to the middle and opens up. It is one drawing that moves, never two */
const signUp = () => !S.queue.length && !S.look && !S.carry && placed().length > 0;
let signAt = null, inked = null;
/* a place on the sign turns green for a moment when somebody's name goes on it */
const inkOn = (e, N) => {
  const id = inked, pg = PRINT.lab.pagesOf("sign")[0], t = T(id); inked = null; if (calm || !t || !pg) return;
  const l = pg.it.filter((q) => q.t && (q.tid === id || t.seats.includes(q.pid))), z = N / pg.h; if (!l.length) return;
  const x0 = Math.min(...l.map((q) => q.x)), x1 = Math.max(...l.map((q) => q.x + q.w)), y0 = Math.min(...l.map((q) => q.y - q.z)), y1 = Math.max(...l.map((q) => q.y)), pad = 9, i = document.createElement("i"); i.className = "inked";
  Object.assign(i.style, { left: f2((x0 - pad) * z) + "px", top: f2((y0 - pad) * z) + "px", width: f2((x1 - x0 + 2 * pad) * z) + "px", height: f2((y1 - y0 + 2 * pad) * z) + "px" }); e.append(i);
  const a = anim(i, [{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0 }], { duration: MS.lit, easing: "linear", fill: "both" }); if (a) a.finished.then(() => i.remove(), () => i.remove()); else i.remove();
};
const drawSign = (back = false) => {
  const e = $("#tsign"), hh = $("#hh"), ph = isPhone(), up = signUp(), big = up && !ph; if (!e) return; hh.classList.toggle("fin", up);
  if (e.hidden = ph ? !up : !S.tables.length) { signAt = null; return; }
  const flat = PRINT.isWide("sign"), over = flat ? 841 / 594 : 594 / 841; hh.classList.toggle("flat", flat); // it lies here the way it hangs in Print
  const N = ph ? 220 : Math.round(clamp(innerHeight * .5, 240, 560)), keyNow = () => JSON.stringify([N, flat, PRINT.faces, S.names, S.print, S.style, COUPLE, S.tables.map((t) => [t.name, t.seats])]), key = keyNow();
  if (e._k !== key) {
    const first = !$("svg", e); e._k = key;
    // never blank: the new one is there before the old one goes
    const put = () => { const old = [...e.children]; e.classList.remove("soon"); e.insertAdjacentHTML("afterbegin", sheetPicture("sign", N)); if (first) return old.forEach((q) => q.remove()); if (!up) inkOn(e, N); requestAnimationFrame(() => requestAnimationFrame(() => old.forEach((q) => q.remove()))); };
    // the first one is there with the card. While its typeface or a painting of it is still on its way the corner is left free (.soon), because an empty paper looks like a picture that is missing, and then the whole of it comes
    if (first && PRINT.stands("sign")) put(); else {
      if (first && !ph) { e.classList.add("soon"); e.innerHTML = `<div class="paper pic up" style="width:${Math.round(N * over)}px;height:${N}px"></div>`; }
      // the others are drawn after the press has been answered. When it opens, or in another wedding, the old one is not to be seen on its way
      setTimeout(() => PRINT.ready("sign").then(() => { if (e._k !== key || $("#tsign") !== e) return; put(); e._k = keyNow(); /* its typeface may have come since */ if (first && !ph) for (const q of [e.firstElementChild, $(".sign-cap")]) if (q) comeUp(q); }), first || lastMode === "none" || signAt && signAt.big !== big ? 0 : 90);
    }
  }
  const o = hh.getBoundingClientRect(), c = $("#signSpot").getBoundingClientRect(), b = big && $("#hero").getBoundingClientRect(), dy = big ? new DOMMatrix(getComputedStyle($("#page")).transform).m42 : 0;
  const z = big ? Math.min((b.height - 10) / N, b.width / (N * over)) : (flat ? c.height * .92 / over : c.height) / N, wide = N * over * z, x = big ? b.x - o.x + (b.width - wide) / 2 : c.right - o.x - wide, y = big ? b.y - o.y - dy + (b.height - N * z) / 2 : c.bottom - o.y - N * z;
  const at = { transform: `translate(${f2(x)}px,${f2(y)}px) scale(${z.toFixed(4)})` }, was = signAt; signAt = { big, at }; e.style.transform = at.transform; e.style.setProperty("--z", z.toFixed(4)); e.setAttribute("aria-label", up ? "The seating sign. Open it in Print" : "Your sign so far. Open it in Print");
  if (was && was.big !== big) { if (back) { for (const a of e.getAnimations()) a.cancel(); isBack(e); } else anim(e, [was.at, at], { duration: MS.far, easing: TRAVEL }); } // after Undo and Redo it is where it belongs at once
  if (!was && ph) comeUp(e, 0);
};

/* ----- the words ----- */
/* A table somebody chose is only being tried until they press the button, and the card says so. The one that was suggested is that again when they come back to it, whichever way, unless they chose the chair as well */
const trying = () => { const h = S.queue[0]; return !!S.mine[h] && S.offer[h] === upTable()?.id; };
const penKind = () => { const t = firstUp(), first = !!t && isUp(t); return trying() && !(first && S.pick?.h !== S.queue[0]) ? "trying" : first ? "first" : "free"; };
const penText = () => ({ trying: "Trying this one", first: "Suggested", free: "Also free" })[penKind()], rowText = () => ({ trying: "Trying now", first: "Suggested", free: "On the card" })[penKind()]; // the second one stands in the phone's list of tables
/* Why this table: who is there already, and what they are to the ones who are going. Never the name of anybody who stands beside it already, on the card or in the bar */
const crowdText = (t, ids, card = false) => {
  const g = crowd(ids), k = kindOf(t), here = t.seats.filter(Boolean), same = g ? here.filter((id) => P[id].of === g) : [], T0 = cap1(inText(t));
  if (!g && !k) return "";
  if (card) return !here.length ? "nobody is here yet" : k && k.g === g ? `${k.all ? "all" : "mostly"} ${g}` : same.length ? `${same.length < 3 ? `${andList(names(same))} ${same.length > 1 ? "are" : "is"}` : `${same.length} people here are`} also ${g}` : k ? `${k.all ? "all" : "mostly"} ${k.g}` : "";
  if (!here.length) return `Nobody is at ${inText(t)} yet`;
  if (k && k.g === g) return `${T0} is ${k.all ? "all" : "mostly"} ${g}${ids.length > 1 ? ", like them" : ""}`;
  if (same.length) return `${T0} has ${same.length < 3 ? andList(names(same)) : `${same.length} people`}, also ${g}`;
  return k ? `${T0} is ${k.all ? "all" : "mostly"} ${k.g}` : "";
};
/* "Orla and Tom would not be side by side": said before they are seated there as well as after it */
const notBeside = (t, h = S.queue[0]) => { const l = h && fits(t, h) ? HH[h].people : []; return l.length < 2 || offerPlan(t, h).together ? "" : `${andList(names(l))} would not ${l.length > 2 ? "all " : ""}be side by side`; };
/* who they would be beside, for a sentence */
const nearText = (t, h = S.queue[0]) => {
  const { seats, together } = offerPlan(t, h), who = names(HH[h].people), nb = (i) => [nextSeat(t, i, -1), nextSeat(t, i)].filter((j) => j != null && t.seats[j]).map((j) => P[t.seats[j]].m);
  if (who.length === 1) { const l = nb(seats[0]); return l.length > 1 ? `${who[0]} would sit between ${andList(l)}` : l.length ? `${who[0]} would be beside ${l[0]}` : ""; }
  if (!together) return notBeside(t, h); const l = seats.map((s, i) => [who[i], nb(s)]).filter((q) => q[1].length); return l.length > 1 ? `${l[0][0]} would be beside ${l[0][1][0]}, ${l[1][0]} beside ${l[1][1][0]}` : l.length ? `${l[0][0]} would be beside ${l[0][1][0]}` : "";
};
/* the reason, in people */
const whyText = () => {
  const hh = nowHH(), t = cardTable(), n = hh?.people.length;
  const far = (id) => !isPhone() && P[id] && farOff(P[id]) && doorTable(id), door1 = far(S.carry || S.look && S.hi && tableOf(S.hi) === t && S.hi);
  if (S.carry && door1) return `${esc(doorText(door1))} ${press1()} it, or somebody to swap with.`;
  if (byHand()) return `${hold0?.on ? "Let go on" : press1()} ${free(t) ? "a free chair, or " : ""}${hold0?.on ? "a name to swap." : "somebody to swap with."} ${bothBtn(S.carry)}`;
  if (S.carry) return `${press1()} ${isPhone() ? free(t) ? "a free chair, or " : "" : "a table, a free chair, or "}somebody to swap with.${isPhone() ? "" : ` ${bothBtn(S.carry)}`}`;
  if (S.look && t && S.hi && tableOf(S.hi) === t && lookedAt().length > 1) return `${press1()} ${lookedAt().length === 2 ? esc(names(lookedAt()).join(" or ")) : "a name"} to move only one.`;
  if (S.look && t && door1) return esc(doorText(door1));
  if (S.look && t && S.hi && tableOf(S.hi) === t && S.just !== S.hi) return free(t) ? `${press1()} a free chair to move ${esc(P[S.hi].m)} along.` : "";
  if (S.look && t && S.hi && tableOf(S.hi) === t) return `${press1()} ${esc(P[S.hi].m)} for another table${free(t) ? ", or a free chair to move along" : ""}.`;
  // somebody here has a wish that isn't kept at this table, and there is a chair where it would be
  const w = S.look && t && !S.hi && t.seats.find((id) => id && far(id)); if (w) return `${esc(P[w].n)} wants to be near the door. ${esc(doorText(far(w)))} <button class="link" data-act="person" data-pid="${w}">Move ${esc(P[w].n)}</button>`;
  if (S.look && t) return !free(t) ? `${press1()} a name to move one guest${hh ? " and make room" : ""}.` : `${press1()} a name to move one guest, or a free chair to ${hh && fits(t) ? `put ${esc(them())} there` : "fill it"}.`;
  if (t?.plus) { const near = nearText(t); return `<span class="lead">${penText()}:</span> ${morePlus(t)} at ${esc(inText(t))}${near ? `. ${esc(near)}` : ""}.`; }
  if (!S.tables.length) return `There are no tables yet. Add one and ${esc(them())} can sit.`;
  if (!t) { const m = Math.max(...S.tables.map(free)), at = S.tables.find((x) => free(x) === m); return S.house && m >= n ? `Only ${esc(inText(at))} has room for ${esc(them())}.` : m ? `No table has ${n} free chairs. The most is ${m}, at ${esc(inText(at))}.` : "Every chair is taken."; }
  const only = onlyBack(t); if (only) return `${esc(only)}.`; const { together } = offerPlan(t), most = free(t) === Math.max(...S.tables.filter((x) => x.id !== "top").map(free));
  const room = `it has ${most && t.id !== "top" ? "the most room" : plural(free(t), "free chair")}`, near = nearText(t), apart = n > 1 && !together, who = penText() === "Suggested" && !kinOf(S.queue[0]).length && wantsDoor(hh.people), closer = who && S.tables.filter((x) => x.id !== "top" && toDoor(x) < toDoor(t)), door = !who || closer.some((x) => fits(x)) ? "" : `${closer.length ? "the nearest to the door with room" : "nearest the door"}${n > 1 ? `, for ${P[who].n}` : ""}`;
  const tw = others(S.queue[0]).map((id) => [P[id].n, tableOf(id)]).find((q) => q[1]), g0 = crowd(hh.people), full0 = penText() === "Suggested" && g0 && kindOf(t)?.g !== g0 && S.tables.find((x) => x !== t && kindOf(x)?.g === g0 && free(x) < n), kin = door || (full0 ? `${inText(full0)} is full, and this has ${most && t.id !== "top" ? "the most room" : plural(free(t), "free chair")}` : crowdText(t, hh.people, true));
  return `<span class="lead">${penText()}:</span> ${kin ? apart && near ? `<span class="kn">${esc(kin)}. </span>${esc(near)}` : `${esc(kin)}${near ? `<span class="nb">. ${esc(near)}</span>` : ""}` : `${room}${near ? apart ? `, but ${esc(near)}` : `<span class="nb">, and ${esc(near)}</span>` : ""}`}.${tw && tw[1] !== t ? `<span class="tw"> ${esc(tw[0])} is at ${esc(inText(tw[1]))}.</span>` : ""} <span class="calm">${free(t) > n ? `${press1()} another chair if you like it better.` : n > 1 ? `These are the last ${["", "", "two", "three", "four", "five", "six", "seven", "eight"][n] || n} chairs here.` : "This is the last chair here."}</span>`;
};
/* what the sign in the corner leaves for the words beside it */
const besideSign = () => { const hh = $("#hh"); return ($("#page")?.clientWidth || 320) - (isPhone() || !hh ? 0 : parseFloat(getComputedStyle(hh).getPropertyValue("--sh")) * .71 + 16); };
/* The title is one line, and the table under it never moves. One too long for that is smaller. If it still is, the surname goes into the line over it, before what they are. What is longer than that takes two lines, and their height from the gaps round it (.two).
     eye: how the line over it begins.   of: what they are.   h: whose names these are, if they are names */
const fitTitle = (eye, name, of, h) => {
  const room = besideSign(), [large, small] = low() ? [20, 17] : [28, 20], wide = (s, z) => Math.ceil(textW(s, z, 600) - z * (low() ? .015 : .02) * s.length); /* as close as the letters stand there (seat.css) */ if (isPhone() || wide(name, large) <= room) return [name, "", of && cap1(of)]; if (wide(name, small) <= room) return [name, " long", of && cap1(of)];
  const last = h && surname(h), over = last && [of && `${last}, ${of}`, last].find((s) => s && textW(eye, 15) + 35 + textW(s, 15) <= room); if (over && wide(firstNames(h), small) <= room) return [firstNames(h), " long", over];
  const all = h && wide(name, small) > 1.8 * room ? andList(names(h.people)) : name, l = all.split(", "); return [l.length === 2 && l.every((s) => wide(s + ",", small) <= room) ? l.map((s) => s.replace(/ /g, "\u00a0")).join(", ") : all, " long two", of && cap1(of)]; // of two families each has its line
};
/* two lines under the table, no more. How to try another chair goes first, then where the one they came with sits, then who would be beside them */
const fitWhy = () => { const w = $("#page .why"); if (!w || isPhone()) return; for (const q of [".calm", ".tw", ".nb", ".kn"]) { if (w.offsetHeight < 44) return; $(q, w)?.remove(); } };
const splitBtn = () => {
  const h = S.queue[0], hh = HH[h]; if (S.look || S.carry) return "";
  if (hh.whole) return S.queue.filter((q) => HH[q].whole === hh.whole).length === HH[hh.whole].people.length ? `<button class="link" data-act="split">${others(h).length === 1 ? `Seat with ${esc(P[others(h)[0]].n)}` : "Seat them together"}</button>` : "";
  return hh.people.length > 1 && !onlyBack(offerTable()) ? `<button class="link" data-act="split">Seat separately</button>` : ""; // when no other table has room for them it is the second button
};
/* the page says what it is showing: a household and where they could sit, a table somebody is having a look at, or a guest on
   the move. The answer is in the heading */
/* a name and the initial behind it stay on one line: Tom R */
const glued = (h) => h.replace(/(\p{L}) (\p{Lu})(?![\p{L}'’&])/gu, "$1\u00a0$2");
const pageHTML = () => {
  const hh = nowHH(), t = cardTable(), ph = isPhone(), c = S.carry && P[S.carry], l = c ? null : lookTable(), p = l && S.hi && tableOf(S.hi) === l ? P[S.hi] : null, two = p ? lookedAt() : [], all = two.length > 1;
  if (!hh && !c && !l) return finHTML();
  const by = c || p ? besideNow((c || p).id) : "", room = besideSign(), one = (...l) => esc(l.find((s) => ph || textW(s, 15) <= room) || l[l.length - 1]), join = (...a) => { const l = a.filter(Boolean); if (!ph || innerHeight <= 700) while (l.length > 1 && textW(l.join(" "), 15) > room) l.pop(); return esc(l.join(" ")); }; // one line in every state, or the table under it would move
  const at = c && lookTable(), full = at && !free(at) && at !== tableOf(c.id), own = !ph && !full && (c || p), wide = own && room - tellW(own);
  const says = !p || COUPLE.includes(p.id) ? "" : p.nr ? `${unanswered(p)}.` : "Coming."; // first of all, or "Can't come" behind it reads like what they have said
  /* a line about one guest, and what can be said about them right behind it. That is one line too, so what the drawing under it shows as well goes first */
  const link = c || p || l ? "" : splitBtn();
  const about = (...l) => { const s = l.map((a) => a.filter(Boolean).join(" ")); return `<span>${esc(s.find((x) => textW(x, 15) <= wide) ?? s[s.length - 1])}</span>${tellBtns(own, all ? two : undefined)}`; }; // who is beside them stands round the table
  const [eye, name, plain1, told] = c ? ["Moving", full ? `Who swaps with ${c.m}?` : `Where should ${c.m} sit?`, full ? one(`${cap1(inText(at))} is full. Whoever you choose goes to ${c.s} chair at ${inText(tableOf(c.id))}.`, `${cap1(inText(at))} is full. They go to ${c.s} chair at ${inText(tableOf(c.id))}.`, `They go to ${c.s} chair at ${inText(tableOf(c.id))}.`) : one(`At ${inText(tableOf(c.id))} now${by ? `, ${by}` : ""}.`, `At ${inText(tableOf(c.id))} now.`), own && about([`At ${inText(tableOf(c.id))} now.`, c.needs && `${needSaid(c)}.`], [c.needs ? `${needSaid(c)}.` : `At ${inText(tableOf(c.id))} now.`])]
    : p ? [S.just === p.id ? "Moved" : "Having a look", all ? `${andList(names(two))} are at ${inText(l)}` : `${p.n} is at ${inText(l)}`, join(says, !all && by && cap1(by) + ".", needs(two)), own && about([says, needs(two)], [!all && p.needs ? `${needSaid(p)}.` : says])]
    : l ? ["Having a look", `${cap1(inText(l))} ${free(l) ? `has ${plural(free(l), "free chair")}` : "is full"}`, hh && free(l) && !fits(l) ? one(`Not enough for ${them()}.`) : join(`${plural(taken(l), "person", "people")} here.`)]
    : [movedFrom() ? "Moving" : S.queue.length > 1 ? "Next up" : `The last ${["", "one", "two", "three"][hh.people.length] || "ones"}`, titleOf(hh), `${esc(subText(S.queue[0], ph ? Infinity : room - (link && textW(link.replace(/<[^>]+>/g, ""), 15) + 8)))}</span> ${link}<span>`];
  const [title, long, of] = fitTitle(eye, name, c ? c.of : p ? p.of : l ? kindOf(l)?.g : crowd(hh.people), c || l ? null : hh);
  return `<div class="hh-top"><span class="eyebrow${c || l ? " look" : ""}">${eye}</span>${of ? `<span class="of">${esc(of)}</span>` : ""}${ph ? `<button class="link" data-act="list">Whole list</button>` : ""}</div>
    <h2 class="hh-name${long}">${glued(esc(title))}</h2>
    <p class="hh-sub"><span>${glued(told || plain1)}</span></p>
    <div class="hero-box"><div class="hero" id="hero">${t ? "" : `<div class="no-t"><svg width="132" height="132" viewBox="-66 -66 132 132" aria-hidden="true"><circle r="38" fill="none" stroke="var(--rule-2)" stroke-dasharray="5 6"/>${Array.from({ length: 8 }, (_, i) => `<circle cx="${f2(56 * Math.cos(i * Math.PI / 4))}" cy="${f2(56 * Math.sin(i * Math.PI / 4))}" r="5.5" fill="none" stroke="var(--rule-no)"/>`).join("")}</svg></div>`}</div></div>
    <p class="why">${glued(whyText())}</p>`;
};
const moveAll = (n) => n === 2 ? "Move both" : `Move all ${n}`;
const addWord = (m) => m.plus > 1 ? `Add ${m.plus} chairs` : "Add a chair";
const actsHTML = () => {
  const ph = isPhone(), kb = (k) => ph ? "" : `<kbd aria-hidden="true">${k}</kbd>`;
  if (nobody() && !S.carry && !S.look) return `<button class="btn-keep" data-act="${NEXT.guests ? "guests" : "toroom"}"><span class="lb">${NEXT.guests ? "Add your guests" : "See the room"}</span>${kb("Enter")}</button><div class="acts-2 one">${NEXT.guests ? `<button class="btn-2" data-act="toroom"><span class="lb">See the room</span></button>` : `<button class="btn-2" data-act="toprint"><span class="lb">See the sign</span></button>`}</div>`;
  if (!S.queue.length && !S.carry && !S.look) return `<button class="btn-keep" data-act="toprint"><span class="lb">Print the seating sign</span>${kb("Enter")}</button><div class="acts-2${ph ? "" : " one"}"><button class="btn-2" data-act="toroom"><span class="lb">See the room</span></button>${ph ? `<button class="btn-2" data-act="list"><span class="lb">Whole list</span></button>` : ""}</div>`;
  if (S.carry) return `<div class="acts-2"><button class="btn-2" data-act="byname"><span class="lb">Beside…</span></button><button class="btn-2" data-act="notby"><span class="lb">Not beside…</span></button></div><button class="btn-keep quiet" data-act="dropcarry"><span class="lb">Leave ${esc(P[S.carry].m)} at ${esc(inText(tableOf(S.carry)))}</span>${kb("Esc")}</button>`; // the box takes the place of the first, and the way out stays in sight under it
  const t = offerTable(), hh = nowHH(), l = lookTable(), from0 = movedFrom(), half = (($("#acts")?.clientWidth || 340) - 8) / 2, leave = from0 && `Leave ${hh.people.length > 1 ? "them" : P[hh.people[0]].n}`, stay = from0 && `${leave} at ${inText(from0)}`, long1 = from0 && !ph && innerHeight > 660 ? textW(stay, 15, 600) : 1e4, /* where it gets tight the sign goes, and not the name of the table */ later = from0 ? `<button class="btn-2" data-act="stayput"><span class="lb">${esc(long1 <= half - 30 ? stay : leave)}</span>${long1 <= half - 124 || long1 > half - 30 ? kb("Esc") : ""}</button>` : `<button class="btn-2" data-act="later"><span class="lb">Later</span></button>`;
  if (l) { const can = hh && fits(l), m = mates(), p = S.hi && S.just !== S.hi && tableOf(S.hi) === l ? P[S.hi] : null, w = (($("#acts")?.clientWidth || 340) - 8) / 2 - 16, two = p ? lookedAt() : [], move = two.length > 1 ? `<button class="btn-2" data-act="change" data-h="${houseOf(p.id)}"><span class="lb">${moveAll(two.length)}</span></button>` : p && `<button class="btn-2" data-act="person" data-pid="${p.id}"><span class="lb">${esc(fitText([`Move ${p.m}`, "Move"], w))}</span></button>`; if (p?.guest && !m) return `<button class="btn-keep quiet" data-act="back"><span class="lb">Back to ${hh ? esc(them()) : "the sign"}</span>${kb("Enter")}</button><div class="acts-2"><button class="btn-2" data-act="namethem"><span class="lb">Add their name</span></button>${move}</div>`; return `<button class="btn-keep quiet" data-act="back"><span class="lb">Back to ${hh ? esc(them()) : "the sign"}</span>${kb("Enter")}</button><div class="acts-2${can || m || p ? "" : " one"}">${m ? `<button class="btn-2" data-act="bring"><span class="lb">${matesText(m, w)}</span></button>` : p ? move : can ? `<button class="btn-2" data-act="tryhere"><span class="lb">${esc(fitText([`Try ${them()} here`, "Try them here"], w))}</span></button>` : ""}<button class="btn-2" data-act="lookroom"><span class="lb">See it in the room</span></button></div>`; }
  const on = `<button class="btn-2" data-act="another"${ph ? "" : ` title="Press the right arrow. The left one goes back"`}><span class="lb">Another table</span>${kb("→")}</button>`, m = moreTable(), rest = m && choicesFor().length; // what Enter does is what the card draws, here as well: the chair more, with its name on it
  if (m) return `<button class="btn-keep" data-act="addchair" data-or="${addWord(m)}">${ico("plus", "bico")}<span class="lb">${addWord(m)} at ${esc(inText(m))}</span>${kb("Enter")}</button><div class="acts-2${rest ? "" : " one"}">${rest ? on : ""}${later}</div>`;
  if (!t && keptStill()) return noTableHere(kb, later);
  if (!t) return `<button class="btn-keep" data-act="addfor" data-or="Add a table">${ico("plus", "bico")}<span class="lb">Add a round table</span>${kb("Enter")}</button><div class="acts-2${nowHH().people.length > 1 && S.tables.some(free) ? "" : " one"}">${nowHH().people.length > 1 && S.tables.some(free) ? `<button class="btn-2" data-act="split"><span class="lb">Seat separately</span></button>` : ""}${later}</div>`;
  return `<button class="btn-keep" data-act="keep" data-or="${isBack1(t, nowHH()) ? "Put them back" : `Seat at ${esc(inText(t))}|${esc(seatWho())}|Seat`}"><span class="lb">${esc(seatAt(t))}</span>${kb("Enter")}</button>${isBack1(t, hh) ? `<div class="acts-2 one">${hh.people.length > 1 && onlyBack(t) ? `<button class="btn-2" data-act="split"><span class="lb">Seat separately</span></button>` : on}</div>` /* the main button leaves them where they were already, and Esc does too */ : `<div class="acts-2">${on}${later}</div>`}`;
};
/* the first evening: nobody but the two of them has a place at dinner yet, and nobody is waiting for one */
const nobody = () => !S.queue.length && !S.tables.some((t) => t.seats.some((id) => id && !COUPLE.includes(id)));
/* the quiet reward */
const finHTML = () => {
  const c = counts(), ph = isPhone();
  if (nobody()) return `<div class="hh-top"><span class="eyebrow">To start</span></div>
    <h2 class="hh-name">Nobody to seat yet</h2>
    <p class="hh-sub">The people you add in Guests come here for a chair.</p>
    ${ph ? `<div class="fin-room" id="finRoom"></div>` : `<div class="hero-box"><div class="hero" id="hero"></div></div><p class="why"><span class="calm">Their names go on this sign as you seat them.</span></p>`}`;
  return `<div class="hh-top"><span class="eyebrow done">${ico("check")}${c.past ? "Married" : "All done"}</span></div>
    <h2 class="hh-name">${c.past ? "Everybody had a seat" : "Everybody has a seat"}</h2>
    <p class="hh-sub">${c.seated} people at ${plural(S.tables.filter(taken).length, "table")}.${c.waiting ? ` ${c.waiting} more ${c.waiting > 1 ? "have a table and haven't" : "has a table and hasn't"} replied.` : ""}</p>
    ${ph ? `<div class="fin-room" id="finRoom"></div>` : `<div class="hero-box"><div class="hero" id="hero"></div></div><p class="why"><span class="calm">${press1()} a table to see who is there, or a name to move one guest.</span></p>`}`;
};

/* ----- drawing the screen ----- */
const setHTML = (el, html, or = "button") => { if (el._h === html) return false; const back = holdFocus(el); el.innerHTML = el._h = html; back(or); return true; }; // or: where the keyboard goes when what it was on is gone
/* on a phone there is no room for a key under the floor, so in Room the numbers are the key */
const phoneKey = (c) => `<span class="gl-n gl-k num"><span class="vh">${plural(c.everyone, "guest")}: </span><span>${lg("k")}${c.seated} seated</span>${c.left ? `<span>${lg("s")}${c.left} to seat</span>` : ""}${c.waiting ? `<span>${lg("n")}${c.waiting} no reply</span>` : ""}<span>${lg("f")}${S.tables.reduce((n, t) => n + free(t), 0)} free</span></span>`;
/* how they stand, once on every screen, in the words and with the number Guests has: who is coming, which of them have a chair, and behind it who hasn't said */
/* whoever has no invitation yet isn't keeping anybody waiting */
const sayWait = (n) => { const un = Object.values(P).filter((p) => p.un).length, on = n - un; return [on && `${on} no reply yet`, un && `${un} not invited yet`].filter(Boolean).join(", "); };
const guestLine = () => { const c = counts(), loose = c.open - c.left; /* no reply and no chair: then it is said how many of them have one */ if (S.view === "room" && isPhone()) return phoneKey(c); if (!c.everyone) return `<span class="gl-n num"><b>Only you two</b> so far</span>`; if (c.past) return `<span class="gl-n num"><span class="mn"><b>${c.seated} at dinner</b></span></span>`; return `<span class="gl-n num"><span class="mn"><b>${c.coming} coming to dinner</b>${!c.coming ? "" : c.left ? `: ${c.seated} seated, ${c.left} to seat` : c.coming === 2 ? ": both seated" : ": all seated"}</span>${c.waiting ? tails([...sayWait(c.waiting).split(", "), loose ? c.waiting - loose ? `${c.waiting - loose} of them already ${c.waiting - loose === 1 ? "has" : "have"} a table` : "none of them has a table yet" : ""].filter(Boolean)) : ""}</span>`; };
/* what else there is to say behind the count. At a computer each part of it can be left out by itself, when what has just happened needs the room (shell.css) */ const tails = (l) => (!isPhone() ? l : [l.join(", ")]).map((t, i) => `<wbr><span class="tail">${i ? "," : "."} ${t}</span>`).join("");
const lg = (st, p) => `<svg class="lg" width="18" height="18" viewBox="-8 -8 16 16" aria-hidden="true"><g class="dot ${st}">${dotHTML(st, p)}</g></svg>`;
const tieKey = `<svg class="lg lg2" width="38" height="18" viewBox="-17 -8 34 16" aria-hidden="true"><path class="tie" d="M-3 0H3"/><circle r="7" cx="-10" fill="var(--seat)" opacity="var(--key-seat, .72)"/><circle r="7" cx="10" fill="var(--seat)" opacity="var(--key-seat, .72)"/></svg>`;
const keyBtn = (q, st, p, label) => `<button data-act="show" data-q="${q}" aria-pressed="${S.show === q}" title="Show them">${lg(st, p)}<u>${label}</u></button>`;
/* names stay out of the way until a table is pointed at or opened. This brings everybody's out, for whoever wants to read the whole room */
const everyBtn = () => `<button class="btn every" data-act="every" aria-pressed="${S.every}" title="${S.every ? "Put the names away" : "Show everybody's name"}">${S.every ? ico("check") : ""}All names</button>`;
/* whether Room has a place for the names at this size (drawNames). It is asked in Seat, where Room is not laid out: it has the same floor, less the bar under it */
const namesFit = () => { const e = $(".views"); return floorView({ x: 0, y: 0, w: e.clientWidth, h: e.clientHeight - (innerHeight <= 780 ? 64 : 80) }).kx * U.R >= 30; };
const legendHTML = () => `<div class="legend">${findGuests("allergy").length ? keyBtn("allergy", "k", { al: "Nuts" }, "Allergy") : ""}${counts().waiting ? keyBtn("no reply", "n", null, "No reply yet") : ""}<span class="lg-f">${lg("f")}Free chair</span>${GROUP.size ? `<span class="lg-t">${tieKey}Invited together</span>` : ""}${COUPLE.length === 2 ? `<span>${lg("k", P[COUPLE[0]])}${esc(Couple.you(DAY1))}</span>` : ""}</div>${isPhone() ? "" : S.view === "room" ? everyBtn() : namesFit() ? `<button class="btn every" data-act="every" title="Show the room with everybody's name">All names</button>` : ""}`;
const rHeadHTML = () => {
  const hh = nowHH(), c = counts();
  if (!S.tables.length) return "";
  // what a press on a table does stands behind it as long as it finds room there, in fewer words where the room is small
  const say = byHand() ? [""] : S.carry ? [`${press1()} a table to move ${P[S.carry].m} there`, `${press1()} a table`] : hh && S.look ? [""] : hh ? [`${press1()} a table to try it, and again to seat ${hh.people.length > 1 ? "them" : P[hh.people[0]].n}`, `${press1()} a table to try it`] : c.past ? [""] : [`${plural(S.tables.reduce((n, t) => n + free(t), 0), "chair")} still free`];
  const line = hh || S.carry ? "" /* how they stand is in the title row, as in Room and in Print */ : `<span class="fin-cap"><b>Your room</b>${WEDDAY && ` on ${WEDDAY}`}</span>`, room = ($("#rHead")?.clientWidth || 640) - 21 - plainW(line);
  if (S.need) return needLine();
  if (S.show) return `<span class="fin-cap"><b>${needText(S.show)}</b></span><span class="lk2"><button class="link" data-act="endshow">Show everybody</button><button class="link" data-act="copynames">Copy the names</button></span>`;
  return `${line}<span class="hint">${esc(say.find((s) => textW(s, 15) <= room) || "")}</span>`;
};
/* how wide a line is, with its first words in bold */
const plainW = (html) => { const [b, rest] = html.split("</b>"), txt = (s) => s.replace(/<[^>]+>/g, ""); return textW(txt(b), 15, 600) + textW(txt(rest || ""), 15); };
const footHTML = () => {
  const h = S.queue[!isPhone() && (S.look || S.carry) ? 0 : 1], next = HH[h]; // while somebody is looked at or moved, the ones who were on the card are still the next
  return `<p>${apartText() ? `<span class="warn"><i></i><span>${esc(apartText())} ${keptApart(clashAt())}</span></span>` : next ? `<span>After this,</span> <button class="link" data-act="first" data-h="${h}" aria-label="Seat ${esc(titleOf(next))} next"><span>${esc(titleOf(next))}</span></button>` : ""}</p><button class="link" data-act="list">Whole list</button>`;
};
/* how far they are, in people: who has a chair, the ones on the card, and whoever comes after them */
const segsHTML = () => { const c = counts(), n = S.queue.length ? nowHH().people.length : 0; return `<div class="segs one" aria-hidden="true"><i class="sd" style="flex-grow:${c.placed}"></i>${n ? `<i class="sp"></i><i style="flex-grow:${c.open - n}"></i>` : ""}</div>`; };
/* who has no chair yet: up to three by name, and more than that as a number */
const leftText = () => { const l = S.queue.flatMap((h) => HH[h].people), n = l.length; return n ? `<span><b class="num">${n} left to seat</b>${n < 4 ? `: ${esc(andList(names(l)))}` : ""}</span>` : `<b>${nobody() ? "Nobody to seat yet" : counts().waiting ? "Everybody who said yes has a chair" : "Everybody has a chair"}</b>`; };
/* on a phone, which has no room beside the card. On a computer that is the line in the title row */
const seatAside = () => isPhone() ? `<div class="prog"><p>${leftText()}</p>${nobody() ? "" : segsHTML()}</div>` : !S.tables.length ? "" : guestLine();

/* a short window has all the buttons on one line. The key is said on the first of them: at its end, with the words in the middle, or, where there is no room for that, right behind the words */
/* where the three buttons share one row the key goes first, and then the words get shorter: the card says above who it is about */
const fitKey = () => {
  const b = $("#acts .btn-keep"), k = b && $("kbd", b), l = b && $(".lb", b); if (!l) return; const all = b._all ??= l.textContent;
  const sign = $(".bico", b)?.getClientRects().length ? 26 : 0, edge = 2 * parseFloat(getComputedStyle(b).paddingLeft) + 1 + sign, key = k ? textW(k.textContent, 12, 400, "Geist Mono") + (innerHeight <= 660 ? 10 : 16) : 0, all1 = textW(all, 15, 600), end = all1 + sign <= b.clientWidth - 2 * (22 + key), near = !!k && !end && all1 + key + 10 + edge <= b.clientWidth;
  if (k) { b.classList.toggle("nokey", !end && !near); b.classList.toggle("near", near); } const say = fitText([all, ...(b.dataset.or || "").split("|").filter(Boolean)], b.clientWidth - edge - (near ? key + 10 : 0)); if (l.textContent !== say) l.textContent = say;
};
const drawSeat = (o = {}) => {
  const v = $("#v-seat");
  if (!$("#hh")) v.innerHTML = `<div class="left"><article class="hh" id="hh" tabindex="-1" aria-label="Next up"><div class="page" id="page"></div><i class="sign-spot" id="signSpot"></i><button class="tsign" id="tsign" data-act="toprint" hidden></button><span class="sign-cap" data-act="toprint" aria-hidden="true">Your sign</span><div class="acts" id="acts"></div></article><div class="foot" id="seatFoot"></div></div><div class="right"><div class="r-head" id="rHead"></div><div class="grid-area" id="gridArea"></div><div id="seatLegend"></div></div>`;
  $("#hh").classList.toggle("fin", signUp()); // before anything is measured: with it the line under the table is only as high as it is
  const back = holdFocus($("#hh")), page = $("#page"), was = calm || !page.firstElementChild ? null : cardNow();
  page.innerHTML = pageHTML(); fitWhy();
  $("#hh").setAttribute("aria-label", S.carry ? "Moving a guest" : S.look ? "Having a look" : S.queue.length ? `Next up: ${titleIn(nowHH())}` : nobody() ? "Nobody to seat yet" : "Everybody has a seat");
  setHTML($("#acts"), actsHTML()); setHTML($("#rHead"), rHeadHTML()); setHTML($("#seatFoot"), footHTML()); setHTML($("#seatLegend"), S.tables.length ? legendHTML() : "");
  fitKey(); drawHero(); back("#acts .btn-keep"); if (was) cardTurns(was, o.how === "back");
  drawSign(o.how === "back"); drawStage(o);
};
/* What the card says, to be compared with what it says next. What is the same on both is not touched. What is new is there in the first frame, and
   nothing is ever laid over it. Another table is simply another table: nobody sits there yet, so nobody travels */
const CARD = ["#page .hh-top", "#page .hh-name", "#page .hh-sub", "#page .why", "#acts .btn-keep .lb", "#acts .acts-2", "#seatFoot p", "#rHead"];
const labelsOf = () => $$("#hero .det-lab").map((e) => [`${e.dataset.seat}|${e.textContent}`, e]);
const cardNow = () => ({ said: CARD.map((q) => $(q)?.textContent), id: hero?.t.id, names: new Set(labelsOf().map(([k]) => k)) });
const cardTurns = (was, back = false) => {
    CARD.forEach((q, k) => { const e = $(q); if (e && e.textContent !== was.said[k]) comeUp(e); });
  if (hero && was.id !== hero.t.id) comeUp($("#hero .hero-in")); else if (hero) for (const [k, e] of labelsOf()) if (!was.names.has(k)) comeUp(e);
};
/* a press while the last one is still landing finishes the movement and does nothing else */
const settling = () => { if (performance.now() >= readyAt) return false; land(); readyAt = 0; busy = false; return true; };
const hold300 = (ms = 300) => { if (calm) return; readyAt = performance.now() + ms; busy = true; clearTimeout(hold300.t); hold300.t = setTimeout(() => { busy = false; }, ms); };

/* ----- what the buttons do ----- */
/* write the household into its chairs. The plan is right from this moment, whatever is still moving */
const commitKeep = (s) => {
  const h = S.queue[0], hh = HH[h], t = offerTable(), { seats, together } = offerPlan(t), more = hh.people.length > 1;
  remember(`${cap1(hh.short)} at ${inText(t)}`, s);
  seats.forEach((si, k) => { t.seats[si] = hh.people[k]; }); inked = t.id; S.show = "";
  S.queue.shift(); if (S.pick?.next) S.pick = S.pick.next; S.look = S.hi = null; S.did = [h, ...S.did.filter((x) => x !== h)];
  const next = nowHH();
  const by = more ? "" : besideNow(hh.people[0], true);
  S.note = { text: `${andList(names(hh.people))} ${more ? "are" : "is"} at ${inText(t)}${by ? `, ${by}` : more && !together ? `, not ${hh.people.length > 2 ? "all " : ""}side by side` : ""}.`, more: next ? `Next, ${titleIn(next)}${offerTable() ? `, suggested at ${inText(offerTable())}` : ""}.` : "Everybody has a seat." };
  return { t, seats, people: hh.people };
};
/* a violet name: that one sits down on that chair, and the ones they came with are next, at the same table and on the chairs they were shown on. One step */
const seatOne = (pid) => {
  const h = S.queue[0], m = moreTable(), t = m || offerTable(), l = HH[h].people, at = t ? offerSeats(t) : [], kin = m && kinTable(); if (l.length < 2) return m ? addChair() : keep(); if (settling()) return;
  const s = snap(), rest = l.filter((id) => id !== pid), one1 = `${h}:${pid}`; let k; if (rest.length > 1) { HH[one1] = { name: P[pid].full, short: P[pid].n, people: [pid], whole: h }; HH[h] = { ...HH[h], people: rest }; k = [one1, h]; } /* the others stay together on the card */ else k = partsOf(h).sort((a, b) => HH[b].people.includes(pid) - HH[a].people.includes(pid)); S.queue.splice(0, 1, ...k); for (const q of k) { S.offer[q] = t.id; S.mine[q] = !!S.mine[h]; }
  S.pick = kin ? null : k.reduceRight((next, h) => ({ h, id: t.id, i: at[l.indexOf(HH[h].people[0])], next }), null); seatThem(kin || undefined, s);
};
/* the big table on the card is the big button: they sit down there, or it goes back from a look. With somebody in the hand it is a table like the others */
const onDisc = () => { if (S.carry) return moveTo(hero.t.id); const b = $("#acts .btn-keep"); if (b) ACT[b.dataset.act](b); };
/* they come out from under the edge of the card, at the height they had on it. The card has the next ones on it already, and nobody is seen to sit there twice */
const offCard = (from, r) => { const x = $("#hh").getBoundingClientRect().right - r - 2; return from.map((a) => ({ x, y: a.y, r })); };
/* they stay where they were after all, on the chairs they had */
const stayPut = () => { const t = movedFrom(), h = S.queue[0]; if (!t || settling()) return; const s = snap(); if (S.pick?.h === h) S.pick = null; S.offer[h] = t.id; S.mine[h] = true; const n = names(HH[h].people); seatThem(undefined, s); if (S.queue[0] === h || !S.note) return; S.note.text = `${andList(n)} ${n.length > 1 ? "stay" : "stays"} at ${inText(t)}.`; drawHead(); };
const keep = () => seatThem(), addChair = () => { const t = kinTable(); if (t) seatThem(t); };
/* own: the table of the ones they came with, when it has to get chairs for them first */
const seatThem = (own, s) => {
  if (!S.queue.length || settling()) return;
  if (S.view === "room") return roomKeep(s, undefined, own);
  const t = own ? moreTable() : offerTable(); if (!t && !own) return;
  const svg = t && $("#hero .tsvg"), from = svg && offerSeats(t).map((i) => { const b = $(`.dot[data-i="${i}"] .o`, svg).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
  hold300(); const home = !own && isBack1(t, nowHH());
  const r = own ? withMore(own, s) : commitKeep(s); if (!r) return; const last = !S.queue.length, stage = pose.mode === "grid";
  if (last) return finish(r, from); if (home) { drawAll(); return here(r.seats.map((i) => [r.t, i])); } // nobody has gone anywhere, so nobody flies: they are on the chairs they had, with a light
  // on a phone there are no tables behind the card: they go up into the line of households, and are counted
  if (isPhone() && from && !calm) {
    drawAll(); const sg = $(".segs .sp"), b = sg?.getBoundingClientRect(); if (!b?.width) return;
    fly(from.map((a) => [a, { x: b.x + b.width / 2, y: b.y + b.height / 2, r: 3 }]), MS.way, null, [], true);
    anim(sg, [{ transform: "scale(1.2, 3)" }, { transform: "none" }], { duration: MS.way, delay: MS.way - 60, fill: "none" }); return;
  }
  if (!stage || calm || !from) return drawAll({ pop: { id: r.t.id, seats: r.seats } });
  drawAll({ hold: { id: r.t.id, seats: r.seats } });
  fly(offCard(from, onStage(r.t, r.seats[0]).r).map((a, i) => [a, onStage(r.t, r.seats[i])]), 0, () => drawStage(), r.seats.map((i) => [r.t, i]));
};
/* ----- where everybody is on the screen ----- */
const onCard = (i) => { const c = $(`#hero .tsvg .dot[data-i="${i}"] .o`)?.getBoundingClientRect(); if (!c?.width) return null; const m = new DOMMatrix(getComputedStyle($("#page")).transform); return { x: c.x + c.width / 2 - m.e, y: c.y + c.height / 2 - m.f, r: c.width / 2 }; };
const onStage = (t, i) => { const b = $(".views").getBoundingClientRect(), c = chairXY(t, i); return { x: c.x + b.left, y: c.y + b.top, r: Math.max(3.5, U.dr * c.s * dotScale(c.s)) }; };
const placeKey = (t) => [t.id, t.x, t.y, t.shape, t.rot].join();
/* everybody with a dot on the screen: which chair, and where that is. On a phone the card has no tables behind it */
const dotsNow = () => {
  const m = new Map(); if (calm || S.view === "print") return m; const far = pose.mode !== "none";
  for (const t of S.tables) t.seats.forEach((p, i) => { if (p) m.set(p, { t: t.id, i, ...(far ? onStage(t, i) : {}) }); });
  if (S.view === "seat" && hero?.off.length && nowHH()) nowHH().people.forEach((p, k) => { const q = onCard(hero.off[k]); if (q) m.set(p, q); });
  return m;
};
/* Undo and Redo take no trips: everything is back in one frame, people, tables and all, and a light round the chairs that have changed shows for a moment
   what came back */
const putBack = (was, places, dir, lit) => {
  const now = new Map(); for (const t of S.tables) t.seats.forEach((p, i) => { if (p) now.set(p, [t, i]); });
  const went = [...was].filter(([p, a]) => { const z = now.get(p); return z ? a.t !== z[0].id || a.i !== z[1] : a.t; }), [p0] = went.find(([p]) => p === lit) || went[0] || [], z0 = p0 && now.get(p0);
  // somebody who was moved is shown where they are now, the same as when they moved. In the room no other table opens for it: the light round their chair says where that is
  if (went.length && went.length < 3 && went.every(([p, a]) => a.t && now.has(p)) && (S.view === "room" ? S.open : S.look)) { if (S.view !== "room") { S.hi = p0; S.look = z0[0].id; } else S.hi = S.open === z0[0].id ? p0 : null; }
  drawAll({ how: "back" }); if (went.length <= 14) here(went.map(([p, a]) => now.get(p) || [T(a.t), a.i]));
};
/* the last one: they cross to their chair while the tables go to where they will stand. The lights go down, and come up again from that
   chair, and the sign they have been writing all along opens up on the card. An Enter too many during it opens nothing */
const finish = (r, from) => {
  const c0 = isPhone() ? cardXY() : null, go = !calm && !c0 && from && pose.mode === "grid", was = pose.mode === "grid" && pose.V ? .5 : 0; hold300(700);
  drawAll({ how: "travel", hold: go ? { id: r.t.id, seats: r.seats } : null });
  if (calm || pose.mode !== "mini") return; if (c0) fromCard(c0);
  const way = go && offCard(from, onStage(r.t, r.seats[0]).r).map((a, i) => [a, onStage(r.t, r.seats[i])]); lightUp(r.t, go ? r.seats : [r.seats[0]], go ? flightTo(r.t, way[0]) : MS.far, was);
  if (go) fly(way, 0, () => drawStage(), r.seats.map((i) => [r.t, i]));
};
const later = () => {
  if (!S.queue.length || settling()) return;
  const hh = nowHH();
  if (S.queue.length < 2) { S.note = { text: `${cap1(hh.short)} ${are()} the last to seat, so there is nobody to skip to.` }; drawHead(); return; }
  hold300(); remember(`${cap1(hh.short)} later`); S.queue.push(S.queue.shift()); S.look = S.hi = null;
  S.note = { text: `${cap1(hh.short)} will come round again.` }; drawAll();
};
/* the next best table, round and round, and back round. What changes on the card is said in one sentence to whoever has it read out */
const another = (way = 1) => {
  if (!S.queue.length) return; S.look = S.hi = null;
  if (isPhone()) return tableSheet(); S.pick = null;
  const h = S.queue[0], kin = kinTable(h), l = kin ? [kin, ...choicesFor(h)] : choicesFor(h), t = moreTable() ? kin : offerTable();
  if (l.length < 2 && (!l.length || l[0] === t)) { S.note = { text: kin ? `No other table has room for ${them()}.` : t ? `${cap1(inText(t))} is the only table with room for ${them()}.` : `No table has room for ${them()}.` }; drawHead(); return; }
  const at = l.indexOf(t), n = at < 0 ? l[way > 0 ? 0 : l.length - 1] : l[(at + way + l.length) % l.length]; S.offer[h] = n.id; S.mine[h] = false; const m = moreTable(), near = nearText(m || n);
  S.note = { text: `${n.name}, ${m ? `with ${morePlus(m)}` : `${taken(n)} of ${n.cap}`}, ${penText().toLowerCase()}.${near ? ` ${near}.` : ""}`, hush: true }; drawAll();
};
const tryAt = (id) => { const h = S.queue[0]; if (S.pick?.id !== id || S.pick.h !== h) S.pick = null; S.look = S.hi = null; S.offer[h] = id; S.mine[h] = true; S.note = null; drawAll(); };
/* Escape while another table is being tried: the one that is suggested is on the card again, as if they had never gone on from it, and a chair they chose goes too. False when that is so already */
const untry = () => {
  const h = S.queue[0], t = firstUp(); if (!t || penKind() === "first") return false;
  S.pick = null; delete S.mine[h]; if (nextBest.get(h) === t.id) S.offer[h] = t.id; else delete S.offer[h]; S.note = { text: `${t.name}, ${taken(t)} of ${t.cap}, suggested.`, hush: true }; drawAll(); return true;
};
/* a household can be seated one at a time. first: the one whose name was pressed, who keeps the chair they were pressed at */
const split = (first) => {
  if (!S.queue.length || settling()) return;
  const h = S.queue[0], w = HH[h].whole, t = offerTable(), i = t && P[first] ? offerSeats(t)[HH[h].people.indexOf(first)] : null; hold300(); S.look = S.hi = null;
  if (w) { remember(`${cap1(HH[w].short)} together`); S.queue = [w, ...S.queue.filter((q) => HH[q].whole !== w)]; S.note = { text: `${andList(names(HH[w].people))} are together again.` }; return drawAll(); }
  remember(`${cap1(HH[h].short)} separately`); const k = partsOf(h).sort((a, b) => HH[b].people.includes(first) - HH[a].people.includes(first)); S.queue.splice(0, 1, ...k); if (S.offer[h]) { S.offer[k[0]] = S.offer[h]; if (h in S.mine) S.mine[k[0]] = false; else nextBest.set(k[0], S.offer[h]); }
  if (i != null) S.pick = { h: k[0], id: t.id, i };
  // the next one of them is offered another table, since they are being seated apart
  const mine = offerTable(k[0]); if (k[1]) { const o = choicesFor(k[1]).find((t) => t !== mine); if (o) { S.offer[k[1]] = o.id; nextBest.set(k[1], o.id); } }
  S.note = { text: `One at a time: ${andList(names(HH[h].people))}.` }; drawAll();
};
/* the ones they came with sit at a table that has no chair left for them. It gets the chairs, and they sit down there: one press, and one Undo */
const withMore = (t, s) => {
  const h = S.queue[0], n = HH[h].people.length; setCap(t.id, n - free(t)); if (free(T(t.id)) < n) return null; // there is no floor for a bigger one. The sentence says so
  const grew = (S.note.first || S.note.text).replace(cap1(inText(t)), "It"); S.offer[h] = t.id; S.mine[h] = false; const r = commitKeep(), e = history.pop(), one = history[history.length - 1]; one.label = e.label; if (s) one.s = s; S.note.text += " " + grew; S.note.step = one; /* the head has seen this step already, with the words about the chairs */ return r;
};
/* a round table for people who have nowhere to go */
const addFor = () => { const n = nowHH().people.length, h = S.queue[0]; const t = addTable("round", Math.min(14, Math.max(8, n)), `A table for ${them()}`); if (t) { S.offer[h] = t.id; S.mine[h] ??= false; S.look = null; S.note = { text: `Added ${t.name}, with ${plural(t.cap, "chair")}.` }; drawAll(); } };
/* phone: the tables in a list, with who they would sit beside */
const tableSheet = () => {
  const hh = nowHH(), h = S.queue[0], cur = offerTable(), can = S.tables.filter((t) => fits(t)), l = [...new Set([cur, ...choicesFor(h), ...can])].filter(Boolean), no = S.tables.filter((t) => !fits(t));
  sheet(`Seat ${hh.short}`, `${l.map((t) => tableRow("sheetpick", t, hh.people, { now: t === cur, seats: offerSeats(t), right: t === cur ? rowText() : t === firstUp() ? "Suggested" : `${free(t)} free` })).join("") || `<p class="bs-none">No table has ${plural(hh.people.length, "free chair")}.</p>`}
    ${hh.people.length > 1 ? `<h5 aria-level="3">Or</h5>${row("sheetsplit", "", "Seat them separately", "", { sub: esc(andList(names(hh.people))) })}` : hh.whole && S.queue.some((q) => q !== h && HH[q].whole === hh.whole) ? `<h5 aria-level="3">Or</h5>${row("sheetsplit", "", "Seat them together", "", { sub: esc(andList(names(HH[hh.whole].people))) })}` : ""}
    ${no.length ? `<h5 aria-level="3">No room</h5>${no.map((t) => tableRow("sheetlook", t, hh.people, { right: free(t) ? `${free(t)} free` : "Full", sub: "See who is there" })).join("")}` : ""}`, subText(h)); $("#sheet").dataset.next = h;
};
