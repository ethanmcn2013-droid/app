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
const newId = (k) => k + (++uidN).toString(36) + Math.floor(Math.random() * 1e9).toString(36);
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
