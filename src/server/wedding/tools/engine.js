/* Made by wedding-tools/engine.mjs out of the parts in wedding-tools. Change those, and run it again: node wedding-tools/engine.mjs */
/* --- core/couple.js --- */
/* === couple ===
   Who marries, and when. In the app a couple starts with none of it: no names, no day, no place. Some don't know the day for months, and some call it "The Murphy wedding" for good. How the three tools speak of the two of them,
   of the wedding and of the day is here, once, for every wedding there is. STATES.md lists the sentences.
   D is anything with { couple, called, host, day } in it. At most one of the first three is known:
     couple   ["Mara", "Finn"], or ["", ""]      called   "The Murphy wedding", when that isn't two names      host   "Orla", who opened it, for as long as nobody has named the wedding
   What it gives is plain text as they typed it, never made safe for a page: whoever puts it on one does that.
     known(D)       both names are there.      names(D): "Mara and Finn", or ""
     title(D)       over a paper for the venue or for themselves, and the name of a file: "Mara and Finn", "The Murphy wedding", "Orla's wedding", "Our wedding"
     ours(D)        over what guests read in print. One name of the two is none there: "Mara and Finn", "The Murphy wedding", "Our wedding"
     sign(D, i)     under a message to a guest. i: who of the two looks after them, null for both. Each signs only for themselves: Core.me is who is looking (0, 1, or null when that isn't known), and to the other one's guests both names go. "" when nobody can sign it: then there is no line for it
     seats(D)       the two of them on their chairs, and wherever each has a name: ["Mara", "Finn"], ["Orla", "Orla's partner"], ["One of you", "One of you"].      apart(D): these two are not the same words
     you(D)         both of them, said to them: "Mara and Finn", "You two".      one(D, i): one of them inside a sentence: "Mara", "Orla", "Orla's partner", "one of you"
     guest(D)       to somebody who is invited, over their page and in their calendar: "Mara and Finn", "The Murphy wedding", "Orla's wedding", "The wedding".      them(D): "Mara and Finn", "Orla", "the couple"
     named(D)       the names we know, two, one or none: to see that a word is one of them
     group(D, g)    what they call a group of guests, inside a sentence: "neighbours", and "Mara's family" or "GAA friends" as they wrote it
     letters(D)     on the button for their account: "MF", "O", "".      face(D): the same as a drawing for the round button, 30 by 30, and a person where there are no letters
     head(D, go)    beside the name of each tool, when there is a day: "The Orchard, 79 days to go", "79 days to go", "Married at The Orchard". go: what the tool says of the days. "" without a day, and then undated() stands there
     undated(place) where "The Orchard, 79 days to go" stands, when there is no day. place: safe for a page already. A link to where the date is set, when the app says where that is (Core.ways.date)
     headEl(D, go, esc)   head() on the page itself. esc: makes words safe for one. go is safe already: the figure in it may be a part of its own. far(place): a long name, and that is a part of its own there (.far1), so that it can get shorter and the days stay.      placeEl(place, esc): the same for undated() */
const Couple = (() => {
  const is = (t) => typeof t === "string" && t.trim() !== "", own = (n) => n + (/s$/i.test(n) ? "'" : "'s"), first = (n) => [...n.trim()][0].toUpperCase(), far = (t) => is(t) && [...t].length > 24;
  const known = (D) => D.couple?.length === 2 && D.couple.every(is), names = (D) => (known(D) ? `${D.couple[0]} and ${D.couple[1]}` : ""), seats = (D) => (known(D) ? [...D.couple] : is(D.host) ? [D.host, `${own(D.host)} partner`] : ["One of you", "One of you"]);
  const ours = (D) => names(D) || (is(D.called) ? D.called : "Our wedding"), named = (D) => (known(D) ? [...D.couple] : is(D.host) ? [D.host] : []);
  return {
    known, names, seats, ours, apart: (D) => known(D) || is(D.host), title: (D) => (!known(D) && !is(D.called) && is(D.host) ? `${own(D.host)} wedding` : ours(D)),
    sign: (D, i = null) => { const me = Core.me ?? null; if (me !== null && i !== me) i = null; return known(D) ? (i === null ? names(D) : D.couple[i]) : is(D.host) && i !== 1 && me !== 1 ? D.host : ""; },
    you: (D) => names(D) || "You two", one: (D, i) => (known(D) || is(D.host) ? seats(D)[i] : "one of you"),
    guest: (D) => names(D) || (is(D.called) ? D.called : is(D.host) ? `${own(D.host)} wedding` : "The wedding"), them: (D) => names(D) || (is(D.host) ? D.host : "the couple"), named,
    group: (D, g) => (!g ? "" : named(D).some((n) => g.startsWith(n)) || /^\S+['’]s\s/.test(g) || /\p{Lu}/u.test(g.slice(1)) ? g : g[0].toLowerCase() + g.slice(1)),
    letters: (D) => (known(D) ? D.couple.map(first).join("") : is(D.host) ? first(D.host) : ""),
    face: (D) => { const l = Couple.letters(D).replace(/&/g, "&amp;").replace(/</g, "&lt;"); return l ? `<text x="15" y="19.6" text-anchor="middle">${l}</text>` : `<path style="fill: var(--on-fg)" d="M15 7.4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9ZM6.4 23.3c1.2-3.3 4.6-5.1 8.6-5.1s7.4 1.8 8.6 5.1A12 12 0 0 1 15 27a12 12 0 0 1-8.6-3.7Z"/>`; },
    head: (D, go) => (!D.day ? "" : !is(D.place) ? go : go === "Married" ? `Married at ${D.place}` : `${D.place}, ${go[0].toLowerCase()}${go.slice(1)}`),
    undated: (place = "") => { const to = Core.ways.date; return to ? `${place ? place + "\u2002 " : ""}<a class="way" href="${String(to).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">Set the date</a>` : place ? `${place}, no date yet` : "No date yet"; },
    far, placeEl: (t, esc) => (!is(t) ? "" : far(t) ? `<span class="far1">${esc(t)}</span>` : esc(t)),
    headEl: (D, go, esc) => { if (!D.day || !is(D.place)) return D.day ? go : ""; const at = esc(D.place), low = `${go[0].toLowerCase()}${go.slice(1)}`; return go === "Married" ? (far(D.place) ? `<b class="far1">Married at ${at}</b>` : `Married at ${at}`) : far(D.place) ? `<span class="far1">${at},</span>\u00a0${low}` : `${at}, ${low}`; },
  };
})();
const G = (() => {
/* --- guests/model.js --- */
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
const uuid = () => { const c = globalThis.crypto; if (c.randomUUID) return c.randomUUID(); const b = c.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };
const OURS = { h: /^(h\d+|wh-[\w-]{1,64})$/, p: /^(p\d+|wg-[\w-]{1,64})$/ };
const newId = (S, k) => (k === "h" ? "wh-" : "wg-") + uuid();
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
  const own = (id, k) => { must(OURS[k].test(id), `${id} is not an id we gave out`); must(!seen.has(id), `two things have the id ${id}`); seen.add(id); };
  for (const h of S.households) {
    own(h.id, "h"); must(h.people.length > 0, `${h.id} has nobody in it`); must(h.name && tidy(h.name, 120), `${h.id} has no proper name`);
    must(["day", "evening"].includes(h.invited), `${h.id} is invited to ${h.invited}`); must(h.sent === null ? h.sentFor === null : past(h.sent) && ["day", "evening"].includes(h.sentFor), `${h.id} was invited on ${h.sent}, for ${h.sentFor}`);
    must(Array.isArray(h.again) && h.again.every((d, i) => h.sent && past(d) && d >= (h.again[i - 1] || h.sent)), `${h.id} was asked again on ${h.again}, after ${h.sent}`);
    must(h.fed === undefined || isDate(h.fed), `${h.id} was asked what they eat on ${h.fed}`);
    must([null, 0, 1].includes(h.care), `${h.id} is looked after by ${h.care}`); must(typeof h.undated === "boolean" && (h.sent || !h.undated), `${h.id}: nobody knows whether the day they were asked is known`);
    must(h.was === null || h.sent && h.was.to === h.sentFor && h.was.to !== h.invited && Object.entries(h.was.said).length > 0 && Object.entries(h.was.said).every(([id, a]) => h.people.some((p) => p.id === id) && a.reply === "yes" && past(a.on)), `${h.id}: the yes that was put aside is not right`);
    must(h.answers === h.came.length && h.came.every((c, i) => past(c.on) && c.on >= (h.came[i - 1]?.on || c.on) && typeof c.note === "boolean" && ["said", "food", "needs", "named"].every((k) => c[k].every((id) => h.people.some((p) => p.id === id && (k !== "said" || p.how === "link"))))), `${h.id}: what came from their page is not whole`);
    for (const k of ["group", "note", "ours", "email", "phone", "address"]) must(wordsOr(h[k], 1000), `${h.id}: ${k} is neither words nor null`);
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
      must(p.diet === null || DIETS.includes(p.diet), `${p.id} eats ${p.diet}`); must(typeof p.ate === "boolean" && (p.ate || !foodOf(p)), `${p.id} has not said about food, and we know what they eat`); for (const [k, most] of [["allergy", 300], ["needs", 120], ["short", 40]]) must(wordsOr(p[k], most), `${p.id}: ${k} is neither words nor null`);
    }
  }
  must(Array.isArray(S.us) && S.us.length === 2 && S.us.every((p) => (p.diet === null || DIETS.includes(p.diet)) && wordsOr(p.allergy, 120)), "what the couple eat is not right");
  const pairs = new Set(); for (const two of S.apart) {
    const [a, b] = two.map((id) => by.get(id)); must(two.length === 2 && a && b && a !== b, `${two} are kept apart, and one of them is not there`); if (!a || !b) continue;
    must(partnerOf(a.h, a.p) !== b.p.id, `${two} are together and kept apart`); const k = [...two].sort().join(); must(!pairs.has(k), `${two} are kept apart twice`); pairs.add(k);
  }
  must(Array.isArray(S.off) && S.off.every((x) => past(x.on) && x.h?.people?.length && x.h.name && x.h.people.every((p) => { const ok = OURS.p.test(p.id) && !seen.has(p.id); seen.add(p.id); return ok; })), "who was taken off the list is not whole, or is on it as well");
  const t = S.told; if (t !== null) {
    must(past(t.on) && whole(t.adults) && whole(t.children) && whole(t.evening) && typeof t.final === "boolean", "what the venue was told is not whole");
    must(Array.isArray(t.us) && t.us.length === 2 && t.us.every((w) => tidy(w, 200)), "what the venue was told the couple eat is not right"); must(Object.entries(t.food).every(([id, w]) => t.ids.includes(id) && w && tidy(w, 400)), "the food the venue was told about is not right"); must(new Set(t.ids).size === t.ids.length && t.ids.every((id) => by.has(id)) && t.ids.length + 2 <= t.adults + t.children - (t.plus || 0), "who was in the number the venue has is not right");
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
/* --- guests/names.js --- */
/* ===== names: telling them apart, finding them, and reading what somebody types =====
     fold(text)              for comparing: no accents, no capitals, no marks. "padraig" is Pádraig, "obrien" is O'Brien. Other alphabets stay as they are
     shortName(S, person)    what goes on a place card
     find(S, words, most)    people and households, best first: [{ hid, pid, name, home, why, hit }]
     nameOf(text)            one person: { first, last }
     readNames(text)         everybody in one line: [{ first, last, child, guest, diet, allergy, needs }]
     readList(text, S)       a pasted list, one household a line. Nothing is saved by it: addList() does that, with the rows they want
   Only these can be seen by the other parts. The rest is this file's own business. */
const { fold, shortName, find, nameOf, readNames, readList } = (() => {
const LETTER = { ł: "l", ø: "o", đ: "d", ð: "d", þ: "th", ß: "ss", æ: "ae", œ: "oe", ı: "i" }, folded = new Map();
const foldNow = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[łøđðþßæœı]/g, (c) => LETTER[c]).replace(/['\u2018\u2019\u02bc\u00b4`".]/g, "").replace(/[-\u2010-\u2015_/\s]+/g, " ").trim().normalize("NFC");
/* the names of a big wedding are compared a hundred thousand times for one sheet of place cards, so what was folded once is kept */
const fold = (t) => { t = String(t ?? ""); let f = folded.get(t); if (f === undefined) { if (folded.size > 5000) folded.clear(); f = foldNow(t); if (t.length < 200) folded.set(t, f); } return f; };
const tight = (t) => t.replace(/ /g, ""), full = (p) => [p.first, p.last].filter(Boolean).join(" "), hasWord = (t) => /\p{L}/u.test(t);

/* ---------- a place card ----------
   Two names are too close when only an accent is different, or one letter in a name of 5 or more: Pádraic and Pádraig, Finn and Fionn */
const close = (x, y) => {
  let a = fold(x), b = fold(y); if (a === b) return true; if (a.length > b.length) [a, b] = [b, a]; if (b.length < 5 || b.length - a.length > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(a.length === b.length ? i + 1 : i) === b.slice(i + 1);
};
/* The first name. When somebody else at dinner, or one of the couple, has one that is too close, the first letter of the surname comes after it, and all of
   the surname when that is not enough. What the couple chose themselves always wins */
const shortName = (S, p) => {
  const { h } = personBy(S, p.id); if (p.short || !p.first || !p.last || TITLE.test(p.first)) return p.short || called(h, p);
  const near = [], letter = (x) => fold([...x.last][0] || ""); for (const x of S.households) if (x.invited === "day") for (const q of x.people) if (q.id !== p.id && q.first && q.reply !== "no" && close(q.first, p.first)) near.push(q);
  if (!near.length && !Couple.named(S).some((n) => close(n, p.first))) return p.first; return near.some((x) => letter(x) === letter(p)) ? inFull(h, p) : `${p.first} ${[...p.last][0]}`;
};

/* ---------- finding somebody ----------
   Best first: a first name that starts with it, then a surname, then a household that is called that, then anywhere at all. Two words can be a first name and a surname.
     pid: the person, or null when it is the household.  home: what their household is called.  hit: the words that it was found in, as they are written
     why: "first", "last", "both", "in" (in the middle of a name), "guest", "short", "diet", "allergy", "needs", and for a household "name", "group", "email", "phone", "address", "note", "ours" */
const find = (S, words, most = 8) => {
  const q = fold(words), t = tight(q), two = q.split(" "), digits = /^[\d\s+()-]{3,}$/.test(String(words)) ? String(words).replace(/\D/g, "") : "", out = []; if (!t) return out;
  const starts = (s) => tight(s).startsWith(t) || (" " + s).includes(" " + q), any = (s) => t.length > 1 && tight(s).includes(t), said = (x) => !!x && (starts(fold(x)) || any(fold(x)));
  const cut = (a, b) => two.some((_, i) => i && tight(a).startsWith(two.slice(0, i).join("")) && (tight(b).startsWith(two.slice(i).join("")) || (" " + b).includes(" " + two.slice(i).join(" "))));
  const person = (h, p) => {
    if (!p.first) return said(called(h, p)) ? [3, "guest", called(h, p)] : null; const f = fold(p.first), l = fold(p.last);
    if (tight(f).startsWith(t)) return [f === q ? 0 : .1, "first", p.first]; if (starts(f)) return [.2, "first", p.first]; if (cut(f, l) || two.length > 1 && tight(f + l).startsWith(t)) return [0, "both", full(p)]; if (cut(l, f)) return [1, "both", full(p)];
    if (l && starts(l)) return [l === q ? 1 : 1.1, "last", p.last]; if (any(f + l)) return [3, "in", full(p)]; const k = ["short", "diet", "allergy", "needs"].find((k) => said(p[k])); return k ? [4, k, p[k]] : null;
  };
  const home = (h) => {
    if (starts(fold(h.name))) return [2, "name", h.name]; if (any(fold(h.name))) return [3, "name", h.name]; if (digits && h.phone?.replace(/\D/g, "").includes(digits)) return [4, "phone", h.phone];
    const k = ["group", "email", "address", "note", "ours"].find((k) => said(h[k])); return k ? [4, k, h[k]] : null;
  };
  for (const h of S.households) {
    const n = out.length; for (const p of h.people) { const m = person(h, p); if (m) out.push({ at: m[0], hid: h.id, pid: p.id, name: inFull(h, p), home: h.name, why: m[1], hit: m[2] }); }
    if (out.length === n) { const m = home(h); if (m) out.push({ at: m[0], hid: h.id, pid: null, name: h.name, home: h.name, why: m[1], hit: m[2] }); } // the household itself is only said when nobody in it was found
  }
  return out.sort((a, b) => a.at - b.at).slice(0, most).map(({ at, ...x }) => x);
};

/* ---------- one name ---------- */
const LITTLE = "Ó|Ní|Nic|Mac|Mc|Uí|Ui|O|Giolla|de|del|della|la|le|van|von|den|der|ten|ter|da|das|dos|du|di|al|el|bin|ibn"; // these belong to the surname that comes after them
const SPLIT_AT = new RegExp(`^(.+?)\\s+((?:(?:${LITTLE})\\s+)*\\S+)$`, "iu"), FATHER = /^(fr|father|sr|sister|br|brother|rev|canon|aunt|aunty|auntie|uncle|nan|nana|nanny|gran|granny|granda|grandad|granddad|grandma|grandpa)\.?$/i, SMALL = new RegExp(` (${LITTLE.split("|").filter((x) => /^[a-z]/.test(x)).join("|")})(?= )`, "gi");
/* a name that was typed all in small letters gets its capitals. Anything else stays the way they wrote it */
const shouted = (t) => t.length > 3 && t === t.toUpperCase() ? t.toLowerCase() : t; // TOM DALY. TJ stays TJ
const capitals = (t0, t = shouted(t0)) => t !== t.toLowerCase() ? t : t.replace(/(^|[\s'\u2019-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bMc(\p{Ll})/gu, (_, b) => "Mc" + b.toUpperCase()).replace(SMALL, (m) => m.toLowerCase());
const nameOf = (words) => {
  let t = capitals(clean(String(words ?? "").replace(/^[\s.,:;*_~|?!-]+|[\s,:;*_~|?!-]+$/g, ""), 200)), after = ""; t = t.replace(/\s+(jnr|jr|snr|junior|senior|iii?)\.?$/i, (m) => { after = m; return ""; });
  const w = t.split(" "); if (w.length > 2 && TITLE.test(w[0]) && !FATHER.test(w[0])) t = w.slice(1).join(" "); if (w.length === 2 && FATHER.test(w[0])) return { first: clean(t), last: "" }; // Fr Brendan and Aunt Bríd: that is what they are called
  const m = SPLIT_AT.exec(t); return m ? { first: clean(m[1]), last: clean(m[2] + after) } : { first: clean(t + after), last: "" };
};
const someone = (x) => ({ first: "", last: "", child: false, guest: false, diet: null, allergy: null, needs: null, ...x });

/* ---------- the words that are not names ---------- */
const COUNTS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], numberIn = (w) => !w ? 0 : /^an?$/.test(w) ? 1 : Math.max(0, COUNTS.indexOf(w)) || +w || 0;
const N = `\\d{1,2}|an?|${COUNTS.slice(1).join("|")}`, WHOSE = "(?:(?:the|their|his|her|our|my|all|and|with) )*";
const KIDS = new RegExp(`^${WHOSE}(?:(${N}) )?(?:(?:small|young|little|wee) )*(kids?|child(?:ren)?|bab(?:y|ies)|infants?|toddlers?|newborns?|sons?|daughters?|boys?|girls?|twins|triplets|little ones?)(?: (.+))?$`), ONE_KID = /^(?:kid|child|baby|infant|toddler|newborn|son|daughter|boy|girl)$/;
const GUESTS = new RegExp(`^${WHOSE}(?:(${N}) )?(?:\\+ ?1|guests?|plus ones?|partner|wife|husband|boyfriend|girlfriend|fiancee?|spouse|date|other half|friends?|others?|adults?|people|more|tb[ac])(?: name)?(?: tb[ac])?$`);
const EATS = { vegetarian: "v veg veggie vegetarian", vegan: "vegan", pescatarian: "pescatarian pescetarian pesc", halal: "halal" }, DIET_OF = Object.assign(Object.create(null), Object.fromEntries(Object.entries(EATS).flatMap(([k, v]) => v.split(" ").map((w) => [w, k])))); // nothing else in it: "constructor" is no food
const FOOD = /^(?:no )?((?:tree )?nuts?|peanuts?|shellfish|fish|seafood|prawns?|eggs?|milk|dairy|lactose|gluten|wheat|soya?|sesame|celery|mustard|kiwi|strawberr(?:y|ies)|mushrooms?|tomato(?:es)?)(?: free)?$/;
const HELP = /wheel ?chair|walking (?:frame|stick|aid)|zimmer|crutch|high ?chair|booster|no (?:stairs|steps)|ground floor|hearing|near the|mobility|blind|deaf/;
const EVENING_IS = /^(?:the )?(?:evening|eve|afters?|night)(?: (?:only|guests?|list|people|invites?|do))*$/, DAY_IS = /^(?:the )?(?:(?:full|all|whole) )?(?:day|ceremony|dinner|day and evening)(?: (?:only|guests?|list|people|invites?))*$/;
const GROUP_IS = /^(?:\S+(?:'s|s') )?(?:(?:old|close|other|school|college|uni|work|football|club|childhood) )*(?:family|friends|neighbou?rs|colleagues|workmates|relatives|relations|cousins|side|work)$/i, isGroup = (t) => GROUP_IS.test(t.replace(/[\u2018\u2019]/g, "'")) && !/^the\s/i.test(t);
const FAMILY = /^(?:the\s+)?(\S.*?)\s+(?:family|household|clan)(?:\s+(?:of|x)?\s*\d+)?$/i, STREET = /^\d+\w?\s.*\b(?:street|st|road|rd|avenue|ave|lane|row|drive|park|court|close|terrace|crescent|place|view|heights|way|square|grove|green|estate)\b/i;
/* what a few words say about somebody, or null when they say nothing we know. age: a bare number, and only the rest of the line can tell what it means */
const about1 = (words) => {
  const t = clean(words, 120), q = fold(t).replace(/^(?:(?:is|eats|has(?: an?)?|only) )+/, "").replace(/ (?:meal|option|food|diet|please)$/, ""), bare = q.replace(/\b(?:allerg(?:y|ies|ic)|intoleran(?:t|ce))\b(?: to)?/g, " ").replace(/\s+/g, " ").trim(); let m;
  if (!q) return {}; if (DIET_OF[q]) return { diet: DIET_OF[q] }; if (/^(?:coeliac|celiac)(?: disease)?$/.test(bare)) return { allergy: "coeliac" }; if (q === "gf" || q === "df") return { allergy: q === "gf" ? "gluten" : "dairy" };
  if ((m = FOOD.exec(bare))) return { allergy: m[1].replace(/^((?:tree )?nut|peanut|prawn|egg|mushroom)$/, "$1s") }; if (/allerg|intoleran|anaphyla|epi ?pen|coeliac|celiac/.test(q)) return { allergy: t };
  if (HELP.test(q)) return { needs: cap(t) }; if (EVENING_IS.test(q)) return { invited: "evening" }; if (DAY_IS.test(q)) return { invited: "day" };
  if ((m = /^(aged? )?(\d{1,2})( ?(?:yrs?|years?|yo|y|months?|mths?|mo|m))?(?: old)?$/.exec(q))) return m[1] || m[3] ? { child: +m[2] < 18 || /m/.test(m[3] || "") } : { age: +m[2] };
  if (ONE_KID.test(q)) return { child: true }; if ((m = /^\+ ?(\d)$/.exec(q))) return { guests: +m[1] }; if ((m = GUESTS.exec(q))) return { guests: numberIn(m[1]) || 1 }; return null;
};

/* ---------- one line ----------
   ask: what only they can say. "names" who is meant, "first" what Mr or Mrs Murphy is called, "kids" how many children */
const BETWEEN = /\s*(?:[,;&+|/]|\s(?:and|agus|with|plus)\s)\s*/i, INNER = /\s*(?:[,;&+/]|\sand\s)\s*/i, DASH = /\s+[-\u2013\u2014]+\s+/;
const aboutAll = (words) => { const one = about1(words); if (one) return [one]; const all = words.split(INNER).filter((b) => b.trim()).map(about1); return all.length && all.every(Boolean) ? all : null; }; // "veg, nut allergy" says two things
const namesOne = (b) => hasWord(b) && !about1(b) && !KIDS.test(fold(b)) && !GUESTS.test(fold(b)), areNames = (words) => hasWord(words) && !words.split(INNER).some((b) => about1(b) || KIDS.test(fold(b)));
/* what a group is called, and what comes after it. After a dash there have to be two of them, because "The Rowing Club - Cork" names nobody */
const AFTER = /^\s*(.*?\b(?:family|household|clan)|the\s+\S+)\s*(?::|\s[-\u2013\u2014]+\s)\s*(\S.*)$/i, AFTER_MORE = /^\s*(the\s[^,;:&+|/]+?)\s*(?::\s*(?=\S)|\s[-\u2013\u2014]+\s+(?=.*(?:[,;&+|/]|\sand\s)))(\S.*)$/i;
/* "The Dalys", "The Lynches", "The Mac Mahons". The neighbours are nobody's surname */
const SURNAME = new RegExp(`^the\\s+((?:(?:${LITTLE})\\s+)*\\S+?)(?:(?<=ch|sh|s|x|z)es|(?<!s)s)$`, "i"), PEOPLE = "friends|neighbou?rs|colleagues|workmates|relatives|relations|cousins|aunts|uncles|sisters|brothers|parents|grandparents|girls|boys|lads|lasses|ladies|bridesmaids|groomsmen|ushers|flatmates|housemates|classmates|teammates|musicians|others", NO_SURNAME = new RegExp(`^the (?:${PEOPLE})$`, "i");
/* "Work: Tom Daly, Ann Byrne", "Evening: Ger Mackey + guest": before the colon stands where they belong, as it does on a line of its own. Any other word there could be somebody, and stays as they wrote it */
const PLACE = new RegExp(`(?:^|\\s)(?:${PEOPLE}|side|work|office|club|team|gang|crew|band|choir|school|college|uni|university|party)$`, "i");
const placeOf = (body) => { const m = /^([^,;:|&+@/()[\]{}]{2,60}):\s+(\S.*)$/.exec(body), q = m && fold(m[1]); return m && !/^the\s/i.test(m[1]) && (EVENING_IS.test(q) || DAY_IS.test(q) || isGroup(m[1]) || PLACE.test(m[1])) && m[2].split(INNER).some(namesOne) ? { of: m[1] + ":", body: m[2] } : null; };
const readLine = (line) => {
  const inside = [], row = { people: [], title: "", ours: [], ask: null, invited: null, address: null }, P = row.people, hole = (x) => { inside.push(x); return ` \ue000${inside.length - 1}\ue001 `; }; let kids = false, size = 0;
  const s = (" " + String(line).replace(/[\ue000\ue001]/g, " ").replace(/\p{Extended_Pictographic}|\ufe0f/gu, " ").replace(/\bn\/a\b/gi, " ").replace(/\bplus[\s-]+(?:ones?|1)\b/gi, "+ guest") + " ").replace(/[([{]([^()[\]{}]*)[)\]}]?/g, (_, x) => hole(x))
    .replace(/\baged?\s+\d[\d\s,&]*(?:and\s+\d+)?\s*(?:yrs?|years?|months?)?(?:\s+old)?(?=\W|$)/gi, hole).replace(/\s[x\u00d7]\s?(\d)\s*$/i, (_, n) => { size = +n; return " "; }); // brackets are taken out first, because a comma in them divides nobody
  const holes = (t) => ({ t: clean(t.replace(/\ue000\d+\ue001/g, " "), 5000), in: [...t.matchAll(/\ue000(\d+)\ue001/g)].map((m) => inside[+m[1]]).filter((x) => x.trim()) });
  /* "+1" and "guest" are somebody with no name yet, unless the name stands right behind it: "+1 (Sarah Daly)" */
  const more = (n) => { if (n > 0) P.push(someone({ guest: true })); if (n > 1) row.ask = "names"; }, bring = (n, extra) => { const who = extra.filter(areNames); if (who.length) P.push(...who.flatMap((x) => x.split(INNER)).filter(hasWord).map((x) => someone(nameOf(x)))); else more(n); return extra.filter((x) => !who.includes(x)); }, children = (n) => { for (let i = 0; i < Math.min(n, 12); i++) P.push(someone({ child: true })); };
  /* what stands in brackets or after a dash is about the one before it. What says nothing we know goes to the couple's own note, so nothing they typed is lost */
  const tell = (words, x) => {
    const all = aboutAll(words); if (!all || !x && all.some((e) => e.diet || e.allergy || e.needs)) { if (hasWord(words)) row.ours.push(clean(words, 200)); return; }
    for (const e of all) { if (e.invited) row.invited = e.invited; if (e.guests && x) more(e.guests); if (!x) continue; if (e.diet) x.diet = e.diet; for (const k of ["allergy", "needs"]) if (e[k]) x[k] = [x[k], e[k]].filter(Boolean).join(", "); if (e.child) x.child = true; if (e.age) x.age = e.age; }
  };
  /* "The Lynch family", "The Lynches", "The football club". They name nobody, unless the names come after it: "The Rowing Club: Ray Colgan, Tim Hale (coeliac)".
     What comes after it and names nobody is about all of them: "The Dalys - evening only" */
  const after = AFTER.exec(s) || AFTER_MORE.exec(s), whole = holes(after ? after[1] : s), title = clean(whole.t.replace(/[\s:,-]+$/, ""), 120), theirs = after ? after[2].replace(/\ue000(\d+)\ue001/g, (_, i) => `(${inside[+i]})`) : "", named = !!after && after[2].split(INNER).some((b) => namesOne(holes(b).t));
  if ((FAMILY.test(title) || /^the\s/i.test(title)) && (!BETWEEN.test(title) || named && !FAMILY.test(title))) {
    const last = isGroup(title) || NO_SURNAME.test(title) ? "" : FAMILY.exec(title)?.[1].replace(/^the\s+/i, "") || SURNAME.exec(title)?.[1] || "", names = named ? theirs : after ? "" : whole.in.filter(areNames).join(", ");
    row.title = cap(title.replace(/\s+(?:of|x)?\s*\d+$/i, "")); for (const x of whole.in) if (after || !areNames(x)) tell(x, null); if (after && !named) tell(theirs, null);
    if (names) { const r = readLine(names); P.push(...r.people.map((p) => p.first && !p.last ? { ...p, last: capitals(last) } : p)); row.ask = r.ask; row.ours.push(...r.ours); row.invited = r.invited || row.invited; row.address = r.address; } if (!P.length) row.ask = "names"; return row;
  }
  const parts = s.split(BETWEEN);
  for (let i = 0; i < parts.length; i++) {
    const { t: said, in: extra } = holes(parts[i]), [head, ...tail] = said.split(DASH), q = fold(head), last = P.at(-1); let m; const rest = (x, from = [...extra, ...tail]) => { for (const w of from) tell(w, x); };
    if (!head) { rest(last); continue; } if (STREET.test(head)) { row.address = clean(parts.slice(i).map((x) => holes(x).t).filter(Boolean).join(", "), 200); break; }
    if (/^\d{1,2}$/.test(q)) { const left = last ? bring(+q, extra) : extra; rest(P.at(-1), [...left, ...tail]); continue; } if (!hasWord(head)) continue; // "+1", "+2"
    if (last && /^(?:(?:the|their|his|her) )?(?:family|fam|co)$/.test(q)) { children(1); row.ask ||= "kids"; rest(P.at(-1)); continue; } // "John and Mary and family"
    if (FAMILY.test(head) || /^the\s/i.test(head) && !KIDS.test(q) && !GUESTS.test(q)) { row.title ||= last ? "" : cap(head); row.ask = "names"; rest(last); continue; }
    if (last && GUESTS.test(q)) { const left = bring(numberIn(GUESTS.exec(q)[1]) || 1, extra); rest(P.at(-1), [...left, ...tail]); continue; }
    if ((m = KIDS.exec(q)) && (last || m[1]) && !(m[3] && ONE_KID.test(m[2]))) {
      const n = numberIn(m[1]) || { twins: 2, triplets: 3 }[m[2]] || (ONE_KID.test(m[2]) ? 1 : 0), named = extra.filter(areNames), own = m[3] ? head.replace(/^.*?\b(?:kids|children|babies|infants|toddlers|newborns|sons|daughters|boys|girls|twins|triplets|ones?)\b\s*:?\s*/i, "") : "";
      const who = [own, ...named].flatMap((x) => x.split(INNER)).filter(hasWord).map((x) => someone({ ...nameOf(x), child: true })); P.push(...who); children(who.length ? n - who.length : n || 1); if (!n && !who.length) row.ask ||= "kids"; if (own) kids = true;
      rest(P.at(-1), [...extra.filter((x) => !named.includes(x) && hasWord(x)), ...tail]); continue;
    }
    if (last && aboutAll(head)) { tell(head, last); rest(last); continue; } // "Jack Moran, vegetarian"
    /* Mr and Mrs John Murphy: he is John, and what she is called only they know */
    const next = /^(?:mr|dr|prof)\.?$/i.test(head) && parts[i + 1] ? holes(parts[i + 1]).t.split(" ") : []; if (next.length > 2 && TITLE.test(next[0])) { const n = nameOf(next.slice(1).join(" ")); P.push(someone(n), someone({ first: capitals(next[0]), last: n.last })); row.ask ||= "first"; i++; rest(P.at(-1), holes(parts[i]).in); continue; }
    const small = /^(kid|child|son|daughter|boy|girl|baby|infant|toddler|newborn)\s+(\S.*)$/i.exec(head), baby = small && /^baby$/i.test(small[1]), person = someone(baby && !/\s/.test(small[2]) ? { first: capitals(head) } : nameOf(small && !baby ? small[2] : head)); person.child = kids || !!small; if (!person.first) continue;
    P.push(person); if (TITLE.test(person.first)) row.ask ||= "first"; for (const x of tail) if (/^\p{Lu}\S*\s\p{Lu}\S*$/u.test(x) && !isGroup(x) && !aboutAll(x)) P.push(someone(nameOf(x))); else tell(x, person); rest(person, extra);
  }
  if (size > P.length && P.length) more(size - P.length);
  /* One surname at the end is for everybody before it who has none, and for the children when all the grown-ups have the same one */
  for (let i = P.length - 1, last = ""; i >= 0; i--) if (P[i].first) { if (P[i].last) last = P[i].last; else if (!P[i].child) P[i].last = last; }
  /* "(6)" after one of several is how old they are. After somebody on their own it is how many are coming */
  for (const x of [...P]) if (x.age) { const n = x.age; delete x.age; if (P.length > 1) x.child ||= n < 18; else if (n > 1) more(n - 1); }
  const grown = P.filter((x) => x.first && !x.child), one = grown.length && grown.every((x) => x.last === grown[0].last) ? grown[0].last : ""; for (const x of P) if (x.first && x.child && !x.last) x.last = one;
  if (!P.some((x) => x.first)) { P.length = 0; row.ask = "names"; } else if (!grown.length && P.some((x) => !x.first)) row.ask = "names"; return row; // nobody is there to bring them
};
const readNames = (words) => readLine(clean(words, 2000)).people;

/* ---------- a whole list ---------- */
const MAIL = /<?\s*(?:mailto:)?([^\s<>(),;:"|]+@[^\s<>(),;:"|]+\.[^\s<>(),;:"|]+)\s*>?/gi, PHONE = /(?:\+|\(\+?)?\d[\d\s().-]{5,}\d(?!\w)/g, LABEL = /\b(?:e-?mail|tel|telephone|phone|mobile|mob|cell|contact)\s*[:.]\s*/gi;
const BULLET = /^\s*(?:(?:\d{1,3}\s*[.)]|[-*\u2022\u2013\u2014\u00b7\u25aa\u25e6\u2023\u25cf\u25a0]|\[[ xX]?\]|[\u2610-\u2612\u2713\u2714])\s*)+(?=\S)/;
const HEADS = {
  first: /^(?:first|first ?names?|given names?|forenames?)$/, last: /^(?:last|last ?names?|surnames?|family names?|second names?)$/, name: /^(?:names?|guests?|guest (?:names?|list)|full names?|households?|who|invitees?)$/, email: /^(?:e ?mails?|e ?mail address(?:es)?)$/,
  phone: /^(?:phones?|mobiles?|tel|telephone|cell|contact|number|(?:phone|mobile|contact|telephone) (?:number|no))$/, group: /^(?:groups?|side|category|relation|relationship|list|from)$/, evening: /^(?:evening|evening only|evening guests?|afters|day or evening|day evening|invited(?: to| for)?|invitation|type)$/,
  children: /^(?:children|kids|child|(?:no|number|#)(?: of)? (?:children|kids))$/, plus: /^(?:plus ?ones?|plus 1|\+ ?1|partner|bringing (?:a )?guest)$/, food: /^(?:diets?|dietary(?: requirements?| needs)?|food|meals?|menu|allerg(?:y|ies))$/, address: /^(?:address|(?:postal|home) address)$/, ours: /^(?:notes?|comments?|remarks?)$/, needs: /^(?:needs|access|accessibility)$/,
};
const headOf = (cell) => { const q = fold(cell).replace(/[:?*]/g, "").trim(); return Object.keys(HEADS).find((k) => HEADS[k].test(q)) || null; };
const cellsOf = (line, by) => {
  if (by === "\t") return line.split("\t").map((c) => clean(c.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/""/g, "\""), 300));
  const out = [""]; let q = false; for (const c of line) if (c === "\"") q = !q; else if (c === by && !q) out.push(""); else out[out.length - 1] += c; return out.map((c) => clean(c, 300));
};
const YES = /^(?:y|yes|x|true|1|\u2713|\u2714)$/, NO = /^(?:n|no|false|0|none|)$/;
/* email addresses and phone numbers, and the line without them */
const reach = (line) => {
  const mails = [], phones = []; let t = line.replace(MAIL, (_, m) => { mails.push(m); return " "; }).replace(PHONE, (m) => { if (m.replace(/\D/g, "").length < 7 || /^\d{4}-\d\d-\d\d$/.test(m)) return m; phones.push(clean(m, 40)); return " "; });
  if (mails.length || phones.length) t = t.replace(LABEL, " ").replace(/[\s,;:|<>-]+$/, " "); return { t, email: clean(mails.join(", "), 120) || null, phone: clean(phones.join(", "), 40) || null };
};
/* a line that says what comes after it: "Evening:", "Mara's family:", "Neighbours" */
const heading = (line, after) => {
  const ends = /:\s*$/.test(line), t = clean(line.replace(BULLET, "").replace(/:\s*$/, "").replace(/\s*\(\d+\)\s*$/, "")), q = fold(t); if (!t || t.length > 60 || /@/.test(t)) return null;
  if (EVENING_IS.test(q)) return { group: null, invited: "evening" }; if (DAY_IS.test(q)) return { group: null, invited: "day" }; if (!ends && !isGroup(t)) return null;
  const bits = t.split(/\s*[()\u2013\u2014:]\s*|\s-\s/).filter(Boolean), eve = (b) => EVENING_IS.test(fold(b)), rest = bits.filter((b) => !eve(b) && !DAY_IS.test(fold(b))).join(", ");
  return { group: rest || null, invited: bits.some(eve) || after === "evening" ? "evening" : "day" }; // a group that comes right after "Evening:" is a group of evening guests
};
/* one row of a spreadsheet. Without headings it goes by what each cell looks like, and a number that nobody explains has to be asked about */
const readCells = (cells, heads) => {
  const c = {}, add = (k, v) => { c[k] = c[k] ? c[k] + ", " + v : v; }; let unsure = false;
  if (heads) heads.forEach((k, i) => { if (k && cells[i]) add(k, cells[i]); });
  else for (const v of cells.filter(Boolean)) {
    const r = reach(v), e = about1(v), q = fold(v);
    if (r.email) add("email", r.email); else if (r.phone) add("phone", r.phone); else if (/^\d+$/.test(v)) { if (c.name && +v && +v < 13) { add("children", v); unsure = true; } } // the number before the name only counts the rows
    else if (e?.invited) c.evening = e.invited; else if (YES.test(q) || NO.test(q)) continue; else if (!c.name) c.name = v; else if (e?.diet || e?.allergy) add("food", v); else if (e?.needs) add("needs", v);
    else if (!c.last && !c.group && !isGroup(v) && !/\b(?:family|friends?|work|college|school|club)\b/i.test(v) && v.split(" ").length < 4 && !readLine(c.name).people.some((p) => p.last)) c.last = v; else if (!c.group) c.group = v; else add("ours", v);
  }
  const name = c.first || c.name || "", firsts = name.split(BETWEEN), lasts = (c.last || "").split(BETWEEN), row = readLine(!name ? "" : firsts.length > 1 && firsts.length === lasts.length ? firsts.map((f, i) => `${f} ${lasts[i]}`).join(", ") : [name, c.last].filter(Boolean).join(" ")), P = row.people, named = P.filter((p) => p.first);
  if (!name && c.last) row.title = c.last;
  if (c.plus && named.length && !NO.test(fold(c.plus))) P.push(someone(YES.test(fold(c.plus)) || GUESTS.test(fold(c.plus)) ? { guest: true } : nameOf(c.plus)));
  if (c.children && named.length && !NO.test(fold(c.children))) {
    const q = fold(c.children), n = numberIn(/^(\d+)/.exec(q)?.[1] || q), last = named.every((p) => p.last === named[0].last) ? named[0].last : "", yes = YES.test(q) && q !== "1";
    P.push(...n || yes ? Array.from({ length: Math.min(n || 1, 12) }, () => someone({ child: true })) : c.children.split(INNER).filter(hasWord).map((x) => { const k = nameOf(x); return someone({ ...k, last: k.last || last, child: true }); })); if (unsure || yes) row.ask ||= "kids";
  }
  /* what somebody eats is only certain when there is one person in the row */
  for (const k of ["food", "needs"]) if (c[k] && !NO.test(fold(c[k]))) {
    if (named.length !== 1) { row.ours.push(c[k]); continue; } const x = named[0]; if (k === "needs") { x.needs = cap(c[k]); continue; }
    for (const b of c[k].split(INNER).filter(hasWord)) { const e = about1(b); if (e?.diet) x.diet = e.diet; else x.allergy = [x.allergy, e?.allergy || b].filter(Boolean).join(", "); }
  }
  if (c.ours) row.ours.push(c.ours); const eve = fold(c.evening), r = reach([c.email, c.phone].filter(Boolean).join(" "));
  return { ...row, address: c.address || row.address, group: c.group || null, invited: !eve ? row.invited : /\bday\b|full|all|both/.test(eve) || NO.test(eve) ? "day" : /^e|after/.test(eve) || YES.test(eve) ? "evening" : "day", email: r.email, phone: r.phone || clean(c.phone, 40) || null };
};
/* "Shane Daly, Fiona Hayes" typed on its own, or three of them on a line: full names with nothing between them but a comma, and no two with the same surname. They live apart, so each gets an invitation.
   In a list with a line for each invitation two of them on one line belong together.
   "Tom, Mary and Ella Daly", "Tom Daly and Fiona Hayes" and "Ger Mullins, Karen Mullins" stay together */
const apart = (body) => {
  const bits = body.split(/\s*[,;]\s*/).filter((b) => b.trim()); if (bits.length < 2 || !bits.every(areNames)) return null;
  const last = bits.map((b) => { const r = readLine(b), n = r.people.filter((p) => p.first && !p.child); return r.ask || r.title || !n.length || isGroup(b) || !n.every((p) => p.last) ? null : n.map((p) => fold(p.last)); });
  return last.every(Boolean) && new Set(last.flatMap((l) => [...new Set(l)])).size === last.reduce((n, l) => n + new Set(l).size, 0) ? bits : null;
};
/* rows: { typed, people, name, group, invited, email, phone, address, ours, ask, twice, same }
     typed: the line as it stands.  name: what the household will be called.  ours: what we could not place, for the couple's own note.  ask: null, "names", "first" or "kids"
     twice: somebody in it is on the list already, or was in a line before this one, and same says who. It is never merged and never left out: the screen asks */
const readList = (words, S = null) => {
  const lines = String(words ?? "").slice(0, 4e5).split(/\r\n|[\r\n\u2028\u2029]/).filter((l) => hasWord(l) || l.replace(/\D/g, "").length > 6), rows = [], seen = new Map(), know = (k, v) => { if (k && !seen.has(k)) seen.set(k, v); }; let mode = { group: null, invited: "day" }, heads = null, fresh = "";
  const top = lines[0] || "", by = lines.some((l) => l.split("\t").filter((c) => c.trim()).length > 1) ? "\t" : [",", ";"].find((c) => cellsOf(top, c).filter(headOf).length > 1) || null, tops = by && cellsOf(top, by), known = by ? tops.map(headOf) : [];
  if (known.filter(Boolean).length > 1 || known.some(Boolean) && tops.every((c, i) => !c || known[i])) heads = known; if (heads || headOf(top) === "name") lines.shift();
  const add = (typed, r, at = mode) => rows.push({ typed: clean(typed, 300), people: r.people, name: clean(r.title, 120) || (r.people.length ? householdName(r.people) : ""), group: r.group || at.group, invited: r.invited || at.invited, email: r.email || null, phone: r.phone || null, address: r.address || null, ours: clean((r.ours || []).join(". "), 300) || null, ask: r.people.length ? r.ask : "names", twice: false, same: [] });
  for (const line of lines) {
    const cells = by ? cellsOf(line, by) : [line], only = cells.filter(Boolean), next = only.length === 1 && heading(only[0], fresh); if (next) { mode = next; fresh = next.invited === "evening" && !next.group ? "evening" : ""; continue; } fresh = "";
    if (by && (only.length > 1 || heads)) { add(only.join(", "), readCells(cells, heads)); continue; }
    /* a line with nothing but a number or an address belongs to whoever stands above it */
    const { t, email, phone } = reach(only[0] || line), whole = t.replace(BULLET, ""), place = placeOf(whole), body = place ? place.body : whole, on = place && heading(place.of, ""), at = on ? { group: on.group || mode.group, invited: on.group && on.invited === "day" ? mode.invited : on.invited } : mode, above = rows.at(-1); if (!hasWord(body) && above && (email || phone) && (!email || !above.email) && (!phone || !above.phone)) { above.email ||= email; above.phone ||= phone; continue; }
    const two = !email && !phone && apart(body); if (two && (two.length > 2 || lines.length < 2)) { for (const bit of two) add(bit, readLine(bit), at); continue; }
    const r = readLine(body); if (r.people.length <= 8) { add(line, { ...r, email, phone }, at); continue; } for (const bit of body.split(/\s*[,;|]\s*/)) if (hasWord(bit)) add(bit, readLine(bit), at); // nobody invites nine people on one card: this is a list on one line
  }
  if (S) for (const h of S.households) { know(fold(h.name), h.name); for (const p of h.people) if (p.first) know(fold(full(p)), full(p)); }
  for (const r of rows) { if (!r.name) r.name = r.typed; const who = r.people.filter((p) => p.first).map(full), keys = who.length ? who : [r.name]; r.same = [...new Set(keys.filter((n) => seen.has(fold(n))))]; r.twice = r.same.length > 0; for (const n of keys) know(fold(n), n); }
  return rows;
};
return { fold, shortName, find, nameOf, readNames, readList };
})();
/* --- guests/changes.js --- */
/* ===== every change =====
   Each takes a copy of the plan, changes it, and gives back the sentence to show: true, and quiet when somebody is lost by it. null: nothing changed,
   or it is not there any more. What comes from a page a guest opens goes through send(), and nothing else does. Copying words to send changes nothing: ask()
   and tell() are for when they say that they have sent them.

     asking      startAsking()  the list is ready          ask(household)  they were asked today          care(household, 0 | 1 | null)  who of the couple looks after them
                 invited(household)  they have their invitation, on paper or by word of mouth          invitedAll()  everybody has
     food        us(0 | 1, { diet, allergy })  what one of the couple eats      eatAll(people)  whoever of them hasn't said yet eats everything      askFood(household)  they were asked today what they eat
     answers     reply(person, "yes" | "no", how)      replyAll(household, "yes" | "no", how)      takeBack(person)      takeBackAll(household)
                 send(household, { answers, note, diets, allergies, needs, names })      any part of it on its own. Each but the note is { person id: ... }. names: words, or
                 { first, last }. Somebody who eats everything is in diets with null: then we know it, and before that nobody had asked them
     people      addHousehold({ name, group, invited, email, phone, address, ours, people: [{ first, last, child, guest, diet, allergy, needs }] })      addList(rows)  what readList() made
                 addPerson(household, { first, last, child, ... })      addPeople(household, [{ id, first, last, child, ... }])  id: they are on the list already
                 editPerson(person, { first, last, child, diet, allergy, ate, needs, short })
                 editHousehold(household, { name, group, invited, email, phone, address, ours })      move(household, "day" | "evening")
                 moveTo(person, household | "new")      removePerson(person)      removeHousehold(household)      putBack(n)  the nth in off
     together    pair(person, person | null)      keepApart(person, person)      letTogether(person, person)
     the day     tell()  the venue has the number as it is now      setUp({ replyBy, finalBy, seats, place, where, at, eveningAt })

   cameIn(before, after) is the sentence for what came from a household's page. Nothing else in here can be seen by the other parts. */
const { CHANGE, cameIn, canBack } = (() => {
/* ---------- what they share ---------- */
const newPerson = (S, h, { first = "", last = "", child = false, diet = null, allergy = null, needs = null } = {}) => ({
  id: newId(S, "p"), first: clean(first), last: clean(first) ? clean(last) : "", child: !!child, plusOf: clean(first) ? null : hostFor(h, !!child)?.id || null, pair: null,
  reply: null, how: null, on: null, before: null, diet: DIETS.includes(diet) ? diet : null, allergy: text(allergy, 120), ate: DIETS.includes(diet) || !!text(allergy, 120), needs: text(needs, 120), short: null,
});
const newHouse = (x) => ({ id: "", name: "", group: null, invited: "day", sent: null, sentFor: null, again: [], undated: false, care: null, was: null, answers: 0, came: [], note: null, ours: null, email: null, phone: null, address: null, people: [], ...x });
/* no trace is left of somebody who is not on the list any more */
const forget = (S, ids) => {
  const gone = new Set(ids); for (const p of everyone(S)) if (gone.has(p.pair)) p.pair = null; for (const h of S.households) unsaid(h, ids);
  S.apart = S.apart.filter((two) => !two.some((id) => gone.has(id))); if (S.told) { S.told.ids = S.told.ids.filter((id) => !gone.has(id)); for (const id of gone) delete S.told.food[id]; }
};
const unsaid = (h, ids) => { if (h.was) { for (const id of ids) delete h.was.said[id]; if (!Object.keys(h.was.said).length) h.was = null; } };
/* They are kept as they were, with where they stood, before anything about them is let go */
const setAside = (S, h, ps) => {
  const ids = new Set(ps.map((p) => p.id)), t = S.told, had = t ? t.ids.filter((id) => ids.has(id)) : [];
  S.off.push({ on: S.today, at: S.households.indexOf(h), all: ps.length === h.people.length, h: clone({ ...h, people: ps }), spots: ps.map((p) => h.people.indexOf(p)), who: h.people.map((p) => p.id).join(), apart: S.apart.filter((two) => two.some((id) => ids.has(id))), told: had.length ? { key: toldKey(t), ids: had, food: Object.fromEntries(had.filter((id) => t.food[id]).map((id) => [id, t.food[id]])) } : null });
};
const toldKey = (t) => [t.no, t.on, t.adults, t.children, t.evening].join(); // the same number the venue had when they were taken off
/* A household that is named after its people goes on being named after them. One the couple named themselves keeps that name, unless it names somebody who has left */
const says = (name, first) => /[^\u0000-\u024f\u1e00-\u1eff]/.test(first) ? name.includes(first) : new RegExp(`(^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(name);
const inStep = (h, f) => {
  const was = h.people.filter((p) => p.first).map((p) => [p.id, p.first]), own = h.name !== householdName(h.people); f(); if (!h.people.length) return;
  if (!own || was.some(([id, first]) => !h.people.some((p) => p.id === id) && says(h.name, first))) h.name = householdName(h.people);
};
/* Something came from their own page: when, and who it was about. The couple writing over an answer, or somebody leaving, takes them out of it again */
const heard = (S, h, x) => { h.came.push({ on: S.today, said: [], food: [], needs: [], named: [], note: false, ...x }); h.answers = h.came.length; };
const hush = (h, ids, keys = ["said", "food", "needs", "named"]) => { for (const c of h.came) for (const k of keys) c[k] = c[k].filter((id) => !ids.includes(id)); };
/* They come onto an invitation that has gone out: the others have to hear about them (newOn in model.js). It is only written down as long as somebody has to */
const joins = (h, ps) => { const l = ps.filter((p) => !p.reply).map((p) => p.id); if (h.sent && l.length) h.newIn = [...(h.newIn || []), ...l]; };
const write = (S, h, ps, reply, how) => { ps.forEach((p) => answer(S, p, reply, how)); if (reply && h.newIn) { h.newIn = h.newIn.filter((id) => !ps.some((p) => p.id === id)); if (!h.newIn.length) delete h.newIn; } const ids = ps.map((p) => p.id); if (how === "link") heard(S, h, { said: ids }); else hush(h, ids, ["said"]); };
const areApart = (S, a, b) => S.apart.some((two) => a !== b && two.includes(a) && two.includes(b));
/* two of them in one sentence. In full when both have the same first name: "Tom is never suggested beside Tom" says nothing */
const bothOf = (...two) => { const l = two.map(({ h, p }) => called(h, p)); return (l[0] === l[1] ? two.map(({ h, p }) => inFull(h, p)) : l).map(typed); }, twoOf = (...two) => list(bothOf(...two));
/* A yes only counts for what they were asked. A yes to something else is put aside until they have been asked again, and comes back when they are moved back. A no stays a no */
const MOVED = { day: "for the whole day", evening: "for the evening only" };
const moveOver = (h, to) => {
  h.invited = to;
  if (h.was?.to === to) { const here = (id) => h.people.some((p) => p.id === id); for (const p of h.people) if (!p.reply && h.was.said[p.id]) Object.assign(p, h.was.said[p.id]); if (h.was.came.length === h.came.length) h.came = h.was.came.map((c) => ({ ...c, ...Object.fromEntries(["said", "food", "needs", "named"].map((k) => [k, c[k].filter((id) => here(id) && (k !== "said" || h.people.find((p) => p.id === id).how === "link"))])) })); h.was = null; }
  else if (h.sent && h.sentFor !== to) { const yes = h.people.filter((p) => p.reply === "yes"), ids = yes.map((p) => p.id); if (yes.length) { h.was = { to: h.sentFor, said: Object.fromEntries(yes.map((p) => [p.id, { reply: p.reply, how: p.how, on: p.on, before: p.before }])), came: clone(h.came) }; for (const p of yes) Object.assign(p, { reply: null, how: null, on: null, before: null }); hush(h, ids, ["said"]); } }
  return told(h, h.people, `is invited ${MOVED[to]} now`, `are invited ${MOVED[to]} now`, `They are invited ${MOVED[to]} now.`);
};

/* one of the two, as the couple read it: by name when there is one */
const oneOf = (S, i) => (Couple.apart(S) ? typed(Couple.one(S, i)) : Couple.one(S, i));
/* what follows from the place and the times: [who says it, what it says when that is too long to say here, what is said when nothing is left] */
const SAYS = { place: ["Every invitation says", "the new venue", "Invitations don't name the venue now."], where: ["Every guest's page says", "the new town", "Guests' pages don't name the town now."], at: ["Every invitation says", "the new time", "Invitations don't say when it starts now."], eveningAt: ["Evening invitations say", "the new time", "Evening invitations don't say a time now."] };

const CHANGE = {
  /* ---------- asking ---------- */
  startAsking: (S) => { if (S.asking || !S.households.length) return null; S.asking = true; return "You said the list is ready."; },
  ask: (S, hid) => {
    const h = houseBy(S, hid), now = h && toAsk(h), new1 = h ? newOn(h) : []; if (!h || h.sent && !now && (lastAsked(h) >= S.today && !new1.length || !waitingIn(h).length)) return null; const first = !h.sent || now; delete h.newIn;
    if (h.sent) h.again.push(S.today); else h.sent = S.today; h.sentFor = h.invited; h.was = null; h.undated = false; S.asking = true; const open = waitingIn(h), them = open.length === h.people.length ? open : open.filter((p) => p.first), n = who(h, them.length ? them : h.people); if (new1.length) return brief(`You told ${who(h, withName(h.people.filter((p) => !new1.includes(p))))} about ${who(h, new1)}.`, `You told them about ${who(h, new1)}.`, "You told them."); return first ? brief(`You invited ${n}.`, "You invited them.") : brief(`You asked ${n} again.`, "You asked them again.");
  },
  invited: (S, hid) => {
    const h = houseBy(S, hid); if (!h || h.sent && !toAsk(h)) return null; if (h.sent) h.again.push(S.today); else { h.sent = S.today; h.undated = true; } h.sentFor = h.invited; h.was = null; S.asking = true; delete h.newIn;
    return told(h, h.people, "has been invited", "have been invited", "They have been invited.");
  },
  /* once a day is enough, and only while somebody there has a dinner to choose. Whoever is asked is grown up: a child's dinner is asked of them */
  askFood: (S, hid) => {
    const h = houseBy(S, hid), l = h?.invited === "day" ? h.people.filter((p) => p.reply === "yes") : []; if (!l.some((p) => !p.ate) || h.fed === S.today) return null;
    const grown = l.filter((p) => p.first && !p.child); h.fed = S.today; return brief(`You asked ${who(h, grown.length ? grown : h.people)} what they eat.`, "You asked them what they eat.");
  },
  invitedAll: (S) => { const l = S.households.filter((h) => !h.sent || toAsk(h)); if (!l.length) return null; for (const h of l) CHANGE.invited(S, h.id); return l.length > 1 ? "They have all been invited." : "They have been invited."; },
  care: (S, hid, by = null) => {
    const h = houseBy(S, hid), n = by === null || by === "" ? null : +by; if (!h || ![null, 0, 1].includes(n) || h.care === n) return null;
    h.care = n; const us = n === null ? "You both look" : `${cap(oneOf(S, n))} looks`; return brief(`${us} after ${typed(h.name)}.`, `${us} after them.`);
  },

  /* ---------- answers ---------- */
  reply: (S, pid, reply, how = "told") => {
    const { h, p } = personBy(S, pid) || {}; if (!p || !["yes", "no"].includes(reply) || p.reply === reply) return null;
    write(S, h, [p], reply, how); return (reply === "yes" ? saidYes : saidNo)(h, [p]);
  },
  /* everybody who has not answered. When all of them have, it is everybody */
  replyAll: (S, hid, reply, how = "told") => {
    const h = houseBy(S, hid); if (!h || !["yes", "no"].includes(reply)) return null;
    const open = waitingIn(h), ps = open.length ? open : h.people.filter((p) => p.reply !== reply); if (!ps.length) return null;
    write(S, h, ps, reply, how); return (reply === "yes" ? saidYes : saidNo)(h, ps);
  },
  takeBack: (S, pid) => {
    const { h, p } = personBy(S, pid) || {}; if (!p?.reply) return null;
    write(S, h, [p], null); return told(h, [p], "hasn't answered yet", "", "That answer is taken back.");
  },
  /* all of a household: as if nobody had said anything */
  takeBackAll: (S, hid) => { const h = houseBy(S, hid), ps = h?.people.filter((p) => p.reply); if (!ps?.length) return null; write(S, h, ps, null); return told(h, ps, "hasn't replied yet", "haven't replied yet", "That answer is taken back."); },
  /* What comes from the page a guest sees: all of it, or one part after the other. Only what is given changes, and what comes back the same keeps its day.
     Somebody who has no answer yet stays without one, and nobody waits for them. They can give a name to somebody they bring, and to nobody else. What the
     couple wrote for themselves is not touched */
  send: (S, hid, { answers = {}, note, diets = {}, allergies = {}, needs = {}, names = {} } = {}) => {
    const h = houseBy(S, hid); if (!h) return null; const was = clone(h), x = { said: [], food: [], needs: [], named: [], note: false }, eats = (p) => foodOf(p) + p.ate;
    for (const p of h.people) {
      const ate = eats(p), need = p.needs; if (["yes", "no"].includes(answers[p.id]) && p.reply !== answers[p.id]) { answer(S, p, answers[p.id], "link"); x.said.push(p.id); }
      if (p.id in diets) { p.diet = DIETS.includes(diets[p.id]) ? diets[p.id] : null; p.ate = true; } if (p.id in allergies) { p.allergy = text(allergies[p.id], 300); p.ate = true; } if (eats(p) !== ate) x.food.push(p.id);
      if (p.id in needs) p.needs = text(needs[p.id], 120); if (p.needs !== need) x.needs.push(p.id);
    }
    inStep(h, () => { for (const p of h.people) if (p.plusOf && p.id in names) { const n = names[p.id], { first, last } = typeof n === "string" ? nameOf(n) : { first: clean(n?.first), last: clean(n?.last) }; if (first && (first !== p.first || last !== p.last)) { Object.assign(p, { first, last }); x.named.push(p.id); } } });
    if (note !== undefined && text(note, 500) !== h.note) { h.note = text(note, 500); x.note = true; } if (JSON.stringify(h) === JSON.stringify(was)) return null; heard(S, h, x); return cameIn(was, h);
  },

  us: (S, i, patch = {}) => {
    const p = S.us[+i]; if (!p) return null; const was = JSON.stringify(p), n = oneOf(S, +i); if ("diet" in patch) p.diet = DIETS.includes(patch.diet) ? patch.diet : null; if ("allergy" in patch) p.allergy = text(patch.allergy, 120);
    return JSON.stringify(p) === was ? null : foodOf(p) ? brief(`${cap(n)} ${isEats(p)}.`, `You wrote down what ${n} can't eat.`) : `${cap(n)} eats everything.`;
  },
  /* everybody who hasn't said yet eats everything */
  eatAll: (S, ids = []) => { const l = ids.map((id) => personBy(S, id)).filter((x) => x && !x.p.ate); if (!l.length) return null; for (const { p } of l) p.ate = true; return l.every((x) => x.h === l[0].h) ? told(l[0].h, l.map((x) => x.p), "eats everything", "eat everything", "They eat everything.") : `${l.length} people eat everything.`; },

  /* ---------- people ---------- */
  addHousehold: (S, { name = "", group = null, invited = "day", people = [], email = null, phone = null, address = null, ours = null } = {}) => {
    const h = newHouse({ group: text(group, 60), invited: invited === "evening" ? "evening" : "day", ours: text(ours, 600), email: text(email, 120), phone: text(phone, 40), address: text(address, 200) });
    /* those with a name come first: somebody has to be there to bring the others */
    const named = people.filter((x) => clean(x.first)), rest = people.filter((x) => !clean(x.first) && (x.guest || x.child));
    for (const x of named) h.people.push(newPerson(S, h, x)); for (const x of rest) if (hostFor(h, !!x.child)) h.people.push(newPerson(S, h, x));
    if (!h.people.length) return null; h.name = clean(name, 120) || householdName(h.people); h.id = newId(S, "h"); S.households.push(h);
    return brief(`${typed(nameLine(h, h.people))} ${h.people.length > 1 ? "are" : "is"} on the list.`, `${typed(h.name)} ${h.people.length > 1 ? "are" : "is"} on the list.`, `You added ${h.people.length} people.`);
  },
  /* all of a pasted list in one step. A line that names nobody waits until they say who is meant */
  addList: (S, rows = []) => {
    const n = S.households.length; let one = null; for (const r of rows) one = CHANGE.addHousehold(S, r) || one;
    return S.households.length === n ? null : S.households.length === n + 1 ? one : `You added ${total(S.households.slice(n), (h) => h.people.length)} people.`;
  },
  editHousehold: (S, hid, patch = {}) => {
    const h = houseBy(S, hid); if (!h || "name" in patch && !clean(patch.name, 120)) return null; const was = JSON.stringify(h), most = { group: 60, email: 254, phone: 40, address: 500, ours: 1000 };
    if (["day", "evening"].includes(patch.invited) && patch.invited !== h.invited) { const t = moveOver(h, patch.invited); if (Object.keys(patch).length === 1) return t; }
    if ("name" in patch) h.name = clean(patch.name, 120); for (const k in most) if (k in patch) h[k] = text(patch[k], most[k]); if (JSON.stringify(h) === was) return null;
    const what = { phone: "their number", email: "their email", address: "their address", ours: "your note", group: "their group" }, only = Object.keys(patch).length === 1 && what[Object.keys(patch)[0]], verb = only && (h[Object.keys(patch)[0]] ? "You wrote down" : "You took out");
    return only ? `${verb} ${only}.` : brief(`You changed ${typed(h.name)}.`, "You changed their details.");
  },
  move: (S, hid, to) => { const h = houseBy(S, hid); if (!h || h.invited === to || !MOVED[to]) return null; return moveOver(h, to); },
  /* no first name: a plus-one, or a child they don't know the name of yet. Either belongs to a grown-up who is there */
  addPerson: (S, hid, x = {}) => {
    const h = houseBy(S, hid); if (!h || !clean(x.first) && !hostFor(h, !!x.child)) return null; let p; inStep(h, () => { p = newPerson(S, h, x); h.people.push(p); });
    /* the others have said yes, so this is what they rang about: one more is coming with them */
    if (h.people.every((y) => y === p || y.reply === "yes")) { answer(S, p, "yes", "told"); return brief(`${typed(called(h, p))} is coming too.`, "One more is coming too."); } joins(h, [p]);
    return brief(`${typed(called(h, p))} is on the list.`, "You added somebody.");
  },
  /* All who were typed on an invitation, in one step. Whoever is on the list already moves here, with everything about them. A name fills the guest who has none yet, and a child's name the child: that is nearly always who they mean. The rest are new */
  addPeople: (S, hid, l = []) => {
    const h = houseBy(S, hid), ids = []; let one = null; if (!h) return null;
    for (const { id, ...x } of l) {
      const blank = !id && clean(x.first) ? h.people.find((p) => !p.first && p.child === !!x.child && p.reply !== "no") : null, set = Object.fromEntries(Object.entries(x).filter(([, v]) => v)), n = h.people.length;
      const t = id ? CHANGE.moveTo(S, id, hid) : blank ? CHANGE.editPerson(S, blank.id, set) : CHANGE.addPerson(S, hid, x); if (!t) continue; one = t; ids.push(id || (blank || h.people[n]).id); if (id && x.child) CHANGE.editPerson(S, id, { child: true });
    }
    const ps = h.people.filter((p) => ids.includes(p.id)), yes = ps.every((p) => p.reply === "yes"); return ps.length < 2 ? one : yes ? told(h, ps, "", "are coming too", `${ps.length} more are coming too.`) : told(h, ps, "", "are on the list", `You added ${ps.length} people.`);
  },
  editPerson: (S, pid, patch = {}) => {
    const { h, p } = personBy(S, pid) || {}; if (!p) return null; const was = JSON.stringify(h), before = typed(called(h, p)), blank = !p.first, first = "first" in patch ? clean(patch.first) : p.first, child = "child" in patch ? !!patch.child : p.child;
    if (!first && !p.plusOf || child !== p.child && !canGrow(h, p, child, first)) return null;
    inStep(h, () => {
      if (child !== p.child) grow(S, h, p, child, first);
      p.first = first; if ("last" in patch) p.last = clean(patch.last); if (!first) p.last = "";
      if ("diet" in patch) p.diet = DIETS.includes(patch.diet) ? patch.diet : null; if ("ate" in patch) p.ate = !!patch.ate; for (const [k, most] of [["allergy", 300], ["needs", 120], ["short", 40]]) if (k in patch) p[k] = text(patch[k], most); if (foodOf(p)) p.ate = true;
    });
    if (JSON.stringify(h) === was) return null; const now = typed(called(h, p)), old = JSON.parse(was).people.find((x) => x.id === p.id); const host = h.people.find((x) => x.id === p.plusOf);
    if (now !== before) return !old.first && host && !p.child ? brief(`${typed(called(h, host))} is bringing ${typed(inFull(h, p))}.`, `${typed(called(h, host))} is bringing ${now}.`, "Their guest has a name now.") : brief(`${before} is now ${now}.`, "You changed a name.");
    if (inFull(h, p) !== inFull({ people: [old] }, old) && p.first) return brief(`${before} is now ${typed(inFull(h, p))}.`, "You changed a name.");
    if (foodOf(p) && foodOf(p) !== foodOf(old)) return brief(`${now} ${isEats(p)}.`, `You wrote down what ${now} can't eat.`, "You wrote down what they can't eat."); if (foodOf(p) !== foodOf(old) || p.ate !== old.ate) return p.ate ? brief(`${now} eats everything.`, "They eat everything.") : brief(`You took back what ${now} eats.`, "You took back what they eat.");
    if (p.needs !== old.needs) return p.needs ? brief(`You wrote down what ${now} needs.`, "You wrote down what they need.") : brief(`You took back what ${now} needs.`, "You took back what they need."); if (p.child !== old.child) return p.child ? brief(`${now} counts as a child.`, "They count as a child.") : brief(`${now} counts as an adult.`, "They count as an adult."); return brief(`You changed ${now}.`, "You changed their details.");
  },
  /* To another household, or to one of their own. A guest and children with no name go along, because without them nobody would know whose they are.
     A guest who has a name stays, and the two are still together. An empty household goes. What it said about them is kept, but only for the couple:
     the note was written to them, and other people read the page of the new household */
  moveTo: (S, pid, to) => {
    const { h, p } = personBy(S, pid) || {}, t = to === "new" ? null : houseBy(S, to); if (!p?.first || t === h || to !== "new" && !t) return null;
    const along = h.people.filter((x) => x === p || x.plusOf === p.id && !x.first), partner = partnerOf(h, p), stays = partner && h.people.find((x) => x.id === partner && !along.includes(x));
    if (!t && along.length === h.people.length) return null;
    inStep(h, () => { h.people = h.people.filter((x) => !along.includes(x)); }); for (const x of h.people) if (x.plusOf === p.id) x.plusOf = null; p.plusOf = null; if (stays) { p.pair = t ? stays.id : null; stays.pair = t ? p.id : null; }
    hush(h, along.map((x) => x.id)); unsaid(h, along.map((x) => x.id)); if (!t) {
      /* the page they had is the other one's page. Whoever has not answered needs a message with their own */
      const said = along.some((x) => x.reply); S.households.splice(S.households.indexOf(h) + 1, 0, newHouse({ id: newId(S, "h"), name: householdName(along), group: h.group, invited: h.invited, sent: said ? h.sent : null, sentFor: said ? h.sentFor : null, again: said ? [...h.again] : [], undated: said && h.undated, care: h.care, people: along }));
      return brief(`${typed(called(h, p))} has a separate invitation now.`, "They have a separate invitation now.");
    }
    /* a yes only counts for what they were asked: a yes to the evening is no yes to dinner */
    if (t.invited !== h.invited) for (const x of along) if (x.reply === "yes") Object.assign(x, { reply: null, how: null, on: null, before: null });
    const with1 = list(withName(t.people).map((x) => typed(called(t, x)))), for1 = t.invited === h.invited ? "" : `, ${MOVED[t.invited]}`; // Shane came for the evening only, and is at dinner now
    inStep(t, () => t.people.push(...along)); joins(t, along);
    if (!h.people.length) {
      S.households = S.households.filter((x) => x !== h); for (const k of ["email", "phone", "address", "group"]) t[k] ||= h[k];
      t.ours = text([t.ours, h.ours, h.note && `${called(t, p)} wrote: ${h.note}`].filter(Boolean).join(" "), 600);
    }
    return brief(`${typed(called(t, p))} is now invited with ${with1}${for1}.`, `${typed(called(t, p))} is now invited with them${for1}.`, "They are invited together now.");
  },
  /* Their guest with no name goes with them, and so do children with no name when no other grown-up is left. One with a name stays, and is a guest like
     any other. Nobody left: the household goes too */
  removePerson: (S, pid) => {
    const { h, p } = personBy(S, pid) || {}; if (!p) return null; const gone = typed(inFull(h, p)), was = h.people, other = was.find((x) => x !== p && x.first && !x.plusOf && !x.child);
    setAside(S, h, was.filter((x) => x === p || x.plusOf === p.id && !x.first && !(x.child && other)));
    S.off.at(-1).theirs = was.filter((x) => x.plusOf === p.id && (x.first || x.child && other)).map((x) => x.id); // who they had brought, and who stays
    inStep(h, () => { h.people = was.filter((x) => x !== p && (x.plusOf !== p.id || x.first || x.child && other)); for (const x of h.people) if (x.plusOf === p.id) x.plusOf = x.first ? null : other.id; });
    const left = was.filter((x) => !h.people.includes(x)).map((x) => x.id); forget(S, left); hush(h, left); if (!h.people.length) S.households = S.households.filter((x) => x !== h);
    return brief(`${gone} is off the list.`, "You took somebody off the list.");
  },
  removeHousehold: (S, hid) => { const h = houseBy(S, hid); if (!h) return null; setAside(S, h, h.people); S.households = S.households.filter((x) => x !== h); forget(S, h.people.map((p) => p.id)); return told(h, h.people, "is off the list", "are off the list", "They are off the list."); },
  /* Back to where they were, with everything about them. Their household may have changed since, or be gone, and so may whoever they are with */
  putBack: (S, n) => {
    const x = S.off[+n]; if (!x) return null; const nameless = !x.h.people.some((p) => p.first);
    /* a guest with no name can't come back alone: whoever brings them comes back first */
    if (nameless && !houseBy(S, x.h.id) && !personBy(S, x.h.people[0].plusOf)) { const i = S.off.findIndex((y) => y !== x && y.h.id === x.h.id && y.h.people.some((p) => p.first)); if (i < 0) return null; CHANGE.putBack(S, i); return CHANGE.putBack(S, S.off.indexOf(x)); }
    S.off = S.off.filter((y) => y !== x); const ps = clone(x.h.people), mine = (id) => ps.some((p) => p.id === id), t = houseBy(S, x.h.id) || nameless && personBy(S, x.h.people[0].plusOf)?.h, here = (id) => !!personBy(S, id);
    if (t) inStep(t, () => ps.forEach((p, i) => t.people.splice(Math.min(x.spots[i], t.people.length), 0, p))); else S.households.splice(Math.min(x.at, S.households.length), 0, { ...clone(x.h), people: ps }); const h = t || houseBy(S, x.h.id);
    /* who they are the guest of, and who is theirs. One who is with somebody else by now brings nobody */
    for (const p of ps) { const host = h.people.find((y) => y.id === p.plusOf); if (p.plusOf && (!host || host.plusOf || host.child || !p.child && (host.pair || h.people.some((y) => y !== p && y.plusOf === host.id && !y.child)))) p.plusOf = p.first ? null : hostFor(h, p.child)?.id || null; }
    for (const id of x.theirs || []) { const y = h.people.find((p) => p.id === id), host = ps.find((p) => p.first && !p.plusOf && !p.child); if (y && host && y !== host && (y.child || !h.people.some((z) => z !== y && z.plusOf === host.id && !z.child)) && (!y.first || !y.pair)) y.plusOf = host.id; }
    h.people = h.people.filter((p) => p.first || p.plusOf); const back = ps.filter((p) => h.people.includes(p)); if (!back.length) return null; // whoever was bringing them brings somebody else now
    /* together again with whoever they were with, unless one of the two is with somebody else by now */
    for (const p of back) if (p.pair) { const q = personBy(S, p.pair), two = q && [[h, p, q.p.id], [q.h, q.p, p.id]]; if (two && !q.p.child && two.every(([at, a, b]) => [null, undefined, b].includes(partnerOf(at, a)))) q.p.pair = p.id; else p.pair = null; }
    /* what came from their page, and a yes that was put aside. Of a household that comes back in part, only what is about them */
    const sides = ["said", "food", "needs", "named"], yes = (p) => ({ reply: p.reply, how: p.how, on: p.on, before: p.before }), aside = (l) => { for (const p of l) { Object.assign(p, { reply: null, how: null, on: null, before: null }); hush(h, [p.id], ["said"]); } };
    if (!t) { hush(h, h.came.flatMap((c) => sides.flatMap((k) => c[k])).filter((id) => !mine(id))); if (h.was) { h.was.said = Object.fromEntries(Object.entries(h.was.said).filter(([id]) => mine(id))); if (!Object.keys(h.was.said).length) h.was = null; } }
    else if (t.id === x.h.id) {
      x.h.came.forEach((c, i) => { const now = h.came[i]; if (now && now.on === c.on) for (const k of sides) now[k] = [...c[k].filter((id) => now[k].includes(id) || back.some((p) => p.id === id)), ...now[k].filter((id) => !c[k].includes(id))]; });
      const said = Object.fromEntries(Object.entries(x.h.was?.said || {}).filter(([id]) => back.some((p) => p.id === id))), keep = (l) => { if (Object.keys(l).length) { const all = { ...h.was?.said, ...l }; h.was = { to: h.sentFor, came: h.was?.came || clone(x.h.was?.came || h.came), said: Object.fromEntries(Object.keys(all).sort().map((id) => [id, all[id]])) }; } };
      if (x.h.invited === h.invited) { if (h.sent && h.sentFor !== h.invited && x.h.was?.to === h.sentFor) keep(said); }
      else { const went = back.filter((p) => p.reply === "yes"), those = Object.fromEntries(went.map((p) => [p.id, yes(p)])); aside(went); if (h.sent && h.sentFor === x.h.invited) keep(those); else if (h.sent && x.h.was?.to === h.invited && h.sentFor === h.invited) for (const p of back) if (!p.reply && said[p.id]) Object.assign(p, said[p.id]); } // their household was moved in the meantime
    } else if (x.h.invited !== h.invited) aside(back.filter((p) => p.reply === "yes"));
    if (h.people.map((p) => p.id).join() === x.who) h.name = x.h.name; S.apart.push(...x.apart.filter((two) => two.every(here) && !S.apart.some((a) => a.every((id) => two.includes(id)))));
    if (x.told && S.told && toldKey(S.told) === x.told.key) { const ids = x.told.ids.filter(here); S.told.ids = [...S.told.ids, ...ids].sort(); S.told.food = Object.fromEntries(Object.entries({ ...S.told.food, ...Object.fromEntries(Object.entries(x.told.food).filter(([id]) => ids.includes(id))) }).sort((a, b) => (a[0] < b[0] ? -1 : 1))); }
    return back.length === h.people.length ? brief(`${typed(nameLine(h, back))} ${back.length > 1 ? "are" : "is"} back on the list.`, "They are back on the list.") : brief(`${who(h, back)} ${back.length > 1 ? "are" : "is"} back on the list.`, "They are back on the list.");
  },

  /* ---------- together, and apart ---------- */
  /* Somebody who brings a guest is with that guest, and a child is with nobody. Two people can't be a couple and be kept apart. apartOf() and couldPart() in model.js say who is, and who could be */
  pair: (S, pid, qid = null) => {
    const a = personBy(S, pid), b = qid && personBy(S, qid), free = ({ h, p }) => !p.child && (!partnerOf(h, p) || !!p.pair), part = (p) => { const q = p.pair && personBy(S, p.pair); if (q) q.p.pair = null; p.pair = null; };
    if (!a || !qid && !a.p.pair || qid && (!b || a.p === b.p || a.p.pair === qid || !free(a) || !free(b) || areApart(S, pid, qid))) return null;
    part(a.p); if (!qid) return brief(`You changed who ${typed(called(a.h, a.p))} is with.`, "You changed who they are with.");
    part(b.p); a.p.pair = qid; b.p.pair = pid; return brief(`${twoOf(a, b)} are together.`, "You put them down as together.");
  },
  keepApart: (S, pid, qid) => {
    const a = personBy(S, pid), b = personBy(S, qid); if (!a || !b || a.p === b.p || partnerOf(a.h, a.p) === qid || areApart(S, pid, qid)) return null;
    S.apart.push([pid, qid]); return brief(`${bothOf(a, b).join(" is never suggested beside ")} now.`, "The two of them are never suggested side by side now."); // what Seating does with it, in the words it has there: Not beside
  },
  letTogether: (S, pid, qid) => {
    if (!areApart(S, pid, qid)) return null; const a = personBy(S, pid), b = personBy(S, qid); S.apart = S.apart.filter((two) => !(two.includes(pid) && two.includes(qid)));
    return brief(`${twoOf(a, b)} can sit side by side again.`, "The two of them can sit side by side again.");
  },

  /* ---------- the day ---------- */
  tell: (S) => {
    const f = facts(S), eat = S.households.filter((h) => h.invited === "day").flatMap((h) => h.people.filter((p) => p.reply === "yes")).sort((a, b) => a.id < b.id ? -1 : 1), venue = S.place ? typed(S.place) : "the venue";
    const now = { on: S.today, adults: f.dinnerAdults, children: f.dinnerChildren, evening: f.eveningYes, final: isFinal(S, f), ids: eat.map((p) => p.id), food: Object.fromEntries(eat.filter(foodOf).map((p) => [p.id, foodOf(p)])), us: S.us.map(foodOf) };
    const { no = 0, ...before } = S.told || {}; if (!S.households.length || JSON.stringify(now) === JSON.stringify(before)) return null; S.told = { ...now, no: no + 1 }; return brief(`You told ${venue} ${f.dinnerNow}.`, `You told the venue ${f.dinnerNow}.`);
  },
  setUp: (S, patch = {}) => {
    const is = {}, say = { replyBy: () => S.replyBy && is.replyBy ? "You changed when replies are due." : is.replyBy ? `Every message asks for an answer by ${dayText(is.replyBy, S)} now.` : "Messages don't say when replies are due now.", finalBy: () => "You changed when the venue needs the number.", seats: () => "You changed how many it seats.", ...Object.fromEntries(Object.entries(SAYS).map(([k, [who, is1, no]]) => [k, () => is[k] ? brief(`${who} ${typed(is[k])} now.`, `${who} ${is1} now.`) : no])) };
    for (const k of ["replyBy", "finalBy"]) if (k in patch) { is[k] = patch[k] || null; if (is[k] && !isDate(is[k])) return null; }
    if ("seats" in patch) { const n = String(patch.seats ?? "").trim(); is.seats = n === "" ? null : +n; if (is.seats !== null && !(Number.isInteger(is.seats) && is.seats > 0 && is.seats <= 2000)) return null; }
    for (const k of ["place", "where", "at", "eveningAt"]) if (k in patch) is[k] = text(patch[k], 80) || "";
    const changed = Object.keys(is).filter((k) => (is[k] || null) !== (S[k] || null)); if (!changed.length) return null; const said = changed.length > 1 ? "You changed the details of the day." : say[changed[0]](); Object.assign(S, is); return said;
  },
};
/* "after all" when they had said something else before */
const turned = (ps) => (ps.every((p) => p.before) ? " after all" : ""), saidYes = (h, ps) => told(h, ps, "is coming" + turned(ps), "are coming" + turned(ps), "You wrote down a yes."), saidNo = (h, ps) => told(h, ps, "can't come" + turned(ps), "can't come" + turned(ps), "You wrote down a no.");
/* What came from their page, between how the household was and how it is. The answers go before anything else they said. Also for several parts of one day, which the store
   keeps as one step */
const cameIn = (was, h) => {
  const old = new Map(was.people.map((p) => [p.id, p])), is = (f) => h.people.filter((p) => old.has(p.id) && f(old.get(p.id), p)), say = (ps, what) => told(h, ps, what, what, `They ${what}.`);
  const news = is((a, b) => b.reply && !a.reply), other = is((a, b) => a.reply && b.reply && a.reply !== b.reply), food = is((a, b) => foodOf(a) + a.ate !== foodOf(b) + b.ate), both = (l) => { const y = l.filter((p) => p.reply === "yes"), n = l.filter((p) => p.reply === "no"); return brief(`${who(h, y)} ${y.length > 1 ? "are" : "is"} coming. ${who(h, n)} can't come.`, `${y.length} of them ${y.length > 1 ? "are" : "is"} coming, ${n.length} can't.`); }, named = is((a, b) => b.plusOf && a.first !== b.first)[0];
  if (news.length) return news.every((p) => p.reply === "yes") ? told(h, news, "is coming", "are coming", "They are coming.") : news.every((p) => p.reply === "no") ? told(h, news, "can't come", "can't come", "They can't come.") : both(news); if (other.length) return other.every((p) => p.reply === "yes") ? saidYes(h, other) : other.every((p) => p.reply === "no") ? saidNo(h, other) : both(other); if (h.note && h.note !== was.note) return brief(`${typed(h.name)} wrote to you.`, "They wrote to you.");
  if (food.length === 1) return brief(`${who(h, food)} ${foodOf(food[0]) ? isEats(food[0]) : "eats everything"}.`, `${who(h, food)} said what they can't eat.`); if (food.length) return food.some(foodOf) ? say(food, "said what they eat") : told(h, food, "eats everything", "eat everything", "They eat everything."); const need = is((a, b) => b.needs && a.needs !== b.needs); if (need.length) return say(need, "said what they need"); if (named) return brief(`${typed(called(h, h.people.find((p) => p.id === named.plusOf)))} is bringing ${typed(called(h, named))}.`, "A guest has a name now."); return say(h.people, "changed something");
};

/* ---------- a grown-up who is a child after all, or the other way round ----------
   Whoever they brought and has no name yet has to come with somebody else then. If nobody can bring them, it can't be done */
const others = (h, p, child) => h.people.find((x) => x !== p && x.first && !x.plusOf && !x.child && (child || !partnerOf(h, x)));
const canGrow = (h, p, child, first) => child ? h.people.every((x) => x.plusOf !== p.id || x.first || others(h, p, x.child)) : !!first || !partnerOf(h, h.people.find((x) => x.id === p.plusOf)) || !!others(h, p, false);
const grow = (S, h, p, child, first) => {
  const host = h.people.find((x) => x.id === p.plusOf);
  if (child) { for (const x of h.people) if (x.plusOf === p.id) x.plusOf = x.first ? null : others(h, p, x.child).id; const q = p.pair && personBy(S, p.pair); if (q) q.p.pair = null; p.pair = null; }
  else if (first) p.plusOf = null; else if (partnerOf(h, host)) p.plusOf = others(h, p, false).id;
  p.child = child; S.apart = S.apart.filter(([a, b]) => { const x = personBy(S, a); return partnerOf(x.h, x.p) !== b; }); // two who were kept apart may be a couple now
};
/* somebody with no name can only come back to whoever was bringing them */
const canBack = (S, i) => S.off[i].h.people.some((p) => p.first) || CHANGE.putBack(clone(S), i) !== null;
return { canBack, CHANGE, cameIn };
})();
return { VERSION, CHANGE, faults, facts, houseBy, personBy, cameIn, called, typed, list, shortName, nameOf, find, fold, brief, partnerOf, householdName, clean, isDate };
})();
const M = (() => {
/* --- money/model.js --- */
/* ===== the money: data and sums only, nothing about the screen =====
   Every amount is a whole number of cents. Every figure anywhere on screen comes from here.

   A cost is one of:
     guess      an amount in their heads (or null: no idea yet)
     agreed     a supplier and a price, with payments
     aside      money kept for surprises
     cancelled  called off; `kept` is what the supplier keeps
   A payment is { id, label, amount, due, paid, parts, rest }.
     rest: true means "whatever is left of the price". Its amount is worked out, never stored, until it is paid.
     off is the bill that is what was left of this one, when it was paid with less than it asked. gave is what of it went to the next bill, and to which. Both only on the plain page.
     parts says whose money it was: [{ from: personId, amount }], and always adds up to the amount.
     plan says whose money it is going to be, while it is not paid. Without one it is worked out.
   Money comes from people: { id, name, promised, for, gifts: [{ id, amount, due, on, for }] }. `on` is the day it arrived.
     for is the one thing it was given for: all of a person's money, or one gift.
   A plan with m: 2 is one of the plain page. There a gift is only ever what they said is still to come. All the rest is here, and level() in plain.js keeps that up. */
const GROUPS = ["Venue and food", "Photos and music", "Look and feel", "Ceremony and extras", "Just in case"];
let uidN = 0;
const uuid = () => { const c = globalThis.crypto; if (c.randomUUID) return c.randomUUID(); const b = c.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };
const newId = (k) => ({ c: "wc-", p: "wp-", q: "wq-", w: "ws-", g: "gi-" })[k] + uuid();
/* What both of them can make at the same moment, each on their own screen, has one id in the app, made from the wedding and the word: a usual cost, their own money, and whoever gives something, by their name. Then it is one thing, and not two. Has the id been used
   already, it gets a new one */
const bothId = (S, k, word) => {
  if (typeof DOOR === "undefined" || !DOOR) return newId(k); const t = `${DOOR.project} ${word}`, n = [1, 2, 3, 4].map((s) => { let h = Math.imul(s, 0x9e3779b1); for (let i = 0; i < t.length; i++) { h = Math.imul(h ^ t.charCodeAt(i), 0x5bd1e995); h ^= h >>> (12 + s); } return (h >>> 0).toString(16).padStart(8, "0"); }).join("");
  const id = `${{ c: "wc-", w: "ws-" }[k]}${n.slice(0, 8)}-${n.slice(8, 12)}-4${n.slice(13, 16)}-8${n.slice(17, 20)}-${n.slice(20)}`; return [...S.costs, ...(S.gone || []).map((g) => g.c), ...S.people].some((x) => x.id === id) ? newId(k) : id;
};
const total = (a, f = (x) => x) => a.reduce((n, x) => n + f(x), 0);
const clone = (x) => JSON.parse(JSON.stringify(x));

/* ---------- dates ---------- */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const utc = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso, n) => isoOf(utc(iso) + n * 864e5);
const daysTo = (from, to) => Math.round((utc(to) - utc(from)) / 864e5);
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoOf(utc(s)) === s;
/* "24 July". The year only when that day is more than eleven months from today, before it or after it: any nearer, and nobody takes it for another one. S: for its today */
const isFar = (S, iso) => Math.abs(daysTo(S.today, iso)) > 335;
const dayText = (iso, S) => { const [y, m, d] = iso.split("-").map(Number); return `${d}\u00a0${MONTHS[m - 1]}${S && isFar(S, iso) ? "\u00a0" + y : ""}`; };
const weekday = (iso) => DAYS[new Date(utc(iso)).getUTCDay()];
const inDays = (n) => n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n}\u00a0days` : `${-n}\u00a0days ago`;

/* ---------- money in and out of words ---------- */
/* A couple chooses euro or pounds in the app. A wedding that is older than that choice can still have one of the others. The signs and the words are the app's own (src/lib/money.ts) */
const SIGN = { EUR: "€", GBP: "£", USD: "US$", AUD: "A$", CAD: "CA$", NZD: "NZ$", CHF: "CHF\u00a0", SEK: "SEK\u00a0" }, COINS = { EUR: "euro", GBP: "pounds", USD: "US dollars", AUD: "Australian dollars", CAD: "Canadian dollars", NZD: "New Zealand dollars", CHF: "Swiss francs", SEK: "Swedish kronor" };
/* cents show only when there are some, so a round figure stays calm and an exact one stays exact */
const fmt = (c, cur = "EUR") => {
  const n = Math.abs(c), whole = Math.floor(n / 100), rest = n % 100;
  return (c < 0 ? "\u2212" : "") + SIGN[cur] + String(whole).replace(/\B(?=(\d{3})+$)/g, ",") + (rest ? "." + String(rest).padStart(2, "0") : "");
};
const MAX = 99999999_00;
/* what people type: 450, €450, 1,250.50, 1.250,50, 1 250, 20k, about 20,000. Returns cents, or null when it is not an amount */
const readMoney = (s) => {
  let t = String(s).toLowerCase().replace(/[\s\u00a0€£]/g, "").replace(/^(about|around|roughly|maybe|say|approx\.?|circa|~)/, "").replace(/^(?:(?:us|au?|ca?|nz)?\$|eur|gbp|usd|aud|cad|nzd|chf|sek|kr\.?)/, "").replace(/(euros?|eur|pounds?|gbp|quid|(?:us|australian|canadian|newzealand)?dollars?|usd|aud|cad|nzd|\$|(?:swiss)?francs?|chf|(?:swedish)?krono?r?a?|sek|kr|ish|orso)$/, "");
  const k = t.match(/^(\d{1,4})(?:[.,](\d{1,2}))?(k|grand|thousand)$/); if (k) t = String(Number(k[1]) * 1000 + Number((k[2] || "").padEnd(3, "0")));
  if (!t || !/^\d[\d.,]*$/.test(t)) return null;
  const m = t.match(/^(.*?)[.,](\d{1,2})$/);
  const whole = (m ? m[1] : t).replace(/[.,]/g, ""), dec = m ? m[2].padEnd(2, "0") : "00";
  if (!/^\d*$/.test(whole)) return null;
  const c = Number(whole || 0) * 100 + Number(dec);
  return c > MAX ? null : c;
};

/* ---------- one cost ---------- */
const listed = (g) => g.adults + g.children + g.adultsWaiting + g.childrenWaiting;
/* with nobody on the guest list yet, the number they said themselves stands in for it */
const plates = (g) => listed(g) ? { adults: g.adults + g.adultsWaiting, children: g.children + g.childrenWaiting } : { adults: g.about || 0, children: 0 };
const headPrice = (h, a, c) => h.adult * a + h.child * c;
/* the price as it stands. Priced by the head, it follows the guest list and counts everyone who may still come */
const priceOf = (S, c) => c.head ? headPrice(c.head, plates(S.guests).adults, plates(S.guests).children) : c.amount ?? 0;
const paidPays = (c) => c.pays.filter((p) => p.paid);
/* the unpaid ones in the order they will be paid. One with no day yet still comes before the rest */
const inTurn = (c) => { const ps = openPays(c), last = ps.find((p) => p.rest)?.due || "9", k = (p) => (p.due || (p.rest ? "9" : last)) + (p.rest ? "2" : p.due ? "0" : "1"); return ps.sort((a, b) => k(a) < k(b) ? -1 : 1); };
const openPays = (c) => c.pays.filter((p) => !p.paid);
const paidOut = (c) => total(paidPays(c), (p) => p.amount);
const payAmount = (S, c, p) => p.paid || !p.rest ? p.amount : Math.max(0, priceOf(S, c) - total(c.pays, (q) => q === p ? 0 : q.amount));
const keptOf = (c) => c.state === "cancelled" ? Math.min(c.kept ?? paidOut(c), paidOut(c)) : 0;
const backOf = (c) => c.state === "cancelled" ? paidOut(c) - keptOf(c) : 0; // what a cancelled supplier owes them
/* what this cost takes out of the budget. Paying more than the price counts in full */
const costOf = (S, c) => c.state === "cancelled" ? keptOf(c) : Math.max(priceOf(S, c), paidOut(c));
const leftOf = (S, c) => c.state === "agreed" ? costOf(S, c) - paidOut(c) : 0;
const datedOf = (S, c) => total(openPays(c), (p) => payAmount(S, c, p));
const undatedOf = (S, c) => c.state === "agreed" ? leftOf(S, c) - total(openPays(c).filter((p) => p.due), (p) => payAmount(S, c, p)) : 0;
const paidInFull = (S, c) => c.state === "agreed" && paidOut(c) > 0 && leftOf(S, c) === 0;
const overPaid = (S, c) => c.state === "agreed" ? Math.max(0, paidOut(c) - priceOf(S, c)) : 0;

/* ---------- the people whose money it is ---------- */
const arrivedOf = (p) => total(p.gifts.filter((g) => g.on), (g) => g.amount);
const usedOf = (S, id) => total(S.costs, (c) => {
  const used = total(paidPays(c), (p) => total(p.parts.filter((x) => x.from === id), (x) => x.amount));
  return used - (c.refunded ? total((c.backTo || []).filter((x) => x.from === id), (x) => x.amount) : 0);
});
const promisedOf = (p) => Math.max(p.promised ?? 0, total(p.gifts, (g) => g.amount));
const handOf = (S, p) => arrivedOf(p) - usedOf(S, p.id);
/* the couple's own money is the first line of all. Everybody else is somebody helping, also when they are called "Our parents".
   ownName: a name that can only be the couple's. It is one of them or both ("Mara & Finn", "Ourselves"), or a word says that it is money of their own ("Joint account", "Savings", "Credit union loan") and nobody else is named: not "Dad's savings", "Mams account" or "Loan from Tom" */
const KIN = /\b(mam|mammy|mum|mummy|mom|mommy|dad|daddy|gran|granny|granda|grandad|grandma|grandpa|nan|nana|nanny|(grand|god)?parent|godmother|godfather|aunt|auntie|uncle|brother|sister|cousin|family|familie|in[- ]?law|friend)s?\b/i;
const ownName = (S, name) => {
  const n = String(name || "").trim(), whose = n.match(/^(.+?)['’]s?\s/)?.[1], two = S.couple.filter(Boolean).map((x) => x.toLowerCase()), them = (t) => t.toLowerCase().split(/\s*(?:[&+,]|\band\b)\s*/).every((x) => two.includes(x));
  if (them(n) || /^((both|the two) of )?us$|^(ourselves|myself|me)$/i.test(n)) return true; if (whose && !them(whose) || KIN.test(n) || /\bfrom (?!(the |our )?(bank|credit union)\b)/i.test(n)) return false;
  return /\b(savings?|accounts?|loans?|joint|own|credit (union|card))\b|^(our|my)\b.*\bmoney$/i.test(n);
};
const mine = (S, p) => p === S.people[0];
/* in the middle of a sentence: "Our savings" are your savings, and "My mum" is your mum */
const whoseName = (S, p) => p.name.replace(/^(our|my)\s/i, "your ");
/* the one thing a gift is for, or null when it can pay for anything. A thing that was called off holds nothing */
const forOf = (S, p, g) => { const id = g.for || p.for, c = id && S.costs.find((x) => x.id === id); return c && c.state !== "cancelled" ? id : null; };
const spentOn = (p, c) => total(paidPays(c), (q) => total(q.parts.filter((x) => x.from === p.id), (x) => x.amount));
/* what this person has put by for each named thing and not spent on it yet. here says which gifts count as being here */
const potsFor = (S, p, here = (g) => g.on) => { const out = {}; for (const g of p.gifts) if (here(g)) { const id = forOf(S, p, g); if (id) out[id] = (out[id] || 0) + g.amount; } for (const id in out) out[id] = Math.max(0, out[id] - spentOn(p, S.costs.find((c) => c.id === id))); return out; };
/* what is here today, kept apart: a pot for each named thing, and the rest, which can pay for anything */
const potsOf = (S) => { const pots = {}; let free = 0; for (const p of S.people) { let h = handOf(S, p); const own = potsFor(S, p); for (const id in own) { const n = Math.min(Math.max(0, h), own[id]); if (n) pots[id] = (pots[id] || 0) + n; h -= n; } free += h; } return { pots, free }; };
const byThen = (S, by) => (g) => !!g.on || !!by && by > S.today && !!g.due && g.due <= by;
/* what this person could put towards this cost by that day: what they have, and what they expect before then, less what is put by for something else */
const roomOf = (S, p, c, by = null) => { const here = byThen(S, by), pots = potsFor(S, p, here); return Math.max(0, handOf(S, p) + total(p.gifts.filter((g) => !g.on && here(g)), (g) => g.amount) - total(Object.keys(pots).filter((id) => id !== c.id), (id) => pots[id])); };

/* ---------- everything ---------- */
const totals = (S) => {
  const t = { paid: 0, left: 0, guesses: 0, aside: 0, guessCount: 0, unpriced: 0, back: 0 };
  for (const c of S.costs) {
    if (c.state === "agreed") { t.paid += paidOut(c); t.left += leftOf(S, c); }
    else if (c.state === "cancelled") { t.paid += keptOf(c); if (!c.refunded) t.back += backOf(c); }
    else if (c.state === "aside") t.aside += costOf(S, c);
    else { t.guesses += costOf(S, c); t.guessCount++; if (c.amount == null && !c.head) t.unpriced++; }
  }
  t.planned = t.paid + t.left + t.guesses + t.aside;
  t.budget = S.budget;
  t.gap = S.budget == null ? null : S.budget - t.planned;
  t.under = Math.max(0, t.gap ?? 0); t.over = Math.max(0, -(t.gap ?? 0));
  t.arrived = total(S.people, arrivedOf);
  t.promised = total(S.people, promisedOf);
  t.toCome = t.promised - t.arrived;
  t.hand = total(S.people, (p) => handOf(S, p));
  t.mostlyGuesses = t.planned > 0 && t.guesses > t.planned / 2;
  return t;
};
/* every payment still to make, soonest first; ones with no date last */
const duePays = (S) => S.costs.filter((c) => c.state === "agreed").flatMap((c) => openPays(c).map((p) => ({ c, p, amount: payAmount(S, c, p), due: p.due, days: p.due ? daysTo(S.today, p.due) : null })))
  .filter((x) => x.amount > 0).sort((a, b) => (a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : 0);

/* Is the money there? Walk forward day by day: what is in hand, plus what is expected, less what is due.
   Money given for one named thing only ever pays for that thing. A promise whose day has passed is not counted. */
const cover = (S) => {
  const now = potsOf(S), pots = now.pots; let free = now.free;
  const events = [
    ...S.people.flatMap((p) => p.gifts.filter((g) => !g.on && g.due && g.due >= S.today).map((g) => ({ on: g.due, k: 0, g, p }))),
    ...duePays(S).filter((x) => x.due).map((x) => ({ on: x.due < S.today ? S.today : x.due, k: 1, x })),
  ].sort((a, b) => a.on < b.on ? -1 : a.on > b.on ? 1 : a.k - b.k);
  const steps = []; let short = null, last = null;
  for (const e of events) {
    if (!e.k) { const id = forOf(S, e.p, e.g); if (id) pots[id] = (pots[id] || 0) + e.g.amount; else free += e.g.amount; steps.push({ on: e.on, in: e.g.amount, person: e.p, gift: e.g, free }); continue; }
    const fromPot = Math.min(pots[e.x.c.id] || 0, e.x.amount); if (fromPot) pots[e.x.c.id] -= fromPot;
    free -= e.x.amount - fromPot;
    const ok = free >= 0;
    steps.push({ on: e.on, out: e.x.amount, ...e.x, free, ok });
    if (ok && !short) last = e.x; else if (!ok && !short) short = { ...e.x, on: e.on, by: -free };
  }
  return { steps, short, until: last?.due ?? null, all: !short && steps.some((s) => s.out), ok: (id) => steps.find((s) => s.p?.id === id)?.ok ?? null };
};

/* have they said what money they have? Money that only shows up because something was paid with it does not count as being told */
const toldMoney = (S) => S.people.some((p) => p.promised != null || p.gifts.some((g) => !g.direct));
/* the least they will have on any day from here, with everything that has a date counted: what is expected, and what is due */
const lowest = (S) => { let have = total(S.people, (p) => handOf(S, p)), low = { n: have, on: S.today }; for (const s of cover(S).steps) { have += s.in ? s.in : -s.out; if (have < low.n) low = { n: have, on: s.on, x: s }; } return low; };
/* what they have on every day from today until the wedding, one after another. A day they are short is how short, even if money for something else is there */
const daysRun = (S) => { const out = [], steps = cover(S).steps, end = S.day ? Math.min(daysTo(S.today, S.day), 4e3) : 0; /* without a day there is only today, and a year that was typed wrong (2206) isn't walked to its end at every press */ let have = total(S.people, (p) => handOf(S, p)), free = 0, i = 0; for (let d = 0; d <= end; d++) { const on = addDays(S.today, d), was = i; for (; i < steps.length && steps[i].on <= on; i++) { have += steps[i].in ? steps[i].in : -steps[i].out; free = steps[i].free; } out.push({ on, have: free < 0 ? free : have, steps: steps.slice(was, i) }); } return out; };

/* ---------- what is next ----------
   Late first, then what is close, then everything that can be decided today, then payments that only have to wait for their day. */
const SOON = 14;
const jobs = (S) => {
  const out = [], cov = cover(S);
  for (const x of duePays(S)) if (x.due) out.push({ kind: "pay", id: x.p.id, ...x, late: x.days < 0, ok: cov.ok(x.p.id), rank: x.days < 0 ? 0 : x.days <= SOON ? 3 : 6, at: x.due });
  for (const p of S.people) for (const g of p.gifts) if (!g.on && g.due && g.due <= S.today) out.push({ kind: "arrive", id: g.id, person: p, g, amount: g.amount, rank: 1, at: g.due });
  for (const c of S.costs) {
    if (c.state === "cancelled" && backOf(c) > 0 && !c.refunded) out.push({ kind: "refund", id: c.id + ":back", c, amount: backOf(c), rank: 2, at: "0" });
    if (c.state === "agreed" && undatedOf(S, c) > 0) out.push({ kind: "dates", id: c.id + ":dates", c, amount: undatedOf(S, c), rank: c.fresh ? -1 : 4, at: "0" });
    if (c.state === "guess") out.push(c.quotes.length ? { kind: "choose", id: c.id + ":choose", c, rank: 5, at: "0" } : { kind: "price", id: c.id + ":price", c, rank: c.amount == null && !c.head ? 5.2 : 5.5, at: String(1e13 - costOf(S, c)) });
  }
  const back = new Map((S.later || []).map((id, i) => [id, i + 1]));
  return out.map((j, i) => ({ ...j, i, wait: back.get(j.id) || 0 })).sort((a, b) => (a.wait - b.wait) || (a.rank - b.rank) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || a.i - b.i);
};

/* ---------- changes ----------
   Each takes a copy of the plan, changes it, and returns a few words saying what happened. store.js keeps the history. */
const costBy = (S, id) => S.costs.find((c) => c.id === id);
const payBy = (S, id) => { for (const c of S.costs) { const p = c.pays.find((q) => q.id === id); if (p) return { c, p }; } return null; };
const personBy = (S, id) => S.people.find((p) => p.id === id);
/* on the page a cost has a name that sits in a sentence; the tests run without the words */
const inWords = (S, c) => typeof thing === "function" ? thing(S, c) : c.name;
const nameOf = (c) => c.who || c.name;
/* one supplier can do two jobs. Then a sentence about one of them says which, or it would sound as if both were paid */
const twoJobs = (S, c) => !!c.who && S.costs.some((x) => x !== c && x.state !== "cancelled" && x.who === c.who);
const whom = (S, c) => c.who && !twoJobs(S, c) ? c.who : named(S, c);
/* the same thing in a note: "You added the hot air balloon" */
const named = (S, c) => typeof thing === "function" ? thing(S, c) : c.name;
/* a note, and what it was that Undo takes back, when that is not the whole of the note */
const note2 = (text, was) => `${text}\u0001${was}`;
const hasRest = (c) => c.pays.some((p) => p.rest && !p.paid);
/* a payment is only called the last one, the next one or the whole of it while it is */
const nameRight = (c) => {
  if (c.pays.length < 2) return; const open = inTurn(c), end = c.pays.find((p) => p.rest && !p.paid) || open.at(-1) || paidPays(c).sort((a, b) => a.paid < b.paid ? -1 : 1).at(-1);
  for (const p of c.pays) if (p.label === "In full" || p !== end && /^(Last payment|The rest)$/.test(p.label) || p !== open[0] && p.label === "Next payment") p.label = p === end && !p.paid && !c.pays.some((q) => q !== p && q.label === "Last payment" && !q.paid) ? "Last payment" : "Part payment";
};
/* keep the payments and the price in step: when the price drops below what is already lined up, the latest unpaid ones shrink */
const inStep = (S, c) => {
  if (c.state !== "agreed") return; const had = c.pays;
  let over = total(c.pays, (p) => p.rest && !p.paid ? 0 : p.amount) - priceOf(S, c);
  for (const p of openPays(c).filter((q) => !q.rest).sort((a, b) => (a.due || "9") < (b.due || "9") ? 1 : -1)) { if (over <= 0) break; const cut = Math.min(over, p.amount); p.amount -= cut; over -= cut; }
  c.pays = c.pays.filter((p) => p.paid || p.rest || p.amount > 0);
  if (!hasRest(c) && priceOf(S, c) - total(c.pays, (p) => p.amount) > 0) c.pays.push({ id: newId("p"), label: c.pays.length ? "Last payment" : "In full", amount: 0, due: null, paid: null, parts: [], rest: true });
  if (priceOf(S, c) - total(c.pays, (p) => p.rest && !p.paid ? 0 : p.amount) <= 0) c.pays = c.pays.filter((p) => p.paid || !p.rest);
  had.filter((p) => !p.paid && !c.pays.includes(p)).forEach((p) => unplan(S, p)); nameRight(c); theirs(S, c);
};
/* somebody said they would pay for all of this. Every bill it turns into is theirs, until a bill says otherwise */
const theirs = (S, c) => { if (c.by && personBy(S, c.by) && c.state === "agreed") for (const p of openPays(c)) if (!p.plan) CHANGE.who(S, p.id, [{ from: c.by, amount: payAmount(S, c, p) }]); };
/* what somebody is down to pay for and has not paid for yet: a thing they said they would pay for, a bill with their name on it, or what a gift of theirs is for */
const willPay = (S, p) => S.costs.filter((c) => c.state === "guess" || c.state === "agreed" && leftOf(S, c) > 0).map((c) => { const tied = p.for === c.id || p.gifts.some((g) => forOf(S, p, g) === c.id), all = c.by === p.id, n = c.state === "guess" ? costOf(S, c) : total(openPays(c).filter((q) => q.plan), (q) => total(partsOf(S, c, q).filter((x) => x.from === p.id), (x) => x.amount)); return all || tied || c.state === "agreed" && n > 0 ? { c, n, tied, all } : null; }).filter(Boolean);
/* who each thing still to pay for comes from: whoever has said so, and their own savings for the rest. Nobody else is put down for more than they are giving.
   All of it together is everything left to pay and every guess */
const toPayFor = (S) => {
  const me = S.people[0], out = new Map(S.people.map((p) => [p.id, new Map()])); if (!me) return out;
  const room = new Map(S.people.map((p) => [p.id, promisedOf(p) - usedOf(S, p.id)])), put = (id, c, n) => { if (n > 0) { const m = out.get(id); m.set(c, (m.get(c) || 0) + n); room.set(id, room.get(id) - n); } };
  const give = (c, parts, all) => { let over = all - total(parts, (x) => x.amount); for (const { from, amount } of parts) { const p = personBy(S, from), n = !p ? 0 : mine(S, p) || c.by === from ? amount : Math.min(amount, Math.max(0, room.get(from))); if (n) put(from, c, n); over += amount - n; } put(me.id, c, over); };
  const bills = S.costs.filter((c) => c.state === "agreed").flatMap((c) => openPays(c).map((p) => ({ c, p, n: payAmount(S, c, p) }))).filter((x) => x.n > 0).sort((a, b) => (a.p.due || "9") < (b.p.due || "9") ? -1 : 1);
  for (const x of bills) give(x.c, partsOf(S, x.c, x.p, x.n), x.n);
  for (const c of S.costs) if (c.state === "guess") { const n = costOf(S, c), by = personBy(S, c.by); if (by) { if (n) put(by.id, c, n); else out.get(by.id).set(c, 0); continue; }
    const tied = S.people.map((p) => ({ from: p.id, amount: p.for === c.id ? Math.max(0, promisedOf(p) - usedOf(S, p.id)) : total(p.gifts.filter((g) => forOf(S, p, g) === c.id), (g) => g.amount) })).filter((x) => x.amount > 0); let left = n; const parts = tied.map((x) => { const k = Math.min(left, x.amount); left -= k; return { from: x.from, amount: k }; }).filter((x) => x.amount); if (n) give(c, parts, n); else out.get(tied[0]?.from || me.id).set(c, 0); }
  return out;
};
/* whose money pays this. A gift for this one thing goes first, then an agreed split, then their own savings, then whoever has money.
   by is the day it is due. What is expected before then counts, so a payment in September is not split because of what is here in July.
   from can be one person, or a list of who pays how much */
const partsFor = (S, c, amount, from, by) => {
  if (Array.isArray(from)) return from.filter((x) => x.amount > 0).map((x) => ({ ...x }));
  if (from) return [{ from, amount }];
  const parts = [], has = (p) => Math.max(0, roomOf(S, p, c, by) - (parts.find((q) => q.from === p.id)?.amount || 0)); let need = amount;
  const take = (id, n) => { n = Math.min(n, need); if (n > 0) { const x = parts.find((q) => q.from === id); if (x) x.amount += n; else parts.push({ from: id, amount: n }); need -= n; } };
  if (c.split?.length) for (const s of c.split) take(s.from, Math.max(0, s.amount - total(paidPays(c), (p) => total(p.parts.filter((x) => x.from === s.from), (x) => x.amount))));
  for (const p of S.people) { const n = potsFor(S, p, byThen(S, by))[c.id]; if (n) take(p.id, Math.min(n, has(p))); }
  const own = S.people.filter((p) => !p.for);
  for (const p of own) { if (need <= 0) break; if (has(p) >= need) take(p.id, need); }
  for (const p of own) take(p.id, has(p));
  if (need > 0) { const p = S.people[0]; if (p) take(p.id, need); }
  return parts;
};
/* whose money a bill takes, or is going to take. What they said comes first. If the price has changed since then, their own savings take the difference */
const partsOf = (S, c, p, n = payAmount(S, c, p)) => {
  if (p.paid) return p.parts;
  const plan = (p.plan || []).filter((x) => personBy(S, x.from)).map((x) => ({ from: x.from, amount: x.amount }));
  if (!plan.length) return partsFor(S, c, n, null, p.due); if (plan.length === 1) return [{ from: plan[0].from, amount: n }];
  const me = S.people[0].id; let d = n - total(plan, (x) => x.amount);
  if (d > 0) { const x = plan.find((y) => y.from === me); if (x) x.amount += d; else plan.push({ from: me, amount: d }); }
  else for (const x of plan.slice().sort((a, b) => (b.from === me) - (a.from === me))) { const k = Math.min(x.amount, -d); x.amount -= k; d += k; }
  return plan.filter((x) => x.amount > 0);
};
/* what this person has said they are giving that nothing else is using yet: not spent, not put by for another thing, not down for another bill */
const spareOf = (S, q, c, p) => {
  const pots = potsFor(S, q, () => true), plan = (o) => total(openPays(o).filter((y) => y !== p && y.plan), (y) => total(partsOf(S, o, y).filter((x) => x.from === q.id), (x) => x.amount));
  return Math.max(0, promisedOf(q) - usedOf(S, q.id) - total(S.costs, (o) => o.state !== "agreed" && !pots[o.id] ? 0 : o === c ? plan(o) : Math.max(pots[o.id] || 0, plan(o))));
};
/* a bill that is not theirs to pay any more: what they were going to give for it goes too */
const unplan = (S, p) => { S.people.forEach((q) => { q.gifts = q.gifts.filter((g) => g.on || g.plan !== p.id); }); delete p.plan; };
/* a bill that was paid some other way: what someone was going to give for it is set aside with it, and comes back if it turns out not to be paid */
const idle = (S, p) => S.people.forEach((q) => { const a = q.gifts.filter((g) => !g.on && g.plan === p.id); if (!a.length) return; q.gifts = q.gifts.filter((g) => !a.includes(g)); (p.idle ||= []).push(...a.map((g) => ({ who: q.id, g }))); });
const wake = (S, p) => { for (const { who, g } of p.idle || []) personBy(S, who)?.gifts.push(g); delete p.idle; };
/* what they had themselves on a given day */
const handAt = (S, p, on) => total(p.gifts.filter((g) => g.on && (g.whole || g.on <= on)), (g) => g.amount) - total(S.costs, (c) => total(paidPays(c).filter((q) => q.paid <= on), (q) => total(q.parts.filter((x) => x.from === p.id), (x) => x.amount)) - (c.refunded && c.refunded <= on ? total((c.backTo || []).filter((x) => x.from === p.id), (x) => x.amount) : 0));
/* money that was paid must have been there: if more goes out than had arrived, it arrived that day, and counts against what they promised.
   Money put by for something else is not touched, so then it is on top. And what they say they have now is what is left after anything
   they paid before they said it, so an old payment never takes from it.
   It is marked with the payment it came for, so taking the payment back takes this back too */
const topUp = (S, id, on, pid = true) => {
  if (S.m) return 0; /* the plain page works out by itself what must have come */ const p = personBy(S, id), it = typeof pid === "string" ? payBy(S, pid) : null, c = it?.c, pots = c ? potsFor(S, p) : {}, most = it ? total(it.p.parts.filter((x) => x.from === id), (x) => x.amount) : Infinity;
  let gap = Math.min(most, Math.max(0, total(Object.keys(pots).filter((k) => k !== c.id), (k) => pots[k]) - handOf(S, p))); const added = Math.min(most, Math.max(gap, mine(S, p) ? -handAt(S, p, on) : 0)), took = []; if (added <= 0) return 0;
  const rank = (g) => { const f = forOf(S, p, g); return g.plan && g.plan !== pid ? 2 : !f ? 1 : f === c?.id ? 0 : 2; };
  for (const g of p.gifts.filter((q) => !q.on && (!c || rank(q) < 2)).sort((a, b) => rank(a) - rank(b) || ((a.due || "9") < (b.due || "9") ? -1 : 1))) { if (gap <= 0) break; const n = Math.min(gap, g.amount); g.amount -= n; gap -= n; if (n) took.push({ amount: n, due: g.due, for: g.for || null, plan: g.plan || null }); }
  p.gifts = p.gifts.filter((g) => g.on || g.amount > 0);
  p.gifts.push({ id: newId("g"), amount: added, due: null, on, direct: pid, took, ...(c && p.for && p.for !== c.id ? { for: c.id } : {}) });
  return added;
};
const untop = (S, pid) => S.people.forEach((p) => p.gifts.filter((g) => g.direct === pid).forEach((g) => {
  p.gifts = p.gifts.filter((x) => x !== g);
  for (const t of g.took || []) { const same = p.gifts.find((x) => !x.on && x.due === t.due && (x.for || null) === (t.for || null) && (x.plan || null) === (t.plan || null)); if (same) same.amount += t.amount; else p.gifts.push({ id: newId("g"), amount: t.amount, due: t.due, on: null, ...(t.for ? { for: t.for } : {}), ...(t.plan ? { plan: t.plan } : {}) }); }
}));
/* what is left of the budget once everybody's money is counted */
const restOf = (S) => S.budget == null ? 0 : Math.max(0, S.budget - total(S.people, promisedOf));
/* the same each time, in whole amounts, with whatever is over on the last */
const evenly = (n, k) => { const one = Math.ceil(n / k / 100) * 100, out = []; for (let i = 0, at = 0; i < k; i++) { const x = i < k - 1 ? Math.min(one, n - at) : n - at; out.push(x); at += x; } return out; };
/* the savings they said would come in are only ever "the rest", so they move when the budget does or when somebody else gives, and the note says so */
const refill = (S) => { const a = S.people.flatMap((p) => p.gifts.filter((g) => g.fill && !g.on)); if (!a.length || S.budget == null) return ""; const was = total(a, (g) => g.amount), n = Math.max(0, S.budget - total(S.people, promisedOf) + was); if (n === was) return ""; evenly(n, a.length).forEach((x, i) => { a[i].amount = x; }); S.people.forEach((p) => { p.gifts = p.gifts.filter((g) => !g.fill || g.on || g.amount > 0); }); return n ? ` You have ${fmt(n, S.cur)} still to save, not ${fmt(was, S.cur)}.` : " You have nothing more to save."; };
const andRest = (S, t) => { const more = refill(S); if (!more || !t) return t; const [a, b] = t.split("\u0001"); return note2(a + more, b || a.charAt(0).toLowerCase() + a.slice(1).replace(/\.$/, "")); };
const ensurePeople = (S) => { if (!S.people.length) S.people.push({ id: bothId(S, "w", "Our savings"), name: "Our savings", promised: null, for: null, gifts: [] }); };

const CHANGE = {
  budget: (S, amount) => { S.budget = amount; return amount == null ? "You took the budget away." : andRest(S, `You set the budget to ${fmt(amount, S.cur)}.`); },
  /* what is still to come into their own savings: on the first of every month until the wedding, or all of it by one day */
  saveUp: (S, days) => { ensurePeople(S); const n = restOf(S); if (!n || !days.length) return null; evenly(n, days.length).forEach((amount, i) => { if (amount) S.people[0].gifts.push({ id: newId("g"), amount, due: days[i], on: null, fill: true }); }); return `You said when the other ${fmt(n, S.cur)} comes in.`; },
  /* a small wedding can be all of it. They say so, nobody guesses it for them */
  allOfIt: (S) => { S.whole = true; return "You said that is everything."; },
  addCost: (S, { name, amount = null, group = GROUPS[3], state = "guess", id = newId("c") }) => { S.costs.push({ id, name, group, state, amount, guess: amount, head: null, who: null, phone: null, email: null, note: null, pays: [], quotes: [], split: null }); return `You added ${named(S, S.costs.at(-1))}.`; },
  addMany: (S, a) => { for (const x of a) CHANGE.addCost(S, x); return a.length === 1 ? `You added ${named(S, S.costs.at(-1))}.` : `You added ${a.length} things.`; },
  /* the words on someone's thank-you card */
  card: (S, id, patch) => { S.cards = { ...(S.cards || {}), [id]: { ...(S.cards?.[id] || {}), ...patch } }; return "You changed the words on the card."; },
  edit: (S, id, patch) => {
    const c = costBy(S, id), was = c.name, price = priceOf(S, c), { about, ...rest } = patch; if (about) S.guests.about = about; Object.assign(c, rest); inStep(S, c);
    if ("amount" in patch && c.state === "guess") c.guess = c.amount;
    if ("name" in patch && Object.keys(patch).length === 1) return `You renamed ${was} to ${c.name}.`;
    return priceOf(S, c) !== price ? c.state === "guess" ? `You guessed ${fmt(priceOf(S, c), S.cur)} for ${named(S, c)}.` : c.state === "aside" ? `You set ${fmt(priceOf(S, c), S.cur)} aside for surprises.` : `You changed ${named(S, c)} to ${fmt(priceOf(S, c), S.cur)}.` : `You changed the details for ${named(S, c)}.`;
  },
  remove: (S, id) => { const c = costBy(S, id), n = costOf(S, c), t = `you took ${named(S, c)} off the plan`; openPays(c).forEach((p) => unplan(S, p)); S.costs = S.costs.filter((x) => x.id !== id); S.people.forEach((p) => { if (p.for === id) p.for = null; p.gifts.forEach((g) => { if (g.for === id) delete g.for; }); }); return n && S.budget != null ? note2(`Y${t.slice(1)}. That frees ${fmt(n, S.cur)}.`, t) : `Y${t.slice(1)}.`; },
  addQuote: (S, id, { who, amount, note = "" }) => { costBy(S, id).quotes.push({ id: newId("q"), who, amount, note }); return `You added a quote from ${who}.`; },
  dropQuote: (S, id, qid) => { const c = costBy(S, id), q = c.quotes.find((x) => x.id === qid); c.quotes = c.quotes.filter((x) => x.id !== qid); return `You removed the quote from ${q.who}.`; },
  /* a guess becomes a price. deposit and dates are optional; what is left always has a last payment */
  agree: (S, id, { who, amount, head = null, about = null, deposit = 0, depositDue = null, depositPaid = null, restDue = null, full = false }) => {
    const c = costBy(S, id); if (about) S.guests.about = about;
    c.guess = c.guess ?? c.amount; c.state = "agreed"; c.who = who || null; c.amount = amount; c.head = head; c.fresh = true; if (full) deposit = priceOf(S, c);
    c.pays = []; if (deposit) c.pays.push({ id: newId("p"), label: full ? "In full" : "Deposit", amount: Math.min(deposit, priceOf(S, c)), due: depositDue || depositPaid, paid: null, parts: [], rest: false });
    if (priceOf(S, c) > deposit) c.pays.push({ id: newId("p"), label: deposit ? "Last payment" : "In full", amount: 0, due: restDue, paid: null, parts: [], rest: true });
    theirs(S, c); if (deposit && depositPaid) CHANGE.pay(S, c.pays[0].id, { on: depositPaid, part: true });
    if (undatedOf(S, c) <= 0) delete c.fresh; if (full) return andRest(S, `You paid ${fmt(priceOf(S, c), S.cur)} ${c.who ? "to " + c.who : "for " + named(S, c)}.`);
    return andRest(S, `You agreed ${fmt(priceOf(S, c), S.cur)} ${c.who ? "with " + c.who : "for " + named(S, c)}.`);
  },
  choose: (S, id, qid) => { const c = costBy(S, id), q = c.quotes.find((x) => x.id === qid); CHANGE.agree(S, id, { who: q.who, amount: q.amount }); c.note = c.note || q.note || null; return `You chose ${q.who} at ${fmt(q.amount, S.cur)}.`; },
  unagree: (S, id) => { const c = costBy(S, id); openPays(c).forEach((p) => unplan(S, p)); c.state = "guess"; c.who = null; c.amount = c.guess ?? c.amount; c.head = null; c.pays = []; delete c.fresh; return `You made ${named(S, c)} a guess again.`; },
  /* the days they want paying. deposit is optional */
  dates: (S, id, { deposit = 0, depositDue = null, depositPaid = null, restDue = null }) => {
    const c = costBy(S, id), free = priceOf(S, c) - total(c.pays, (p) => p.rest && !p.paid ? 0 : p.amount);
    const n = Math.min(deposit, free);
    const kept = c.pays.find((p) => !p.paid && p.rest && p.plan)?.plan; if (kept) openPays(c).filter((p) => p.rest).forEach((p) => unplan(S, p));
    c.pays = c.pays.filter((p) => p.paid || !p.rest);
    const pid = newId("p"), all = n > 0 && n === priceOf(S, c);
    if (n > 0) c.pays.push({ id: pid, label: all ? "In full" : c.pays.length ? "Next payment" : "Deposit", amount: n, due: depositPaid || depositDue, paid: null, parts: [], rest: false });
    if (free - n > 0) c.pays.push({ id: newId("p"), label: c.pays.length ? "Last payment" : "In full", amount: 0, due: restDue, paid: null, parts: [], rest: true, ...(kept ? { plan: kept } : {}) });
    delete c.fresh; nameRight(c); theirs(S, c);
    if (n > 0 && depositPaid) { ensurePeople(S); CHANGE.pay(S, pid, { on: depositPaid, part: true }); const was = `set the dates for ${whom(S, c)}`; return andRest(S, paidInFull(S, c) ? twoJobs(S, c) || !c.who ? `You paid for ${named(S, c)} in full.` : `You paid ${c.who} in full.` : note2(`You ${was}, with ${fmt(n, S.cur)} already paid.`, "you " + was)); }
    return `You set the dates for ${whom(S, c)}.`;
  },
  addPay: (S, id, { label = "Part payment", amount, due }) => { const c = costBy(S, id); amount = Math.min(amount, leftOf(S, c) - total(openPays(c).filter((p) => !p.rest), (p) => p.amount)); if (amount > 0) c.pays.splice(Math.max(0, c.pays.findIndex((p) => p.rest && !p.paid)), 0, { id: newId("p"), label, amount, due, paid: null, parts: [], rest: false }); inStep(S, c); return `You added a payment to ${whom(S, c)}.`; },
  editPay: (S, pid, patch) => { const { c, p } = payBy(S, pid); if ("amount" in patch && p.rest && patch.amount !== payAmount(S, c, p)) p.rest = false; Object.assign(p, patch); if ("due" in patch) S.people.forEach((q) => q.gifts.forEach((g) => { if (g.plan === pid && !g.on) g.due = p.due; })); inStep(S, c); return "due" in patch && Object.keys(patch).length === 1 ? (p.due ? `You moved ${whom(S, c)} to ${dayText(p.due, S)}.` : `You took the date off ${whom(S, c)}.`) : `You changed a payment to ${whom(S, c)}.`; },
  dropPay: (S, pid) => { const { c, p } = payBy(S, pid); unplan(S, p); c.pays = c.pays.filter((p) => p.id !== pid); inStep(S, c); return `You removed a payment to ${whom(S, c)}.`; },
  /* they paid it, with their bank or in cash, and are telling us. Less than was due leaves the rest due on the same day */
  pay: (S, pid, { amount, on = S.today, from = null, how = null, part = false } = {}) => {
    ensurePeople(S);
    const { c, p } = payBy(S, pid), was = payAmount(S, c, p); if (p.paid) return null; amount = amount ?? was; /* two people can press it, it is paid once */
    const parts = from ? partsFor(S, c, amount, from, p.due) : partsOf(S, c, p, amount);
    Object.assign(p, { amount, paid: on, how, rest: false, parts });
    p.parts.forEach((x) => topUp(S, x.from, on, pid)); idle(S, p);
    if (amount < was && !hasRest(c)) c.pays.push({ id: newId("p"), label: "The rest", amount: 0, due: p.due, paid: null, parts: [], rest: true, ...(p.plan?.length === 1 ? { plan: clone(p.plan) } : {}) });
    inStep(S, c); if (part) return ""; /* one part of a bigger step, which says it all */
    return andRest(S, paidInFull(S, c) ? twoJobs(S, c) || !c.who ? `You paid for ${named(S, c)} in full.` : `You paid ${c.who} in full.` : c.who ? `You paid ${c.who} ${fmt(amount, S.cur)}${twoJobs(S, c) ? ` for ${named(S, c)}` : ""}.` : `You paid ${fmt(amount, S.cur)} for ${named(S, c)}.`);
  },
  /* who is going to pay a bill, said before it is paid. Someone put down for more than they were giving is giving that much more, and it shows as still to come */
  who: (S, pid, parts) => {
    const { c, p } = payBy(S, pid); if (p.paid) return null; unplan(S, p); p.plan = parts.filter((x) => x.amount > 0).map((x) => ({ from: x.from, amount: x.amount })); if (c.by && (p.plan.length !== 1 || p.plan[0].from !== c.by)) delete c.by;
    const all = payAmount(S, c, p), others = p.plan.map((x) => ({ x, q: personBy(S, x.from), more: 0 })).filter((o) => !mine(S, o.q));
    for (const o of others) { o.had = promisedOf(o.q); o.more = Math.max(0, o.x.amount - spareOf(S, o.q, c, p)); if (o.more) o.q.gifts.push({ id: newId("g"), amount: o.more, due: p.due && p.due < S.today ? S.today : p.due, on: null, plan: pid, ...(o.q.for && o.q.for !== c.id ? { for: c.id } : {}) }); }
    const say = (t, more = "") => note2(t + more + ".", "you said " + t.replace(/^Your /, "your ")); if (!others.length) return say("Your savings will pay this"); if (others.length > 1) return say(`${others.map((o) => o.q.name).join(" and ")} will pay ${total(others, (o) => o.x.amount) === all ? "this" : fmt(total(others, (o) => o.x.amount), S.cur) + " of this"}`);
    const [o] = others; return say(`${o.q.name} will pay ${o.x.amount === all ? "this" : fmt(o.x.amount, S.cur) + " of this"}`, o.more && o.had ? o.more === o.x.amount ? ", on top of what they were giving" : `, ${fmt(o.more, S.cur)} more than they were giving` : "");
  },
  /* who is going to pay for all of something that has no bill yet */
  whoFor: (S, id, who) => { const c = costBy(S, id), p = personBy(S, who); if (!p || c.by === who) return null; openPays(c).forEach((q) => unplan(S, q)); c.by = who; theirs(S, c); const t = `${mine(S, p) ? "your" + p.name.replace(/^our/i, "") : p.name} will pay for ${named(S, c)}`; return note2(t.charAt(0).toUpperCase() + t.slice(1) + ".", "you said " + t); },
  /* it was paid, but on another day, or with someone else's money, or it was not quite that much */
  editPaid: (S, pid, { on, from = null, amount } = {}) => {
    const { c, p } = payBy(S, pid), was = p.amount, day = p.paid, who = JSON.stringify(p.parts); p.paid = on ?? p.paid; p.amount = amount ?? was;
    const old = p.parts; p.parts = []; untop(S, pid); p.parts = from ? partsFor(S, c, p.amount, from) : p.amount === was ? old : old.length === 1 ? [{ ...old[0], amount: p.amount }] : partsFor(S, c, p.amount);
    p.parts.forEach((x) => topUp(S, x.from, p.paid, pid)); idle(S, p);
    if (p.amount < was && !hasRest(c)) c.pays.push({ id: newId("p"), label: "The rest", amount: 0, due: p.due > S.today ? p.due : null, paid: null, parts: [], rest: true });
    inStep(S, c);
    const it = whom(S, c); return andRest(S, p.amount !== was ? `You said ${it} was paid ${fmt(p.amount, S.cur)}.` : who !== JSON.stringify(p.parts) ? `You said ${p.parts.map((x) => personBy(S, x.from).name.replace(/^Our /, "your ")).join(" and ")} paid ${it}.` : p.paid !== day ? `You said ${it} was paid on ${dayText(p.paid, S)}.` : null);
  },
  unpay: (S, pid) => { const { c, p } = payBy(S, pid); p.paid = null; p.parts = []; p.how = null; untop(S, pid); wake(S, p); if (!hasRest(c)) p.rest = true; inStep(S, c); return andRest(S, `You said ${whom(S, c)} is not paid after all.`); },
  from: (S, pid, from) => { const { c, p } = payBy(S, pid); p.parts = []; untop(S, pid); p.parts = [{ from, amount: p.amount }]; topUp(S, from, p.paid, pid); idle(S, p); return andRest(S, `You said ${personBy(S, from).name.replace(/^Our /, "your ")} paid ${whom(S, c)}.`); },
  cancel: (S, id, kept) => {
    const c = costBy(S, id); openPays(c).forEach((p) => unplan(S, p)); c.state = "cancelled"; c.kept = Math.min(kept, paidOut(c)); c.refunded = null;
    c.pays = paidPays(c); delete c.fresh;
    let back = backOf(c); c.backTo = [];
    for (const p of [...c.pays].reverse()) for (const x of p.parts) { const n = Math.min(back, x.amount); if (n > 0) { c.backTo.push({ from: x.from, amount: n }); back -= n; } }
    const off = `cancelled ${whom(S, c)}`; return backOf(c) ? note2(`You ${off}. ${fmt(backOf(c), S.cur)} is coming back.`, "you " + off) : `You ${off}.`;
  },
  uncancel: (S, id) => { const c = costBy(S, id); c.state = "agreed"; c.kept = null; c.refunded = null; c.backTo = []; inStep(S, c); return `You put ${whom(S, c)} back on.`; },
  refunded: (S, id, on = S.today) => { const c = costBy(S, id); c.refunded = on; return `You got ${fmt(backOf(c), S.cur)} back from ${whom(S, c)}.`; },
  addPerson: (S, { name, promised = null, forCost = null, due = null, arrived = false }) => { if (!ownName(S, name)) ensurePeople(S); /* somebody helping is never taken for their own money, even when they are the first to be added */ S.people.push({ id: bothId(S, "w", name.trim().toLowerCase()), name, promised, for: forCost, gifts: promised ? [{ id: newId("g"), amount: promised, due, on: arrived ? S.today : null }] : [] }); return andRest(S, `You added ${whoseName(S, { name })}.`); },
  editPerson: (S, id, patch) => {
    const p = personBy(S, id); Object.assign(p, patch);
    if ("promised" in patch && p.promised != null) { // the part that has not arrived yet stretches or shrinks to match
      p.promised = Math.max(p.promised, arrivedOf(p)); let need = p.promised - arrivedOf(p); const open = p.gifts.filter((g) => !g.on);
      if (total(open, (g) => g.amount) < need) { if (open.length) open[open.length - 1].amount += need - total(open, (g) => g.amount); else p.gifts.push({ id: newId("g"), amount: need, due: null, on: null }); }
      else for (const g of open) { const n = Math.min(g.amount, need); g.amount = n; need -= n; }
      p.gifts = p.gifts.filter((g) => g.on || g.amount > 0);
    }
    return andRest(S, `You changed the details for ${whoseName(S, p)}.`);
  },
  removePerson: (S, id) => { const p = personBy(S, id); if (S.people.length < 2 && usedOf(S, id)) return null; const to = S.people.find((q) => q.id !== id); const same = (a) => { a.forEach((x) => { if (x.from === id) x.from = to?.id; }); return a.filter((x, i) => { const f = a.findIndex((y) => y.from === x.from); if (f < i) a[f].amount += x.amount; return f === i; }); }; S.costs.forEach((c) => { c.pays.forEach((q) => { q.parts = same(q.parts); if (q.plan) q.plan = same(q.plan); }); (c.backTo || []).forEach((x) => { if (x.from === id) x.from = to?.id; }); if (c.split) c.split = c.split.filter((s) => s.from !== id); if (c.by === id) delete c.by; }); const own = S.people[0] === p; S.people = S.people.filter((q) => q.id !== id); if (own && S.people.length && !ownName(S, S.people[0].name)) S.people.unshift({ id: newId("w"), name: "Our savings", promised: null, for: null, gifts: [] }); if (to) topUp(S, to.id, S.today); return andRest(S, `You removed ${whoseName(S, p)}.`); },
  /* what they have themselves: here now, and still to come */
  ownMoney: (S, id, { now = 0, more = 0, due = null, whole = false }) => { ensurePeople(S); const p = personBy(S, id) || S.people[0]; if (now) p.gifts.push({ id: newId("g"), amount: now, due: null, on: S.today, ...(whole ? { whole } : {}) }); if (more) p.gifts.push({ id: newId("g"), amount: more, due, on: null }); if (p.promised != null) p.promised = Math.max(p.promised, total(p.gifts, (g) => g.amount)); return andRest(S, `You added ${fmt(now + more, S.cur)} to ${whoseName(S, p)}.`); },
  addGift: (S, id, { amount, due = null, on = null }) => { const p = personBy(S, id); p.gifts.push({ id: newId("g"), amount, due, on }); return andRest(S, mine(S, p) ? on ? `You added ${fmt(amount, S.cur)} to your savings.` : `You added ${fmt(amount, S.cur)} to come into your savings.` : on ? `You added ${fmt(amount, S.cur)} from ${whoseName(S, p)}.` : `You added ${fmt(amount, S.cur)} to come from ${whoseName(S, p)}.`); },
  arrive: (S, gid, { amount, on = S.today } = {}) => {
    for (const p of S.people) { const g = p.gifts.find((x) => x.id === gid); if (!g) continue; const was = g.amount; g.amount = amount ?? was; g.on = on; if (g.amount < was) p.gifts.push({ id: newId("g"), amount: was - g.amount, due: g.due > S.today ? g.due : null, on: null }); return mine(S, p) ? `You added ${fmt(g.amount, S.cur)} to your savings.` : `You got ${fmt(g.amount, S.cur)} from ${whoseName(S, p)}.`; }
  },
  editGift: (S, gid, patch) => { for (const p of S.people) { const g = p.gifts.find((x) => x.id === gid); if (g) { Object.assign(g, patch); S.people.forEach((q) => q.gifts.forEach((x) => { delete x.fill; })); /* once they set one by hand, all of it is theirs */ return `You changed what is coming ${mine(S, p) ? "into your savings" : "from " + whoseName(S, p)}.`; } } },
  split: (S, id, parts) => { costBy(S, id).split = parts.filter((x) => x.amount > 0); return `You split ${named(S, costBy(S, id))} ${parts.length} ways.`; },
  later: (S, jid) => { S.later = [...(S.later || []).filter((x) => x !== jid), jid]; return "You put that off for now."; },
  guests: (S, patch) => { Object.assign(S.guests, patch); S.costs.forEach((c) => { multiply(S, c); inStep(S, c); }); return "The guest list changed."; },
};

/* what must always hold. Used by the tests, never by the page */
const faults = (S, quick) => {
  const bad = [], t = totals(S), int = (n, w) => { if (!Number.isInteger(n)) bad.push(`${w} is not whole cents: ${n}`); };
  if (t.paid + t.left + t.guesses + t.aside !== t.planned) bad.push("the four parts do not make the plan");
  if (S.budget != null && t.planned + t.under - t.over !== S.budget) bad.push("plan and gap do not make the budget");
  if (total(S.costs, (c) => costOf(S, c)) !== t.planned) bad.push("the costs do not add up to the plan");
  const g = {}; S.costs.forEach((c) => { g[c.group] = (g[c.group] || 0) + costOf(S, c); }); if (total(Object.values(g)) !== t.planned) bad.push("the groups do not add up");
  if (total(duePays(S), (x) => x.amount) !== t.left) bad.push(`payments to make ${total(duePays(S), (x) => x.amount)} are not what is left ${t.left}`);
  const ids = [...S.costs.flatMap((c) => [c.id, ...c.pays.map((p) => p.id), ...c.quotes.map((q) => q.id)]), ...S.people.flatMap((p) => [p.id, ...p.gifts.map((x) => x.id)])];
  if (new Set(ids).size !== ids.length) bad.push("two things share an id");
  for (const c of S.costs) {
    [c.amount ?? 0, costOf(S, c), leftOf(S, c)].forEach((n) => { int(n, c.name); if (n < 0) bad.push(`${c.name} is below nothing`); });
    if (c.state === "agreed") { if (paidOut(c) + total(openPays(c), (p) => payAmount(S, c, p)) !== costOf(S, c)) bad.push(`${c.name}: the payments do not make the price`); if (openPays(c).filter((p) => p.rest).length > 1) bad.push(`${c.name}: two last payments`); for (const l of ["Last payment", "Next payment", "The rest"]) if (c.pays.filter((p) => p.label === l).length > 1) bad.push(`${c.name}: two called ${l}`); if (c.pays.length > 1 && c.pays.some((p) => p.label === "In full")) bad.push(`${c.name}: one of several is called in full`); }
    if (c.state !== "agreed" && openPays(c).length) bad.push(`${c.name}: payments due on something not agreed`);
    if (c.each && (c.head || c.state === "guess" && c.amount != null || c.state === "agreed" && !c.open || plates(S.guests).adults + plates(S.guests).children)) bad.push(`${c.name}: a price for each person beside another price, or with the number known`);
    for (const p of openPays(c)) if (!quick || p.plan) { const x = partsOf(S, c, p); if (S.people.length && total(x, (y) => y.amount) !== payAmount(S, c, p)) bad.push(`${c.name}: who is going to pay does not add up`); }
    if (c.by && !personBy(S, c.by)) bad.push(`${c.name}: somebody who is not there is paying for it`); else if (c.by && c.state === "agreed" && openPays(c).some((p) => !p.plan)) bad.push(`${c.name}: a bill that nobody was put down for`);
    for (const p of paidPays(c)) { if (total(p.parts, (x) => x.amount) !== p.amount) bad.push(`${c.name}: whose money it was does not add up`); if (p.parts.some((x) => !personBy(S, x.from))) bad.push(`${c.name}: paid by nobody`); }
    if (c.state === "cancelled" && total(c.backTo || [], (x) => x.amount) !== backOf(c)) bad.push(`${c.name}: the refund does not add up`);
  }
  for (const p of S.people) if (handOf(S, p) < 0) bad.push(`${p.name} has less than nothing in hand`);
  const out = total(S.costs, paidOut) - total(S.costs.filter((c) => c.refunded), backOf);
  if (t.arrived - out !== t.hand) bad.push("money in hand is not what arrived less what went out");
  for (const p of S.people) for (const g of p.gifts) if (g.plan && !g.on && !payBy(S, g.plan)?.p.plan) bad.push(`${p.name} is still giving for a bill that is gone`);
  const run = daysRun(S), low = lowest(S); if (S.day && run.length > 1 && !cover(S).short && low.on <= S.day && Math.min(...run.map((d) => d.have), low.n) !== low.n) bad.push("the lowest day is not the lowest");
  const js = jobs(S); if (new Set(js.map((j) => j.id)).size !== js.length) bad.push("the same job twice");
  /* the plain page: what is kept for surprises, what they planned, and whose the budget is */
  if ("aside" in S && !(Number.isInteger(S.aside) && S.aside > 0)) bad.push(`what is kept for surprises is ${S.aside}`); for (const c of S.costs) if (c.guess != null && !(Number.isInteger(c.guess) && c.guess >= 0)) bad.push(`${c.name}: the plan for it is ${c.guess}`);
  if (S.m && typeof givers === "function") {
    const w = givers(S), all = [w.us, ...w.others]; if (S.budget != null) { if (total(all, (x) => x.gives) !== w.gives) bad.push("what everybody gives does not make the budget"); if (total(all, (x) => x.here) < Math.min(w.paid, w.gives)) bad.push("less is here than has been paid"); }
    for (const x of all) { if (S.budget != null && x.here + x.toCome !== x.gives || x.here < 0 || x.toCome < 0) bad.push(`${x.name || "their own money"}: what is here and what is to come do not make what they give`); if (x !== w.us && x.gives < x.paid) bad.push(`${x.name} gives less than they have paid`); }
    S.people.forEach((p, i) => { const come = p.gifts.filter((g) => !g.on), here = p.gifts.filter((g) => g.on), ds = come.map((g) => g.due || ""); for (const g of come) if (!Number.isInteger(g.amount) || g.amount <= 0 || g.due != null && !isDate(g.due)) bad.push(`${p.name}: ${g.amount} still to come on ${g.due}`);
      if (new Set(ds).size < ds.length) bad.push(`${p.name}: two amounts for one day`); if (here.length > 1 || (here[0]?.amount || 0) !== Math.max(0, (all[i]?.gives || 0) - total(come, (g) => g.amount), usedOf(S, p.id))) bad.push(`${p.name}: what is here is not in step`); });
  }
  return bad;
};
/* --- money/plain.js --- */
/* ===== what a plain screen needs from the sums =====
   model.js does the sums. This file says them the way a couple would, and is the only place a screen takes a figure from.
     facts(S)        every figure for the top of the page
     toPay(S)        everything still to pay, soonest first. What has no date yet, and what is still a guess, stands last. Together they are exactly facts(S).toPay
     rowOf(S, c)     one cost, ready for its row
     readPrice(text, was)   what is typed over a price: "1280", "about 500", "+80"
     readCost(text)  one typed line: "Favours 180", "Cake from Sugar and Rye about 450", "DJ 500, paid 100"
     payers(S)       who can have paid: [{ id, name }], "Us" first
     withWho(S, who) everything that is with one supplier, added up
     givers(S)       who gives what, what of it is here, what is still to come and what they have paid. Together they give the budget. coming(S): only what is still to come. inTime(S): is it here when the bills are due
     ifMore(S, n)    what would be left over if it all cost n more
     lessOf(S, c)    how much less a cost that is done came to than they planned
     listOf(S)       the rows of the list: costs, and on a first visit the usual ones that are still waiting for a price: [{ c }, { usual: "Venue hire" }]
   and changes with plain names, for do1("name", ...): put, putMany, fillIn, noUsual, rename, supplier, detail, price, heads, eachIs, inAll, bill, paidIn, payNow, notPaid, payer, payDay, paySum, dropBill, cameTo, quote, unquote, pick, off, putBack, swap, people, setBudget, gives, weGive, moneyIn, moneyOut, hereIs, came, comesOn, callGiver, unhelp, setAside.
   Every change gives back what happened, and after \u0001 what to call it when it is undone. */
const plain = (t) => t, words = (t) => esc(t);
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const yearOf = (S) => +S.today.slice(0, 4); // over the payments of a month in another year its year stands too. A day has its own rule (isFar)
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
const toGo = (S) => !S.day ? "" : S.today > S.day ? "Married" : S.today === S.day ? "Today" : daysTo(S.today, S.day) === 1 ? "Tomorrow" : `${daysTo(S.today, S.day)} days to go`;
/* "Fri 24 July", "24 July", "24 Jul" */
const SHORT = (iso, S) => { const [y, m, d] = iso.split("-").map(Number); return `${d}\u00a0${MONTHS[m - 1].slice(0, 3)}${S && isFar(S, iso) ? "\u00a0" + y : ""}`; };
const onDate = (S, iso) => dayText(iso, S);
const withDay = (S, iso) => `${weekday(iso).slice(0, 3)}\u00a0${onDate(S, iso)}`;

/* ---------- figures ---------- */
const costsOf = (S) => S.costs;
/* dinner, and whatever else is paid for each person */
const isFood = (n) => /dinner|food|cater|meal|drinks|reception|lunch|buffet|canap|coffee|dessert|\bbar\b/i.test(n);
/* no price yet. Something can be paid on it all the same: then it counts for what its payments make, and says it has no price yet (open) */
const noPrice = (c) => c.state === "guess" ? c.amount == null && !c.head : c.state === "agreed" && !!c.open;
/* a price nobody has confirmed says "about". It can have payments and dates like any other (about) */
const isAbout = (c) => c.state === "guess" ? !noPrice(c) : c.state === "agreed" && !!c.about;
const toPay = (S) => [
  ...duePays(S).map((x) => ({ ...x, about: isAbout(x.c) && x.p.rest })),
  ...S.costs.filter((c) => c.state === "guess" && !noPrice(c) && costOf(S, c) > 0).map((c) => ({ c, p: null, amount: costOf(S, c), due: null, days: null, about: true })),
];
const sumOf = (S, f) => total(S.costs.filter(f), (c) => costOf(S, c));
/* what a payment is called comes from its place among the others, so it is always right: Deposit, Second payment, The rest. When there is only one it is all of it */
const NTH = ["", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
/* in the order they are due. What never had a day stands where it was paid. So a bill that is paid early keeps its place, and its name */
const inOrder = (c) => { const when = (p) => p.due || p.paid, done = paidPays(c).sort((a, b) => when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : a.paid < b.paid ? -1 : a.paid > b.paid ? 1 : 0), out = []; for (const p of inTurn(c)) { while (done.length && (!p.due || when(done[0]) <= p.due)) out.push(done.shift()); out.push(p); } return [...out, ...done]; };
const payLabel = (c, p) => { const all = inOrder(c), i = all.indexOf(p), ends = c.state === "agreed" && !c.open; return ends && all.length < 2 ? "All of it" : i < 1 ? "Deposit" : ends && i === all.length - 1 ? "The rest" : NTH[i] ? NTH[i] + " payment" : `Payment ${i + 1}`; };
const facts = (S) => {
  const t = totals(S), cost = t.planned, all = toPay(S), next = all.find((x) => x.due) || null, sum = (a) => total(a, (x) => x.amount), budget = budgetOf(S), spare = budget == null ? 0 : Math.max(0, budget - cost), aside = S.aside || 0, surprises = Math.min(aside, spare), come = coming(S, t.paid);
  return {
    budget, cost, paid: t.paid, toPay: cost - t.paid,
    aside, surprises, needed: aside - surprises, /* what they keep for surprises, what of it is there, and what the costs have grown into */ leftOver: budget == null ? null : spare - surprises, over: budget == null ? 0 : Math.max(0, cost - budget),
    toCome: sum(come), time: inTime(S, t.paid, come),
    costs: costsOf(S).length, noPrice: S.costs.filter(noPrice).length, guesses: sumOf(S, isAbout), guessCount: S.costs.filter(isAbout).length,
    next, dated: sum(all.filter((x) => x.due)), undated: sum(all.filter((x) => !x.due)), noDay: new Set(all.filter((x) => !x.due).map((x) => x.c.id)).size, late: all.filter((x) => x.due && x.days < 0),
    paidFor: S.costs.filter((c) => paidInFull(S, c) && !c.open).length, back: t.back, waits: listOf(S).filter((x) => x.usual || noPrice(x.c)).length /* how many still have no price */, allPaid: cost > 0 && cost === t.paid && !listOf(S).some((x) => x.usual || noPrice(x.c)),
  };
};
const rowOf = (S, c) => {
  const counts = costOf(S, c), price = noPrice(c) ? null : counts, paid = c.state === "cancelled" ? keptOf(c) : paidOut(c), /* what a cancelled supplier gives back was never spent */ due = c.state === "agreed" ? inTurn(c).filter((q) => payAmount(S, c, q) > 0) : [], p = due.find((q) => q.due) || due[0] || null, g = S.guests;
  return {
    id: c.id, name: c.name, usual: c.usual || "", who: c.who || "", price, counts, about: isAbout(c), noPrice: price == null, paid, toPay: price == null ? counts - paid || null : price - paid, done: paidInFull(S, c) && !c.open, off: c.state === "cancelled",
    next: p ? { p, id: p.id, label: payLabel(c, p), amount: payAmount(S, c, p), about: isAbout(c) && p.rest, due: p.due, days: p.due ? daysTo(S.today, p.due) : null } : null,
    phone: c.phone || "", email: c.email || "", note: c.note || "", kept: keptOf(c), back: backOf(c),
    pays: inOrder(c).map((q) => ({ p: q, id: q.id, rest: !!q.rest && !q.paid, label: payLabel(c, q), amount: payAmount(S, c, q), about: isAbout(c) && q.rest && !q.paid, due: q.due, paid: q.paid, by: q.paid ? q.parts.map((x) => payerName(S, x.from)).join(" and ") : "" })), plan: c.guess ?? null, less: lessOf(S, c), cameTo: cameTo(S, c),
    quotes: isAbout(c) || noPrice(c) ? c.quotes : [], others: c.state === "agreed" && !isAbout(c) && !c.open ? c.quotes.filter((q) => q.who !== c.who) : [], /* quotes to choose from, and the ones that were not chosen */ each: !c.head && c.each || null, head: c.head ? { ...c.head, adults: plates(g).adults, children: plates(g).children, waiting: listed(g) ? g.adultsWaiting + g.childrenWaiting : 0, yes: listed(g) ? g.adults + g.children : 0, yesSum: listed(g) ? headPrice(c.head, g.adults, g.children) : 0 } : null,
  };
};
const payerName = (S, id) => { const p = personBy(S, id); return !p ? "" : mine(S, p) ? "Us" : p.name; };
const payers = (S) => [{ id: S.people.find((p) => mine(S, p))?.id ?? "us", name: "Us" }, ...S.people.filter((p) => !mine(S, p)).map((p) => ({ id: p.id, name: p.name }))];

/* the same supplier for two things: "The Orchard", "the orchard " and "Orchard" are one */
const whoKey = (t) => (t || "").trim().toLowerCase().replace(/^the\s+/, "").replace(/\s+/g, " "), sameWho = (a, b) => !!whoKey(a) && whoKey(a) === whoKey(b);
/* the same people, written another way: "Wildstem", or "Wild Stem Flowers" */
const nearWho = (a, b) => {
  const [x, y] = [a, b].map((t) => whoKey(t).replace(/[^\p{L}\p{N}]/gu, "")).sort((p, q) => p.length - q.length); if (!x) return false; if (y.includes(x)) return true; if (x.length < 5 || y.length - x.length > 2) return false;
  let row = Array.from({ length: y.length + 1 }, (_, i) => i); for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); row = next; } return row.at(-1) < 3;
};
const withWho = (S, who) => { const cs = S.costs.filter((c) => sameWho(c.who, who)), rows = cs.map((c) => rowOf(S, c)); return { costs: cs, price: total(rows, (r) => r.counts), paid: total(rows, (r) => r.paid), toPay: total(rows, (r) => r.toPay || 0) }; };
const twinOf = (S, name) => { const k = (name || "").trim().toLowerCase(); return k ? S.costs.find((c) => c.state !== "cancelled" && c.name.toLowerCase() === k) || null : null; }; // what was taken off is not on the list: another one is a new one
/* ---------- whose money it is, what of it is here, and what is still to come ---------- */
const byOne = (c, id) => total(paidPays(c), (p) => total(p.parts.filter((x) => x.from === id), (x) => x.amount)) - total((c.backTo || []).filter((x) => x.from === id), (x) => x.amount), paidBy = (S, id) => total(S.costs, (c) => byOne(c, id));
/* the others give what they said, and never less than they have paid. The couple's own money is whatever nobody else gives. So all of it together is the budget, always */
const givesOf = (S, p) => Math.max(p.promised || 0, paidBy(S, p.id)), othersGive = (S) => total(S.people.slice(1), (p) => givesOf(S, p));
const budgetOf = (S) => S.budget == null ? null : Math.max(S.budget, othersGive(S)), ownOf = (S) => S.budget == null ? null : budgetOf(S) - othersGive(S);
const byDay = (a, b) => (a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : 0, openOf = (p) => p.gifts.filter((g) => !g.on).sort(byDay), eat = (l, n) => { for (const x of l) { if (n <= 0) break; const k = Math.min(n, x.amount); x.amount -= k; n -= k; } };
/* what is still to come, the nearest day first: [{ id, who, due, amount }]. All the rest is here. A payment leaves it alone as long as what is here is enough. Is it not, then it must have come after all, the nearest day first.
   That is worked out each time, and what they said stays as it is: so a payment that is taken back gives it back */
const coming = (S, paid = totals(S).paid) => {
  if (S.budget == null) return []; const sum = (l) => total(l, (x) => x.amount);
  const out = S.people.flatMap((p, i) => { const l = openOf(p).map((g) => ({ id: g.id, who: p.id, due: g.due || null, amount: g.amount })); if (i) eat(l, sum(l) - (givesOf(S, p) - paidBy(S, p.id))); else eat([...l].reverse(), sum(l) - ownOf(S)); return l; }).sort(byDay);
  eat(out, paid - (budgetOf(S) - sum(out))); return out.filter((x) => x.amount > 0);
};
/* one line for each: us, and the others. gives = here + toCome. What the two of them have paid is what nobody else has: it says so until somebody says otherwise, so it can be more than their own money */
const givers = (S, paid = totals(S).paid, come = coming(S, paid)) => {
  const one = (id, name, gives, by) => { const l = come.filter((x) => x.who === id), n = total(l, (x) => x.amount); return { id, name, gives, paid: by, come: l, toCome: n, here: gives == null ? null : gives - n }; }, others = S.people.slice(1).map((p) => one(p.id, p.name, givesOf(S, p), paidBy(S, p.id)));
  return { us: one(S.people[0]?.id ?? "us", "", ownOf(S), paid - total(others, (x) => x.paid)), others, gives: budgetOf(S), paid };
};
const giverIs = (S, id) => { const g = givers(S); return g.others.find((x) => x.id === id) || g.us; };
/* what of somebody's money is here and not spent yet. The rest of what is here can't be taken out, or still be to come */
const unspent = (S, id) => { const g = givers(S), x = g.others.find((y) => y.id === id) || g.us, here = (x.here || 0) - (x.paid <= x.here ? x.paid : 0); return Math.max(0, Math.min(here, (g.us.here || 0) + total(g.others, (y) => y.here) - g.paid)); };
/* what somebody has paid for, by name, in the order of the list */
const paidFor = (S, id) => { const them = S.people.slice(1); return S.costs.filter((c) => (them.some((p) => p.id === id) ? byOne(c, id) : (c.state === "cancelled" ? keptOf(c) : paidOut(c)) - total(them, (p) => byOne(c, p.id))) > 0).map((c) => c.name); };
/* is the money here when the bills are due? Only a question while something is still to come. From today, day by day: what is here, less what is paid, and on its day what is to come, before the bills of that day. A bill whose day has passed is paid today, and money whose day has passed doesn't count until it is here.
     short   the first day on which a bill can't be paid that could be if all of it were here: { on, by, bills, pay, have }. Only what is missing because of the day. What it all costs more than the budget is said elsewhere. Money with no day counts as if it came in time (most), so it never makes this
     needs   { id: day }: the first day that can't do without it, for money with no day, or whose day has passed */
const inTime = (S, paid = totals(S).paid, come = coming(S, paid)) => {
  if (!come.length) return null; const sum = (a) => total(a, (x) => x.amount), all = budgetOf(S) - paid, here = all - sum(come), bills = duePays(S).filter((x) => x.due).map((x) => ({ c: x.c, p: x.p, amount: x.amount, on: x.due < S.today ? S.today : x.due })), days = [...new Set(bills.map((x) => x.on))];
  const off = (d) => sum(bills.filter((x) => x.on <= d)), by = (d) => sum(come.filter((x) => x.due && x.due >= S.today && x.due <= d)), gap = (d, more) => Math.max(0, off(d) - here - by(d) - more) - Math.max(0, off(d) - all);
  const open = sum(come.filter((x) => !x.due)), on = days.find((d) => gap(d, open) > 0), its = bills.filter((x) => x.on === on), needs = {}; let sure = 0;
  for (const x of [...come.filter((x) => x.due && x.due < S.today), ...come.filter((x) => !x.due)]) { const d = days.find((d) => gap(d, sure) > 0); if (d) needs[x.id] = d; sure += x.amount; }
  return { dated: bills.length, noDay: come.some((x) => !x.due), needs, short: on ? { on, by: gap(on, open), bills: its, pay: sum(its), have: Math.max(0, here + open + by(on) - off(on) + sum(its)), most: open > 0 } : null };
};
/* the same in one sentence, for behind a day that was changed. Nothing when it all costs more than the budget, or when something else has no day yet: then nobody can say */
const soInTime = (S) => { const f = facts(S), t = f.time; return !t || f.over || t.noDay || !t.dated ? "" : t.short ? ` You are ${eur(S, t.short.by)} short ${t.short.on === S.today ? "today" : `on ${onDate(S, t.short.on)}`}.` : " Your money is here before every bill is due."; };
/* what would be left over if it all cost n more, how much that takes of what is kept for surprises, and by how much it would be over the budget */
const ifMore = (S, n) => { const f = facts(S), room = f.budget - f.cost - n, kept = Math.max(0, Math.min(f.aside, room)); return { left: Math.max(0, room - kept), takes: Math.max(0, f.surprises - kept), over: Math.max(0, -room) }; };
/* a cost that is done, and came to less than they planned: how much less. Under 10 it is nothing to talk about */
const lessOf = (S, c) => { const n = c.guess != null && paidInFull(S, c) && !c.open ? c.guess - costOf(S, c) : 0; return n >= 1000 ? n : 0; };
/* the one that is done now and wasn't before, for less than they planned */
const lessThen = (S) => new Map(S.costs.filter((c) => c.state !== "cancelled").map((c) => [c.id, lessOf(S, c)])), newlyLess = (had, S) => S.costs.find((c) => had.get(c.id) === 0 && lessOf(S, c)) || null;
/* one bill is open, and it is what is left of one that was paid with less than it asked: then that may have been all of it. What has been paid, or null */
const cameTo = (S, c) => { const open = c.state === "agreed" && !c.open ? openPays(c).filter((p) => payAmount(S, c, p) > 0) : []; return open.length === 1 && paidPays(c).some((p) => p.off === open[0].id) ? paidOut(c) : null; };
/* a first visit: the usual costs stand there and wait for a price. They are in no sum and on no paper until they have one */
const USUAL = ["Venue hire", "Dinner and drinks", "Photography", "Music", "Flowers", "Outfits", "Rings", "Cake", "Hair and make-up", "Invitations", "Ceremony", "Transport"];
/* what else they may call it: "Venue 4500" is the price of the line that waits for it, and no thirteenth cost */
const ALSO = { venue: "Venue hire", photographer: "Photography" }, asUsual = (name) => { const k = (name || "").trim().toLowerCase(); return USUAL.find((n) => n.toLowerCase() === k) || (Object.hasOwn(ALSO, k) ? ALSO[k] : undefined); };
const usualAt = (c) => USUAL.indexOf(asUsual(c.usual || c.name));
const listOf = (S) => {
  if (!S.usual) return S.costs.map((c) => ({ c })); const have = new Set([...S.costs, ...(S.gone || []).map((g) => g.c)].map(usualAt)), out = []; /* what they took off the list doesn't wait there again */ let k = 0; const wait = (to) => { for (; k < to; k++) if (!have.has(k)) out.push({ usual: USUAL[k] }); };
  for (const c of S.costs) { const i = usualAt(c); wait(i < 0 ? USUAL.length : i); out.push({ c }); if (i >= k) k = i + 1; } wait(USUAL.length); return out;
};

/* ---------- one typed line ---------- */
/* { name, amount, about, who, paid }, or null while there is nothing to read. The price is the figure with a sign, the one after "about" or "for", or the one the line ends with.
   "Table 12 flowers" has no price in it, and "Table 12 flowers 300" costs 300 */
const readCost = (text) => {
  let t = String(text).replace(/\s+/g, " ").trim(), paid = 0, about = false, amount = null, who = ""; if (!t) return null;
  const COIN = "(?:[€£]|(?:\\b(?:US|AU?|CA?|NZ))?\\$|\\b(?:EUR|GBP|USD|AUD|CAD|NZD|CHF|SEK|kr))", N = `(?:${COIN}\\s?)?\\d[\\d.,]*\\s?(?:k\\b)?(?:\\s?(?:euros?|eur|quid|pounds?|gbp|dollars?|usd|aud|cad|nzd|francs?|chf|kronor|sek|kr)\\b)?`, take = (re, f) => { const m = t.match(re); if (m) { const n = readMoney(m[1].replace(/[.,]$/, "")); if (n != null && f(n) !== false) t = (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(); } return m; };
  take(new RegExp(`[,;]?\\s*\\bpaid\\s+(?:a\\s+)?(?:deposit\\s+)?(?:of\\s+)?(${N})(?:\\s+deposit)?`, "i"), (n) => { paid = n; }) || take(new RegExp(`[,;]?\\s*(${N})\\s*(?:deposit\\s+)?(?:already\\s+)?paid\\b`, "i"), (n) => { paid = n; });
  if (paid) t = t.replace(/\s(with|and|of which|,)$/i, "");
  /* "Evening food 12 a head". Only "each" can also be for each invitation, so that counts for food alone */
  let each = false; const per = t.match(new RegExp(`(?:^|[\\s,;:])(?:(?:for|at)\\s+)?(${N})\\s*(?:each|a\\s?head|p\\.?p\\.?|(?:per|a|for each|for every|each)\\s?(?:person|head|guest|plate|adult))\\s*$`, "i"));
  if (per && (!/each$/i.test(t) || isFood(t))) { const n = readMoney(per[1]); if (n) { amount = n; each = true; t = t.slice(0, per.index).trim(); } }
  const guess = "(?:about|around|roughly|maybe|circa|approx\\.?|~)\\s*";
  if (!each && (!take(new RegExp(`(?:^|[\\s,;:])(?:for\\s+)?${guess}(${N})`, "i"), (n) => { amount = n; about = true; }) || amount == null))
    for (const re of [new RegExp(`[,;:]?\\s*(?:\\b(?:for|at)\\s+)?(${COIN}\\s?\\d[\\d.,]*\\s?(?:k\\b)?)`, "i"), new RegExp(`[,;:]?\\s*(?:\\b(?:for|at)\\s+)?(${N})\\s*[.]?$`, "i"), new RegExp(`^(${N})\\s+(?:for|on)\\s+`, "i"), new RegExp(`,\\s*(${N})\\s*(?=,)`, "i"), new RegExp(`\\s(${N})\\s+(?=from |with |by )`, "i")]) { if (amount == null) take(re, (n) => { amount = n; }); }
  t = t.replace(/^[\s,;:]+|[\s,;:]+$/g, "").replace(/\s(with|and|for|at|of which)$/i, "");
  const from = t.match(/^(.+?)(?:\s*,\s*|\s+)(?:from|with|by)\s+(.+)$/i) || t.match(/^([^,]+),\s*(.+)$/); if (from) { t = from[1].trim().replace(/\s(for|at)$/i, ""); who = from[2].replace(/^[\s,;:]+|[\s,;:]+$/g, ""); }
  if (!t) return amount == null ? null : { name: "", amount, about, who, paid, each };
  return { name: t.charAt(0).toUpperCase() + t.slice(1), amount, about, who, paid, each };
};

/* what is typed over a price: "1280", "€1,280.50", "about 500", "+80", "-50", "1200+80". { amount, about }, or null when it is not a price. Empty: no price.
   about: true or false, or null when it stays what it was. "95 each", "95 a head" and "95 per person": each is true */
const readPrice = (text, was = null) => {
  const G = /^(?:about|around|roughly|maybe|circa|approx\.?|~)\s*/i; let t = String(text).replace(/[\s\u00a0]+/g, " ").trim(); if (!t) return { amount: null, about: false };
  const each = t.match(/^(.+?)\s*(?:each|a\s?head|p\.?p\.?|(?:per|a|for each|for every)\s?(?:person|head|guest|plate|adult))$/i); if (each) { const n = readMoney(each[1].replace(G, "")); return n ? { amount: n, about: G.test(t), each: true } : null; } const about = G.test(t); t = t.replace(G, "");
  const m = t.match(/^(.*?)\s*([+\u2212-])\s*([^+\u2212-]+)$/); if (!m) { const n = readMoney(t); return n == null ? null : { amount: n, about }; }
  const a = m[1] ? readMoney(m[1]) : was, b = readMoney(m[3]); if (a == null || b == null) return null; const n = m[2] === "+" ? a + b : a - b; return n < 0 || n > MAX ? null : { amount: n, about: about || (m[1] ? false : null) };
};

/* ---------- changes, in plain words ---------- */
/* a cost gets payments: what is not lined up yet becomes one payment with no date. It still says "about", or that it has no price yet, until somebody is sure */
const firm = (S, c, sure = false) => {
  if (c.state === "guess") { const q = c.quotes, un = noPrice(c), plan = c.guess; if (un) c.amount = 0; CHANGE.agree(S, c.id, { who: c.who, amount: c.amount, head: c.head }); c.quotes = q; delete c.fresh; if (un) { c.open = true; c.guess = plan ?? null; } else c.about = true; }
  if (sure) { delete c.about; delete c.open; }
};
/* what they planned for it: the first price that stood, or the last guess before it was certain. A price that is typed again at once, and is less than half of the first, was a slip and no plan */
const planned = (S, c, n, sure) => { if (c.guess == null || !sure || c.typed === S.rev && n * 2 < c.guess) c.guess = n; c.typed = S.rev + 1; };
const loose = (S, c) => { openPays(c).forEach((p) => unplan(S, p)); Object.assign(c, { state: "guess", guess: c.amount, pays: [] }); delete c.fresh; delete c.about; delete c.open; };
/* once it is all paid, what was paid is the price. And with no price and no payment left it is a name on the list again */
const tidy = (S, c) => { if (c.state !== "agreed") return; if (c.about && paidOut(c) && !leftOf(S, c)) delete c.about; if (c.open && !c.pays.length) { loose(S, c); c.amount = c.guess = null; } };
/* a price for each person, and nobody has said how many: it stands there as that (each), it is in no sum, and the cost has no price yet. As soon as the number is known it is a price (head) */
const multiply = (S, c) => { const g = plates(S.guests); if (!c.each || !(g.adults + g.children)) return; c.head = { ...c.each }; delete c.each; firm(S, c, true); inStep(S, c); c.guess ??= priceOf(S, c); };
const perOne = (S, h) => { const g = plates(S.guests); return `${eur(S, h.adult)} for each ${g.children ? "adult" : "person"}${g.children ? ` and ${eur(S, h.child)} for each child` : ""}`; };
/* somebody on the list by that name. "Joint account" and the like are the two of them */
const known = (S, name) => { const n = (name || "").trim().toLowerCase(); return !n ? null : S.people.find((p) => p.name.toLowerCase() === n) || (/\b(savings|accounts?|money)$/.test(n) && ownName(S, name) ? S.people[0] : null) || null; };
/* who it was: somebody there is, or a name that is typed */
const whoIs = (S, from, name) => { name = (name || "").trim(); if (!name) return from && personBy(S, from) ? from : null; ensurePeople(S); const had = known(S, name); if (had) return had.id; CHANGE.addPerson(S, { name }); return S.people.at(-1).id; };
/* what happened, what to call it when it is undone, and what is true again then */
/* a very long name gets dots in a sentence, so that the figure after it is still read */
const brief = (t) => { if (!t || t.length <= 30) return t; const s = t.slice(0, 28), i = s.lastIndexOf(" "); return (i > 9 ? s.slice(0, i) : s.slice(0, 27)).replace(/[\s,;:.\u2013-]+$/, "") + "\u2026"; }; // after a whole word: "band €1,20" was half an amount
/* does a name stand for more than one of them? "Finn's parents have paid", "Mara's mam has paid" */
const isMany = (t) => /(parents|folks|family and friends|friends|relations|brothers|sisters|cousins|aunts|uncles|colleagues)$|\s(and|&|\+)\s|^the\s.*s$/i.test((t || "").trim());
const say2 = (...a) => a.filter(Boolean).join("\u0001"), eur = (S, n) => fmt(n, S.cur);
/* room for a payment of this much in what is not paid yet. First from the part with no payment of its own. A new payment also takes from the latest one, as when a bill is split in two;
   a payment that is changed (but) leaves the others alone (alone). When all that is too little the price goes up: what they typed is what they were told */
const makeRoom = (S, c, amount, but = null, alone = !!but) => {
  if (c.open) { c.amount += amount; return ""; }
  const rest = openPays(c).find((p) => p.rest && p !== but), open = alone ? [] : openPays(c).filter((p) => !p.rest && p !== but).sort((a, b) => (a.due || "9") < (b.due || "9") ? 1 : -1); let need = amount - (rest ? payAmount(S, c, rest) : 0);
  for (const p of open) { if (need <= 0) break; const n = Math.min(need, p.amount); p.amount -= n; need -= n; if (!p.amount) { unplan(S, p); c.pays = c.pays.filter((q) => q !== p); } }
  if (need <= 0) return ""; const was = priceOf(S, c); c.head = null; c.amount = was + need; return `, so it costs ${eur(S, c.amount)} now, ${eur(S, need)} more`;
};
/* a bill that is paid with less than it asked (n less): that goes to the next one, and nobody is asked. Is there none, it stays as what is left, with its day, and that may be nothing after all (cameTo). It says where it went. gave: so that it can come back */
const passOn = (S, c, p, n) => {
  const l = inTurn(c), next = l[l.indexOf(p) + 1] || l.find((q) => q.rest && q !== p) /* what is left of the price is with that one by itself, also when its day is an earlier one */, by = (due) => due ? `, by ${onDate(S, due)}` : "";
  if (!next) { const due = p.typed ? null : p.due; c.pays.push({ id: newId("p"), label: "The rest", amount: 0, due, paid: null, parts: [], rest: true }); p.off = c.pays.at(-1).id; return `. ${isAbout(c) ? "About " : ""}${eur(S, n)} is still to pay${by(due)}`; }
  if (!next.rest) { next.amount += n; p.gave = { to: next.id, n: n + (p.gave?.to === next.id ? p.gave.n : 0) }; } return `. The other ${eur(S, n)} is with ${next.rest ? "the rest" : "the next payment"}${by(next.due)}`;
};
/* and it asks more again, up to n: what went to the next bill comes back first. How much that was */
const comeBack = (S, c, p, n = Infinity) => { const q = p.gave && c.pays.find((x) => x.id === p.gave.to && !x.paid && !x.rest), k = q ? Math.min(n, p.gave.n, q.amount) : 0; if (k) { q.amount -= k; p.gave.n -= k; } if (p.gave && (!q || !p.gave.n || n === Infinity)) delete p.gave; return k; };
const afterPay = (S, c, by) => c.open ? ". It has no price yet" : paidInFull(S, c) ? ". That is all of it" : `${by}${isAbout(c) ? by === ". " ? "About " : "about " : ""}${eur(S, leftOf(S, c))} still to pay`;
Object.assign(CHANGE, {
  put: (S, { name, amount = null, about = false, who = "", paid = 0, each = false }, id = null, there = false) => {
    if (!name?.trim()) return null; // a cost is called something
    if (S.usual && !there) { const n = asUsual(name); if (n && !S.costs.some((c) => usualAt(c) === USUAL.indexOf(n))) return CHANGE.fillIn(S, n, { amount, about, who, paid, each }, id ?? undefined); } /* it was waiting for its price */ id ??= newId("c");
    const per = each && amount ? { adult: amount, child: amount } : null; if (per) amount = null;
    CHANGE.addCost(S, { id, name, amount }); const c = costBy(S, id); c.who = who || null; if (amount != null) planned(S, c, amount, !about); if (amount != null && !about) firm(S, c, true); if (per) { c.each = per; multiply(S, c); } if (paid) CHANGE.paidIn(S, id, { amount: paid });
    const all = amount != null && paid >= amount; /* what is paid is the price, if it is more */
    return say2(`Added ${brief(name)}${per ? `, ${perOne(S, per)}` : amount == null ? ", with no price yet" : ` for ${about && !isAbout(c) || !about ? "" : "about "}${eur(S, all ? paid : amount)}`}${paid ? all ? ", all of it paid" : `, ${eur(S, paid)} ${amount == null ? "" : "of it "}paid` : ""}.`, `adding ${brief(name)}`);
  },
  /* a cost that is there already, typed in once more, with who it's with or what is paid: what the line says goes onto the one there is, in one step */
  again: (S, id, { amount = null, about = false, who = "", paid = 0 }) => {
    const c = costBy(S, id), had = noPrice(c) ? null : priceOf(S, c), was = isAbout(c), with1 = c.who || "", before = paidOut(c), said = []; if (c.state === "cancelled" || amount != null && amount < before) return null;
    if (amount != null) CHANGE.price(S, id, amount, about); who = (who || "").trim(); if (who && who.toLowerCase() !== with1.toLowerCase()) { c.who = who; said.push(`with ${brief(who)}${with1 ? `, not ${brief(with1)}` : ""}`); }
    if (paid) { CHANGE.paidIn(S, id, { amount: paid }); said.push(`${eur(S, paid)} ${before ? "more " : ""}paid`); }
    const now = noPrice(c) ? null : priceOf(S, c); if (now !== had || now != null && isAbout(c) !== was) said.unshift(`${isAbout(c) ? "about " : ""}${eur(S, now)}`);
    return said.length ? say2(`${brief(c.name)}: ${said.join(", ")}.`, `changing ${brief(c.name)}`, `${brief(c.name)}: as it was before.`) : null;
  },
  rename: (S, id, name) => { const c = costBy(S, id), was = c.name; if (!name.trim() || name.trim() === was) return null; c.name = name.trim(); return say2(`${brief(was)} is called ${brief(c.name)} now.`, `renaming ${brief(was)}`); },
  supplier: (S, id, who) => { const c = costBy(S, id), was = c.who || ""; who = who.trim(); if (who === was) return null; c.who = who || null; return who ? say2(`${brief(c.name)}: with ${brief(who)}${was ? ` now, not ${was}` : ""}.`, `putting ${brief(c.name)} with ${brief(who)}`, was && `${brief(c.name)}: with ${was} again.`) : say2(`${brief(c.name)}: not booked yet.`, `taking ${was} off ${brief(c.name)}`, `${brief(c.name)}: with ${was} again.`); },
  /* what they type is what it says: "480" is the price, "about 480" is a guess. about: null keeps what it was. No amount: no price yet, and what was paid stays paid */
  price: (S, id, amount, about = false) => {
    const c = costBy(S, id), had = noPrice(c) ? null : priceOf(S, c), was = isAbout(c), fixed = total(c.pays.filter((p) => p.paid || !p.rest), (p) => p.amount), dated = openPays(c).some((p) => p.due); if (c.state === "cancelled") return null; const back = had == null ? `${brief(c.name)}: no price again.` : `${brief(c.name)}: ${was ? "about " : ""}${eur(S, had)} again.`;
    if (amount == null) {
      if (had == null) return null; c.head = null; delete c.headWas; c.guess = null; if (!fixed) { loose(S, c); c.amount = c.guess = null; } else { firm(S, c); openPays(c).filter((p) => p.rest).forEach((p) => unplan(S, p)); c.pays = c.pays.filter((p) => p.paid || !p.rest); c.amount = fixed; c.open = true; delete c.about; }
      return say2(`${brief(c.name)}: no price now. It was ${was ? "about " : ""}${eur(S, had)}.`, `taking the price off ${brief(c.name)}`, back);
    }
    const want = about == null ? was : about; if (amount === had && want === was || amount < paidOut(c)) return null; /* it can't cost less than what has been paid: then that has to change first */ delete c.each; if (amount !== had) { c.head = null; delete c.headWas; c.amount = amount; for (const p of c.pays) delete p.off; } planned(S, c, amount, !want);
    if (c.state === "guess") { if (!want) firm(S, c, true); } else if (!want) { firm(S, c, true); inStep(S, c); } else if (fixed || dated) { delete c.open; c.about = true; inStep(S, c); tidy(S, c); } else loose(S, c);
    if (amount === had) return want ? say2(`${brief(c.name)}: ${eur(S, amount)} is still a guess.`, `calling ${brief(c.name)} a guess`, back) : say2(`${brief(c.name)}: ${eur(S, amount)} is settled, no longer a guess.`, `settling ${brief(c.name)}`, back);
    return say2(`${brief(c.name)}: ${want ? "about " : ""}${eur(S, amount)}${had == null ? "" : ` now, ${eur(S, Math.abs(amount - had))} ${amount > had ? "more" : "less"}`}.${had != null && was && !want ? " No longer a guess." : ""}`, `changing ${brief(c.name)} to ${eur(S, amount)}`, back);
  },
  /* a guess gets its day: what is to pay for it is one payment, with that day */
  dateIt: (S, id, day) => { const c = costBy(S, id); if (!day || c.state !== "guess" || noPrice(c)) return null; firm(S, c); inStep(S, c); const p = openPays(c).find((x) => x.rest) || openPays(c)[0]; if (!p) return null; p.due = day; return say2(`${brief(c.name)}: ${isAbout(c) ? "about " : ""}${eur(S, payAmount(S, c, p))} by ${onDate(S, day)}.`, `giving ${brief(c.name)} a date`, `${brief(c.name)}: no date again.`); },
  /* the price for each person. The sum follows the guest list by itself */
  heads: (S, id, adult, child, people = null) => {
    const c = costBy(S, id), was = priceOf(S, c), had = noPrice(c); if (people && !listed(S.guests)) S.guests.about = people; else people = null; const g = plates(S.guests); if (!people && c.head && c.head.adult === adult && c.head.child === child || !(g.adults + g.children) || headPrice({ adult, child }, g.adults, g.children) < paidOut(c)) return null; delete c.each; delete c.headWas; c.head = { adult, child }; for (const p of c.pays) delete p.off; firm(S, c, true); inStep(S, c); c.guess ??= priceOf(S, c); if (people) for (const x of S.costs) { multiply(S, x); if (x.head) inStep(S, x); }
    return say2(`${brief(c.name)}: ${perOne(S, c.head)}. That makes ${eur(S, priceOf(S, c))}${was && !had ? `, and it was ${eur(S, was)}` : ""}.`, `changing the price of ${brief(c.name)}`, had ? `${brief(c.name)}: no price again.` : `${brief(c.name)}: ${eur(S, was)} again.`);
  },
  /* the same, while nobody knows how many there are */
  eachIs: (S, id, adult, child = adult) => {
    const c = costBy(S, id), g = plates(S.guests), was = c.each, had = noPrice(c) ? null : priceOf(S, c), guess = isAbout(c); if (!adult || c.state === "cancelled" || g.adults + g.children || was && was.adult === adult && was.child === child) return null; const plan = c.guess; if (had != null) CHANGE.price(S, id, null); c.guess = plan; c.each = { adult, child }; delete c.headWas;
    return say2(`${brief(c.name)}: ${eur(S, adult)} for each person. How many are coming?`, `changing the price of ${brief(c.name)}`, `${brief(c.name)}: ${had != null ? `${guess ? "about " : ""}${eur(S, had)}` : was ? `${eur(S, was.adult)} for each person` : "no price"} again.`);
  },
  /* how many are coming, as long as Guests doesn't say. What is priced for each person follows */
  people: (S, n) => { if (!n || listed(S.guests) || n === S.guests.about) return null; const was = S.guests.about; S.guests.about = n; for (const c of S.costs) { multiply(S, c); if (c.head) inStep(S, c); } return say2(`${n} people${was ? ` now, not ${was}` : ""}.`, "changing how many are coming"); },
  /* a payment that is still to be made */
  bill: (S, id, { label = "Payment", amount, due = null }) => {
    const c = costBy(S, id); if (!amount || c.state === "cancelled") return null; firm(S, c);
    const more = makeRoom(S, c, amount); CHANGE.addPay(S, id, { label, amount, due }); return say2(`${brief(c.name)}: ${eur(S, amount)} to pay${due ? ` by ${onDate(S, due)}` : ""}${more}.`, `adding a payment for ${brief(c.name)}`);
  },
  /* a payment that has been made already, by whoever made it. More than the price: it counts in full */
  paidIn: (S, id, { amount, on = S.today, from = null, name = "", label = null }) => {
    const c = costBy(S, id); if (!amount || c.state === "cancelled") return null; ensurePeople(S); firm(S, c); if (on > S.today) on = S.today; from = whoIs(S, from, name) || payers(S)[0].id; /* by the two of them, until they say otherwise */
    const first = !paidOut(c), had = new Set(c.pays.map((p) => p.id)), open = inTurn(c), same = open.find((p) => payAmount(S, c, p) === amount);
    /* it goes to the bill that is next. More than that bill asks: it closes that one, and the difference comes off the rest. Less: it closes that one as well, and the difference goes to the next. Only less than half of it is a part, and then what is left of it stays to be paid by the same day */
    let p = same, more = ""; const bill = !p && !c.open && open.find((q) => !q.rest && q.due), rest = !p && !bill && !c.open && open.find((q) => q.rest), most = rest && amount * 2 >= payAmount(S, c, rest) && amount < payAmount(S, c, rest);
    if (bill && amount * 2 >= bill.amount) { p = bill; p.asked = p.amount; more = amount > p.amount ? makeRoom(S, c, amount - p.amount, p, false) : passOn(S, c, p, p.amount - amount); p.amount = amount; } else if (bill) { more = `. The other ${eur(S, bill.amount - amount)} is still to pay by ${onDate(S, bill.due)}`; bill.amount -= amount; }
    if (!p) { if (c.open) c.amount += amount; CHANGE.addPay(S, id, { label: label || (first ? "Deposit" : "Payment"), amount, due: on }); p = c.pays.find((x) => !had.has(x.id) && !x.paid) || inTurn(c)[0]; }
    if (!p) { p = { id: newId("p"), label: label || "Payment", amount, due: on, paid: null, parts: [], rest: false }; c.pays.push(p); } if (!had.has(p.id)) p.typed = true; /* it is only there because it was paid */ if (most) p.off = rest.id;
    CHANGE.pay(S, p.id, { amount, on, from, part: true }); if (paidOut(c) > priceOf(S, c)) { c.head = null; c.amount = paidOut(c); inStep(S, c); } tidy(S, c);
    const by = from && !mine(S, personBy(S, from)) ? ` by ${brief(personBy(S, from).name)}` : ""; if (most && p.off && leftOf(S, c)) more = `. ${isAbout(c) ? "About " : ""}${eur(S, leftOf(S, c))} is still to pay${rest.due ? `, by ${onDate(S, rest.due)}` : ""}`; return say2(`${brief(c.name)}: ${eur(S, amount)} paid${by}${more || afterPay(S, c, ". ")}.`, `the ${eur(S, amount)} for ${brief(c.name)}`, `${brief(c.name)}: no ${eur(S, amount)} paid.`);
  },
  payNow: (S, pid, on = S.today) => { const { c, p } = payBy(S, pid), n = payAmount(S, c, p); if (p.paid || !n) return null; ensurePeople(S); CHANGE.pay(S, pid, { on, from: payers(S)[0].id, part: true }); /* by the two of them, until they say otherwise */ tidy(S, c); return say2(`${brief(c.name)}: ${eur(S, n)} paid${afterPay(S, c, ". ")}.`, `the ${eur(S, n)} for ${brief(c.name)}`, `${brief(c.name)}: the ${eur(S, n)} is still to pay.`); },
  /* not paid after all. A line that is only there because somebody said it was paid goes with it, and a bill asks again what it asked */
  notPaid: (S, pid) => { const { c, p } = payBy(S, pid), n = p.amount; if (!p.paid || c.state === "cancelled") return null; CHANGE.unpay(S, pid); if (p.typed) { comeBack(S, c, p); if (c.open) c.amount -= n; if (payBy(S, pid)) CHANGE.dropPay(S, pid); tidy(S, c); return say2(`${brief(c.name)}: no ${eur(S, n)} paid after all.`, `taking out the ${eur(S, n)} for ${brief(c.name)}`, `${brief(c.name)}: the ${eur(S, n)} is paid.`); } if (p.asked) { comeBack(S, c, p); p.amount = p.asked; p.rest = false; delete p.asked; delete p.off; if (!c.pays.includes(p)) c.pays.push(p); inStep(S, c); } return say2(`${brief(c.name)}: the ${eur(S, n)} is still to pay.`, `taking back the ${eur(S, n)} for ${brief(c.name)}`, `${brief(c.name)}: the ${eur(S, n)} is paid.`); },
  /* paid after all: the cost as it stood before the tick was taken off (was), with its day and whose money it was. Only for right after that, while nothing else has changed */
  paidAgain: (S, id, was, pid) => {
    const i = S.costs.findIndex((x) => x.id === id), p = was?.pays.find((x) => x.id === pid); if (i < 0 || !p?.paid || S.costs[i].state === "cancelled" || payBy(S, pid)?.p.paid) return null; S.costs[i] = clone(was); const by = p.parts.map((x) => personBy(S, x.from)).filter((x) => x && !mine(S, x)).map((x) => brief(x.name));
    return say2(`${brief(was.name)}: ${eur(S, p.amount)} paid on ${onDate(S, p.paid)}${by.length ? ` by ${list(by)}` : ""}, as before.`, `the ${eur(S, p.amount)} for ${brief(was.name)}`, `${brief(was.name)}: the ${eur(S, p.amount)} is not paid.`);
  },
  /* who paid it. Who is going to pay is nothing they are asked */
  payer: (S, pid, id, name = "") => {
    const { c, p } = payBy(S, pid), had = known(S, name) || !(name || "").trim() && (personBy(S, id) || S.people[0]); if (!p.paid || c.state === "cancelled" || had && p.parts.length === 1 && p.parts[0].from === had.id) return null; const who = personBy(S, whoIs(S, id, name)) || S.people[0];
    CHANGE.from(S, pid, who.id); return say2(`${brief(c.name)}: ${mine(S, who) ? "you" : brief(who.name)} paid the ${eur(S, p.amount)}.`, `saying who paid for ${brief(c.name)}`);
  },
  /* the day it is due, or the day it was paid */
  payDay: (S, pid, day) => {
    const { c, p } = payBy(S, pid), was = p.paid || p.due; if (day === was) return null; if (p.paid) { if (!day || day > S.today) return null; CHANGE.editPaid(S, pid, { on: day }); return say2(`${brief(c.name)}: ${eur(S, p.amount)} paid on ${onDate(S, day)}, not ${onDate(S, was)}.`, `changing the day ${brief(c.name)} was paid`); }
    CHANGE.editPay(S, pid, { due: day || null }); return day ? say2(`${brief(c.name)}: ${eur(S, payAmount(S, c, p))} by ${onDate(S, day)}${was ? `, not ${onDate(S, was)}` : ""}.`, `moving ${brief(c.name)} to ${onDate(S, day)}`, was ? `${brief(c.name)}: by ${onDate(S, was)} again.` : `${brief(c.name)}: no date again.`) : say2(`${brief(c.name)}: no date for the ${eur(S, payAmount(S, c, p))} now.`, `taking the date off ${brief(c.name)}`, `${brief(c.name)}: by ${onDate(S, was)} again.`);
  },
  /* another amount. Less: the difference goes to the next bill, paid or not. More: it comes back from there first */
  paySum: (S, pid, amount) => { const { c, p } = payBy(S, pid), was = payAmount(S, c, p); if (!amount || amount === was || c.state === "cancelled") return null; let more = "";
    if (c.open) c.amount += amount - was; else if (amount < was) more = passOn(S, c, p, was - amount); else { const back = comeBack(S, c, p, amount - was); if (!p.paid && was + back < amount) more = makeRoom(S, c, amount - was - back, p); }
    if (p.paid) { CHANGE.editPaid(S, pid, { amount }); if (paidOut(c) > priceOf(S, c)) { c.head = null; c.amount = paidOut(c); inStep(S, c); more = `, so it costs ${eur(S, c.amount)} now`; } } else { p.rest = false; p.amount = amount; inStep(S, c); } tidy(S, c);
    return say2(`${brief(c.name)}: that payment is ${eur(S, amount)} now, not ${eur(S, was)}${more}.`, `changing a payment for ${brief(c.name)}`); },
  /* less was paid than it said, and that was all of it */
  cameTo: (S, id) => { const c = costBy(S, id), n = cameTo(S, c), had = priceOf(S, c), was = isAbout(c); if (n == null) return null; c.head = null; c.amount = n; openPays(c).forEach((p) => unplan(S, p)); c.pays = paidPays(c); for (const p of c.pays) delete p.off; delete c.about; inStep(S, c); return say2(`${brief(c.name)} came to ${eur(S, n)} in all.`, `saying what ${brief(c.name)} came to`, `${brief(c.name)}: ${was ? "about " : ""}${eur(S, had)} again.`); },
  /* what it was goes to the last payment, so that one is said, with its day */
  dropBill: (S, pid) => { const { c, p } = payBy(S, pid), n = payAmount(S, c, p), had = new Map(c.pays.map((x) => [x.id, payAmount(S, c, x)])); if (c.state === "cancelled") return null; if (c.open) c.amount -= n; CHANGE.dropPay(S, pid); tidy(S, c); const more = c.pays.find((x) => !x.paid && x.due && had.has(x.id) && payAmount(S, c, x) > had.get(x.id)); return say2(`${brief(c.name)}: the payment of ${eur(S, n)} is gone.${more ? ` ${eur(S, payAmount(S, c, more))} to pay by ${onDate(S, more.due)}.` : leftOf(S, c) ? ` ${eur(S, leftOf(S, c))} still to pay.` : ""}`, `removing a payment for ${brief(c.name)}`); },
  pick: (S, id, qid) => { const c = costBy(S, id), q = c.quotes.find((x) => x.id === qid), all = c.quotes; if (!q || c.state === "cancelled" || c.state === "agreed" && c.who === q.who && priceOf(S, c) === q.amount && !c.about && !c.open) return null; delete c.each; delete c.headWas; if (c.state === "guess") { CHANGE.choose(S, id, qid); c.quotes = all; delete c.fresh; } else { Object.assign(c, { who: q.who, amount: q.amount, head: null }); firm(S, c, true); inStep(S, c); } /* what was paid stays paid */ c.guess ??= q.amount; return say2(`${brief(c.name)}: ${brief(q.who)}, for ${eur(S, q.amount)}.`, `choosing ${brief(q.who)}`); },
  /* another quote. Was there a price already, and nothing paid, then that is the first quote, and the sum keeps it until they choose */
  quote: (S, id, { who, amount }) => {
    const c = costBy(S, id), told = say2(`${brief(c.name)}: ${brief(who)} would cost ${eur(S, amount)}.`, `adding the quote from ${brief(who)}`); if (c.state === "cancelled") return null; if (c.state === "agreed" && paidOut(c)) { CHANGE.addQuote(S, id, { who, amount }); return told; } const had = noPrice(c) ? null : priceOf(S, c);
    if (c.state === "agreed" && !c.about && !c.open) { if (c.who && !c.quotes.some((q) => sameWho(q.who, c.who))) CHANGE.addQuote(S, id, { who: c.who, amount: had }); c.head = null; c.amount = c.guess = had; /* not certain any more, so it is what they plan now */ c.who = null; if (openPays(c).some((p) => p.due)) { c.about = true; inStep(S, c); } else loose(S, c); }
    CHANGE.addQuote(S, id, { who, amount }); return told;
  },
  /* somebody else does it, and something has been paid to the one before. What of that doesn't come back (kept) stands in a row of its own, so that what it costs and what is paid still add up */
  swap: (S, id, { who, amount = null, kept = 0 }) => {
    const c = costBy(S, id), old = c.who, paid = paidPays(c); if (c.state !== "agreed" || !paid.length || !who.trim() || sameWho(who, old)) return null; kept = Math.min(kept, paidOut(c));
    if (kept) { const d = { ...clone(c), id: newId("c"), pays: clone(paid), quotes: [], head: null, amount: paidOut(c) }; for (const k of ["about", "open", "usual", "each"]) delete d[k]; S.costs.splice(S.costs.indexOf(c) + 1, 0, d); c.pays = c.pays.filter((p) => !p.paid); CHANGE.cancel(S, d.id, kept); }
    else for (const { id: pid } of clone(paid)) { if (payBy(S, pid)) CHANGE.unpay(S, pid); if (payBy(S, pid)) CHANGE.dropPay(S, pid); }
    if (c.open) c.amount = total(c.pays, (p) => p.amount); if (amount != null) { c.head = null; c.amount = amount; c.guess ??= amount; delete c.about; delete c.open; delete c.each; delete c.headWas; } c.who = who.trim(); inStep(S, c); tidy(S, c);
    return say2(`${brief(c.name)}: with ${brief(c.who)} now.${kept ? ` ${old || "They"} keep${old ? "s" : ""} ${eur(S, kept)}.` : ` The ${eur(S, total(paid, (p) => p.amount))} comes back.`}`, `putting ${brief(c.name)} with ${brief(c.who)}`, `${brief(c.name)}: with ${old || "nobody"} again.`);
  },
  unquote: (S, id, qid) => { const c = costBy(S, id), q = c.quotes.find((x) => x.id === qid); if (!q) return null; CHANGE.dropQuote(S, id, qid); return say2(`${brief(c.name)}: the quote from ${brief(q.who)} is gone.`, `removing the quote from ${brief(q.who)}`); },
  /* off the list, and kept for when they want it back. Is something paid already, then it has to be said how much of that they don't get back (kept). When that is something, the cost stays, for that much */
  off: (S, id, kept = null) => {
    const c = costBy(S, id), n = costOf(S, c), paid = paidOut(c), they = c.who || "They"; if (c.state === "cancelled" || paid && kept == null) return null;
    if (paid && kept > 0) { CHANGE.cancel(S, id, kept); const back = backOf(c); return say2(`${brief(c.name)}: off the list. ${they} keep${c.who ? "s" : ""} ${eur(S, keptOf(c))}${back ? `, ${eur(S, back)} comes back` : ""}.`, `taking ${brief(c.name)} off the list`, `${brief(c.name)}: back on the list.`); }
    const at = S.costs.indexOf(c), was = clone(c); CHANGE.remove(S, id); S.gone = [...(S.gone || []), { at, c: was }]; return say2(`${brief(c.name)}: off the list${n ? `, ${eur(S, n)} less` : ""}. ${paid ? `${eur(S, paid)} comes back.` : "It's at the bottom, if you want it back."}`, `taking ${brief(c.name)} off the list`, `${brief(c.name)}: back on the list.`);
  },
  putBack: (S, id) => {
    let c = costBy(S, id); if (c) { if (c.state !== "cancelled") return null; CHANGE.uncancel(S, id); } else { const x = (S.gone || []).find((g) => g.c.id === id); if (!x) return null; c = clone(x.c); S.gone = S.gone.filter((g) => g !== x); S.costs.splice(Math.min(x.at, S.costs.length), 0, c); multiply(S, c); }
    ensurePeople(S); for (const p of c.pays) { p.parts = p.parts.map((x) => personBy(S, x.from) ? x : { ...x, from: S.people[0].id }); if (p.plan && !p.plan.every((x) => personBy(S, x.from))) delete p.plan; } if (c.by && !personBy(S, c.by)) delete c.by;
    inStep(S, c); for (const p of paidPays(c)) for (const x of p.parts) { const q = personBy(S, x.from), had = q.gifts.some((g) => g.direct === p.id); /* its money is there from the first time. Has something else used that since, then what comes in now is for that, and not for this payment a second time */ if (topUp(S, q.id, p.paid, p.id) && had) { const g = q.gifts.at(-1); delete g.direct; delete g.took; } } return say2(`${brief(c.name)}: back on the list${costOf(S, c) ? `, for ${isAbout(c) ? "about " : ""}${eur(S, costOf(S, c))}` : ""}.`, `putting ${brief(c.name)} back`, `${brief(c.name)}: off the list again.`);
  },
  putMany: (S, rows) => { const had = S.costs.length; for (const r of rows) CHANGE.put(S, r); const n = S.costs.length - had, sum = total(S.costs.slice(had), (c) => costOf(S, c)); if (!n) return null; return say2(`Added ${n} costs${sum ? `, ${eur(S, sum)} together` : ""}.`, `adding ${n} costs`); },
  fillIn: (S, name, o, id = bothId(S, "c", name)) => { CHANGE.put(S, { ...o, name }, id, true); const c = S.costs.pop(); c.usual = name; if (name === USUAL[0] && S.place && !c.who) c.who = S.place; /* where they get married is known already */ const i = USUAL.indexOf(name), at = S.costs.findIndex((x) => { const k = usualAt(x); return k < 0 || k > i; }); S.costs.splice(at < 0 ? S.costs.length : at, 0, c); return say2(`${brief(name)}: ${c.each ? `${eur(S, c.each.adult)} for each person. How many are coming?` : c.head ? `${perOne(S, c.head)}. That makes ${eur(S, priceOf(S, c))}` : noPrice(c) ? "no price yet" : (isAbout(c) ? "about " : "") + eur(S, priceOf(S, c))}${o.paid ? `, ${eur(S, o.paid)} of it paid` : ""}${c.each ? "" : "."}`, `the price for ${brief(name)}`, `${brief(name)}: no price again.`); },
  noUsual: (S) => { if (!S.usual) return null; delete S.usual; return say2("The empty ones are gone.", "taking the empty ones away", "The empty ones are back."); },
  /* how to reach them, and what they want to remember */
  detail: (S, id, key, text) => { const c = costBy(S, id), was = c[key] || "", it = { phone: "phone number", email: "email address", note: "note" }[key]; text = text.trim(); if (text === was) return null; c[key] = text || null; return say2(`${brief(c.name)}: the ${it} is ${!text ? "gone" : key === "note" ? was ? "changed" : "saved" : `${brief(text)}${was ? " now" : ""}`}.`, `changing the ${it} for ${brief(c.name)}`); },
  /* no longer for each person: the sum as it is now, whoever comes. Was more than that paid, before some of them couldn't come, then it is what was paid. What it was for each person is kept (headWas), until another price is typed */
  inAll: (S, id) => { const c = costBy(S, id); if (c.each) { const n = c.each.adult; c.headWas = c.each; delete c.each; return say2(`${brief(c.name)}: one price for all of it.`, `making ${brief(c.name)} one price`, `${brief(c.name)}: ${eur(S, n)} for each person again.`); } if (!c.head) return null; c.amount = costOf(S, c); c.headWas = c.head; c.head = null; inStep(S, c); return say2(`${brief(c.name)}: ${eur(S, c.amount)} in all, whoever comes.`, `making ${brief(c.name)} one price`, `${brief(c.name)}: for each person again.`); },
  /* and for each person again, as it was. The sum is made anew, because the guest list may have changed since */
  perAgain: (S, id) => {
    const c = costBy(S, id), h = c.headWas, g = plates(S.guests); if (!h || c.head || c.each || c.state === "cancelled") return null; const back = `${brief(c.name)}: one price for all of it again.`;
    if (!(g.adults + g.children)) { const plan = c.guess; if (!noPrice(c)) CHANGE.price(S, id, null); c.guess = plan; c.each = { ...h }; delete c.headWas; return say2(`${brief(c.name)}: ${eur(S, h.adult)} for each person again. How many are coming?`, `making ${brief(c.name)} a price for each person`, back); }
    if (headPrice(h, g.adults, g.children) < paidOut(c)) return null; c.head = { ...h }; delete c.headWas; for (const p of c.pays) delete p.off; firm(S, c, true); inStep(S, c); c.guess ??= priceOf(S, c);
    return say2(`${brief(c.name)}: ${perOne(S, c.head)} again. That makes ${eur(S, priceOf(S, c))}.`, `making ${brief(c.name)} a price for each person`, back);
  },
  /* ----- the budget, and whose it is. Every one of these starts from what stands in the column, and changes the line it is about and nobody else's ----- */
  /* the whole of it, typed over: the difference is their own. It can't be less than what the others give, and then the page says so */
  setBudget: (S, amount) => {
    const was = budgetOf(S); if (amount === was || (amount == null ? othersSay(S) : amount < othersGive(S))) return null; ensurePeople(S); if (amount == null) { S.budget = null; for (const p of S.people) p.gifts = p.gifts.filter((g) => g.on); } else givesNow(S, S.people[0], amount - othersGive(S));
    return say2(amount == null ? "No budget now." : `Your budget is ${eur(S, amount)}${was == null ? "" : ` now. It was ${eur(S, was)}`}.`, "changing the budget", was == null ? "No budget again." : `Your budget: ${eur(S, was)} again.`);
  },
  /* what one of them gives, typed over. It can't be less than what they have paid */
  gives: (S, id, amount) => {
    const p = personBy(S, id); if (!p || mine(S, p)) return null; const was = givesOf(S, p), n = Math.max(amount || 0, paidBy(S, id)); if (n === was) return null; givesNow(S, p, n);
    return say2(`${brief(p.name)}: ${n ? eur(S, n) : "nothing"}${was ? " now" : ""}${n > (amount || 0) ? ", which they have paid already" : ""}. That makes your budget ${eur(S, budgetOf(S))}.`, `changing what comes from ${brief(p.name)}`, `${brief(p.name)}: ${was ? eur(S, was) : "nothing"} again.`);
  },
  weGive: (S, amount) => { const was = ownOf(S), n = amount || 0; if (n === (was || 0)) return null; ensurePeople(S); givesNow(S, S.people[0], n); return say2(`Your own money: ${n ? eur(S, n) : "nothing"}${was ? " now" : ""}. That makes your budget ${eur(S, budgetOf(S))}.`, "changing your own money", was == null ? "No budget again." : `Your own money: ${was ? eur(S, was) : "nothing"} again.`); },
  /* money that is added. On top: the budget is that much more. part: it was in the budget already, and stays as it is. Then what is here was still to come from them, or, with nothing to come, it is said whose it is; and from the two of them, how much of it is here, or isn't yet */
  moneyIn: (S, { amount, from = null, name = "", come = false, due = null, part = false }) => {
    if (!amount || part && !canPart(S, { amount, from, name, come }).ok) return null; ensurePeople(S); const how = part ? canPart(S, { amount, from, name, come }).how : "", old = known(S, name) || !(name || "").trim() && personBy(S, from), p = old || (name || "").trim() && personBy(S, whoIs(S, from, name)) || S.people[0], us = mine(S, p), was = giverIs(S, p.id), had = budgetOf(S), n = eur(S, amount), day = come && due ? ` on ${onDate(S, due)}` : "", to = come ? `, still to come${day}` : ""; asShown(S);
    if (how === "came") { lessCome(p, amount, true); const left = was.toCome - amount; return say2(`${us ? "Your own money" : brief(p.name)}: ${n} is here${left ? `, ${eur(S, left)} is still to come` : ""}.`, `saying that ${n} ${us ? "of your own" : `from ${brief(p.name)}`} is here`); }
    if (how === "own") { moreCome(p, was.here - amount); return say2(`${n} of your own is here. ${eur(S, was.here - amount)} is still to come.`, "saying how much of your own is here", "All of your own is here again."); }
    if (how === "wait") { addCome(p, amount, due); return say2(`${n} of your own is still to come${day}. Your budget stays ${eur(S, had)}.`, `saying that ${n} is still to come`, `That ${n} is here again.`); }
    /* theirs, and not the couple's: that only says whose it is, and what is here stays here. The pot is one, so it comes off what is here of the couple's own, spent or not. Only more than all of that must have come from what was still to come, and then it is said */
    const own = giverIs(S, S.people[0].id), took = how !== "theirs" ? 0 : come ? amount : Math.max(0, amount - own.here), came = come ? 0 : Math.min(took, own.toCome); if (!us) p.promised = givesOf(S, p) + amount; if (how === "theirs") lessCome(S.people[0], took); else S.budget = (had ?? othersGive(S) - (us ? 0 : amount)) + amount; if (come) addCome(p, amount, due);
    return how ? say2(`${n} of it comes from ${brief(p.name)}${day}, not from you. Your budget stays ${eur(S, had)}.${came ? ` So ${eur(S, came)} of what was still to come is here.` : ""}`, `saying that ${n} comes from ${brief(p.name)}`) : say2(`${n} ${was.gives ? "more " : ""}${us ? "of your own" : `from ${brief(p.name)}`}${to}. That makes your budget ${eur(S, budgetOf(S))}.`, `adding ${n} ${us ? "of your own" : `from ${brief(p.name)}`}`, had == null ? "No budget again." : `Your budget: ${eur(S, had)} again.`);
  },
  /* money that isn't there after all. What is here goes first, then what is still to come. What has been paid stays */
  moneyOut: (S, { amount, from = null }) => {
    const p = personBy(S, from) || S.people[0], g = p && giverIs(S, p.id), can = p && canOut(S, p.id), n = Math.min(amount || 0, can || 0); if (!n) return null; const free = unspent(S, p.id), us = mine(S, p), had = budgetOf(S); asShown(S); if (n > free) lessCome(p, n - free); if (!us) p.promised = g.gives - n; S.budget = had - n;
    return say2(`${eur(S, n)} less ${us ? "of your own" : `from ${brief(p.name)}`}${n > free ? `. ${free ? `${eur(S, n - free)} of it` : "It"} comes off what was still to come` : ""}${n < amount && g.gives > can ? `. The ${eur(S, g.gives - can)} that is paid stays` : ""}. That makes your budget ${eur(S, budgetOf(S))}.`, `taking out ${eur(S, n)}`, `Your budget: ${eur(S, had)} again.`);
  },
  /* how much of what somebody gives is here. The rest of it is still to come, and the budget stays. More than they give in all: then they give that much more */
  hereIs: (S, id, amount) => {
    if (S.budget == null || !S.people.length) return null; const p = personBy(S, id) || S.people[0], g = giverIs(S, p.id), us = mine(S, p), least = Math.max(0, g.here - unspent(S, p.id)), n = Math.max(amount || 0, least), who = us ? "Your own money" : brief(p.name), had = budgetOf(S); if (n === g.here) return null; asShown(S);
    if (n > g.gives) { lessCome(p, g.toCome); if (!us) p.promised = n; S.budget = had + n - g.gives; } else if (n > g.here) lessCome(p, n - g.here, true); else moreCome(p, g.here - n, true);
    const left = Math.max(0, g.gives - n); return say2(`${who}: ${eur(S, n)} is here${left ? `, ${eur(S, left)} is still to come` : ""}.${n > (amount || 0) ? " That much is paid already." : ""}${n > g.gives ? ` That makes your budget ${eur(S, budgetOf(S))}.` : ""}`, `changing how much ${us ? "of your own" : `from ${brief(p.name)}`} is here`, `${who}: ${eur(S, g.here)} is here, as before.`);
  },
  /* it has come */
  came: (S, gid) => { const x = coming(S).find((y) => y.id === gid); if (!x) return null; const p = personBy(S, x.who), us = mine(S, p), who = us ? "Your own money" : brief(p.name); asShown(S); p.gifts = p.gifts.filter((g) => g.id !== gid); return say2(`${who}: the ${eur(S, x.amount)} is here.`, `saying that the ${eur(S, x.amount)}${us ? "" : ` from ${brief(p.name)}`} is here`, `${who}: the ${eur(S, x.amount)} is still to come.`); },
  /* the day it is to come, and whether everything is here in time with that */
  comesOn: (S, gid, day) => { const x = coming(S).find((y) => y.id === gid); day ||= null; if (!x || x.due === day || day && !isDate(day)) return null; const p = personBy(S, x.who), who = mine(S, p) ? "Your own money" : brief(p.name), n = eur(S, x.amount); asShown(S); p.gifts.find((g) => g.id === gid).due = day; return say2(`${who}: ${day ? `${n} comes on ${onDate(S, day)}${x.due ? `, not ${onDate(S, x.due)}` : ""}` : `no date yet for the ${n}`}.${soInTime(S)}`, `changing when the ${n} comes`, `${who}: ${x.due ? `${n} comes on ${onDate(S, x.due)}` : `no date for the ${n}`} again.`); },
  callGiver: (S, id, name) => { const p = personBy(S, id), was = p?.name; name = (name || "").trim(); if (!p || mine(S, p) || !name || name === was || known(S, name) && known(S, name) !== p) return null; p.name = name; return say2(`${brief(was)} ${isMany(was) ? "are" : "is"} called ${brief(name)} now.`, `renaming ${brief(was)}`); },
  /* somebody who has paid nothing goes off the list, with what they were going to give */
  unhelp: (S, id) => { const p = personBy(S, id); if (!p || mine(S, p) || usedOf(S, id)) return null; const n = givesOf(S, p), own = ownOf(S), had = budgetOf(S); asShown(S); CHANGE.removePerson(S, id); if (own != null) S.budget = own + othersGive(S); return say2(`${brief(p.name)}: off the list.${n ? ` That makes your budget ${eur(S, budgetOf(S))}.` : ""}`, `taking ${brief(p.name)} off the list`, `${brief(p.name)}: back on the list.`); },
  /* what is kept for surprises. It can't be more than what is left over. What they said stays, also when the costs grow into it */
  setAside: (S, amount) => {
    const f = facts(S), was = f.aside, spare = (f.leftOver || 0) + f.surprises, n = Math.min(amount || 0, spare); if ((amount || 0) === was || amount && !n) return null; if (n) S.aside = n; else delete S.aside;
    return say2(!n ? "Nothing is kept for surprises now." : n < amount ? `${eur(S, n)} is left, so that is what's kept.` : `${eur(S, n)} ${was ? "is kept for surprises now" : "is kept for surprises"}.`, n ? "keeping money for surprises" : "taking away what was for surprises", was ? `For surprises: ${eur(S, was)} again.` : "Nothing is kept for surprises again.");
  },
});

/* ---------- the money is kept in step after every change ----------
   others: would they still give something if there were no budget? */
const othersSay = (S) => S.people.slice(1).some((p) => (p.promised || 0) > paidBy(S, p.id));
/* a change starts from what stands in the column: what they said is still to come becomes what really is */
const asShown = (S, paid) => { const now = coming(S, paid); for (const p of S.people) p.gifts = [...p.gifts.filter((g) => g.on), ...now.filter((x) => x.who === p.id).map(({ id, amount, due }) => ({ id, amount, due, on: null }))]; };
/* more that is still to come goes to the last of it, and to the nearest when it is about what has come (near). With nothing there yet it has no day. Less comes off in the same order */
const moreCome = (p, n, near = false) => { const l = openOf(p), g = near ? l[0] : l.at(-1); if (g) g.amount += n; else if (n > 0) p.gifts.push({ id: newId("g"), amount: n, due: null, on: null }); }, lessCome = (p, n, near = false) => { const l = openOf(p); eat(near ? l : l.reverse(), n); p.gifts = p.gifts.filter((g) => g.on || g.amount > 0); };
const addCome = (p, n, due) => { const g = openOf(p).find((x) => (x.due || null) === (due || null)); if (g) g.amount += n; else p.gifts.push({ id: newId("g"), amount: n, due: due || null, on: null }); };
/* one of them gives n from now on. More is still to come when something of theirs is, otherwise it is here. Less comes off what is still to come first */
const givesNow = (S, p, n) => { asShown(S); const us = mine(S, p), own = us ? n : ownOf(S) || 0, more = n - (us ? ownOf(S) || 0 : givesOf(S, p)); if (openOf(p).length) more > 0 ? moreCome(p, more) : lessCome(p, -more); if (!us) p.promised = n; S.budget = own + othersGive(S); };
/* how much of somebody's money can still be taken out: what is here and not spent, and what is still to come */
const canOut = (S, id) => unspent(S, id) + giverIs(S, id).toCome;
/* what they add was in the budget already. how: it was still to come from them (came), it is theirs and not the couple's (theirs), only this much of the couple's own is here (own), this much of it isn't here yet (wait). most: how much that can be at the most, and ok when it isn't more */
const canPart = (S, { amount, from = null, name = "", come = false }) => { const p = known(S, name) || !(name || "").trim() && (personBy(S, from) || S.people[0]) || null, us = p ? mine(S, p) : !(name || "").trim(), g = p && giverIs(S, p.id), own = giverIs(S, "us"), how = !come && g?.toCome ? "came" : !us ? "theirs" : come ? "wait" : "own", most = S.budget == null ? 0 : how === "came" ? g.toCome : how === "wait" ? unspent(S, own.id) : own.gives; return { how, most, ok: !!amount && amount <= most && !(how === "own" && (amount === own.gives || amount < own.here - unspent(S, own.id))) }; };
/* what has arrived is one amount for each of them, made anew each time: what they give, less what they said is still to come, and never less than what has gone out. So no payment ever takes from what is still to come while there is enough */
const level = (S) => {
  S.m = 2; S.people.forEach((p, i) => { const come = []; for (const g of openOf(p)) { const same = come.find((x) => x.due === (g.due || null)); if (same) same.amount += g.amount; else come.push({ id: g.id, amount: g.amount, due: g.due || null, on: null }); }
    const here = Math.max((i ? givesOf(S, p) : ownOf(S) || 0) - total(come, (g) => g.amount), usedOf(S, p.id)); p.for = null; p.gifts = [...(here > 0 ? [{ id: p.id + "-here", amount: here, due: null, on: S.today, whole: true }] : []), ...come]; }); return S;
};
/* a plan from before money had a day. Nobody spoke of days then, so all of it is here, and what they planned is the price as it stands. again: what is here is made anew all the same, because two of them have changed the budget (mend.js). "shown": only what is still to come, as it is shown */
const renew = (S, again = false) => { if (again === "shown") { asShown(S, total(S.costs, (c) => (c.state === "agreed" ? paidOut(c) : keptOf(c)))); return S; } if (S.m === 2) return again ? level(S) : S; S.people.forEach((p, i) => { p.promised = i ? promisedOf(p) || null : null; p.gifts = []; }); for (const c of [...S.costs, ...(S.gone || []).map((g) => g.c)]) { c.guess = noPrice(c) ? null : priceOf(S, c); delete c.by; for (const p of c.pays) { delete p.plan; delete p.idle; } } return level(S); };
/* after every change, and only once for each. What else came of it is said behind it: money that must have come, and a cost that is done for less than they planned */
{ let inside = false; const MONEY = ["setBudget", "gives", "weGive", "moneyIn", "moneyOut", "hereIs", "came", "comesOn", "unhelp"], sum = (S) => total(coming(S), (x) => x.amount);
  for (const [op, f] of Object.entries(CHANGE)) CHANGE[op] = (S, ...a) => {
    if (inside) return f(S, ...a); inside = true; try {
      const had = lessThen(S), was = sum(S), text = f(S, ...a); if (text == null) return text; level(S); const now = sum(S), c = !/^(cameTo|paidIn)$/.test(op) /* those are done in its own card, and there it stands */ && newlyLess(had, S), more = [!MONEY.includes(op) && now !== was && (now < was ? `So ${eur(S, was - now)} of what was still to come is here.` : `${eur(S, now - was)} is still to come again.`), c && `${eur(S, lessOf(S, c))} less than the ${eur(S, c.guess)} you planned.`].filter(Boolean), [first, ...rest] = text.split("\u0001"); return [[first, ...more].join(" "), ...rest].join("\u0001");
    } finally { inside = false; }
  };
}
return { CHANGE, faults, facts, priceOf, costOf, paidOut, openPays, payAmount, keptOf, backOf, givesOf, ownName, fmt, duePays, rowOf, renew, toGo };
})();
const Run = (() => {
/* --- run/words.js --- */
/* ===== hours, and what somebody types =====
   Every hour in the run sheet is a whole number of minutes after midnight of the wedding day. The night after belongs to it: 1500 is 1 o'clock that night, and LAST is 6 in the morning.
     clock(m)            "8:30", "2:00", "1:00".      clock(m, true): "8:30 am"      spoken(m): inside a sentence, "2 o'clock", "3:15", "noon", "midnight".      spoken(m, true): with the half of the day, "10 at night", "8 in the evening", "9 in the morning"
     hourOf(text, when)  the hour in a field that is only for one: "2 o'clock", "14:00", "half two", "quarter to 1", "2.30pm", "2", "1.30 for 2". when: "day" or "evening", for an hour that doesn't say which half of the day it is, or the minute it stood at until now: then the nearer one. null: there is none in it
     spanOf(text)        { from, to } out of a supplier's note, "13:00 to 21:00, two photographers." or "8 hours from 1pm". null: it says none
     readLine(W, text)   one line in their own words: { id, at, other, sure, long, what, who }.
                         at: null when it says no hour: ask "What time?", the words are in what.  other: the same hour in the other half of the day, null when the words say which.  sure: false when it could just as well be the other one: ask "Morning or evening?", at is the likelier of the two
                         id: the usual thing it is about, "speeches", or null for one of their own. who: ids from the guest list, with a comma before them or without
     personOf(W, text, most)   whom these words mean, the likeliest first: [{ id, name }]. most: for a field with the guest list behind it. Then a beginning is enough, and there are never more than so many */
const { clock, spoken, hourOf, spanOf, readLine, personOf, LAST } = (() => {
const LAST = 1800, NOON = 720, NIGHT = 1440, H = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, PAST = { five: 5, ten: 10, quarter: 15, "a quarter": 15, twenty: 20, "twenty five": 25, "twenty-five": 25, half: 30, 5: 5, 10: 10, 15: 15, 20: 20, 25: 25 };
const clock = (m, half = false) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}${half ? (h < 12 ? " am" : " pm") : ""}`; };
const spoken = (m, half = false) => (half && m !== NOON && m !== NIGHT ? `${m % 60 ? clock(m) : Math.floor(m / 60) % 12 || 12} ${m >= 1260 || m < 240 ? "at night" : m >= 1080 ? "in the evening" : m >= NOON ? "in the afternoon" : "in the morning"}` : m % 60 ? clock(m) : m === NOON ? "noon" : m === NIGHT ? "midnight" : `${Math.floor(m / 60) % 12 || 12} o'clock`);

/* ---------- finding the hours in some words ----------
   Each is { i, end, h, m, half, sure }. half: "am" or "pm", when it says so. sure: nobody would take it for anything else. A bare 6 can be six of something, so it only counts where an hour would stand */
const NR = `\\d{1,2}|${Object.keys(H).join("|")}`, HALF = "(?:\\s?([ap])\\.?\\s?m\\b\\.?)?", FREE = "(?<![\\w€£$.,:/])", OVER = "(?![\\w€%/]|[.,:]\\d)", BEFORE = /(?:^|[\s,;:(])(?:at|by|from|around|about|until|till|before|after|between|for|@|~)\s*$/;
const past = (m) => { const n = PAST[m[1]], to = /to|before/.test(m[2]), h = H[m[3]] || +m[3]; return { h: to ? (h === 1 ? 12 : h - 1) : h, m: to ? 60 - n : n, half: m[4] }; };
const FORMS = [
  [new RegExp(`${FREE}(a quarter|quarter|half|five|ten|twenty[ -]five|twenty)(?: minutes?)?[ -](past|after|to|before)[ -](${NR})${HALF}(?!\\w)`, "g"), past],
  /* in figures. 10 to 5 is from ten until five, and "at 10 to 5" isn't */
  [new RegExp(`${FREE}(5|10|15|20|25)(?: minutes?)? (past|after) (${NR})${HALF}(?!\\w)`, "g"), past], [new RegExp(`(?:(?<=\\b(?:at|by|around|about) )(5|10)|${FREE}(?:(20|25)|(5|10|15|20|25) minutes?)) (to|before) (1[0-2]|[1-9]|${Object.keys(H).join("|")})${HALF}(?!\\w)`, "g"), (m) => past([m[0], m[1] || m[2] || m[3], m[4], m[5], m[6]])],
  [new RegExp(`${FREE}half[ -](${NR})${HALF}(?!\\w)`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 30, half: m[2] })],
  [new RegExp(`${FREE}(\\d{1,2})[:.h](\\d{2})${HALF}${OVER}`, "g"), (m) => ({ h: +m[1], m: +m[2], half: m[3], zero: m[1][0] === "0" })],
  [new RegExp(`${FREE}(${NR})\\s?([ap])\\.?\\s?m\\b\\.?`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 0, half: m[2] })],
  [new RegExp(`${FREE}(${NR})\\s?o'? ?clock`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 0 })],
  [new RegExp(`${FREE}([01]\\d|2[0-3])([0-5]\\d) ?h(?:rs?|ours)?(?!\\w)`, "g"), (m) => ({ h: +m[1], m: +m[2], zero: m[1][0] === "0" })],
  [/(?<!\w)(?:12 ?)?(noon|mid-?day|midnight)(?!\w)/g, (m) => ({ h: 12, m: 0, half: m[1] === "midnight" ? "a" : "p" })],
  [new RegExp(`${FREE}(${NR})(?:-?ish\\b)?(?!\\s?(?:minutes?|mins?|hours?|hrs?|%|x)\\b)${OVER}`, "g"), (m, t) => { const said = BEFORE.test(t.slice(0, m.index)) || /ish$/.test(m[0]); return H[m[1]] && !said ? { h: H[m[1]], m: 0, word: true } : { h: H[m[1]] || +m[1], m: 0, bare: !said }; }],
];
const scan = (text) => {
  const t = text.toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'"), out = [];
  for (const [re, f] of FORMS) for (const m of t.matchAll(re)) {
    const i = m.index, x = f(m, t); let end = i + m[0].length; if (x.h > 24 || x.m > 59 || out.some((o) => i < o.end && end > o.i)) continue;
    const how = /^,? ?(?:in the (morning|afternoon|evening)|(at night|tonight))/.exec(t.slice(end)); if (how && !x.half) { x.half = how[1] === "morning" || how[2] && (x.h === 12 || x.h < 5) ? "a" : "p"; end += how[0].length; }
    if (x.h > 12) x.half = null; out.push({ i, end, h: x.h, m: x.m, half: x.half || null, zero: !!x.zero, bare: !!x.bare, word: !!x.word });
  }
  return out.sort((a, b) => a.i - b.i);
};
/* the hours it can be, the likeliest first. 1 to 4 in the night are the night after the wedding. near: whichever is nearest to that.  when: "day", "evening" */
const minutes = (x, { when = "day", near = null } = {}) => {
  const m = (x.h % 12) * 60 + x.m, night = m < 300 ? m + NIGHT : m; if (x.h > 12) return [x.h * 60 + x.m]; if (x.h === 0) return [NIGHT + x.m]; if (x.half) return [x.half === "p" ? m + NOON : night]; if (x.zero) return [night];
  const both = [night, m + NOON]; if (near !== null) return both.sort((a, b) => Math.abs(a - near) - Math.abs(b - near)); return when === "evening" ? (x.h === 12 ? [night, m + NOON] : [m + NOON, night]) : m < 480 ? [m + NOON, night] : both;
};
const JOIN = /^\s*(?:-|\u2013|\u2014|to|until|till?|and)\s*$/, spans = (text, l) => l.flatMap((a, i) => { const b = l[i + 1], between = b && text.slice(a.end, b.i).toLowerCase(); return b && JOIN.test(between) && (!/and/.test(between) || /between\s*$/i.test(text.slice(0, a.i))) ? [[a, b]] : []; });
const later = (a, b) => minutes(b).concat(minutes(b).map((m) => m + NIGHT)).filter((m) => m > a && m <= LAST).sort((x, y) => x - y)[0] ?? null;

const hourOf = (text, as = "day") => {
  if (typeof text !== "string" || !text.trim()) return null; const how = typeof as === "number" ? { near: as } : { when: as }, t = text.trim(), four = /^([01]\d|2[0-3])([0-5]\d)$/.exec(t); if (four) return +four[1] * 60 + +four[2];
  const to = /^(\d{1,2}) to (\d{1,2})$/i.exec(t); if (to && [5, 10, 20, 25].includes(+to[1]) && +to[2] < 13) return minutes({ h: +to[2] === 1 ? 12 : to[2] - 1, m: 60 - to[1] }, how)[0]; // 5 to 2, in a field for one hour
  const l = scan(t), a = l.find((x) => !x.word) || l[0], b = l[l.indexOf(a) + 1]; if (!a) return null; if (b && /^\s*for\s*$/i.test(t.slice(a.end, b.i))) return minutes(b, how)[0]; // 1.30 for 2: they come at half past one, and it begins at two
  return minutes(a, how)[0];
};
const spanOf = (text) => {
  if (typeof text !== "string") return null; const l = scan(text), first = (a) => /(?:^|[.,;:(]|from|between|there|hours|booked|works?|working)\s*$/i.test(text.slice(0, a.i)), last = (b) => /^\s*(?:$|[.,;:)]|and |with |incl)/i.test(text.slice(b.end));
  for (const [a, b] of spans(text, l)) { if ((a.bare || a.word) && (b.bare || b.word) && !(first(a) && last(b))) continue; const from = minutes(a)[0], to = later(from, b); if (to) return { from, to }; }
  const long = /(\d{1,2}(?:[.,]5)?) ?(?:hours?|hrs?)\b/i.exec(text), a = long && l.find((x) => !x.bare && !x.word); if (!a) return null; const from = minutes(a)[0]; return { from, to: Math.min(LAST, from + parseFloat(long[1].replace(",", ".")) * 60) };
};

/* ---------- who is meant ---------- */
const personOf = (W, words, most = 0) => {
  const q = G.fold(words), out = []; if (!q) return out; Couple.named(W.day).forEach((n, i) => { if (G.fold(n) === q || most && G.fold(n).startsWith(q)) out.push({ at: G.fold(n) === q ? 0 : 5, id: PAIR[i], name: n }); });
  for (const h of W.people.households) for (const p of h.people) { if (!p.first || p.reply === "no") continue; const full = `${p.first} ${p.last}`.trim(), at = [full, p.short].some((n) => n && G.fold(n) === q) ? 0 : G.fold(p.first) === q ? 1 + p.child * 2 + (h.invited === "day" ? 0 : 1) + (p.reply ? 0 : .5) : most && (` ${G.fold(full)}`).includes(` ${q}`) ? 6 + p.child * 2 : -1; if (at >= 0) out.push({ at, id: p.id, name: full }); }
  return out.sort((a, b) => a.at - b.at).slice(0, most || 1e4).map(({ id, name }) => ({ id, name }));
};
/* Rob, or Declan, Liam and Finn. null: one of them isn't on the list, so it is something else they have written */
const people = (W, words) => { const l = words.split(/\s*(?:,|&|\+|\band\b)\s*/i).filter(Boolean).map((n) => personOf(W, n)[0]?.id); return l.length && l.length < 7 && l.every(Boolean) ? [...new Set(l)] : null; };

/* ---------- which half of the day ----------
   Nobody writes am or pm. A usual thing is where it always is. For one of their own the words tell on which side of the ceremony it is. With nothing to go by it is after it, because that is where most of what they add is, and then it isn't sure */
const MORNING = /\b(morning|breakfast|brunch)\b/i, EVENING = /\b(evening|tonight|night)\b/i, DAWN = /\b(morning|breakfast|hair\w*|make-?up|wak\w+|get(?:s|ting)? up|shower\w*|alarm)\b/i, RIDE = /\b(bus(?:es)?|coach(?:es)?|taxis?|cabs?|minibus|shuttle|train)\b/i, HOME = /\b(home|last|clos\w+|carriages?|out by)\b/i, COMES = /\b(arriv\w*|comes?|set(?:s|ting)? ?up|sound ?check|load\w*|deliver\w*)\b/i;
const BEFORE_IT = /\b(hair\w*|make-?up|wak\w+|alarm|get(?:s|ting)? (?:up|ready|dressed)|shower\w*|steam\w*|iron\w*|flowers?|florist|bouquets?(?! toss)|buttonholes?|corsages?|rings|deliver\w*|set(?:s|ting)? ?up|decorat\w*|rehears\w*|first look|to the (?:church|ceremony|venue)|(?:collect|pick|fetch|bring|drop)\w*\b.*\b(?:cake|dress|suits?|balloons?|keys?|hire|order|decorations?|signs?))\b/i;
const AFTER_IT = /\b(danc\w*|dj|band|bar|disco|(?<!bridal |wedding )party|pizzas?|chips|burgers?|buffet|sparklers?|fireworks?|lanterns?|bonfire|toss|garter|home|back to|carriages?|bed(?:time)?|clos\w+|last (?:song|dance|orders?|bus|train|drinks?|call|round)|late (?:bar|food|bus)|cocktails?|dessert|cheese\w*|photo ?booth|music (?:stops?|off|ends?))\b/i;
const sideOf = (t) => { for (const [a, b] of [[MORNING, EVENING], [BEFORE_IT, AFTER_IT]]) if (a.test(t) !== b.test(t)) return a.test(t) ? -1 : 1; return 0; };
const halfOf = (W, x, t, id) => {
  const l = minutes(x); if (l.length < 2) return { at: l[0], other: null, sure: true };
  const D = dayOf(W), u = id ? D.usual[id] : null, side = u !== null ? (u < D.at ? -1 : 1) : sideOf(t), m = (x.h % 12) * 60 + x.m, pm = m + NOON, dawn = side < 0 && m >= 240 && DAWN.test(t), am = m < 300 && !dawn ? m + NIGHT : m, as = (at, sure) => ({ at, other: at === pm ? am : pm, sure }), on = [am, pm].filter((v) => (side < 0 ? v < D.at : v > D.at));
  if (u !== null) { if (am >= NIGHT && u < 1200) return as(pm, true); const near = Math.abs(am - u) < Math.abs(pm - u) ? am : pm; return Math.abs(near - u) <= 240 || on.length === 1 && on[0] === near ? as(near, true) : as(on.length === 1 && on[0] >= 420 ? on[0] : near, false); }
  /* nobody does anything between three and seven, unless they are up with the hairdresser or it is the end of the night. And nothing arrives or opens after midnight */
  const ends = HOME.test(t), may = am < 420 ? dawn : am < NIGHT || !COMES.test(t) && !/\bopens?\b/i.test(t) && (ends || am < NIGHT + 180 && (side > 0 || RIDE.test(t))); if (!may) return as(pm, true);
  /* the band can come to set up in the morning, and so does whoever else arrives */
  if (side && on.length === 1 && !(side > 0 && COMES.test(t))) return as(on[0], true); return as(am < NIGHT && (side < 0 || !side && COMES.test(t)) || side > 0 && on.includes(am) && (ends || m < 180) ? am : pm, false);
};

/* "Cake at 7" is the cutting of it, and "Cake at 10" the one that arrives: whichever it is nearer to */
const thingOf = (W, x, t, what) => { /* its very name is what stands in the list today: "Mara gets dressed", "On to The Orchard", or what they have called it themselves */ const q = G.fold(what), id = usualBy(what) || (q && dayOf(W).list.find((x) => !x.own && G.fold(x.what) === q)?.id) || null; if (id !== "cake" || !x || !/^(?:the |wedding )*cake$/i.test(what)) return id; const D = dayOf(W), at = (id) => halfOf(W, x, t, id).at, off = (id) => Math.abs(at(id) - D.usual[id]); return at(id) > D.at || off("cut") < off(id) ? "cut" : id; };

/* ---------- one line ---------- */
const LONG = /[,(]?\s*(?:for |takes? |about )*(half an hour|(?:an|one) hour and a half|an? hour|(\d{1,3}(?:[.,]5)?) ?(minutes?|mins?|hours?|hrs?))\)?(?![\w-])/i, big = (t) => t && t[0].toUpperCase() + t.slice(1), tidy = (t) => G.clean(t.replace(/\u0002/g, " ").replace(/\(\s*\)/g, " ").replace(/\s+([,;:.])/g, "$1").replace(/^[\s,;:.\u2013\u2014-]+|[\s,;:\u2013\u2014-]+$/g, ""), 120);
/* Who looks after it. In brackets, behind a comma, a colon, a dash or the hour, or after "by": Granny's lift at 1, Rob. Or in front of the hour or a colon: Rob: Granny's lift. Or it is the last word and nothing holds it to the one before: 1pm Granny's lift Rob.
   Or they do it themselves, Rob collects Granny, and then the words stay as they are. But when that only says who, behind the thing itself, it goes: Granny needs a lift, and Rob takes her. Gives [the words that are left, who] */
const DOES = "(?:to|will|can|is|has|does|goes|collects|picks|brings|drives|meets|takes|gets|sets|puts|fetches|drops|calls|rings|reads|sings|plays|gives|hands|minds|wakes|lights|opens|locks|pays|checks|leaves|helps|holds|carries|makes|starts|says|speaks|walks|comes|looks|keeps|moves|shows|tells|cuts|arrives)\\b";
const CUT = /[,:;(\u0002]|\s[\u2013\u2014-]\s|\sby\s/gi, NAME = "\\p{Lu}[\\p{L}'\u2019-]*(?: \\p{Lu}[\\p{L}'\u2019-]*)?", THEY = new RegExp(`(?:^|[,;:\u0002]\\s*|\\s[\u2013\u2014-]\\s)(?:(${NAME}) ${DOES}|(${NAME}(?:(?:,| and| &) ${NAME})+) \\p{Ll})`, "gu"), NUMBERED = /\b(?:table|room|car|bus|number|no|group|part|course|reading|song|chapter)\.?\s*$/i;
const ONLY = new RegExp(`^(.*?[\\p{L}\\p{N}][^,;:\u0002]*?)(?:\\s*[,;:\u0002.]|\\s[\u2013\u2014-]\\s)[\\s\u0002,;.]*(?:(?:and|so|but)\\s+)?(${NAME}(?:(?:,| and| &) ${NAME})*)(?:['\u2019](?:ll|s))?\\s+(?:(?:will|can|is|are|has|to|going)\\s+)*\\p{Ll}+(?:\\s+(?:her|him|it|them|that|this|those|care|of|after|for|there|over|up|out|along|too|with|then|by car|in (?:his|her|their|the) (?:car|van)))*[\\s\u0002.]*$`, "u"), GO = /\s(?:first|last)\b/i;
const HELD = /(?:^|[\s(])(?:to|for|with|and|&|from|of|by|the|a|an|in|on|at|up|off|or|than|like|about|after|before|his|her|their|our|my|is|are|meets?|calls?|rings?|tells?|asks?|gets?|collects?|brings?|helps?|dress|wakes?|finds?|thanks?|gives?|sees?|minds?|feeds?|drives?|nana|nan|gran|granny|grandma|grandda|granda|grandad|grandpa|aunt|auntie|aunty|uncle|cousin|mam|mum|mom|dad|baby|little|father|fr|mr|mrs|ms|miss|dr)\.?$|['\u2019]s$/i;
const whoIn = (W, t) => {
  const only = (s) => people(W, s.replace(/\u0002/g, " ").replace(/^[\s,:;(\u2013\u2014-]+(?:by\s+)?/i, "").replace(/[)\s.,;:]+$/, "").replace(/\s+/g, " ")), cuts = [...t.matchAll(CUT)];
  for (const c of cuts) if (tidy(t.slice(0, c.index))) { const l = only(t.slice(c.index + (c[0].trim().toLowerCase() === "by" ? c[0].length : 1))); if (l) return [t.slice(0, c.index), l]; }
  const c = cuts[0], rest = c && t.slice(c.index + c[0].length), first = c && tidy(rest) && (/[:\u0002]/.test(c[0]) || /^\s*\p{Ll}/u.test(rest)) && only(t.slice(0, c.index)); if (first) return [rest, first];
  const w = tidy(t).split(" "); for (const n of [2, 1]) if (w.length > n && /^\p{Lu}/u.test(w.at(-n)) && (!HELD.test(w[w.length - n - 1]) || w.length === n + 1 && /^rings$/i.test(w[0]))) { const l = only(w.slice(-n).join(" ")); if (l) return [w.slice(0, -n).join(" "), l]; }
  const o = ONLY.exec(t), by = o && !GO.test(o[0]) && people(W, o[2]); if (by) return [o[1] + (/^[^\u0002]*$/.test(o[1]) && t.includes("\u0002") ? "\u0002" : ""), by];
  for (const m of t.matchAll(THEY)) { const l = people(W, m[1] || m[2]); if (l) return [t, l]; } return [t, []];
};
const readLine = (W, text) => {
  let t = G.clean(text, 200), long = null, who = []; if (!t) return null; const had = t, l = scan(t), ends = (x) => !t.slice(0, x.i).trim() || !t.slice(x.end).trim() || !NUMBERED.test(t.slice(0, x.i)) && !!people(W, t.slice(x.end).replace(/^[\s,]+/, ""));
  const two = spans(t, l).find(([a, b]) => !a.bare && !a.word || !b.bare && !b.word || /^(?:from|between)?\s*$/i.test(t.slice(0, a.i)) || BEFORE.test(t.slice(0, a.i).toLowerCase())), a = two?.[0] || l.find((x) => !x.bare && !x.word) || l.findLast((x) => !x.word && ends(x));
  if (a) t = `${t.slice(0, a.i).replace(/(?:(?:^|\s)(?:at|by|from|around|about|until|till|between|@|~))+\s*$/i, " ")}\u0002${t.slice(two ? two[1].end : a.end).replace(/^\s*(?:sharp|exactly|or so|onwards?)\b/i, "")}`;
  const n = LONG.exec(t); if (n && a && !two) { long = /half an/i.test(n[1]) ? 30 : /and a half/i.test(n[1]) ? 90 : n[2] ? Math.round(parseFloat(n[2].replace(",", ".")) * (/^h/i.test(n[3]) ? 60 : 1)) : 60; t = t.replace(n[0], " "); }
  [t, who] = whoIn(W, t); const what = big(tidy(t)), id = thingOf(W, a, had, what), hour = a ? halfOf(W, a, had, id) : { at: null, other: null, sure: false }; if (!what && !who.length && !a) return null;
  if (two) { const end = later(hour.at, two[1]); if (end) long = end - hour.at; } return { id, ...hour, long: long && Math.min(long, 1440), what: !id && what && /^midnight \p{L}/iu.test(had) ? `Midnight ${what[0].toLowerCase()}${what.slice(1)}` : what, who };
};
return { clock, spoken, hourOf, spanOf, readLine, personOf, LAST };
})();
/* --- run/model.js --- */
/* ===== the run sheet: the wedding day, hour by hour. Nothing about the screen =====
   What is kept is W.run, and only what somebody typed, moved, took out or gave away here (CONTRACT.md says it field by field):
     list    [{ id, at, long, what, where, who, note, gone }]   what isn't usual about the day, and their own things. at: a number, the minutes after midnight: somebody typed or turned this hour themselves, so it stays when the ceremony or the evening moves. Or "ceremony-60", "evening+30": nobody said it, it was only taken along or kept where it was, and it moves along with that
     given   [{ id, name, on }]                                 who has the sheet
     live    { on, done: { id: minute }, late: null | { from, by, who } }   the day itself. who: the id of whoever pressed it on their phone, and not there when nobody knows
     without ["tables", "food"], one of them, both or none: what doesn't go along to who has it. It is always there, so that each of the two can leave something out at the same time, and both are left out
   Everything else is looked up when somebody asks, in the other quarters: so it is always the latest, and nobody types it twice.
     of(W)               the wedding with an empty run sheet, when it has none: everything that was saved before there was one
     dayOf(W)            the whole day, worked out. See below what is in it
     nowOf(D, m)         what is now, what is next and in how many minutes, at minute m of the day. D: a day, or a sheet
     sheetOf(W, id)      all that the page without an account gets, for the one it was given to. No amount, no surname, nobody's own number and no note of another tool is in it
     textOf(sheet)       the same as plain words, for a message
     faults(run)         what is wrong with a quarter, field by field.   tidied(run)  without the things that are as usual again, and with all that has to be there.   mended(run)  only what is right in it
     onDay(W, ask, who)  the wedding with what somebody ticked off, or how late they are. Only live is another one. null: that isn't allowed
   dayOf(W) gives
     { asks,                              the first thing to ask: "hour" when nobody has said when the ceremony is, in words one can read. Then all of it stands around 2 o'clock. null: nothing
       been, open,                        the wedding is over: then nothing is open and nothing is asked any more. And the ids of what is still open, for the page and for the paper: nobody is booked, or somebody has no chair
       at, evening,                       the ceremony and the evening guests, in minutes
       list, out,                         the things of the day in their order, and those that were taken out
       dinner: { n, children, waiting }, later: { n, waiting }, food, needs, tables, noChair,     how many eat and how many more come in the evening, who can't eat what, who needs what, who sits where, who said yes and has no chair (loose: their ids. On her page they are found by name)
       calls,                             everybody who has a number: [{ name, who, phone, id }], in words that may leave the house (bookOut). id: their thing in the list, or null
       given, without, late, usual, stands }   who has it, what they don't get, how late they are, the usual minute of each usual thing, and which of those are there without anybody saying so
   and each thing
     { id, own,                           own: one of theirs, and none of the usual ones
       at, plan, late,                    when it is. plan: when it was planned, and late: so many minutes later, on the day
       long, end,                         how long it takes
       usual, by, on, fixed, theirs,      usual: nobody has said this time, also when it was taken along by another one. theirs: they typed or turned it themselves, and then it only moves when they move it. by: who has: "run" here, "guests" the hour in the details of the day, "money" the supplier's note.  on: what it hangs on, "ceremony", "evening" or null.  fixed: others were told this hour, so it stays when the rest moves
       what, the, where, who, note,       the: what it is called inside a sentence, "the flowers", or as they wrote it. who: [{ id, name, out }]. out: they can't come
       book,                              null, or { name, who, phone, booked, cost }: the cost in Money it belongs to. booked: false when nobody is yet. cost: its id there, or null when there is none
       n, done } */
const { of, dayOf, nowOf, sheetOf, textOf, faults, tidied, mended, onDay, usualBy, nameOfId, hang, behind, isAt, isMany, NONE, USUAL, liveOn } = (() => {
const NONE = { list: [], given: [], live: { on: null, done: {}, late: null }, without: [] }, of = (W) => (W.run ? W : { ...W, run: NONE });

/* ---------- a usual day ----------
   by: so many minutes from what it hangs on. Between the ceremony and the evening guests it gets closer together when there is less time than usual. first: never earlier than that
   the: inside a sentence.   is: "is" or "are" before "at 3 o'clock", and nothing when there is a verb in it.   book: what the cost is called in Money.   names: its plain short form, and nothing else. "Bouquets at 1, Lisa" and "Toasts at 5" are things of their own: whoever writes another word means another thing */
const USUAL = [
  { id: "hair", what: "Hair and make-up", the: "hair and make-up", is: "is", on: "ceremony", by: -330, first: 390, long: 210, book: /hair|make.?up|beaut/i, names: "hair|make-up|makeup|hair and makeup" },
  { id: "flowers", what: "Flowers arrive", the: "the flowers", on: "ceremony", by: -240, first: 480, long: 15, book: /flower|flor(?:ist|al)|bouquet/i, names: "flowers|flower" },
  { id: "cake", what: "Cake arrives", the: "the cake", on: "ceremony", by: -180, first: 510, long: 15, book: /cake/i, names: "cake" },
  { id: "dress", what: "Getting dressed", the: "getting dressed", is: "is", on: "ceremony", by: -90, long: 30, names: "get dressed|dressing" },
  { id: "photographer", what: "Photographer arrives", the: "the photographer", on: "ceremony", by: -60, long: 0, book: /photo/i, names: "photographer|photographers" },
  { id: "car", what: "The car", the: "the car", is: "is", on: "ceremony", by: -45, long: 15, book: /transport|\bcars?\b|limo|bus|coach|taxi/i, names: "car|cars" },
  { id: "guests", what: "Guests arrive", the: "the guests", on: "ceremony", by: -30, long: 30, names: "guests" },
  { id: "ceremony", what: "Ceremony", the: "the ceremony", is: "is", on: "ceremony", by: 0, long: 40, book: /ceremony|celebrant|registrar|church|priest/i, names: "wedding ceremony" },
  { id: "photos", what: "Family photos", the: "the family photos", is: "are", on: "ceremony", by: 40, long: 30, names: "photos|family photo" },
  { id: "onward", what: "On to the venue", the: "the way to the venue", is: "is", on: "ceremony", by: 70, long: 20, book: /transport|\bcars?\b|limo|bus|coach|taxi/i, names: "to the venue" },
  { id: "drinks", what: "Drinks", the: "the drinks", is: "are", on: "ceremony", by: 60, long: 90, names: "drinks reception" },
  { id: "tables", what: "Everybody to their table", the: "getting everybody to their table", on: "ceremony", by: 150, long: 15, names: "tables|to their tables|everybody to their tables" },
  { id: "speeches", what: "Speeches", the: "the speeches", is: "are", on: "ceremony", by: 165, long: 30, names: "speech" },
  { id: "dinner", what: "Dinner", the: "dinner", is: "is", on: "ceremony", by: 195, long: 120, book: /dinner|cater|food|meal/i, names: "wedding dinner" },
  { id: "cut", what: "The cake is cut", the: "cutting the cake", on: "evening", by: -30, long: 15, names: "cake is cut|cake cut|cut cake|cut the cake|cutting the cake|cake cutting" },
  { id: "evening", what: "Evening guests", the: "the evening guests", is: "are", on: "evening", by: 0, long: 0, names: "evening guests arrive" },
  { id: "dance", what: "First dance", the: "the first dance", is: "is", on: "evening", by: 30, long: 10, book: /music|\bband\b|\bdj\b|disco/i, names: "1st dance" },
  { id: "leaves", what: "Photographer leaves", the: "the photographer leaving", on: "evening", by: 60, long: 0, names: "photographer goes" },
  { id: "last", what: "Last song", the: "the last song", is: "is", on: null, by: 1500, long: 0, names: "the last song" },
], OF = new Map(USUAL.map((u, i) => [u.id, { ...u, i }])), bareWords = (t) => G.fold(t).replace(/^(the|our) /, "");
/* the usual thing these words mean: its very name, or the plain short form of it. Written down at the first question: this part is read before there is anything to fold a name with */
const NAMED = new Map(), usualBy = (words) => { if (!NAMED.size) for (const u of USUAL) for (const n of [u.what, ...u.names.split("|")]) NAMED.set(bareWords(n), u.id); return NAMED.get(bareWords(words || "")) || null; };
const five = (n) => Math.round(n / 5) * 5, between = (n, a, b) => Math.min(b, Math.max(a, n)), CHURCH = /church|chapel|cathedral|abbey|parish|regist(?:ry|er)|city hall|\bst\b\.?/i;

/* the two hours all of it stands around, and how much closer together the time between them is than usual (k).  told: somebody has said it */
const hoursOf = (day) => {
  const said = hourOf(day.at, "day"), late = hourOf(day.eveningAt, "evening"), at = said ?? 840, usual = between(at + 360, 1140, Math.max(at + 150, 1290)), evening = late ?? usual;
  return { at, evening, told: said !== null, eveningTold: late !== null, k: between(evening - at, 150, 360) / 360, ends: Math.max(evening, at + 150) }; // ends: dinner needs its time, also when the evening guests come early
};
/* The ceremony and the evening guests stand exactly where somebody has said, however little time there is between them. Only what we put around them gets closer together */
const usually = (u, h, photo) => {
  if (u.id === "ceremony") return h.at; if (u.id === "photographer" && photo) return photo.from; if (u.id === "leaves" && photo) return photo.to; if (u.id === "last") return h.ends + 120 < u.by ? u.by : Math.min(LAST, h.ends + 180);
  if (u.id === "evening") return h.evening; if (u.on === "evening") return h.ends + (u.by < 0 && h.k < .7 ? -15 : u.by); return u.by < 0 ? Math.max(u.first && h.at > u.first + 60 ? u.first : 0, h.at + u.by) : h.at + after(u, h.k);
};
/* Less time than usual until the evening guests: that comes off the drinks, which have an hour and a half. Nothing begins before the ceremony is over, and the tables and the speeches keep their time before dinner. Only when it is very tight all of it gets closer together */
const after = (u, k) => { const dinner = five(195 * k); return k >= .72 ? (u.by <= 70 ? u.by : dinner - 195 + u.by) : Math.max(five(u.by * k), u.id === "drinks" ? 45 : u.by <= 70 ? 40 : 0); };
/* what is kept, as a minute of the day. The other way round it is hang(): m as it is kept for this thing. Whatever is before the evening hangs on the ceremony, and the end of the night on nothing */
const AT = /^(ceremony|evening)([+-]\d{1,4})$/, minuteOf = (at, h) => { const m = AT.exec(at); return between(m ? h[m[1] === "ceremony" ? "at" : "evening"] + +m[2] : at, 0, LAST); };
const hang = (W, id, m) => {
  const h = hoursOf(W.day), u = OF.get(id); m = between(Math.round(m), 0, LAST); if (u ? !u.on || photoOf(W) && /^(photographer|leaves)$/.test(id) : !h.told || m >= 1440) return m; const on = u ? u.on : m >= h.evening && h.eveningTold ? "evening" : "ceremony", by = m - (on === "ceremony" ? h.at : h.evening); return `${on}${by < 0 ? "-" : "+"}${Math.abs(by)}`;
};

/* ---------- what the other tools know ---------- */
/* the cost that belongs to it: the one that has somebody, before one that is only a guess. One they have taken off the list again is none */
const costOf = (W, re) => { const l = W.money.costs.filter((c) => c.state !== "cancelled" && c.state !== "aside" && re.test(c.name)); return l.find((c) => c.state === "agreed" && c.who) || l.find((c) => c.who) || l[0] || null; };
const bookOf = (c, name) => ({ name: c?.name || name, who: c?.who || null, phone: c?.phone || null, booked: !!c && (c.state === "agreed" || c.pays.some((p) => p.paid)), cost: c?.id || null });
const photoOf = (W) => { const c = costOf(W, OF.get("photographer").book); return c?.note ? spanOf(c.note) : null; };
const NOTTHERE = /outfit|\bdress(?:es)?\b|\bsuits?\b|\brings?\b|invit|station|insur|honeymoon|licen[cs]e|gift|favou?r|hen\b|stag\b|save the date|legal|surprise|secret/i; // "catering" has a ring in it, and a hairdresser a dress
const KIND = { hair: "Hair and make-up", flowers: "Flowers", cake: "Cake", photographer: "Photography", car: "Transport", onward: "Transport", ceremony: "Ceremony", dinner: "Dinner and drinks", dance: "Music" };
/* Whom one can call goes to everybody who has the page, so nothing the couple noted for themselves in Money goes along. For what every wedding has there is the usual word, "Photography", whatever they called it; for the rest their own, without what stands in brackets and without a sum: "Videographer (2k, Mam pays)" is "Videographer". What is a surprise stays one.
   And the number is a number: "ask Mara" is none, and "087 555 0119 (owes us 50)" is only the first half */
const SUM = /[€£$]\s?\d[\d.,]*k?\b|\b\d[\d.,]*\s?(?:k\b|euros?\b|pounds?\b|dollars?\b|quid\b|[€£$])|\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{3,}\b/gi, outward = (t) => String(t || "").replace(/\([^)]*\)/g, " ").replace(SUM, " ").replace(/\s{2,}/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[\s,.:;-]+|(?:[\s,:;-]|\s(?:for|at|about|from|only))+$/gi, "");
const numberOf = (t) => String(t || "").replace(/\([^)]*\)/g, (m) => (/^\(\s*\d{1,5}\s*\)$/.test(m) ? m : " ")).replace(/\bext(?:ension)?\b\.?|[^\d+()\s.,/-]+/gi, (m) => (/^ext/i.test(m) ? "ext." : " ")).replace(/\s+([,.])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,./-]+|[\s,./(-]+$/g, "");
const bookOut = (c, id = null) => { const phone = numberOf(c?.phone), who = outward(c?.who); return !c || !who || phone.replace(/\D/g, "").length < 3 || /surprise|secret/i.test(c.name) ? null : { name: KIND[id] || outward(c.name) || who, who, phone, id }; };

/* one of them on the list, coming or not, or one of the two. null: nobody there has this id any more */
const finder = (W) => { const by = new Map(W.people.households.flatMap((h) => h.people.map((p) => [p.id, { id: p.id, name: fullOf(h, p), out: p.reply === "no" }]))); Couple.seats(W.day).forEach((n, i) => by.set(PAIR[i], { id: PAIR[i], name: n, out: false })); return (id) => by.get(id) || null; };
const fullOf = (h, p) => (p.first ? `${p.first} ${p.last}`.trim() : G.called(h, p)), nameOfId = (W, id) => finder(W)(id)?.name || "";
const folk = (W) => {
  const at = new Map(W.room.tables.flatMap((t) => t.seats.flatMap((id) => (id ? [[id, t.name]] : [])))), all = [...W.people.us.map((p, i) => ({ id: PAIR[i], name: Couple.seats(W.day)[i], ...p, reply: "yes", needs: null })), ...[...mayCome(W.people).values()].map(({ h, p }) => ({ ...p, name: fullOf(h, p) }))], name = new Map(all.map((p) => [p.id, p.name])), table = (p) => at.get(p.id) || null, sure = new Set(all.filter((p) => p.reply === "yes").map((p) => p.id)), free = at.size > 2 ? all.filter((p) => p.reply === "yes" && !at.has(p.id)) : []; // on the sign stands who said yes, and so it is here: whoever hasn't answered may have a chair, but "dinner for 60" with 67 names beside it would make somebody count again
  return {
    food: all.filter((p) => p.diet || p.allergy).map((p) => ({ id: p.id, name: p.name, eats: [p.allergy, p.diet].filter(Boolean).join(", "), allergy: !!p.allergy, table: table(p) })), needs: all.filter((p) => p.needs).map((p) => ({ id: p.id, name: p.name, needs: p.needs, table: table(p) })),
    tables: W.room.tables.filter((t) => t.seats.some((id) => sure.has(id))).map((t) => ({ id: t.id, name: t.name, ids: t.seats.filter((id) => sure.has(id)), who: t.seats.filter((id) => sure.has(id)).map((id) => name.get(id)) })), noChair: free.map((p) => p.name), loose: free.map((p) => p.id),
  };
};

/* ---------- the day ---------- */
const liveOn = (W) => (W.run?.live?.on && W.run.live.on === W.day.day ? W.run.live : NONE.live), days = new WeakMap();
const dayOf = (W) => { if (!days.has(W)) days.set(W, workOut(W)); return days.get(W); };
const workOut = (W) => {
  const run = W.run || NONE, h = hoursOf(W.day), photo = photoOf(W), live = liveOn(W), had = new Map(run.list.map((x) => [x.id, x])), find = finder(W), n = heads(W), f = G.facts(guestsOf(W)), usual = Object.fromEntries(USUAL.map((u) => [u.id, usually(u, h, photo)]));
  const place = W.day.place || "", rite = costOf(W, OF.get("ceremony").book), there = had.get("ceremony")?.where || (rite?.who && CHURCH.test(rite.who) ? rite.who : ""), two = !!there && G.fold(there) !== G.fold(place); // two: they get married in one place and eat in another
  if (two) usual.drinks = Math.max(usual.onward + 15, Math.min(usual.drinks + 30, usual.tables - 15)); for (const k in usual) usual[k] = between(usual[k], 0, LAST);
  const later = f.eveningYes || f.eveningWaiting || f.eveningNotInvited, some = (u) => (u.id === "onward" ? two : u.id === "evening" ? h.eveningTold && !!W.day.eveningAt || later : true);
  const one = (id) => {
    const u = OF.get(id), x = had.get(id) || { id }, own = !u, told = id === "ceremony" ? h.told && "guests" : id === "evening" ? h.eveningTold && "guests" : /^(photographer|leaves)$/.test(id) && photo ? "money" : null, moved = x.at !== undefined && id !== "ceremony" && id !== "evening", plan = moved ? minuteOf(x.at, h) : usual[id];
    const theirs = moved && typeof x.at === "number", by = theirs ? "run" : moved ? null : told || null, fixed = id === "guests" || id === "evening" || !moved && by === "money", done = live.done[id] ?? null, late = live.late && done === null && !fixed && plan >= live.late.from ? live.late.by : 0, long = x.long ?? u?.long ?? 0, c = u?.book ? costOf(W, u.book) : null;
    return {
      id, own, at: plan + late, plan, late, long, end: plan + late + long, usual: by === null, by, on: moved ? AT.exec(x.at)?.[1] || null : own || told === "money" ? null : u.on, fixed, theirs,
      what: x.what || (id === "dress" && Couple.known(W.day) ? `${W.day.couple[0]} gets dressed` : id === "onward" && place ? `On to ${place}` : u.what), the: x.what || u.the, where: x.where || (id === "ceremony" && two ? there : ""), who: (x.who || []).map(find).filter(Boolean), note: x.note || "", gone: !!x.gone,
      book: u?.book ? bookOf(c, KIND[id]) : null, n: id === "dinner" || id === "tables" ? n.adults + n.children : id === "evening" ? f.eveningYes : null, done,
    };
  };
  const all = [...USUAL.filter((u) => some(u) || had.has(u.id)).map((u) => one(u.id)), ...run.list.filter((x) => !OF.has(x.id) && x.what && x.at !== undefined).map((x) => one(x.id))], place1 = new Map(all.map((x, i) => [x.id, i])), list = all.filter((x) => !x.gone).sort((a, b) => a.at - b.at || place1.get(a.id) - place1.get(b.id));
  const calls = [], met = new Set(), call = (c, id) => { const o = bookOut(c, id); if (!o || met.has(o.who)) return; met.add(o.who); calls.push(o); }; for (const x of list) if (x.book?.who) call(x.book, x.id); for (const c of W.money.costs) if (c.state === "agreed" && !NOTTHERE.test(c.name)) call(c, null);
  const { food, needs, tables, noChair, loose } = folk(W), been = !!W.day.day && !!W.day.today && W.day.today > W.day.day, open = been ? [] : list.filter((x) => (x.book ? !x.book.who : x.id === "tables" && noChair.length > 0)).map((x) => x.id);
  return { asks: h.told || been ? null : "hour", been, open, at: h.at, evening: h.evening, list, out: all.filter((x) => x.gone), dinner: { n: n.adults + n.children, children: n.children, waiting: n.adultsWaiting + n.childrenWaiting }, later: { n: f.eveningYes, waiting: f.eveningWaiting + f.eveningNotInvited }, food, needs, tables, noChair, loose, calls, given: run.given, without: run.without || [], late: live.late, usual, stands: USUAL.filter(some).map((u) => u.id) };
};
/* What goes along when somebody moves this one and what comes after it: up to the next hour that others were told, which is the ceremony, the evening guests, or the end of the night. Those stay, and so does what hangs on the evening guests, and every hour they typed themselves: that is a promise to somebody. typed: exactly those that stay for that reason */
const behind = (D, id, typed = false) => { const i = D.list.findIndex((x) => x.id === id), l = D.list.slice(i + 1), end = l.findIndex((x) => ["ceremony", "evening", "last"].includes(x.id)); return i < 0 ? [] : l.slice(0, end < 0 ? l.length : end).filter((x) => !x.fixed && x.theirs === typed && (x.on !== "evening" || (D.list[i].on || OF.get(id)?.on) === "evening")).map((x) => x.id); };
/* "Drinks are at 3:15", "Flowers arrive at 10 o'clock": the thing with its hour, as the start of a sentence. Their own words are taken as they are: "Granny's lift is at 1 o'clock", "Collect the rings at noon" */
const DOING = /^(?:collect|pick|bring|set|put|call|take|get|light|meet|leave|go|check|give|ring|move|hand|tell|drop|open|close|start|serve|cut|turn|pack|feed|walk|drive|order|on to) | (?:gets?|arrives?|leaves?|goes|collects?|brings?|picks?|sets?|takes?|drives?|meets?|is|are|comes?|begins?|starts?|ends?|needs?|wants?|has|have|will|must|can|sings?|plays?|reads?|says?|speaks?|calls?|rings?|gives?|tells?|opens?|closes?|turns?|moves?|helps?|walks?|waits?|eats?|does|do|makes?|puts?|lights?|cuts?|serves?|drops?|hands?|checks?|sits?|stands?) /i, PLENTY = ["flowers", "guests", "photos", "drinks", "speeches", "evening"];
const isMany = (x) => (x.own || x.the === x.what ? /[^su'’]s$/i.test(x.what) && !/^(?:the |a |an )?\S+['’]s /i.test(x.what) : PLENTY.includes(x.id)), isAt = (x, m = x.at) => { const verb = !x.own && x.the !== x.what || x.id === "dress" ? (x.what === OF.get(x.id).what ? OF.get(x.id).is || "" : "") : DOING.test(`${x.what} `) ? "" : isMany(x) ? "are" : "is"; return `${x.what}${verb && " " + verb} at ${spoken(m)}`; };

/* ---------- on the day ---------- */
/* now: whatever has begun and isn't over or ticked off. next: the first that is still to come */
const nowOf = (D, m) => { const open = D.list.filter((x) => x.done === null), next = open.find((x) => x.at > m) || null, now = open.filter((x) => x.at <= m && (x.end > m || x.at > m - 15)); return { now, next, in: next ? next.at - m : null }; };
const onDay = (W, ask, who = null) => {
  const run = W.run || NONE, D = dayOf(W), live = liveOn(W), put = (more) => ({ ...W, run: { ...run, live: { on: W.day.day, done: live.done, late: live.late, ...more } } }), whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b; if (!W.day.day || !ask || typeof ask !== "object") return null;
  if (Array.isArray(ask.done)) { const [id, m] = ask.done; if (!D.list.some((x) => x.id === id) || m !== null && !whole(m, 0, LAST)) return null; const { [id]: was, ...done } = live.done; return put({ done: m === null ? done : { ...done, [id]: m } }); }
  if (ask.late === null) return put({ late: null }); if (ask.late && whole(ask.late.from, 0, LAST) && whole(ask.late.by, 1, 240)) return put({ late: { from: ask.late.from, by: ask.late.by, ...(who && D.given.some((g) => g.id === who) && { who }) } }); return null;
};
/* The suppliers' numbers are in it, because that is whom one rings on the day. A guest gave theirs to the couple, and nobody else gets it. Nor anybody's surname: "Aoife B." at a table and beside what she can't eat, and "Aoife" for who looks after something, unless there are two of them.
   What a guest needs is in it, because "where is Nana, who has to sit near the door" is the first thing somebody asks on the day. What the couple left out (without) isn't, nor who hasn't answered yet: that is for the two of them */
const saidBy = (D) => (D.late && D.late.who && D.given.find((g) => g.id === D.late.who)?.name) || "", sheetOf = (W, id) => {
  const D = dayOf(W), to = D.given.find((g) => g.id === id); if (!to) return null; const { day } = W, people = W.people.households.flatMap((h) => h.people.map((p) => [p.id, h, p])), firsts = new Map(); for (const [, , p] of people) if (p.first && p.reply !== "no") firsts.set(G.fold(p.first), (firsts.get(G.fold(p.first)) || 0) + 1); for (const n of Couple.named(day)) firsts.set(G.fold(n), (firsts.get(G.fold(n)) || 0) + 1);
  const cut = new Map(people.map(([id, h, p]) => [id, p.first && p.last ? `${p.first} ${[...p.last][0].toUpperCase()}.` : G.called(h, p)])), first = new Map(people.map(([id, h, p]) => [id, p.first && firsts.get(G.fold(p.first)) < 2 ? p.first : cut.get(id)])); Couple.seats(day).forEach((n, i) => { cut.set(PAIR[i], n); first.set(PAIR[i], n); });
  const goes = (k) => !D.without.includes(k);
  return {
    v: 1, to: { name: first.get(id) || to.name }, title: Couple.guest(day), couple: Couple.known(day) ? [...day.couple] : null, day: day.day, place: day.place || "", where: day.where || "", late: D.late && { from: D.late.from, by: D.late.by, ...(saidBy(D) && { who: first.get(D.late.who) || saidBy(D) }) }, dinner: { n: D.dinner.n, children: D.dinner.children }, later: { n: D.later.n },
    food: goes("food") ? D.food.map(({ id, eats, allergy, table }) => ({ name: cut.get(id), eats, allergy, table: goes("tables") ? table : null })) : [], needs: goes("food") ? D.needs.map(({ id, needs, table }) => ({ name: cut.get(id), needs, table: goes("tables") ? table : null })) : [], tables: goes("tables") ? D.tables.map((t) => ({ name: t.name, who: t.ids.map((id) => cut.get(id)) })) : [], loose: goes("tables") ? D.loose.map((id) => cut.get(id)) : [], calls: D.calls.map(({ name, who, phone, id }) => ({ name, who, phone, id })),
    list: D.list.map((x) => ({ id: x.id, at: x.at, plan: x.plan, late: x.late, long: x.long, end: x.end, usual: x.usual, fixed: x.fixed, what: x.what, where: x.where, who: x.who.filter((p) => !p.out).map((p) => first.get(p.id)), mine: x.who.some((p) => p.id === id), note: x.note, call: ((o) => o && { who: o.who, phone: o.phone })(bookOut(x.book, x.id)), n: x.n, done: x.done })),
  };
};
/* am and pm stand where the day turns from one to the other, as on the paper */
const dated = (iso) => { const [y, m, d] = iso.split("-").map(Number), at = new Date(Date.UTC(y, m - 1, d)); return `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][at.getUTCDay()]} ${d} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`; };
const textOf = (s) => [`${s.title}${s.place ? `, ${s.place}` : ""}`, ...(s.day ? [dated(s.day)] : []), "", ...s.list.map((x, i, l) => `${clock(x.at, !i || Math.floor(x.at / 720) !== Math.floor(l[i - 1].at / 720))}  ${x.what}${x.n ? `, ${x.n}` : ""}${x.where ? `, ${x.where}` : ""}${x.who.length ? ` (${x.who.join(", ")})` : ""}${x.call ? `, ${x.call.who} ${x.call.phone}` : ""}${x.note ? `. ${x.note}` : ""}`), ...[["Can't eat", s.food, "eats"], ["Needs", s.needs, "needs"]].flatMap(([head, l, k]) => (l?.length ? ["", head, ...l.map((p) => `${p.name}: ${p[k]}${p.table ? `, ${p.table}` : ""}`)] : []))].join("\n");

/* ---------- what may never be ---------- */
const ID = /^[\w-]{1,80}$/, isPair = (id) => id === PAIR[0] || id === PAIR[1], FIELDS = ["id", "at", "long", "what", "where", "who", "note", "gone"];
const faults = (run) => {
  const bad = [], obj = (x) => !!x && typeof x === "object" && !Array.isArray(x), must = (ok, say) => { if (!ok && bad.length < 50) bad.push(`run sheet: ${say}`); }, whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b, words = (t, most) => typeof t === "string" && t.trim() !== "" && [...t].length <= most && !/[\n\r]/.test(t); // a flower is one sign, as where it was cut
  if (!obj(run) || !Array.isArray(run.list) || !Array.isArray(run.given) || !obj(run.live) || !obj(run.live.done)) return ["run sheet: it has another shape"]; must(run.list.length <= 200, "more than 200 things"); must(run.given.length <= 12, "given to more than 12"); must(run.without === undefined || Array.isArray(run.without) && run.without.every((k, i, l) => (k === "tables" || k === "food") && l.indexOf(k) === i), "what doesn't go along is neither the tables nor the food"); must(new Set(run.list.map((x) => x?.id)).size === run.list.length, "a thing is in it twice"); must(new Set(run.given.map((x) => x?.id)).size === run.given.length, "somebody has it twice");
  for (const x of run.list) {
    if (!obj(x) || typeof x.id !== "string" || !ID.test(x.id)) { must(false, "a thing without an id"); continue; } const u = OF.get(x.id), no = (k) => x[k] === undefined; must(Object.keys(x).every((k) => FIELDS.includes(k)), `${x.id} has a field nobody knows`);
    must(no("at") || whole(x.at, 0, LAST) || typeof x.at === "string" && AT.test(x.at) && Math.abs(+AT.exec(x.at)[2]) <= LAST, `${x.id}: its time can't be read`); must(no("at") || x.id !== "ceremony" && x.id !== "evening", `${x.id}: its hour stands in the details of the day`); must(no("long") || whole(x.long, 0, 1440), `${x.id}: how long isn't whole minutes`);
    must(no("what") || words(x.what, 120), `${x.id}: what isn't words`); must(no("where") || words(x.where, 120), `${x.id}: where isn't words`); must(no("note") || words(x.note, 500), `${x.id}: the note isn't words`); must(no("gone") || x.gone === true, `${x.id}: gone is only ever true`); must(no("who") || Array.isArray(x.who) && whole(x.who.length, 1, 12) && x.who.every((id) => typeof id === "string" && (ID.test(id) || isPair(id))) && new Set(x.who).size === x.who.length, `${x.id}: who isn't a list of people`);
    must(u || !/^wr-/.test(x.id) || !no("what") && !no("at"), `${x.id}: one of their own without words or a time`);
  }
  for (const g of run.given) must(obj(g) && typeof g.id === "string" && (ID.test(g.id) || isPair(g.id)) && words(g.name, 120) && G.isDate(g.on), "somebody it was given to has no id, no name or no day");
  const { on, done, late } = run.live; must(on === null || G.isDate(on), "the day it was written for is none"); must(Object.keys(done).length <= 200 && Object.entries(done).every(([id, m]) => ID.test(id) && whole(m, 0, LAST)), "something is ticked off at no minute"); must(late === null || obj(late) && whole(late.from, 0, LAST) && whole(late.by, 1, 240) && (late.who === undefined || ID.test(late.who) || isPair(late.who)), "how late they are can't be read"); return bad;
};
const tidied = (run) => { let r = run; if (r.list.some((x) => Object.keys(x).length < 2)) r = { ...r, list: r.list.filter((x) => Object.keys(x).length > 1) }; if (!r.without) r = { ...r, without: [] }; return r; };
/* what two versions of it have made together, or what somebody else wrote: whatever is right in it stays, field by field */
const mended = (run) => {
  const fine = (r) => !faults({ ...NONE, ...r }).length, list = [], given = [], obj = (x) => !!x && typeof x === "object" && !Array.isArray(x), l = obj(run.live) ? run.live : {};
  for (const x of Array.isArray(run.list) ? run.list : []) { if (!obj(x) || list.length >= 200 || list.some((y) => y.id === x.id)) continue; const y = Object.fromEntries(Object.entries(x).filter(([k, v]) => k === "id" || fine({ list: [{ id: "car", [k]: v }] }) && !(k === "at" && (x.id === "ceremony" || x.id === "evening")))); if (fine({ list: [y] })) list.push(y); }
  for (const x of Array.isArray(run.given) ? run.given : []) if (given.length < 12 && fine({ given: [...given, x] })) given.push(x);
  const on = fine({ live: { ...NONE.live, on: l.on } }) ? l.on : null, late = fine({ live: { ...NONE.live, late: l.late } }) ? l.late : null; return { list, given, without: ["tables", "food"].filter((k) => Array.isArray(run.without) && run.without.includes(k)), live: { on, late, done: Object.fromEntries(Object.entries(obj(l.done) ? l.done : {}).filter(([id, m]) => fine({ live: { ...NONE.live, done: { [id]: m } } })).slice(0, 200)) } };
};
return { of, dayOf, nowOf, sheetOf, textOf, faults, tidied, mended, onDay, usualBy, nameOfId, hang, behind, isAt, isMany, NONE, USUAL, liveOn };
})();
/* --- run/changes.js --- */
/* ===== every change of the run sheet =====
   Each takes a wedding whose run and day are copies of its own, changes them, and gives back the sentence to show. null: nothing changed, or it is not there any more. m is always a minute of the day (words.js).
     the day     hour("ceremony" | "evening", m)  for all the tools: it stands in the details of the day, and what hangs on it goes along. What they typed or turned themselves is a promise to somebody: it stays, and so does what is booked
                 move(id, m, after)  after: what comes after it goes along, up to the next hour that others were told, but for what they typed themselves      long(id, minutes, after)      usual(id)  its time is as usual again
                 these([ids], by)  only these, all by as many minutes
     things      add(line, id)  line: what readLine() made of some words, or the same with where and note. A usual thing is moved or comes back, and is never there twice.  id: from newOwn(), or none      out(id)      back(id)
     words       say(id, words)  "" for a usual one: as usual      place(id, words)      note(id, words)      who(id, [ids])
     sharing     give(id, on, name)  id: a guest, or one of the couple. name: for somebody who isn't on the list, with an id from newOwn()      take(id)      along("tables" | "food", true | false)  whether that goes along to who has it
     on the day  done(id, m | null)      late({ from, by } | null)
   said(was, is)        the sentence for what came from the page of whoever has it. null: nothing one would tell
   move(S, "ceremony", m, "alone")   only the ceremony, or the evening, gets another hour. Without "alone" all that hangs on it goes along
   movedWith(was, is)   how many things have another time, when another tool changed the hour
   stayed(D0, D)        two days, before and after the ceremony or the evening got another hour: { ids, by, text, clash }.  ids: what they typed themselves and would have gone along otherwise, for these(ids, by).  text: "Granny's lift and the speeches stayed."  clash: "Speeches at 4:45 are in the middle of drinks.", when one of them stands in the way now
   clash(D0, D, ids)    the same for any other change
   back(was, is)        after Undo: the wedding before it and after it. What is true again, "Drinks are at 3 o'clock again.", or null when it was about something else
   lasts(n)             "30 minutes", "an hour and 30 minutes" */
const { CHANGE, said, movedWith, stayed, clash, back, newOwn, lasts } = (() => {
const FIELDS = ["id", "at", "long", "what", "where", "who", "note", "gone"], minute = (m) => Number.isInteger(m) && m >= 0 && m <= LAST, onItsOwn = (id) => id === "ceremony" || id === "evening";
/* the day as it is now. S is written into, so it is worked out anew each time */
const now = (S) => dayOf({ ...S }), kept = (S, id) => S.run.list.find((x) => x.id === id), inDay = (D, id) => D.list.find((x) => x.id === id), anywhere = (D, id) => inDay(D, id) || D.out.find((x) => x.id === id);
/* changes what is kept of one thing. undefined: as usual again. With nothing left to say about it, it leaves the list */
const set = (S, id, patch) => {
  const l = S.run.list, i = l.findIndex((x) => x.id === id); if (i < 0 && l.length >= 200) return false; const x = { ...(i < 0 ? { id } : l[i]), ...patch }, next = Object.fromEntries(FIELDS.filter((k) => x[k] !== undefined).map((k) => [k, x[k]]));
  if (Object.keys(next).length < 2) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(next); else l[i] = next; return true;
};
/* the time of one that is taken along, or kept where it was. Theirs stays theirs, a number. For all others nobody has said it: it hangs on the ceremony or the evening, and it is nothing when it comes out where it usually is, and stands there without a word from anybody */
const at = (S, D, id, m) => ({ at: inDay(D, id)?.theirs ? m : D.usual[id] === m && D.stands.includes(id) ? undefined : hang(S, id, m) });
const shift = (S, D, ids, by) => ids.filter((id) => { const m = inDay(D, id).plan + by; return minute(m) && set(S, id, at(S, D, id, m)); }).length, along = (n) => (n ? `, and ${many(n)} after that moved with it` : "");
const many = (n) => (n === 1 ? "one thing" : `${n} things`), names = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const lasts = (n) => { const h = Math.floor(n / 60), m = n % 60; return [h && (h === 1 ? "an hour" : `${h} hours`), m && (m === 1 ? "a minute" : `${m} minutes`)].filter(Boolean).join(" and ") || "no time at all"; };
const firstOf = (S, id) => { const i = PAIR.indexOf(id), o = i < 0 && G.personBy(S.people, id); return i >= 0 ? Couple.seats(S.day)[i] : o ? G.called(o.h, o.p) : ""; };
/* how an hour goes into the details of the day: the way they write it there, and always so that it is read as this one again */
const hourWords = (m, when, was) => { const day = `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, half = m % 60 ? clock(m, true) : clock(m, true).replace(":00", ""); return [/^(1[3-9]|2[0-3])[:.]\d\d$/.test((was || "").trim()) && day, spoken(m), half, day].find((t) => t && hourOf(t, when) === m) || null; };
const newOwn = () => { const c = globalThis.crypto; if (c.randomUUID) return `wr-${c.randomUUID()}`; const b = c.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return `wr-${[h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-")}`; };
const movedWith = (was, is) => { const old = new Map(dayOf(was).list.map((x) => [x.id, x.plan])); return dayOf(is).list.filter((x) => !onItsOwn(x.id) && old.has(x.id) && old.get(x.id) !== x.plan).length; };

const CHANGE = {
  hour: (S, which, m, alone = false) => {
    if (!onItsOwn(which) || !minute(m)) return null; const [key, when] = which === "ceremony" ? ["at", "day"] : ["eveningAt", "evening"], words = hourWords(m, when, S.day[key]); if (!words || hourOf(S.day[key], when) === m) return null;
    const was = { ...S, day: { ...S.day } }, D = now(S); S.day[key] = words; if (alone) for (const x of D.list) if (!onItsOwn(x.id)) { const N = now({ ...S }), y = inDay(N, x.id); if (y && y.plan !== x.plan) set(S, x.id, at(S, N, x.id, x.plan)); } const n = alone ? 0 : movedWith(was, { ...S }), stay = alone ? "" : stayed(D, now(S)).own; return `${which === "ceremony" ? "The ceremony is" : "The evening guests come"} at ${spoken(m)} now${n ? `, so ${many(n)} moved with ${which === "ceremony" ? "it" : "them"}` : alone ? ", and everything else stays" : ""}.${stay && ` ${stay}`}`;
  },
  move: (S, id, m, after = false) => {
    if (onItsOwn(id)) return CHANGE.hour(S, id, m, after === "alone"); const D = now(S), x = inDay(D, id), by = x && minute(m) ? m - x.plan : 0; if (!by || !set(S, id, { at: m })) return null;
    return `${isAt(x, m)} now${along(after ? shift(S, D, behind(D, id), by) : 0)}.`;
  },
  /* these ones and nobody else, all by as much: "The family photos and the drinks are 30 minutes later now." */
  these: (S, ids, by) => { const D = now(S), l = [].concat(ids).filter((id) => inDay(D, id) && !onItsOwn(id)); return Number.isInteger(by) && by && l.length && shift(S, D, l, by) ? `${l.length > 2 ? `${l.length} things` : ((t) => t[0].toUpperCase() + t.slice(1))(names(l.map((id) => (id === "tables" && inDay(D, id).the !== inDay(D, id).what ? "the tables" : inDay(D, id).the))))} ${l.length > 1 || l[0] === "tables" || isMany(inDay(D, l[0])) ? "are" : "is"} ${lasts(Math.abs(by))} ${by > 0 ? "later" : "earlier"} now.` : null; },
  long: (S, id, minutes, after = false) => {
    const D = now(S), x = inDay(D, id); if (!x || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440 || minutes === x.long || !set(S, id, { long: minutes === USUAL.find((u) => u.id === id)?.long ? undefined : minutes })) return null;
    return `${x.what}: ${lasts(minutes)} now${along(after ? shift(S, D, behind(D, id), minutes - x.long) : 0)}.`;
  },
  usual: (S, id) => { const D = now(S); if (!inDay(D, id) || !D.stands.includes(id) || kept(S, id)?.at === undefined) return null; set(S, id, { at: undefined }); return `${isAt(inDay(now(S), id))} again, as usual.`; },
  add: (S, line, id = newOwn()) => {
    if (!line) return null; const D = now(S), more = { ...(line.long != null && { long: line.long }), ...(line.who?.length && { who: line.who.slice(0, 12) }) };
    if (line.id) { // one of the usual ones: it is there and moves, or it comes back
      const was = JSON.stringify([S.run.list, S.day]), there = !!inDay(D, line.id); if (!set(S, line.id, { gone: undefined, ...more })) return null; const say = line.at == null ? null : onItsOwn(line.id) ? CHANGE.hour(S, line.id, line.at) : void set(S, line.id, { at: line.at });
      const x = inDay(now(S), line.id); return !x || JSON.stringify([S.run.list, S.day]) === was ? null : say || `${isAt(x)}${there ? " now" : ""}.`;
    }
    const what = G.clean(line.what, 120), where = G.clean(line.where, 120), note = G.clean(line.note, 500); if (!what || !minute(line.at) || anywhere(D, id)) return null;
    /* a bare 10 that is taken for the evening says so: it could just as well have been the morning */ const night = (line.bare ?? line.other != null) && line.at >= 1080;
    return set(S, id, { at: line.at, what, ...more, ...(where && { where }), ...(note && { note }) }) ? `${night ? isAt(inDay(now(S), id)).replace(/ at [^ ]+(?: o'clock)?$/, ` at ${spoken(line.at, true)}`) : isAt(inDay(now(S), id))}.` : null;
  },
  out: (S, id) => { const x = inDay(now(S), id); return x && set(S, id, { gone: true }) ? `You took out ${x.the}.` : null; },
  back: (S, id) => { if (!now(S).out.some((x) => x.id === id)) return null; set(S, id, { gone: undefined }); return `${isAt(inDay(now(S), id))} again.`; },
  say: (S, id, words) => {
    const x = anywhere(now(S), id), t = G.clean(words, 120), usual = x && !x.own && anywhere(now({ ...S, run: { ...S.run, list: S.run.list.map((y) => (y.id === id ? { ...y, what: undefined } : y)) } }), id).what; if (!x || x.own && !t || (t || usual) === x.what) return null;
    return set(S, id, { what: !t || t === usual ? undefined : t }) ? `${x.what}: it says ${t || usual} now.` : null;
  },
  place: (S, id, words) => { const x = anywhere(now(S), id), t = G.clean(words, 120); return !x || t === (kept(S, id)?.where || "") || !set(S, id, { where: t || undefined }) ? null : t ? `${x.what}: ${t} now.` : `${x.what}: it doesn't say where any more.`; },
  note: (S, id, words) => { const x = anywhere(now(S), id), t = G.clean(words, 500); return !x || t === x.note || !set(S, id, { note: t || undefined }) ? null : t ? `You ${x.note ? "changed the" : "wrote a"} note for ${x.the}.` : `The note for ${x.the} is gone.`; },
  who: (S, id, ids) => {
    const x = anywhere(now(S), id), l = [...new Set(ids || [])].filter((k) => firstOf(S, k)).slice(0, 12), had = kept(S, id)?.who || []; if (!x || l.length === had.length && l.every((k, i) => k === had[i]) || !set(S, id, { who: l.length ? l : undefined })) return null;
    return l.length ? `${names(l.map((k) => firstOf(S, k)))} look${l.length > 1 ? "" : "s"} after ${x.the} now.` : `Nobody looks after ${x.the} now.`;
  },
  give: (S, id, on, name = "") => { const n = G.clean(name, 120) || nameOfId(S, id), l = S.run.given; if (!n || !G.isDate(on) || l.length >= 12 || l.some((g) => g.id === id)) return null; l.push({ id, name: n, on }); return `${whose(firstOf(S, id) || n)} link works now.`; },
  take: (S, id) => { const i = S.run.given.findIndex((g) => g.id === id); if (i < 0) return null; const [g] = S.run.given.splice(i, 1); return `${whose(firstOf(S, id) || g.name)} link opens nothing now.`; },
  along: (S, what, goes) => {
    if (what !== "tables" && what !== "food") return null; const not = S.run.without || [], l = ["tables", "food"].filter((k) => (k === what ? !goes : not.includes(k))); if (l.length === not.length) return null; S.run.without = l; return `${what === "tables" ? "Who sits where" : "What people can't eat or need"} ${goes ? "goes along again" : "doesn't go along now"}.`;
  },
  done: (S, id, m) => onIt(S, { done: [id, m] }), late: (S, late) => onIt(S, { late }),
};
/* ---------- what stays, and what stands in the way ----------
   A usual thing hangs on what it always does. One of their own hangs on the evening when it is after the evening guests, and otherwise on the ceremony. The night after midnight hangs on nothing */
const cap = (t) => t && t[0].toUpperCase() + t.slice(1), bare = (x) => x.the.replace(/^the /, ""), hangsOn = (D, x) => (x.plan >= 1440 ? null : USUAL.find((u) => u.id === x.id)?.on ?? (x.own ? (x.plan >= D.evening && inDay(D, "evening")?.by === "guests" ? "evening" : "ceremony") : null));
const stayed = (D0, D) => {
  const which = D0.at !== D.at ? "ceremony" : D0.evening !== D.evening ? "evening" : null, none = { ids: [], by: 0, text: "", own: "", clash: "" }; if (!which || inDay(D0, which)?.usual !== false) return none; /* before that it was only our guess */
  const old = new Map(D0.list.map((x) => [x.id, x.plan])), same = (x) => old.get(x.id) === x.plan, mine = D.list.filter((x) => x.theirs && same(x) && hangsOn(D0, x) === which), told = [...new Set(D.list.filter((x) => x.fixed && x.id !== which && same(x) && (which === "ceremony" || x.plan >= Math.min(D0.evening, D.evening))).map((x) => (x.id === "leaves" ? "the photographer" : x.the)))];
  const l = mine.map((x) => x.the), own = l.length > 2 ? `${l.length} of your own times stayed.` : l.length ? `${cap(names(l))} stayed.` : ""; return { ids: mine.map((x) => x.id), by: which === "ceremony" ? D.at - D0.at : D.evening - D0.evening, own, text: l.length && l.length + told.length > 2 ? own : l.length + told.length ? `${cap(names([...l, ...told]))} stayed.` : "", clash: clash(D0, D, mine.map((x) => x.id)) };
};
/* Something begins in the middle of something else, and didn't before. Something of their own beside the drinks or dinner is as it should be, but nobody can do anything while the ceremony is on. Or it was after the ceremony, and is before it now */
const NEXT1 = { photos: "drinks", drinks: "tables", speeches: "dinner", dinner: "cut" }, during = (D, x) => D.list.find((y) => { if (y === x || !(x.own ? ["ceremony"] : ["ceremony", "drinks", "speeches", "dinner"]).includes(y.id) || x.id === "photos" && y.id === "drinks") return false; const next = NEXT1[y.id] !== x.id && inDay(D, NEXT1[y.id])?.plan, end = y.plan + (next > y.plan ? Math.min(y.long, next - y.plan) : y.long); return y.plan <= x.plan && x.plan < end; });
const clash = (D0, D, ids) => {
  for (const id of ids) {
    const x = inDay(D, id), x0 = inDay(D0, id), y = x && !onItsOwn(id) && during(D, x), be = x && (isMany(x) ? "are" : "is"), it = x && `${cap(bare(x))} at ${clock(x.plan)}`; if (!x || !x0) continue;
    if (y && during(D0, x0)?.id !== y.id) return y.plan === x.plan ? `${it} ${be} at the same time as ${y.the}.` : `${it} ${be} in the middle of ${y.id === "ceremony" ? y.the : bare(y)}.`;
    if (!onItsOwn(id) && x0.plan < D0.at !== x.plan < D.at && x.plan !== D.at) return `${it} ${be} ${x.plan < D.at ? "before" : "after"} the ceremony now.`;
  } return "";
};

/* ---------- after Undo ----------
   What is true again, in one plain sentence. The change that was taken back is looked for in what is kept: who has the page, what goes along, the two hours, and then the things */
const whose = (n) => `${n}'${/s$/i.test(n) ? "" : "s"}`, back = (was, is) => {
  const a = dayOf(was), b = dayOf(is), call = (W, g) => firstOf(W, g.id) || g.name, less = a.given.find((g) => !b.given.some((h) => h.id === g.id)), more = b.given.find((g) => !a.given.some((h) => h.id === g.id)); if (less) return `${whose(call(is, less))} link opens nothing now.`; if (more) return `${whose(call(is, more))} link works again.`;
  for (const k of ["tables", "food"]) if (a.without.includes(k) !== b.without.includes(k)) return `${k === "tables" ? "Who sits where" : "What people can't eat or need"} ${b.without.includes(k) ? "doesn't go along" : "goes along"} again.`;
  const old = new Map(a.list.map((x) => [x.id, x])), moved = b.list.filter((x) => old.has(x.id) && old.get(x.id).plan !== x.plan), too = (id) => { const n = moved.filter((x) => x.id !== id && !onItsOwn(x.id)).length; return n ? `, and ${many(n)} with ${id === "evening" || !onItsOwn(id) && isMany(inDay(b, id)) ? "them" : "it"}` : ""; };
  if (a.at !== b.at || a.asks !== b.asks) return b.asks ? "Nobody has said when the ceremony is." : `The ceremony is at ${spoken(b.at)} again${too("ceremony")}.`; if ((was.day.eveningAt || "") !== (is.day.eveningAt || "")) return inDay(b, "evening")?.by === "guests" ? `The evening guests come at ${spoken(b.evening)} again${too("evening")}.` : "Nobody has said when the evening guests come.";
  const t = JSON.stringify, k0 = new Map((was.run?.list || []).map((x) => [x.id, x])), k1 = new Map((is.run?.list || []).map((x) => [x.id, x])), l = [...new Set([...k0.keys(), ...k1.keys()])].filter((id) => t(k0.get(id)) !== t(k1.get(id))), typed = (id) => typeof (k0.get(id)?.at ?? k1.get(id)?.at) === "number" && k0.get(id)?.at !== k1.get(id)?.at, id = l.find(typed) || l[0]; if (!id) return null;
  const x0 = anywhere(a, id), x = anywhere(b, id), on = inDay(b, id); if (!x) return x0 ? `${cap(x0.the)} ${isMany(x0) ? "aren't" : "isn't"} on the day any more.` : null; if (x.gone) return x0?.gone ? null : `${cap(x.the)} ${isMany(x) ? "are" : "is"} taken out again.`; if (!x0 || x0.gone) return `${isAt(on)} again.`;
  if (x0.plan !== x.plan || x0.theirs !== x.theirs) return `${isAt(on)} again${too(id)}.`; if (x0.long !== x.long) return `${x.what}: ${lasts(x.long)} again${too(id)}.`; if (x0.what !== x.what) return `It says ${x.what} again.`; if (x0.where !== x.where) return x.where ? `${x.what}: ${x.where} again.` : `${x.what}: it doesn't say where any more.`;
  if (t(x0.who) !== t(x.who)) { const w = x.who.map((p) => firstOf(is, p.id)).filter(Boolean); return w.length ? `${names(w)} look${w.length > 1 ? "" : "s"} after ${x.the} again.` : `Nobody looks after ${x.the} now.`; } if (x0.note !== x.note) return !x.note ? `The note for ${x.the} is gone.` : `The note for ${x.the} is ${x0.note ? "as it was" : "back"}.`; return null;
};
const onIt = (S, ask) => { const was = { ...S }, is = onDay(was, ask), say = is && said(was, is); if (say) S.run.live = is.run.live; return say || null; };
const said = (was, is) => {
  const a = liveOn(was), b = liveOn(is), D = dayOf(is), only = (x, y) => D.list.filter((t) => x.done[t.id] !== undefined && y.done[t.id] === undefined), on = only(b, a), off = only(a, b);
  const who = b.late?.who && firstOf(is, b.late.who); // whoever pressed it on their phone
  if (JSON.stringify(a.late) !== JSON.stringify(b.late)) return b.late ? `${who ? `${who} says everything` : "Everything"} from ${spoken(b.late.from)} on is ${lasts(b.late.by)} later.` : "Everything is at its own time again.";
  return on.length > 1 ? `${on.length} things are ticked off.` : on.length ? `${on[0].what}: ticked off at ${clock(b.done[on[0].id])}.` : off.length ? `${off[0].what}: not ticked off any more.` : null;
};
return { CHANGE, said, movedWith, stayed, clash, back, newOwn, lasts };
})();
return { CHANGE, clock, spoken, hourOf, spanOf, readLine, personOf, LAST, of, dayOf, nowOf, sheetOf, sheet: sheetOf, textOf, faults, tidied, mended, onDay, usualBy, hang, behind, isAt, isMany, NONE, USUAL, liveOn, said, movedWith, stayed, clash, back, newOwn, lasts };
})();
/* --- core/wedding.js --- */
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
/* --- core/weddings.js --- */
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
/* --- core/steps.js --- */
/* === steps ===
   What was changed, as a list of steps: small enough to send, and good on a wedding that somebody else has changed in the meantime.
     diff(was, is)      the steps from one to the other
     apply(W, steps, lost)    a new wedding with them. What a step is about isn't there any more: it is left out, or done where lost(W, path) says it is now. apply(was, diff(was, is)) is `is`, always
     alike(a, b)        the same, whatever order their keys are in
     digest(x)          a short sum of all of it, whatever order the keys are in. Two that are alike have the same one
   A step is [path, value], and [path] when what stands there is gone. A path goes from the wedding inwards: ["people", "households", "wh-1", "people", "wg-4", "reply"].
   Things with an id go by it, wherever they stand in their list. A new one comes in at the end, and [...list, ">"], [id, after] puts it behind another one (null: first).
   A list of the same length whose things have no id goes by place: chairs, the couple. [...list, "=", place, was], value: only when `was` still stands there, so nobody gets up for somebody who had left that chair already.
   Of any other list it says what came in and what went:
     [...list, "+", place, nth], value     it comes in there. nth: so many of the same are in it then, so nothing comes in twice        [...list, "-", left], value     it goes, until so many of the same are left
     [...list, "#"], length                for a list that says the same more than once, the chairs of a table: it is so long now, and what is new in it follows by place
   It knows no names of fields, and never writes into what it was given: what hasn't changed is the same object as before.
     within(most, f)    f(), and no more than so much may be compared in it: each field of two things that are held against each other is one. Going through a list is so much quicker: half of one for each thing that is looked for by its id, and an eighth for a word or a number.
                        More than that throws a RangeError. The server does so with every save (save.ts), because anybody can send it anything. A page has no limit
     counts(n)          so much more was compared, by somebody who goes through it without these (mend.js)
   LONG is as long as any list may be (src/server/wedding/tools/check.ts) */
const { diff, apply, alike, digest, within, counts } = (() => {
  const LONG = 5000; let left = Infinity; const counts = (n) => { if ((left -= n) < 0) throw new RangeError("that is too much for one save"); };
  const within = (most, f) => { const had = left, from = left = Math.min(had, most); try { return f(); } finally { left = had - (from - left); } };
  const box = (x) => x !== null && typeof x === "object", map = (x) => box(x) && !Array.isArray(x), keys = (o) => Object.keys(o).filter((k) => o[k] !== undefined);
  const alike = (a, b) => {
    if (a === b) return true; if (!box(a) || !box(b) || Array.isArray(a) !== Array.isArray(b) || !box(a.id) && a.id !== b.id) return false;
    if (Array.isArray(a)) { if (a.length !== b.length) return false; counts(a.length); return a.every((x, i) => alike(x, b[i])); } const k = keys(a), n = keys(b).length; counts(k.length + n); return k.length === n && k.every((x) => b[x] !== undefined && alike(a[x], b[x]));
  };
  const byId = (l) => l.every((x) => map(x) && typeof x.id === "string") && new Set(l.map((x) => x.id)).size === l.length;
  const idsIn = (x, out = []) => { if (Array.isArray(x)) for (const y of x) idsIn(y, out); else if (box(x)) { if (typeof x.id === "string") out.push(x.id); for (const k in x) idsIn(x[k], out); } return out; };
  const find = (l, id) => { const n = l.findIndex((x) => x?.id === id); counts((n < 0 ? l.length : n + 1) / 2); return n; }, looks = (l) => counts(l.length / 8), count = (l, v) => { looks(l); if (!box(v)) return l.reduce((n, x) => n + (x === v), 0); return l.reduce((n, x) => n + alike(x, v), 0); };
  /* the longest run of things that already stand in the right order: all the others are moved */
  const stay = (l) => { const at = [], from = []; l.forEach((n, i) => { let a = 0, z = at.length; while (a < z) { const m = (a + z) >> 1; if (l[at[m]] < n) a = m + 1; else z = m; } from[i] = a ? at[a - 1] : -1; at[a] = i; }); const out = new Set(); for (let i = at.at(-1) ?? -1; i >= 0; i = from[i]) out.add(l[i]); return out; };
  const lists = (was, is, at, out) => {
    counts(was.length + is.length); if (byId(was) && byId(is)) {
      const old = new Map(was.map((x) => [x.id, x])), now = new Set(is.map((x) => x.id)); for (const x of was) if (!now.has(x.id)) out.push([[...at, x.id]]);
      for (const x of is) if (old.has(x.id)) walk(old.get(x.id), x, [...at, x.id], out); else out.push([[...at, x.id], x]);
      const have = [...was.filter((x) => now.has(x.id)), ...is.filter((x) => !old.has(x.id))].map((x) => x.id), to = new Map(is.map((x, i) => [x.id, i])), fine = stay(have.map((id) => to.get(id)));
      is.forEach((x, i) => { if (!fine.has(i)) out.push([[...at, ">"], [x.id, is[i - 1]?.id ?? null]]); }); return;
    }
    const plain = (l) => !l.some(box);
    if (was.length === is.length) {
      if (plain(was) && plain(is)) { is.forEach((x, i) => { if (x !== was[i]) out.push([x === null && typeof was[i] === "string" ? [...at, "=", i, was[i]] : [...at, i], x]); }); return; }
      /* the same thing, and something about it is new: then only that. Something else in its place: then the one went and the other came */
      if (is.every((x, i) => alike(x, was[i]) || map(x) && map(was[i]) && idsIn(x).sort().join() === idsIn(was[i]).sort().join())) { is.forEach((x, i) => walk(was[i], x, [...at, i], out)); return; }
    } else if (plain(was) && plain(is) && [was, is].some((l) => new Set(l).size < l.length)) { out.push([[...at, "#"], is.length]); is.forEach((x, i) => { if (x !== (i < was.length ? was[i] : null)) out.push([[...at, i], x]); }); return; }
    const steps = [], seen = []; for (const x of was) if (!count(seen, x)) { seen.push(x); const n = count(is, x); if (n < count(was, x)) steps.push([[...at, "-", n], x]); }
    is.forEach((x, i) => { const n = count(is.slice(0, i + 1), x); if (n > count(was, x)) steps.push([[...at, "+", i, n], x]); });
    const fits = (steps) => alike(steps.reduce((l, [path, v]) => inList(l, path.slice(at.length), v), was), is) && !!out.push(...steps); if (fits(steps)) return;
    /* they stand in another order now: what was moved goes, and comes in where it stands. Only a list that says the same more than once comes as a whole */
    const to = was.map((x) => is.findIndex((y) => alike(x, y))), kept = to.filter((n) => n >= 0), fine = stay(kept); if (new Set(kept).size < kept.length || !fits([...was.flatMap((x, i) => (fine.has(to[i]) ? [] : [[[...at, "-", 0], x]])), ...is.flatMap((x, i) => (fine.has(i) ? [] : [[[...at, "+", i, count(is.slice(0, i + 1), x)], x]]))])) out.push([at, is]);
  };
  const walk = (was, is, at, out) => {
    if (was === is) return; if (Array.isArray(was) && Array.isArray(is)) { lists(was, is, at, out); return; } if (!map(was) || !map(is)) { if (!alike(was, is)) out.push([at, is]); return; }
    const a = keys(was), b = keys(is); counts(a.length + b.length); for (const k of a) if (is[k] === undefined) out.push([[...at, k]]); for (const k of b) if (was[k] === undefined) out.push([[...at, k], is[k]]); else walk(was[k], is[k], [...at, k], out);
  };
  const inList = (l, [how, a, b], v) => {
    if (how === ">") { if (!Array.isArray(v)) return l; const [id, after] = v, x = l.find((x) => x?.id === id), i = l.findIndex((x) => x?.id === after); if (!x || id === after || after !== null && i < 0) return l; const rest = l.filter((y) => y !== x); rest.splice(after === null ? 0 : rest.findIndex((y) => y?.id === after) + 1, 0, x); return rest; }
    if (how === "+") { if (count(l, v) >= (b ?? 1)) return l; const n = [...l]; n.splice(Math.max(0, Math.min(Number.isInteger(a) ? a : l.length, l.length)), 0, v); return n; }
    if (how === "-") { let n = count(l, v) - (Number.isInteger(a) ? a : 0); if (n <= 0) return l; return l.filter((x) => !(n > 0 && alike(x, v) && n--)); }
    if (how === "=") return Number.isInteger(a) && a >= 0 && a < l.length && l[a] === b ? l.map((x, i) => (i === a ? v : x)) : l;
    if (how === "#") return Number.isInteger(v) && v >= 0 && v <= LONG ? Array.from({ length: v }, (_, i) => (i < l.length ? l[i] : null)) : l;
    return null;
  };
  const apply = (W, steps, lost = null) => {
    const mine = new Set(), own = (x) => { if (mine.has(x)) return x; const n = Array.isArray(x) ? [...x] : { ...x }; mine.add(n); return n; }, root = own(W);
    const one = (path, step, again) => {
      const way = []; let x = root, i = 0; // where it is now. Nothing is touched until all of it was found
      for (; i < path.length - 1; i++) { const k = path[i]; if (Array.isArray(x)) { if (typeof k === "string" && /^[-+=]$/.test(k)) break; const n = typeof k === "number" ? k : find(x, k); if (!(n >= 0 && n < x.length)) { x = undefined; break; } way.push(n); x = x[n]; } else { if (!map(x) || !Object.hasOwn(x, k)) { x = undefined; break; } way.push(k); x = x[k]; } if (!box(x)) { x = undefined; break; } }
      const k = path[i], gone = step[1] === undefined; if (k === "__proto__") return; if (x === undefined || k === undefined) { const other = again && lost?.(root, path); if (other) one(other, step, false); return; }
      let to = null; if (Array.isArray(x)) {
        if (typeof k === "number") { if (!(k >= 0 && k < x.length) || gone) return; } else { to = inList(x, path.slice(i), step[1]); looks(to || x); if (to === x) return; if (!to) { const n = find(x, k); if (gone ? n < 0 : !map(step[1]) || step[1].id !== k) return; to = gone ? x.filter((_, j) => j !== n) : n < 0 ? [...x, step[1]] : x.map((y, j) => (j === n ? step[1] : y)); } }
      } else if (gone && !Object.hasOwn(x, k)) return;
      let at = root; for (const [j, k] of way.entries()) at = at[k] = to && j === way.length - 1 ? to : own(at[k]); if (to) { mine.add(to); return; } if (gone) delete at[k]; else at[k] = step[1];
    };
    for (const step of steps) one(step[0], step, true); return root;
  };
  const digest = (x) => {
    let n = 0x811c9dc5; const add = (t) => { for (let i = 0; i < t.length; i++) n = Math.imul(n ^ t.charCodeAt(i), 0x01000193) >>> 0; };
    const go = (x) => { if (Array.isArray(x)) { add("["); x.forEach(go); add("]"); } else if (box(x)) { add("{"); for (const k of keys(x).sort()) { add(k + ":"); go(x[k]); } add("}"); } else add(JSON.stringify(x ?? null) + ","); }; go(x); return n.toString(36);
  };
  return { diff: (was, is) => { const out = []; walk(was, is, [], out); return out; }, apply, alike, digest, within, counts };
})();
/* --- core/mend.js --- */
/* === mend ===
   One wedding out of what two people did at the same moment, or out of rows that an older screen wrote.
     take(W, steps, was, told)   the steps on this wedding, whoever changed it in between: settled, and whole. settled and whole it is without mending when nobody did
     upon(W, steps, was)   the steps on a wedding that has moved on since they were made, as if they had been done on this one. Not settled, and any of its quarters is enough. A version that is kept for Undo needs a fourth: the wedding
                       as it is now. It is these four, one after the other:
     meeting(W, steps, was)   the steps, where both have made the same thing: they are about the one that is here then. And a new table gets a name and a place that is still free
     onto(W, steps, was)   the steps as this wedding needs them. Whoever is moved, put back or taken off the list comes as a whole, and somebody else may have typed something about them in the meantime: so only what was changed
                       by whoever moved them goes into the one that is here now. And what is new, but here already, stays as it is
                       was(part, id): what they knew of this one when they did it, or undefined. knownIn(W) says that for a whole wedding, and knownOf(steps, was) are the few of them these steps are about. Under "budget" stands what they did to the budget (budgeted)
     ready(W, steps, was)   this wedding, with a place for what comes: a list that wasn't there until now, for one
     listed(W, steps, was)   the steps, where they take a whole list away: only what they knew of goes from it
     apply(…, elsewhere)   the steps (steps.js)
     nothingLost(old, is, steps, was, told)   nobody got lost by it, and no payment. old: the wedding before the steps, is: with them. told: a list that is given gets what came of it that neither of them pressed, { part, at, text }.
                       That is said to both, in place of whatever they did to the same thing
     mend(W, was)      a wedding put right where two changes don't go together. One that is right comes back as the same object. What somebody typed stays, unless it can't be true any more
                       was: how it stood before the newest changes. Somebody who is in two places now stays in the one that is new: the newest press counts
                       mend.answers(h, today, part)   only what one family has answered, in place. part: it is a copy that is off the list
     asTyped(W)        without what the count made of the bills (typed, in wedding.js). Steps are only ever about this one: the count makes the bills anew on whatever comes out
   Nothing in here knows about a screen, a row or the way there */
const asTyped = (W) => { const { typed, ...m } = W.money; return typed ? { ...W, money: { ...m, costs: m.costs.map((c) => typed[c.id] || c) } } : W; };
/* What a step is about was taken off the list by somebody else, or put with another household. It is kept in off and in gone, just as it was: so what was typed goes into that copy, and is there when it is put back */
const elsewhere = (W, [part, list, id, ...on]) => {
  if (!on.length) return null; const last = (l, f) => { for (let i = l.length - 1; i >= 0; i--) if (f(l[i])) return i; return -1; };
  if (part === "money" && list === "costs") { const i = last(W.money.gone || [], (g) => g.c.id === id); return i < 0 ? null : ["money", "gone", i, "c", ...on]; } if (part !== "people" || list !== "households") return null;
  const { households, off } = W.people, pid = on[0] === "people" && on.length > 2 ? on[1] : null, h = pid && households.find((h) => h.people.some((p) => p.id === pid)); if (h) return h.id === id ? null : ["people", "households", h.id, ...on];
  const i = last(off, ({ h }) => (pid ? h.people.some((p) => p.id === pid) : h.id === id)); return i < 0 || !pid && households.some((h) => h.id === id) ? null : ["people", "off", i, "h", ...on];
};
const { onto, meeting, ready, listed, nothingLost, upon, knownIn, knownOf, budgeted, budgetedBy } = (() => {
  const box = (x) => x !== null && typeof x === "object", named = (x) => box(x) && !Array.isArray(x) && typeof x.id === "string", kept = (o, n) => (Object.keys(o).every((k) => n[k] === o[k]) ? o : n);
  /* everything in a quarter that has an id. In the room that can be a table, or somebody whose chair came free: so only in the other two */
  /* whoever is on the list is meant, and not who was taken off it before under the same invitation. Of several times it is the last one, as in elsewhere() */
  const things = once((q) => { const out = new Map(), go = (x) => { if (named(x) && !out.has(x.id)) out.set(x.id, x); if (box(x)) for (const k in x) go(x[k]); }; if (q.households) { go(q.households); go([...(q.off || [])].reverse()); } go(q); return out; }), plain = once((money) => asTyped({ money }).money);
  /* the things of the run sheet are asked for as "run:drinks". In what a page says it knew they stand beside the costs, and some of those have the same names */
  const dayThings = once((run) => new Map(run.list.map((x) => [`run:${x.id}`, { ...x, id: `run:${x.id}` }])));
  const knownIn = (W) => (part, id) => { if (part === "run") return W.run ? dayThings(W.run).get(id) : undefined; const q = part === "people" ? W.people : part === "money" && W.money && plain(W.money); return q ? things(q).get(id) : undefined; };
  /* whatever comes as a whole, and whoever has paid something in it. Each invitation that goes, or that somebody comes onto or leaves: whoever else is on it by then was not known. And each cost: neither was any other payment */
  const knownOf = (steps, was) => {
    const out = new Map(), add = (part, id) => { const x = was(part, id); if (x) out.set(id, x); return x; }, go = (part, v) => { if (!box(v)) return; if (typeof v.from === "string") add(part, v.from); if (!(named(v) && add(part, v.id))) for (const k in v) go(part, v[k]); };
    for (const [path, v] of steps) { if (path[0] === "people" && path[1] === "households" && (path.length === 3 || path.length === 5 && path[3] === "people" || path[3] === "newIn" || path[3] === "invited") || path[0] === "money" && ["costs", "people"].includes(path[1])) add(path[0], path[2]); if (path[0] === "run") { if (path[1] === "list" && typeof path[2] === "string") add("run", `run:${path[2]}`); } else go(path[0], v); } return [...out.values()];
  };
  /* ---------- the same thing, made twice ----------
     Both can make the same thing at the same moment: a usual cost of Money, their own money, or somebody who gives something and has the same name. It has the same id on both pages (bothId, in money/model.js), so it is one thing. A page from before
     gave it one of its own, and so does this one when the id was used already: then it is put with the one that is here. A new table is another one, but not with the name of one that is here, and not in its place */
  const low = (t) => (typeof t === "string" && t.length < 200 ? t.trim().toLowerCase() : ""), usual = (l) => new Map([...l].reverse().filter((c) => c.usual && c.state !== "cancelled").map((c) => [c.usual, c]));
  /* whoever gives something, by their name. Their own money can be called this and that: as known() in money/plain.js */
  const givers = (l, day) => { const by = new Map(); for (const p of l) if (low(p.name) && !by.has(low(p.name))) by.set(low(p.name), p); return { get: (name) => by.get(low(name)) || (low(name) && /\b(savings|accounts?|money)$/i.test(low(name)) && M.ownName({ couple: day?.couple || [] }, name) ? l[0] : null) || null, add: (p) => by.set(low(p.name), p) }; };
  /* what these steps make that is neither here nor was known, and doesn't go again */
  const made = (W, steps, was) => {
    const here = knownIn(W), tables = new Set(W.room?.tables.map((t) => t.id)), last = new Map(); for (const [p, v] of steps) if (p.length === 3) last.set(p.join(" "), v);
    return steps.filter(([p, v]) => p.length === 3 && named(v) && v.id === p[2] && last.get(p.join(" ")) !== undefined && (p[0] === "money" ? !here(p[0], v.id) && !was(p[0], v.id) : p[0] === "room" && p[1] === "tables" && !tables.has(v.id)));
  };
  /* A new table as it can stand here. l: those it must not be like. Is its name or its place taken, it gets one that is free among all of them: the next name, as addTable gives them (seating/room.js), and the clear floor that is nearest. How big a table is, and the
     room before anybody made it bigger, is from there as well */
  const TREES = ["Willow", "Beech", "Cedar", "Holly", "Maple", "Aspen", "Linden", "Pine", "Larch", "Juniper", "Poplar", "Sycamore"], reach = (t) => { if (t.shape === "round") return [92, 92]; const l = (Math.max(2, t.sides === 2 ? Math.ceil(t.cap / 2) : t.cap) * (t.gap || (t.sides === 1 ? 66 : 48)) + 8) / 2 + 12, r = (t.rot || 0) % 180; return !r ? [l, 58] : r % 90 ? [l, l] : [58, l]; };
  const places = (R, guests = []) => {
    let left = 2e7; const w = R.w || 1580, h = R.h || 760, things = [...(R.dance?.on && R.dance.w ? [R.dance] : []), ...(R.house ? [...R.house.pillars, ...R.house.items] : [{ x: w / 2, y: h - 95, w: 140, h: 190 }])].map((q) => [q.x, q.y, q.w / 2, (q.h || q.w) / 2]); // where there is no house, the door is in the middle below
    const over = (t, q) => { const x = Math.abs(t.x - q.x), y = Math.abs(t.y - q.y); if (t.shape === "round" && q.shape === "round") return Math.hypot(x, y) < 150; const [a, b] = reach(t), [c, d] = reach(q); return x < (a + c) * .8 && y < (b + d) * .8; };
    return (t, l, all) => {
      let { name, x, y } = t; if ((TREES.includes(name) || /^Table \d+$/.test(name)) && l.some((q) => low(q.name) === low(name))) { const used = new Set([...all.map((q) => low(q.name)), ...guests]); name = TREES.find((n) => !used.has(low(n))); if (!name) { let n = all.length + 1; while (used.has("table " + n)) n++; name = "Table " + n; } }
      if (l.some((q) => over(t, q))) {
        const [a, b] = reach(t), stand = [...all.map((q) => [q.x, q.y, ...reach(q)]), ...things], from = (v, r) => r + Math.max(0, Math.floor((v - r - 1500) / 20)) * 20; let near = Infinity;
        for (const k of [1, .82]) if (near === Infinity) for (let i = from(t.x, a); i <= Math.min(w - a, t.x + 1500); i += 20) for (let j = from(t.y, b); j <= Math.min(h - b, t.y + 1500); j += 20) { const d = Math.hypot(i - t.x, j - t.y); if (d < near && (left -= stand.length) > 0 && stand.every(([X, Y, A, B]) => Math.abs(X - i) >= (A + a) * k || Math.abs(Y - j) >= (B + b) * k)) { near = d; [x, y] = [Math.round(i), Math.round(j)]; } }
      }
      return name === t.name && x === t.x && y === t.y ? t : { ...t, name, x, y };
    };
  };
  const first1 = (W) => (W.people?.households || []).flatMap((h) => h.people.map((p) => low(p.first)));
  /* the steps, about what is here */
  const meeting = (W, steps, was) => {
    const l = made(W, steps, was); if (!l.length) return steps; const to = new Map(), tables = new Map(), says = !!was("money", "budget"); let same, uses, put, there;
    for (const [[part, list, id], v] of l) if (part === "money") {
      const x = list === "people" ? (same ||= givers(W.money.people, W.day)).get(v.name) : list === "costs" ? (uses ||= usual(W.money.costs)).get(v.usual) : null; if (x && (list === "costs" || says || x === W.money.people[0])) to.set(id, x.id); // a page from before doesn't say how much of the budget is new
    } else if (tables.size < 50) {
      if (!put) { put = places(W.room, first1(W)); const new1 = new Set(l.map(([p]) => p[2])); there = apply({ room: W.room }, steps.filter(([p]) => p[0] === "room" && p[1] === "tables" && !new1.has(p[2]))).room.tables; } there = [...there, put(v, there, there)]; tables.set(id, there.at(-1));
    }
    const as = (id) => to.get(id) ?? id, turn = (v) => (!box(v) ? v : kept(v, Array.isArray(v) ? v.map(turn) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "from" ? as(x) : turn(x)])))); return steps.flatMap(([path, ...v]) => {
      const [part, list, id, ...more] = path; if (part === "room") return [[path, ...(tables.has(id) && !more.length && named(v[0]) ? [tables.get(id)] : v)]]; if (part !== "money" || !to.size) return [[path, ...v]];
      if (id === ">" && Array.isArray(v[0])) return to.has(v[0][0]) ? [] : [[path, v[0].map(as)]]; if (!to.has(id)) return [[path, ...v.map(turn)]];
      return more.length ? [[[part, list, as(id), ...more], ...v.map(turn)]] : list === "costs" ? [[[part, list, as(id)], ...v.map((x) => ({ ...turn(x), id: as(id) }))]] : []; // whoever gives something is there already, and how much stands with the budget
    });
  };
  /* A version that is kept for Undo. A table that only stands in that one isn't like the one that has just come either */
  const beside = (W, steps, now) => {
    const l = W.room ? made(W, steps, () => undefined).map(([, v]) => v) : [], is = new Set(now.room.tables.map((t) => t.id)); if (!l.length || l.length > 50) return W; const put = places(W.room, first1(now)); let { tables } = W.room, n = 0;
    for (const t of tables) if (!is.has(t.id) && n++ < 50) { const q = put(t, l, [...tables.filter((x) => x.id !== t.id), ...l]); if (q !== t) tables = tables.map((x) => (x.id === t.id ? q : x)); } return tables === W.room.tables ? W : { ...W, room: { ...W.room, tables } };
  };
  /* ---------- what is only there once something is in it ----------
     The costs that were taken off the list, whoever is new on an invitation, what the venue was told, its room, a price for each person: a wedding says nothing about them until there is one. So a version that is kept for Undo, or the wedding as the
     other one has left it, can be without it when something comes that belongs in there. And whoever had none before takes the whole of it away with Undo
       ready    makes the place for it: a list is empty to begin with, and what only means something as a whole is as it is now, or as they knew it
       listed   a list that goes as a whole: only those costs that the same steps put back on the list leave it, and only whom that page knew is no longer new. What the other one has put in there stays */
  const PLACES = new Set(["gone", "newIn", "backTo", "told", "house", "head", "each", "headWas", "before", "without"]);
  const ready = (W, steps, was, now) => {
    const place = (x, y, path, i) => {
      if (!box(x) || i > path.length - 2) return x; const k = path[i];
      if (Array.isArray(x)) { const a = typeof k === "string" ? x.findIndex((z) => z?.id === k) : -1; counts(x.length); if (a < 0) return x; const n = place(x[a], Array.isArray(y) ? y.find((z) => z?.id === k) : was(path[0], k), path, i + 1); return n === x[a] ? x : x.map((z, j) => (j === a ? n : z)); }
      if (PLACES.has(k) && (x[k] ?? null) === null) return path[i + 1] === "+" ? { ...x, [k]: [] } : box(y?.[k]) && !Array.isArray(y[k]) ? { ...x, [k]: y[k] } : x;
      const n = Object.hasOwn(x, k) ? place(x[k], y?.[k], path, i + 1) : x[k]; return n === x[k] ? x : { ...x, [k]: n };
    };
    let N = W; for (const [path] of steps) if (path.some((k, i) => i < path.length - 1 && PLACES.has(k))) N = place(N, now, path, 0); return N;
  };
  const listed = (W, steps, was = () => undefined) => {
    let back = null; return steps.flatMap((step) => {
      const [path, v] = step, cost = path.length === 2 && path[0] === "money" && path[1] === "gone"; if (v !== undefined || !cost && !(path.length === 4 && path[0] === "people" && path[1] === "households" && path[3] === "newIn")) return [step];
      const k = cost ? null : was("people", path[2]), l = cost ? W.money?.gone : W.people?.households.find((h) => h.id === path[2])?.newIn; counts(W.people?.households.length || 0); if (!Array.isArray(l) || !cost && !k) return [step];
      const knew = cost ? back ||= new Set(steps.flatMap(([p, x]) => (p[0] === "money" && p[1] === "costs" && p.length === 3 && named(x) ? [p[2]] : []))) : new Set(ids(k)), go = l.filter((x) => knew.has(cost ? x?.c?.id : x)); counts(go.length * l.length / 8); return go.length === l.length ? [step] : go.map((x) => [[...path, "-", 0], x]);
    });
  };
  /* a usual cost that has only just got something: before that it was an empty line on both screens. What was filled in on the page goes onto the one that is here, and nothing goes over it that was left empty */
  const blank = (v, day) => ({ id: v.id, name: v.usual, group: v.group, state: "guess", amount: null, guess: null, head: null, who: v.who && v.who === day?.place ? v.who : null, phone: null, email: null, note: null, pays: [], quotes: [], split: null, usual: v.usual, ...("typed" in v && { typed: v.typed }) });
  /* A thing of the day stands in its list only for as long as something about it isn't usual, so it comes and goes with one press, while the other one may have typed something else about the same thing. So it goes by its fields: what was typed goes into the
     one that is here, only what was known of it leaves with it, and when it isn't here at all the first field brings it back. One of their own that is gone was taken back by whoever made it: then there is nothing to write into. And whoever takes it back takes all of it, whatever the other one knows of it by now: half a thing says nothing */
  const theDay = (W, steps, was) => {
    if (!W.run || !steps.some(([p]) => p[0] === "run" && p[1] === "list")) return steps; const { list } = W.run, about = new Map(), said = new Set(), usual = new Set(Run.USUAL.map((u) => u.id));
    const mine = ([p]) => p[0] === "run" && p[1] === "list" && typeof p[2] === "string" && !/^[>+#=-]$/.test(p[2]); for (const x of steps) if (mine(x)) about.set(x[0][2], [...(about.get(x[0][2]) || []), x]);
    const one = (step) => {
      if (!mine(step)) return [step]; const [[, , id, f, ...deep], v] = step, is = list.find((x) => x.id === id), k = { ...was("run", `run:${id}`), id }; counts(list.length / 2);
      if (f === undefined) return !is || v === undefined && !usual.has(id) ? [step] : diff({ list: [k] }, { list: [v || { id }] }).flatMap(([p, ...x]) => one([["run", ...p], ...x])); if (is && (!deep.length || Object.hasOwn(is, f)) || !is && !usual.has(id)) return [step];
      if (said.has(`${id} ${f}`)) return []; said.add(`${id} ${f}`); const x = apply({ run: { list: [k] } }, about.get(id)).run.list[0]?.[f]; if (x === undefined) return []; if (is || said.has(id)) return [[["run", "list", id, f], x]]; said.add(id); return [[["run", "list", id], { id, [f]: x }]];
    };
    return steps.flatMap(one);
  };
  const onto = (W, l, was = () => undefined, now = W) => {
    const steps = theDay(W, l, was);
    const here = knownIn(W), at = (path) => path.reduce((x, k) => (Array.isArray(x) ? x.find((y) => y?.id === k) : x?.[k]), W);
    const carry = (part, v) => {
      if (!box(v)) return v; if (Array.isArray(v)) return kept(v, v.map((x) => carry(part, x))); const old = named(v) && was(part, v.id), is = old && here(part, v.id);
      return is ? (alike(is, old) ? v : apply({ x: is }, diff({ x: old }, { x: v })).x) : kept(v, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, carry(part, x)])));
    };
    const invited = W.people ? invitations(W, steps, was, carry, now) : () => null;
    return steps.flatMap((step) => {
      const l = invited(step); if (l) return l; const [path, v] = step; if (!box(v)) return [step];
      /* the first thing they took off the list of costs. The other one can have done the same */
      if (path.length === 2 && path[1] === "gone" && Array.isArray(v) && W.money.gone?.length) return v.map((g, i) => [["money", "gone", "+", W.money.gone.length + i, 1], carry("money", g)]);
      if (path[0] === "run") return named(v) && path[1] === "given" && at(path) ? [] : [step]; if (named(v) && path.at(-1) === v.id && !was(path[0], v.id) && at(path)) return path[1] === "costs" && v.usual ? diff({ costs: [blank(v, W.day)] }, { costs: [v] }).map(([p, ...x]) => [["money", ...p], ...x]) : []; const n = carry(path[0], v); return [n === v ? step : [path, n]];
    });
  };

  /* ---------- who is on which invitation ----------
     Both can change that at the same time, and a step only knows an invitation by its id: the other one may have emptied it by then, taken it off the list, or written somebody on it. So everybody ends up where they would have, had it been
     pressed on this wedding:
       an invitation only goes with those who were known to be on it. Whoever has come since stays on it
       nobody can come onto one that is gone: whoever was to stays where they are, and somebody new has one of their own
       whoever is taken off the list is off it, also when they have just been moved. And once, when both of them do it
       what an invitation says goes along with the last one who leaves it, also a note that has only just come */
  const OFF = 1, NOWHERE = 0, ANSWER = ["reply", "how", "on", "before"], REACH = ["email", "phone", "address", "group"], ids = (h) => (Array.isArray(h?.people) ? h.people.map((p) => p?.id) : []), holds = (h, id) => h.people.some((p) => p.id === id), without = (h, id) => ({ ...h, people: h.people.filter((p) => p.id !== id) }), auto = (h) => h.name === G.householdName(h.people);
  /* to: where everybody is in the end whom the steps put somewhere else: on an invitation (its id), OFF the list, or NOWHERE. Somebody who goes from a place and comes to another is only at the second, whichever of the two is said first
     leaves(id, at): the steps take them from there. When it isn't said who was known on an invitation that goes, that is everybody on it */
  const going = (steps, was) => {
    const to = new Map(), from = new Map(), left = new Set(), comes = (l, at) => { counts(10 * l.length); for (const id of l) to.set(id, at); }, goes = (l, at) => { counts(10 * l.length); for (const id of l) { left.add(id + " " + at); if (!from.has(id) && !to.has(id)) from.set(id, at); if (!to.has(id) || to.get(id) === at) to.set(id, NOWHERE); } };
    for (const [[part, list, id, f, pid, ...deep], v] of steps) {
      if (part !== "people") continue; if (list === "off") { if (id === "+") comes(ids(v?.h), OFF); if (id === "-") goes(ids(v?.h), OFF); } if (list !== "households" || typeof id !== "string") continue;
      if (f === undefined && v === undefined && !was("people", id)) left.add(id); if (f === undefined) v === undefined ? goes(ids(was("people", id)), id) : comes(ids(v), id); else if (f === "people" && typeof pid === "string" && !deep.length) v === undefined ? goes([pid], id) : named(v) && comes([pid], id);
    }
    for (const [id, at] of from) if (to.get(id) === at) to.delete(id); return { to, leaves: (id, at) => left.has(id + " " + at) || left.has(at) };
  };
  /* the steps about each invitation */
  const aboutEach = (steps) => { const out = new Map(); for (const x of steps) if (x[0][0] === "people" && x[0][1] === "households") out.has(x[0][2]) ? out.get(x[0][2]).push(x) : out.set(x[0][2], [x]); return (id) => out.get(id) || []; };
  const byIds = (l) => new Map(l.map((h) => [h.id, h]));
  const invitations = (W, steps, was, carry, now) => {
    const { to, leaves } = going(steps, was); if (!to.size && !steps.some(([p]) => p[0] === "people" && p[1] === "off")) return () => null; const about = aboutEach(steps); let tries = 1e5, whole = false; // somebody can send nonsense
    const P = W.people, houses = byIds(P.households), later = now === W ? houses : byIds(now.people.households), on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, h]))), off = new Set(P.off.flatMap((x) => ids(x.h))), back = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "off" && p[2] === "-" ? ids(v?.h) : []))), new1 = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "households" && p.length === 3 && named(v) ? [p[2]] : []))); // whole new ones
    const isOff = (id) => off.has(id) && !back.has(id), theirs = (id) => later.get(id), there = (id) => houses.has(id) || new1.has(id), said = new Set(), stays = (id) => typeof to.get(id) === "string" && !there(to.get(id)) && !theirs(to.get(id));
    /* what was typed about somebody who is somewhere else by now, or off the list */
    const typed = (p, at) => { const k = was("people", p.id); return !k ? [] : diff({ x: k }, { x: p }).filter(([[, f]]) => !["plusOf", "pair"].includes(f) && (p.reply || !ANSWER.includes(f))).map(([[, ...on1], ...y]) => [["people", "households", at, "people", p.id, ...on1], ...y]); };
    /* Whoever is new on an invitation that is gone gets one of their own in its place. It hasn't been sent to anybody, and only has what was typed on it now. In a version that is kept it can be missing, and there now: then it is that one, with everybody who came onto it,
       also whoever was off the list in that version, and whoever has gone on to another one since */
    const alone = new Map(), own = (id) => {
      if (there(id)) return null; if (alone.has(id)) return alone.get(id); const mine = about(id), t = theirs(id), k = was("people", id) || knownIn(W)("people", id), comes = (id) => !!t || !isOff(id);
      const l = mine.filter(([p, v]) => p.length === 5 && p[3] === "people" && named(v) && (t || !on.has(v.id)) && comes(v.id)).map(([, v]) => carry("people", v)).filter((p) => p.first || !p.plusOf || comes(p.plusOf)); // a guest without a name is where whoever brings them is
      let h = null; if (l.length && t) h = { ...t, name: auto(t) ? G.householdName(l) : t.name, people: l }; else if (l.length) {
        const { name = "", group = null, invited = "day", care = null, ...x } = k ? apply({ people: { households: [k] } }, mine).people.households[0] : {}, new1 = (f) => (x[f] && x[f] !== k[f] ? x[f] : null);
        h = { id, name: k && name && name !== k.name && name !== G.householdName(x.people) ? name : G.householdName(l) || "Guest", group, invited, sent: null, sentFor: null, again: [], undated: false, care, was: null, answers: 0, came: [], note: null, ours: new1("ours"), email: new1("email"), phone: new1("phone"), address: new1("address"), people: l };
      }
      alone.set(id, h); return h;
    };
    const one = ([path, v]) => {
      const [part, list, id, f, pid] = path; if (part !== "people") return null;
      /* all of them at once, in another order. Whoever is off here and isn't in it was taken off by the other one */
      if (list === "off" && id === undefined && Array.isArray(v)) { if (whole) return []; whole = true; return [...P.off.filter((x) => ids(x.h).every((id) => typeof to.get(id) === "string")).map((x) => [["people", "off", "-", 0], x]), ...v.flatMap((x, i) => { const l = [["people", "off", "+", P.off.length + i, 1], x]; return one(l) || [l]; })]; }
      if (typeof id !== "string") return null;
      if (list === "off" && id === "+") {
        if (!Array.isArray(v?.h?.people) || !v.h.people.every(named)) return null; const x = carry(part, v), l = x.h.people.filter((p) => !isOff(p.id) && (!on.has(p.id) || to.get(p.id) === OFF && (on.get(p.id).id === x.h.id || leaves(p.id, on.get(p.id).id)))); if (l.length === v.h.people.length) return [[path, x]];
        const spot = new Map(ids(v.h).map((id, i) => [id, v.spots?.[i] ?? i])), goes = new Set(ids({ people: l })); return [...(l.length ? [[path, { ...x, h: { ...x.h, people: l }, spots: l.map((p) => spot.get(p.id) ?? 0) }]] : []), ...v.h.people.filter((p) => !goes.has(p.id)).flatMap((p) => typed(p, on.get(p.id)?.id || v.h.id))];
      }
      if (list === "off" && id === "-" && v?.h) { const l = P.off.filter((x) => x.h.id === v.h.id && tries-- > 0), all = (x) => [...ids(x.h)].sort().join(); if (l.some((x) => alike(x, v))) return null; const x = l.findLast((x) => all(x) === all(v)); return x ? [[path, x]] : null; } // something about them has changed since
      if (list !== "households") return null; const h = houses.get(id), n = h ? null : own(id); if (n && (f !== "people" || pid === ">" || holds(n, pid))) { if (said.has(id)) return []; said.add(id); return [[["people", "households", id], n]]; }
      if (path.length === 3 && h && v === undefined) {
        const k = was(part, id), knew = new Set(ids(k)), mine = k ? (id) => knew.has(id) : h.people.some((p) => to.has(p.id)) ? (id) => to.has(id) : () => true, go = h.people.filter((p) => mine(p.id) && !stays(p.id));
        return go.length === h.people.length ? null : go.map((p) => [[...path, "people", p.id]]);
      }
      /* it comes back, or is new, and somebody is on it here already: then everybody else comes onto that one */
      if (path.length === 3 && h && named(v)) {
        const k = was(part, id), on1 = new Set(ids(h)), l = (Array.isArray(v.people) ? v.people : []).filter((p) => named(p) && !(on1.has(p.id) && !was(part, p.id)));
        return [...(k ? diff({ x: omit(k, ["people"]) }, { x: omit(v, ["people"]) }).map(([[, ...on1], ...y]) => [[...path, ...on1], ...y]) : []), ...l.map((p) => [[...path, "people", p.id], carry(part, p)])];
      }
      if (path.length !== 5 || f !== "people") return null; if (v === undefined) return stays(pid) || !h && to.get(pid) === OFF ? [] : null; if (!named(v) || h || new1.has(id)) return null;
      return on.has(pid) || isOff(pid) ? typed(v, on.get(pid)?.id || id) : null; // they stay where they are
    };
    return one;
  };
  const everybody = (old, is, steps, was) => {
    const { to } = going(steps, was); if (!to.size) return is; const about = aboutEach(steps), had = byIds(old.people.households), came = byIds(is.people.households); let P = is.people, H, on;
    const look = () => { H = byIds(P.households); on = new Map(); for (const h of P.households) for (const p of h.people) on.has(p.id) ? on.get(p.id).push(h.id) : on.set(p.id, [h.id]); }; look();
    const at = (id) => H.get(on.get(id)?.[0]), put = (h) => H.set(h.id, h), leaves = (id, h) => { put(without(H.get(h), id)); on.set(id, on.get(id).filter((x) => x !== h)); }, comes = (h, p) => { put({ ...h, people: [...h.people, p] }); on.set(p.id, [...(on.get(p.id) || []), h.id]); };
    /* off the list, wherever they are by now. Guests' own change does it, so that all that hangs on it comes out as always */
    const go = [...to].filter(([id, t]) => t === OFF && on.has(id)).map(([id]) => id); counts(go.length * on.size);
    if (go.length) {
      const S = JSON.parse(JSON.stringify(guestsOf({ ...is, rev: 0, people: P }))), off = new Set(P.off.flatMap((x) => ids(x.h)));
      for (const id of go) if (!off.has(id)) G.CHANGE.removePerson(S, id); else S.households = S.households.map((h) => (holds(h, id) ? without(h, id) : h)).filter((h) => h.people.length); P = peopleIn(S); look();
    }
    for (const [id, t] of to) {
      const h = typeof t === "string" && H.get(t); if (h) counts(h.people.length); if (!h || !holds(h, id)) continue; for (const x of on.get(id)) if (x !== t) leaves(id, x); // the newest place is the one
      /* a yes only counts for what they were asked, and whoever hasn't heard yet has to hear of it. The other one may have changed either of it */
      const k = was("people", t), p = h.people.find((p) => p.id === id); let n = h; if (k && k.invited !== h.invited && p.reply === "yes") n = { ...n, people: n.people.map((x) => (x === p ? { ...x, reply: null, how: null, on: null, before: null } : x)) };
      if (h.sent && k && (!k.sent || had.get(t)?.newIn) && !n.people.find((x) => x.id === id).reply) { const l = new Set(ids(n)); n = { ...n, newIn: [...new Set([...(had.get(t).newIn || []), ...(n.newIn || []), id])].filter((id) => l.has(id)) }; } put(n);
    }
    /* a guest without a name goes with whoever brings them */
    const alone = [...H.values()].flatMap((h) => h.people.filter((p) => !p.first && p.plusOf && !holds(h, p.plusOf)).map((p) => [h.id, p])), off = new Map(alone.length ? P.off.flatMap((x, i) => ids(x.h).map((id) => [id, i])) : []);
    for (const [hid, p] of alone) {
      const t = at(p.plusOf), i = off.get(p.plusOf), here = H.get(hid); if (t && (p.child || !G.partnerOf(t, t.people.find((y) => y.id === p.plusOf)))) { leaves(p.id, hid); comes(t, p); }
      else if (!t && i !== undefined && !here.people.some((y) => y.first && !y.plusOf && !y.child && (p.child || !G.partnerOf(here, y)))) { leaves(p.id, hid); P = { ...P, off: P.off.map((y, j) => (j === i ? { ...y, h: { ...y.h, people: [...y.h.people, p] }, spots: [...y.spots, y.h.people.length] } : y)) }; }
    }
    /* what an invitation said that nobody is on any more */
    for (const o of old.people.households) {
      if (H.get(o.id)?.people.length) continue; const k = about(o.id).some(([p, v]) => p.length === 3 && v === undefined) ? was("people", o.id) : {}, last = o.people.findLast((p) => typeof to.get(p.id) === "string" && at(p.id)), t = last && at(last.id); if (!t || !k) continue;
      const new2 = (f) => o[f] && o[f] !== k[f], ours = [new2("ours") && o.ours, new2("note") && `${G.called(t, last)} wrote: ${o.note}`].filter(Boolean); put({ ...t, ...Object.fromEntries(REACH.filter((f) => !t[f] && new2(f)).map((f) => [f, o[f]])), ...(ours.length && { ours: G.clean([t.ours, ...ours].filter(Boolean).join(" "), 1000) }) });
    }
    /* An invitation named after its people goes on being named after them, and one that either of the two has named keeps that name */
    const called = (h) => {
      const o = had.get(h.id); if (h === o) return h; const say = (name) => (name && name !== h.name ? { ...h, name } : h); if (!o) { const x = came.get(h.id); return x && auto(x) ? say(G.householdName(h.people)) : h; }
      const mine = about(h.id), n = mine.findLast(([p]) => p[3] === "name" && p.length === 4)?.[1], k = was("people", h.id), page = n !== undefined && k ? apply({ people: { households: [k] } }, mine).people.households[0] : null; if (n !== undefined && !(page && n === G.householdName(page.people))) return h;
      return auto(o) || n !== undefined && o.name === k.name ? say(G.householdName(h.people)) : n === undefined ? h : say(o.name);
    };
    return { ...is, people: { ...P, households: [...H.values()].filter((h) => h.people.length).map(called), off: P.off.filter((x) => x.h.people.length) } };
  };

  /* ---------- what has been paid ----------
     That is a fact, whatever the other one did to that cost at the same moment: how much, on what day, and whose money. What it costs and what is still to pay follow from it:
       a payment is as the page has it when it was changed there, and otherwise as it is here
       a cost is on the list when one of them has paid for it, and the other one didn't know that when they took it off
       a payment that was put into a line of its own belongs there, with what was changed about it: somebody else does it now, and the first ones keep something (swap, in money/plain.js)
       what comes back of a cost that is off the list goes to those who have paid for it
       a price is one thing: what it is, whether it is for each guest, and whether it is certain come from the one who changed it last
       a price below what has been paid is what has been paid. One for each guest is another thing: it goes with the list, and what stands beside it as amount is from before, and nobody looks at it
       whoever paid is one of those who give something */
  const FACT = ["amount", "paid", "parts", "how"], OVER = ["state", "kept", "refunded", "backTo"], PRICE = ["state", "amount", "head", "each", "about", "open", "headWas"], sum = (l) => l.reduce((n, x) => n + x.amount, 0), paid = (l) => l.filter((p) => p.paid), fixed = (l) => l.filter((p) => p.paid || !p.rest), short = (t) => (t.length > 40 ? t.slice(0, 39).trimEnd() + "…" : t);
  const how = (p) => p.how ?? null, from = (p) => p.parts.map((x) => x.from), sameFact = (p, q) => (!p?.paid && !q?.paid) || !!p?.paid && p.paid === q?.paid && p.amount === q.amount && how(p) === how(q) && alike(p.parts, q.parts), knew = (p, q) => !p?.paid || !!q?.paid && p.amount === q.amount;
  /* one payment, as they knew it (a), as it is here (b) and as it is on the page (c). Was it paid already, and each of them has changed something about it, then both of it counts */
  const fact = (a, b, c) => {
    if (!a?.paid || !b?.paid || !c?.paid) return sameFact(a, c) ? b : c; const amount = a.amount === c.amount ? b.amount : c.amount, parts = alike(from(a), from(c)) ? b.parts : c.parts;
    return { ...b, amount, paid: a.paid === c.paid ? b.paid : c.paid, how: how(a) === how(c) ? how(b) : how(c), parts: parts.length === 1 ? [{ ...parts[0], amount }] : [parts, c.parts, b.parts].find((l) => sum(l) === amount) || parts };
  };
  /* what it costs, as somebody typed it. With no price there is only what has been paid */
  const priced = (c) => (c.open ? null : c.head ?? c.each ?? c.amount ?? null), repriced = (a, b) => ![a, b].some((c) => c.state === "cancelled") && !alike(priced(a), priced(b));
  /* a cost that is off the list, and something of it is kept: so much comes back, from the last payment on, to whoever it was from (cancel, in money/model.js) */
  const returned = (c) => {
    if (c.state !== "cancelled") return c; const all = paid(c.pays), n = sum(all), most = new Map(); for (const p of all) for (const x of p.parts) most.set(x.from, (most.get(x.from) || 0) + x.amount); const l = c.backTo || [], kept1 = Math.min(c.kept ?? n, n);
    if (sum(l) === n - kept1 && kept1 === (c.kept ?? n) && l.every((x) => x.amount <= (most.get(x.from) || 0))) return c; let back = n - kept1; const backTo = []; for (const p of [...all].reverse()) for (const x of p.parts) { const k = Math.min(back, x.amount); if (k > 0) { backTo.push({ from: x.from, amount: k }); back -= k; } } return { ...c, ...(c.kept != null && { kept: kept1 }), backTo };
  };
  /* what isn't in a list comes in where it stands in another one */
  const weave = (l, there, some) => {
    const here = new Set(l.map((x) => x.id)), after = new Map([[null, []]]); let last = null, n = 0; for (const { id } of there) if (here.has(id)) last = id; else if (some.has(id)) { n++; if (!after.has(last)) after.set(last, []); after.get(last).push(some.get(id)); } return n ? [...after.get(null), ...l.flatMap((x) => [x, ...(after.get(x.id) || [])])] : l;
  };
  /* a page from before says nothing about the costs it knew. A payment that it takes off, and that is paid here, was a bill there: nothing else takes off one that is paid, but for one that was only there because it was paid */
  const supposed = (o, l) => { if (l.some(([p]) => p.length === 4 && p[3] === "who")) return o; const off = new Set(l.flatMap(([p, v]) => (p.length === 5 && p[3] === "pays" && v === undefined ? [p[4]] : []))); return { ...o, pays: o.pays.map((p) => (p.paid && !p.typed && off.has(p.id) ? { ...p, paid: null, parts: [], how: null } : p)) }; };
  const payments = (old, is, steps, was, told, now1) => {
    const about = new Map(), one = (id) => { if (!about.has(id)) about.set(id, { l: [], copy: null }); return about.get(id); };
    for (const x of steps) { const [[part, list, id], v] = x; if (part !== "money") continue; if (list === "costs" && typeof id === "string" && id !== ">") one(id).l.push(x); if (list === "gone") for (const g of Array.isArray(v) ? v : [v]) if (named(g?.c)) { const o = one(g.c.id); if (id !== "-") o.copy = g.c; } }
    if (!about.size) return is;
    const { costs: L0, gone: G0 = [] } = old.money, { costs: L1, gone: G1 = [] } = is.money, off = (l) => new Map(l.map((g) => [g.c.id, g.c])), costs0 = byIds(L0), gone0 = off(G0), costs1 = byIds(L1), gone1 = off(G1), now = new Map(), back = new Map(), lines = new Map(L1.flatMap((c) => c.pays.map((p) => [p.id, c.id]))), lone = new Map();
    for (const [id, { l, copy }] of about) {
      const o = costs0.get(id) || gone0.get(id), whole = l.findLast(([p]) => p.length === 3), came = !!whole && whole[1] !== undefined, left = !!whole && !came, k = was("money", id) || (o && l.length && !came ? supposed(o, l) : undefined); if (!o && !k) continue;
      const v = k ? apply({ costs: [k] }, l.map(([p, ...x]) => [p.slice(1), ...x])).costs[0] : whole?.[1], page = v || copy || k; if (!page) continue; const A = byIds(k?.pays || []), B = byIds(o?.pays || []), C = byIds(page.pays);
      const other = (p) => { const at = lines.get(p); return at && at !== id && costs1.has(id) ? at : null; }, facts = new Map([...new Set([...A.keys(), ...B.keys(), ...C.keys()])].flatMap((id) => { const a = A.get(id), at = other(id); if (!at) return [[id, fact(a, B.get(id), C.get(id))]]; const p = costs1.get(at).pays.find((p) => p.id === id); lone.set(id, [at, fact(a, B.get(id) || p, C.get(id) || p)]); return []; })), news = (M) => [...M].some(([id, p]) => !knew(p, A.get(id))), knownOn = !!k && !came && k.state !== "cancelled";
      let c = costs1.get(id); const say = (text) => told?.push({ part: "money", at: id, text: short(c.name) + text }), STAYS = " stays on the list, because something has been paid.";
      if (knownOn && !(v && v.state !== "cancelled") && o && news(B)) {
        if (!costs0.has(id)) { if (!c) continue; } else { c = { ...omit(left ? copy && gone1.get(id) || o : c, OVER), ...pick(o, OVER), pays: o.pays }; if (o.state !== "cancelled") say(STAYS); }
      } else if (knownOn && !(costs0.has(id) && o.state !== "cancelled") && v && news(C)) { c = { ...omit(c || gone1.get(id) || v, OVER), ...pick(v, OVER), pays: v.pays }; if (v.state !== "cancelled") say(STAYS); }
      if (!c) continue; if (k && v && c.state !== "cancelled") {
        if (repriced(k, v)) c = { ...omit(c, PRICE), ...pick(v, PRICE), ...(k.state === v.state && (now1 || c.state === "agreed") && { state: c.state }) };
        else if (v.open && !k.open && o && o.state !== "cancelled" && priced(o) !== null) c = { ...omit(c, PRICE), ...pick(o, PRICE) }; // something was paid for it while it had no price there, and the other one has said what it costs
      }
      /* each payment as it is, and those that are missing */
      const here = new Set(c.pays.map((p) => p.id)), some = new Map([...facts].filter(([id, p]) => p?.paid && !here.has(id)));
      let pays = c.pays.map((p) => { const f = facts.get(p.id); return f?.paid ? (sameFact(p, f) && !p.rest ? p : { ...p, ...pick(f, FACT), rest: false }) : p.paid ? { ...p, paid: null, parts: [], how: null } : p; }); if (some.size) pays = weave(weave(pays, page.pays, some), o?.pays || [], some);
      /* and what it costs with them */
      const n = sum(paid(pays)); if (n && c.state === "guess") c = { ...c, state: "agreed", [c.amount == null && !c.head ? "open" : "about"]: true };
      if (c.state === "agreed" && c.open) { pays = fixed(pays); c = pays.length ? { ...c, amount: sum(pays) } : { ...omit(c, ["open", "about"]), state: "guess", amount: null, guess: null }; }
      else if (c.state === "agreed" && !c.head && c.amount != null) {
        if (n > c.amount) { say(": more has been paid than the price, so that is the price now."); c = { ...c, amount: n }; }
        if (sum(fixed(pays)) >= c.amount) pays = fixed(pays); if (c.about && n >= c.amount) c = omit(c, ["about"]);
      }
      const o1 = costs1.get(id); c = returned({ ...c, pays: alike(c.pays, pays) ? c.pays : pays }); if (!o1) back.set(id, c); else if (!alike(o1, c)) now.set(id, c);
    }
    for (const [pid, [at, f]] of lone) { const c = now.get(at) || costs1.get(at), p = c.pays.find((p) => p.id === pid); if (!f?.paid || !p) continue; const same = sameFact(p, f), pays = same ? c.pays : c.pays.map((x) => (x === p ? { ...p, ...pick(f, FACT) } : x)), c1 = returned(same ? c : { ...c, pays, ...(c.state === "cancelled" && { amount: c.amount === sum(paid(c.pays)) ? sum(paid(pays)) : Math.max(c.amount ?? 0, sum(paid(pays))) }) }); if (c1 !== c) now.set(at, c1); }
    /* the list, with those that are back on it, each in its place. And whatever is on it isn't among those that were taken off */
    let costs = weave(L1.map((c) => now.get(c.id) || c), L0, back); const on = new Set(costs.map((c) => c.id)); for (const { at, c } of [...G1].sort((a, b) => a.at - b.at)) if (back.has(c.id) && !on.has(c.id)) { on.add(c.id); costs = [...costs]; costs.splice(Math.min(Math.max(0, at), costs.length), 0, back.get(c.id)); } costs = [...costs, ...[...back].filter(([id]) => !on.has(id)).map(([, c]) => c)]; for (const id of back.keys()) on.add(id);
    const last = new Map(G1.map((g, i) => [g.c.id, i])), gone = G1.filter((g, i) => !about.has(g.c.id) || !on.has(g.c.id) && last.get(g.c.id) === i);
    const give = byIds(is.money.people), had = byIds(old.money.people), some = new Map(costs.flatMap((c) => (about.has(c.id) ? c.pays.flatMap((p) => (p.paid ? from(p) : [])) : [])).filter((id) => !give.has(id)).map((id) => { const p = had.get(id), k = p || was("money", id); return [id, p || k && { ...k, promised: null, gifts: [] }]; }).filter(([, p]) => p)), people = weave(is.money.people, old.money.people, some), there = byIds(people);
    return { ...is, money: { ...is.money, costs, ...(is.money.gone && { gone }), people: [...people, ...[...some].filter(([id]) => !there.has(id)).map(([, p]) => p)] } };
  };

  /* ---------- the budget ----------
     What one of them adds to it, or takes out, is added to what stands here now: so when both of them add something, both sums are in it. For that a page says beside its steps what each press made different ("budget", among what it knew of
     things): own, their own money; gives, what one of the others gives in all, and had, what they had paid by then; come, what of it is still to come; names, who they are, and us, the line of the two of them. Is it a sum that somebody typed for all of it (set), then that is the
     last word: for the budget, for their own money, or for one of the others. Whoever is taken off the list gives nothing, and that is typed too. left: what is still to come of it, for somebody who isn't on the list any more. And so is how much of it is here (here). Undo, and what the other one has done, is always only a difference. A page from before says nothing about it, and then the
     last sum counts, as it did
     budgeted(a, b, op, who)   that, for one press. a, b: the money before it and after it. op, who: which press it was, and about whom */
  const paidBy = once((m) => { const out = new Map(), add = (l, k) => { for (const x of l || []) out.set(x.from, (out.get(x.from) || 0) + k * x.amount); }; for (const c of m.costs) { for (const p of paid(c.pays)) add(p.parts, 1); add(c.backTo, -1); } return (id) => out.get(id) || 0; }), givesOf = (m, p) => (p ? Math.max(p.promised || 0, paidBy(m)(p.id)) : 0); // the same as in money/plain.js
  /* what is still to come, as Money shows it: has somebody paid before their money came, then that much of it must be here already (coming, in money/plain.js). Every press about the budget writes it down like that, so only what is different from there is what they did. A payment alone writes nothing down, and what they said stays as it is */
  const shown = once((m) => (m.budget == null ? m : M.renew({ ...m, people: m.people.map((p) => ({ ...p })) }, "shown")));
  const coming = (p) => byIds((p?.gifts || []).filter((g) => !g.on)), both2 = (a, b) => new Set([...a.keys(), ...b.keys()]), sums = (m) => { const all = m.people.slice(1).reduce((n, p) => n + givesOf(m, p), 0), budget = m.budget == null ? all : Math.max(m.budget, all); return { budget, own: budget - all }; };
  const budgeted = (a, b, op = "", who = null) => {
    const said = [a, b].map((m) => byIds(m.people)), open = (p) => (p?.gifts || []).filter((g) => !g.on), A = byIds(shown(a).people), B = byIds(shown(b).people), us = [a, b].map((m) => m.people[0]?.id), was = sums(a), is = sums(b), gives = {}, come = {}, before = {};
    for (const id of both2(A, B)) {
      const p = A.get(id), q = B.get(id), n = us.includes(id) || (p?.promised || 0) === (q?.promised || 0) ? 0 : givesOf(b, q) - givesOf(a, p), G = coming(p), H = coming(q), k = us.includes(id) ? 0 : paidBy(a)(id); if (n) gives[id] = n; if (k && (n || k > (p?.promised || 0))) before[id] = k;
      /* each of them by its id: how much more, on what day, and the day it had before, if that is another one. What two of them said is to come on one day is one amount (level, in money/plain.js), so it can have the other one's id by now: as */
      const day = (g) => g.due ?? null, as = new Map([...H.values()].filter((y) => !G.has(y.id)).flatMap((y) => { const x = [...G.values()].find((x) => !H.has(x.id) && day(x) === day(y)); return x ? [[y.id, x], [x.id, null]] : []; }));
      const l = alike(open(said[0].get(id)), open(said[1].get(id))) ? [] : [...both2(G, H)].filter((g) => as.get(g) !== null).map((g) => { const x = as.get(g) || G.get(g), y = H.get(g), moved = !!x && !!y && day(x) !== day(y); return [g, (y?.amount || 0) - (x?.amount || 0), day(y || x), ...(moved || as.has(g) ? [moved && [day(x)]] : []), ...(as.has(g) ? [x.id] : [])]; }).filter(([, n, , ...more]) => n || more.length); if (l.length) come[id] = l;
    }
    const p = op === "hereIs" && (B.get(who) || b.people[0]), here = p && [p.id, sum(p.gifts.filter((g) => g.on))], names = Object.fromEntries([...new Set([...Object.keys(gives), ...Object.keys(come), ...(p ? [p.id] : [])])].map((id) => [id, (B.get(id) || A.get(id)).name]));
    const one = b.people[0] || a.people[0], some = Object.keys(gives).length > 0, none = b.budget == null && a.budget != null, own = is.own === was.own || !some && (a.budget ?? null) === (b.budget ?? null) ? 0 : is.budget - was.budget - Object.values(gives).reduce((n, x) => n + x, 0);
    const set = op === "setBudget" ? ["budget", none ? null : is.budget] : op === "weGive" ? ["own", is.own] : (op === "gives" || op === "unhelp") && gives[who] ? [who, givesOf(b, B.get(who))] : null, left = set?.[0] === who && set[1] ? [...coming(B.get(who)).values()].map((g) => [g.id, g.amount, g.due ?? null]) : [];
    return { id: "budget", l: own || some || none || set || here || Object.keys(come).length ? [{ ...(one && { us: [one.id, one.name] }), ...(own && { own }), ...(some && { gives }), ...(Object.keys(before).length && { had: before }), ...(Object.keys(come).length && { come }), ...(Object.keys(names).length && { names }), ...(set && { set }), ...(left.length && { left }), ...(here && { here }), ...(none && { none }) }] : [] };
  };
  /* the same for what somebody else has done, as far as the money before it (a) and after it (b) says. typed: the sums that they typed for all of it, as the server hands them on (told.ts): "budget", "own", somebody's id, and "here " with an id for how much of it is
     here. Those are the last word in every version that is kept for Undo as well, and they are as they stand now. The budget and their own money are two words for one thing, and the later one counts */
  const budgetedBy = (a, b, typed = []) => {
    const { id, l } = budgeted(a, b), A = byIds(a.people), B = byIds(b.people), is = sums(b), more = [], own = typed.findLast((x) => x === "budget" || x === "own");
    for (const x of new Set(typed)) {
      const here = x.startsWith("here "), who = here ? x.slice(5) : x, p = B.get(who), q = p || A.get(who); if (!q || x === "budget" || x === "own" || here && !p) continue;
      if (here && l[0]?.gives?.[who] && !p.gifts.some((g) => !g.on)) { const { [who]: _, ...gives } = l[0].gives, { [who]: _1, ...come } = l[0].come || {}; l[0] = { ...l[0], gives, come }; } // more of it is here than they give: so they give that much, and not that much more
      more.push(here ? { here: [who, sum(p.gifts.filter((g) => g.on))], names: { [who]: q.name } } : { set: [who, givesOf(b, p)], names: { [who]: q.name } });
    }
    if (own) more.push(b.budget == null ? { set: ["budget", null], none: true } : { set: [own, is[own]] }); return { id, l: [...l, ...more] };
  };
  /* the presses one after the other. What was done and taken back again is as if it had never been: then a sum that was typed isn't the last word either. Can't it be read, it counts as nothing said */
  const pressed = (l) => {
    const cents = (n) => Number.isInteger(n) && Math.abs(n) < 1e12, all = (x, f) => x === undefined || box(x) && !Array.isArray(x) && Object.values(x).every(f), each = (x, f) => Object.fromEntries(Object.entries(x || {}).map(([id, y]) => [id, f(y)]));
    const sameDays = (x, o) => Object.entries(x.come || {}).every(([id, l]) => l.every((g) => { const q = o.come?.[id]?.find((z) => z[0] === g[0])?.[3]; return !g[3] && !q || Array.isArray(q) && q[0] === g[2]; })); // it is back on the day it had
    const times = (x, k) => ({ own: k * (x.own || 0), gives: each(x.gives, (n) => k * n), come: each(x.come, (l) => Object.fromEntries(l.map(([g, n]) => [g, k * n]))) });
    const fine = (x) => box(x) && (x.own === undefined || cents(x.own)) && all(x.gives, cents) && all(x.had, cents) && all(x.come, (l) => Array.isArray(l) && l.every((g) => Array.isArray(g) && typeof g[0] === "string" && cents(g[1]))) && all(x.names, (t) => typeof t === "string" && t.length < 200) && (x.left === undefined || Array.isArray(x.left) && x.left.length < 500 && x.left.every((g) => Array.isArray(g) && typeof g[0] === "string" && cents(g[1]) && (g[2] === null || G.isDate(g[2])))) && (x.us === undefined || Array.isArray(x.us) && x.us.length === 2 && x.us.every((t) => typeof t === "string")) && [x.set, x.here].every((y) => y === undefined || Array.isArray(y) && typeof y[0] === "string" && (y[1] === null || cents(y[1])));
    if (!Array.isArray(l) || !l.every(fine)) return null; const out = [], size = (x) => Object.values(x.come || {}).reduce((n, l) => n + l.length, Object.keys(x.gives || {}).length); for (const x of l) { const n = size(x), o = out.at(-1); if (o && o.n === n && !x.set && !x.here && sameDays(x, o.x) && alike(times(x, 1), times(o.x, -1))) out.pop(); else out.push({ x, n }); } return out.map((o) => o.x);
  };
  const budget = (old, is, was) => {
    const l = pressed(was("money", "budget")?.l), had = byIds((l?.length ? shown(old.money) : old.money).people), now = byIds(is.money.people), known = (id) => { const k = was("money", id); return named(k) && !had.has(id) ? k : null; }, day = old.day || is.day;
    /* whoever has paid something stays, or comes back, with what they have paid. Their own money stays as much as it was */
    const left = new Map([...had].filter(([id]) => !now.has(id))), back = new Set([...now.keys()].filter((id) => known(id))); if (!l && !left.size && !back.size) return is;
    const by = paidBy(is.money); if (!l && ![...left.keys(), ...back].some(by)) return is;
    const S = { ...is.money, budget: l ? old.money.budget ?? null : is.money.budget ?? null }, fresh = (p) => ({ ...p, promised: null, gifts: [] }), at = (p) => { const o = had.get(p.id); return !l && now.has(p.id) ? { ...p, gifts: p.gifts.map((g) => ({ ...g })) } : l && o ? { ...p, promised: o.promised, gifts: o.gifts.map((g) => ({ ...g })) } : fresh(p); };
    S.people = weave(is.money.people, old.money.people, left).map(at); if (S.budget != null) for (const id of [...back, ...(l ? [] : left.keys())]) S.budget += by(id);
    /* the first line is always their own. In a wedding with nobody in it yet, or in a version of it from before, it can be missing */
    const [first, called] = old.money.people[0] ? [old.money.people[0].id] : l?.find((x) => x.us)?.us || []; let new1 = null; if (first && S.people[0]?.id !== first) S.people = [S.people.find((p) => p.id === first) || (new1 = fresh({ id: first, name: called, for: null })), ...S.people.filter((p) => p.id !== first)];
    const on = byIds(S.people), same = givers(S.people, day), us = S.people[0], paid0 = l ? paidBy(old.money) : by, then = new Map(), had1 = (id) => Math.max(paid0(id), then.get(id) || 0), gives = (p) => Math.max(p.promised || 0, had1(p.id)); let all = 0, least = 0; for (const p of S.people.slice(1)) { all += gives(p); least += had1(p.id); }
    /* whoever isn't here under this id has another one by now, or none: then they are on the list again, when there is something from them */
    const who = (id, name, n) => { if (!on.has(id) && typeof name === "string") { let p = same.get(name); if (!p) { if (!(n > 0 && S.people.length < 500 && G.clean(name, 60))) return; p = fresh({ id, name, for: null }); S.people.push(p); same.add(p); all += gives(p); least += by(id); } on.set(id, p); } return on.get(id); }, give = (p, n) => { if (!p || p === us) return; const was = gives(p); p.promised = n > 0 ? n : null; all += gives(p) - was; };
    /* More is still to come when something of theirs is, and less comes off that first. When it is about what is here (near), it is the nearest of it, and otherwise the last: givesNow, moreCome and lessCome in money/plain.js */
    const gifts = (p) => { counts(p.gifts.length); return p.gifts; }, open = (p) => gifts(p).filter((g) => !g.on && g.amount > 0).sort((a, b) => ((a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : 0)), shift = (p, n, near, id) => { const l = open(p); if (!near) l.reverse(); if (n > 0 && l[0]) l[0].amount += n; else if (n > 0 && id) p.gifts.push({ id, amount: n, due: null, on: null }); else for (const g of l) { const k = Math.min(g.amount, Math.max(0, -n)); g.amount -= k; n += k; } };
    for (const x of l || []) {
      for (const [id, n0] of Object.entries(x.had || {})) { const n = Math.min(n0, by(id)); if (n <= had1(id)) continue; const p = on.get(id), w = p && p !== us ? gives(p) : 0; then.set(id, n); if (p && p !== us) all += gives(p) - w; }
      const [what, n] = x.set || [], [at, here] = x.here || [], many = S.people.length, typed = !x.set || n === null ? null : ["own", "budget"].includes(what) ? us : who(what, x.names?.[what], n), again = S.people.length > many, said = at && S.budget != null ? who(at, x.names?.[at], 0) : null; let own = S.budget == null ? 0 : Math.max(S.budget, all) - all; const was = typed && (typed === us ? own : gives(typed));
      for (const [id, n] of Object.entries(x.gives || {})) if (id !== what && id !== at) { const p = who(id, x.names?.[id], n); if (p) give(p, gives(p) + n); } if (typed) give(typed, n);
      own = Math.max(0, what === "own" ? n : what === "budget" ? (n ?? 0) - all : said === us ? own : own + (x.own || 0)); if (typed) shift(typed, (typed === us ? own : gives(typed)) - was); if (again && x.left) typed.gifts = x.left.map(([id, amount, due]) => ({ id, amount, due, on: null }));
      if (said) { const all1 = said === us ? own : gives(said); if (here > all1) { for (const g of open(said)) g.amount = 0; if (said === us) own = here; else give(said, here); } else shift(said, all1 - sum(open(said)) - here, true, x.come?.[at]?.find(([, n]) => n > 0)?.[0]); }
      for (const [id, l] of Object.entries(x.come || {})) { const p = who(id, x.names?.[id], 0); if (p && p !== typed && p !== said) for (const [g, n, due, moved, as] of l) { const o = gifts(p).find((y) => !y.on && y.id === g) || as && p.gifts.find((y) => !y.on && y.id === as); if (o) { o.amount += n; o.id = g; if (moved) o.due = due ?? null; } else if (n > 0) p.gifts.push({ id: g, amount: n, due: due ?? null, on: null }); } }
      if (x.own || x.gives || x.set || x.none || said) S.budget = x.none && (what === "budget" || !own && all === least) ? null : own + all;
    }
    /* and what has been paid since, out of what they give: only when it is more than that, they give more */
    if (l && S.budget != null) S.budget = Math.max(S.budget, S.people.slice(1).reduce((n, p) => n + Math.max(p.promised || 0, by(p.id)), 0));
    const stay = (p) => (p === new1 ? S.budget != null : !left.has(p.id) || Math.max(gives(p), by(p.id)) > 0), some = S.people.slice(1).filter(stay); S.people = [...(us && (stay(us) || some.length) ? [us] : []), ...some]; for (const p of S.people) p.gifts = p.gifts.filter((g) => g.on || g.amount > 0);
    /* what is here of it follows, as after every press in Money. It keeps the day it had */
    S.today = day.today; M.renew(S, true); for (const p of S.people) { const i = p.gifts.findIndex((g) => g.on), o = (had.get(p.id) || now.get(p.id))?.gifts.find((g) => g.on); if (i >= 0 && o && o.id === p.gifts[i].id && o.amount === p.gifts[i].amount) p.gifts[i] = o; }
    return { ...is, money: { ...is.money, budget: S.budget, people: alike(S.people, is.money.people) ? is.money.people : S.people } };
  };
  /* Somebody who is off the list can have been given another answer at the same moment, and it goes into the copy that is kept of them (elsewhere). No rule looks at that one before it is put back, so it is made whole here */
  const copies = (old, is) => {
    const had = new Set(old.people.off), off = is.people.off.map((x) => { if (had.has(x)) return x; const h = mend.answers(JSON.parse(JSON.stringify(x.h)), is.day.today, true); return alike(h, x.h) ? x : { ...x, h }; });
    return off.every((x, i) => x === is.people.off[i]) ? is : { ...is, people: { ...is.people, off } };
  };
  /* A family is asked for the evening instead: a yes to the whole day is put aside, and it is there again when they are asked for the day after all (moveOver, in guests/changes.js). Whoever pressed that did it with the answers they knew of. With the
     others it comes out as if they had known: a no stays a no, and a yes is put aside, or comes back. So too in a version that is kept for Undo, when it is from before the family was moved */
  const moved = (old, is, steps, was, now) => {
    const l = new Set(steps.flatMap(([p]) => (p[0] === "people" && p[1] === "households" && p.length > 3 && (now || p[3] === "invited") ? [p[2]] : []))); if (!l.size) return is;
    const from = byIds((now || old).people.households), one = (h, id) => h?.people.find((p) => p.id === id), same = (p, q) => ANSWER.every((k) => alike(p?.[k] ?? null, q?.[k] ?? null)), so = (h, to) => { const x = JSON.parse(JSON.stringify(h)); G.CHANGE.move({ households: [x] }, x.id, to); return x; };
    const households = is.people.households.map((h) => {
      const H = l.has(h.id) ? from.get(h.id) : null, k = H && H.invited !== h.invited ? was("people", h.id) : null; if (!k) return h; counts(h.people.length * 4); const A = so(H, h.invited), B = so(k, h.invited);
      const news = new Set(h.people.filter((p) => { const a = one(H, p.id), b = one(k, p.id); return a && !(b && same(a, b) && same(one(A, p.id), one(B, p.id))) && (!p.reply || same(p, a) || same(p, k.was?.said?.[p.id])); }).map((p) => p.id)); if (!news.size) return h;
      const said = Object.fromEntries(h.people.flatMap((p) => { const x = (news.has(p.id) ? A : h).was?.said?.[p.id]; return x ? [[p.id, x]] : []; })), aside = Object.keys(said).length ? { ...(A.was || h.was), said } : null;
      const came = A.came.length === h.came.length ? A.came.map((c, i) => ({ ...c, said: [...c.said.filter((id) => news.has(id)), ...h.came[i].said.filter((id) => !news.has(id))] })) : A.came;
      return { ...h, people: h.people.map((p) => (news.has(p.id) ? { ...p, ...Object.fromEntries(ANSWER.map((k) => [k, one(A, p.id)[k] ?? null])) } : p)), ...(!alike(aside, h.was ?? null) && { was: aside }), ...(!alike(came, h.came) && { came, answers: came.length }) };
    });
    return households.every((h, i) => h === is.people.households[i]) ? is : { ...is, people: { ...is.people, households } };
  };
  const nothingLost = (old, is, steps, was = () => undefined, told = null, now = null) => { let N = is; if (is.people) N = moved(old, copies(old, everybody(old, N, steps, was)), steps, was, now); if (is.money) N = budget(old, payments(old, N, steps, was, told, now), was); return N; };
  /* now: it is a version that is kept for Undo, and what the other one did has been put together with the rest already */
  const upon = (W, steps, was = () => undefined, now, told) => { const R = ready(W, steps, was, now), V = now ? beside(R, steps, now) : R, l = listed(V, now ? steps : meeting(V, steps, was), was); return nothingLost(V, apply(V, onto(V, l, was, now), elsewhere), l, was, told, now); };
  return { onto, meeting, ready, listed, nothingLost, upon, knownIn, knownOf, budgeted, budgetedBy };
})();
const take = (W, steps, was, told) => { const old = asTyped(W), is = upon(old, steps, was, undefined, told); try { const N = settle(is); if (!wrong(N).length) return N; } catch { /* then it needs mending as well */ } return settle(mend(is, old)); };

const mend = (() => {
  const { clean, isDate, partnerOf, householdName } = G, FOODS = ["vegetarian", "vegan", "pescatarian", "halal"], sum = (l, f) => l.reduce((n, x) => n + f(x), 0), words = (t, most) => (typeof t === "string" && clean(t, most)) || null;
  const only = () => { const seen = new Set(); return (k) => !seen.has(k) && !!seen.add(k); };
  /* everybody in one place: in the newest one. places: [[id, place], ...], old: the places from before */
  const newest = (places, old) => { const at = new Map(); for (const [id, k] of places) if (!at.has(id) || !old.has(k)) at.set(id, k); return at; };

  /* ---------- the people ---------- */
  /* When an invitation was sent and what for, what they have answered, and what of it came from their page. part: it is a copy that is off the list. Others of them can still be on it, or in a copy of their own, and what it says about those stays */
  const answers = (h, today, part) => {
    const l = h.people, upTo = (d) => (!isDate(d) ? null : d > today ? today : d), by = new Map(l.map((p) => [p.id, p])), here = (id) => part || by.has(id);
    h.sent = upTo(h.sent); if (h.sent) { h.sentFor ||= h.invited; h.again = h.again.map(upTo).filter((d) => d && d >= h.sent).sort(); } else Object.assign(h, { sentFor: null, again: [], undated: false });
    /* the yes that was put aside when they were invited for something else comes back when they are invited for that again */
    if (h.was) { for (const [id, a] of Object.entries(h.was.said)) if (!here(id) || a.reply !== "yes" || !upTo(a.on)) delete h.was.said[id]; if (h.was.to === h.invited) for (const p of l) if (!p.reply && h.was.said[p.id]) Object.assign(p, h.was.said[p.id]); if (!h.sent || h.was.to !== h.sentFor || h.was.to === h.invited || !Object.keys(h.was.said).length) h.was = null; }
    for (const p of l) if (p.reply) { p.how ||= "told"; p.on = upTo(p.on) || today; const b = p.before; if (b && (b.reply === p.reply || !isDate(b.on))) p.before = null; else if (b && b.on > p.on) b.on = p.on; } else p.how = p.on = p.before = null;
    h.came = h.came.map((c) => ({ ...c, on: upTo(c.on) || today, ...Object.fromEntries(["said", "food", "needs", "named"].map((k) => [k, c[k].filter((id) => here(id) && (k !== "said" || !by.has(id) || by.get(id).how === "link"))])) })).sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)); h.answers = h.came.length; return h;
  };
  const people = (W, was) => {
    const P = copy(W.people), today = W.day.today, upTo = (d) => (!isDate(d) ? null : d > today ? today : d), all = (P) => P.households.flatMap((h) => h.people.map((p) => [p.id, h.id + " " + p.id])), at = newest(all(P), new Set(was ? all(was.people).map((x) => x[1]) : []));
    for (const h of P.households) h.people = h.people.filter((p) => at.get(p.id) === h.id + " " + p.id); P.households = P.households.filter((h) => h.people.length);
    for (const h of P.households) {
      const l = h.people, by = (id) => l.find((p) => p.id === id);
      for (const p of l) { p.first = clean(p.first, 60); p.last = clean(p.last, 60); if (!p.first && p.last) { p.first = p.last; p.last = ""; } if (p.plusOf && p.first === "" && p.last) p.last = ""; }
      /* whose guest somebody is */
      for (const p of l) { const x = by(p.plusOf); if (p.plusOf && (!x || x === p || x.plusOf || x.child)) p.plusOf = null; }
      for (const p of l) if (p.plusOf && !p.child && l.find((x) => x.plusOf === p.plusOf && !x.child) !== p) p.plusOf = null;
      for (const p of l) if (!p.first && !p.plusOf) { const x = l.filter((x) => x !== p && x.first && !x.plusOf && !x.child && (p.child || !l.some((y) => y.plusOf === x.id && !y.child))).sort((a, b) => !!a.pair - !!b.pair)[0]; if (x) p.plusOf = x.id; else p.first = p.child ? "Child" : "Guest"; }
      h.name = clean(h.name, 120) || householdName(l); for (const k of ["group", "note", "ours", "email", "phone", "address"]) h[k] = words(h[k], 1000);
      answers(h, today); for (const p of l) { if (!FOODS.includes(p.diet)) p.diet = null; p.allergy = words(p.allergy, 300); p.needs = words(p.needs, 120); p.short = words(p.short, 40); p.ate = !!(p.ate || p.diet || p.allergy); }
    }
    /* who is with whom, and who is kept apart: both ways, and nobody twice */
    const on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, { h, p }]))), both = (a, b) => a && b && a.p !== b.p && !a.p.child && !b.p.child && a.p.pair === b.p.id && b.p.pair === a.p.id && partnerOf(a.h, a.p) === b.p.id && partnerOf(b.h, b.p) === a.p.id;
    for (const x of [...on.values()].filter((x) => x.p.pair && !both(x, on.get(x.p.pair)))) x.p.pair = null;
    const new1 = only(); P.apart = P.apart.filter((two) => { const [a, b] = two.map((id) => on.get(id)); return a && b && a.p !== b.p && partnerOf(a.h, a.p) !== b.p.id && new1([...two].sort().join()); });
    /* whoever is on the list isn't off it as well */
    const new2 = only(); for (const id of on.keys()) new2(id);
    P.off = P.off.map((x) => { const l = x.h.people, keep = l.map((p) => new2(p.id)); return { ...x, on: upTo(x.on) || today, h: answers({ ...x.h, name: clean(x.h.name, 120) || householdName(l), people: l.filter((_, i) => keep[i]) }, today, true), spots: l.map((_, i) => x.spots[i] ?? i).filter((_, i) => keep[i]) }; }).filter((x) => x.h.people.length);
    P.looked = upTo(P.looked); for (const x of P.us) { if (!FOODS.includes(x.diet)) x.diet = null; x.allergy = words(x.allergy, 120); }
    const t = P.told; if (t) { t.on = upTo(t.on) || today; const new3 = only(); t.ids = t.ids.filter((id) => on.has(id) && new3(id)).slice(0, Math.max(0, t.adults + t.children - 2)); for (const id of Object.keys(t.food)) if (!t.ids.includes(id)) delete t.food[id]; t.us = t.us.map((w) => clean(w, 400)); }
    return same(P, W.people);
  };

  /* ---------- the money ---------- */
  const money = (W) => {
    const S = JSON.parse(JSON.stringify(moneyOf(W))), new1 = only(), own = (l) => l.filter((x) => new1(x.id)); S.people = own(S.people); S.costs = own(S.costs);
    const { paidOut, openPays, backOf } = M, whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0), us = () => { if (!S.people.length) S.people.push({ id: S.costs[0]?.id.replace(/^\w+-/, "ws-") || "ws-ours", name: "Our savings", promised: null, for: null, gifts: [] }); return S.people[0].id; };
    /* whose money it was adds up to what was paid. What isn't said is their own */
    const fit = (l, n) => { const out = []; for (const x of l || []) { const k = Math.min(n, whole(x.amount)); if (!k || !S.people.some((p) => p.id === x.from)) continue; n -= k; const same = out.find((y) => y.from === x.from); if (same) same.amount += k; else out.push({ from: x.from, amount: k }); } if (n > 0) { const id = us(), same = out.find((y) => y.from === id); if (same) same.amount += n; else out.push({ from: id, amount: n }); } return out; };
    for (const c of S.costs) {
      c.pays = own(c.pays); c.quotes = own(c.quotes); if (c.head && c.each) delete c.each; if (c.state !== "agreed") c.pays = c.pays.filter((p) => p.paid);
      let rest = false; for (const p of c.pays) { if (p.paid) { p.rest = false; p.amount = whole(p.amount); p.parts = p.amount ? fit(p.parts, p.amount) : []; continue; } p.parts = []; if (p.rest && rest) p.rest = false; rest ||= p.rest; }
      for (const l of ["Last payment", "Next payment", "The rest", "In full"]) c.pays.filter((p) => p.label === l).slice(l === "In full" && c.pays.length > 1 ? 0 : 1).forEach((p) => { p.label = "Part payment"; });
      if (c.state === "cancelled") { if (c.kept != null) c.kept = Math.max(0, Math.min(c.kept, paidOut(c))); const n = backOf(c); if (sum(c.backTo || [], (x) => x.amount) !== n || (c.backTo || []).some((x) => !S.people.some((p) => p.id === x.from))) c.backTo = n ? fit(c.backTo, n) : []; }
      if (c.each && (c.state === "guess" && c.amount != null || c.state === "agreed" && !c.open)) delete c.each; c.pays = c.pays.filter((p) => p.paid || p.rest || p.amount > 0); void openPays;
    }
    S.people.forEach((p, i) => { p.gifts = own(p.gifts).filter((g) => g.on || whole(g.amount)); if (!i) p.promised = null; }); if (S.aside !== undefined && !whole(S.aside)) delete S.aside;
    /* and Money's own sums do the rest. What they add has the same name every time */
    const had = new Set(S.costs.flatMap((c) => c.pays.map((p) => p.id))); renewed(S); M.CHANGE.guests(S, {});
    for (const c of S.costs) for (const p of c.pays) if (!had.has(p.id)) { let n = 0; while (had.has(`${c.id}-s${n}`)) n++; had.add(p.id = `${c.id}-s${n}`); }
    return same(moneyIn(S), W.money);
  }, renewed = (S) => { if (S.m !== 2) M.renew(S); };

  /* ---------- the room ---------- */
  const room = (W, was) => {
    const R = copy(W.room), known = new Set([...PAIR, ...W.people.households.flatMap((h) => h.people.map((p) => p.id))]), all = (l) => l.flatMap((t) => t.seats.flatMap((id, i) => (id ? [[id, `${t.id} ${i} ${id}`]] : [])));
    /* a table with fewer chairs than before: whoever sat on one that is gone takes a free one there */
    for (const t of R.tables) { const over = t.seats.slice(t.cap).filter((id) => known.has(id)); t.seats = Array.from({ length: t.cap }, (_, i) => (known.has(t.seats[i]) ? t.seats[i] : null)); for (const id of over) { const i = t.seats.indexOf(null); if (i >= 0 && !t.seats.includes(id)) t.seats[i] = id; } }
    const at = newest(all(R.tables), new Set(was ? all(was.room.tables).map((x) => x[1]) : [])); for (const t of R.tables) t.seats = t.seats.map((id, i) => (id && at.get(id) === `${t.id} ${i} ${id}` ? id : null));
    return same(R, W.room);
  };
  return Object.assign((W, was = null) => {
    let N = W; const one = (k, f) => { const q = f(N, was); if (q !== N[k]) N = { ...N, [k]: q }; };
    one("people", people); one("room", room); if (N.run) one("run", (W) => (Run.faults(W.run).length ? Run.mended(W.run) : W.run)); let bad = true; try { bad = wrong(settle(N), ["money"]).length > 0; } catch { /* the sums can't even be done */ } if (bad) one("money", money); return N;
  }, { answers });
})();
export { PARTS, DAY, PAIR, guestsOf, moneyOf, peopleIn, dayIn, moneyIn, heads, settle, wrong, roomOf, diff, apply, alike, digest, within, asTyped, elsewhere, onto, meeting, ready, listed, nothingLost, knownIn, knownOf, take, mend, G, M, Run, Couple };
