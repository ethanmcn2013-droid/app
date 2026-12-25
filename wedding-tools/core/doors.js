/* === doors ===
   Each tool keeps its object called Store, with the names and the answers it always had. Under it is the one wedding: Store.S is the plan as that tool knows it, made from the quarters, and what it puts back is split up again.
   T is what the tool brings along: its own CHANGE and faults, so that what runs here is what its own checks look at, and its own document and way to listen. Asleep, its document says it is hidden: then the news waits until it wakes */
const TITLE = { guests: "Guests", money: "Money", seating: "Seating", run: "Run sheet" };
/* a sentence without the marks that only Guests can read */
const bare = (t) => t.replace(/\u2066[^=\u2069]*=/g, "").replace(/[\u2066-\u2069]/g, "");
/* A step as the others say it. Money's sentences are full of amounts, and no amount is ever seen outside of Money. So there it is made from what Money calls it when it is taken back, and without the sum: "the €500 for Photography" is "You paid for Photography." */
const SUM = "(?:[€£]|[A-Z]{1,2}\\$|(?:CHF|SEK)\u00a0)\\d(?:[\\d,.]*\\d)?", LESS = [[`^changing (?!the |how |what |when |your )(.+) to ${SUM}$`, "changing the price of $1"], [`^the ${SUM} for `, "paying for "], [` to ${SUM}$`, ""], [`the ${SUM}`, "the money"], [SUM, "money"]].map(([a, b]) => [new RegExp(a, "g"), b]), DID = { choosing: "chose", giving: "gave", keeping: "kept", making: "made", paying: "paid", putting: "put", saying: "said", taking: "took" };
const abroad = (h) => (h.part === "money" && h.was ? LESS.reduce((t, [a, b]) => t.replace(a, b), h.was).replace(/^(\w+)ing\b/, (w, verb) => `You ${DID[w] || verb + "ed"}`) + "." : bare(h.far || h.said || h.text));
/* Guests cuts what it says to its own line, because the card beside it shows who: "They are invited for the evening only now." In another part no card is open, so there it is said with the names for as long as they fit.
   short: what Guests says, f: gives the same sentence again, with the core's own copy of what makes it. Nothing when it is no other one */
const wide = (f) => { const { brief } = G, most = brief.most; brief.most = 90; try { return f(); } finally { brief.most = most; } }, far = (short, f) => { const t = wide(f); return t && t !== short ? { far: t } : {}; };
/* the last thing they did, and what was only looked at is none. again: the one that Redo would do */
const lastOf = (again) => (again ? Core.fwd.at(-1) : Core.back.findLast((h) => !h.quiet)) || null;
/* for how many milliseconds the last thing they did is still new. The sentence beside Undo is white for eight seconds after it was done, wherever they are by then, and quieter from then on. Every part asks here, so it keeps its light on the way from one to another */
const newFor = () => Math.max(0, (lastOf(false)?.when || 0) + 8000 - Date.now());
/* where it was done, seen from one of the parts: null when that is here. Another wedding was opened in all three, so that is taken back from wherever they are */
const doneIn = (h, part) => (h && !h.load && h.part !== part ? TITLE[h.part] : null);
/* For the frame, and for whoever draws the button: which part Undo belongs to, the screen it was done on, the words for it, and what the button is called in another part. null: there is nothing to undo.
     last()   { part: "guests", at: "guests", text: "Niall can't come.", label: "Undo in Guests", also, touched, load }      last(true)   the same for Redo, and what that would do.      load: true when it is another wedding, and no part of its own
   part: who asks. also and touched are what followed from it there (followed.js). Without it they are those of the part it was done in */
const last = (again = false, part = null) => {
  const h = lastOf(again), w = again ? "Redo" : "Undo"; if (!h) return null;
  return when({ part: h.part, at: h.at, text: abroad(h), label: h.load ? w : `${w} in ${TITLE[h.part]}`, load: !!h.load }, () => { const now = Core.still; return h.load ? NONE : again ? followed(now, settle({ ...now, ...h.keep }), part || h.part, { by: h.part }) : followed(Core.before, now, part || h.part, { by: h.part }); });
};
/* o with also and touched on it. They are worked out when somebody reads them, and once */
const NONE = { also: null, touched: [] }, when = (o, f) => { let r = null; const of = (k) => ({ enumerable: true, get: () => (r ||= f())[k] }); return Object.defineProperties(o, { also: of("also"), touched: of("touched") }); };
/* The frame sets this with on({ away: f }). f(last, again) goes to the part where it was done and presses Undo there, so that they see it going back. Until it is set, a tool takes back what another one did from where it stands */
let away = null; const on = (o) => { if ("away" in o) away = o.away; };

/* ---------- what a part missed ----------
   since(part): what was done in the other parts, and what guests answered on their phones, since that part was last on the screen. null when nothing was, else { n, text, also, touched, all, load }
     n          how many things.     text, also   the last of them, in words for this part: "Niall can't come after all.", "Dinner and drinks is €95 less."
     touched    what is different here from how they left it, by id. What was done and taken back again in between is not in it
     all        the sentence about everything together, when it was more than one thing. also is only about the last one, and doesn't add up to a figure that moves by all of them
     load       another wedding was opened meanwhile. Then touched is empty: all of it is another one
   It stays the same for as long as the part is up, and starts again when it goes to sleep.
   Nobody tells the core who is on the screen, and it needn't be told: only one part is awake, and that is the one whose document isn't hidden. Whoever wakes up has sent the one before to sleep */
const parts = {}, AGAIN = { undo: "Undone: ", redo: "Done again: " }; let up = null; // part -> { hidden(), missed: what it is missing now, was: what it had missed when it woke up }
const turn = (W = Core.W) => {
  const now = Object.keys(parts).find((k) => !parts[k].hidden()); if (!now || now === up) return;
  if (up) parts[up].missed = { from: W, n: 0, l: [] }; const p = parts[now]; p.was = p.missed && { ...p.missed, l: [...p.missed.l], to: W }; up = now;
};
Core.on((why) => { turn(why.before); if (!why.step?.quiet) for (const { missed: m } of Object.values(parts)) if (m) { m.n++; m.last = { ...why, after: Core.W }; m.l.push(m.last); m.load ||= why.load; } });
/* the things that made something different here since the part was last on the screen, in their order. Whom they gave a chair is none for Money, and what was paid is none for Guests */
const hits = (part) => (parts[part].was?.l || []).filter(({ before: a, after: b }) => (a.people !== b.people || a.day !== b.day || part === "money" && a.money !== b.money || part === "run") && followed(a, b, part).touched.length);
const since = (part) => {
  const p = parts[part], m = p && (part === up ? p.was : p.missed); if (!m?.n) return null; const { last: h, n, load } = m, t = said(h, part), all = load ? NONE : followed(m.from, m.to || Core.W, part, { many: n > 1 });
  return { n, text: t && (AGAIN[h.kind] || "") + t.replace(/[^.?!)]$/, "$&."), also: came(h, h.after, part).also, touched: all.touched, all: n > 1 ? all.also : null, load: !!load };
};
/* what followed for one of the parts from something the core told, and is: the wedding after it. From another window it may be more than one thing, and the sentence in front is only about the last */
const came = (why, is, part) => { const other = why.kind === "other"; return why.load ? NONE : followed(why.before, is, part, { by: other ? null : why.part, many: other && why.op !== "send" && why.op !== "told" }); };
/* what was done, in words for one of the parts */
const said = (why, part) => (!why.text ? null : why.part === part ? why.text : abroad(why.step || why));

/* What all of them have. make: the plan as this tool knows it. sees: what of the wedding is in it. For as long as that is the same, so is the plan: the same object, whatever they do in the other tools */
const door = (part, T, make, sees) => {
  parts[part] = { hidden: () => T.document.hidden, missed: null, was: null }; setTimeout(() => wake()); // whether it is on the screen, or was only made ahead, is known when this moment is over
  const alike = (a, b) => !!b && a.every((x, i) => x === b[i]); let of = null, S = null, from = null; const view = () => { if (of !== Core.W) { of = Core.W; const is = sees(of); if (!alike(is, from)) { from = is; S = make(of); } } return S; };
  const seen = new Set(), tell = (why) => seen.forEach((f) => f(view(), why)); let waits = null, had = null; const news = () => { const is = sees(Core.W), n = !alike(is, had); had = is; return n; };
  /* What was done elsewhere is told as "other", or as "load" with away when it is another wedding. Its words come along only when it is something they can see here. also and touched: what followed from it here (followed.js).
     Asleep it is told once, when they come back: where the last thing was done can be read then (canUndo, said). An answer from a phone is told as well, because nobody here has seen it */
  Core.on((why) => {
    const other = why.load ? { kind: "load", text: null, away: true } : { kind: "other", text: null }, mine = why.part === part && why.kind !== "other", new1 = news(), sent = why.kind === "other" && (why.op === "send" ? new1 : why.op === "theirs") && { op: why.op, a: why.a, text: said(why, part) }, is = Core.W; // theirs: the other one of the two did it, in the app. It is said in whichever part is up
    if (T.document.hidden) { waits = why.load ? other : { ...(waits || other), ...(why.op === "send" && sent) }; return; }
    tell(when(mine ? { kind: why.kind, op: why.op, a: why.a, text: why.text } : why.load ? other : { ...other, ...(sent || { text: new1 ? said(why, part) : null }), from: why.part }, () => came(why, is, part)));
  });
  const wake = () => { if (T.document.hidden) return; const first = up !== part && !parts[part].missed; turn(); if (first && phoned && !waits) waits = { kind: "other", op: "send", a: phoned.why.a, text: said(phoned.why, part) }; /* somebody answered on a phone before this part was ever opened */ if (!waits) return; const w = waits; waits = null; tell(w); };
  const { listen } = T; for (const k of ["hashchange", "pageshow", "focus"]) listen(k, wake); /* the browser's own addEventListener wants to be called by itself */ T.document.addEventListener("visibilitychange", wake);
  /* Undo and Redo. When it was done somewhere else the frame goes there, and that part takes it back */
  const go = (again) => { if (away && doneIn(lastOf(again), part)) { away(last(again), again); return null; } return again ? Core.redo() : Core.undo(); };
  /* the sentence says where it was done for as long as the button doesn't. Once the frame goes there the button is "Undo in Guests", and one of the two is enough */
  const where = (again) => doneIn(lastOf(again), part), words = (h, own) => { const at = doneIn(h, part); return !h ? null : at ? (away ? "" : `In ${at}: `) + abroad(h) : h.part === part ? own(h) : bare(h.text); };
  return { view, go, words, tools: (o) => Object.defineProperties(o, Object.getOwnPropertyDescriptors({
    get S() { return view(); }, get name() { return Core.name; }, get saved() { return Core.saved; }, get steps() { return Core.back.length; },
    get undoIn() { return where(false); }, get redoIn() { return where(true); }, // "Money", when the last thing was done there and not here
    kept: Core.kept, on: (f) => { seen.add(f); return () => seen.delete(f); },
  })) };
};

/* ---------- Guests ---------- */
const guests = (T) => {
  const D = door("guests", T, guestsOf, (W) => [W.day, W.people]), S = D.view, own = { all: T.WEDDINGS, part: "guests" }, say = (h) => D.words(h, (h) => h.text);
  const change = (op, ...a) => {
    const newer = Core.fresh("guests"), was = S(); let said = null, next = JSON.parse(JSON.stringify(was)); next.ids = { ...Core.top }; // a number is never used twice, not even one of somebody who was taken back
    try { said = T.CHANGE[op](next, ...a); } catch (e) { if (!newer) throw e; return null; } // what they pressed may be gone from the newer list
    if (said === null) return null; if (next.ids.h === Core.top.h && next.ids.p === Core.top.p) next.ids = was.ids; let bad = T.faults(next);
    /* somebody who comes back can have been kept with an answer that doesn't go together, from before that was put right in time (mend.js) */
    if (bad.length && op === "putBack") { next = guestsOf(mend({ ...Core.W, people: peopleIn(next) }, Core.W)); bad = T.faults(next); } if (bad.length) return Core.refused(false, "refused a change that breaks a rule:", op, bad);
    /* A guest answers in parts: who is coming, then the food, then a few words. On one day, with nothing in between, that is one step */
    const join = op === "send" && `${a[0]} ${was.today}`;
    return Core.put("guests", { ...Core.W, day: dayIn(next, Core.W.day.cur), people: peopleIn(next) }, { text: said, ...far(said, () => G.CHANGE[op](JSON.parse(JSON.stringify(was)), ...a)), op, a, join, joined: (W) => T.cameIn(T.houseBy(guestsOf(W), a[0]), T.houseBy(next, a[0])) }) ? said : null;
  };
  return D.tools({
    get canUndo() { return say(lastOf()); }, get canRedo() { return say(lastOf(true)); }, change, pull: Core.pull, arrived: (hid, x) => Core.arrived(hid, x) || null,
    undo: () => say(D.go(false)), redo: () => say(D.go(true)), load: (w) => open(w, "guests", own), start: (w) => { Core.start(w, own); return S(); },
  });
};

/* ---------- Money ----------
   Its sentences come in three: what happened, what it was called before it happened, and what it is when it is taken back */
const money = (T) => {
  let undone = null, again = null; Core.on((why) => { if (why.kind === "undo") undone = D.words(why.step, (h) => h.text); if (why.kind === "redo") again = why.step; }); // before the door, so that it is there when anybody is told
  const D = door("money", T, moneyOf, (W) => [W.day, W.money, JSON.stringify(heads(W))]), S = D.view, own = { all: T.WEDDINGS, part: "money" }, back = () => Core.back, real = () => lastOf();
  /* what a step was, to put after "before" or "Undo:" */
  const clause = (h) => D.words(h, (h) => h.was || h.text.replace(/\.$/, "").replace(/^(You|The) /, (t) => t.toLowerCase()));
  /* The bills of a cost follow the count. When they change such a cost, what they typed before and what they change now both count: a bill that only shrank because five can't come is not one they made smaller.
     old: as they typed it, fit: as the count made it, now: as it is with this change. null: they have touched the price itself, so what is there now is what they typed */
  const PRICE = ["state", "amount", "head", "each", "about", "open", "kept", "guess"], t = JSON.stringify;
  const typedNow = (old, fit, now) => {
    if (PRICE.some((k) => t(now[k]) !== t(fit[k]))) return null; const by = (c, p) => c.pays.find((q) => q.id === p.id), pays = [];
    for (const p of old.pays) { const f = by(fit, p), n = by(now, p); if (!f) pays.push(p); else if (n) pays.push(n.paid && !p.paid ? n : Object.fromEntries(Object.keys(n).map((k) => [k, t(n[k]) === t(f[k]) ? p[k] : n[k]]))); }
    for (const n of now.pays) if (!by(old, n) && t(n) !== t(by(fit, n))) pays.push(n); const c = { ...now, pays }; for (const k of PRICE) if (k in old) c[k] = old[k]; else delete c[k]; return c;
  };
  const quarter = (N) => {
    const typed = { ...Core.W.money.typed }, was = Core.W.money; if (!Object.keys(typed).length) return moneyIn(N); const F = (id) => was.costs.find((c) => c.id === id), touched = [];
    for (const id of Object.keys(typed)) {
      const c = N.costs.find((c) => c.id === id), g = c ? null : N.gone?.find((g) => g.c.id === id), n = c || g?.c, now = n && (t(n) === t(F(id)) ? typed[id] : typedNow(typed[id], F(id), n));
      if (g && now) g.c = now; /* off the list it is kept as they typed it */ if (c && now) { typed[id] = now; if (now !== Core.W.money.typed[id]) touched.push(id); } else delete typed[id];
    }
    /* and it has to come out at what they see. When it doesn't, what they see is what counts */
    if (touched.length) { const M1 = bills({ ...Core.W, money: moneyIn(N, typed) }); for (const id of touched) if (t(M1.costs.find((c) => c.id === id)) !== t(N.costs.find((c) => c.id === id))) delete typed[id]; }
    return moneyIn(N, typed);
  };
  /* What they type comes in the way Guests takes it: one line, and without the signs nobody sees that turn the words after them around, or cut a sentence in two */
  const neat = (v, most) => (typeof v === "string" ? G.clean(v, most) : Array.isArray(v) ? v.map((x) => neat(x, most)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, neat(x, k === "note" ? 1000 : most)])) : v);
  const change = (op, ...a) => make(false, op, ...a.map((x) => neat(x, op === "detail" ? 1000 : 120))), make = (quiet, op, ...a) => {
    const newer = Core.fresh("money"), q = back().at(-1)?.quiet ? back().at(-1) : null, only = q && moneyOf({ ...Core.W, ...q.keep }), had = only && S().costs.find((c) => !only.costs.some((x) => x.id === c.id)), at = (P) => t(P.costs.find((c) => c.id === had.id)), copyOf = (P) => ({ ...JSON.parse(t(P)), rev: Core.W.rev }); let next = copyOf(S()), said = null, was = null, redo; // rev: a price says after which change it was typed, and that is one of all three tools
    /* what they pressed may be gone from the newer plan. And what they are only looking at stays out of a change that is about something else: it came along, and then it stood on the list for good */
    try { said = T.CHANGE[op](next, ...a); if (said != null && had && at(S()) === at(next)) said = T.CHANGE[op](next = copyOf(only), ...a); } catch (e) { if (!newer) throw e; return null; }
    if (said == null) return null; [said, was, redo] = said.split("\u0001"); const bad = T.faults(next, true); if (bad.length) return Core.refused(quiet, "refused a change that breaks the sums:", op, bad);
    return Core.put("money", { ...Core.W, money: quarter(next) }, { text: said, was, again: redo, op, a, quiet }) ? said : null;
  };
  return D.tools({
    get canUndo() { return clause(real()); }, get canRedo() { return clause(lastOf(true)); }, change,
    /* what was said when the step was taken that Undo would take back, and the plan it would bring back. undone, last: the step that was undone last, and the one that was just done again */
    get said() { return D.words(real(), (h) => h.text); }, get before() { const W = Core.before; return W && moneyOf(W); }, get undone() { return undone; }, get last() { return again; },
    /* something that has to be there to be looked at: a usual cost with nothing filled in. It is no step. The next change takes it along, and forget() takes it away again. plan: the plan without it */
    look: (op, ...a) => make(true, op, ...a), forget: () => { Core.forget(); }, get looking() { return !!back().at(-1)?.quiet; }, get plan() { const q = back().at(-1); return q?.quiet ? moneyOf({ ...Core.W, ...q.keep }) : S(); },
    undo: () => clause(D.go(false)), redo: () => { const h = D.go(true); return h && D.words(h, (h) => h.text); }, load: (w) => open(w, "money", own), start: (w) => { Core.start(w, own); return S(); },
  });
};

/* ---------- Seating ----------
   Its people come from the list. seats(W) says who there is, how they are called on a card, what they need, who came together, who still has no chair and who can't come. What it changes about them itself is the list, so it is right in all three */
const PLURAL = (n) => n + (/(s|x|z|ch|sh)$/i.test(n) ? "es" : "s"), LATIN = /^[\p{Script=Latin}\p{M}'’. -]+$/u;
/* the same name, spelled another way: as many words, and most of the letters are there in the same order. Aoibhin and Aoibheann are, Kathleen and Granny are not */
const spelled = (a, b) => { const [x, y] = [a, b].map((t) => [...G.fold(t)]), row = Array(y.length + 1).fill(0), words = (l) => l.filter((c) => c === " ").length; for (const c of x) { let d = 0; y.forEach((e, j) => { const up = row[j + 1]; row[j + 1] = c === e ? d + 1 : Math.max(up, row[j]); d = up; }); } return words(x) === words(y) && 2 * row[y.length] > Math.max(x.length, y.length); };
/* how somebody is called where there is little room. Working it out compares everybody with everybody, so it is done once for each list */
const cards = once((people) => { let of = "", m = null; return (day) => { const k = Couple.named(day).join("\u0000"); if (!m || of !== k) { of = k; const S = guestsOf({ rev: 0, day, people }); m = new Map(people.households.flatMap((h) => (h.invited === "day" ? h.people.map((p) => [p.id, bare(G.shortName(S, p))]) : []))); } return m; }; });
const seats = (W) => {
  const R = W.room, may = mayCome(W.people), card = cards(W.people)(W.day), P = {}, HH = {}, groups = [], has = new Set(R.tables.flatMap((t) => t.seats.filter(Boolean))), low = (g) => Couple.group(W.day, g);
  PAIR.forEach((id, i) => { const n = Couple.seats(W.day)[i], us = W.people.us[i]; P[id] = { id, n, full: n, last: "", of: "", child: false, diet: us.diet, al: us.allergy, needs: null, nr: false, guest: false }; }); groups.push(PAIR);
  const one = (h, p) => ({ id: p.id, n: card.get(p.id), full: p.first ? `${p.first} ${p.last}`.trim() : card.get(p.id), last: p.last, of: low(h.group), child: p.child, diet: p.diet, al: p.allergy, needs: p.needs, nr: !p.reply, un: !p.reply && !h.sent, guest: !p.first });
  for (const [id, { h, p }] of may) P[id] = one(h, p);
  /* who was invited for dinner and can't come. They have no chair and are counted nowhere, but Find can say so, and not that nobody has that name. The same fields as in P */
  const gone = {}; for (const h of W.people.households) if (h.invited === "day") for (const p of h.people) if (p.reply === "no") gone[p.id] = one(h, p);
  /* a family is asked as one, and can be seated one by one: then each has a line of their own ("h12:p31"), for as long as somebody of them waits for a chair */
  const own = (ids, h) => {
    const l = ids.map((id) => P[id]), one = l.length === 1, named = l.filter((p) => !p.guest), last = named.length > 1 && named.length === l.length && named.every((p) => p.last && p.last === named[0].last) && LATIN.test(named[0].last) && named[0].last.length < 16 ? named[0].last : "";
    return one ? { name: l[0].full, short: l[0].n, people: ids } : last ? { name: `The ${last} household`, short: `the ${PLURAL(last)}`, people: ids } : l.length === 2 ? { name: l[1].guest ? `${l[0].full} and guest` : h.name, short: l[1].guest ? `${l[0].n} and guest` : `${l[0].n} and ${l[1].n}`, people: ids } : { name: h.name, short: `${l[0].n}'s family`, people: ids };
  };
  const queue = [], yes = [], no = [], part = (k) => k.includes(":"), order = [...new Set(R.queue)], split = new Set(order.filter(part).map((k) => k.slice(0, k.indexOf(":"))));
  const line = (h, id) => { const k = `${h.id}:${id}`; HH[k] = { ...own([id], h), whole: h.id }; return k; };
  for (const h of W.people.households) {
    const ids = h.people.map((p) => p.id).filter((id) => may.has(id)), open = ids.filter((id) => !has.has(id)); if (!ids.length) continue; if (ids.length > 1) groups.push(ids);
    if (open.length && split.has(h.id)) { const l = ids.filter((id) => open.includes(id) || R.did.includes(`${h.id}:${id}`)); HH[h.id] = own(l, h); for (const id of l) line(h, id); (open.some((id) => !P[id].nr) ? yes : no).push(...open.map((id) => `${h.id}:${id}`)); }
    else { HH[h.id] = own(open.length ? open : ids, h); for (const k of R.did) if (part(k) && k.startsWith(h.id + ":") && ids.includes(k.slice(h.id.length + 1))) line(h, k.slice(h.id.length + 1)); if (open.length) (open.some((id) => !P[id].nr) ? yes : no).push(h.id); }
  }
  /* a couple on two invitations still came together, with everybody each of them came with. Everybody is in one group at most */
  for (const { h, p } of may.values()) if (p.pair && may.has(p.pair) && may.get(p.pair).h !== h) { const [a, b] = [p.id, p.pair].map((id) => groups.find((l) => l.includes(id)) || [id]); if (a !== b && !a.includes(b[0])) groups.splice(0, groups.length, ...groups.filter((l) => l !== a && l !== b), [...a, ...b]); }
  /* in the order they had, and whoever is new comes behind: those who said yes, and then those who haven't replied */
  const all = [...yes, ...no]; queue.push(...order.filter((k) => all.includes(k)), ...all.filter((k) => !order.includes(k)));
  return { P, HH, gone, groups, apart: W.people.apart.filter(([a, b]) => P[a] && P[b]), queue, did: R.did.filter((k) => HH[k] && !queue.includes(k) && HH[k].people.some((id) => has.has(id))), room: R, day: W.day, people: W.people };
};
const seating = (T) => {
  const D = door("seating", T, seats, (W) => [W.day, W.people, W.room]), V = D.view, own = { all: {}, part: "seating" };
  /* A change in the list that is made here. f(S) makes it in a copy and gives the words for the step, or null when nothing is another one */
  const inList = (f) => {
    Core.fresh("seating"); const W = Core.W, S = JSON.parse(JSON.stringify(guestsOf(W))), how = f(S); if (!how) return null;
    const bad = G.faults(S); if (bad.length) return Core.refused(false, "refused a change in the list:", bad); return Core.put("seating", { ...W, day: dayIn(S, W.day.cur), people: peopleIn(S) }, how);
  };
  /* A name put right on a card goes into the list, wherever it is made: a first name that is spelled another way, somebody's guest who has one now, and a surname for whoever had none. Anything else, such as Granny or Big Kev, is
     only for the card, and the list keeps the name they are invited by. how(name, card) gives the words for it: what the card says now, and whether it is only the card */
  const rename = (id, v, how) => inList((S) => {
    const i = PAIR.indexOf(id), p = i < 0 && G.personBy(S, id)?.p, n = G.nameOf(v), put = (o) => G.CHANGE.editPerson(S, id, o) != null; let card = false;
    if (i >= 0) { if (Core.ways.name || !Couple.known(S)) return null; S.couple[i] = v; /* their own names are set once for the whole app, where it has a place for that */ } else {
      if (!p || !p.first && !n.first) return null; const auto = bare(G.shortName(S, { ...p, short: null })), own = !p.short && (!p.first || !p.last && n.last && G.fold(n.first) === G.fold(p.first) ? put(n) : spelled(p.first, v) && put({ first: v }));
      if (!own) { card = true; if (!put({ short: v === auto ? null : v })) return null; }
    }
    return how(p ? bare(G.shortName(S, p)) : v, card);
  });
  /* Somebody rings while the couple are seating: they can't come after all, or they need something on the day. It is what Guests does and says, with the name that stands on the card here. A no frees the chair at once (settle)
     v: "yes" or "no", or the words for what they need, "" for nothing any more.     at: the screen it is said on */
  const saying = (id, at, called, f) => inList((S) => { const n = cards(Core.W.people)(Core.W.day).get(id), t = n && wide(() => f(S)); return t ? { text: called(n), said: bare(t.replace(/\u2068[^\u2069]*\u2069/, () => n)), at } : null; });
  /* several who answer together are one step, and one sentence */
  const several = (ids, v, at) => inList((S) => { const n = cards(Core.W.people)(Core.W.day), l = ids.filter((id) => n.has(id) && G.CHANGE.reply(S, id, v)).map((id) => n.get(id)), who = bare(G.list(l)), are = l.length > 1 ? "are" : "is"; return l.length ? { text: `${who} ${v === "no" ? "not coming" : "coming"}`, said: `${who} ${v === "no" ? "can't come" : `${are} coming`}.`, at } : null; });
  const reply = (id, v, at) => Array.isArray(id) ? several(id, v, at) : saying(id, at, (n) => `${n} ${v === "no" ? "not coming" : "coming"}`, (S) => G.CHANGE.reply(S, id, v)), needs = (id, v, at) => saying(id, at, (n) => `What ${n} needs`, (S) => G.CHANGE.editPerson(S, id, { needs: v }));
  /* two who don't get on, and never have chairs side by side. on: false lets them sit together again */
  const apart = (a, b, on, at) => inList((S) => { const n = cards(Core.W.people)(Core.W.day), two = `${n.get(a)} and ${n.get(b)}`; return G.CHANGE[on ? "keepApart" : "letTogether"](S, a, b) ? { text: on ? `${n.get(a)} not beside ${n.get(b)}` : `${two} side by side`, said: on ? `${n.get(a)} is never suggested beside ${n.get(b)} now.` : `${two} can sit side by side again.`, at } : null; });
  /* Whoever hasn't replied waits at the end, in the order of the list. As long as nobody has put them in another one, that end is not remembered: whoever of them says yes then comes before the others, and not where the list has them */
  const arranged = (room) => {
    const { households } = Core.W.people, has = new Set(room.tables.flatMap((t) => t.seats)), at = new Map(households.map((h, i) => [h.id, i])), q = room.queue, open = (k) => at.has(k) && !households[at.get(k)].people.some((p) => p.reply === "yes" && !has.has(p.id)); // one by one ("h12:p31") they are there because somebody asked for it
    let i = q.length; while (i && open(q[i - 1]) && (i === q.length || at.get(q[i - 1]) < at.get(q[i]))) i--; return { ...room, queue: q.slice(0, i) };
  };
  return D.tools({
    get back() { return Core.back; }, get fwd() { return Core.fwd; }, get room() { return Core.W.room; }, words: (h) => D.words(h, (h) => h.text), get canUndo() { return D.words(lastOf(), (h) => h.text); }, get canRedo() { return D.words(lastOf(true), (h) => h.text); }, rename, reply, needs, apart,
    /* does another window have a newer one? did: something was pressed here. Then what Money only looks at goes away. Without that it stays: Seating also saves when the frame makes it ahead, and Money is on the screen with that card open */
    fresh: (did) => (did ? Core.fresh("seating") : Core.pull()),
    /* a step, and what is remembered without being one. room: the whole of it, as Seating has it now */
    put: (room, how) => Core.put("seating", { ...Core.W, room: arranged(room) }, how), note: (room) => Core.note({ ...Core.W, room: arranged(room) }),
    /* the venue has the number now */ told: (n, said) => Core.told(Venue.written(Core.W, n), said), undo: () => D.go(false), redo: () => D.go(true), load: (w) => open(w, "seating", own), start: (w) => { Core.start(w, own); return V(); },
  });
};

/* ---------- Run sheet ----------
   Store.S is the day worked out (dayOf, in run/model.js), with the details of the day beside it: { ...dayOf(W), day }. Most of what is on it belongs to the other tools, and most of what is done there changes nothing here: for as long as all of it says the same, S is the same object.
     change(op, ...a)    one of CHANGE (run/changes.js): move, long, add, out, back, say, place, note, who, give, take, done, late, usual, hour. Gives the sentence, or null when nothing changed
     would(op, ...a)     the same change, only looked at: { S, said }, the day as it would be and the sentence for it. While somebody turns or types, nothing is kept and nobody hears of it. null: nothing would change. A new thing gets the id one gives it: would("add", line, "wr-new")
     read(text)          what one typed line says, for change("add", line).      people(words)   whom these words could mean, the likeliest first.      sheet(id)   what the page without an account gets, for the one it was given to */
const same1 = once((W) => JSON.stringify(Run.dayOf(W))), run = (T) => {
  const D = door("run", T, (W) => ({ ...Run.dayOf(W), day: W.day }), (W) => [W.day, same1(W)]), V = D.view, own = { all: {}, part: "run" }, text = (h) => D.words(h, (h) => h.text);
  const change = (op, ...a) => {
    Core.fresh("run"); const S = { ...Core.W, run: copy(Core.W.run), day: { ...Core.W.day } }, said = T.CHANGE[op](S, ...a); if (!said) return null;
    const bad = T.faults(S.run); if (bad.length) return Core.refused(false, "refused a change of the run sheet:", bad); return Core.put("run", S, { op, a, text: said }) ? said : null;
  };
  const would = (op, ...a) => { const W = Core.still, S = { ...W, run: copy(W.run), day: { ...W.day } }, said = T.CHANGE[op](S, ...a); return said && !T.faults(S.run).length ? { S: { ...Run.dayOf({ ...S }), day: S.day }, said } : null; };
  return D.tools({
    change, would, read: (text) => Run.readLine(Core.still, text), people: (words, most = 5) => Run.personOf(Core.still, words, most), sheet: (id) => Run.sheetOf(Core.still, id), undo: () => text(D.go(false)), redo: () => text(D.go(true)), load: (w) => open(w, "run", own), start: (w) => { Core.start(w, own); return V(); },
    get canUndo() { return text(lastOf()); }, get canRedo() { return text(lastOf(true)); }, get given() { return Core.W.run.given; },
  });
};

/* ---------- from one part to one thing in another ----------
   CORE.elsewhere(part, words)   for Find: what of these words is in the others. At most two, the best first: { part, id, text }, such as { part: "guests", id: "p54", text: "Kevin Nolan is in Guests" }. id: a person, a household, a table, a cost or a thing of the day.
                                 A name is read as Guests reads it: accents and apostrophes don't matter, and it is a word from its beginning. Only names are looked at: never a note, an amount, an address, what somebody eats or who is kept apart
   CORE.door(part, id)           what opens exactly that one there: { part, act, id }, the tool, what its own button for it is called in ACT, and for what. who: the one in that household who was meant. null when it isn't there, or not any more */
const NAMES = ["first", "last", "both", "guest", "short", "name"], top1 = (name) => (name === "Top table" ? "The top table" : name);
const seek = (part, words) => {
  const { people, room, money } = Core.still, q = G.fold(words), t = q.replace(/ /g, ""), out = []; if (!t) return out;
  /* 0 it is called that, 1 it begins with it, 2 one of its words does. One letter only counts when it is the whole name */
  const rank = (name) => { const n = G.fold(name); return n === q ? 0 : t.length < 2 ? 9 : n.replace(/ /g, "").startsWith(t) ? 1 : (" " + n).includes(" " + q) ? 2 : 9; }, put = (at, to, id, name, are, so) => { if (at < 9) out.push({ at, part: to, id, text: `${name} ${are ? "are" : "is"} in ${TITLE[to]}`, ...(so && { so }) }); };
  /* what they have said, when all of them have said the same: that is mostly what somebody in Money wants to know */
  const stand = (h, l, are) => { const r = [...new Set(l.map((p) => p.reply || ""))]; return r.length > 1 ? "" : r[0] === "no" ? "and can't come" : h.invited !== "day" ? "for the evening" : r[0] === "yes" ? `and ${are ? "are" : "is"} coming` : "with no reply yet"; };
  if (part !== "guests") {
    /* whoever has a place in Seating is found there already. Two of one household are that household */
    const may = mayCome(people), here = (h, id) => part === "seating" && (id ? may.has(id) : h.people.some((p) => may.has(p.id))), by = new Map();
    for (const x of G.find(guestsOf(Core.still), words, 1e4)) { const h = people.households.find((h) => h.id === x.hid), at = Math.min(rank(x.hit), rank(x.name)); if (NAMES.includes(x.why) && !here(h, x.pid)) by.set(h, [...(by.get(h) || []), { ...x, at: x.why === "both" ? Math.min(1, at) : at }]); }
    for (const [h, l] of by) { const one = l.length === 1 && l[0].pid; put(Math.min(...l.map((x) => x.at)), "guests", one || h.id, bare(one ? l[0].name : h.name), !one && h.people.length > 1, stand(h, one ? h.people.filter((p) => p.id === one) : h.people, !one && h.people.length > 1)); }
  }
  if (part !== "seating") for (const x of room.tables) put(rank(x.name), "seating", x.id, top1(x.name));
  /* a supplier with two costs is one answer, and it goes to the first */
  if (part !== "money") { const met = new Set(); for (const c of money.costs) { const at = rank(c.name), who = c.who || ""; if (at < 9) put(at, "money", c.id, c.name); else if (who && !met.has(who)) { met.add(who); put(rank(who), "money", c.id, who); } } }
  /* a usual thing of the day only by its whole name, or every "photographer" and every "cake" would be there with one letter */
  if (part !== "run") { const u = Run.usualBy(words); for (const x of Run.dayOf(Core.still).list) if (x.own) put(rank(x.what), "run", x.id, x.what, Run.isMany(x)); else if (x.id === u) put(0, "run", x.id, x.the[0].toUpperCase() + x.the.slice(1), Run.isMany(x)); }
  return out.sort((a, b) => a.at - b.at).slice(0, 2).map(({ at, ...x }) => x);
};
const way = (part, id) => {
  const { people, room, money } = Core.still, x = G.personBy(people, id), h = x ? x.h : people.households.find((h) => h.id === id), us = PAIR.includes(id);
  if (part === "money") return money.costs.some((c) => c.id === id) ? { part, act: "choose", id } : null;
  if (part === "run") return Run.dayOf(Core.still).list.some((x) => x.id === id) ? { part, act: "show", id } : null;
  if (id === "+") return { part, act: "add", id: "" }; // Add guests, with whatever stands half typed in it
  if (part === "guests") return us || id === "us" ? { part, act: "open", id: "us" } : h ? { part, act: "open", id: h.id, ...(x && h.people.length > 1 && { who: id }) } : null;
  if (room.tables.some((t) => t.id === id)) return { part, act: "seetable", id };
  /* a family is where the first of them sits. Whoever isn't coming has no place in Seating */
  const may = mayCome(people), sat = new Set(room.tables.flatMap((t) => t.seats)), l = us ? [id] : (x ? [id] : h ? h.people.map((p) => p.id) : []).filter((id) => may.has(id)); return l.length ? { part, act: "found", id: l.find((id) => sat.has(id)) || l[0] } : null;
};
