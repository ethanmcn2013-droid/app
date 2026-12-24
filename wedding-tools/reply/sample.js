/* ===== the demo's own wedding, for the app's demo mode =====
   samplePlan(code)   the plan (plan.js) of a household in it by the word at the end of its link, as linkOf in guests/say.js makes it, or null */
const S = wedding(MARA), h = S.households.find((x) => keyFor(S, x) === code), of = ({ id, first, last, child, plusOf, reply, diet, allergy, ate, needs }) => ({ id, first, last, child, plusOf, reply, diet, allergy, ate, needs });
return h ? { couple: S.couple, called: null, host: null, day: S.day, place: S.place, where: S.where, at: S.at, eveningAt: S.eveningAt, replyBy: S.replyBy, today: S.today, late: S.today >= S.finalBy, invited: h.invited, note: h.note, people: h.people.map(of), sample: true } : null;
