// What somebody can press in the tools, picked by the dice: for the tests of what is saved. The same presses as in the demo's own checks.
//   press(w, R, tool)     one press in a window (window.mjs). It gives back what was done, or null when there was nothing to do it to
//   dice(seed)            dice that fall the same way every time.     ids(seed): long ids that are the same every time
export const dice = (seed) => { let z = (seed * 7919) | 0; return () => { z = (z + 0x6D2B79F5) | 0; let x = Math.imul(z ^ (z >>> 15), 1 | z); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
export const ids = (seed) => { const R = dice(seed + 77), h = (n) => Array.from({ length: n }, () => Math.floor(R() * 16).toString(16)).join(""); return { randomUUID: () => `${h(8)}-${h(4)}-4${h(3)}-a${h(3)}-${h(12)}`, getRandomValues: (l) => { for (let i = 0; i < l.length; i++) l[i] = Math.floor(R() * 2 ** 32); return l; } }; };
const tools = (S, R) => {
  const pick = (a) => a[Math.floor(R() * a.length)], chance = (n) => R() < n, costs = S.costs.filter((c) => c.state !== "aside"), pays = costs.flatMap((c) => c.pays), at = (n) => new Date(Date.parse(S.today + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const NAMES = ["Favours", "Cake", "Table 12 flowers", "Lark Studio", "Ó Súilleabháin's band", "髪とメイク", "Null", "Bus for guests"], ODD = ["   ", "<b>Oak</b>", "<img src=x onerror=boom()>", "\"quotes\" & 'more'", "🎉", "a".repeat(200)];
  return { pick, chance, today: S.today, name: () => (chance(.85) ? pick(NAMES) : pick(ODD)), sum: () => pick([100, 5000, 12345, 45000, 120000, 999999, 1]), day: () => pick([null, at(-15), S.today, at(35), at(76), at(173)]),
    near: () => { const l = pays.filter((p) => !p.paid && p.due), d = l.length && chance(.8) ? pick(l).due : pick([null, at(-15), at(47), at(64)]); return d && chance(.5) ? new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10) : d; },
    cost: () => (costs.length ? pick(costs) : null), pay: (f = () => true) => { const l = pays.filter(f); return l.length ? pick(l) : null; }, who: () => (S.people.length ? pick(S.people).id : null), quoted: () => { const l = costs.filter((c) => c.state === "guess" && c.quotes.length); return l.length ? pick(l) : null; }, guess: () => { const l = costs.filter((c) => c.state === "guess"); return l.length ? pick(l) : null; } };
};
const MOVES = {
  put: (S, x) => S.usual && x.chance(.4) ? null : [{ name: x.name(), amount: x.chance(.3) ? null : x.sum(), about: x.chance(.4), who: x.chance(.5) ? "" : x.name(), paid: x.chance(.2) ? 5000 : 0, each: x.chance(.15) }],
  again: (S, x) => x.cost() && [x.cost().id, { amount: x.chance(.3) ? null : x.sum(), about: x.chance(.4), who: x.chance(.5) ? "" : x.name(), paid: x.chance(.5) ? 5000 : 0 }],
  rename: (S, x) => x.cost() && [x.cost().id, x.name()],
  supplier: (S, x) => x.cost() && [x.cost().id, x.chance(.2) ? "" : x.name()],
  price: (S, x) => x.cost() && [x.cost().id, x.chance(.2) ? null : x.sum(), x.pick([undefined, true, false])],
  heads: (S, x) => { const c = x.cost(); return c && c.state === "agreed" ? [c.id, x.pick([9500, 8050]), x.pick([4000, 0])] : null; },
  eachIs: (S, x) => { const c = x.cost(); return c && [c.id, x.pick([9500, 8050, 0]), x.pick([4000, undefined])]; },
  bill: (S, x) => x.cost() && [x.cost().id, { label: x.pick(["Payment", "Half", "Deposit"]), amount: x.sum(), due: x.day() }],
  paidIn: (S, x) => x.cost() && [x.cost().id, { amount: x.sum(), on: x.day() || x.today, from: x.chance(.5) ? x.who() : null }],
  payNow: (S, x) => { const p = x.pay((p) => !p.paid); return p && [p.id]; },
  notPaid: (S, x) => { const p = x.pay((p) => p.paid); return p && [p.id]; },
  payer: (S, x) => { const p = x.pay(); return p && x.who() ? [p.id, x.who()] : null; },
  payDay: (S, x) => { const p = x.pay(); return p && [p.id, x.day()]; },
  paySum: (S, x) => { const p = x.pay(); return p && [p.id, x.sum()]; },
  dropBill: (S, x) => { const p = x.pay(); return p && [p.id]; },
  pick: (S, x) => { const c = x.quoted(); return c && [c.id, x.pick(c.quotes).id]; },
  quote: (S, x) => { const c = x.guess(); return c && [c.id, { who: x.name(), amount: x.sum() }]; },
  off: (S, x) => { const c = x.cost(), paid = c ? c.pays.reduce((n, p) => n + (p.paid ? p.amount : 0), 0) : 0; return c && [c.id, paid ? x.pick([0, paid, Math.floor(paid / 2), null]) : null]; },
  putBack: (S, x) => { const l = [...S.costs.filter((c) => c.state === "cancelled").map((c) => c.id), ...(S.gone || []).map((g) => g.c.id)]; return l.length ? [x.pick(l)] : null; },
  putMany: (S, x) => [[x.sum(), null].map((amount) => ({ name: x.name(), amount, about: x.chance(.5) }))],
  fillIn: (S, x) => { const n = x.pick(["Venue hire", "Cake", "Music"]); return S.usual && !S.costs.some((c) => c.usual === n || c.name === n) ? [n, { amount: x.sum(), about: x.chance(.5), each: x.chance(.2) }] : null; },
  noUsual: (S, x) => (S.usual && x.chance(.1) ? [] : null),
  dateIt: (S, x) => { const c = x.guess(); return c && [c.id, x.day()]; },
  detail: (S, x) => x.cost() && [x.cost().id, x.pick(["phone", "email", "note"]), x.pick(["087 555 0101", "a@b.example", "", x.name()])],
  inAll: (S, x) => { const l = S.costs.filter((c) => c.head || c.each); return l.length ? [x.pick(l).id] : null; },
  perAgain: (S, x) => { const l = S.costs.filter((c) => c.headWas && !c.head && !c.each); return l.length ? [x.pick(l).id] : null; },
  unquote: (S, x) => { const c = x.quoted(); return c && [c.id, x.pick(c.quotes).id]; },
  gives: (S, x) => { const l = S.people.slice(1); return l.length ? [x.pick(l).id, x.pick([0, 100000, 900000, 12345])] : null; },
  people: (S, x) => [x.pick([40, 80, 0])],
  weGive: (S, x) => [x.pick([0, 1000000, 1750000, 99999])],
  swap: (S, x) => { const l = S.costs.filter((c) => c.state === "agreed"), c = l.length ? x.pick(l) : null, paid = c ? c.pays.reduce((n, p) => n + (p.paid ? p.amount : 0), 0) : 0; return c && [c.id, { who: x.chance(.9) ? x.name() : "", amount: x.chance(.2) ? null : x.sum(), kept: x.pick([0, paid, Math.floor(paid / 2)]) }]; },
  unhelp: (S, x) => (S.people.length ? [x.who()] : null),
  setAside: (S, x) => [x.pick([null, 0, 100000, 12345, 99999999])],
  moneyIn: (S, x) => [{ amount: x.sum(), from: x.chance(.6) ? x.who() : null, name: S.people.length < 6 && x.chance(.3) ? x.pick(["Aunt Rose", "Our savings", "mara's mam", x.name()]) : "", come: x.chance(.5), due: x.near(), part: x.chance(.5) }],
  moneyOut: (S, x) => [{ amount: x.sum(), from: x.chance(.7) ? x.who() : null }],
  hereIs: (S, x) => (S.people.length ? [x.who(), x.pick([0, 100000, 528000, 1750000, 12345])] : null),
  came: (S, x) => { const l = S.people.flatMap((p) => p.gifts.filter((g) => !g.on)); return l.length ? [x.pick(l).id] : null; },
  comesOn: (S, x) => { const l = S.people.flatMap((p) => p.gifts.filter((g) => !g.on)); return l.length ? [x.pick(l).id, x.near()] : null; },
  callGiver: (S, x) => { const l = S.people.slice(1); return l.length ? [x.pick(l).id, x.pick(["", "Granny", "Our savings", "Mara's mam", x.name()])] : null; },
  cameTo: (S, x) => { const l = S.costs.filter((c) => c.state === "agreed" && c.pays.some((p) => p.off)); return l.length ? [x.pick(l).id] : null; },
  setBudget: (S, x) => [x.pick([null, 0, 1800000, 2450000, 2449999])],
};
const NEW = [["Ada", "New"], ["Bo", "Lund"], ["Cy", "More"], ["Dee", "Hart"], ["Grace", "Kelly"]];
const guests = (w, R) => {
  const S = w.G.Store.S, any = (l) => l[Math.floor(R() * l.length)], h = any(S.households), go = (...a) => w.G.Store.change(...a), who = () => { const [first, last] = any(NEW); return { first, last, child: R() < .3 }; };
  if (!h || R() < .04) return go("addHousehold", { name: "", group: any(["Friends", null]), people: [who(), ...(R() < .5 ? [who()] : []), ...(R() < .2 ? [{ guest: true }] : [])].map((p, i) => (i ? p : { ...p, child: false })) });
  const p = any(h.people), q = any(any(S.households).people), op = any(["reply", "reply", "reply", "reply", "replyAll", "takeBack", "move", "move", "removePerson", "removeHousehold", "putBack", "addPerson", "child", "eats", "eats", "moveTo", "moveTo", "tell", "setUp", "keepApart", "startAsking", "send", "send", "send", "name", "ask", "invited", "care", "us", "pair", "house", "eatAll", "askFood"]);
  switch (op) {
    case "reply": return go("reply", p.id, any(["yes", "no"])); case "replyAll": return go("replyAll", h.id, any(["yes", "no"])); case "takeBack": return go("takeBack", p.id); case "move": return go("move", h.id, any(["day", "day", "evening"])); case "removePerson": return go("removePerson", p.id); case "removeHousehold": return R() < .4 ? go("removeHousehold", h.id) : null;
    case "putBack": return S.off.length ? go("putBack", Math.floor(R() * S.off.length)) : null; case "addPerson": return go("addPerson", h.id, who()); case "child": return go("editPerson", p.id, { child: !p.child }); case "eats": return go("editPerson", p.id, any([{ diet: "vegan" }, { diet: "halal" }, { diet: "vegetarian" }, { diet: null, allergy: "nuts" }, { allergy: "kiwi" }, { allergy: "halal sweets" }, { ate: true }, { needs: "a chair near the door" }, { short: "Mam" }]));
    case "moveTo": return go("moveTo", p.id, R() < .5 ? "new" : any(S.households).id); case "tell": return R() < .3 ? go("tell") : null; case "keepApart": return go("keepApart", p.id, q.id); case "startAsking": return go("startAsking"); case "name": return go("editPerson", p.id, { first: any(NEW)[0] });
    case "setUp": return go("setUp", any([{ seats: 60 + Math.floor(R() * 60) }, { place: any(["The Orchard", "Barn", null]) }, { at: any(["2 o'clock", null]) }, { replyBy: any([S.today, null]) }, { finalBy: any([S.today, null]) }]));
    case "ask": return go("ask", h.id); case "invited": return go("invited", h.id); case "care": return go("care", h.id, any([0, 1, null])); case "us": return go("us", any([0, 1]), any([{ diet: "vegan", allergy: null }, { diet: null, allergy: "eggs" }, { diet: null, allergy: null }])); case "pair": return go("pair", p.id, R() < .3 ? null : q.id); case "eatAll": return go("eatAll", h.people.map((p) => p.id)); case "askFood": return go("askFood", h.id);
    case "house": return go("editHousehold", h.id, any([{ name: "Uncle Colm" }, { ours: "Friends of " + p.first }, { email: "a@b.example" }, { phone: "087 555 0101" }, { address: "1 Main St" }, { group: "Work" }, { group: null }]));
    /* the guest's own page, opened here */ case "send": return go("send", h.id, { answers: Object.fromEntries(h.people.map((p) => [p.id, any(["yes", "no"])])), ...(R() < .3 && { note: "See you there" }), ...(R() < .3 && { allergies: { [p.id]: "nuts" } }), ...(R() < .3 && { diets: { [p.id]: any(["vegan", null]) } }), ...(R() < .2 && { needs: { [p.id]: "a ramp" } }) });
  }
};
const OWN = Object.keys(MOVES), money = (w, R) => {
  const St = w.M.Store, x = tools(St.S, R); if (St.S.usual && R() < .2) return St.look("fillIn", x.pick(["Venue hire", "Cake", "Music"].filter((n) => !St.S.costs.some((c) => c.usual === n || c.name === n)).concat("Rings")), { amount: null }); if (R() < .03) { St.forget(); return null; }
  const op = R() < .12 ? "heads" : R() < .2 ? x.pick(["bill", "paySum", "payDay", "payNow", "rename"]) : x.pick(OWN), a = MOVES[op](St.S, x); if (!a) return null; try { return St.change(op, ...a); } catch (e) { if (/Cannot assign|read only|not extensible/.test(e.message)) throw e; return null; }
};
const seating = (w, R) => {
  const { X } = w, S = X.S, any = (l) => l[Math.floor(R() * l.length)], t = any(S.tables), sat = S.tables.flatMap((t) => t.seats.map((id, i) => ({ t, id, i }))), a = any(sat.filter((s) => s.id)), b = any(sat), h = any(S.queue), n = X.history.length; S.view = any(["seat", "room"]); S.open = S.sel = null; S.just = null; X.S.going = null; if (!t) { X.add("round"); return "add"; }
  const op = any(["keep", "keep", "keep", "keep", "unseat", "seatFirst", "later", "split", "split", "another", "tryAt", "seatHere", "move", "move", "move", "bring", "fill", "cap", "cap", "shape", "layout", "turn", "add", "addFor", "remove", "dance", "name", "table", "again", "answer", "answer", "comes", "needs"]);
  switch (op) {
    case "keep": if (X.offerTable()) X.keep(); break; case "unseat": { const h = any(S.did); if (h) X.unseat(h); break; } case "seatFirst": if (h) X.seatFirst(h); break; case "later": X.later(); break; case "split": { const w = h && X.HH[S.queue[0]].whole; if (!w || S.queue.filter((q) => X.HH[q].whole === w).length === X.HH[w].people.length) X.split(); break; } case "another": X.another(); break; case "tryAt": if (h) X.tryAt(t.id); break; case "seatHere": S.view = "room"; S.open = t.id; X.seatHere(); break;
    case "move": case "bring": if (a) { S.carry = a.id; X.moveTo(b.t.id, b.i); if (op === "bring") X.bringThem(); S.carry = null; } break; case "fill": if (h && !b.id) { S.view = "room"; X.fillChair({ id: b.t.id, i: b.i }, X.HH[h].people[0]); } break; case "cap": X.setCap(t.id, any([1, -1])); break; case "shape": S.sel = t.id; X.setShape(any(["round", "long"])); break; case "layout": X.setLayout(any(["rounds", "long", "only"])); break; case "turn": S.sel = t.id; X.turnTable(); break;
    case "add": X.add(any(["round", "long"])); break; case "addFor": if (h) X.addFor(); break; case "remove": if (R() < .4 && S.tables.length > 3) { X.removeTable(t.id); if (S.going) X.moveOut(); } break; case "dance": X.toggleDance(); break; case "name": if (a) X.setPersonName(a.id, any(NEW).join(R() < .5 ? " " : "").slice(0, R() < .5 ? 40 : 5)); break; case "table": X.setTableName(t, any(["Fir", "Vine", "Moss", "Fern"])); break; case "again": if (R() < .2) X.startAgain(); break;
    /* somebody rings while they are seating */ case "answer": { const l = Object.keys(X.P); if (l.length) X.answered(R() < .8 && a ? a.id : any(l), any(["no", "no", "yes"])); break; } case "comes": { const l = Object.keys(X.D.S.gone); if (l.length) X.answered(any(l), "yes"); break; } case "needs": { const l = Object.keys(X.P); if (l.length) X.setNeeds(any(l), any(["a chair near the door", "", "No steps"])); break; }
  }
  return X.history.length !== n ? op : null;
};
/* lines as somebody types them, hours that are no hour, and people who may be gone by then */
const LINES = ["Granny's lift at 1, Rob", "6 pm speeches", "Cake at 11.30", "Bus for the guests at noon, 40 minutes", "Fireworks 10pm, Aoife and Rob", "last song 2am", "髪とメイク 8:00", "photos", "Granny's lift", "<b>Oak</b> at 3", "   "];
const run = (w, R) => {
  const St = w.Y.Store, { S } = St, any = (l) => l[Math.floor(R() * l.length)], x = any(S.list), id = x?.id || "cake", m = R() < .9 ? 5 * Math.floor(R() * 360) : any([-5, 1800, 1805, 90.5]), some = () => St.people(any(["a", "mar", "ro", "k", "s", "fi"])).slice(0, 1 + Math.floor(R() * 3)).map((p) => p.id), go = (...a) => St.change(...a);
  switch (any(["move", "move", "move", "after", "after", "usual", "usual", "long", "out", "out", "back", "add", "add", "add", "say", "place", "note", "who", "who", "give", "take", "along", "done", "done", "late", "hour", "evening"])) {
    case "move": return go("move", id, m); case "after": return go("move", id, x ? x.plan + any([-60, -15, 5, 15, 30, 90]) : m, true); case "usual": return go("usual", any(S.list.filter((y) => y.by === "run"))?.id || id); case "long": return go("long", id, any([0, 10, 45, 90, 1440, 1441]), R() < .5); case "out": return go("out", id); case "back": return go("back", any(S.out)?.id || id); case "add": return go("add", St.read(any(LINES)));
    case "say": return go("say", id, any(["", "Hen breakfast", "a".repeat(300), "Bouquets"])); case "place": return go("place", id, any(["", "St Brigid's", "The barn"])); case "note": return go("note", id, any(["", "By the side door", "b".repeat(900)])); case "who": return go("who", id, R() < .2 ? [] : some());
    case "give": return R() < .3 ? go("give", `wr-${crypto1(R)}`, S.day.today, "Auntie Noreen") : go("give", some()[0], S.day.today); case "take": return go("take", any(S.given)?.id); case "along": return go("along", any(["tables", "food"]), R() < .5); case "done": return go("done", id, R() < .7 ? m : null); case "late": return go("late", R() < .3 ? null : { from: Math.max(0, x ? x.plan : 0), by: any([10, 15, 20, 30]) });
    case "hour": return R() < .4 ? go("hour", "ceremony", any([660, 720, 780, 840, 870, 945, 1080])) : null; case "evening": return R() < .4 ? go("hour", "evening", any([1140, 1200, 1230, 1290])) : null;
  }
};
const crypto1 = (R) => ids(Math.floor(R() * 1e6)).randomUUID();
export const press = (w, R, tool) => ({ guests, money, seating, run })[tool](w, R);
