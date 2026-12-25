/* ===== where and when =====
   The venue, the town, the two times and the day to reply by, in the column on the right: a line each, with one word at its end, as in "Phone, notes, more". What isn't there yet is one line. Nothing here has to be said: every sentence of the tool has a form without it.
   It opens from the title row (The Orchard, 79 days to go), from the words under the message while they are making the list, and from under an invitation that leaves out where or when.
   Their names and the date itself are set elsewhere in the app, for every tool in it: CORE.core.ways has the addresses. In the demo there are none, and then there is no link
     UI.open   "day": it is open          UI.dayOf   the family whose message sent them here. The way back to it stands over the heading */
Object.assign(UI, { dayOf: null });
/* what the couple call it, the place on the line, what it says in an empty field, and what it is called while it is missing */
const WHEN = [["place", "Venue", "The name of the venue", "a venue"], ["where", "Where", "The town or the county", "a town"], ["at", "Ceremony", "For example 2 o'clock", "when it starts"], ["eveningAt", "Evening", "For example 8 o'clock", "when the evening starts"]];

/* where and when, beside the word Guests. It can be pressed */
const whenEl = (S) => {
  const ph = innerWidth <= 900 /* a phone has room for the days alone, and before there is a day for the way to it, as in Money and Seating. The venue stands in the panel */, link = !S.day && CORE.core.ways.date; if (ph && link) return `<span class="meta">${Couple.undated()}</span>`;
  const at = ph ? "" : Couple.placeEl(S.place, esc), says = S.day ? Couple.headEl(ph ? { ...S, place: "" } : S, toGo(S), esc) : link ? at || "Add the venue" : at ? `${at}, no date yet` : "No date yet";
  return `<button type="button" class="meta" data-k="meta"${act("open", "day")} aria-expanded="${UI.open === "day"}" aria-label="Where and when. ${says.replace(/<[^>]*>/g, "")}">${says}</button>${link ? Couple.undated() : ""}`;
};
/* under the example of what they send, while they are making the list */
const fromDay = (S) => { const all = S.place && S.day && S.at, open = (l) => `<button type="button" class="lnk" data-k="dy"${act("open", "day")}>${l}</button>`; return all ? `The day, the time and the place come from ${open("your wedding details")}.` : `The day, the time and the place go into it as soon as you say them. ${open("Say where and when")}`; };
/* an invitation that leaves something out says so once, under its buttons. The date is only spoken of where there is a way to set it: the message itself says that there is none yet */
const unsaidEl = (S, h) => {
  const k = messageKind(S, h), way = CORE.core.ways.date; if (UI.about || k !== "first" && k !== "moved") return ""; const l = [k === "first" && !S.place && "where", !S.day ? way && "when" : !(h.invited === "evening" ? S.eveningAt : S.at) && "what time"].filter(Boolean); if (!l.length) return "";
  return `<p class="hint" data-k="un"${part(h.id + "-un")}>It doesn't say ${orList(l)} yet. ${l.join() === "when" ? Couple.undated() : `<button type="button" class="lnk" data-k="unb"${act("dayFor", h.id)}>Say it here</button>`}</p>`;
};
const dayEl = (S) => {
  const { ways } = CORE.core, h = UI.dayOf && houseBy(S, UI.dayOf), have = [], miss = [], way = (to, l, of) => (to ? `<a class="lnk" href="${esc(to)}" aria-label="${esc(of)}">${l}</a>` : ""), fixed = (k, label, v, side) => `<div class="ln" data-k="ln-${k}"><span>${label}</span><span class="v">${v}</span>${side}</div>`;
  if (ways.name) have.push(fixed("names", "You two", esc(Couple.known(S) ? Couple.names(S) : S.called || S.host || "No names yet"), ...(Couple.known(S) || S.called ? [way(ways.name, "Change", "Change: your names")] : [way(ways.name, "Add them", "Add them: your names")])));
  have.push(fixed("day", "Date", S.day ? esc(`${weekday(S.day)} ${dayText(S.day)}\u00a0${S.day.slice(0, 4)}`) : "No date yet", way(ways.date, S.day ? "Change" : "Set it", `${S.day ? "Change" : "Set it"}: the date`)));
  for (const [k, label, hint, w] of WHEN) if (S[k] || UI.fix === k) have.push(lineEl(k, label, S[k], "dayIs:" + k, hint).replace("<input ", '<input maxlength="80" ')); else miss.push(`<button type="button" class="lnk" data-k="m-${k}"${act("fix", k)} aria-label="Add ${w}">${w}</button>`);
  /* the day to reply by has its own month to pick it from, the one that hangs from the list */
  const cal = (l, label) => `<button type="button" class="lnk" data-k="dl-replyBy"${act("date", "replyBy")} aria-haspopup="dialog" aria-expanded="${UI.date === "replyBy"}" aria-label="${label}">${l}</button>`; if (S.replyBy) have.push(fixed("reply", "Reply by", esc(dayText(S.replyBy, yearOf(S))), cal("Change", "Change: Reply by"))); else miss.push(cal("a day to reply by", "Add a day to reply by"));
  return `<div class="card" data-k="card-day" data-fly="card-day" data-turn="card"><header data-k="head"><div>${h ? `<button type="button" class="lnk bk" data-k="bk"${act("open", h.id)}>${ico("back")}Back to ${esc(nameLine(h, h.people))}</button>` : ""}<h2 tabindex="-1">Where and when</h2><p class="sub">Your invitations and your guests' pages say exactly this.</p></div><button type="button" class="x" data-k="shut" data-do="shut" aria-label="Close Where and when">${ico("cross")}</button></header>
<div class="lines" data-k="lines">${have.join("")}${miss.length ? `<p class="miss" data-k="miss" data-fly="c-miss" data-lead>Add ${miss.map((b, i) => `${i ? (i === miss.length - 1 ? " or " : ", ") : ""}${b}`).join("")}</p>` : ""}</div></div>`;
};
Object.assign(ACT, {
  dayFor: (id) => { ACT.notYet(); noFind(); UI.run = null; show("day"); UI.dayOf = id; draw(); if (byTab) $(".card h2", field("col"))?.focus({ preventScroll: true }); },
  dayIs: (k, _, el) => { const t = typedIn(el, "in-" + k); UI.fix = null; if (t === null || !do1("setUp", { [k]: t })) draw({ plain: true }); onLine(k); },
});
