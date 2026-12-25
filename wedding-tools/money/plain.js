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
  supplier: (S, id, who) => { const c = costBy(S, id), was = c.who || ""; who = who.trim(); if (who === was) return null; c.who = who || null; return who ? say2(`${brief(c.name)}: with ${brief(who)}${was ? ` now, not ${was}` : ""}.`, `putting ${brief(c.name)} with ${brief(who)}`, was && `${brief(c.name)}: with ${was} again.`) : say2(`${brief(c.name)}: with nobody yet.`, `taking ${was} off ${brief(c.name)}`, `${brief(c.name)}: with ${was} again.`); },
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
