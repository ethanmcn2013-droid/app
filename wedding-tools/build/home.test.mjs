/* Home: what its rules say (home/model.js), held against the tools' own figures and against six days written out by hand (home/samples.js), and what its presses do (home/acts.js), on the real core with nothing behind it */
import assert from "node:assert/strict";
import test from "node:test";
import { all } from "../build.mjs";
import { part, rules } from "../engine.mjs";

const E = rules({ samples: true }), base = () => E.WEDDINGS.mara(), makeCore = new Function(`return ${all({ hooks: true }).core}`)(), to = (page) => `/w${page}`, copy = (x) => structuredClone(x);
const code = (...names) => new Function("CORE", "document", "addEventListener", `"use strict";\n${names.map((n) => part(`home/${n}.js`)).join("\n")}\nreturn { HomeModel, ${names.slice(1).map((n) => ({ samples: "HomeSamples", acts: "ACTS" })[n]).join(", ")} };`);
const page = code("model", "samples", "acts"), { HomeSamples } = code("model", "samples")({ rules: { guests: E.G, money: E.M }, guestsOf: E.guestsOf, moneyOf: E.moneyOf, core: {} });
const quiet = { addEventListener: () => {}, removeEventListener: () => {} }, tick = () => new Promise((r) => setTimeout(r, 0));

/** "3 October" with a usual space in it */
const plain = (x) => JSON.parse(JSON.stringify(x).replaceAll("\u00a0", " "));
/** A sample as it stands on the page. change: what is different in this one */
const open = (name, change) => {
  const made = HomeSamples.make(name, base()); if (change) change(made.W, made.home); else assert.deepEqual(E.wrong(made.W), [], `${name}: a wedding that can be`);
  const document = { ...quiet, hidden: false }, CORE = makeCore({ ...quiet, setTimeout: () => 0, clearTimeout: () => {}, history: {}, location: {} }, document, { getItem: () => null, setItem: () => {} }, null, made.W); CORE.core.start(null); CORE.core.home = made.home; CORE.core.can = made.can;
  const { HomeModel, ACTS, HomeSamples: here } = page(CORE, document, () => {}); made.home.date = here.make(name, base()).home.date; // the one that knows this wedding
  return { CORE, ACTS, HomeModel, home: made.home, get W() { return CORE.W; }, view: (more) => HomeModel.of(CORE.W, CORE.core.home, { to, ...more }) };
};
const opsOf = (v) => [v.next?.do, ...(v.next?.choices || []), ...v.things.flatMap((t) => [t.do, ...(t.choices || [])])].filter(Boolean).map((x) => x.op), thing = (v, id) => { const t = v.things.find((t) => t.id === id); return t && plain(t); };
/** Every text of the view, with the way to it. What only the page reads is left out */
const texts = (x, at = "", out = []) => { if (typeof x === "string") out.push([at, x]); else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (!["href", "op", "id", "key", "art", "thing", "large", "small", "today", "day"].includes(k)) texts(y, `${at}.${k}`, out); return out; };
const hrefs = (x, out = []) => { if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (k === "href") out.push(y); else hrefs(y, out); return out; };
/** What has to be true of every view there is */
const sound = (v, W, home, name) => {
  for (const [at, s] of texts(v)) { assert.doesNotMatch(s, /undefined|null|NaN|\[object|Invalid|Infinity/, `${name}${at}`); assert.doesNotMatch(s, / {2}|^\s|\s$|!|[–—]|'|,,|\.\.|, \.|\bfor \.|: $/, `${name}${at}`); assert.doesNotMatch(s, /\b(AI|smart|delight|seamless)/i, `${name}${at}`); }
  for (const h of hrefs(v)) { const m = /^\/w\/(?:guests|money|seating|timeline|tasks|money\?cost=([^&]+)|tasks\/([^/]+))$/.exec(h); assert.ok(m, `${name}: ${h}`); if (m[1]) assert.ok(W.money.costs.some((c) => c.id === decodeURIComponent(m[1])), h); if (m[2]) assert.ok(home.tasks.some((t) => t.id === decodeURIComponent(m[2])), h); }
  assert.ok(v.things.length <= 11 && v.things.length > 1, `${name}: ${v.things.length} things`); assert.equal(new Set(v.things.map((t) => t.id)).size, v.things.length, name); assert.ok(v.things.filter((t) => t.state === "next").length <= 1, name);
  for (const t of v.things) { assert.ok(["settled", "next", "open"].includes(t.state)); assert.ok(t.facts.length <= 4 && t.facts.every((f) => f.what && f.word && f.href), `${name}: ${t.id}`); assert.ok(t.short.length <= 18 && t.line.length <= 34, `${name}: ${t.line}, ${t.short}`); if (t.state === "next") assert.equal(v.next.thing, t.id); assert.ok(!(t.do && t.choices), name); }
  assert.deepEqual(v.foot.map((f) => f.id), ["guests", "chairs", "money", "tasks"]); assert.ok(!v.next !== !v.calm, `${name}: one of the two`); for (const c of v.calm?.dates || []) assert.ok(c.thing === null || c.thing === "photo" || thing(v, c.thing), `${name}: ${c.what}`);
  for (const [what, ...a] of opsOf(v)) {
    const id = what === "tick" ? a[0] : what === "pay" ? null : a.at(-1), cost = what === "tick" ? null : W.money.costs.find((c) => c.id === a[0]); if (id) assert.ok(home.tasks.some((t) => t.id === id && !t.done), `${name}: ${what} ${a}`);
    if (what === "pay") assert.ok(cost.pays.some((p) => p.id === a[1] && !p.paid), `${name}: ${a}`); if (what === "pick") assert.ok(cost.state === "guess" && cost.quotes.some((q) => q.id === a[1]), `${name}: ${a}`); if (what === "book") assert.ok(cost.state === "guess" || cost.about, `${name}: ${a}`);
  }
};

test("every sample is sound, and quick", () => {
  assert.deepEqual(HomeSamples.NAMES, ["today", "early", "first", "week", "wedding", "after", "few", "none", "many", "late", "partner", "look"]);
  for (const name of HomeSamples.NAMES) { const o = open(name), v = o.view(); sound(v, o.W, o.home, name); assert.deepEqual(o.view(), v, "the same once more"); const t0 = performance.now(); for (let i = 0; i < 20; i++) o.view(); assert.ok((performance.now() - t0) / 20 < 25, name); }
});

test("the six days written out by hand", () => {
  const short = (v) => { const o = plain(v); for (const t of o.things) { delete t.facts; delete t.say; } return o; };
  for (const [name, hand] of Object.entries(HomeSamples.VIEWS)) assert.deepEqual(short(open(name).view()), short(hand(to)), name);
  const facts = (v) => Object.fromEntries(plain(v).things.map((t) => [t.id, t.facts])); assert.deepEqual(facts(open("today").view()), facts(HomeSamples.VIEWS.today(to)));
});

test("every figure is the one its own tool shows", () => {
  const n = (s) => Number(String(s).replace(/[^\d]/g, ""));
  for (const name of HomeSamples.NAMES) {
    const { W, view, home } = open(name), v = view(), [guests, chairs, money, tasks] = v.foot, g = E.G.facts(E.guestsOf(W)), m = E.M.facts(E.moneyOf(W)), sat = new Set(W.room.tables.flatMap((t) => t.seats).filter(Boolean)), over = v.phase === "after", need = W.people.households.flatMap((h) => (h.invited === "day" ? h.people : [])).filter((p) => p.reply === "yes" && !sat.has(p.id)).length; // as src/server/wedding/figures.ts counts them
    if (g.yes) assert.equal(n(guests.big), g.coming, name); else if (g.guests) assert.equal(n(guests.big), g.guests, name); else assert.equal(guests.big, null, name); if (g.yes && g.waiting) assert.match(guests.line, new RegExp(`^${g.waiting} (to answer by|still to answer)`), name);
    if (g.dayYes) { assert.equal(n(chairs.big), need && !over ? need : g.dinnerNow - need, name); if (need && !over) assert.match(chairs.line, new RegExp(`^${g.dinnerNow - need} ha`), name); assert.equal(thing(v, "table").name, `Dinner for ${g.dinnerNow}`); assert.match(thing(v, "table").facts[0].what, new RegExp(`^${g.dinnerNow} `)); }
    if (m.costs) { assert.equal(money.big, E.M.fmt(m.over || m.leftOver, W.day.cur), name); assert.equal(money.words, m.over ? "over" : "left over"); assert.ok(m.allPaid ? money.line === "everything is paid" : money.line.includes(E.M.fmt(m.paid, W.day.cur)), name); }
    const done = home.tasks.filter((t) => t.done).length; if (done) { assert.equal(n(tasks.big), done, name); assert.equal((tasks.line.match(/\d+/g) || []).reduce((a, x) => a + +x, 0), home.tasks.length - done, `${name}: every open task is in a column`); }
  }
});

test("an offer leaves what Money says when it is taken", () => {
  for (const name of ["today", "many", "partner"]) { const { W, view } = open(name), v = view(), l = [...v.things.flatMap((t) => t.choices || []), ...(v.next?.choices || [])]; assert.ok(l.length); for (const c of l) { const S = copy(E.moneyOf(W)); assert.ok(E.M.CHANGE.pick(S, c.op[1], c.op[2])); const f = E.M.facts(S); assert.equal(c.leaves, f.over ? `${E.M.fmt(f.over, W.day.cur)} over` : `leaves ${E.M.fmt(f.leftOver, W.day.cur)}`, `${name}: ${c.name}`); } }
});

test("whatever is pressed is done, and Undo gives back exactly what was there", async () => {
  const kinds = new Set(), said = new Set();
  for (const name of HomeSamples.NAMES) for (const op of opsOf(open(name).view())) {
    const o = open(name), was = o.view(), money = copy(o.W.money), tasks = copy(o.home.tasks), heard = []; o.ACTS.on((x) => heard.push(x)); const sent = []; o.home.tick = async (id) => { sent.push(["tick", id]); return true; }; o.home.untick = async (id, column) => { sent.push(["untick", id, column]); return true; }; const at = `${name}: ${op}`; kinds.add(op[0]);
    const r = o.ACTS.run(op), is = o.view(); assert.ok(r.said && !r.refused, at); said.add(r.said); assert.doesNotMatch(r.said, /undefined|null|NaN|[.!]$/, at); assert.ok(r.thing === null || thing(was, r.thing), at); assert.notDeepEqual(is, was, at); sound(is, o.W, o.home, at); assert.deepEqual(o.ACTS.last, { said: r.said, thing: r.thing }); assert.ok(!opsOf(is).some((x) => x.join() === op.join()), `${at} is not asked again`); assert.ok(heard.some((x) => x.said === r.said), at);
    if (op[0] === "book" || op[0] === "pick") { const c = o.W.money.costs.find((c) => c.id === op[1]); assert.equal(c.state, "agreed", at); assert.ok(["settled", "next"].includes(thing(is, r.thing).state) || thing(is, r.thing).half, at); } if (op[0] === "pay") assert.equal(E.M.facts(E.moneyOf(o.W)).paid - E.M.facts(E.moneyOf({ ...o.W, money })).paid > 0, true, at);
    const task = op[0] === "tick" ? op[1] : op[0] === "pay" ? null : op.at(-1); if (task) assert.ok(o.home.tasks.find((t) => t.id === task).done, at); await tick(); const u = o.ACTS.undo(); assert.equal(u.undone, true, at); assert.deepEqual(o.view(), was, at); assert.deepEqual(o.W.money.costs, money.costs, at); assert.deepEqual(o.home.tasks, tasks, at); assert.equal(o.ACTS.last, null, at); assert.equal(o.ACTS.undo(), null, at);
    await tick(); assert.deepEqual(sent, task ? [["tick", task], ["untick", task, tasks.find((t) => t.id === task).column]] : [], at);
  }
  assert.deepEqual([...kinds].sort(), ["book", "pay", "pick", "tick"]);
  for (const s of ["The menu is done", "The Night Owls it is", "The car is booked", "The cake is booked", "The flowers are booked", "Hair and make-up is booked", "€450 to Lark Studio is paid", "Done: Suit fitting"]) assert.ok(said.has(s), s);
});

test("what the board refuses is put back and said, and what was changed since is left alone", async () => {
  const o = open("today"), was = o.view(), heard = []; o.home.tick = async () => false; o.ACTS.on((x) => heard.push(x)); assert.ok(o.ACTS.run(["tick", "menu"]).said); assert.notDeepEqual(o.view(), was); await tick(); assert.deepEqual(o.view(), was); assert.match(heard.at(-1).refused, /couldn’t be saved/); assert.equal(o.ACTS.last, null);
  assert.ok(o.ACTS.run(["tick", "gone"]).refused); assert.ok(o.ACTS.run(["pay", "photo", "photo-p0"]).refused, "paid already");
  const p = open("today"); p.ACTS.run(["pay", "photo", "photo-p1"]); p.CORE.core.put("money", { ...p.W, money: { ...p.W.money, budget: 2500000 } }, { text: "The budget", at: "Money", op: "budget", a: [] }); assert.equal(p.ACTS.last, null, "Undo is no longer offered"); assert.ok(p.ACTS.undo().refused); assert.ok(p.W.money.costs.find((c) => c.id === "photo").pays[1].paid);
  /* newer tasks from the server, while a tick is still on its way */
  const q = open("today"); q.home.tick = () => new Promise(() => {}); q.ACTS.run(["tick", "menu"]); assert.ok(q.home.tasks.find((t) => t.id === "menu").done); const d = await q.ACTS.date("2026-10-10"); assert.equal(d.said, "Saturday 10 October it is"); assert.equal(q.view().left, 86);
});

test("nothing of the other one's is shown as theirs", () => {
  const v = open("partner").view(); assert.equal(v.next.key, "task:band", "the menu is hers, and is not asked of him"); assert.equal(thing(v, "table").line, "Mara, tomorrow"); assert.equal(thing(v, "hair").line, "Mara, by 31 July"); assert.equal(thing(v, "cake").line, "you, by Monday"); assert.equal(thing(open("today").view(), "cake").line, "Finn, by Monday");
  const only = open("today", (W, home) => { home.tasks = home.tasks.filter((t) => t.done || !t.due || t.who.join() === "u-finn"); W.money.costs.forEach((c) => c.pays.forEach((p) => { if (p.due && !p.paid) p.due = "2026-09-20"; })); }).view(); assert.equal(only.next, null); assert.ok(only.calm.dates.some((d) => d.what === "Finn: shortlist two bakers")); assert.equal(only.calm.line, "Your next one is for Sunday\u00a020\u00a0September.");
  const look = open("look").view(); assert.equal(look.can, false); assert.equal(look.canDate, false); assert.deepEqual(opsOf(look), []); assert.equal(look.next, null); assert.equal(look.calm.line, "", "nothing here is hers"); assert.deepEqual(texts(look).filter(([at, s]) => at !== ".calm.title" && /\byou\b|\bboth\b/.test(s)), []); assert.ok(hrefs(look).length > 10);
  const money = open("today", (W, home) => { home.can = { tick: true, date: false }; }); money.CORE.core.can = { edit: false, why: "look" }; assert.ok(opsOf(money.view()).length && opsOf(money.view()).every(([what]) => what === "tick"), "tasks yes, money no");
});

test("what is next", () => {
  const next = (change, name = "today") => open(name, change).view().next, only = (...ids) => (W, home) => { home.tasks = home.tasks.filter((t) => t.done || ids.includes(t.id)); };
  assert.equal(next(only("band")).choices.length, 2); assert.equal(next(only("band")).do, null); assert.equal(next(only("hair")), null, "in fifteen days"); assert.equal(next((W, home) => { only("menu", "bakers")(W, home); W.day.today = "2026-07-20"; }).when, "It was for Friday", "what is late comes first");
  const late = open("late").view(); assert.equal(late.next.when, "It was for 24\u00a0July"); assert.ok(!texts(late).some(([, s]) => /overdue|late\b/i.test(s)));
  const last = (W) => { W.day.today = "2026-09-20"; W.people.told = null; W.people.looked = null; for (const c of W.money.costs) for (const p of c.pays) if (!p.paid && p.due) p.due = "2026-10-02"; }; assert.equal(next((W, home) => { last(W); home.tasks = home.tasks.filter((t) => t.done); }).key, "number"); // the final number before the places without a chair
});

test("odd weddings", () => {
  const long = "Bartholomew-Alexander Fitzgerald-Montgomery of Ballynahinch", odd = (change, name = "today") => { const o = open(name, change), v = o.view(); sound(v, o.W, o.home, "odd"); return v; };
  odd((W, home) => { W.day.place = `${long} Castle`; for (const c of W.money.costs) if (c.who) c.who = long; for (const t of home.tasks) t.title = `${t.title} with ${long}`; home.people[1].first = "Finn"; });
  assert.equal(thing(odd((W, home) => { home.tasks.push({ ...home.tasks[3], id: "suits", title: "Collect both suits", due: "2026-08-01", at: null }); }), "suit").name, "The suits");
  const over = odd((W) => { W.money.budget = 2000000; }).foot[2]; assert.deepEqual([over.big, over.words], ["€2,110", "over"]);
  const past = odd((W) => { W.day.today = "2028-10-05"; }); assert.deepEqual([past.phase, past.head.big, past.head.words], ["past", "Married", "3\u00a0October\u00a02026"]);
  const only = (title, name) => assert.equal(odd((W, home) => { home.tasks = [{ id: "x", title, note: null, column: "todo", done: false, due: null, at: null, who: [], milestone: false, repeats: false, finished: null }]; }, "none").things.find((t) => !["rings", "place"].includes(t.id)).name, name, title); only("Order the place cards", "Place cards"); only("Find a photo booth", "Photo booth"); only("Print the invitations", "Invitations"); only("Choose the first dance", "First dance"); only("Book the DJ", "DJ");
  const none = odd((W) => { W.money.budget = null; W.day.at = "after lunch"; }); assert.equal(none.foot[2].words, "so far"); assert.equal(odd((W) => { W.day.today = W.day.day; W.day.at = "after lunch"; }, "wedding").head.words, "is the day");
  assert.equal(odd((W, home) => { home.people = []; home.moments = []; home.tasks = home.tasks.map((t) => ({ ...t, who: t.who.length ? ["gone"] : [] })); }).photo, null);
});

test("which thing it is about", () => {
  const { HomeModel } = open("none"), is = { "Choose the band": "band", "First dance song": "band", "Book the DJ": "dj", "String quartet for the church": "strings", "Suit fitting": "suit", "Second dress fitting": "dress", "Dress rehearsal": null, "The guest list": null, "Book the car": "car", "Pay the caterer": "table", "Chip van": "van", "Wedding cake": "cake", "Taste the cake": "cake", "Ring the venue": "place", "Order the rings": "rings", "Ring Aoife": null, "Order of service": "rings", "Give notice to the registrar": "rings", "Thank-you cards": "invites", "Hair trial": "hair", "Meet two photographers": "camera", "Video": "video", "Bus from the hotel": "coach", "Budget": null, "Sign off the menu": "table", "Book the honeymoon": null, "Ask the bridesmaids": null, "Write the toast": null, "Photo booth": "camera", "Two vintage buses and a horse": "coach", "Barbara's list": null, "Carpark": null, "Send the florist the colours": "flowers", "": null };
  for (const [title, id] of Object.entries(is)) assert.equal(HomeModel.thingOf(title), id, title);
});
