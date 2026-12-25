/* ===== her page: the wedding day on the phone of whoever looks after something =====
   One drawing for three places. The server makes the first picture with it (server.js), the phone goes on with it (start.js), and Run sheet shows the couple her real page in a drawn phone.
   It is made out of one thing only: the sheet, as Run.sheetOf(W, id) gives it or as the server sends it. What isn't in it isn't on the page, and nothing says that something is missing.
     HERS.draw(sheet, { now, today, how })       the markup, as a text
     HERS.show(el, sheet, { now, today, how, still })   the same inside el, and what is new moves to its place: pieces glide along the arc, hours roll, rows make room. The first time it is simply there, and so it is with still: true, for when somebody pulls the clock along
       now     the minute of the wedding day: 871 is 14:31, 1480 is 0:40 that night. null: it isn't the day, so she looks forward to it, or it has been
       today   "2026-10-03", for the days that are left
       how     how it is looked at, and all of it can be left out:
                 look   "light" or "dark". Left out it goes by what the device says
                 peek   true: the couple look at it. Nobody can be rung from there, and the keyboard passes it by
                 open   "late", "call", "folk" (tables and food) or "day" (all of it): what lies open over it.   find: what is typed over the tables
                 off    "2:26": there is no signal, and this is how it was then
                 say    { text, undo, call } the line over the foot. call: { who, phone }, whom to ring about it.   just: the id of what was ticked off a moment ago, which stays in its place until it has been seen
                 waits  true: that they are late is only on this phone so far.   keeps  true: this page opens without signal too (worker.js), and before the day it says how
     HERS.minute(sheet, date, zone), HERS.today(date, zone)   the two of them, out of a clock. zone: "Europe/Dublin", where the wedding is, so a phone that is still on another country's time is right too
     HERS.pressed(sheet, { done, late })         the sheet as it is with something ticked off ({ id: minute or null }) or running late ({ from, by } or null), by the same rule as Run.dayOf
     HERS.lateBy(minutes, now)                   { from, by }: what to send when everything is so many minutes late. Has the sheet late.who, a first name, then the page says who pressed it

   In the tool:   HERS.show(box, Run.sheetOf(W, id), { today: W.day.today, how: { look: "light", peek: true } })      once more after every change, and it moves in her phone in the same moment. White whatever look the couple have: hers goes by her own phone
   box is any element with a width and a height, 360 by 740 or so. hers.css goes by the box and never by the window, and everything in it stands under .hers. What is pressed has data-h ("open:call", "close", "done:photos", "late:15", "undo"):
   the phone answers it in way.js, and the tool can do with it what it likes, or nothing. Whoever draws a phone round it with a clock in it says so: .hers { --top: 44px }
   Nothing here runs by itself and nothing knows the page it is on, so it can stand in the shared scope of the tool. */
const HERS = (() => {
/* ---------- words and hours ---------- */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }, esc = (t) => String(t).replace(/[&<>"']/g, (c) => ESC[c]), say = (t) => esc(String(t == null ? "" : t).replace(/([\p{L}\d])'/gu, "$1\u2019")); // the apostrophe of a book
const clock = (m) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}`; };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const utc = (iso) => Date.parse(`${iso}T00:00:00Z`), daysTo = (day, today) => Math.round((utc(day) - utc(today)) / 864e5), dateOf = (iso) => { const d = new Date(utc(iso)); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}\u00a0${MONTHS[d.getUTCMonth()]}`; };
/* the day and the minute by the clock where the wedding is. Without a zone, or with one this device doesn't know, by its own */
const two = (n) => String(n).padStart(2, "0"), there = (d, zone) => { if (zone) try { const p = {}; for (const x of new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d)) p[x.type] = x.value; return [`${p.year}-${p.month}-${p.day}`, (p.hour % 24) * 60 + +p.minute]; } catch { /* by its own */ } return [`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, d.getHours() * 60 + d.getMinutes()]; }, today = (d, zone) => there(d, zone)[0];
/* the night after belongs to the day, until 6 in the morning */
const minute = (s, d, zone) => { if (!s.day) return null; const [t, n] = there(d, zone), m = n - daysTo(s.day, t) * 1440; return m >= 0 && m < 1800 ? m : null; };
const first = (n) => (/['\u2019]s?\s/.test(n) ? n : n.split(/\s+/)[0]), and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`), fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/* "9 minutes to the speeches". Something they have called otherwise, or thought of themselves, may have a verb in it: "9 minutes, then Rob collects Granny" */
const TO = { hair: ["Hair and make-up", "hair and make-up"], flowers: ["Flowers arrive", "the flowers"], cake: ["Cake arrives", "the cake"], dress: ["Getting dressed", "getting dressed"], photographer: ["Photographer arrives", "the photographer"], car: ["The car", "the car"], guests: ["Guests arrive", "the guests"], ceremony: ["Ceremony", "the ceremony"], photos: ["Family photos", "family photos"], drinks: ["Drinks", "drinks"], tables: ["Everybody to their table", "everybody to their table", 1], speeches: ["Speeches", "the speeches"], dinner: ["Dinner", "dinner"], cut: ["The cake is cut", "cutting the cake"], evening: ["Evening guests", "the evening guests"], dance: ["First dance", "the first dance"], leaves: ["Photographer leaves", "the photographer leaves", 1], last: ["Last song", "the last song"] };
const towards = (x) => { const t = TO[x.id]; return t && t[0] === x.what ? [t[2] ? ", then" : " to", t[1]] : x.what.length > 24 ? [" to", "the next one"] : [", then", x.id === "onward" ? x.what.replace(/^On/, "on") : x.what]; };
const named = (x) => (x.id === "dinner" && x.n > 0 ? `${x.what} for ${x.n}` : x.what);

/* ---------- what is now ---------- */
/* what has begun and is late goes on for as long: running late moves its end */
const endOf = (s, x) => x.end + (s.late && !x.late && !x.fixed && x.done == null && x.plan < s.late.from && x.plan + x.long > s.late.from ? s.late.by : 0);
/* the same as Run.nowOf: now is whatever has begun and isn't over or ticked off, next the first that is still to come */
const nowOf = (s, m) => { const open = s.list.filter((x) => x.done == null), next = open.find((x) => x.at > m) || null; return { now: open.filter((x) => x.at <= m && (endOf(s, x) > m || x.at > m - 15)), next, in: next ? next.at - m : null }; };
const ORDER = "hair flowers cake dress photographer car guests ceremony photos onward drinks tables speeches dinner cut evening dance leaves last".split(" "), placeOf = (x) => (ORDER.indexOf(x.id) + 1 || 99); // two at one minute stand as in the run sheet
const pressed = (s, { done = {}, late }) => {
  const l = late === undefined ? s.late : late; return { ...s, late: l, list: s.list.map((x, i) => { const d = x.id in done ? done[x.id] : x.done == null ? null : x.done, by = l && d === null && !x.fixed && x.plan >= l.from ? l.by : 0, at = x.plan + by; return [{ ...x, done: d, late: by, at, end: at + x.long }, i]; }).sort((a, b) => a[0].at - b[0].at || placeOf(a[0]) - placeOf(b[0]) || a[1] - b[1]).map(([x]) => x) };
};
/* 15 minutes late at 2:45 means that it is 2:30 by the plan: whatever stands there after that hasn't begun */
const lateBy = (by, m) => ({ from: Math.max(0, m - by + 1), by });

/** All that the drawing goes by. when: "before", "day" or "after" */
const read = (s, { now: m = null, today: t = null, how = {} } = {}) => {
  const days = s.day && t ? daysTo(s.day, t) : null, mine = s.list.filter((x) => x.mine), r = { when: "before", m, days, mine, how }; if (m === null) return days !== null && days < 0 ? { ...r, when: "after", days: -days } : r;
  const N = nowOf(s, m), now = N.now.filter((x) => x.id !== "leaves"), left = N.in, nexts = N.next ? s.list.filter((x) => x.done == null && x.at === N.next.at) : [], next = nexts.find((x) => x.mine) || N.next, began = s.list.filter((x) => x.at <= m), just = how.just ? s.list.find((x) => x.id === how.just) : null; if (!next && !now.length && began.length && !just) return { ...r, when: "after", days: 0 }; // whoever leaves has left: that is never now
  /* the card is for what wants something of her: hers that is now, else what comes next. Two at the same minute are both in it */
  const yours = now.filter((x) => x.mine), card = just || yours[0] || next || now[now.length - 1], also = just ? [] : (yours.length ? yours : nexts).filter((x) => x !== card), others = now.filter((x) => x !== card && !also.includes(x)), head = others.sort((a, b) => endOf(s, b) - endOf(s, a))[0] || null, danced = head ? null : began.find((x) => x.id === "dance") || null; // it goes on until the last song
  const rest = s.list.filter((x) => x !== card && !also.includes(x) && x.done == null && (x.at > m || now.includes(x) && x !== head)), past = s.list.filter((x) => x.done != null || x.at <= m && !now.includes(x)); // what is now stands at the top already
  return { ...r, when: "day", now, next, left, card, also, isNow: card.at <= m, isNext: !just && nexts.includes(card), head, danced, begun: began.length > 0, rest, past, soon: mine.filter((x) => x.done == null && x.at > m) };
};

/* ---------- the arc ----------
   From the first thing to the last song over 300 degrees, open at the bottom. Where much happens it has more room: a stretch gets wider with its minutes, but less than they do */
const f2 = (n) => String(Math.round(n * 100) / 100), RAD = Math.PI / 180, pt = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)], P = (r, a) => pt(r, a).map(f2).join(" "), IN = 180, OUT = 218, MID = 199;
const sector = (a0, a1, c = 9, r0 = IN, r1 = OUT) => {
  const wide = Math.max(a1 - a0, .5); a1 = a0 + wide; c = Math.min(c, (wide / 2) * RAD * r0 * .96); const o = c / r1 / RAD, i = c / r0 / RAD, big = wide - 2 * o > 180 ? 1 : 0;
  return `M${P(r1, a0 + o)}A${r1} ${r1} 0 ${big} 1 ${P(r1, a1 - o)}Q${P(r1, a1)} ${P(r1 - c, a1)}L${P(r0 + c, a1)}Q${P(r0, a1)} ${P(r0, a1 - i)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a0 + i)}Q${P(r0, a0)} ${P(r0 + c, a0)}L${P(r1 - c, a0)}Q${P(r1, a0)} ${P(r1, a0 + o)}Z`;
};
const COMES = /^(flowers|cake|photographer|leaves)$/, GAP = .4; // somebody comes or goes: a dot outside the arc
const arcOf = (s) => {
  const last = s.list.find((x) => x.id === "last"), l = s.list.map((x) => ({ x, a: x.plan, long: x.long || (x.id === "evening" ? 30 : x.id === "last" ? 20 : 0) })); for (const p of l) if (p.x.id === "dance" && last) p.long = Math.max(p.long, last.plan - p.a); // the dancing goes on until the last song
  const inside = (p) => l.some((q) => q !== p && q.long > p.long && q.a <= p.a && q.a + q.long >= p.a + p.long && !COMES.test(q.x.id)), long = l.filter((p) => p.long > 0 && !COMES.test(p.x.id) && !inside(p)).sort((a, b) => a.a - b.a);
  const all = l.map((p) => p.a), edge = [...new Set([...long.flatMap((p, i) => [p.a, long[i + 1] ? Math.min(p.a + p.long, Math.max(long[i + 1].a, p.a)) : p.a + p.long]), Math.min(...all), Math.max(...all)])].sort((a, b) => a - b); if (edge.length < 2) edge.push(edge[0] + 60);
  const w = edge.slice(1).map((v, i) => Math.pow(v - edge[i], .68) * (long.some((p) => p.a <= edge[i] && p.a + p.long >= v) ? 1 : .6)), sum = w.reduce((a, b) => a + b, 0), at = [-150]; for (const v of w) at.push(at[at.length - 1] + (v / sum) * 300);
  const ang = (m) => { let i = 1; while (i < edge.length - 1 && m > edge[i]) i++; const slope = (at[i] - at[i - 1]) / (edge[i] - edge[i - 1]), fair = m > edge[edge.length - 1] ? Math.min(slope, .35) : slope; return m > edge[edge.length - 1] ? Math.min(168, 150 + (m - edge[edge.length - 1]) * fair) : Math.max(-158, at[i - 1] + (m - edge[i - 1]) * slope); };
  const real = long.map((p) => ({ x: p.x, a: p.x.at, b: p.x.at + p.long + endOf(s, p.x) - p.x.end, half: (ang(p.x.plan + p.long) - ang(p.x.plan)) / 2 })).sort((a, b) => a.a - b.a || b.b - a.b), parts = [];
  real.forEach((p, i) => { const next = real.slice(i + 1).find((q) => q.a > p.a), same = real[i + 1] && real[i + 1].a === p.a, b = next ? Math.min(p.b, next.a) : p.b, a0 = ang(p.a), a1 = ang(b); parts.push(p.x.id === "ceremony" ? { x: p.x, kind: "seal", a: Math.min(a0 + p.half, (a0 + a1) / 2 + 1), b: a1 } : same && !next ? { x: p.x, kind: "dot", a: a0, b: a0 } : { x: p.x, kind: "piece", a: a0 + GAP, b: Math.max(a1 - GAP, a0 + GAP + 2) }); });
  for (const p of l) if (!long.includes(p)) parts.push({ x: p.x, kind: "dot", a: ang(p.x.at), b: 0 }); return { ang, parts };
};
/* the one place that says where a thing of the arc stands, for the picture and for every step of a movement */
const PUT = { piece: (a, b) => ["d", sector(a, b)], seal: (a) => ["transform", `translate(${P(MID, a)})`], dot: (a) => ["transform", `rotate(${f2(a)})`], hand: (a, r) => ["transform", `rotate(${f2(a)}) translate(0 ${f2(-r)})`], tick: (a) => ["transform", `translate(${P(MID, a)})`] };
const put = (tag, kind, k, a, b, cls, more = "", inner = "") => { const [n, v] = PUT[kind](a, b); return `<${tag} data-k="${k}" data-g="${kind} ${f2(a)} ${f2(b)}" class="${cls}" ${n}="${v}"${more}>${inner}</${tag}>`; };
const RINGS = '<circle cx="-5.6" r="9"/><circle cx="5.6" r="9"/>', CHECK = "m-6.5 .5 4.3 4.3 8.700-9.300";
const arcEl = (s, r) => {
  const { ang, parts } = arcOf(s), m = r.when === "after" ? 1e4 : r.when === "day" ? r.m : -1e4, here = r.when === "day" ? ang(m) : null, base = [], over = [], on = [];
  for (const p of parts) {
    const { x, kind, a, b } = p, k = esc(x.id), done = x.done != null, tone = x.mine ? "mine" : "come", ended = done || (kind === "dot" ? x.at <= m : (kind === "seal" ? endOf(s, x) : 0) <= m && kind === "seal");
    if (kind === "dot") on.push(put("g", "dot", `d:${k}`, a, 0, ended ? "h-gone" : `h-${tone}`, "", '<circle cy="-231" r="6"/>'));
    else if (kind === "seal") on.push(put("g", "seal", `s:${k}`, a, 0, `h-seal ${r.when !== "after" && ended ? "h-gone" : `h-${tone}`}${r.when === "day" && !ended && x.at <= m ? " h-now" : ""}`, "", `<circle class="h-disc" r="34"/><g class="h-rings">${RINGS}</g>`));
    else { const past = done || here !== null && b <= here || m === 1e4; base.push(put("path", "piece", `b:${k}`, a, b, "h-gone")); if (!past) over.push(put("path", "piece", `p:${k}`, here !== null && a < here ? Math.min(here, b - 1.5) : a, b, `h-${tone}`)); }
    if (done && x.mine && kind === "piece") on.push(put("g", "tick", `t:${k}`, (parts.reduce((v, q) => (q.kind === "seal" && q.a <= a ? Math.max(v, Math.min(q.a + 12, b - 3)) : v), a) + b) / 2, 0, "h-ok", "", `<path d="${CHECK}"/>`));
  }
  const ends = parts.filter((p) => p.kind === "piece"), from = Math.min(-149, ...ends.map((p) => p.a)), to = Math.max(149, ...ends.map((p) => p.b)); if (here !== null) if (r.begun) { const near = Math.max(0, ...parts.filter((p) => p.kind !== "piece").map((p) => (p.kind === "seal" ? 18 : 16) * Math.max(0, 1 - Math.pow(Math.abs(here - p.a) / (p.kind === "seal" ? 13 : 7), 4)))); on.push(put("g", "hand", "hand", Math.max(-154, Math.min(here, 164)), 224 + near, "h-hand", "", '<path d="M-1.900-1a2.200 2.200 0 0 0 3.800 0L9-13.300a2.200 2.200 0 0 0-1.900-3.300H-7.100A2.200 2.200 0 0 0-9-13.300Z"/>')); } // outside, like the mark on the ring of a watch, and it goes round the seal and the dots
  return `<svg class="h-arc" data-k="arc" viewBox="-240 -240 480 480" aria-hidden="true"><path class="h-line" d="M${P(MID, from + 1)}A${MID} ${MID} 0 1 1 ${P(MID, to - 1)}"/>${base.join("")}${over.join("")}${on.join("")}</svg>`;
};

/* ---------- the pieces of the page ---------- */
const svg = (inner, o = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${o}>${inner}</svg>`;
const ICO = {
  call: svg('<path d="M6.500 3.800h2.600c.5 0 .9.3 1 .8l.8 3.200c.1.4 0 .8-.3 1.100L8.900 10.600a13 13 0 0 0 4.500 4.500l1.700-1.700c.3-.3.7-.4 1.100-.3l3.200.8c.5.1.8.5.8 1v2.600a2 2 0 0 1-2 2C10.700 19.500 4.500 13.300 4.500 5.800a2 2 0 0 1 2-2Z"/>'),
  late: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.200V12l3.200 2"/>'), tables: svg('<circle cx="12" cy="12" r="4.600"/><g fill="currentColor" stroke="none"><circle cx="12" cy="3.900" r="1.800"/><circle cx="12" cy="20.100" r="1.800"/><circle cx="3.900" cy="12" r="1.800"/><circle cx="20.100" cy="12" r="1.800"/></g>'),
  food: svg('<path d="M7.500 3.500v17M4.800 3.500v4.300a2.700 2.700 0 0 0 5.400 0V3.500M16.800 20.500V14h-2.300c0-5 .6-8.800 2.300-10.500v17"/>'), close: svg('<path d="m6.500 6.500 11 11m0-11-11 11"/>'), find: svg('<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.500 15.500 4.500 4.500"/>'),
};
/* whom one rings about it: who is booked for it, and for some things whoever is there for another one. The photographer takes the family photos, and the drinks come from who makes the dinner */
const SAME = { photos: "photographer", leaves: "photographer", drinks: "dinner", tables: "dinner", last: "dance" }, callOf = (s, x) => x.call || (SAME[x.id] && (s.calls || []).find((c) => c.id === SAME[x.id])) || null;
/* "Aoife B." is "Aoife B" here, and never comes apart: beside a comma the dot is one too many */
const short = (n) => say(String(n).replace(/ (\p{L})\.$/u, " $1").replace(/ /g, "\u00a0"));
/* what stands on a button: "Call Lark Studio", and for a name that is too long what they do: "Call the photographer" */
const ROLE = { photographer: "the photographer", photos: "the photographer", leaves: "the photographer", car: "the driver", onward: "the driver", flowers: "the florist", cake: "about the cake", hair: "about hair and make-up", ceremony: "about the ceremony", dinner: "about dinner", drinks: "about the drinks", tables: "about dinner", dance: "about the music", last: "about the music" }, callWord = (x, c) => `Call ${c.who.length <= 22 ? c.who : ROLE[x.id] || "them"}`;
const others = (s, x) => x.who.map(first).filter((n) => !x.mine || n !== first(s.to.name)), tel = (n) => String(n).replace(/[^\d+]/g, "");
/* a number to ring: a link, so the phone asks once and dials. The couple can't ring anybody from the drawn phone */
const ring = (r, c, cls, inner, label = "") => (r.how.peek ? `<span class="${cls}">${inner}</span>` : `<a class="${cls}" href="tel:${esc(tel(c.phone))}"${label && ` aria-label="${esc(label)}"`}>${inner}</a>`), tab = (r) => (r.how.peek ? ' tabindex="-1"' : "");
const tickEl = (r, x, k) => `<button type="button" class="h-tick" data-k="${k}" data-h="done:${esc(x.id)}" role="checkbox" aria-checked="${x.done != null}" aria-label="${say(x.what)}, done"${tab(r)}><i><svg viewBox="-14 -14 28 28" aria-hidden="true"><path pathLength="1" d="${CHECK}"/></svg></i></button>`;

/* a few words to whoever has the page. Many words are two lines until somebody wants the rest */
const noteEl = (r, x, most) => (!x.note ? "" : x.note.length <= most ? `<p class="h-note" data-k="note">${say(x.note)}</p>` : `<button type="button" class="h-note is-long" data-k="more" data-h="more:${esc(x.id)}" aria-expanded="${r.how.more === x.id}"${tab(r)}><span>${say(x.note)}</span></button>`);

/* one thing of the day in the list. The mark in front has the colour of its piece of the arc */
const rowEl = (s, r, x, { k = "r", day = r.when === "day" } = {}) => {
  const past = day && r.past.includes(x), by = others(s, x), rings = callOf(s, x), sup = rings ? rings.who : "", now = day && x.at <= r.m && !past, until = endOf(s, x), more = x.id === "evening" && x.n > 0 ? `${x.n} more` : "";
  const small = [now && (until > r.m && x.long >= 20 ? `Now, until ${clock(until)}` : "Now"), x.where, more, x.mine ? (k === "y" ? [...by, sup].filter(Boolean).join(", ") : `Yours${by.length || sup ? `, with ${and([...by, sup].filter(Boolean))}` : ""}`) : [...by, sup].filter(Boolean).join(", ")].filter(Boolean).join(". ");
  const act = `${rings && !past ? ring(r, rings, "h-ring", ICO.call, `Call ${rings.who}`) : ""}${day && x.mine ? tickEl(r, x, "tick") : ""}`;
  return `<li class="h-row${now && k === "w" ? " is-now" : ""}${x.note || named(x).length > 44 ? " is-tall" : ""}${x.mine ? " is-mine" : ""}${past ? " is-past" : ""}${x.late ? " is-late" : ""}" data-k="${k}:${esc(x.id)}"><i class="h-mark"></i><b class="h-at" data-k="at"><span>${clock(x.at)}</span></b><div class="h-name" data-k="name"><p>${say(named(x))}</p>${small ? `<small>${say(small)}</small>` : ""}${noteEl(r, x, 76)}</div>${act}</li>`;
};
const listEl = (title, k, rows) => (rows.length ? `<section class="h-part" data-k="${k}">${title ? `<h2>${title}</h2>` : ""}<ol>${rows.join("")}</ol></section>` : "");

/* what is now or next: what it is, who does it, whom to ring, and the round mark when it is hers. Each of two at the same minute has all of that */
const thingEl = (s, r, x) => {
  const by = others(s, x), rings = callOf(s, x), done = x.done != null, name = named(x), until = r.isNow && !done && x.long >= 20 && endOf(s, x) > r.m, who = !x.mine && by.length ? `${and(by)} ${by.length > 1 ? "look" : "looks"} after it` : x.mine && by.length ? `With ${and(by)}` : "", about = [x.where, who, rings && callWord(x, rings) !== `Call ${rings.who}` ? rings.who : ""].filter(Boolean).join(". ");
  return `<div class="h-one" data-k="${esc(x.id)}"><div class="h-top"><div class="h-words"><h2 tabindex="-1" data-k="name"${name.length > 26 ? ' class="is-small"' : ""}>${say(name)}</h2><p data-k="when">${until ? "Until " : ""}<b class="h-at" data-k="at"><span>${clock(until ? endOf(s, x) : x.at)}</span></b>${about ? `<span data-k="about">${x.where ? ", " : ". "}${say(about)}</span>` : ""}</p>${noteEl(r, x, 170)}</div>${x.mine ? tickEl(r, x, "tick") : ""}</div>${rings ? ring(r, rings, "h-go", `${ICO.call}<span>${say(callWord(x, rings))}</span>`, `Call ${rings.who}`) : ""}</div>`;
};
const cardEl = (s, r) => {
  const l = [r.card, ...r.also], done = r.card.done != null, hers = l.filter((x) => x.mine).length, tag = done ? "Done" : `${r.isNow ? "Now" : "Next"}${!hers ? "" : hers < l.length ? ", and one is yours" : hers > 1 ? ", and both are yours" : ", and it\u2019s yours"}`;
  return `<section class="h-card${done ? " is-done" : ""}" data-k="card"><i class="h-bg" data-k="bg"></i><div class="h-c" data-k="c:${esc(l.map((x) => x.id).join("+"))}"><p class="h-tag">${tag}</p>${l.map((x) => thingEl(s, r, x)).join("")}</div></section>`;
};

/* the large figure: minutes to what is next, days to go, or how long they are married */
const figEl = (s, r) => {
  let fig, n = null, one, two = "", bare = false; const cer = s.list.find((x) => x.id === "ceremony");
  if (r.when === "before") { if (r.days === null) { return `<div class="h-mid is-open" data-k="mid"><p class="h-what"><span>The day isn\u2019t set yet</span></p></div>`; } n = r.days; fig = String(n); one = n === 1 ? "day to go" : "days to go"; }
  else if (r.when === "after") { const h = r.m !== null && cer ? Math.max(1, Math.floor((r.m - cer.end) / 60)) : 0; n = r.m === null ? r.days : h; fig = String(n); one = `${r.m === null ? (n === 1 ? "day" : "days") : n === 1 ? "hour" : "hours"} married`; }
  else if (!r.next) { return `<div class="h-mid is-open" data-k="mid"><p class="h-what"><span>This is</span><b>the last of it</b></p></div>`; }
  else { const [to, what] = towards(r.next), left = r.left, h = Math.floor(left / 60), m = left % 60, said = r.isNext || !!r.how.just; if (!said) two = what; if (left < 60) { n = left; fig = String(n); one = `${n === 1 ? "minute" : "minutes"}${said ? "" : to}`; } else if (!m) { fig = String(h); one = `${h === 1 ? "hour" : "hours"}${said ? "" : to}`; } else { fig = `${h}<i>h</i>${m}`; one = said ? "" : to.replace(/^\W+/, ""); bare = !said; } } // the card right under it says what is next
  return `<div class="h-mid${two || !one ? "" : " is-short"}${one ? "" : " is-alone"}" data-k="mid"><p class="h-fig${fig.length > 2 ? n === null ? " is-long" : " is-wide" : ""}" data-k="fig"${n === null ? "" : ` data-n="${n}"`}>${fig}</p> <p class="h-what${bare ? " is-one" : ""}" data-k="what">${one ? `<span>${one}</span>` : ""}${two ? ` <b>${say(two)}</b>` : ""}</p></div>`;
};

/* what is now, and until when. The line under it says one thing: no signal, running late, or when it is her turn again */
const headEl = (s, r) => {
  const { how } = r, at = s.place ? `${s.day ? `${dateOf(s.day)}, ` : ""}${s.place}` : s.day ? dateOf(s.day) : s.where || ""; let h = s.title, p = at;
  if (r.when === "day") {
    const x = r.head, end = x ? endOf(s, x) : 0, until = x && x.long >= 20 && end > r.m ? clock(end) : r.danced && r.next ? clock(s.list[s.list.length - 1].at) : "", name = x ? named(x) : r.danced ? "Dancing" : !r.begun ? "Today is the day" : r.isNow ? s.title : r.next ? `Nothing until ${clock(r.next.at)}` : "Nothing right now", short = name.length < 22; h = until && short ? `${name}, until ${until}` : name;
    const lead = until && !short ? `Until ${until}. ` : "", soon = r.soon.find((y) => y !== r.card), had = r.mine.length && r.mine.every((y) => y.done != null || endOf(s, y) <= r.m);
    const which = !r.mine.some((y) => y !== soon && y.at <= r.m || y.done != null) && !r.card.mine ? "first" : r.soon[r.soon.length - 1] === soon && r.mine.length > 1 ? "last" : "next";
    p = how.off ? `No signal. This is how it was at ${how.off}` : lead + (s.late && !lead ? "" : soon && soon !== r.next && !(r.card.mine && !r.isNow) ? `Your ${which} one is at ${clock(soon.at)}` : had && !r.card.mine ? (r.mine.every((y) => y.done != null) ? "All of yours is done" : "Nothing more of yours today") : h === s.title ? s.place || s.where || "" : `${s.title}${s.place ? `, ${s.place}` : ""}`);
  } else if (how.off) p = `No signal. This is how it was at ${how.off}`; else if (r.when === "after" && s.day) p = `Married on ${dateOf(s.day)}`;
  /* they are late: that stays here until somebody takes it back, and says who it was when it wasn't she */
  const l = r.when === "day" && s.late, who = l && l.who && first(l.who) !== first(s.to.name) ? `, says ${first(l.who)}` : "", late = l ? `<p class="h-late" data-k="late"><span>${say(`${l.by} minutes later${how.waits ? ". Not sent yet" : who}`)}</span><button type="button" data-h="late:0" aria-label="Undo: we\u2019re back on time"${tab(r)}>Undo</button></p>` : "";
  return `<header class="h-head" data-k="head"><h1 tabindex="-1" data-k="h1">${say(h)}</h1>${p || !late ? `<p data-k="p"${how.off ? ' class="is-off"' : ""}>${say(p)}</p>` : ""}${late}</header>`;
};

/* who sits at a table. A couple without names has none here either */
const tablesOf = (s) => (s.tables || []).map((t) => ({ ...t, who: t.who.filter((n) => n !== "One of you") })).filter((t) => t.who.length);
const folkWord = (s) => (!tablesOf(s).length ? "Food" : (s.food || []).length + (s.needs || []).length ? "Tables and food" : "Tables");
const footEl = (s, r) => {
  const sits = r.when !== "after" && tablesOf(s).length, eats = r.when !== "after" && (s.food || []).length + (s.needs || []).length, l = [r.when === "day" && ["late", "Running late", "late"], s.calls && s.calls.length && ["call", "Call", "call"], (sits || eats) && ["folk", folkWord(s), sits ? "tables" : "food"]].filter(Boolean); if (!l.length) return "";
  return `<nav class="h-foot" data-k="foot" aria-label="For today">${l.map(([k, word, ico]) => `<button type="button" data-k="${k}" data-h="open:${k}" class="${k === "late" && s.late ? "is-on" : ""}"${tab(r)}>${ICO[ico]}<span>${word}</span></button>`).join("")}</nav>`;
};

/* ---------- what lies open over it ---------- */
const OPEN = {
  late: (s, r) => { const stays = (id) => s.list.find((x) => x.id === id && x.fixed && x.done == null && x.at > r.m), told = [["guests", "the guests still come"], ["evening", "the evening guests still come"], ["leaves", "the photographer still leaves"]].map(([id, t]) => [stays(id), t]).filter(([x]) => x).map(([x, t]) => `${t} at ${clock(x.at)}`), by = s.late ? s.late.by : 0, line = and(told);
    return ["How late are we?", `<p>Everything still to come moves${r.how.off ? ". Nobody else sees it until there is signal" : ", for everybody"}.${line ? ` ${line[0].toUpperCase()}${line.slice(1)}.` : ""}</p><div class="h-by">${[[10, 15], [20, 30]].map((l) => `<div>${l.map((n) => `<button type="button" data-h="late:${n}" aria-pressed="${by === n}"${tab(r)}><b>${n}</b> minutes</button>`).join("")}</div>`).join("")}</div>${by ? `<button type="button" class="h-back" data-h="late:0"${tab(r)}>We\u2019re back on time</button>` : ""}`]; },
  /* who is booked, what for, and the number, to be read out as well. Whoever helps has no number here: they gave it to the couple */
  call: (s, r) => { const help = new Map(); for (const x of s.list) if (!x.mine) for (const n of x.who.map(first)) if (n !== first(s.to.name)) help.set(n, [...(help.get(n) || []), x]);
    return ["Call", `<ul class="h-calls">${s.calls.map((c, i) => `<li data-k="${i}">${ring(r, c, "h-line2", `<span><b>${say(c.who)}</b><small>${say(c.name)}</small><small class="h-num">${say(c.phone)}</small></span><i>${ICO.call}</i>`, `Call ${c.who}, ${c.name}, ${c.phone}`)}</li>`).join("")}</ul>${help.size ? `<div class="h-tabs"><h3 class="h-group">Who helps</h3>${[...help].map(([n, l]) => `<section><h3>${say(n)}</h3><p>${say(l.map((x, i) => (i && TO[x.id] && TO[x.id][0] === x.what ? x.what[0].toLowerCase() + x.what.slice(1) : x.what)).join(", "))}</p></section>`).join("")}</div>` : ""}`]; },
  /* the photographer asks for somebody, the kitchen for somebody else: first a field, then who can't eat what, who needs what, and who sits where */
  folk: (s, r) => { const all = tablesOf(s), q = fold((r.how.find || "").trim()), food = s.food || [], needs = s.needs || [], at = (t) => (t ? ` at ${/^top table$/i.test(t) ? "the top table" : say(t)}` : ""), me = all.filter((t) => t.who.some((n) => first(n) === first(s.to.name))), about = new Map(); for (const p of [...food.map((p) => [p.name, p.eats]), ...needs.map((p) => [p.name, p.needs])]) about.set(p[0], [...(about.get(p[0]) || []), p[1]]);
    const seats = all.flatMap((t) => t.who.map((n) => ({ n, t: t.name }))), known = new Set(seats.map((p) => p.n)), more = [...food, ...needs].filter((p) => !known.has(p.name)).map((p) => ({ n: p.name, t: p.table || "" })).filter((p, i, l) => l.findIndex((o) => o.n === p.n) === i), hit = q ? [...seats, ...more].filter((p) => fold(p.n).split(" ").some((w) => w.startsWith(q)) || fold(p.n).startsWith(q) || fold(p.t).startsWith(q)) : null;
    const by = (l, k) => { const m = new Map(); for (const p of l) m.set(p[k], [...(m.get(p[k]) || []), p]); return [...m]; }, cap = (t) => t[0].toUpperCase() + t.slice(1), group = (title, l) => (l.length ? `<h3 class="h-group">${title}</h3>${l.join("")}` : ""), line = (l) => by(l, "table").map(([t, p]) => `${p.map((x) => short(x.name)).join(", ").replace(/, ([^,]*)$/, " and $1")}${at(t)}`).join(", ");
    const eats = by(food, "eats").sort((a, b) => (b[1].some((p) => p.allergy) ? 1 : 0) - (a[1].some((p) => p.allergy) ? 1 : 0)).map(([k, l], i) => `<section data-k="e${i}"><h3>${say(cap(k))}</h3><p>${line(l)}</p></section>`), wants = by(needs, "needs").map(([k, l], i) => `<section data-k="n${i}"><h3>${say(cap(k))}</h3><p>${line(l)}</p></section>`), sits = all.map((t, i) => `<section data-k="t${i}"${me.length === 1 && me[0] === t ? ' class="is-me"' : ""}><h3>${say(t.name)}${me.length === 1 && me[0] === t ? "<small>, and you</small>" : ""}</h3><p>${t.who.map(short).join(", ")}</p></section>`);
    return [folkWord(s), `<label class="h-find" data-k="find">${ICO.find}<input type="search" data-h-type="find" placeholder="Where is\u2026" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Find a name"${tab(r)}></label>${hit ? (hit.length ? `<ul class="h-hits" data-k="hits">${hit.slice(0, 40).map((p, i) => `<li data-k="${i}"><b>${short(p.n)}${about.has(p.n) ? `<small>${say(about.get(p.n).map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : cap(t))).join(", "))}</small>` : ""}</b><span>${say(p.t)}</span></li>`).join("")}</ul>` : `<p data-k="none">Nobody by that name here. Try the first name.</p>`) : `<div class="h-tabs" data-k="tabs">${group("Can\u2019t eat", eats)}${group("Needs", wants)}${group(eats.length + wants.length ? "Who sits where" : "", sits)}</div>`}`]; },
  /* all of it, in its order, and what has been in pale */
  day: (s, r) => ["The whole day", `<ol class="h-whole">${s.list.map((x) => rowEl(s, r, x, { k: "w" })).join("")}</ol>`],
};
const overEl = (s, r) => { const k = r.how.open; if (!OPEN[k]) return ""; const [title, inner] = OPEN[k](s, r); return `<div class="h-over${k === "folk" || k === "day" ? " is-high" : ""}" data-k="o:${k}"><div class="h-veil" data-h="close"></div><section class="h-sheet" role="dialog" aria-modal="true" aria-label="${title}"><div class="h-bar"><h2 tabindex="-1">${title}</h2><button type="button" class="h-x" data-h="close" aria-label="Close"${tab(r)}>${ICO.close}</button></div><div class="h-body" data-k="body">${inner}</div></section></div>`; };

/** The page */
const draw = (s, o = {}) => {
  const r = read(s, o), { how } = r, all = (l, k) => l.map((x) => rowEl(s, r, x, k)), name = first(s.to.name); let below;
  if (r.when === "day") below = cardEl(s, r) + listEl("", "rest", all(r.rest)) + `<div class="h-more" data-k="more"><button type="button" class="h-back" data-h="open:day"${tab(r)}>The whole day</button></div>`;
  else if (r.when === "after") below = `<section class="h-kind" data-k="kind"><p>${r.m === null ? "It was a lovely day, and you looked after it." : "That was the day, and you looked after it."} Thank you, ${say(name)}.</p></section>`;
  else below = listEl(`Yours, ${say(name)}`, "mine", all(r.mine, { k: "y" })) + (how.keeps && s.day ? `<p class="h-tip" data-k="tip">Open this once on the morning of the day. Then it works without signal too.</p>` : "") + listEl("The whole day", "all", all(s.list));
  const said = how.say; return `<div class="hers" data-k="hers" data-when="${r.when}"${how.look ? ` data-look="${how.look}"` : ""}${how.peek ? " data-peek" : ""}><div class="h-in" data-k="in"><main class="h-page" data-k="page"><div class="h-hero" data-k="hero">${headEl(s, r)}<div class="h-dial" data-k="dial">${arcEl(s, r)}${figEl(s, r)}${r.when === "day" ? `<button type="button" class="h-all" data-k="all" data-h="open:day" aria-label="The whole day" tabindex="-1"></button>` : ""}</div></div><div class="h-day" data-k="day">${below}</div></main>${footEl(s, r)}<div class="h-say${said ? " is-on" : ""}" data-k="say" role="status">${said ? `<p>${say(said.text)}</p>${said.call ? ring(r, said.call, "h-ask", say(`Call ${said.call.who.length <= 22 ? said.call.who : "them"}`)) : ""}${said.undo ? `<button type="button" data-h="undo"${tab(r)}>Undo</button>` : ""}` : ""}</div>${overEl(s, r)}</div></div>`;
};

/* ---------- moving ----------
   The new picture is put into the old one: whatever has the same data-k stays the same element, so a field keeps its words and a list its place. Then what is somewhere else goes there. All of it can be interrupted: it goes on from where it is */
const SEEN = new WeakMap(), SOFT = "cubic-bezier(.23,1,.32,1)", GO = "cubic-bezier(.32,.72,0,1)", over1 = (t) => (t >= 1 ? 1 : 1 - Math.exp(-5.6 * t) * (Math.cos(5.1 * t) + 1.098 * Math.sin(5.1 * t))); // a spring: it starts from rest, goes a breath too far and comes back
const morph = (a, b) => {
  if (a.dataset && a.dataset.k === "say" && !b.classList.contains("is-on")) { a.className = b.className; return; } // the line goes with its words
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name); for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const mine = new Map([...a.children].filter((c) => c.dataset.k).map((c) => [c.dataset.k, c])); let at = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = n.nodeType === 1 && n.dataset.k, m = k ? mine.get(k) : at && at.nodeName === n.nodeName && !(at.nodeType === 1 && at.dataset.k) ? at : null; if (!m || m.nodeName !== n.nodeName) { a.insertBefore(n, at); continue; }
    if (m === at) at = at.nextSibling; else a.insertBefore(m, at); if (m.nodeType === 1) morph(m, n); else if (m.data !== n.data) m.data = n.data;
  }
  while (at) { const next = at.nextSibling; at.remove(); at = next; }
};
const show = (el, s, o = {}) => {
  const html = draw(s, o), old = el.firstElementChild, had = SEEN.get(el), win = el.ownerDocument.defaultView, all = (q, r = el) => [...r.querySelectorAll(q)], drew = old && old.classList.contains("hers"); if (had && had.html === html) return;
  if (!had || !drew) { SEEN.set(el, { html, run: 0 }); if (!drew) { el.innerHTML = html; return; } } else had.html = html;
  const t = el.ownerDocument.createElement("template"); t.innerHTML = html; const next = t.content.firstElementChild; if (!had) return morph(old, next); // what the server drew: it stays, and nothing moves
  const calm = o.still || win.matchMedia("(prefers-reduced-motion: reduce)").matches || !el.animate; if (calm) { win.cancelAnimationFrame(had.run); if (el.getAnimations) for (const a of el.getAnimations({ subtree: true })) if (!(a.transitionProperty)) a.cancel(); return morph(old, next); }
  /* where everything is now, also when it is on its way */
  const top = (e) => e.getBoundingClientRect().top, nums = (e) => e.dataset.g.split(" ").slice(1).map(Number), was = { arc: new Map(all("[data-g]").map((e) => [e.dataset.k, nums(e)])), solid: new Map(all('[data-k^="p:"]').map((e) => [e.dataset.k, e])), rows: new Map(all(".h-row").map((e) => [e.dataset.k, { top: top(e), at: e.querySelector(".h-at span").textContent }])), fig: el.querySelector(".h-fig"), card: el.querySelector(".h-c"), box: el.querySelector(".h-card"), over: el.querySelector(".h-over:not(.is-off)"), ticks: new Map(all(".h-tick").map((e) => [e.dataset.h, e.getAttribute("aria-checked")])), h1: el.querySelector("h1").textContent, p: (el.querySelector(".h-head p") || el).textContent, dial: el.querySelector(".h-dial") };
  const scale = was.dial.getBoundingClientRect().width / (was.dial.offsetWidth || 1) || 1, f0 = was.fig ? was.fig.textContent : "", n0 = was.fig && was.fig.dataset.n ? +f0 : null, c0 = was.card && { k: was.card.dataset.k, node: was.card.cloneNode(true), at: was.card.querySelector(".h-at span").textContent, h: was.box.offsetHeight }, o0 = was.over && { k: was.over.dataset.k, node: was.over.cloneNode(true), y: was.over.querySelector(".h-body").scrollTop };
  morph(old, next); win.cancelAnimationFrame(had.run); const now = el.querySelector(".h-over"), late = o0 && !now ? 190 : 0; // what has moved is to be seen, so it waits until what lay over it is nearly gone
  /* the arc and the figure in it, in one breath */
  const go = all("[data-g]").map((e) => ({ e, kind: e.dataset.g.split(" ")[0], to: nums(e), from: was.arc.get(e.dataset.k) })).filter((x) => x.from && (Math.abs(x.from[0] - x.to[0]) > .01 || Math.abs(x.from[1] - x.to[1]) > .01)), fig = el.querySelector(".h-fig"), n1 = fig && fig.dataset.n ? +fig.dataset.n : null, counts = n0 !== null && n1 !== null && Math.abs(n1 - n0) > 1 && n1 < 100, far = Math.max(0, ...go.map((x) => Math.max(Math.abs(x.from[0] - x.to[0]), Math.abs(x.from[1] - x.to[1])))), long = counts || far > 2 ? 900 : 420;
  if (go.length || counts) { const t0 = win.performance.now(), set = (x, k) => { const [a, b] = x.from.map((v, i) => v + (x.to[i] - v) * k), [name, v] = PUT[x.kind](a, b); x.e.setAttribute(name, v); x.e.dataset.g = `${x.kind} ${f2(a)} ${f2(b)}`; }, step = (now) => { const t = Math.min(1, Math.max(0, now - t0 - late) / long), k = over1(t); for (const x of go) set(x, k); if (counts) { const n = t < 1 ? Math.round(n0 + (n1 - n0) * Math.min(1, k)) : n1; fig.textContent = n; } if (t < 1) had.run = win.requestAnimationFrame(step); }; step(t0); }
  else if (fig && fig.textContent !== f0) fig.animate([{ transform: "translateY(.16em)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: SOFT });
  /* ticked off: her piece hops, lets go of its colour, and has a tick */
  for (const [k, e] of was.solid) if (!el.querySelector(`[data-k="${k}"]`)) { const id = k.slice(2), mark = el.querySelector(`[data-k="t:${id}"] path`), base = el.querySelector(`[data-k="b:${id}"]`); if (!base) continue; const g = e.cloneNode(true); g.removeAttribute("data-k"); g.removeAttribute("data-g"); base.after(g); const hop = [{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: .3, easing: "cubic-bezier(.3,0,.2,1)" }, { transform: "scale(1)" }]; if (mark) { base.animate(hop, { duration: 620, easing: SOFT }); mark.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.5)", opacity: 1, offset: .6 }, { transform: "scale(1)", opacity: 1 }], { duration: 520, delay: 120, easing: SOFT, fill: "backwards" }); } g.animate(mark ? hop.map((f, i) => ({ ...f, opacity: [1, .9, 0][i] })) : [{ opacity: 1 }, { opacity: 0 }], { duration: mark ? 620 : 300, easing: SOFT }).finished.then(() => g.remove(), () => g.remove()); }
  /* and from the mark she has pressed a wave goes out */
  for (const e of all(".h-tick[aria-checked=true]")) if (was.ticks.get(e.dataset.h) === "false") try { e.firstElementChild.animate([{ opacity: .55, transform: "none" }, { opacity: 0, transform: "scale(2.1)" }], { duration: 620, easing: SOFT, pseudoElement: "::after" }); } catch { /* a browser that can't do it there */ }
  /* an hour that is another one rolls over */
  const roll = (at, from, delay) => { const now = at.querySelector("span"), g = now.cloneNode(false); g.textContent = from; g.className = "h-was"; at.append(g); g.animate([{ transform: "none" }, { transform: "translateY(-105%)" }], { duration: 420, delay, easing: GO, fill: "both" }).finished.then(() => g.remove(), () => g.remove()); now.animate([{ transform: "translateY(105%)" }, { transform: "none" }], { duration: 420, delay, easing: GO, fill: "backwards" }); };
  const card = el.querySelector(".h-c"), box = el.querySelector(".h-card"), rows = all(".h-row"), from = card && was.rows.get(card.dataset.k.replace("c:", "r:")); let i = 0;
  if (card && c0) {
    if (card.dataset.k === c0.k) { const at = card.querySelector(".h-at"); if (at.textContent !== c0.at) for (const e of all(".h-at", card)) roll(e, c0.at, late); }
    else { const g = c0.node, up = from ? 64 : 28; for (const x of all(".h-at .h-was", g)) x.remove(); g.className = "h-c h-was"; g.setAttribute("aria-hidden", "true"); g.inert = true; box.append(g); g.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-22px)", opacity: 0 }], { duration: 170, easing: SOFT, fill: "both" }).finished.then(() => g.remove(), () => g.remove()); card.animate([{ transform: `translateY(${up}px)`, opacity: 0 }, { opacity: 1, offset: .4 }, { transform: "none", opacity: 1 }], { duration: 540, delay: 90, easing: GO, fill: "backwards" }); }
    const d = c0.h - box.offsetHeight; if (Math.abs(d) > 1) box.animate([{ clipPath: `inset(0 0 ${-d}px round 22px)` }, { clipPath: "inset(0 0 0px round 22px)" }], { duration: 480, easing: GO }); // its foot and the list under it go together
  }
  const seen = (e) => { const r = e.getBoundingClientRect(), b = el.getBoundingClientRect(); return r.bottom > b.top - 80 && r.top < b.bottom + 80; };
  for (const e of rows) { const w = was.rows.get(e.dataset.k); if (!seen(e)) continue; const at = e.querySelector(".h-at"); if (!w && e.closest(".h-over")) continue; if (!w) { e.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 80, easing: SOFT, fill: "backwards" }); continue; } const d = (w.top - top(e)) / scale; if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 480, easing: GO }); if (at.textContent !== w.at) roll(at, w.at, late + 60 + 34 * i++); }
  for (const [q, w] of [["h1", was.h1], [".h-head p", was.p]]) { const e = el.querySelector(q); if (e && e.textContent !== w) e.animate([{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: SOFT }); }
  /* what lies over it comes from below, and goes back there */
  const up = (e, back) => { const a = e.querySelector(".h-veil"), b = e.querySelector(".h-sheet"), dir = back ? "reverse" : "normal"; a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: back ? 220 : 260, easing: SOFT, direction: dir, fill: "both" }); return b.animate([{ transform: "translateY(calc(100% + 24px))" }, { transform: "none" }], { duration: back ? 260 : 460, easing: back ? "cubic-bezier(.4,0,.9,.6)" : GO, direction: dir, fill: "both" }).finished; };
  if (now && (!o0 || o0.k !== now.dataset.k)) up(now).then(() => now.getAnimations({ subtree: true }).forEach((a) => a.cancel()), () => 0);
  if (o0 && !now) { const g = o0.node; g.classList.add("is-off"); g.removeAttribute("data-k"); g.setAttribute("aria-hidden", "true"); g.inert = true; el.querySelector(".h-in").append(g); g.querySelector(".h-body").scrollTop = o0.y; up(g, true).then(() => g.remove(), () => g.remove()); }
};

return { draw, show, there, minute, today, pressed, lateBy, read, nowOf, callOf, clock, date: dateOf };
})();
