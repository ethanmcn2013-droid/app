/* ===== sample weddings =====
   The first is Mara and Finn's. The rest are awkward on purpose: open the demo with ?w=<name>.
   Written in whole euro or pounds for reading, turned into cents once, here. */
const wedding = (o) => {
  const c100 = (n) => n == null ? null : Math.round(n * 100);
  uidN = 0;
  const S = { v: 1, rev: 0, cur: o.cur || "EUR", couple: o.couple || ["Mara", "Finn"], place: o.place || "The Orchard", today: o.today || "2026-07-16", day: o.day || "2026-10-03", budget: c100(o.budget), ...(o.aside ? { aside: c100(o.aside) } : {}),
    guests: { adults: 56, children: 4, adultsWaiting: 10, childrenWaiting: 0, ...(o.guests || {}) }, later: [], people: [], costs: [], ...(o.usual ? { usual: true } : {}) };
  /* who gives how much, and what of that is still to come: [day, amount]. All the rest is here. The first are the two of them, and theirs is whatever the others don't give */
  (o.people || []).forEach(([id, name, gives, still = []], k) => S.people.push({ id, name, promised: k ? c100(gives) : null, for: null, gifts: still.map(([due, a], i) => ({ id: `${id}-c${i}`, amount: c100(a), due, on: null })) }));
  (o.costs || []).forEach(([id, name, g, state, amount, x = {}]) => S.costs.push({
    id, name, group: GROUPS[g], state, amount: c100(amount), guess: c100(x.guess ?? amount), head: x.head ? { adult: c100(x.head[0]), child: c100(x.head[1]) } : null,
    who: x.who || null, phone: x.phone || null, email: x.email || null, note: x.note || null, split: x.split ? x.split.map(([from, a]) => ({ from, amount: c100(a) })) : null,
    quotes: (x.quotes || []).map(([who, a, note], i) => ({ id: `${id}-q${i}`, who, amount: c100(a), note: note || "" })),
    /* [label, amount or "rest", due, paid on, whose money] */
    pays: (x.pays || []).map(([label, a, due, paid = null, from = "us"], i) => ({ id: `${id}-p${i}`, label, amount: a === "rest" ? 0 : c100(a), due, paid, parts: paid ? (Array.isArray(from) ? from.map(([f, n]) => ({ from: f, amount: c100(n) })) : [{ from, amount: c100(a) }]) : [], rest: a === "rest" })),
    ...(state === "cancelled" ? { kept: c100(x.kept), refunded: x.refunded || null, backTo: (x.backTo || []).map(([from, a]) => ({ from, amount: c100(a) })) } : {}),
  }));
  for (const c of S.costs) c.guess ??= noPrice(c) ? null : priceOf(S, c); // what they planned is the price as it stands, unless a wedding says otherwise
  return level(S);
};
const MARA = {
  budget: 24500,
  people: [
    ["us", "Our savings", 17500],
    ["mp", "Mara's mam", 4000],
    ["fp", "Finn's parents", 3000, [["2026-09-01", 3000]]],
  ],
  costs: [
    ["venue", "Venue hire", 0, "agreed", 4500, { who: "The Orchard", phone: "056 555 0142", email: "events@theorchard.example", pays: [["Deposit", 1500, "2026-03-12", "2026-03-12", "mp"], ["Last payment", "rest", "2026-09-04"]] }],
    ["dinner", "Dinner and drinks", 0, "agreed", null, { who: "The Orchard", phone: "056 555 0142", email: "events@theorchard.example", head: [95, 40], note: "Final numbers go to The Orchard two weeks before.", pays: [["In full", "rest", "2026-09-19"]] }],
    ["cake", "Cake", 0, "guess", 450],
    ["photo", "Photography", 1, "agreed", 1800, { who: "Lark Studio", phone: "087 555 0119", email: "hello@larkstudio.example", note: "13:00 to 21:00, two photographers.", pays: [["Deposit", 450, "2026-04-20", "2026-04-20", "us"], ["Second payment", 450, "2026-07-24"], ["Last payment", "rest", "2026-09-25"]] }],
    ["music", "Music", 1, "guess", 2200, { quotes: [["The Night Owls", 2850, "Five-piece band, two sets, then a DJ until 1am."], ["Halfway Home", 2100, "Four-piece band, one long set, playlist after."]] }],
    ["flowers", "Flowers", 2, "agreed", 1200, { who: "Wild Stem", phone: "085 555 0177", email: "orders@wildstem.example", pays: [["Deposit", 300, "2026-05-08", "2026-05-08", "mp"], ["Last payment", "rest", "2026-09-18"]] }],
    ["outfits", "Outfits", 2, "agreed", 1750, { who: "Willow Bridal", phone: "056 555 0163", email: "fittings@willowbridal.example", pays: [["Deposit", 1000, "2026-02-27", "2026-02-27", "mp"], ["Last payment", "rest", "2026-08-14"]] }],
    ["hair", "Hair and make-up", 2, "guess", 500],
    ["invites", "Invitations", 2, "agreed", 380, { who: "Paper and Pine", email: "print@paperandpine.example", pays: [["In full", 380, "2026-06-02", "2026-06-02", "us"]] }],
    ["ceremony", "Ceremony", 3, "agreed", 700, { who: "Oak Ceremonies", phone: "086 555 0108", email: "aine@oakceremonies.example", pays: [["Deposit", 350, "2026-03-30", "2026-03-30", "us"], ["Last payment", "rest", "2026-08-21"]] }],
    ["rings", "Rings", 3, "agreed", 1600, { who: "Fern and Gold", pays: [["In full", 1600, "2026-05-22", "2026-05-22", "us"]] }],
    ["transport", "Transport", 3, "guess", 600],
  ],
};
const but = (f) => { const o = clone(MARA); f(o, (id) => o.costs.find((c) => c[0] === id)); return o; };
const SIXTY = ["Church donation", "Sacristan", "Organist", "Marriage notice", "Order of service", "Candles", "Registrar", "Rehearsal dinner", "Welcome drinks", "Late food", "Corkage", "Cake stand hire", "Coffee cart", "Ice cream van", "Children's meals", "Supplier meals", "Second photographer", "Video", "Photo booth", "Prints and album", "DJ", "String trio", "Sound hire", "Bouquets", "Buttonholes", "Table flowers", "Arch flowers", "Dress", "Alterations", "Veil", "Shoes", "Finn's suit", "Ushers' suits", "Bridesmaids' dresses", "Hair trial", "Make-up trial", "Nails", "Rings, engraving", "Save the dates", "Postage", "Menus", "Place names", "Sign for the door", "Table hire", "Chair hire", "Linen", "Lights", "Bunting", "Favours", "Guest book", "Wedding cars", "Bus for guests", "Taxi account", "Rooms for parents", "Our room", "Insurance", "Gifts for the bridal party", "Cards for parents", "Tips", "Honeymoon deposit"];
const WEDDINGS = {
  mara: () => wedding(MARA),
  empty: () => wedding({ budget: null, usual: true, guests: { adults: 0, children: 0, adultsWaiting: 0, childrenWaiting: 0 } }),
  total: () => wedding({ budget: 20000, usual: true, people: [["us", "Our savings", 20000]] }),
  three: () => wedding({ budget: 12000, people: [["us", "Our savings", 12000, [["2026-09-01", 9000]]]], costs: [["venue", "Venue", 0, "agreed", 6000, { who: "The Orchard", pays: [["Deposit", 1000, "2026-05-01", "2026-05-01"], ["Last payment", "rest", "2026-09-10"]] }], ["photo", "Photographer", 1, "guess", 1500], ["dress", "Dress", 2, "guess", null]] }),
  sixty: () => wedding({ budget: 62000, people: MARA.people.map((p) => p[0] === "us" ? ["us", "Our savings", 55000, [["2026-09-01", 25000]]] : p), costs: SIXTY.map((n, i) => { const a = 120 + ((i * 7919) % 47) * 37, k = i % 5; return [`s${i}`, n, Math.floor(i / 15), k < 2 ? "guess" : "agreed", a, k < 2 ? {} : { who: ["Byrne and Daughters", "Keane's", "Daly Brothers", "Nolan and Shaw", "Ryan's"][i % 5], pays: k === 2 ? [["In full", a, "2026-05-01", "2026-05-01"]] : [["Deposit", Math.round(a / 4), "2026-04-01", "2026-04-01"], ["Last payment", "rest", addDays("2026-07-20", (i * 5) % 70)]] }]; }) }),
  over: () => wedding(but((o, c) => { o.budget = 18000; c("music")[5] = {}; c("music")[4] = 4200; })),
  late: () => wedding(but((o, c) => { c("photo")[5].pays[1][2] = "2026-07-10"; c("ceremony")[5].pays[1][2] = "2026-07-14"; })),
  /* just in time. Send Finn's parents' money ten days later, and the venue can't be paid */
  short: () => wedding(but((o) => { o.people[0] = ["us", "Our savings", 17500, [["2026-09-18", 12220]]]; })),
  /* money kept for surprises, and the costs have grown into it */
  kept: () => wedding(but((o, c) => { o.aside = 1000; c("music")[4] = 3700; })),
  cents: () => wedding(but((o, c) => { o.budget = 24499.99; c("invites")[4] = 384.6; c("invites")[5].pays[0][1] = 384.6; c("flowers")[4] = 1187.35; c("photo")[4] = 1799.5; c("cake")[4] = 442.75; c("dinner")[5].head = [94.5, 39.95]; })),
  pounds: () => wedding({ ...MARA, cur: "GBP" }),
  parent: () => wedding(but((o, c) => { o.people[1] = ["mp", "Mara's mam", 6000, [["2026-08-20", 3200]]]; })),
  split: () => wedding(but((o, c) => { c("dinner")[5].split = [["us", 2430], ["mp", 2000], ["fp", 2000]]; o.people[2] = ["fp", "Finn's parents", 3000, [["2026-09-01", 2000]]]; o.people[1] = ["mp", "Mara's mam", 5000]; })),
  cancelled: () => wedding(but((o, c) => { c("flowers")[3] = "cancelled"; Object.assign(c("flowers")[5], { kept: 200, backTo: [["mp", 100]] }); c("flowers")[5].pays.pop(); o.costs.splice(6, 0, ["flowers2", "New flowers", 2, "guess", 1000]); })),
  names: () => wedding(but((o, c) => { o.people[1][1] = "Mara's grandmother and grand-uncle Fiachra Ó Maoilchiaráin of Ballyvaughan"; o.people[2][1] = "والدا فين"; c("photo")[5].who = "Lark & Daughters Photographic Studio and Darkroom (Kilkenny) Limited"; c("cake")[1] = "<img src=x onerror=\"window.__hit=1\"><b>Cake</b>"; c("music")[5].quotes[0][0] = "</script><script>window.__hit=1</script>"; c("hair")[1] = "髪とメイク、着付け、そしてリハーサル"; c("outfits")[1] = "Kleidungsstückeänderungsschneidereirechnung"; c("transport")[1] = "Two vintage buses, a horse, and a taxi home for everybody who lives further than Kilkenny"; })),
  done: () => wedding(but((o, c) => { o.people.forEach((p) => { p[3] = []; }); for (const id of ["cake", "hair", "transport", "music"]) { const x = c(id); x[3] = "agreed"; x[5] = { who: { cake: "Sugar and Rye", hair: "Aoife Nolan", transport: "Barrow Cars", music: "Halfway Home" }[id], guess: x[4], pays: [["In full", id === "music" ? 2100 : x[4], "2026-08-20", null, id === "music" ? "fp" : "us"]] }; if (id === "music") x[4] = 2100; } })),
};
/* the finished wedding: everything agreed, every payment made */
WEDDINGS.paid = () => { const S = WEDDINGS.done(); for (;;) { const x = duePays(S)[0]; if (!x) break; CHANGE.pay(S, x.p.id); } return S; };
