/* === line ===
   The words beside Undo, for each of the tools, in pieces: [{ text, to }]. A piece about something in another part has `to`, { part, id } for CORE.door, and is a link to exactly that. What is about this part is plain: they are looking at it.
     line(part)         for the last thing they did, wherever that was: what was done, and behind it what followed from it for this part. The first piece has no text, because every tool has its own words for that. [] when there is nothing to undo
     heard(part, why)   for what Store.on has just told a tool: { line, last }, or null when there is nothing to say. last: it is what Undo would take back, so the words stay beside it. Otherwise they are said for a while and go
     beyond(part, words, had)   for Find, a line about what is in the others: [{ part, id, name, tail, where }], such as "Kevin Nolan", "is in Guests, and is coming" and "Guests". had: something is found here already. Then only what is called exactly what they typed counts, because the rest isn't what they are looking for. With nothing found here it takes three letters, or a whole name: two match half of a guest list
     sits(id)           for a family's card in Guests: where they sit, { at: [{ id, name }], without: [ids] }. without: who said yes and has no chair, once anybody has one at all. null when none of them may come to dinner, and when there is nothing to say
     shut()             nothing can be changed in this wedding: why, and what can be done about it. That stands there for as long as nothing else is said, from the first moment. [] when it can be changed. A piece with `way` is a link into the app, and `then` stands behind it
     waiting(part)      for the frame, before a part comes up: true when something is different there now, and little enough for it to change before their eyes. More than FEW things are simply there when they come */
const FEW = 6, JUST = "Just in: ";
/* taken back somewhere else: the words are crossed out, as at home, or they sound as if it still were so */
const struck = (kind, text) => (kind === "undo" ? { gone: text.replace(AGAIN.undo, "") } : {});
const firstOf = (part, ids) => { const id = ids.find((id) => way(part, id)); return id ? { part, id } : null; };
/* Where one would look at what a step did. For one in Seating that is the table somebody has come to, or the one that was changed */
const goal = (h, was, is) => {
  if (h.part !== "seating") return firstOf(h.part, followed(was, is, h.part, { by: h.part }).touched);
  const old = new Map(was.room.tables.map((x) => [x.id, x])), taken = (x) => (x ? x.seats.filter(Boolean).length : 0), more = (x) => taken(x) - taken(old.get(x.id));
  return firstOf("seating", is.room.tables.filter((x) => JSON.stringify(old.get(x.id)) !== JSON.stringify(x)).sort((a, b) => more(b) - more(a)).map((x) => x.id));
};
/* What followed. Only Guests is told about something that is somewhere else: the table where a chair is free now */
const behind = (also, part, was, is) => (also ? [{ text: also, to: part === "guests" ? firstOf("seating", followed(was, is, "seating").touched) : null }] : []);
/* More than one thing happened to the guests while they were elsewhere: who is coming now, and who isn't. That is why the figures in Guests are other ones */
const folk = (was, is) => {
  const old = new Map(was.people.households.flatMap((h) => h.people.map((p) => [p.id, p.reply]))), l = is.people.households.flatMap((h) => h.people.map((p) => ({ h, p }))).filter(({ p }) => old.has(p.id) && p.reply && old.get(p.id) !== p.reply);
  const say = (v, one, more) => { const x = l.filter(({ p }) => p.reply === v), n = x.length; return n ? `${n < 3 ? G.list(x.map(({ h, p }) => G.typed(G.called(h, p)))) : `${n} guests`} ${n === 1 ? one : more}` : ""; };
  const t = [say("yes", "is coming", "are coming"), say("no", "can't come", "can't come")].filter(Boolean).join(", and "); return t && t[0].toUpperCase() + t.slice(1) + ".";
};
const known = new Map(), line = (part) => {
  const h = lastOf(false), W = Core.W, k = known.get(part); if (!h) return []; if (k?.h === h && k.W === W) return k.l; let l = [{ text: null, to: null }];
  if (!h.load) { const was = Core.before, is = Core.still; const f = followed(was, is, part, { by: h.part }); l = [{ text: null, to: h.part === part ? null : goal(h, was, is) }, ...behind(f.also, part, was, is), ...(f.cost ? [{ text: f.cost, to: firstOf("money", followed(was, is, "money").touched) }] : [])]; }
  known.set(part, { h, W, l }); return l;
};
/* the day it was completed is the one the board has (longDate in src/lib/projects/completion-metrics.ts): in the reader's own time, and never broken over two lines */
const ONLY = "It can only be looked at.", SHUT = { archived: "Archived.", deleting: "This wedding is being deleted." }, shut = () => {
  const { edit = true, why, on, reopen } = Core.can || {}; if (edit) return []; if (why === "look") return [{ text: "You can look at this wedding, not change it." }]; const way = reopen && Core.ways.reopen;
  return [{ text: SHUT[why] || `Completed ${new Date(on).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }).replace(/ /g, "\u00a0")}.` }, way ? { text: "Reopen it", way, then: " to change anything." } : { text: ONLY }];
};
let theirs = null; Core.on((why) => { if (why.op === "theirs") theirs = { was: why.before, is: Core.W }; }); // what the other one of the two did last (net.js)
let phoned = null; Core.on((why) => { if (why.op === "send" && why.kind === "other") phoned = { why, was: why.before, is: Core.W, step: lastOf(false) }; }); // the last answer from a phone, the wedding before and after it, and what they had done last by then
const heard = (part, why) => {
  if (why.kind === "load") return null; // another wedding: every tool says that by itself, and what was missed before it is over
  const guest = (a) => (part === "guests" ? null : firstOf("guests", [a[0]])), h = lastOf(false), byPhone = (also) => ({ last: false, line: [{ text: JUST + why.text, to: guest(why.a) }, ...behind(also, part, phoned.was, phoned.is)] });
  if ("from" in why) { // it happened while they were looking: an answer from a phone, or another window
    if (!why.text) return null; if (why.op === "theirs") return { last: false, line: [{ text: why.text, to: why.from === part ? null : firstOf(why.from, why.a) }, ...behind(why.also, part, theirs.was, theirs.is)] };
    if (why.op !== "send") { const [did, ...rest] = line(part); return { last: true, line: [{ text: why.text, to: did?.to || null }, ...rest] }; }
    return byPhone(why.also);
  }
  const s = since(part); if (!s && why.op === "send" && why.text && phoned) return phoned.step === h ? byPhone(followed(phoned.was, phoned.is, part).also) : { last: true, line: line(part) }; // the first time they are here nothing was missed, but somebody has answered, or did and they have done something since
  if (!s || s.load) return null; const m = parts[part].was, w = m.last, l = s.touched.length ? hits(part) : [], all = l.length > 1 && (part === "guests" && folk(m.from, m.to) || s.all);
  if (all) return { last: false, line: [{ text: `Since you were here: ${all}`, to: null }] }; // what they came to all together, and not only the last of them
  if (l.length === 1 && l[0] !== w) { // one thing made something different here, and they have done something else since. This is said first, and then what Undo would take back stands there again
    const x = l[0], sent = x.op === "send" && x.kind === "other", t = said(x, part); if (t) return { last: false, line: [{ text: (sent ? JUST : AGAIN[x.kind] || "") + t.replace(/[^.?!)]$/, "$&."), ...struck(x.kind, t.replace(/[^.?!)]$/, "$&.")), to: sent ? guest(x.a) : x.step && !x.step.load && x.step.part !== part ? goal(x.step, x.before, x.after) : null }, ...behind(came(x, x.after, part).also, part, x.before, x.after)] };
  }
  if (w.kind === "do" && w.step === h) return { last: true, line: line(part) }; if (!s.text) return null; const sent = w.op === "send" && w.kind === "other";
  return { last: false, line: [{ text: (sent ? JUST : "") + s.text, ...struck(w.kind, s.text), to: sent ? guest(w.a) : w.op === "theirs" && w.part !== part ? firstOf(w.part, w.a) : null }, ...behind(s.also, part, w.before, w.after)] };
};
const beyond = (part, words, had) => { const q = G.fold(words), same = (t) => G.fold(t) === q; return seek(part, words).map((x) => { const [, name, tail] = /^(.*) ((?:is|are) in \w+(?: sheet)?)$/s.exec(x.text); return { ...x, name, tail: x.so ? `${tail}, ${x.so}` : tail, where: TITLE[x.part] }; }).filter((x) => same(x.name.replace(/^The /, "")) || !had && (q.length > 2 || x.name.split(/\s+/).some(same))); };
const sits = (id) => {
  const { people, room } = Core.still, may = mayCome(people), l = people.households.find((h) => h.id === id)?.people.filter((p) => may.has(p.id)) || [], sat = new Set(room.tables.flatMap((t) => t.seats)), begun = [...sat].some((x) => x && !PAIR.includes(x));
  const at = room.tables.filter((t) => l.some((p) => t.seats.includes(p.id))).map(({ id, name }) => ({ id, name })), without = begun ? l.filter((p) => p.reply === "yes" && !sat.has(p.id)).map((p) => p.id) : []; return at.length || without.length ? { at, without } : null;
};
const waiting = (part) => { if (part === up) return false; const s = since(part); return !!s && !s.load && s.touched.length > 0 && s.touched.length <= FEW; };
