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
