/* ===== what happened, and how to take it back =====
   One wedding and one list of steps for all three tools, and both live outside of this one (core/store.js). This is Seating's side of it.
   remember("Orla and Tom at Rowan") goes in front of every change to the plan, and the save() behind it closes the step. Each of them is a step of its own, also when a table that was nudged with the arrow keys comes to rest and a
   button is pressed in the same moment. A press that takes two and is one to them joins them itself, see seatAt in print.js.
   What is worked on here (S.tables, S.queue and the rest) is a copy, because Seating writes in it as it goes along. The wedding gets a copy of that. sit() is the way back: the list and the room as they are
   now, into everything that is read here. history and future are the steps of all three, with their words: { label: what it is called after "Undone:", said: the sentence it was done with, part } */
const { Couple, clean } = CORE; // how the two of them, the wedding and the day are called, whatever is known of them. clean(): words as Guests takes them, cut without cutting a sign in half
const D = CORE.seating({ document, listen: addEventListener });
const history = [], future = []; let known = 0; // known: how many of the steps in history are in the wedding already
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/* The day is over, as in Guests (isOver in guests/model.js). Then the room and the sign are a memory: nobody is next up and nothing asks for a chair or an answer. Whoever was still to seat stays in what is saved (S.kept), and is there again if the day is moved */
const isPast = () => { const { day, today } = D.S.day; return !!day && today > day; };
const roomNow = () => ({ tables: S.tables.map(({ grew, ...t }) => t), queue: [...(S.kept || []), ...S.queue], offer: S.offer, mine: S.mine, did: S.did, dance: S.dance, layout: S.layout, print: S.print, every: S.every, w: RW, h: RH, freed: D.room.freed, ...(S.house && { house: S.house }), ...(S.passed && { passed: true }) });
const snap = () => JSON.stringify(roomNow());
const restore = (s) => {
  const o = JSON.parse(s);
  const up = S.offer; S.tables = o.tables; S.kept = isPast() ? o.queue : []; S.queue = isPast() ? [] : o.queue; S.offer = o.offer; S.mine = o.mine; S.did = o.did; S.dance = o.dance; S.layout = o.layout; S.print = o.print;
  RW = o.w || RW0; RH = o.h || RH0; S.house = o.house || null; S.passed = !!o.passed;
  /* nextBest goes with it: a table on the card that they didn't go on to themselves is the one that was suggested to them. S.mine is true for one they have tried, false for one they have leafed to, and not there for this one */
  for (const h of [...nextBest.keys()]) if (S.offer[h] !== up[h]) nextBest.delete(h); for (const h in S.offer) if (!(h in S.mine)) nextBest.set(h, S.offer[h]);
  S.carry = S.going = S.pick = S.had = S.want = null; S.hi = null; S.renaming = false; S.show = "";
  if (S.look && !T(S.look)) S.look = null;
  if (S.open && !T(S.open)) S.open = null;
  if (S.sel && !(S.sel === "dance" ? S.dance.on : T(S.sel))) S.sel = null;
};
/* the list as it is now. listRev goes up when the people or the day are others than before: then the sign, the prints and the names in the room are made again */
let listRev = 0, list0 = null, day0 = null;
const list = () => {
  const V = D.S;
  if (V.people !== list0 || V.day !== day0) { listRev++; list0 = V.people; day0 = DAY1 = V.day; const d = V.day.day && new Date(V.day.day + "T00:00:00Z"); WEDDAY = d ? `${WEEK[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}` : ""; DATE = d ? `${WEDDAY} ${d.getUTCFullYear()}` : ""; PLACE = V.day.place || ""; }
  for (const id in P) if (!V.P[id]) delete P[id]; for (const [id, p] of Object.entries(V.P)) Object.assign(P[id] ||= {}, p, { al: allergy(p.al), veg: p.diet === "vegetarian", m: p.n, s: `${p.n}'s` });
  for (const h in HH) delete HH[h]; for (const [h, x] of Object.entries(V.HH)) HH[h] = { ...x };
  GROUP.clear(); for (const l of V.groups) for (const id of l) GROUP.set(id, l); COUPLE.length = 0; COUPLE.push(...V.groups[0]); if (!Couple.apart(DAY1)) for (const id of COUPLE) Object.assign(P[id], { m: "one of you", s: "your" }); APART = V.apart; S.names = listRev; // the room and the small sign on the card are drawn again when this one is another
};
/* and the room with it. Whatever they were in the middle of is over */
const there = () => JSON.stringify({ ...D.S.room, queue: D.S.queue, did: D.S.did });
const sit = () => { list(); restore(there()); S.every = D.S.room.every; if (!D.S.room.w) { applyLayout(S.layout || "rounds"); D.note(JSON.parse(snap())); } else CORE.core.venue.walled(S, RW, RH); }; // no width: nobody has laid this room out yet
const here1 = (h) => h.part === "seating" && !h.load, say1 = (h) => (here1(h) ? h.text : D.words(h).replace(/\.$/, "")); // another wedding is called the same in all three, wherever it was picked
/* the same step is the same object here for as long as it is there, so that the head can tell a new one from the one it has already spoken about */
const twins = new WeakMap(), twin = (h) => { if (!twins.has(h)) twins.set(h, { label: say1(h), said: here1(h) ? h.said : D.words(h), part: h.part }); return twins.get(h); };
const mirror = () => { history.splice(0, history.length, ...D.back.filter((h) => !h.quiet).map(twin)); future.splice(0, future.length, ...D.fwd.map(twin)); known = history.length; };
/* "Guests", when the last thing was done there and not here: that is what the button says. What was begun here this moment is the last thing already, although the wedding only gets it when this press is over */
const undoIn = () => (history.length > known ? null : D.undoIn);
/* closes the step that is open. Without one it only keeps what is no step: the table that is suggested, or whether every name is shown */
let own = false, no = ""; const mine = (f) => { own = true; no = ""; try { return f(); } finally { own = false; } };
/* What the rules refuse is said while it is being put away (refused, in core/store.js), and nothing has changed then. What was on screen already goes back, and those words stand beside Undo, as in Guests and Money */
const refused = () => { if (!no) return false; S.note = { text: no }; no = ""; S.just = null; drawAll(); return true; };
const save = () => {
  const l = history.slice(known); if (D.fresh(l.length > 0)) return true; // another window has a newer wedding: what was pressed here was about a room that isn't there any more, and news() has drawn the new one
  /* what is only remembered goes in first, and is no step. Each step then goes from its own beginning to that of the next one, and its sentence is the one that stood there by then */
  mine(() => { D.note(JSON.parse(l.length ? l[0].s : snap())); l.forEach((h, i) => { const to = l[i + 1], n = to ? to.note : S.note, said = n && n !== h.note && (n.first || n.text); D.put(JSON.parse(to ? to.s : snap()), { text: h.label, ...(said && { said }), at: S.view }); }); });
  mirror(); if (snap() !== there()) sit(); else if (l.length) list(); return refused();
};
/* true only when it is: the words on screen ask this before they claim anything */
const isSaved = () => D.saved === true;
/* What was changed in another tool, in another window, or by a guest on a phone. A table on the end of the mouse goes back. One that is being nudged with the arrow keys goes on from where it is, and a name in the hand stays there for as long as it has a chair */
/* another wedding has an Elm of its own, and its p15 is somebody else: nothing of the one before stays open or in the hand */
const nothingOpen = () => { if ($("#sheet")) closeSheet(false); S.open = S.look = S.sel = S.carry = run = null; chip().classList.remove("on"); };
/* its tables stand where they stand. An Elm of the one before doesn't go across the room to be another Elm */
const otherRoom = () => { lastMode = "none"; drawAll(); if (S.view !== "print") comeUp($("#stage")); };
D.on((V, why) => {
  if (own && why.op === "net" && why.text) no = why.text; if (own || why.kind === "do") return; cancelDrag(); if (why.kind === "load") nothingOpen(); const was = sitting(), open0 = [...was.keys()].filter((id) => P[id]?.nr), c = S.carry, r = run, on = () => (r.id ? T(r.id) : S.dance), to = r && on() && [on().x, on().y]; mirror(); sit(); sheetOver();
  if (c && tableOf(c)) S.carry = c; else if (c) chip().classList.remove("on"); if (to && on()) { Object.assign(r, { s: snap(), x: on().x, y: on().y }); [on().x, on().y] = to; } else run = null;
  /* why: what to say. apart: it is not about the step that Undo would take back */
  const h = NEXT.heard(why), l = h?.line.map((x) => (x.text ? x : { ...x, text: D.words(D.back.at(-1)) })), came = sitting(), said = why.kind === "load" ? [] : open0.filter((id) => P[id] && !P[id].nr && came.has(id));
  S.note = l ? { text: l.map((x) => x.text).join(" "), first: l[0].text, l, apart: !h.last } : why.text ? { text: why.text } : null; if (why.kind === "load") return otherRoom(); drawAll();
  /* the chairs that are free now, those that have somebody again, and those of whoever has answered carry the same light as after Undo */
  const now = sitting(), other = [...new Set([...was.keys(), ...now.keys()])].filter((p) => String(was.get(p)) !== String(now.get(p))).concat(said).map((p) => now.get(p) || was.get(p)); if (other.length < 15 && S.view !== "print") here(other.map(([id, i]) => [T(id), i]));
});
const sitting = () => new Map(S.tables.flatMap((t) => t.seats.flatMap((p, i) => (p ? [[p, [t.id, i]]] : []))));

/* call before a change; `s` is an earlier snapshot when the change is already on screen, such as a drag */
const remember = (label, s = snap()) => { S.just = null; history.push({ s, label, note: S.note }); future.length = 0; queueMicrotask(save); };
const step = (again, says) => {
  if (save() || !(again ? future : history).length) return; // the table they had picked for whoever is next is kept with it, and is there again when they come back to this
  if ($("#sheet")) closeSheet(); // it is about the plan as it was
  land(); const house0 = S.house, lit = S.hi, was = dotsNow(), places = new Set(S.tables.map(placeKey)), h = mine(() => (again ? D.redo() : D.undo())); if (!h) return void refused();
  mirror(); sit(); S.just = null;
  S.note = { text: `${says} ${say1(h)}.${stillDown(house0)}` }; if (h.load) { nothingOpen(); return otherRoom(); } // they are all others, so nobody goes from one chair to another
  putBack(was, places, again ? 1 : -1, lit);
};
const undo = () => step(false, "Undone:");
const redo = () => step(true, "Done again:");
/* the wedding that is open, from its beginning. In all three, and one Undo brings all of it back */
const startAgain = () => { save(); D.load(D.name); };

/* correct a spelling, or name somebody's guest, wherever the name is showing. That is the guest list, so it is right in all three. What is only for the card (Granny) is on every print, and the list keeps the name. It has as many letters as Guests keeps: sixty in the list, forty for what is only on the card. The name of a table has sixty */
const nameRoom = (p) => (p.guest || !p.last ? 60 : 40), TABLE_ROOM = 60;
const setPersonName = (id, v) => {
  v = clean(v, 60); save(); if (P[id]) v = clean(v, nameRoom(P[id])); if (!v || !P[id] || v === P[id].n) return false; // save: what was begun here comes first, and so does what another window has done meanwhile
  const was = P[id].n, g = P[id].guest || !P[id].last; let text = ""; // without a surname it is a name that was missing, not a spelling
  if (!mine(() => D.rename(id, v, (n, card) => ({ text: `${was} to ${v}`, said: (text = g || card ? `${was} is ${n} now, on every print.` : `Now spelled ${n}, everywhere.`), at: S.view })))) { refused(); return false; }
  mirror(); sit(); S.just = null; S.note = { text }; return true;
};
/* They hear it while they are seating: somebody can't come after all, or can, and what somebody needs on the day. That is the guest list too. A no frees the chair at once, and D.S.gone still knows who it was.
   v: "yes" or "no", and the words for what they need. false: that is what stands there already */
const inGuests = (f) => { save(); const hi = S.hi, h = mine(f); if (!h) return refused(); mirror(); sit(); if (P[hi]) S.hi = hi; S.just = null; const l = NEXT.line().slice(1); /* what followed from it, such as that dinner costs less now */ S.note = l.length ? { text: [h.said, ...l.map((x) => x.text)].join(" "), first: h.said, l: [{ text: h.said }, ...l] } : { text: h.said }; return true; };
const answered = (id, v) => inGuests(() => D.reply(id, v, S.view)), setNeeds = (id, v) => inGuests(() => D.needs(id, v, S.view)), setApart = (a, b, on) => inGuests(() => D.apart(a, b, on, S.view));
/* a table's new name, or the reason it can't be used */
const tableNameProblem = (t, v) => { v = clean(v, TABLE_ROOM); if (!v) return "A table needs a name."; const o = S.tables.find((x) => x !== t && plain(x.name) === plain(v)); return o ? `There is already a table called ${o.name}.` : ""; };
const setTableName = (t, v) => {
  v = clean(v, TABLE_ROOM); if (v === t.name) return true;
  const bad = tableNameProblem(t, v); if (bad) { S.note = { text: bad }; return false; }
  remember(`${t.name} to ${v}`); const was = t.name; t.name = v; S.note = { text: `${was} is now ${v}.` }; return true;
};
