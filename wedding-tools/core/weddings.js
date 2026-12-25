/* === weddings ===
   The weddings somebody can open. Each is one wedding in all three tools: the same day, the same people, their money and their room.
   Guests come from Guests' own samples and costs from Money's, so nothing is written down twice. The chairs are here, by Guests' ids.
   What only one tool needs to try something out (cents, pounds, evening guests) stays with that tool, and the rest is Mara and Finn's then: see made() */
const TREES = ["Hazel", "Birch", "Rowan", "Ash", "Alder", "Oak", "Elm", "Yew", "Willow", "Beech", "Larch", "Maple", "Cherry", "Aspen", "Cedar", "Juniper", "Hawthorn", "Lime", "Sycamore", "Chestnut", "Pine", "Spruce", "Poplar", "Walnut", "Apple", "Pear", "Plum", "Damson", "Quince", "Medlar"], SMALL = ["Oak", "Elm", "Yew"];
/* a room with the couple at the top table. Seating lays it out the first time it sees it, because only Seating knows how big a table is (w: 0) */
const roomOf = (n = 9, seats = {}, more = {}) => {
  const table = (id, name, cap) => ({ id, name, cap, shape: "round", sides: 2, rot: 0, x: 0, y: 0, seats: [...(seats[id] || []), ...Array(cap).fill(null)].slice(0, cap) });
  return { tables: [{ ...table("top", "Top table", 8), ...(seats.top ? {} : { seats: [null, null, null, ...PAIR, null, null, null] }) }, ...TREES.slice(0, n - 1).map((t) => table(t.toLowerCase(), t, SMALL.includes(t) && n === 9 ? 8 : 10))],
    queue: [], offer: {}, mine: {}, did: [], dance: { on: true }, layout: "rounds", print: { nr: false }, every: false, w: 0, h: 0, freed: [], ...more };
};
/* p(3, 6) is p3 to p6 */
const p = (a, z = a) => Array.from({ length: z - a + 1 }, (_, i) => "p" + (a + i));
const MARAS = { top: [null, ...p(1, 2), ...PAIR, ...p(13, 14)], hazel: p(3, 12), birch: p(30, 39), rowan: [...p(17), ...p(15, 16)], ash: [...p(20, 21), ...p(27), ...p(22, 26), ...p(18, 19)], alder: p(40, 47), oak: p(48, 53), elm: p(55, 62), yew: p(63, 68) };
const maraRoom = (queue = ["h12", "h23"]) => roomOf(9, MARAS, { queue, offer: { h12: "rowan", h23: "oak" } }); // the O'Briens and Kevin still have no chair
/* A room for a list nobody has seated yet: a family side by side, where most of their own crowd is. The last few of those who said yes are left for whoever opens it */
const filled = (W, left) => {
  const R = copy(W.room), who = new Map([...mayCome(W.people)].map(([id, { h }]) => [id, h])), hs = W.people.households.map((h) => ({ h, ids: h.people.map((p) => p.id).filter((id) => who.has(id)) })).filter((x) => x.ids.length), last = hs.filter((x) => x.h.people.some((p) => p.reply === "yes")).slice(-left);
  for (const { h, ids } of hs.filter((x) => !last.includes(x))) {
    const run = (t) => t.seats.findIndex((_, i) => i + ids.length <= t.cap && ids.every((_, k) => t.seats[i + k] === null)), like = (t) => t.seats.filter((id) => id && who.get(id)?.group === h.group).length, own = (t) => like(t) || (t.seats.some(Boolean) ? -1 : 0);
    const t = R.tables.filter((t) => t.id !== "top" && run(t) >= 0).sort((a, b) => own(b) - own(a))[0]; if (t) { const i = run(t); ids.forEach((id, k) => { t.seats[i + k] = id; }); }
  }
  return { ...W, room: R };
};
const CODE = /<[/\w]/, odd = (g, m) => filled(joined(g, m, roomOf()), 3);
const joined = (g, m, room) => settle({ rev: 0, day: dayIn(g, m.cur), people: peopleIn(g), money: moneyIn(m), room, run: Run.NONE });
const ALL = {
  mara: () => ({ ...joined(G.WEDDINGS.mara(), M.WEDDINGS.mara(), maraRoom()), run: { ...Run.NONE, list: [["flowers", "p3"], ["dress", "p3"], ["guests", "p72"], ["photos", "p3"], ["tables", "p72"], ["speeches", "p72"], ["cut", "p3"]].map(([id, who]) => ({ id, who: [who] })) } }), // on the day Aoife, her sister, and Liam, his best man, look after these
  empty: () => joined(G.WEDDINGS.empty(), M.WEDDINGS.empty(), roomOf()),
  building: () => joined(G.WEDDINGS.building(), M.WEDDINGS.three(), roomOf()),
  big: () => { const m = M.WEDDINGS.sixty(); m.budget = 9000000; m.costs.unshift(M.WEDDINGS.mara().costs.find((c) => c.id === "dinner")); return filled(joined(G.WEDDINGS.big(), m, roomOf(29)), 12); },
  names: () => odd(G.WEDDINGS.names(), M.WEDDINGS.names()),
  /* the one in the menu. names is the same with code among the words, to see that they stay words: only the checks open that one */
  unusual: () => { const m = M.WEDDINGS.names(), own = M.WEDDINGS.mara().costs, g = JSON.parse(JSON.stringify(G.WEDDINGS.names(), (_, v) => (typeof v === "string" ? v.replace(/^<b>(\w+)<\/b>$/, "$1") : v))); g.households = g.households.filter((h) => !CODE.test(JSON.stringify(h)));
    for (const c of m.costs) { const o = own.find((o) => o.id === c.id); if (CODE.test(c.name)) c.name = o.name; c.quotes?.forEach((q, i) => { if (CODE.test(q.who)) q.who = o.quotes[i].who; }); } return odd(g, m); },
  /* 20 August: the day to answer by has passed, and so has the day of two bills */
  late: () => joined(G.WEDDINGS.late(), M.WEDDINGS.mara(), maraRoom(["h23", "h12"])), // Kevin has said yes, the O'Briens haven't replied: he is first
  /* Everybody had a chair and every bill of before today is paid, when Luke said no and Tom Ryan yes */
  changed: () => {
    const all = { ...MARAS, rowan: [...MARAS.rowan, ...p(28, 29)], oak: [...MARAS.oak, ...p(54)] }, W = joined(G.WEDDINGS.changed(), M.WEDDINGS.done(), roomOf(9, all)), S = copy(moneyOf(W));
    for (let x; (x = M.duePays(S).find((x) => x.due && x.due < S.today)); ) M.CHANGE.pay(S, x.p.id, { on: x.due });
    return settle({ ...W, money: moneyIn(S) });
  },
};
/* as the menu of all three calls them */
const MENU = [["mara", "Mara and Finn"], ["empty", "Nobody yet"], ["building", "Still making the list"], ["big", "A big wedding"], ["unusual", "Unusual names"], ["late", "Many still to reply"], ["changed", "The week before"]];
/* w, asked for by one of the tools. One that only this tool has is its own part of it, with Mara and Finn's for the rest */
const made = (w, own = null) => {
  if (Object.hasOwn(ALL, w)) return { name: w, W: ALL[w]() }; if (!own || typeof w !== "string" || !Object.hasOwn(own.all, w)) return { name: "mara", W: ALL.mara() };
  const S = own.all[w](), X = ALL.mara();
  return { name: w, W: own.part === "guests" ? filled1(joined(S, M.WEDDINGS.mara(), roomOf())) : settle({ ...X, day: { ...X.day, ...pick(S, ["cur", "couple", "called", "host", "place", "today", "day"]) }, money: moneyIn(S) }) };
};
const filled1 = (W) => filled(W, 0);
