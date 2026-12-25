/* === samples ===
   Weddings for the test page and for the tests, never for the app: one wedding on different days, and what the server gives along with it.
     HomeSamples.NAMES            what `&home=<name>` may say
     HomeSamples.make(name, base) { W, home, can }. base: the sample wedding of the three tools. home: what CORE.core.home is, everything in memory. can: what CORE.core.can is, or null
     HomeSamples.VIEWS[name](to)  the view of the mockup's six days, written out by hand. The rules are held against them (build/home.test.mjs)
   Everybody in here is invented. The photos are the ones of the app's own sample wedding */
const HomeSamples = (() => {
  const PHOTOS = "../public/demo/mara-finn/", pic = (n) => ({ large: `${PHOTOS}${n}-1536.webp`, small: `${PHOTOS}${n}-960.webp`, width: 1536, height: 1024 });
  /* one thing. Most of it is the same for all of them */
  const thing = (id, art, name, line, short, state, facts, o = {}) => ({ id, art, name, line, short, hot: false, state, facts, do: null, choices: null, say: `${name}, ${state === "settled" ? "settled" : state === "next" ? "next" : "still open"}${line ? `: ${line}` : ""}.`, ...o });
  const fact = (to) => (what, more, word, page) => ({ what, more, word, href: to(page) });
  const tick = (word, id) => ({ word, op: ["tick", id] }), book = (cost, task = null) => ({ word: "It’s booked", op: ["book", cost, task] }), paid = (word, cost, pay) => ({ word: `We’ve paid ${word}`, op: ["pay", cost, pay] });
  const OFFERS = [
    { id: "music-q0", name: "The Night Owls", price: "€2,850", note: "Five-piece band, two sets, then a DJ until 1am", leaves: "leaves €1,740", thing: "band", op: ["pick", "music", "music-q0", "band"] },
    { id: "music-q1", name: "Halfway Home", price: "€2,100", note: "Four-piece band, one long set, playlist after", leaves: "leaves €2,490", thing: "band", op: ["pick", "music", "music-q1", "band"] },
  ];

  const VIEWS = {
    today: (to, f = fact(to)) => ({
      today: "2026-07-16", day: "2026-10-03", left: 79, phase: "before", canDate: true, can: true,
      head: { big: "79", words: "days to go", line: "Saturday 3 October, The Orchard", short: "Saturday 3 October" },
      next: { key: "task:menu", thing: "table", when: "Next, for tomorrow", title: "Read the menu", line: "Finn wrote it this morning.", list: ["Smoked salmon, dill and brown bread", "Roast lamb with rosemary, or mushroom and chestnut pie", "Pavlova with the last of the summer berries"], choices: null, do: tick("Looks good", "menu"), more: { word: "Open the task", href: to("/tasks/menu") }, soon: true },
      calm: null,
      things: [
        thing("car", "transport", "Car", "Finn, by 14 August", "by 14 August", "open", [f("Book the car", "Finn, by 14 August", "Tasks", "/tasks/car"), f("About €600", "nobody has it yet", "Money", "/money?cost=transport")], { do: book("transport", "car") }),
        thing("flowers", "flowers", "Flowers", "Wild Stem", "Wild Stem", "settled", [f("€900 by 18 September", "€1,200 in all, €300 paid", "Money", "/money?cost=flowers"), f("Send the florist the colours", "done on Tuesday", "Tasks", "/tasks/colours")]),
        thing("hair", "scent", "Hair and make-up", "you, by 31 July", "by 31 July", "open", [f("Book hair and make-up", "you, by 31 July", "Tasks", "/tasks/hair"), f("About €500", "nobody has it yet", "Money", "/money?cost=hair")], { do: book("hair", "hair") }),
        thing("cake", "cake", "Cake", "Finn, by Monday", "by Monday", "open", [f("Shortlist two bakers", "Finn, by Monday", "Tasks", "/tasks/bakers"), f("About €450", "nobody has it yet", "Money", "/money?cost=cake"), f("Cake tasting", "8 August, in 23 days", "Timeline", "/timeline")], { do: book("cake", "bakers") }),
        thing("camera", "photo", "Photographer", "€450 by 24 July", "€450 due", "settled", [f("€450 by 24 July", "€1,800 in all, €450 paid", "Money", "/money?cost=photo"), f("Book the photographer", "done on 20 April", "Tasks", "/tasks/photographer")], { do: paid("€450", "photo", "photo-p1") }),
        thing("suit", "suit", "The suit", "fitting on 25 July", "on 25 July", "open", [f("Suit fitting", "Finn, 25 July at 11:00", "Tasks", "/tasks/suit")], { do: tick("It fits", "suit") }),
        thing("rings", "rings", "Ceremony", "by 21 August", "by 21 August", "settled", [f("Write the ceremony", "you, by 21 August", "Tasks", "/tasks/words"), f("Collect the marriage form", "both, by 2 September", "Tasks", "/tasks/form"), f("€350 by 21 August", "€700 in all, €350 paid", "Money", "/money?cost=ceremony"), f("Rings: €1,600", "all paid", "Money", "/money?cost=rings")], { do: tick("It’s written", "words") }),
        thing("dress", "outfits", "The dress", "Willow Bridal", "Willow Bridal", "settled", [f("€750 by 14 August", "€1,750 in all, €1,000 paid", "Money", "/money?cost=outfits"), f("Book the second dress fitting", "done on Tuesday", "Tasks", "/tasks/fitting"), f("The dress", "20 June", "Timeline", "/timeline")], { do: paid("€750", "outfits", "outfits-p1") }),
        thing("table", "table", "Dinner for 60", "menu, tomorrow", "tomorrow", "next", [f("60 are coming to dinner", "10 still to answer", "Guests", "/guests"), f("57 have a chair", "3 still need one", "Seating", "/seating"), f("€6,430 by 19 September", "nothing paid yet", "Money", "/money?cost=dinner"), f("Read the menu", "you, tomorrow", "Tasks", "/tasks/menu")], { half: true, hot: true, do: tick("Looks good", "menu") }),
        thing("band", "music", "Band", "both, by Sunday", "by Sunday", "open", [f("Choose the band", "both, by Sunday", "Tasks", "/tasks/band"), f("First dance song", "both, by 28 August", "Tasks", "/tasks/dance"), f("About €2,200", "two offers", "Money", "/money?cost=music")], { hot: true, choices: OFFERS }),
      ],
      photo: { id: "cake", ...pic("cake"), name: "Cake tasting", line: "in 23 days", href: to("/timeline") },
      foot: [
        { id: "guests", big: "67", words: "are coming", line: "12 to answer by 14 August", news: "3 new since Tuesday: Niall, Orla and Tom", href: to("/guests") },
        { id: "chairs", big: "3", words: "need a chair", line: "57 have one", news: null, href: to("/seating") },
        { id: "money", big: "€2,390", words: "left over", line: "€5,580 is paid", news: null, href: to("/money") },
        { id: "tasks", big: "18", words: "tasks done", line: "8 to do, 2 in progress, 1 to check, 2 waiting", news: null, href: to("/tasks") },
      ],
    }),

    early: (to, f = fact(to)) => ({
      today: "2026-03-21", day: "2026-10-03", left: 196, phase: "before", canDate: true, can: true,
      head: { big: "196", words: "days to go", line: "Saturday 3 October, The Orchard", short: "Saturday 3 October" },
      next: null,
      calm: { title: "Nothing needs you this week", line: "Your next one is for Monday 30 March.", dates: [
        { when: "30 March", what: "Book the celebrant", thing: "rings", href: to("/tasks/celebrant") }, { when: "12 April", what: "The guest list", thing: null, href: to("/tasks/list") },
        { when: "20 April", what: "Finn: book the photographer", thing: "camera", href: to("/tasks/photographer") }, { when: "14 August", what: "€750 to Willow Bridal", thing: "dress", href: to("/money?cost=outfits") }] },
      things: [
        thing("car", "transport", "Car", "not booked yet", "not yet", "open", [f("About €600", "nobody has it yet", "Money", "/money?cost=transport")], { do: book("transport") }),
        thing("flowers", "flowers", "Flowers", "not booked yet", "not yet", "open", [f("About €1,200", "nobody has it yet", "Money", "/money?cost=flowers")], { do: book("flowers") }),
        thing("hair", "scent", "Hair and make-up", "not booked yet", "not yet", "open", [f("About €500", "nobody has it yet", "Money", "/money?cost=hair")], { do: book("hair") }),
        thing("cake", "cake", "Cake", "not booked yet", "not yet", "open", [f("About €450", "nobody has it yet", "Money", "/money?cost=cake")], { do: book("cake") }),
        thing("camera", "photo", "Photographer", "Finn, by 20 April", "by 20 April", "open", [f("Book the photographer", "Finn, by 20 April", "Tasks", "/tasks/photographer"), f("About €1,800", "nobody has it yet", "Money", "/money?cost=photo")], { do: book("photo", "photographer") }),
        thing("rings", "rings", "Ceremony", "by 30 March", "by 30 March", "open", [f("Book the celebrant", "you, by 30 March", "Tasks", "/tasks/celebrant"), f("About €700", "nobody has it yet", "Money", "/money?cost=ceremony")], { do: book("ceremony", "celebrant") }),
        thing("dress", "outfits", "The dress", "Willow Bridal", "Willow Bridal", "settled", [f("€750 by 14 August", "€1,750 in all, €1,000 paid", "Money", "/money?cost=outfits"), f("Order the dress", "done on 27 February", "Tasks", "/tasks/dress")]),
        thing("place", "venue", "The place", "The Orchard", "The Orchard", "settled", [f("€3,000 by 4 September", "€4,500 in all, €1,500 paid", "Money", "/money?cost=venue"), f("Book the venue", "done on 12 March", "Tasks", "/tasks/venue"), f("Venue booked", "14 March", "Timeline", "/timeline")]),
        thing("band", "music", "Band", "not booked yet", "not yet", "open", [f("About €2,200", "nobody has it yet", "Money", "/money?cost=music")], { do: book("music") }),
      ],
      photo: { id: "venue", ...pic("venue"), name: "Venue booked", line: "14 March", href: to("/timeline") },
      foot: [
        { id: "guests", big: "34", words: "on the list", line: "nobody is asked yet", news: null, href: to("/guests") },
        { id: "chairs", big: null, words: "Set out the tables", line: "It can wait for the answers", news: null, href: to("/seating") },
        { id: "money", big: "€2,390", words: "left over", line: "€2,500 is paid", news: null, href: to("/money") },
        { id: "tasks", big: "5", words: "tasks done", line: "2 to do, 2 in progress", news: null, href: to("/tasks") },
      ],
    }),

    first: (to) => ({
      today: "2026-01-06", day: null, left: null, phase: "nodate", canDate: true, can: true,
      head: { big: null, words: "When is the day?", line: "", short: "" },
      next: { key: "begin:money", thing: null, when: "To begin with", title: "Write down your first booking", line: "What is booked is drawn in the picture.", list: [], choices: null, do: null, more: { word: "Open Money", href: to("/money") }, soon: false },
      calm: null,
      things: [thing("rings", "rings", "Ceremony", "", "", "settled", []), thing("place", "venue", "The place", "not booked yet", "not yet", "open", [])],
      photo: null,
      foot: [
        { id: "guests", big: null, words: "Start the guest list", line: "It takes a minute", news: null, href: to("/guests") },
        { id: "chairs", big: null, words: "Set out the tables", line: "It can wait for the answers", news: null, href: to("/seating") },
        { id: "money", big: null, words: "Set your budget", line: "Or write down what it costs", news: null, href: to("/money") },
        { id: "tasks", big: null, words: "Write down a task", line: "There are none yet", news: null, href: to("/tasks") },
      ],
    }),

    week: (to, f = fact(to)) => ({
      today: "2026-09-28", day: "2026-10-03", left: 5, phase: "week", canDate: true, can: true,
      head: { big: "5", words: "days to go", line: "Saturday 3 October, The Orchard", short: "Saturday 3 October" },
      next: { key: "task:pack", thing: null, when: "Next, by Friday", title: "Pack for the night", line: "You and Finn.", list: [], choices: null, do: tick("It’s packed", "pack"), more: { word: "Open the task", href: to("/tasks/pack") }, soon: true,
        dates: [{ when: "Tomorrow", what: "Finn: pick up the suits", thing: "suit", href: to("/tasks/suits") }, { when: "Friday", what: "Rehearsal dinner", thing: "photo", href: to("/timeline") }, { when: "Saturday", what: "The ceremony, at 2:00", thing: "rings", href: to("/timeline") }] },
      calm: null,
      things: [
        thing("car", "transport", "Car", "Wicklow Classic Cars", "Wicklow…", "settled", [f("€580", "all paid", "Money", "/money?cost=transport")]),
        thing("flowers", "flowers", "Flowers", "Wild Stem", "Wild Stem", "settled", [f("€1,200", "all paid", "Money", "/money?cost=flowers"), f("Send the florist the colours", "done on 14 July", "Tasks", "/tasks/colours")]),
        thing("hair", "scent", "Hair and make-up", "The Blush Room", "Blush Room", "settled", [f("€520", "all paid", "Money", "/money?cost=hair")]),
        thing("cake", "cake", "Cake", "Flour and Bloom", "Flour and Bloom", "settled", [f("€460", "all paid", "Money", "/money?cost=cake")]),
        thing("camera", "photo", "Photographer", "Lark Studio", "Lark Studio", "settled", [f("€1,800", "all paid", "Money", "/money?cost=photo")]),
        thing("suit", "suit", "The suits", "Finn, tomorrow", "tomorrow", "open", [f("Pick up the suits", "Finn, tomorrow", "Tasks", "/tasks/suits")], { hot: true, do: tick("Done", "suits") }),
        thing("rings", "rings", "Ceremony", "Oak Ceremonies", "Oak Ceremonies", "settled", [f("€700", "all paid", "Money", "/money?cost=ceremony")]),
        thing("dress", "outfits", "The dress", "Willow Bridal", "Willow Bridal", "settled", [f("€1,750", "all paid", "Money", "/money?cost=outfits")]),
        thing("table", "table", "Dinner for 64", "The Orchard", "The Orchard", "settled", [f("64 are coming to dinner", "everybody has answered", "Guests", "/guests"), f("64 have a chair", "everybody has one", "Seating", "/seating"), f("€6,860", "all paid", "Money", "/money?cost=dinner")]),
        thing("band", "music", "Band", "The Night Owls", "Night Owls", "settled", [f("€2,850", "all paid", "Money", "/money?cost=music")]),
      ],
      photo: { id: "dinner", ...pic("toast"), name: "Rehearsal dinner", line: "on Friday", href: to("/timeline") },
      foot: [
        { id: "guests", big: "73", words: "are coming", line: "everybody has answered", news: null, href: to("/guests") },
        { id: "chairs", big: "64", words: "have a chair", line: "everybody at dinner", news: null, href: to("/seating") },
        { id: "money", big: "€1,300", words: "left over", line: "everything is paid", news: null, href: to("/money") },
        { id: "tasks", big: "31", words: "tasks done", line: "2 to do", news: null, href: to("/tasks") },
      ],
    }),

    wedding: (to, f = fact(to)) => {
      const was = VIEWS.week(to, f);
      return { ...was, today: "2026-10-03", left: 0, phase: "day", head: { big: "2:00", words: "the ceremony", line: "The Orchard", short: "The Orchard" },
        next: { key: "day", thing: null, when: "Today", title: "Nothing for you to do", line: "Have a beautiful day.", list: [], choices: null, do: null, more: null, soon: false },
        things: was.things.map((t) => (t.id === "suit" ? thing("suit", "suit", "The suits", "ready", "ready", "settled", [f("Pick up the suits", "done on Tuesday", "Tasks", "/tasks/suits")]) : t)),
        photo: { ...was.photo, line: "yesterday" }, foot: was.foot.map((x) => (x.id === "tasks" ? { ...x, big: "33", line: "nothing left to do" } : x)) };
    },

    after: (to, f = fact(to)) => {
      const was = VIEWS.week(to, f);
      return { ...was, today: "2026-10-04", left: -1, phase: "after", head: { big: "Married", words: "yesterday", line: "The Orchard, 73 people were there", short: "The Orchard" }, next: null,
        calm: { title: "Nothing needs you this week", line: "Your next one is for Saturday 31 October.", dates: [{ when: "Tomorrow", what: "Finn: bring the suits back", thing: null, href: to("/tasks/back") }, { when: "31 October", what: "Thank-you cards", thing: "invites", href: to("/tasks/cards") }] },
        things: [thing("invites", "invites", "Thank-you cards", "both, by 31 October", "by 31 October", "open", [f("Thank-you cards", "both, by 31 October", "Tasks", "/tasks/cards")], { do: tick("They’re written", "cards") }), ...was.things.filter((t) => !["car", "hair", "suit", "dress"].includes(t.id)).flatMap((t) => (t.id === "table" ? [thing("rooms", "key", "Rooms", "booked", "booked", "settled", [f("Ten rooms at the Glen View Hotel", "done on 20 September", "Tasks", "/tasks/rooms")]), t] : t))],
        photo: { id: "day", ...pic("wedding-day-c"), name: "The wedding day", line: "yesterday", href: to("/timeline") },
        foot: [{ id: "guests", big: "73", words: "came", line: "64 to dinner, 9 in the evening", news: null, href: to("/guests") }, { id: "chairs", big: "64", words: "had a chair", line: "at 9 tables", news: null, href: to("/seating") }, was.foot[2], { id: "tasks", big: "33", words: "tasks done", line: "2 to do", news: null, href: to("/tasks") }] };
    },
  };

  /* ---------- the weddings themselves ---------- */
  const MARA = "u-mara", FINN = "u-finn", BOTH = [MARA, FINN], COLUMNS = [["todo", "To do"], ["doing", "In progress"], ["check", "To check"], ["waiting", "Waiting"], ["done", "Done"]].map(([key, name]) => ({ key, name, done: key === "done" }));
  const couple = (me) => [{ id: MARA, first: "Mara", me: me === MARA, couple: 0 }, { id: FINN, first: "Finn", me: me === FINN, couple: 1 }];
  const task = (id, title, column, due, who, o = {}) => ({ id, title, note: null, column, done: column === "done", due, at: null, who, milestone: false, repeats: false, finished: null, ...o }), done = (l) => l.map(([id, title, who, finished]) => task(id, title, "done", finished, who, { finished }));
  const DONE = [["pick", "Pick the day", BOTH, "2026-01-11"], ["budget", "Set the budget", BOTH, "2026-01-18"], ["visit", "Visit three places", BOTH, "2026-02-08"], ["dress", "Order the dress", [MARA], "2026-02-27"], ["venue", "Book the venue", BOTH, "2026-03-12"], ["celebrant", "Book the celebrant", [MARA], "2026-03-30"], ["meet", "Meet two photographers", [FINN], "2026-04-12"], ["list", "The guest list", BOTH, "2026-04-14"], ["photographer", "Book the photographer", [FINN], "2026-04-20"], ["ask", "Ask Aoife and Liam", BOTH, "2026-04-26"], ["save", "Save the dates", [MARA], "2026-05-02"], ["florist", "Choose the florist", [MARA], "2026-05-08"], ["rings", "Order the rings", [FINN], "2026-05-22"], ["print", "Print the invitations", [FINN], "2026-06-02"], ["invites", "Invitations", BOTH, "2026-06-27"], ["notice", "Give notice to the registrar", BOTH, "2026-07-01"], ["fitting", "Book the second dress fitting", [MARA], "2026-07-14"], ["colours", "Send the florist the colours", [MARA], "2026-07-14"]];
  const OPEN = [
    task("menu", "Read the menu", "check", "2026-07-17", [MARA], { note: "Finn wrote it this morning.\nSmoked salmon, dill and brown bread\nRoast lamb with rosemary, or mushroom and chestnut pie\nPavlova with the last of the summer berries" }),
    task("band", "Choose the band", "doing", "2026-07-19", BOTH, { note: "Finn wrote: the second one was better live." }), task("bakers", "Shortlist two bakers", "todo", "2026-07-20", [FINN], { note: "For the tasting on 8 August." }), task("suit", "Suit fitting", "todo", "2026-07-25", [FINN], { at: "11:00", note: "With Liam." }),
    task("hair", "Book hair and make-up", "todo", "2026-07-31", [MARA]), task("car", "Book the car", "todo", "2026-08-14", [FINN]), task("words", "Write the ceremony", "doing", "2026-08-21", [MARA], { note: "With Oak Ceremonies." }), task("dance", "First dance song", "todo", "2026-08-28", BOTH), task("form", "Collect the marriage form", "todo", "2026-09-02", BOTH), task("order", "Order of service", "todo", "2026-09-11", [MARA]),
    task("rooms", "Ten rooms at the Glen View Hotel", "waiting", null, [FINN]), task("parking", "Where people park", "waiting", null, [MARA]), task("small", "Something small for each guest", "todo", null, [MARA]),
  ];
  const MOMENTS = [["engaged", "We got engaged", "2025-12-20", "engaged"], ["venue", "Venue booked", "2026-03-14", "venue"], ["save", "Save the dates posted", "2026-05-02", "save-the-dates"], ["dress", "The dress", "2026-06-20", "dress"], ["sent", "Invitations sent", "2026-06-27", "invitations"], ["cake", "Cake tasting", "2026-08-08", "cake"], ["dinner", "Rehearsal dinner", "2026-10-02", "toast"], ["day", "The wedding day", "2026-10-03", "wedding-day-c"]];
  const moments = (today, only = MOMENTS.map(([id]) => id)) => MOMENTS.filter(([id]) => only.includes(id)).map(([id, title, date, photo]) => ({ id, title, date, done: date < today, bigDay: id === "day", photo: pic(photo) }));

  const copy = (x) => JSON.parse(JSON.stringify(x)), COST = (id, name, amount, o = {}) => ({ id, name, group: "Ceremony and extras", state: "guess", amount, guess: amount, head: null, who: null, phone: null, email: null, note: null, split: null, quotes: [], pays: [], ...o });
  const guess = (c) => ({ ...c, state: "guess", amount: c.guess, head: null, who: null, note: null, quotes: [], pays: [] }), paidFor = (c, who, amount, on) => ({ ...c, state: "agreed", amount, guess: amount, head: null, who, quotes: [], pays: [{ id: `${c.id}-p0`, label: "In full", amount, due: on, paid: on, parts: [{ from: "us", amount }], rest: false }] });
  const empty = (W) => { W.room.tables.forEach((t) => { t.seats = t.seats.map((id) => (id?.startsWith("couple:") ? id : null)); }); Object.assign(W.room, { queue: [], offer: {}, mine: {}, did: [], freed: [] }); };
  const nobody = (W) => { empty(W); Object.assign(W.people, { households: [], apart: [], asking: false, looked: null, told: null, off: [], us: [{ diet: null, allergy: null }, { diet: null, allergy: null }] }); }, noMoney = (W) => { W.money = { budget: null, guests: {}, later: [], people: [], costs: [], m: 2 }; };
  const on = (W, today) => { W.day.today = today; for (const p of W.money.people) for (const g of p.gifts) if (g.on && g.on > today) g.on = today; if (W.people.looked > today) W.people.looked = null; };
  /* everybody has answered, everybody has a chair, and everything is paid: the last week, the day and the day after */
  const ready = (W, today) => {
    on(W, today); let yes = 4; for (const h of W.people.households) for (const p of h.people) if (!p.reply) { const is = h.invited === "evening" || yes-- > 0; Object.assign(p, { reply: is ? "yes" : "no", how: "told", on: "2026-08-14" }); if (!h.sent) Object.assign(h, { sent: "2026-06-27", sentFor: h.invited }); } W.people.looked = null;
    const coming = W.people.households.flatMap((h) => (h.invited === "day" ? h.people.filter((p) => p.reply === "yes") : [])), may = new Set(coming.map((p) => p.id)); for (const t of W.room.tables) t.seats = t.seats.map((id) => (id && (id.startsWith("couple:") || may.has(id)) ? id : null));
    const sat = new Set(W.room.tables.flatMap((t) => t.seats)); for (const p of coming) if (!sat.has(p.id)) { const t = W.room.tables.find((t) => t.id !== "top" && t.seats.includes(null)); t.seats[t.seats.indexOf(null)] = p.id; } Object.assign(W.room, { queue: [], offer: {}, freed: [] });
    const kids = coming.filter((p) => p.child).length; W.people.told = { on: "2026-09-18", adults: coming.length - kids + 2, children: kids, evening: 9, final: true, ids: coming.map((p) => p.id), food: Object.fromEntries(coming.filter((p) => p.diet || p.allergy).map((p) => [p.id, [p.diet, p.allergy].filter(Boolean).join(", ")])), us: ["", ""] };
    const NOW = { cake: ["Flour and Bloom", 46000], music: ["The Night Owls", 285000], hair: ["The Blush Room", 52000], transport: ["Wicklow Classic Cars", 58000], dinner: ["The Orchard", 686000] }; W.money.costs = W.money.costs.map((c) => paidFor(c, NOW[c.id]?.[0] || c.who, NOW[c.id]?.[1] ?? c.amount, "2026-09-25"));
    /* the parents' money is there too, and between them it is enough */
    W.money.people.find((p) => p.id === "fp").gifts = [{ id: "fp-here", amount: 300000, due: null, on: "2026-09-01", whole: true }]; const purse = [["us", 1750000], ["mp", 400000], ["fp", 300000]];
    for (const p of W.money.costs.flatMap((c) => c.pays)) { let left = p.amount; p.parts = []; for (const x of purse) { const n = Math.min(left, x[1]); if (n) { p.parts.push({ from: x[0], amount: n }); x[1] -= n; left -= n; } } }
  };
  const ALL_DONE = [...done(DONE), ...done(OPEN.map((t, i) => [t.id, t.title, t.who, `2026-09-${String(10 + i).padStart(2, "0")}`]))], LAST = [task("suits", "Pick up the suits", "todo", "2026-09-29", [FINN]), task("pack", "Pack for the night", "todo", "2026-10-02", BOTH)];

  const MADE = {
    today: () => ({ tasks: [...OPEN, ...done(DONE)] }),
    early: (W) => {
      on(W, "2026-03-21"); let n = 0; W.people.households = W.people.households.filter((h) => (n + h.people.length <= 34 ? ((n += h.people.length), true) : false)); const here = new Set(W.people.households.flatMap((h) => h.people.map((p) => p.id)));
      for (const h of W.people.households) { Object.assign(h, { sent: null, sentFor: null, again: [], was: null, came: [], answers: 0, note: null, undated: false }); delete h.newIn; for (const p of h.people) Object.assign(p, { reply: null, how: null, on: null, before: null, diet: null, allergy: null, ate: false, needs: null, pair: here.has(p.pair) ? p.pair : null }); }
      Object.assign(W.people, { apart: [], asking: false, looked: null, told: null, off: [] }); empty(W); W.money.costs = W.money.costs.map((c) => (["venue", "outfits"].includes(c.id) ? c : guess(c)));
      return { tasks: [task("celebrant", "Book the celebrant", "doing", "2026-03-30", [MARA]), task("list", "The guest list", "doing", "2026-04-12", BOTH, { note: "34 names so far." }), task("photographer", "Book the photographer", "todo", "2026-04-20", [FINN]), task("ask", "Ask Aoife and Liam", "todo", null, BOTH), ...done(DONE.slice(0, 5))], moments: moments("2026-03-21", ["engaged", "venue", "day"]) };
    },
    first: (W) => { nobody(W); noMoney(W); on(W, "2026-01-06"); Object.assign(W.day, { day: null, place: "", where: "", at: "", eveningAt: "", replyBy: null, finalBy: null, seats: null }); return { tasks: [], moments: [] }; },
    week: (W) => { ready(W, "2026-09-28"); return { tasks: [...LAST, ...ALL_DONE] }; },
    wedding: (W) => { ready(W, "2026-10-03"); return { tasks: [...ALL_DONE, ...done([["suits", "Pick up the suits", [FINN], "2026-09-29"], ["pack", "Pack for the night", BOTH, "2026-10-02"]])] }; },
    after: (W) => { ready(W, "2026-10-04"); return { tasks: [task("back", "Bring the suits back", "todo", "2026-10-05", [FINN]), task("cards", "Thank-you cards", "todo", "2026-10-31", BOTH, { note: "18 to write." }), ...MADE.wedding(copy(W)).tasks] }; },
    /* two costs and one task. Nobody is on the list yet */
    few: (W) => { nobody(W); W.money.costs = W.money.costs.filter((c) => ["venue", "photo"].includes(c.id)).map((c) => (c.id === "photo" ? guess(c) : c)); return { tasks: [task("florist", "Find a florist", "todo", "2026-07-22", BOTH)], moments: [] }; },
    none: (W) => { nobody(W); noMoney(W); Object.assign(W.day, { place: "", where: "", at: "", replyBy: null, finalBy: null }); return { tasks: [], moments: [] }; },
    /* eighteen costs of all kinds, and sixty tasks */
    many: (W) => {
      W.money.costs.push(COST("video", "Video", 90000, { who: "Hazel Films" }), COST("dj", "DJ until late", 45000), COST("quartet", "String quartet", 40000), COST("van", "Chip van", 60000), COST("bus", "Bus from the hotel", 35000), COST("favours", "Favours", null));
      const what = ["Write to the band", "Order the cake stand", "Choose the readings", "Print the menus", "Buy candles", "Book the bus", "Find a DJ", "Ring the florist", "Pack the car", "Confirm the hotel rooms"]; return { tasks: [...OPEN, ...done(DONE), ...Array.from({ length: 29 }, (_, i) => task(`more${i}`, `${what[i % what.length]}${i < what.length ? "" : `, part ${1 + Math.floor(i / what.length)}`}`, ["todo", "doing", "waiting"][i % 3], i % 4 ? `2026-0${8 + (i % 2)}-${String(1 + i).padStart(2, "0")}` : null, [[MARA], [FINN], BOTH, []][i % 4]))] };
    },
    /* the day to answer by has passed, a bill has too, and a task was for last week */
    late: (W) => { on(W, "2026-08-20"); return { tasks: [...OPEN.filter((t) => !["menu", "band", "bakers", "suit"].includes(t.id)).map((t) => (t.id === "hair" ? { ...t, due: "2026-08-17" } : t)), ...done(DONE)] }; },
    /* Finn looks. The Timeline is hers, so he has none */
    partner: () => ({ tasks: [...OPEN, ...done(DONE)], people: couple(FINN), moments: [] }),
    /* somebody who helps, and may only look */
    look: () => ({ tasks: [...OPEN, ...done(DONE)], people: [...couple(null), { id: "u-aoife", first: "Aoife", me: true, couple: null }], moments: [], can: { tick: false, date: false } }),
  };
  /* what CORE.core.home is in the app, without a server */
  const make = (name, base) => {
    const W = copy(base), given = MADE[Object.hasOwn(MADE, name) ? name : "today"](W), heard = new Set(), core = () => (typeof CORE !== "undefined" ? CORE : globalThis.CORE).core;
    const home = { columns: COLUMNS, people: couple(MARA), moments: moments(W.day.today), can: { tick: true, date: true }, ...copy(given), tick: async () => true, untick: async () => true, on: (f) => { heard.add(f); return () => heard.delete(f); }, date: async (iso) => { const C = core(); C.note({ ...C.W, day: { ...C.W.day, day: iso } }); heard.forEach((f) => f()); return true; } };
    return { W, home, can: home.can.tick ? null : { edit: false, why: "look" } };
  };

  return { NAMES: Object.keys(MADE), VIEWS, make };
})();
