import assert from "node:assert/strict";
import test from "node:test";
import { part, rules } from "../engine.mjs";

const LIST = part("guests/list.js"), of = (name) => LIST.match(new RegExp(`^const ${name} = .*;$`, "m"))[0];
const TODAY = "2026-07-16", daysTo = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** The way through the families who haven't said what they eat. open: who hasn't said, by family. asked: whom they asked, and when */
const way = ({ open, asked = {}, over = false }) => {
  const homes = Object.entries(open).map(([id, people]) => ({ id, people: people.map((p) => ({ id: p })) })), S = { today: TODAY };
  return new Function("S", "UI", "Mine", "personBy", "foodless", "hungry", "daysTo", "isOver", `"use strict"; ${of("fedHomes")}\n${of("nextFed")}\nreturn (after) => nextFed(S, after)?.id ?? null;`)(S, { fed: homes.flatMap((h) => h.people.map((p) => p.id)) }, { asked }, (_, id) => ({ h: homes.find((h) => h.people.some((p) => p.id === id)) }), (h) => (h.said ? [] : h.people), () => [], daysTo, () => over);
};

test("Ask them leads through every family who hasn't said what they eat, one after the other, and each only once", () => {
  const open = { byrne: ["siobhan", "declan"], fahy: ["clodagh"], keogh: ["niall"] };
  assert.equal(way({ open })(), "byrne", "the first of them");
  assert.equal(way({ open, asked: { byrne: TODAY } })("byrne"), "fahy", "then the one below");
  assert.equal(way({ open, asked: { fahy: TODAY, keogh: TODAY } })("keogh"), "byrne", "and from the end back to who is left");
  assert.equal(way({ open, asked: { byrne: TODAY, fahy: "2026-07-12", keogh: TODAY } })("keogh"), null, "nobody is asked twice in a week");
  assert.equal(way({ open, asked: { byrne: "2026-07-01" } })(), "byrne", "and after a week they can be");
  assert.equal(way({ open, over: true })(), null, "nobody once the day has been");
});

test("one press for all of them says for how many, before it and after it", () => {
  const words = new Function("still1", `"use strict"; ${of("restWords")}\nreturn restWords;`)(String);
  assert.deepEqual([[13, 13], [11, 13], [2, 2], [2, 13]].map((n) => words(...n)), ["All 13 eat everything", "The other 11 eat everything", "Both eat everything", "The other 2 eat everything"]);
  const { G, guestsOf, WEDDINGS } = rules({ samples: true }), S = guestsOf(WEDDINGS.mara()), open = S.households.flatMap((h) => h.people.filter((p) => h.invited === "day" && p.reply === "yes" && !p.ate)).map((p) => p.id);
  assert.ok(open.length > 2); assert.equal(G.CHANGE.eatAll(S, open), `${open.length} people eat everything.`);
});
