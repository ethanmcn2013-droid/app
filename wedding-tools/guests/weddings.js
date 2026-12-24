/* ===== sample weddings =====
   The first is Mara and Finn's. guests-redesign/WEDDING.md says where every fact in it comes from, and it has to agree with the Money
   and Seating demos. The others are awkward on purpose. Open one with ?w=<name>.
     a household  [group, name, people, more]      more: { reply, how, on, note, ours, email, phone, address, invited, sent, again, two }
     a person     ["Ella", "Keane", { child: true, diet: "vegetarian", allergy: "nuts", needs: "A high chair", short: "Ella K" }],
                  or GUEST: a plus-one with no name yet, or BABY: a child with no name yet
   reply is "yes" unless it says otherwise. reply, how and on can be one for everybody, or a list with one for each. two: the first two are a couple.
   Mara looks after "Mara's ..." and Finn after "Finn's ...". The rest are for both. Who answered on their own page has said about food as well */
const GUEST = null, KID = { child: true }, BABY = ["", "", KID];
const wedding = (households, o = {}) => {
  const S = { v: VERSION, rev: 0, couple: ["Mara", "Finn"], place: "The Orchard", where: "County Wicklow", today: "2026-07-16", day: "2026-10-03", at: "2 o'clock", eveningAt: "8 o'clock", replyBy: "2026-08-14", finalBy: "2026-09-19", seats: 84, meals: false, asking: false, looked: "2026-07-14", told: null, apart: [], off: [], us: [{ diet: null, allergy: null }, { diet: null, allergy: null }], ids: { h: 0, p: 0 }, households: [], ...o };
  households.forEach(([group, name, people, x = {}], i) => {
    const h = { id: newId(S, "h"), name, group, invited: x.invited || "day", sent: x.sent === undefined ? "2026-06-08" : x.sent, sentFor: null, again: x.again || [], undated: false, was: null, care: /^Mara's/.test(group) ? 0 : /^Finn's/.test(group) ? 1 : null, answers: 0, came: [], note: x.note || null, ours: x.ours || null, email: x.email || null, phone: x.phone || null, address: x.address || null, people: [] };
    const own = (k, n, not) => { const v = k in x ? x[k] : not; return Array.isArray(v) ? v[n] : v; };
    people.forEach((p, n) => {
      const [first, last, y = {}] = p || ["", ""], reply = own("reply", n, "yes");
      h.people.push({ id: newId(S, "p"), first, last, child: !!y.child, plusOf: null, pair: null, reply, how: reply ? own("how", n, "link") : null, on: reply ? own("on", n, addDays(h.sent || "2026-06-08", 3 + i * 7 % 20)) : null, before: null, diet: y.diet || null, allergy: y.allergy || null, ate: false, needs: y.needs || null, short: y.short || null });
      if (!first) h.people.at(-1).plusOf = h.people[p ? 0 : n - 1].id;
    });
    if (x.two) { const [a, b] = h.people; a.pair = b.id; b.pair = a.id; }
    h.sentFor = h.sent && h.invited; byPage(h, h.people.filter((p) => p.how === "link")); for (const p of h.people) p.ate ||= !!foodOf(p); S.households.push(h);
  });
  S.asking = S.households.some((h) => h.sent); return S;
};
const byPage = (h, ps) => { if (!ps.length) return; h.came.push({ on: ps.map((p) => p.on).sort().at(-1), said: ps.map((p) => p.id), food: [], needs: [], named: [], note: !!h.note }); h.answers = h.came.length; for (const p of ps) p.ate = true; };
const mail = (n) => n + "@post.example", ask = { reply: null }, eve = { invited: "evening", sent: "2026-06-22" };
const MARA = [
  ["Mara's family", "Siobhán and Declan Byrne", [["Siobhán", "Byrne"], ["Declan", "Byrne"]], { two: true, how: "told", email: mail("siobhan.byrne"), phone: "056 555 0114", address: "Orchard Lane, Kilkenny", ours: "Declan speaks before dinner." }],
  ["Mara's family", "Aoife Byrne and Rob Keane", [["Aoife", "Byrne"], ["Rob", "Keane"], ["Ella", "Keane", { child: true, diet: "vegetarian" }], ["Kathleen", "Doyle", { diet: "vegetarian", needs: "A seat near the door" }]], { two: true, how: ["link", "link", "link", "told"], email: mail("aoife.byrne"), phone: "056 555 0180", note: "Nana Kathleen would like a seat near the door." }],
  ["Mara's family", "Conor Byrne", [["Conor", "Byrne"], GUEST], { email: mail("conor.byrne") }],
  ["Mara's family", "Brendan and Marian Doyle", [["Brendan", "Doyle"], ["Marian", "Doyle"]], { two: true, email: mail("marian.doyle"), address: "Chapel Row, Thomastown" }],
  ["Mara's family", "Uncle Colm and Patricia Byrne", [["Colm", "Byrne"], ["Patricia", "Byrne"]], { two: true, how: "told", phone: "056 555 0131" }],
  ["Finn's family", "Úna and Pádraig Gallagher", [["Úna", "Gallagher"], ["Pádraig", "Gallagher", { allergy: "coeliac" }]], { two: true, how: "told", email: mail("una.gallagher"), phone: "091 555 0122" }],
  ["Finn's family", "Deirdre and Paul Costello", [["Deirdre", "Costello"], ["Paul", "Costello"], ["Fergal", "Dunne", { allergy: "shellfish" }]], { two: true, email: mail("deirdre.costello") }],
  ["Finn's family", "Ger and Karen Mullins", [["Ger", "Mullins"], ["Karen", "Mullins"], ["Eimear", "Gallagher"], ["Cillian", "Gallagher"]], { two: true, email: mail("karen.mullins") }],
  ["Finn's family", "Bernie Hennessy and Granda Peadar", [["Bernie", "Hennessy"], ["Peadar", "Gallagher", { needs: "Room for a walking frame" }]], { how: "told", phone: "091 555 0121", ours: "Peadar comes with a walking frame." }],
  ["Finn's family", "Ronan, Nessa and Oisín Gallagher", [["Ronan", "Gallagher"], ["Nessa", "Gallagher"], ["Oisín", "Gallagher"]], { ...ask, again: ["2026-07-11"], email: mail("ronan.gallagher"), phone: "087 555 0143" }],
  ["Finn's family", "Noel Hennessy", [["Noel", "Hennessy"]], { how: "told", phone: "091 555 0109" }],
  ["Finn's family", "Orla and Tom O'Brien", [["Orla", "O'Brien"], ["Tom", "O'Brien"]], { two: true, on: "2026-07-15", email: mail("orla.obrien"), note: "Wouldn't miss it." }],
  ["Mara's school friends", "Niamh Walsh and Jack Moran", [["Niamh", "Walsh"], ["Jack", "Moran", { allergy: "nuts" }]], { two: true, email: mail("niamh.walsh"), note: "Jack's allergy is a bad one, so please tell the kitchen." }],
  ["Mara's school friends", "Ciara Fitzgerald", [["Ciara", "Fitzgerald"], ["Dara", "Quinn"], ["Méabh", "Quinn"]], { email: mail("ciara.fitzgerald") }],
  ["Mara's school friends", "Seán Kelly and Holly Brennan", [["Seán", "Kelly"], ["Holly", "Brennan"]], { ...ask, two: true, email: mail("sean.kelly") }],
  ["Mara's school friends", "Aoibheann Ward and Luke Shaw", [["Aoibheann", "Ward"], ["Luke", "Shaw"]], { two: true, email: mail("aoibheann.ward") }],
  ["Mara's school friends", "Rachel Tierney", [["Rachel", "Tierney"]], { ...ask, email: mail("rachel.tierney"), phone: "086 555 0165" }],
  ["Neighbours", "Clodagh and Ruairí Fahy", [["Clodagh", "Fahy"], ["Ruairí", "Fahy"], ["Aoibhinn", "Fahy", KID], ["Fionn", "Fahy", { child: true, diet: "vegetarian" }]], { two: true, how: "told", phone: "085 555 0117" }],
  ["Neighbours", "Sorcha and Darragh Lyons", [["Sorcha", "Lyons"], ["Darragh", "Lyons"]], { two: true, email: mail("sorcha.lyons") }],
  ["Neighbours", "Mags and Dermot Tully", [["Mags", "Tully"], ["Dermot", "Tully"]], { two: true, how: "told", phone: "056 555 0150" }],
  ["College friends", "Pádraic Moore", [["Pádraic", "Moore"], GUEST], { email: mail("padraic.moore") }],
  ["College friends", "Chloe, Sam, Eva and Tomasz", [["Chloe", "Nash"], ["Sam", "Okafor"], ["Eva", "Kowalska"], ["Tomasz", "Kowalski", { diet: "vegetarian" }]], { email: mail("chloe.nash"), address: "South Circular Road, Dublin" }],
  ["College friends", "Kevin Nolan", [["Kevin", "Nolan"]], { email: mail("kevin.nolan") }],
  ["Mara's work friends", "Barry and Louise Flood", [["Barry", "Flood"], ["Louise", "Flood"]], { two: true, email: mail("barry.flood") }],
  ["Mara's work friends", "Priya and Arjun Nair", [["Priya", "Nair"], ["Arjun", "Nair"]], { ...ask, two: true, again: ["2026-07-14"], email: mail("priya.nair") }],
  ["Mara's work friends", "Dónal Kearney", [["Dónal", "Kearney"], GUEST], { email: mail("donal.kearney") }],
  ["Mara's work friends", "Eoghan and Ailbhe Rafferty", [["Eoghan", "Rafferty"], ["Ailbhe", "Rafferty"]], { ...ask, two: true, email: mail("eoghan.rafferty"), phone: "087 555 0171" }],
  ["Finn's work friends", "Lisa and Craig Mahon", [["Lisa", "Mahon"], ["Craig", "Mahon"], ["Lily", "Mahon", KID]], { two: true, email: mail("lisa.mahon") }],
  ["Finn's work friends", "Amira Haddad", [["Amira", "Haddad"], GUEST], { email: mail("amira.haddad") }],
  ["Finn's work friends", "Niall Keogh", [["Niall", "Keogh"]], { on: "2026-07-16", email: mail("niall.keogh") }],
  /* they said no */
  ["Finn's family", "Auntie Bríd Gallagher", [["Bríd", "Gallagher"]], { reply: "no", how: "told", ours: "She sent a card. She is in Boston that week." }],
  ["College friends", "Tom Ryan", [["Tom", "Ryan"]], { reply: "no", email: mail("tom.ryan") }],
  ["Mara's work friends", "Jen Bradley", [["Jen", "Bradley"]], { reply: "no", email: mail("jen.bradley"), note: "The baby is due that week. Thinking of you both." }],
  /* for the evening */
  ["Finn's friends", "The football club", [["Liam", "Healy"], ["Cathal", "Burke"], ["Shane", "Daly"]], { ...eve, reply: ["yes", "yes", null], email: mail("liam.healy") }],
  ["Neighbours", "Maura and Joe Kinsella", [["Maura", "Kinsella"], ["Joe", "Kinsella"]], { ...eve, two: true, how: "told" }],
  ["Mara's friends", "The book club", [["Fiona", "Hayes"], ["Gemma", "Power"], ["Sinéad", "Carroll"]], { ...eve, reply: [null, "yes", "no"], email: mail("fiona.hayes") }],
  ["Neighbours", "Pat and Mary Hanlon", [["Pat", "Hanlon"], ["Mary", "Hanlon"]], { ...eve, two: true, how: "told", phone: "056 555 0106" }],
];
/* Declan and Úna are kept apart in Seating too. The same wedding with something changed in it */
const named = (S, first, last) => everyone(S).find((p) => p.first === first && p.last === last);
const but = (f, o) => { const S = wedding(MARA, o); S.apart = [[named(S, "Declan", "Byrne").id, named(S, "Úna", "Gallagher").id]]; f(S); return S; };
/* takes answers away again, household by household, until exactly so many people have not replied */
const quiet = (S, n) => { let left = n - facts(S).waiting; for (const h of S.households) if (h.people.length <= left && h.people.every((p) => p.reply === "yes")) { h.people.forEach((p) => answer(S, p, null)); h.came = []; h.answers = 0; h.note = null; left -= h.people.length; } };

/* 130 households and 320 people, always the same ones */
const crowd = () => {
  const F = "Aisling Bartek Caoimhe Diarmuid Emer Farah Gareth Hannah Iarla Joanna Killian Laoise Marek Nora Odhrán Paula Rosaleen Seamus Teresa Ultan Vera Wiktoria Yusuf Zara Alan Bláthnaid Cormac Dearbhla Ethna Frank Gemma Hugh Ita James Keelin Lorcan Maeve Neil Oonagh Peter Roisin Stephen Tara Una Victor Winifred Agnieszka Brigid Cathal Dervla Eamon Fiona Gavin Helena Ivan Jean Kieran Lena Malachy Nuala".split(" ");
  const L = "Ahern Brady Cullen Dolan Egan Farrell Griffin Hogan Ivers Joyce Kavanagh Lawlor Maguire Nugent Oakes Phelan Quirke Redmond Scanlon Tobin Usher Vaughan Whelan Yeats Zielinski Barrett Coughlan Devlin Early Foley Grogan Hurley Keane Leahy McCabe Noonan Plunkett Reddy Sweeney Troy".split(" ");
  const SIZE = [2, 3, 2, 4, 1, 2, 3, 2, 4, 2, 1, 2, 4], G = ["Mara's family", "Finn's family", "Neighbours", "College friends", "Work friends", "Old friends"];
  return Array.from({ length: 130 }, (_, i) => {
    const n = SIZE[i % 13], last = L[i * 11 % L.length], people = Array.from({ length: n }, (_, k) => [F[(i * 7 + k * 13) % F.length], last, { child: k > 1 && i % 3 !== 0, diet: (i + k) % 17 === 3 ? DIETS[i % 3] : null, allergy: (i + k) % 29 === 5 ? ["nuts", "coeliac", "eggs"][i % 3] : null }]);
    const reply = i % 7 === 0 ? null : i % 9 === 4 ? "no" : i % 8 === 5 && n > 1 ? people.map((_, k) => k ? "yes" : "no") : "yes", first = people.map((p) => p[0]);
    if (n === 2 && i % 13 === 5) people[1] = GUEST;
    return [G[i % 6], `${people[1] === GUEST ? first[0] : list(first)} ${last}`, people, { reply, how: i % 4 ? "link" : "told", invited: i % 6 === 4 ? "evening" : "day", email: i % 5 ? mail(`home${i + 1}`) : null, again: i % 14 === 7 ? ["2026-07-09"] : [], ...(i % 24 === 1 ? { on: "2026-07-15" } : {}), two: n > 1 && i % 13 !== 5 && i % 3 === 0, ...(i % 11 === 6 ? { sent: null, reply: null, again: [] } : {}) }];
  });
};
const LONG = "Tree nuts, peanuts, sesame, celery, mustard, and anything that was cooked in the same pan as any of them";
const NAMES = [
  ["Mara's grandmother's cousins from Ballyvaughan and the Burren", "Bartholomew-Maximilian and Caoilfhionnbharra Mac Giolla Phádraig Ó Maoilchiaráin", [["Bartholomew-Maximilian Fitzwilliam-Cholmondeley Ignatius", "Mac Giolla Phádraig Ó Maoilchiaráin"], ["Caoilfhionnbharra", "Mac Giolla Phádraig Ó Maoilchiaráin", { allergy: LONG, needs: "A chair with arms, no steps on the way in, and somewhere quiet to sit down when the music gets too loud" }]], { reply: [null, "yes"], two: true, email: mail("bartholomew.maximilian.macgiollaphadraig.omaoilchiarain"), address: "The Old Schoolhouse beside the Church of the Immaculate Conception, Ballyvaughan, County Clare" }],
  ["Work", "Kleidungsstückeänderungsschneidereirechnung", [["Kleidungsstückeänderungsschneidereirechnung", "Donaudampfschifffahrtsgesellschaftskapitän"]], ask],
  ["Friends", "Björk", [["Björk", ""]], ask], ["Friends", "Jo", [["Jo", ""], GUEST], ask], ["Friends", "James", [["James", ""], GUEST], {}],
  ["Family", "Sadhbh Ní Dhomhnaill and Tadhg Ó hUiginn", [["Sadhbh", "Ní Dhomhnaill"], ["Tadhg", "Ó hUiginn"]], ask],
  ["Family", "Małgorzata i Wawrzyniec Brzęczyszczykiewicz", [["Małgorzata", "Brzęczyszczykiewicz"], ["Wawrzyniec", "Brzęczyszczykiewicz"]], { reply: ["yes", null] }],
  ["Friends", "王小明和李美玲", [["王小明", ""], ["李美玲", ""]], ask], ["Friends", "عائلة عبد الرحمن الحسيني", [["عبد الرحمن", "الحسيني"], ["ليلى", "الحسيني"]], ask], ["Friends", "أمل", [["أمل", ""]], {}],
  ["Family", "Mary Murphy", [["Mary", "Murphy"]], {}], ["Neighbours", "Mary Murphy", [["Mary", "Murphy"]], ask], ["Work", "Mary Murphy and Mary Murphy", [["Mary", "Murphy"], ["Mary", "Murphy"]], ask],
  ["<i>Friends</i>", "<img src=x onerror=\"window.__hit=1\"><b>Byrne</b>", [["<img src=x onerror=\"window.__hit=1\">", "<b>Byrne</b>", { allergy: "<script>nuts</script>" }]], ask], ["Work", "</script><script>window.__hit=1</script>", [["</script><script>window.__hit=1</script>", ""]], { note: "<b onclick=\"window.__hit=1\">Hello</b> & 'thanks' \"both\"" }],
  ["Friends", "O'Neill, D'Arcy & \"Bob\"", [["Áine", "O'Neill", { allergy: "<b>Eggs</b>" }], ["Seánie", "D'Arcy"], ["\"Bob\"", "Smith & Sons"]], { reply: ["yes", "no", null] }],
];
const SPLIT = [
  ["Mara's family", "Helen Byrne and Martin Shaw", [["Helen", "Byrne"], ["Martin", "Shaw"]], { how: "told", ours: "Not at the same table as Declan." }],
  ["Mara's family", "Declan Byrne and Rosa Vidal", [["Declan", "Byrne"], ["Rosa", "Vidal"]], { how: "told" }],
  ["Finn's family", "Dara and Eoin Walsh", [["Dara", "Walsh"], ["Eoin", "Walsh"]], { reply: ["yes", "no"] }],
  ["Finn's family", "Ruth and Mick Carey", [["Ruth", "Carey"], ["Mick", "Carey"], ["Baby Juno", "Carey", KID]], {}],
  ["Friends", "Lena Fox, Cal and the twins", [["Lena", "Fox"], ["Cal", "Reid"], ["Ivy", "Reid", KID], ["Ada", "Reid", KID]], { reply: ["yes", "no", null, null] }],
  ["Friends", "Hazel Dunne", [["Hazel", "Dunne"], GUEST], { reply: ["yes", "no"] }],
  ["Friends", "Oscar Lind", [["Oscar", "Lind"], GUEST], { reply: ["yes", null] }],
  ["Friends", "Bella and Baby Theo Hart", [["Bella", "Hart"], ["Baby Theo", "Hart", { child: true, needs: "A high chair" }]], ask],
  /* children they don't know the names of yet */
  ["Friends", "John Murphy and Mary Kelly", [["John", "Murphy"], ["Mary", "Kelly"], BABY, BABY], { two: true }],
  ["Friends", "Zara Quinn", [["Zara", "Quinn"], BABY], { reply: ["yes", null] }],
];
const EVENING = [
  ["Family", "Siobhán and Declan Byrne", [["Siobhán", "Byrne"], ["Declan", "Byrne"]], { how: "told" }], ["Family", "Úna and Pádraig Gallagher", [["Úna", "Gallagher"], ["Pádraig", "Gallagher", { allergy: "coeliac" }]], ask],
  ["Friends", "Niamh Walsh and Jack Moran", [["Niamh", "Walsh"], ["Jack", "Moran", { allergy: "nuts" }]], {}],
  ["The hurling club", "Liam Healy and Cathal Burke", [["Liam", "Healy"], ["Cathal", "Burke", { diet: "vegan" }]], eve], ["The hurling club", "Shane Daly", [["Shane", "Daly"], GUEST], { ...eve, reply: null }], ["Neighbours", "Pat and Mary Hanlon", [["Pat", "Hanlon"], ["Mary", "Hanlon"], ["Leo", "Hanlon", KID]], { ...eve, how: "told" }],
  ["Work", "Fiona Hayes", [["Fiona", "Hayes"]], { ...eve, reply: "no" }], ["Work", "Gemma and Owen Power", [["Gemma", "Power"], ["Owen", "Power"]], { ...ask, invited: "evening", sent: null }],
];
/* the last ones to answer: everybody comes, but for two */
const answered = (S, on = "2026-07-15") => S.households.forEach((h) => { const ps = waitingIn(h); for (const p of ps) Object.assign(p, { reply: ["Rachel", "Shane"].includes(p.first) ? "no" : "yes", how: "link", on }); byPage(h, ps); });
/* nothing came in after that day */
const before = (S, iso) => S.households.forEach((h) => [...h.came, ...h.people].forEach((x) => { if (x.on > iso) x.on = iso; }));
const WEDDINGS = {
  mara: () => but(() => {}),
  empty: () => wedding([]),
  /* there are people, and nobody has been asked. The list can be made in peace */
  building: () => wedding(MARA.slice(0, 9).map(([group, name, people, x]) => [group, name, people, { ...x, sent: null, again: [], reply: null, note: null }]), { looked: null }),
  one: () => wedding([["Mara's family", "Siobhán Byrne", [["Siobhán", "Byrne"]], ask]]),
  three: () => wedding([["Mara's family", "Siobhán and Declan Byrne", [["Siobhán", "Byrne"], ["Declan", "Byrne"]], { how: "told" }], ["Finn's family", "Úna and Pádraig Gallagher", [["Úna", "Gallagher"], ["Pádraig", "Gallagher"]], ask], ["Friends", "Kevin Nolan", [["Kevin", "Nolan"], GUEST], { ...ask, sent: null }]]),
  big: () => wedding(crowd(), { seats: 300 }),
  late: () => but((S) => quiet(S, 40), { today: "2026-08-20", looked: "2026-08-19" }),
  names: () => wedding(NAMES),
  split: () => wedding(SPLIT),
  evening: () => wedding(EVENING),
  /* one household to go: what the last answer of all does */
  last: () => but((S) => { answered(S, "2026-07-14"); before(S, "2026-07-14"); const { h } = personBy(S, named(S, "Holly", "Brennan").id); h.people.forEach((p) => answer(S, p, null)); h.came = []; h.answers = 0; h.note = null; }, { looked: "2026-07-15" }),
  done: () => but((S) => { answered(S, "2026-07-14"); before(S, "2026-07-14"); }, { looked: "2026-07-15" }),
  /* The number went to the venue on 19 September: 69, because Rachel can't come. (Shane can't either, but he was only asked for the evening.) Three days later one person
     can't come after all, and one can, who can't eat nuts. The number is the same again, two people in it are not, and the kitchen has not heard about the nuts */
  changed: () => but((S) => {
    answered(S); const now = S.today, luke = named(S, "Luke", "Shaw").id, tom = named(S, "Tom", "Ryan").id; S.today = "2026-09-19"; CHANGE.tell(S); S.today = "2026-09-22";
    CHANGE.reply(S, luke, "no", "link"); CHANGE.send(S, personBy(S, tom).h.id, { answers: { [tom]: "yes" }, allergies: { [tom]: "nuts" } }); S.today = now;
  }, { today: "2026-09-24", looked: "2026-09-21" }),
  nocontact: () => but((S) => S.households.forEach((h) => { h.email = h.phone = null; })),
};
const isWedding = (w) => typeof w === "string" && Object.hasOwn(WEDDINGS, w);
