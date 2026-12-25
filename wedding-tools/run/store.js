/* ===== Run sheet's door to the one wedding =====
   The day is a part of the wedding that all of the tools share (core/). This is the way to it:
     Store.S                      the day worked out: everything dayOf(W) gives (model.js), and the details of the day as S.day. Another object after every change that is seen here, the same one for as long as nothing is
     Store.change(op, ...)        makes one change from CHANGE (changes.js). Gives back the sentence for it, or null when nothing changed
     Store.would(op, ...)         the same change, only looked at: { S, said }, or null. For what is shown while somebody turns or types. A new thing keeps the id it is given: would("add", line, "wr-new")
     Store.read("Granny's lift at 1, Rob")      a typed line, for Store.change("add", line)      Store.people("aoi")  whom the words mean, for a field with the guest list behind it      Store.sheet(id)  what the page of whoever has it gets
     Store.undo(), redo()         one list of steps for all of the tools.  canUndo, canRedo: the sentence, or null.  undoIn: "Guests", when it was done there
     Store.on(f)                  f(S, why) after every change, also one made in another tool, in another window or on another device (why.kind is "other") */
const { Couple } = CORE, { daysTo, weekday, dayText, plain } = CORE.rules.guests;
const Store = CORE.run({ CHANGE, faults, document, listen: addEventListener });
/* What the borrowed kit (../guests/kit, ../frame/phone) asks of the tool it stands in */
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), words = esc;
const Mine = { start: () => 0 }, facts = () => ({}), focusFirst = () => $("#root .left button, #root .left input")?.focus({ preventScroll: true });
/* pages that lie on the list on a phone, what else lies there, and one step back. None yet */
const lies = () => [], besides = () => 0, stepBack = () => 0;
