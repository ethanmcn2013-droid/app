/* === wedding ===
   One wedding, kept once.
     W = { rev, day, people, money, room, run }: five quarters, and a number that goes up by one with every change.
     day      who marries, where, when, and in which money they count. All of the tools read it
     people   everybody, as Guests keeps them
     money    what it costs and who gives what, as Money keeps it. How many are coming is not in it: heads(W) counts them.
              typed: a cost whose bills follow the count, as they last typed it
     room     the tables and who sits where, as Seating keeps them. freed: whose chair came free by itself, to be given back
     run      what isn't usual about the day hour by hour, who has that sheet, and what is done on the day (run/model.js). What was saved before there was one has none: Run.of(W) gives it an empty one, wherever a wedding comes in
   Nobody writes into a quarter. A change puts a new one in its place, so a step only keeps the ones it replaced, and what hasn't changed is the same object as before */
const PARTS = ["day", "people", "money", "room", "run"], DAY = ["couple", "called", "host", "place", "where", "today", "day", "at", "eveningAt", "replyBy", "finalBy", "seats", "meals"], PAIR = ["couple:0", "couple:1"];
const pick = (o, l) => Object.fromEntries(l.filter((k) => k in o).map((k) => [k, o[k]])), omit = (o, l) => Object.fromEntries(Object.entries(o).filter(([k]) => !l.includes(k)));
/* a quarter as text. It never changes once it is here, so each is written out once: with 40 steps to keep that is most of the work of a press */
const texts = new WeakMap(), text = (o) => { let t = texts.get(o); if (!t) texts.set(o, t = JSON.stringify(o)); return t; }, copy = (o) => JSON.parse(text(o)), same = (is, was) => is === was || text(is) === text(was) ? was : is;
/* one answer for each object that is asked about, for as long as the object is there */
const once = (f) => { const m = new WeakMap(); return (o) => { if (!m.has(o)) m.set(o, f(o)); return m.get(o); }; };

/* ---------- the plan as each tool knows it: flat, and with today's names ---------- */
const guestsOf = (W) => ({ v: G.VERSION, rev: W.rev, ...omit(W.day, ["cur"]), ...W.people });
const moneyOf = (W) => { const m = omit(W.money, ["typed"]); return { v: 1, rev: W.rev, ...pick(W.day, ["cur", "couple", "called", "host", "place", "today", "day"]), ...m, guests: { ...heads(W), ...m.guests } }; };
/* and back. Money's own "about how many" stays with it, the four numbers of the list don't */
const peopleIn = (S) => omit(S, ["v", "rev", ...DAY]), dayIn = (S, cur) => ({ ...pick(S, DAY), cur });
const moneyIn = (S, typed = {}) => ({ ...omit(S, ["v", "rev", "cur", ...DAY]), guests: pick(S.guests, ["about"]), ...(Object.keys(typed).length && { typed }) });

/* ---------- who counts ---------- */
/* everybody who is asked for the day and hasn't said no: id -> { h, p } */
const mayCome = once((people) => new Map(people.households.flatMap((h) => h.invited === "day" ? h.people.filter((p) => p.reply !== "no").map((p) => [p.id, { h, p }]) : [])));
/* How many eat: the one count that all three go by.
   Told to the venue as final: that is what they pay for, until they tell another number.
   Nobody asked yet, and in Money they have said about how many it will be: that is a better number than a list with four names on it. The list then says nothing */
const heads = (W) => {
  const { people, money } = W, n = { adults: 0, children: 0, adultsWaiting: 0, childrenWaiting: 0 }, told = people.told;
  if (told?.final) return { ...n, adults: told.adults, children: told.children };
  if (!people.households.length || !people.asking && money.guests.about) return n;
  n.adults = 2; for (const { p } of mayCome(people).values()) n[(p.child ? "children" : "adults") + (p.reply === "yes" ? "" : "Waiting")]++;
  return n;
};

/* ---------- what follows from a change ---------- */
/* Whoever isn't coming gets up, at once and without asking. Whose chair that was is remembered, and when the yes comes after all and the chair is still free, it is theirs again.
   Nor do they wait for one any longer. It is part of the same step, so that Undo puts them back where they stood in the list, and not at its end */
const chairs = (W) => {
  const was = W.room, may = mayCome(W.people), up = [], sit = new Set(was.tables.flatMap((t) => t.seats)), in1 = (id) => PAIR.includes(id) || may.has(id);
  for (const t of was.tables) t.seats.forEach((id, i) => { if (id && !in1(id)) up.push({ id, at: t.id, i }); });
  const wait = was.freed.filter((x) => !in1(x.id) && !up.some((y) => y.id === x.id) && was.tables.some((t) => t.id === x.at)), back = was.freed.filter((x) => in1(x.id) && !sit.has(x.id));
  const on = new Set([...may.values()].map(({ h }) => h.id)), queue = was.queue.filter((k) => (k.includes(":") ? may.has(k.slice(k.indexOf(":") + 1)) : on.has(k)));
  if (!up.length && wait.length === was.freed.length && queue.length === was.queue.length) return was;
  const tables = was.tables.map((t) => [...up, ...back].some((x) => x.at === t.id) ? { ...t, seats: [...t.seats] } : t), seats = (x) => tables.find((t) => t.id === x.at)?.seats;
  for (const x of up) seats(x)[x.i] = null; for (const x of back) { const s = seats(x); if (s?.[x.i] === null) s[x.i] = x.id; }
  return { ...was, tables, queue, freed: [...wait, ...up].sort((a, b) => (a.at + a.i + a.id < b.at + b.i + b.id ? -1 : 1)) }; // in the same order whichever way it came about
};
/* The bills follow the count. They are worked out from what was last typed, never from what this made of them the last time: a bill that shrank with five who can't come is as it was when the five come after all.
   Money's own sums do it. What they add gets a name that is the same every time, so that Undo and Redo come out where they were */
const fits = new WeakMap(), bills = (W) => {
  const was = W.money, k = JSON.stringify(heads(W)); if (fits.get(was) === k) return was;
  const typed = was.typed || {}, S = moneyOf(W); S.costs = S.costs.map((c) => typed[c.id] || c); const A = JSON.parse(JSON.stringify(S)), had = new Map(S.costs.map((c) => [c.id, c])), ids = new Set(S.costs.flatMap((c) => c.pays.map((p) => p.id))), now = {};
  M.CHANGE.guests(A, {});
  for (const c of A.costs) { const own = had.get(c.id); for (const p of c.pays) if (!ids.has(p.id)) { let n = 0; while (ids.has(`${c.id}-s${n}`)) n++; ids.add(p.id = `${c.id}-s${n}`); } if (JSON.stringify(c) !== text(own)) now[c.id] = own; }
  const next = same(moneyIn(A, now), was); fits.set(next, k); return next;
};
/* After every change, every Undo, every Redo and every answer from a phone. It gives the same wedding back when nothing follows */
const settle = (W) => { let N = W; const room = chairs(N); if (room !== N.room) N = { ...N, room }; const money = bills(N); if (money !== N.money) N = { ...N, money }; const run = N.run && Run.tidied(N.run); return run !== N.run ? { ...N, run } : N; };

/* ---------- what may never be ---------- */
const roomFaults = (W) => {
  const bad = [], R = W.room, seen = new Set(), may = mayCome(W.people); if (!Array.isArray(R.tables)) return ["the room has no tables"];
  if (new Set(R.tables.map((t) => t.id)).size !== R.tables.length) bad.push("two tables share an id");
  for (const t of R.tables) { if (t.seats.length !== t.cap) bad.push(`${t.name}: ${t.seats.length} chairs for ${t.cap} places`); for (const id of t.seats) if (id) { if (seen.has(id)) bad.push(`${id} sits twice`); seen.add(id); if (!PAIR.includes(id) && !may.has(id)) bad.push(`${id} has a chair at ${t.name} and isn't coming`); } }
  return bad;
};
const wrong = (W, l = PARTS) => [...(l.includes("day") || l.includes("people") ? G.faults(guestsOf(W)) : []), ...(l.includes("money") ? M.faults(moneyOf(W), true) : []), ...(l.includes("room") || l.includes("people") ? roomFaults(W) : []), ...(l.includes("run") && W.run ? Run.faults(W.run) : [])];
