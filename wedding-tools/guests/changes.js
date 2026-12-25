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
      if (p.id in diets) { p.diet = DIETS.includes(diets[p.id]) ? diets[p.id] : null; p.ate = true; } if (p.id in allergies) { p.allergy = text(allergies[p.id], 120); p.ate = true; } if (eats(p) !== ate) x.food.push(p.id);
      if (p.id in needs) p.needs = text(needs[p.id], 120); if (p.needs !== need) x.needs.push(p.id);
    }
    inStep(h, () => { for (const p of h.people) if (p.plusOf && p.id in names) { const n = names[p.id], { first, last } = typeof n === "string" ? nameOf(n) : { first: clean(n?.first), last: clean(n?.last) }; if (first && (first !== p.first || last !== p.last)) { Object.assign(p, { first, last }); x.named.push(p.id); } } });
    if (note !== undefined && text(note, 300) !== h.note) { h.note = text(note, 300); x.note = true; } if (JSON.stringify(h) === JSON.stringify(was)) return null; heard(S, h, x); return cameIn(was, h);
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
    const h = houseBy(S, hid); if (!h || "name" in patch && !clean(patch.name, 120)) return null; const was = JSON.stringify(h), most = { group: 60, email: 120, phone: 40, address: 200, ours: 600 };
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
      if ("diet" in patch) p.diet = DIETS.includes(patch.diet) ? patch.diet : null; if ("ate" in patch) p.ate = !!patch.ate; for (const [k, most] of [["allergy", 120], ["needs", 120], ["short", 40]]) if (k in patch) p[k] = text(patch[k], most); if (foodOf(p)) p.ate = true;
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
      const said = Object.fromEntries(Object.entries(x.h.was?.said || {}).filter(([id]) => back.some((p) => p.id === id))), keep = (l) => { if (Object.keys(l).length) { const all = { ...h.was?.said, ...l }; h.was = { to: h.sentFor, came: h.was?.came || clone(x.h.was?.came || h.came), said: Object.fromEntries(Object.keys(all).sort((a, b) => a.slice(1) - b.slice(1)).map((id) => [id, all[id]])) }; } };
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
    if ("seats" in patch) { const n = String(patch.seats ?? "").trim(); is.seats = n === "" ? null : +n; if (is.seats !== null && !(Number.isInteger(is.seats) && is.seats > 0 && is.seats < 1e5)) return null; }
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
