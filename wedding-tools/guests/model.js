/* ===== the guest list: the people, the counts and the rules. Nothing about the screen =====
   Runs with no page at all, so the checks can load this file and weddings.js alone. Every change is in changes.js.

   S = { v, rev, couple: ["Mara", "Finn"], place, where, today, day, at, eveningAt, replyBy, finalBy, seats, meals, asking, looked, told, apart, off, us, ids, households }
     household { id, name, group, invited: "day" | "evening", sent: null | date, sentFor: null | "day" | "evening", again: [dates], care: null | 0 | 1, undated: true | false, was: null | { to, said, came },
                 answers, came: [{ on, said, food, needs, named, note }], note, ours, email, phone, address, people }
     person    { id, first, last, child, plusOf: null | person id, pair: null | person id, reply: null | "yes" | "no",
                 how: null | "link" | "told", on: null | date, before: null | { reply, on }, diet: null | one of DIETS, allergy, ate, needs, short: null | text }

   A plus-one with no name yet has first: "" and is shown as "Conor's guest". A child with no name yet is "John's child", and plusOf says whose.
   A grown-up brings one grown-up guest at most, and as many children as there are. Everybody else has a first name.
   how: "link" they answered on their own page, "told" Mara or Finn wrote it down. on: the day the answer came. before: the answer they gave before this one.
   asking: the couple have said the list is ready. Before that nobody is told to ask anybody. sent: the first time they were asked, sentFor: what to. again: every later time.
   undated: the couple said they had asked them already, so nobody knows the day. sent is then the day they said so, and the screen shows no date.
   care: which of the couple looks after them, by their place in couple. null: both.
   was: a yes only counts for what they were asked. When somebody who said yes to the evening is invited for the whole day, or the other way round, their yes is put in here
   and they have to be asked again. to: what it was for. said: { person id: { reply, how, on, before } }. When they are moved back it is taken out again.
   us: what the two of them eat themselves, [{ diet, allergy }, { diet, allergy }] in the order of couple. They are at dinner, so the kitchen has to hear it.
   answers: how many times something came from their own page. came: each of those times, and the ids of who it was about. What the couple write over an answer takes the
   id out of it again. Who of the couple has seen which answer is not in the plan, it is in mine.js. looked: the last day before today, for a sample wedding.
   fed: the last day somebody asked them what they eat. Only there once that has happened. It is in the plan because there are two who ask.
   ate: they have said about food, even when it is that they eat everything. false: nobody has asked them, and the screen may never say that they eat everything.
   pair: who they are together with. It always points both ways. A plus-one is with whoever they are the guest of: partnerOf() works that out, it is not written down.
   note: what they wrote with their reply. Only their own page writes it, and it is shown to them again.
   ours: what the couple wrote about them for themselves. Never on a page a guest opens, and never in a file that leaves the tool.
   needs: what somebody needs on the day, in their own words. short: what the couple want on the place card, when it is not what shortName() makes of it.
   apart: [[id, id]] two people the couple keep apart. Private like ours: never on a guest's page, and never in anything that leaves the tool.
   told: { on, adults, children, evening, final, ids, food: { id: words }, us: [words, words] } what the venue was last told. adults counts the couple. ids: the guests who were in the number. plus: they said that many more than there were, or fewer (core/venue.js)
   for dinner. food: what was said about a diet or an allergy. final: everybody had answered, or it was a week before the number was due. Another number is only remembered.
   off: who was taken off the list, the last one last: { on, at, h, told, apart }. h is a household with only the people who were taken off, just as they were. Nobody in here is counted anywhere,
   and nothing of it leaves the tool. putBack() puts them where they were.
   The couple are not on the list. They are counted for dinner, and nowhere else.
   Inside a sentence a name, and a date, is wrapped in typed(), and a count in tally(): marks nobody sees and nobody can type. They keep an Arabic
   name in its place in an English sentence, and tell the screen which words were typed and which number was counted. */
const VERSION = 4, DIETS = ["vegetarian", "vegan", "pescatarian", "halal"];
const clone = (x) => JSON.parse(JSON.stringify(x));
const total = (a, f = (x) => x) => a.reduce((n, x) => n + f(x), 0);
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
/* ids are counted, never used twice and never random: the link of a household that was removed opens nobody, and a test that runs again meets the same ones */
const newId = (S, k) => k + ++S.ids[k];
/* what somebody typed, as it is kept: one line, no invisible marks, not endless */
const clean = (s, most = 60) => [...String(s ?? "").replace(/\p{Cs}/gu, "").replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()].slice(0, most).join("").trim();

/* ---------- dates ---------- */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const utc = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso, n) => isoOf(utc(iso) + n * 864e5);
const daysTo = (from, to) => Math.round((utc(to) - utc(from)) / 864e5);
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && isoOf(utc(s)) === s;
/* "24 July". The year only when that day is more than eleven months from today, before it or after it: any nearer, and nobody takes it for another one. S: for its today */
const isFar = (S, iso) => Math.abs(daysTo(S.today, iso)) > 335;
const dayText = (iso, S) => { const [y, m, d] = iso.split("-").map(Number); return `${d}\u00a0${MONTHS[m - 1]}${S && isFar(S, iso) ? "\u00a0" + y : ""}`; };
const weekday = (iso) => DAYS[new Date(utc(iso)).getUTCDay()];
const isOver = (S) => !!S.day && S.today > S.day; // isOver: the day has been. While nobody knows the day it is null, and nothing is over

/* ---------- people ---------- */
const houseBy = (S, id) => S.households.find((h) => h.id === id) || null;
const everyone = (S) => S.households.flatMap((h) => h.people);
const personBy = (S, id) => { for (const h of S.households) { const p = h.people.find((x) => x.id === id); if (p) return { h, p }; } return null; };
const possess = (n) => /s$/i.test(n) ? n + "'" : n + "'s";
const typed = (s) => `\u2068${s}\u2069`, tally = (f, k) => `\u2066${k}=${f[k]}\u2069`;
const plain = (s) => s.replace(/\u2066[^=\u2069]*=/g, "").replace(/[\u2066\u2068\u2069]/g, "");
/* "Mr Murphy" is all that some lists say. Nobody is called Mr, so there the surname comes with it */
const TITLE = /^(mr|mrs|ms|miss|mx|dr|prof|fr|sr|rev)\.?$/i;
const called = (h, p) => {
  if (p.first) return TITLE.test(p.first) && p.last ? `${p.first} ${p.last}` : p.first;
  const host = h.people.find((x) => x.id === p.plusOf), whose = possess(host ? called(h, host) : "Somebody"); if (!p.child) return whose + " guest";
  const n = h.people.filter((x) => x.child && !x.first && x.plusOf === p.plusOf).indexOf(p) + 1; return `${whose} child${n > 1 ? "\u00a0" + n : ""}`;
};
const inFull = (h, p) => p.first ? [p.first, p.last].filter(Boolean).join(" ") : called(h, p);
const waitingIn = (h) => h.people.filter((p) => !p.reply);
/* Whom somebody is kept apart from, in the order in which the couple said so. And who could be: words is what is typed, and the best one comes first. Only whoever may sit at a table, not the one they are a couple with, and nobody twice.
   Both give [{ h, p }]. The change itself is Store.change("keepApart", person, person), and "letTogether" takes it back */
const apartOf = (S, pid) => S.apart.filter((two) => two.includes(pid)).map((two) => personBy(S, two.find((id) => id !== pid)));
const couldPart = (S, pid, words, most = 5) => {
  const { h, p } = personBy(S, pid), not = [pid, partnerOf(h, p), ...apartOf(S, pid).map((x) => x.p.id)], hits = find(S, words, 1e4).filter((x) => !["diet", "allergy", "needs"].includes(x.why)).flatMap((x) => (x.pid ? [x.pid] : x.why === "name" ? houseBy(S, x.hid).people.map((p) => p.id) : []));
  return [...new Set(hits)].filter((id) => !not.includes(id)).map((id) => personBy(S, id)).filter(({ h, p }) => h.invited === "day" && p.reply !== "no").slice(0, most);
};
const lastAsked = (h) => h.again.at(-1) || h.sent;
/* somebody has to ask them: nobody ever did, or they were asked for the evening and are invited for the whole day now, or the other way round */
const toAsk = (h) => waitingIn(h).length > 0 && (!h.sent || h.sentFor !== h.invited);
/* where somebody stands. Not invited yet is only true while there is no answer: a yes is a yes, however it came */
const standsAt = (h, p) => p.reply || (toAsk(h) ? "notInvited" : "waiting");
/* who came onto an invitation that had gone out already, and hasn't answered. The others haven't heard about them */
const newOn = (h) => { const l = h.sent && h.newIn && !toAsk(h) ? h.people.filter((p) => !p.reply && h.newIn.includes(p.id)) : []; return l.length < h.people.length ? l : []; };
const foodOf = (p) => [p.diet, p.allergy].filter(Boolean).join(", ");
/* the id of who somebody is with */
const partnerOf = (h, p) => p.child ? null : p.plusOf || h.people.find((x) => x.plusOf === p.id && !x.child)?.id || p.pair;
/* who can bring somebody with no name yet: a grown-up who has one, and for a grown-up guest one who is not with anybody */
const hostFor = (h, child = false) => h.people.find((x) => x.first && !x.plusOf && !x.child && (child || !partnerOf(h, x))) || null;
/* What a household is called when nobody gave it a name of its own: the grown-ups in it. "Siobhán and Declan Byrne", "Niamh Walsh and Jack Moran" */
const householdName = (people) => {
  const named = people.filter((p) => p.first), ps = named.some((p) => !p.child) ? named.filter((p) => !p.child) : named, last = ps.at(-1)?.last;
  return clean(ps.every((p) => p.last === last) ? list(ps.map((p) => p.first)) + (last ? " " + last : "") : list(ps.map((p) => [p.first, p.last].filter(Boolean).join(" "))), 120);
};

/* ---------- how a family is written ----------
   Everybody by name and each surname once: "Ger and Karen Mullins, Eimear and Cillian Gallagher". When the couple's own words name them all, those stay: "Uncle Colm and Patricia Byrne".
     lineOf(h, ps)     [the names, and who has no name yet: " and a guest", " and 2 children"].  nameLine(h, ps): both in one */
const isIn = (name, first) => (" " + name.replace(/[,&]/g, " ").replace(/\s+/g, " ") + " ").includes(" " + first + " "), low = (t) => t[0].toLowerCase() + t.slice(1), withName = (ps) => ps.filter((p) => p.first), areWord = (n) => (n > 1 ? "are" : "is");
const namesOf = (ps) => { const g = []; for (const p of withName(ps)) { const l = g.at(-1); if (p.last && l?.last === p.last) l.f.push(p.first); else g.push({ last: p.last, f: [p.first] }); } const w = g.map((x) => [list(x.f), x.last].filter(Boolean).join(" ")); return g.length > 1 && g.some((x) => x.f.length > 1) ? w.join(", ") : list(w); };
const lineOf = (h, ps = h.people) => {
  const n = withName(ps); if (!n.length) return [list(ps.map((p) => called(h, p))), ""]; const rest = ps.filter((p) => !p.first), kids = rest.filter((p) => p.child).length, more = [rest.length > kids && "a guest", kids && (kids > 1 ? `${kids} children` : "a child")].filter(Boolean);
  return [ps.length === h.people.length && n.every((p) => isIn(h.name, p.first)) ? h.name : namesOf(ps), more.length ? ` and ${more.join(" and ")}` : ""];
};
const nameLine = (h, ps) => lineOf(h, ps).join("");
/* "vegetarian", "coeliac", "can't have nuts". isEats: "is vegetarian", "can't have nuts" */
const bare = (t) => low(t.replace(/^(no|not|allergic to|can't (?:have|eat))\s+/i, "") || t), isCoeliac = (t) => /^(coeliac|celiac)/i.test(t || ""), eats = (p) => [p.diet, p.allergy && (isCoeliac(p.allergy) ? low(p.allergy) : `can't have ${bare(p.allergy)}`)].filter(Boolean).join(", and ");
const isEats = (p, n = 1) => (p.diet || isCoeliac(p.allergy) ? areWord(n) + " " : "") + eats(p);

/* ---------- every number, once ----------
   Whole numbers. day: everyone invited for the whole day. evening: only for the evening. Without either word: both together.
     households, toReply                       toReply: households that were asked and where somebody has not answered
     askNext                                   households that somebody still has to ask
     quiet                                     days since the household that has waited longest was last asked
     guests = yes + no + waiting + notInvited  people. waiting: asked, no answer. notInvited: not asked yet, no answer
     invited = yes + no + waiting              guests. asked: with the two of them. pctYes, pctNo, pctWaiting: how many of these in hundredths
     adults + children = yes                   only people who said yes
     dayGuests, dayYes, ... eveningChildren    the same eight, apart
     two                                       the couple themselves, who are always coming
     dinnerNow, dinnerMost                     for dinner, WITH the couple: who said yes, and if everybody who has not answered says yes too
     dinnerAdults, dinnerChildren              dinnerNow, apart, with the couple among the adults
     eveningMost                               for the evening only, if everybody who has not answered says yes too
     diets, allergies, diet:x, allergy:x       day guests who said yes, and the couple themselves. An evening guest is never in the meals
     needs                                     day guests who said yes and need something on the day
     foodOpen                                  day guests who said yes and have not said about food
     cardsOpen                                 day guests who said yes and have no name for their place card yet
     unnamed, dayUnnamed, eveningUnnamed       plus-ones and children with no name yet who have not said no
     notes                                     households with a note
     changed                                   answers that came after the numbers were final
     told, toldAdults, toldChildren            for dinner, WITH the couple: what the venue was last told. 0 when it was told nothing
     toldEvening                               and for the evening only
     toldGap, joined, dropped                  how far told is from dinnerNow, and the people who make the difference: in it now and not then, in it then and not now
     foodNew                                   day guests who said yes, and the couple, whose food is not what the venue was told
     seats, seatsFree, seatsShort              what the venue seats for dinner, against dinnerMost
     dayOpen                                   dinner guests who have not said, asked or not: dinnerMost - dinnerNow
     all:x, yes:x                              dinner guests in the group x, and how many of them are coming. x is "" for those with no group
     toGo, replyIn, replyPast                  days: to the wedding, to the reply date, since the reply date */
/* in hundredths, and they always add up to 100. Whoever is somebody is never 0%, and it is only 100% when it is everybody */
const hundredths = (l) => {
  const all = l.reduce((a, b) => a + b, 0), real = l.map((x) => (all ? x * 100 / all : 0)), out = real.map((x) => (x > 0 ? Math.max(1, Math.floor(x)) : 0)); if (!all) return out; let left = 100 - out.reduce((a, b) => a + b, 0);
  for (const i of l.map((x, i) => i).filter((i) => l[i]).sort((a, b) => real[b] - out[b] - (real[a] - out[a]))) if (left > 0) { out[i]++; left--; } while (left < 0) { out[out.indexOf(Math.max(...out))]--; left++; } return out;
};
/* What was counted once for what the page shows is kept: one answer asks for it thirty times, and with 320 guests that alone stopped the page for a frame. A change counts in its own copy while it changes it, so that is always counted anew.  facts.shown   what the page shows (store.js) */
const counted = new WeakMap(), facts = (S) => { if (S !== facts.shown?.()) return countAll(S); let f = counted.get(S); if (!f) counted.set(S, (f = countAll(S))); return f; };
const countAll = (S) => {
  const f = { households: S.households.length, toReply: 0, askNext: 0, quiet: 0 }, EACH = ["guests", "yes", "no", "waiting", "notInvited", "adults", "children"];
  for (const k of EACH) f[k] = f["day" + cap(k)] = f["evening" + cap(k)] = 0;
  Object.assign(f, { unnamed: 0, dayUnnamed: 0, eveningUnnamed: 0, notes: 0, changed: 0, diets: 0, allergies: 0, needs: 0, foodOpen: 0, foodNew: 0, cardsOpen: 0 });
  const add = (k) => { f[k] = (f[k] || 0) + 1; }, two = S.couple.length, days = (a, b) => a && b ? Math.max(0, daysTo(a, b)) : 0, then = new Set(S.told?.ids); let still = 0;
  for (const h of S.households) {
    const both = (k) => { add(k); add(h.invited + cap(k)); };
    if (toAsk(h)) add("askNext"); else if (waitingIn(h).length) { add("toReply"); f.quiet = Math.max(f.quiet, days(lastAsked(h), S.today)); } if (h.note) add("notes");
    for (const p of h.people) {
      both("guests"); both(standsAt(h, p)); if (h.invited === "day") { add("all:" + (h.group || "")); f["yes:" + (h.group || "")] ||= 0; if (p.reply === "yes") add("yes:" + (h.group || "")); }
      if (p.reply === "yes") both(p.child ? "children" : "adults");
      if (!p.first && p.reply !== "no") both("unnamed");
      if (p.on && S.finalBy && p.on > S.finalBy) add("changed");
      if (p.reply !== "yes" || h.invited !== "day") continue;
      if (then.has(p.id)) still++; if (S.told && foodOf(p) !== (S.told.food[p.id] || "")) add("foodNew"); if (!p.ate) add("foodOpen"); if (!p.first) add("cardsOpen");
      if (p.diet) { add("diets"); add("diet:" + p.diet); }
      if (p.allergy) { add("allergies"); add("allergy:" + p.allergy.toLowerCase()); }
      if (p.needs) add("needs");
    }
  }
  S.us.forEach((p, i) => { if (S.told && foodOf(p) !== S.told.us[i]) add("foodNew"); if (p.diet) { add("diets"); add("diet:" + p.diet); } if (p.allergy) { add("allergies"); add("allergy:" + p.allergy.toLowerCase()); } });
  f.invited = f.yes + f.waiting + f.no; f.asked = f.invited + two; [f.pctYes, f.pctWaiting, f.pctNo] = hundredths([f.yes + two, f.waiting, f.no]); // of everybody who has been asked, and the two of them are in it as they are everywhere
  f.two = two; f.coming = f.yes + two; f.dinnerNow = f.dayYes + two; f.dayOpen = f.dayWaiting + f.dayNotInvited; f.dinnerMost = f.dinnerNow + f.dayOpen;
  f.dinnerAdults = f.dayAdults + two; f.dinnerChildren = f.dayChildren; f.eveningMost = f.eveningYes + f.eveningWaiting + f.eveningNotInvited;
  const t = S.told; f.toldAdults = t?.adults || 0; f.toldChildren = t?.children || 0; f.toldEvening = t?.evening || 0; f.told = f.toldAdults + f.toldChildren;
  /* somebody who was taken off the list since is in the number the venue has, and not in ids any more. So who dropped is counted from the number */
  f.toldGap = t ? Math.abs(f.dinnerNow - f.told) : 0; f.joined = t ? f.dayYes - still : 0; f.dropped = t ? f.told - (t.plus || 0) - two - still : 0;
  f.seats = S.seats || 0; f.seatsFree = Math.max(0, f.seats - f.dinnerMost); f.seatsShort = f.seats ? Math.max(0, f.dinnerMost - f.seats) : 0;
  f.toGo = days(S.today, S.day); f.replyIn = days(S.today, S.replyBy); f.replyPast = days(S.replyBy, S.today);
  return f;
};
/* everybody who is invited for dinner has answered. Without dinner guests: everybody. And when the number is the last one the venue needs */
const allIn = (f) => f.guests > 0 && (f.dayGuests ? f.dayWaiting + f.dayNotInvited : f.waiting + f.notInvited) === 0;
const isFinal = (S, f = facts(S)) => allIn(f) || !!S.finalBy && daysTo(S.today, S.finalBy) <= 7;

/* ---------- every rule. An empty list means the plan is whole ----------
   The store refuses a change that breaks one of these */
const faults = (S) => {
  const bad = [], seen = new Set(), must = (ok, words) => { if (!ok) bad.push(words); }, tidy = (t, most) => typeof t === "string" && clean(t, most) === t, wordsOr = (t, most) => t === null || !!t && tidy(t, most);
  const by = new Map(S.households.flatMap((h) => h.people.map((p) => [p.id, { h, p }]))), past = (d) => isDate(d) && d <= S.today, whole = (n) => Number.isInteger(n) && n >= 0;
  must(S.v === VERSION, `the plan is version ${S.v}`); must(S.couple.length === 2, "the couple are not two people");
  must(isDate(S.today), "today is not a day");
  for (const k of ["day", "replyBy", "finalBy"]) must(S[k] === null || isDate(S[k]), `${k} is not a day`);
  for (const k of ["place", "where", "at", "eveningAt"]) must(!S[k] || wordsOr(S[k], 80), `${k} is neither words nor null`);
  must(S.looked === null || past(S.looked), `they last looked on ${S.looked}`); must(typeof S.asking === "boolean", "nobody knows whether the list is ready");
  must(S.seats === null || Number.isInteger(S.seats) && S.seats > 0, "seats is not a number of seats");
  const own = (id, k) => { must(new RegExp(`^${k}\\d+$`).test(id) && +id.slice(1) <= S.ids[k], `${id} is not an id we gave out`); must(!seen.has(id), `two things have the id ${id}`); seen.add(id); };
  for (const h of S.households) {
    own(h.id, "h"); must(h.people.length > 0, `${h.id} has nobody in it`); must(h.name && tidy(h.name, 120), `${h.id} has no proper name`);
    must(["day", "evening"].includes(h.invited), `${h.id} is invited to ${h.invited}`); must(h.sent === null ? h.sentFor === null : past(h.sent) && ["day", "evening"].includes(h.sentFor), `${h.id} was invited on ${h.sent}, for ${h.sentFor}`);
    must(Array.isArray(h.again) && h.again.every((d, i) => h.sent && past(d) && d >= (h.again[i - 1] || h.sent)), `${h.id} was asked again on ${h.again}, after ${h.sent}`);
    must(h.fed === undefined || isDate(h.fed), `${h.id} was asked what they eat on ${h.fed}`);
    must([null, 0, 1].includes(h.care), `${h.id} is looked after by ${h.care}`); must(typeof h.undated === "boolean" && (h.sent || !h.undated), `${h.id}: nobody knows whether the day they were asked is known`);
    must(h.was === null || h.sent && h.was.to === h.sentFor && h.was.to !== h.invited && Object.entries(h.was.said).length > 0 && Object.entries(h.was.said).every(([id, a]) => h.people.some((p) => p.id === id) && a.reply === "yes" && past(a.on)), `${h.id}: the yes that was put aside is not right`);
    must(h.answers === h.came.length && h.came.every((c, i) => past(c.on) && c.on >= (h.came[i - 1]?.on || c.on) && typeof c.note === "boolean" && ["said", "food", "needs", "named"].every((k) => c[k].every((id) => h.people.some((p) => p.id === id && (k !== "said" || p.how === "link"))))), `${h.id}: what came from their page is not whole`);
    for (const k of ["group", "note", "ours", "email", "phone", "address"]) must(wordsOr(h[k], 600), `${h.id}: ${k} is neither words nor null`);
    for (const p of h.people) {
      const host = p.plusOf && h.people.find((x) => x.id === p.plusOf), q = p.pair && by.get(p.pair)?.p;
      own(p.id, "p"); must(tidy(p.first, 60) && tidy(p.last, 60), `${p.id} has no proper name`); must(typeof p.child === "boolean", `${p.id} is neither a child nor grown up`);
      must(!p.plusOf || host && host !== p && !host.plusOf && !host.child, `${p.id} is the guest of somebody who is not there, or who can't bring one`);
      must(h.people.filter((x) => x.plusOf === p.id && !x.child).length < 2, `${p.id} brings more than one guest`);
      must(p.first || p.plusOf && !p.last, `${p.id} has no name`);
      must(p.pair === null || q && q !== p && q.pair === p.id && !q.child && partnerOf(h, p) === p.pair, `${p.id} is with ${p.pair}, and that does not go both ways`);
      must([null, "yes", "no"].includes(p.reply), `${p.id} said ${p.reply}`);
      must(p.reply ? ["link", "told"].includes(p.how) && past(p.on) : p.how === null && p.on === null, `${p.id}: the answer and how it came do not agree`);
      must(p.before === null || p.reply && ["yes", "no"].includes(p.before.reply) && p.before.reply !== p.reply && isDate(p.before.on) && p.before.on <= p.on, `${p.id}: the answer before this one makes no sense`);
      must(p.diet === null || DIETS.includes(p.diet), `${p.id} eats ${p.diet}`); must(typeof p.ate === "boolean" && (p.ate || !foodOf(p)), `${p.id} has not said about food, and we know what they eat`); for (const [k, most] of [["allergy", 120], ["needs", 120], ["short", 40]]) must(wordsOr(p[k], most), `${p.id}: ${k} is neither words nor null`);
    }
  }
  must(Array.isArray(S.us) && S.us.length === 2 && S.us.every((p) => (p.diet === null || DIETS.includes(p.diet)) && wordsOr(p.allergy, 120)), "what the couple eat is not right");
  const pairs = new Set(); for (const two of S.apart) {
    const [a, b] = two.map((id) => by.get(id)); must(two.length === 2 && a && b && a !== b, `${two} are kept apart, and one of them is not there`); if (!a || !b) continue;
    must(partnerOf(a.h, a.p) !== b.p.id, `${two} are together and kept apart`); const k = [...two].sort().join(); must(!pairs.has(k), `${two} are kept apart twice`); pairs.add(k);
  }
  must(Array.isArray(S.off) && S.off.every((x) => past(x.on) && x.h?.people?.length && x.h.name && x.h.people.every((p) => { const ok = /^p\d+$/.test(p.id) && !seen.has(p.id); seen.add(p.id); return ok; })), "who was taken off the list is not whole, or is on it as well");
  const t = S.told; if (t !== null) {
    must(past(t.on) && whole(t.adults) && whole(t.children) && whole(t.evening) && typeof t.final === "boolean", "what the venue was told is not whole");
    must(Array.isArray(t.us) && t.us.length === 2 && t.us.every((w) => tidy(w, 200)), "what the venue was told the couple eat is not right"); must(Object.entries(t.food).every(([id, w]) => t.ids.includes(id) && w && tidy(w, 200)), "the food the venue was told about is not right"); must(new Set(t.ids).size === t.ids.length && t.ids.every((id) => by.has(id)) && t.ids.length + 2 <= t.adults + t.children - (t.plus || 0), "who was in the number the venue has is not right");
  }
  const f = facts(S), of = (re) => total(Object.keys(f).filter((k) => re.test(k)), (k) => f[k]);
  must(f.guests === everyone(S).length, "the count of guests is not the number of people"); must(f.yes + f.no + f.waiting + f.notInvited === f.guests, "yes, no, waiting and not invited do not make everyone");
  must(f.adults + f.children === f.yes, "adults and children do not make the yes"); for (const k of ["guests", "yes", "no", "waiting", "notInvited", "adults", "children"]) must(f["day" + cap(k)] + f["evening" + cap(k)] === f[k], `day and evening do not make ${k}`); must(f.dayUnnamed + f.eveningUnnamed === f.unnamed, "day and evening do not make unnamed");
  must(f.dinnerAdults + f.dinnerChildren === f.dinnerNow, "adults and children do not make dinner"); must(f.dinnerMost - f.dinnerNow === f.dayGuests - f.dayYes - f.dayNo, "dinner at most is not everyone who may still come");
  must(of(/^diet:/) === f.diets && of(/^allergy:/) === f.allergies, "the diets do not add up"); must(!t || f.told - (t.plus || 0) + f.joined - f.dropped === f.dinnerNow, "who joined and who dropped do not make the difference");
  must(Object.values(f).every((n) => Number.isInteger(n) && n >= 0), "a count is not a whole number");
  return bad;
};

/* ---------- what is said ----------
   A sentence is one the header of a small phone can show on two lines, so there are shorter ways of saying it for long names. The core makes room for a longer one when it is read in another part (far, in doors.js) */
const brief = (...ways) => ways.find((t) => plain(t).length <= brief.most) || ways.at(-1); brief.most = 64; // "Aoife, Rob, Ella and Kathleen are off the list." A minute later nobody knows who "they" were
/* All of a family have the name of their line in the list, "Tom and Mary Daly and 2 children", and some of them their first names. one1: one by one all the same, where that name is too long for the sentence */
const who = (h, ps, one1) => (!one1 && ps.length > 1 && ps.length === h.people.length ? typed(nameLine(h, ps)) : list(ps.map((p) => typed(called(h, p)))));
const told = (h, ps, one, more, short) => brief(...[who(h, ps), who(h, ps, true), typed(h.name)].map((n) => `${n} ${ps.length > 1 ? more : one}.`), short);
const onDate = (S, iso) => typed(dayText(iso, S));
const text = (v, most) => clean(v, most) || null;

/* An answer, and the one before it when they changed their mind. The couple putting their own slip right on the same day is no change of mind */
const answer = (S, p, reply, how) => {
  const slip = p.how === "told" && how === "told" && p.on === S.today, was = slip ? p.before : p.reply ? { reply: p.reply, on: p.on } : null;
  return Object.assign(p, reply ? { reply, how, on: S.today, before: was?.reply === reply ? null : was } : { reply: null, how: null, on: null, before: null });
};
