/* ===== the plan of one family =====
   What the server gives a guest's page, and nothing else is ever in it:
     { couple: ["Mara", "Finn"] or ["", ""], called, host, day, place, where, at, eveningAt, replyBy, today, late, invited: "day" | "evening", note, people: [{ id, first, last, child, plusOf, reply, diet, allergy, ate, needs }] }
   late: the couple's own last day has come, which is a day of theirs and stays with them.   Dates are "2027-06-19" or null, words are "" when nobody has said.
     planOf(w)               the same as the plan that reply.js, changes.js and diary.js know, with one household in it
     factsOf(S)              everything they can say, one by one: { "a:id": "yes", "d:id": diet, "l:id": allergy, "x:id": needs, "n:id": the name of whom they bring, w: their words }
     topicsOf(x)             which of these an answer is about. x is what CHANGE.send takes
     without(x, topics)      the answer less those
     clashes(S, x, seen)     what somebody else has said in the meantime: x would change it, and the page that sent x never had it on its screen. seen: { topic: [values that it had] }. Where nobody has said anything there is nothing to lose
   The page and the server both use this file, so that they can't mean two things by the same word */
const HID = "h", MAPS = { answers: "a", diets: "d", allergies: "l", needs: "x", names: "n" };
const planOf = (w) => ({
  couple: [...w.couple], called: w.called, host: w.host, day: w.day, place: w.place, where: w.where, at: w.at, eveningAt: w.eveningAt, replyBy: w.replyBy, finalBy: w.late ? w.today : null, today: w.today,
  households: [{ id: HID, name: "", invited: w.invited, note: w.note, answers: 0, came: [], people: w.people.map((p) => ({ pair: null, how: null, on: null, before: null, short: null, ...p })) }],
});
const factsOf = (S) => {
  const h = S.households[0], o = { w: h.note || "" };
  for (const p of h.people) { o["a:" + p.id] = p.reply || ""; o["d:" + p.id] = p.diet || ""; o["l:" + p.id] = p.allergy || ""; o["x:" + p.id] = p.needs || ""; if (p.plusOf) o["n:" + p.id] = [p.first, p.last].filter(Boolean).join(" "); }
  return o;
};
const topicsOf = (x) => [...Object.keys(MAPS).flatMap((k) => Object.keys(x[k] || {}).map((id) => `${MAPS[k]}:${id}`)), ...("note" in x ? ["w"] : [])];
const without = (x, topics) => {
  const o = {}; for (const k in MAPS) for (const id in x[k] || {}) if (!topics.includes(`${MAPS[k]}:${id}`)) (o[k] ||= {})[id] = x[k][id];
  if ("note" in x && !topics.includes("w")) o.note = x.note; return o;
};
const clashes = (S, x, seen) => { const now = factsOf(S), T = clone(S); CHANGE.send(T, HID, x); const then = factsOf(T); return topicsOf(x).filter((t) => now[t] && then[t] !== now[t] && !(seen[t] || []).includes(now[t])); };
