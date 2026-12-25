/* ===== helpers ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const f2 = (n) => +n.toFixed(2);
const clamp = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
/* every name a person typed goes through this before it meets the page */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isPhone = () => innerWidth <= 900;
const andList = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f’']/g, "").toLowerCase().trim();
const _cv = document.createElement("canvas").getContext("2d");
/* how wide a word is. Each is measured once, and all of them again when a font has arrived */
const wides = new Map(), textW = (s, px, w = 400, f = "Geist, system-ui, sans-serif") => { const k = `${w} ${px} ${f} ${s}`; let v = wides.get(k); if (v === undefined) { if (wides.size > 5000) wides.clear(); _cv.font = `${w} ${px}px ${f}`; wides.set(k, v = _cv.measureText(s).width); } return v; };
wides.at = 0; { const anew = () => { wides.clear(); wides.at++; }; document.fonts?.ready.then(anew); document.fonts?.addEventListener?.("loadingdone", anew); } // at: how often the letters have changed, for whoever keeps what came of these widths

/* movement is on only while the viewer wants it, and one call lands everything that is under way */
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let calm = mq.matches;
const setCalm = () => { calm = mq.matches; document.documentElement.classList.toggle("anim", !calm); };
setCalm(); mq.addEventListener("change", setCalm);
/* one clock for all three tools. new: what is new in its place. gone: what leaves an empty place. way: one thing that goes somewhere.
   far: the whole room, a sheet of paper, a chair at the other end of it. lit: a light that says here */
const EASE = "cubic-bezier(0.23,1,0.32,1)", TRAVEL = "cubic-bezier(0.32,0.72,0,1)", MS = { new: 120, gone: 70, way: 240, far: 320, lit: 600, lean: 620, home: 340 };
const anim = (el, frames, o) => el && !calm && el.animate ? el.animate(frames, { easing: EASE, fill: "backwards", ...o }) : null;
/* what is new is there in the first frame, and in its full light a moment later. 0: nothing stood in its place before */
const comeUp = (e, from = .6) => anim(e, [{ opacity: from }, {}], { duration: MS.new });
const midXY = (e) => { const r = e?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; };
/* the ring round what has the keyboard is only for people who are using the keyboard */
let keys = false;
/* a mouse leaves the keyboard on whatever it pressed, and nobody can see that. True until somebody moves it with the keyboard */
let handed = true;
addEventListener("keydown", (e) => { if (e.key !== "Escape") keys = true; }, true); /* Escape alone is no going about with the keys: whoever has a mouse in the hand presses it too */ addEventListener("pointerdown", () => { keys = false; handed = true; }, true); addEventListener("focusin", () => { handed = !keys; }, true);
const focusOn = (e, hand = !keys) => { if (hand && e && e === document.activeElement && !e.matches("input, textarea")) e.blur(); /* it has the keyboard already, and a key was pressed: only anew is it without the ring */ e?.focus({ preventScroll: true, focusVisible: !hand }); if (e) handed = hand; };
/* whatever is redrawn, the keyboard stays where it was: on the same thing, or on the one named */
const holdFocus = (root) => {
  const a = document.activeElement; if (!root || a === root || !root.contains(a)) return () => 0;
  const d = a.dataset, all = ["act", "k", "q", "h", "id"].filter((k) => d[k] != null).map((k) => `[data-${k}="${CSS.escape(d[k])}"]`).join(""), half = { less: "more", more: "less" }[d.act];
  /* the same button with all it carries, so one of a few stays the one they chose. Has the last chair gone, then the other half of that pair */
  const q = [d.pid && `[data-pid="${CSS.escape(d.pid)}"]`, d.act && all + ":not([disabled])", half && `[data-act="${half}"]:not([disabled])`, d.act && `[data-act="${d.act}"]:not([disabled])`].filter(Boolean);
  return (or) => { if (!a.isConnected) focusOn(q.map((s) => $(s, root)).find(Boolean) || $(or, root) || root); };
};
const land = () => { for (const a of document.getAnimations?.() || []) try { a.finish(); } catch { /* cannot be finished */ } };

/* ===== glyphs, 16px, stroke 1.5 ===== */
const GL = {
  home: `<path d="M3 7.5 8 3.5l5 4V13H9.5v-3h-3v3H3z"/>`,
  analytics: `<path d="M4 13V9M8 13V4M12 13V7"/>`,
  files: `<path d="M4.5 2.5h5l2.5 2.5v8.5h-7.5z"/><path d="M9.5 2.5V5H12"/>`,
  projects: `<path d="M2.5 4.5h4l1.2 1.3h5.8v7h-11z"/>`,
  tasks: `<rect x="3" y="3" width="10" height="10" rx="2"/><path d="m5.8 8 1.6 1.6 3-3.2"/>`,
  timeline: `<path d="M3 4.5h6M5 8h8M3 11.5h5"/>`,
  guests: `<circle cx="6" cy="6" r="2.2"/><path d="M2.5 13c.4-2.2 1.8-3.3 3.5-3.3s3.1 1.1 3.5 3.3"/><circle cx="11" cy="6.5" r="1.7"/><path d="M10.6 9.8c1.6 0 2.6 1 2.9 3"/>`,
  money: `<rect x="2.5" y="4" width="11" height="8.5" rx="1.6"/><path d="M2.5 6.8h11"/><circle cx="10.6" cy="9.6" r=".6"/>`,
  seating: `<circle cx="8" cy="8" r="2.6"/><circle cx="8" cy="2.6" r=".9"/><circle cx="8" cy="13.4" r=".9"/><circle cx="2.6" cy="8" r=".9"/><circle cx="13.4" cy="8" r=".9"/>`,
  settings: `<circle cx="8" cy="8" r="2"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M3.8 12.2l1.1-1.1M11.1 4.9l1.1-1.1"/>`,
  help: `<circle cx="8" cy="8" r="5.5"/><path d="M6.5 6.6c0-.9.7-1.5 1.5-1.5s1.5.6 1.5 1.4c0 1.1-1.5 1.2-1.5 2.3"/><circle cx="8" cy="10.9" r=".3"/>`,
  sun: `<circle cx="8" cy="8" r="2.4"/><path d="M8 2.2v1.3M8 12.5v1.3M2.2 8h1.3M12.5 8h1.3M3.9 3.9l.9.9M11.2 11.2l.9.9M3.9 12.1l.9-.9M11.2 4.8l.9-.9"/>`,
  search: `<circle cx="7" cy="7" r="4"/><path d="m10 10 3 3"/>`,
  grid: `<rect x="3" y="3" width="4" height="4" rx="1"/><rect x="9" y="3" width="4" height="4" rx="1"/><rect x="3" y="9" width="4" height="4" rx="1"/><rect x="9" y="9" width="4" height="4" rx="1"/>`,
  plus: `<path d="M8 3.5v9M3.5 8h9"/>`,
  minus: `<path d="M3.5 8h9"/>`,
  caret: `<path d="m5 6.5 3 3 3-3"/>`,
  menu: `<path d="M3 5h10M3 8h10M3 11h10"/>`,
  check: `<path d="m3.5 8.3 2.8 2.7 6.2-6.3"/>`,
  close: `<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>`,
  arrange: `<circle cx="5" cy="5" r="2.3"/><rect x="9" y="9" width="4.6" height="4.6" rx="1.2"/><path d="M10 5h3.4M11.7 3.3v3.4M5 9.6V13M3.3 11.3h3.4"/>`,
  round: `<circle cx="8" cy="8" r="4.6"/>`,
  long: `<rect x="2.4" y="5.6" width="11.2" height="4.8" rx="1.4"/>`,
  dance: `<rect x="3" y="3" width="10" height="10" rx="1.4"/><path d="M8 3v10M3 8h10"/>`,
  rotate: `<path d="M12.6 8A4.6 4.6 0 1 1 11 4.5"/><path d="M11.3 2.2v2.6H8.7"/>`,
  undo: `<path d="M5.6 3.2 2.8 6l2.8 2.8"/><path d="M3 6h6.2a3.6 3.6 0 0 1 0 7.2H6.4"/>`,
  redo: `<path d="M10.4 3.2 13.2 6l-2.8 2.8"/><path d="M13 6H6.8a3.6 3.6 0 0 0 0 7.2h2.8"/>`,
  edit: `<path d="m3.2 12.8.6-2.6 6.9-6.9a1.1 1.1 0 0 1 1.6 0l.4.4a1.1 1.1 0 0 1 0 1.6l-6.9 6.9z"/>`,
  down: `<path d="M8 3v7M5 7.4 8 10.4l3-3M3.4 13h9.2"/>`,
  copy: `<rect x="5.6" y="5.6" width="7.4" height="7.4" rx="1.6"/><path d="M10.4 5.4V4.2A1.4 1.4 0 0 0 9 2.8H4.4A1.4 1.4 0 0 0 3 4.2V9a1.4 1.4 0 0 0 1.4 1.4h1"/>`,
  back: `<path d="M9.6 3.8 5.4 8l4.2 4.2"/>`,
  again: `<path d="M3.4 8a4.6 4.6 0 1 0 1.6-3.5"/><path d="M4.7 2.2v2.6h2.6"/>`,
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GL[k]}</svg>`;
const diaMk = `<svg class="mk" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .6 9.4 5 5 9.4.6 5z"/></svg>`;

/* ===== the people =====
   They come from the guest list. Everything here reads these five, and only sit() in store.js fills them, in place, whenever the list or the room is another one:
     P       everybody who may sit down: { id, n: what they are called on a card, full, last, of: whose side, child, diet, al: allergy, needs, veg, nr: hasn't replied, guest: a plus-one with no name yet, m and s: n in the middle of a sentence, and what is theirs. It is only something else for the two of them while nobody has said their names: "One of you", "one of you", "your" }
     HH      the lines on the list to seat: { name, short, people, whole }. whole: the family, when each of them has a line of their own
     GROUP   who came together. They are drawn joined up, they are kept together when a table goes, and when one of them is moved the others can follow
     COUPLE  the two of them.    APART  who is kept apart from whom, [[a, b], ...] */
const P = {}, HH = {}, GROUP = new Map(), COUPLE = []; let APART = [], WEDDAY = "", DATE = "", PLACE = "", DAY1 = null; // WEDDAY: "Saturday 3 October". DATE: the same and the year. PLACE. Each of them is "" for as long as there is none. DAY1: the day as the guest list has it
/* what an allergy is called: on its own, and in a sentence. Three have their own words, the rest are in the words of whoever wrote them down */
const own1 = (o = {}) => Object.assign(Object.create(null), o); // nothing in it but what is put there: somebody may type "constructor"
const KNOWN = own1({ coeliac: ["Coeliac", "is coeliac"], nuts: ["Nut allergy", "has a nut allergy"], shellfish: ["Shellfish allergy", "has a shellfish allergy"] });
/* a guest may write 120 letters about it. On the screen there are a few words of it, "Tree nuts, peanuts and more", and on the kitchen list all of it (IN_FULL) */
const few = (t) => { if (t.length < 29) return t; let s = ""; for (const w of t.split(/, (?:and |or )?| and | or /)) { if (s.length + w.length > 22) break; s += (s && ", ") + w; } return s && s + " and more"; };
const ALLERGY = own1(), HAS = own1(), IN_FULL = own1(), allergy = (a) => { if (!a) return null; if (!ALLERGY[a]) { const k = KNOWN[a.toLowerCase()], f = few(a); [ALLERGY[a], HAS[a]] = k || (f ? [cap1(f), `can't have ${f}`] : ["Allergy", "has an allergy"]); IN_FULL[a] = k ? k[0] : cap1(a); } return a; };

/* a household can be seated one guest at a time */
const partsOf = (h) => HH[h].people.map((id) => { const k = h + ":" + id; HH[k] = { name: P[id].full, short: P[id].n, people: [id], whole: h }; return k; });
const names = (ids) => ids.map((id) => P[id].n);
const full = (id) => P[id].full;
/* the rest of a household that is being seated separately */
const others = (h) => HH[h].whole ? HH[HH[h].whole].people.filter((id) => id !== HH[h].people[0]) : [];
/* what somebody needs on the day, as it is written in the guest list. And the same in as few words as go under a name: "A seat near the door" is "Near the door" there, "Room for a walking frame" is "Walking frame" */
const low1 = (s) => /^([A-Z][a-z]|A )/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s, needWords = (p) => (p.needs || "").trim().replace(/[.,;]+$/, "");
/* somebody without an invitation isn't keeping anybody waiting: it is said the same on the card, at the chairs and in the lists */
const unanswered = (p) => p.un ? "Not invited yet" : "No reply yet";
const shortNeed = (p) => farOff(p) ? needSaid(p) : cap1(needWords(p).replace(/^((a|the) (seat|place)|room for|space for)\s+(?=\S)/i, "").replace(/^(a|an|the)\s+(?=\S)/i, ""));
/* A wish for the door is kept at the two tables nearest to it. Anywhere else it is said as a wish, or it would read as if it were done. Only when the door is all they ask for: anything more stays as it was written */
const ONLYDOOR = /^(?:an? |the )?(?:(?:seat|place|chair|table) )?(?:near|nearer|close|closer|next|by|beside)(?: to)? the door$/i, doorOrder = () => [...S.tables].sort((a, b) => toDoor(a) - toDoor(b));
const farOff = (p) => { const t = p.needs && ONLYDOOR.test(needWords(p)) && tableOf(p.id); return !!t && !(S.house && !S.house.doors.length) && !doorOrder().slice(0, 2).includes(t); };
const needSaid = (p) => farOff(p) ? "Wants to be near the door" : cap1(needWords(p)), needOf = (p) => farOff(p) ? `${p.n} wants to be near the door` : `${p.n}: ${low1(needWords(p))}`;
/* the table nearest to the door that has a chair, when it is nearer than theirs, and what to say about it */
const doorTable = (id) => { const at = tableOf(id), t = doorOrder().find((x) => x.id !== "top" && x !== at && free(x)); return at && t && toDoor(t) < toDoor(at) ? t : null; };
const doorText = (t) => doorOrder().find((x) => x.id !== "top") === t ? `${cap1(inText(t))} is nearest and has ${plural(free(t), "free chair")}.` : `${cap1(inText(t))} is the nearest with a free chair.`;
/* The words under a name at a table: an allergy, what they need, what they eat, or that they haven't replied. What has no room is left out whole, and the pointer shows all there is. They are at most 130 wide. A wish that isn't kept yet has the same words wherever it stands, and on one line it gets the width they take
   most: how much room there is. half: it may take two lines, each no wider than this */
const WISH = 156, underName = (p, most = WISH, half = 0) => {
  if (p.al) return ALLERGY[p.al]; const n = p.needs ? shortNeed(p) : "", px = subSize(), fits = (s, wide) => textW(s, px) <= Math.min(most, wide) || half && halves(s, px).every((x) => textW(x, px) <= half), both = n && p.veg && `Vegetarian, ${low1(n)}`;
  return both && fits(both, 130) ? both : n && fits(n, farOff(p) ? WISH : 130) ? n : p.veg ? "Vegetarian" : p.nr ? unanswered(p) : "";
};
const allOf = (p) => [p.al && ALLERGY[p.al], p.veg ? "Vegetarian" : p.diet && cap1(p.diet), p.needs && needSaid(p)].filter(Boolean).map((s, i) => i ? low1(s) : s).join(", ");
const needList = (ids) => {
  const l = ids.filter((id) => P[id].al).map((id) => ids.length === 1 ? ALLERGY[P[id].al] : `${P[id].n} ${HAS[P[id].al]}`);
  const v = ids.filter((id) => P[id].veg), other = ids.filter((id) => P[id].diet && !P[id].veg);
  if (v.length) l.push(ids.length === 1 ? "Vegetarian" : v.length === ids.length ? "All vegetarian" : `${andList(names(v))} ${v.length > 1 ? "are" : "is"} vegetarian`);
  for (const d of new Set(other.map((id) => P[id].diet))) { const q = other.filter((id) => P[id].diet === d); l.push(ids.length === 1 ? cap1(d) : `${andList(names(q))} ${q.length > 1 ? "are" : "is"} ${d}`); }
  for (const id of ids) if (P[id].needs) l.push(ids.length === 1 ? needSaid(P[id]) : needOf(P[id]));
  return l.map((s) => s + ".");
};
const needs = (ids) => needList(ids).join(" ");
/* whoever is looked at: one guest, or the ones of a family who were asked for together. S.two counts as long as S.hi is the first of them */
const lookedAt = () => !S.hi ? [] : S.two?.length > 1 && S.two[0] === S.hi && S.two.every((id) => P[id] && tableOf(id) && tableOf(id) === tableOf(S.hi)) ? S.two : [S.hi], houseOf = (pid) => Object.keys(HH).find((h) => !HH[h].whole && HH[h].people.includes(pid));
/* a finger taps, a mouse clicks */
const press1 = () => isPhone() || matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";
/* What they said: "Said yes.", "Both said yes.", "All said yes." Their names stand right over it, so they are only said again where one has answered and another hasn't */
/* the same for a row in a list, where nobody stands beside whom it could be about: only what is still open */
const openText = (h) => { const ids = HH[h].people, no = ids.filter((id) => P[id].nr); return !no.length ? "" : no.length < ids.length ? `${andList(names(no))} ${no.length > 1 ? "haven't" : "hasn't"} replied yet` : no.every((id) => P[id].un) ? "Not invited yet" : "No reply yet"; };
const subText = (h, room = Infinity) => {
  const kin = kinOf(h), ids = HH[h].people, yes = ids.filter((id) => !P[id].nr), no = ids.filter((id) => P[id].nr);
  const open = `${andList(names(no))} ${no.length > 1 ? "haven't" : "hasn't"} replied yet.`, said = !no.length ? `${{ 1: "Said", 2: "Both said" }[ids.length] || "All said"} yes.` : yes.length ? `${andList(names(yes))} said yes. ${open}` : no.every((id) => P[id].un) ? "Not invited yet." : "No reply yet.";
  // on the card it is one line, or the table under it would move. What somebody needs goes before that all of them have said yes, and what has no room stands at their chair
  const l = needList(ids), all = [said, ...l], of = kin.length ? [`With ${kin.length > 3 ? `${P[kin[0]].n} and ${kin.length - 1} others` : andList(names(kin))}.`] : [];
  const ways = [[...of, ...all], all, ...(no.length ? [[said], ...(yes.length ? [[open], [`${yes.length} of ${ids.length} said yes.`]] : [])] : [...l.map((_, i) => l.slice(0, l.length - i)), [said]])].map((w) => w.join(" "));
  return ways.find((s) => textW(s, 15) <= room) || ways.at(-1);
};

/* ===== the room, in its own units ===== */
const RW0 = 1580, RH0 = 760;
let RW = RW0, RH = RH0; // it gets bigger when a wedding needs more tables than it holds
const LAYOUTS = {
  rounds: {
    label: "Rounds and a top table", dance: { x: 790, y: 432, w: 270, h: 240 },
    at: { top: [790, 116, "long", 1], hazel: [204, 186], birch: [484, 326], rowan: [1096, 326], ash: [1376, 186], alder: [204, 470], oak: [484, 610], elm: [1096, 610], yew: [1376, 470] },
  },
  long: {
    label: "Long tables", dance: { x: 790, y: 432, w: 270, h: 240 },
    at: { top: [790, 92, "long", 1], hazel: [204, 298, "long", 2, 270], birch: [490, 298, "long", 2, 270], rowan: [1090, 298, "long", 2, 270], ash: [1376, 298, "long", 2, 270], alder: [204, 596, "long", 2, 270], oak: [490, 572, "long", 2, 270], elm: [1090, 572, "long", 2, 270], yew: [1376, 572, "long", 2, 270] },
  },
  only: {
    label: "Rounds only", dance: { x: 790, y: 396, w: 360, h: 200 },
    at: { top: [790, 150], hazel: [196, 296], birch: [456, 176], alder: [196, 552], oak: [476, 612], rowan: [1124, 176], ash: [1384, 296], yew: [1384, 552], elm: [1104, 612] },
  },
};

/* ===== the plan: the one place every screen reads from ===== */
const S = {
  tables: [], queue: [], offer: {}, by: false, not: false, two: null,
  mine: {}, did: [], print: { nr: false }, dance: { on: true }, layout: "rounds",
  view: "seat", look: null, hi: null, carry: null, find: "", note: null, pick: null, want: null,
  open: null, renaming: false, arrange: false, sel: null, going: null, show: "", just: null,
  doc: "sign", style: "table", every: false,
  house: null, passed: false, // the venue's own room, when they have taken it, and whether they have said no to all of them. See venue.js
};
const T = (id) => S.tables.find((t) => t.id === id);
/* a round table holds 14 at most; a long one 20, or 12 with one side, or 11 when it stands along the short way */
/* a long table with people on both sides stands up the room, so everybody's name is beside them. A phone turns the room a quarter
   round, and there it lies flat. Of the two ways round it can stand, the one that moves people least on this screen: a ring of chairs
   opens into two rows, and nobody crosses their own table */
const stand = () => isPhone() && innerHeight > innerWidth ? 270 : 90;
const MAXC = (t, shape = t.shape, rot = t.rot) => shape === "round" ? 14 : Math.max(t.sides === 1 ? (rot % 180 ? 11 : 12) : 20, t.of != null ? t.cap : 0); // a venue's own long table may have more
const taken = (t) => t.seats.filter(Boolean).length;
const free = (t) => t.cap - taken(t);
const trimTo = (t, max) => { while (t.cap > max && t.seats.includes(null)) { t.seats.splice(t.seats.lastIndexOf(null), 1); t.cap--; } };
/* the places in a layout, for any number of tables. The drawn ones for the tables it was drawn for; for more, rows on both sides of
   the dance floor, in a room as big as that takes. Every other column stands half a step up or down, so nobody's name faces a name */
const placesFor = (key) => {
  const L = LAYOUTS[key], rest = S.tables.filter((t) => t.id !== "top"), n = rest.length, long = key === "long", at = {};
  const long1 = (t) => longLen({ ...t, shape: "long", sides: 2 }), most1 = long ? Math.max(0, ...rest.map(long1)) : 0;
  if (rest.every((t) => L.at[t.id]) && most1 <= 248) return { at: L.at, w: RW0, h: RH0, dance: L.dance };
  // long: how far from the head of one table to the head of the one below it, with its name between them
  const cw = long ? 250 : 190, rh = long ? most1 + 50 : 196, y0 = long ? 198 + most1 / 2 : 270, foot = long ? 34 + most1 / 2 : 98, d = L.dance;
  let w, h, c, most; for (let k = 0; k < 9; k++) { w = RW0 + 392 * Math.ceil(k / 2); h = RH0 + 190 * Math.floor(k / 2); c = Math.max(1, Math.floor(((w - d.w) / 2 - 50) / cw)); most = Math.floor((h - foot - y0) / rh) + 1; if (2 * c * most >= n) break; }
  const side = (w - d.w) / 2 - 50, r = Math.min(most, Math.ceil(n / (2 * c))), xs = Array.from({ length: 2 * c }, (_, i) => i < c ? 15 + side * (i + .5) / c : w - 15 - side * (2 * c - i - .5) / c), step = r > 1 ? Math.min(long ? rh + 24 : 284, (h - foot - y0) / (r - 1)) : 0, first = (y0 + h - foot) / 2 - step * (r - 1) / 2,
    // counted from the dance floor out: the first column stands low, the next one high
    lift = (x) => { const i = xs.indexOf(x), e = i < c ? c - 1 - i : i - c; return e % 2 ? long ? -24 : -Math.min(140, step / 2 || 140) : 0; };
  // the last row fills from the middle of the room out, so it is never all on one side
  const spots = rest.map((_, i) => { const row = Math.floor(i / (2 * c)), m = Math.min(2 * c, n - row * 2 * c), use = m === 2 * c ? xs : [...xs].sort((a, b) => Math.abs(a - w / 2) - Math.abs(b - w / 2) || a - b).slice(0, m).sort((a, b) => a - b); const x = use[i % (2 * c)]; return [x, first + row * step + lift(x)]; });
  /* each table gets the nearest of these places, as it stands from the middle of the room. The order of the list is where it begins, and two of them change places as long as that makes their ways shorter. So everybody stays on their side, and nobody goes through anybody */
  const way = (t, [x, y]) => Math.hypot(t.x - RW / 2 - x + w / 2, t.y - RH / 2 - y + h / 2), own = rest.map((_, i) => i); for (let on = true, k = 0; on && k < 60; k++) { on = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = spots[own[i]], b = spots[own[j]]; if (way(rest[i], b) + way(rest[j], a) < way(rest[i], a) + way(rest[j], b) - .5) { [own[i], own[j]] = [own[j], own[i]]; on = true; } } }
  rest.forEach((t, i) => { const [x, y] = spots[own[i]]; at[t.id] = [Math.round(x), Math.round(y - (long ? (most1 - long1(t)) / 2 : 0)), ...(long ? ["long", 2, 270] : [])]; });
  const p = L.at.top; if (p) at.top = [w / 2, p[1], ...p.slice(2)];
  return { at, w, h, dance: { ...d, x: w / 2, y: Math.round(d.y + (h - RH0) / 2) } };
};
/* a table with more people than a shape can hold stays long; the ids of those are returned */
const applyLayout = (key) => {
  const L = placesFor(key), kept = [];
  S.layout = key; RW = L.w; RH = L.h;
  S.dance = { ...L.dance, on: S.dance.on };
  for (const t of S.tables) {
    const a = L.at[t.id];
    if (!a) continue;
    const shape = a[2] || "round", sides = a[3] || 2;
    [t.x, t.y] = a; t.rot = a[4] ? stand() : 0; t.sides = sides;
    if (taken(t) > MAXC({ ...t, sides }, shape, 0)) { kept.push(t.id); t.shape = "long"; t.sides = 2; t.rot = stand(); } else { t.shape = shape; trimTo(t, MAXC(t)); }
  }
  return kept;
};

const groupOf = (id) => GROUP.get(id) || null;
const together = (a, b) => !!a && !!b && a !== b && !!GROUP.get(a)?.includes(b);

/* the name inside a sentence */
const inText = (t) => t.name === "Top table" ? "the top table" : t.name;
const placed = () => S.tables.flatMap((t) => t.seats.filter(Boolean).map((id) => ({ p: P[id], t })));
const tableOf = (pid) => S.tables.find((t) => t.seats.includes(pid)) || null;
const counts = () => {
  /* left: said yes and has no chair. waiting: hasn't replied, with a chair or without. open: everybody without a chair, whatever they said */
  const all = placed(), seated = all.filter((o) => !o.p.nr).length, loose = S.queue.flatMap((h) => HH[h].people), left = loose.filter((id) => !P[id].nr).length, open = loose.length;
  if (isPast()) return { seated, left: 0, open: 0, coming: seated, waiting: 0, placed: all.length, everyone: all.length, past: true };
  return { seated, left, open, coming: seated + left, waiting: all.length - seated + open - left, placed: all.length, everyone: all.length + open };
};
const nowHH = () => HH[S.queue[0]];

/* two seats are neighbours when nothing sits between them */
const perSide = (t) => t.shape === "long" && t.sides === 2 ? Math.ceil(t.cap / 2) : t.cap;
const nextSeat = (t, i, d = 1) => {
  if (t.shape === "round") return (i + d + t.cap) % t.cap;
  const p = perSide(t), j = i + d;
  return j >= 0 && j < t.cap && Math.floor(j / p) === Math.floor(i / p) ? j : null;
};
const beside = (t, a, b) => nextSeat(t, a) === b || nextSeat(t, a, -1) === b;
/* who somebody is sitting beside, for a sentence: "beside Dermot and Clodagh" */
const nextTo = (pid) => { const t = tableOf(pid), i = t ? t.seats.indexOf(pid) : -1; return t ? [...new Set([nextSeat(t, i, -1), nextSeat(t, i)])].filter((j) => j != null && j !== i && t.seats[j]).map((j) => t.seats[j]) : []; };
/* own: only the one they came with, when that is one of the two */
const besideNow = (pid, own) => { const l = nextTo(pid), k = own ? l.filter((id) => groupOf(pid)?.includes(id)) : []; return l.length ? `beside ${andList(names(k.length ? k : l))}` : ""; };
const freeSeats = (t) => t.seats.map((s, i) => s ? -1 : i).filter((i) => i >= 0);
/* n free seats at a table, as close together as it allows: side by side first, beside somebody rather than alone. ids: who they are for. Then nobody is put beside somebody they are kept apart from, and where there is no
   other way it says so (rubs) */
const seatsFor = (t, n, ids = []) => {
  const fr = new Set(freeSeats(t));
  if (fr.size < n) return { seats: [], together: false };
  let best = null, bad = null;
  const way = (seats, together) => { for (const l of ids.length ? [seats, [...seats].reverse()] : [seats]) if (!rubs(t, ids, l)) return { seats: l, together }; bad ||= { seats, together, rubs: true }; return null; };
  for (const a of fr) {
    const run = [a];
    while (run.length < n) { const j = nextSeat(t, run[run.length - 1]); if (j == null || !fr.has(j) || run.includes(j)) break; run.push(j); }
    if (run.length < n) continue;
    const l = nextSeat(t, a, -1), r = nextSeat(t, run[n - 1]), near = (l != null && !!t.seats[l]) + (r != null && !!t.seats[r]);
    if (best && near <= best.near) continue; const w = way(run, true); if (w) best = { ...w, near };
  }
  if (best) return best;
  // a long table: face to face counts as together
  if (t.shape === "long" && t.sides === 2) {
    const p = perSide(t), c = Math.ceil(n / 2);
    for (let i = 0; i + c <= p; i++) { const b = []; for (let k = 0; k < c; k++) b.push(i + k, t.cap - 1 - i - k); const w = b.every((s, k) => fr.has(s) && (k % 2 === 0 || s >= p)) && way(b.slice(0, n), true); if (w) return w; }
  }
  // no run is long enough: the shortest stretch of the table with n free seats in it
  const l = [...fr], c = t.cap, all = l.map((a, i) => { const g = Array.from({ length: n }, (_, k) => l[(i + k) % l.length]); return { g, span: t.shape === "round" || t.sides === 2 || g[n - 1] >= a ? (g[n - 1] - a + c) % c : 1e9 }; }).sort((a, b) => a.span - b.span);
  for (const { g } of all) { const w = way(g, false); if (w) return w; }
  return bad;
};
/* who people are to the couple. A guest list does not have to say, so nothing here needs it to */
const crowd = (ids) => { const g = ids.length ? P[ids[0]].of : ""; return g && ids.every((id) => P[id].of === g) ? g : ""; };
/* what most of a table has in common */
const kindOf = (t) => { const l = t.seats.filter(Boolean), n = own1(); for (const id of l) if (P[id].of) n[P[id].of] = (n[P[id].of] || 0) + 1; const [g, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || []; return g && l.length > 1 && k * 2 > l.length ? { g, all: k === l.length } : null; };
/* how much of a table is from the same crowd as these people */
const alike = (t, ids) => { const g = crowd(ids), l = t.seats.filter(Boolean); return g && l.length ? l.filter((id) => P[id].of === g).length / l.length : 0; };
const fits = (t, h = S.queue[0]) => !!t && !!h && free(t) >= HH[h].people.length;
/* the ones they came with who have a chair already: the others of a family, when one more can come after all. Whoever is seated separately wants to be asked about alone */
const kinOf = (h) => HH[h].whole ? [] : (groupOf(HH[h].people[0]) || []).filter((id) => !HH[h].people.includes(id) && tableOf(id));
/* the family on the card was taken up from this table, and the chairs they had are still free: they are being moved, and can stay there after all */
const movedFrom = () => { const h = S.queue[0], t = h && !S.look && !S.carry && S.had?.h === h && T(S.had.id); return t && S.had.seats.length === HH[h].people.length && S.had.seats.every((i) => i < t.cap && !t.seats[i]) ? t : null; };
/* the tables that could take a household, best first: with those they came with, and last where one of them would be beside somebody they are kept apart from. The top table is only ever the couple's own idea */
/* "a seat near the door" can be kept here, for the door is in the room: whose wish it is, and how far a table is from it */
const wantsDoor = (ids) => ids.find((id) => /\bdoor\b/i.test(P[id].needs || "") && !/\b(away|far|not|draughty?)\b/i.test(P[id].needs)) || null;
const toDoor = (t) => S.house ? Math.min(9999, ...S.house.doors.map((d) => Math.round(Math.hypot(t.x - d.x, t.y - d.y)))) : Math.round(Math.hypot(t.x - RW / 2, t.y - RH));
const choicesFor = (h = S.queue[0]) => !h ? [] : S.tables.filter((t) => t.id !== "top" && fits(t, h))
  .map((t, i) => { const door = wantsDoor(HH[h].people) ? toDoor(t) : 0; const w = seatsFor(t, HH[h].people.length, HH[h].people), kin = kinOf(h); return { t, i, ok: w.rubs ? 0 : 1, kin: kin.some((id) => t.seats.includes(id)) ? 1 : 0, tog: w.together ? 1 : 0, door, like: alike(t, HH[h].people), fr: free(t) }; })
  .sort((a, b) => b.ok - a.ok || b.kin - a.kin || b.tog - a.tog || a.door - b.door || b.like - a.like || b.fr - a.fr || a.i - b.i).map((x) => x.t);
/* the table of the ones they came with, when all it lacks is chairs. It is suggested before any other, and drawn as it would be with them: a copy, for the room gets the chairs only when they sit down */
const kinTable = (h = S.queue[0]) => { const n = h && HH[h].people.length, t = h && tableOf(kinOf(h)[0]); return t && t.id !== "top" && free(t) < n && taken(t) + n <= MAXC(t) ? t : null; };
const moreTable = (h = S.queue[0]) => { const t = kinTable(h), o = t && T(S.offer[h]); if (!t || (o && o !== t && fits(o, h))) return null; const plus = HH[h].people.length - free(t); return { ...t, plus, cap: t.cap + plus, seats: [...t.seats, ...Array(plus).fill(null)] }; };
const morePlus = (t) => t.plus > 1 ? plural(t.plus, "more chair") : `${[8, 11, 18].includes(t.cap) ? "an" : "a"} ${t.cap}th chair`;
/* the table with room that is suggested for them now. None while it is the one that gets a chair more */
const offerTable = (h = S.queue[0]) => { if (!h || moreTable(h)) return null; const t = T(S.offer[h]); return t && fits(t, h) ? t : choicesFor(h)[0] || null; };
const upTable = (h) => moreTable(h) || offerTable(h), isUp = (t) => upTable()?.id === t.id;
/* The table that is suggested for them, whichever one is on the card: that of the ones they came with, or the best with room. nextBest: whoever has just been taken up from the best, or is seated apart from the others of their family who sit there, had the one after it suggested */
const nextBest = new Map(), firstUp = (h = S.queue[0]) => !h ? null : kinTable(h) || [T(nextBest.get(h))].find((t) => fits(t, h)) || choicesFor(h)[0] || null;
/* the same one while another is being tried. It is marked in the room, so nobody has to remember which it was. Null as long as it is the one on the card */
const passedBy = () => { const t = S.carry || S.look ? null : firstUp(); return t && !isUp(t) ? t : null; };
/* the free chairs side by side that take in the one somebody pressed */
const runWith = (t, n, i) => {
  for (let k = 0; k < n; k++) { let a = i; for (let m = 0; m < k && a != null; m++) a = nextSeat(t, a, -1); const run = []; for (let j = a; j != null && run.length < n && !t.seats[j] && !run.includes(j); j = nextSeat(t, j)) run.push(j); if (run.length === n) return run; }
  return null;
};
/* the free chairs of a table, nearest to one of them first */
const nearest = (t, i) => { const c = chairs(t), far = (j) => Math.hypot(c[j][0] - c[i][0], c[j][1] - c[i][1]); return freeSeats(t).filter((j) => j !== i).sort((a, b) => far(a) - far(b)); };
/* they sat at this table until somebody took them away from it: then these are the chairs they had, for as long as all of them are free and no other one was chosen */
const backAt = (t, h = S.queue[0]) => !!t && !!S.had && S.had.h === h && S.had.id === t.id && S.pick?.h !== h && S.had.seats.length === HH[h]?.people.length && S.had.seats.every((i) => i < t.cap && !t.seats[i]);
/* and no other table has room for them: that is said, or it looks as if they had been put back by themselves */
const onlyBack = (t, h = S.queue[0]) => {
  if (!backAt(t, h) || choicesFor(h).some((x) => x !== t)) return ""; const n = HH[h].people.length, l = S.tables.filter((x) => x !== t && x.id !== "top"), m = Math.max(0, ...l.map(free)), at = l.find((x) => free(x) === m);
  return `No other table has ${n > 1 ? `${n} free chairs` : "a free chair"}${m ? `. The most is ${m}, at ${inText(at)}` : ""}`;
};
/* where they would sit: the chair somebody chose for them, or the best there is */
const offerPlan = (t = offerTable(), h = S.queue[0]) => {
  if (!t || !h) return { seats: [], together: false }; if (backAt(t, h)) return { seats: S.had.seats, together: S.had.together };
  const n = HH[h].people.length, p = S.pick;
  if (!p || p.h !== h || p.id !== t.id || !(p.i < t.cap) || t.seats[p.i]) return seatsFor(t, n, HH[h].people);
  const run = runWith(t, n, p.i); return run ? { seats: run, together: true } : { seats: [p.i, ...nearest(t, p.i)].slice(0, n), together: false };
};
const offerSeats = (t, h) => offerPlan(t, h).seats;

/* two who are kept apart and sit side by side at this table, or null */
const clash = (t) => APART.find(([x, y]) => { const a = t.seats.indexOf(x), b = t.seats.indexOf(y); return a >= 0 && b >= 0 && beside(t, a, b); }) || null;
const clashAt = () => S.tables.find((t) => clash(t)) || null;
const apartText = () => { const t = clashAt(), c = t && clash(t); return t ? `${P[c[0]].n} and ${P[c[1]].m} are side by side at ${inText(t)}.` : ""; };
/* why that is worth a word, and the way to where they said so: on the first one's own lines in Guests */
const keptApart = (t) => { const c = t && clash(t); return !c ? "" : NEXT.guests ? `<button class="link" data-act="to" data-part="guests" data-id="${c[0]}" data-own>You said they shouldn't be.</button>` : "You said they shouldn't be."; };
/* would one of these get a chair beside somebody they are kept apart from? */
const rubs = (t, ids, seats) => APART.some(([x, y]) => { if (!ids.includes(x) && !ids.includes(y)) return false; const at = (id) => ids.includes(id) ? seats[ids.indexOf(id)] : t.seats.indexOf(id), a = at(x), b = at(y); return a >= 0 && b >= 0 && beside(t, a, b); });

/* kept, not replied, suggested, free */
const seatState = (t, i, off) => t.seats[i] ? (P[t.seats[i]].nr ? "n" : "k") : off.includes(i) ? "s" : "f";

/* find somebody, or everybody with a need */
const TOPICS = [
  [/^(allerg|coeliac|nut|shellfish)/, (p, q) => p.al && (q.startsWith("allerg") || plain(ALLERGY[p.al]).startsWith(q.slice(0, 4))), (p) => ALLERGY[p.al]],
  [/^veg/, (p) => p.veg, () => "Vegetarian"],
  [/^(no repl|not repl|reply|waiting)/, (p) => p.nr, () => "No reply yet"],
  [/^plus/, (p) => p.guest, () => "No name yet"],
  [/^(on the|needs)/, (p) => p.needs, (p) => needSaid(p)],
];
const findGuests = (raw) => {
  const q = plain(raw); if (!q) return [];
  const word = q.length > 2 && ["allergy", "allergies", "coeliac", "shellfish", "nut", "nuts", "vegetarian", "no reply", "not replied", "on the day"].find((w) => w.startsWith(q)) || q, topic = q.length > 2 && TOPICS.find(([re]) => re.test(word));
  const all = [...S.tables.flatMap((t) => t.seats.map((id, i) => id && { p: P[id], t, i }).filter(Boolean)), ...S.queue.flatMap((h) => HH[h].people.map((id) => ({ p: P[id], t: null, h })))];
  const l = all.filter((o) => plain(o.p.n).split(/[\s-]/).some((w) => w.startsWith(q)) || plain(full(o.p.id)).startsWith(q) || (o.p.last && plain(o.p.last).startsWith(q)));
  // Tom before Tomasz
  const whole = (o) => plain(o.p.n) === q || plain(full(o.p.id)) === q; l.sort((a, b) => whole(b) - whole(a));
  if (topic) all.filter((o) => topic[1](o.p, word) && !l.includes(o)).forEach((o) => l.push({ ...o, why: topic[2](o.p) }));
  if (q.length > 2) all.filter((o) => o.p.needs && ` ${plain(o.p.needs)}`.includes(" " + q) && !l.some((x) => x.p === o.p)).forEach((o) => l.push({ ...o, why: needSaid(o.p) }));
  // everybody from one side, or from work: when enough of it is typed that it cannot be the start of a name
  if (q.length > 3) all.filter((o) => { const g = plain(o.p.of || ""); return g.startsWith(q) && q.length >= Math.min(5, g.split(" ")[0].length) && !l.some((x) => x.p === o.p); }).forEach((o) => l.push({ ...o, why: cap1(o.p.of) }));
  return l;
};
