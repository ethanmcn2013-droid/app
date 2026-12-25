import assert from "node:assert/strict";
import test from "node:test";
import { part, rules } from "../engine.mjs";

const LIST = part("guests/list.js"), of = (name) => LIST.match(new RegExp(`^const ${name} = .*;$`, "m"))[0];

test("one press for all of them says for how many, before it and after it", () => {
  const words = new Function("still1", `"use strict"; ${of("restWords")}\nreturn restWords;`)(String);
  assert.deepEqual([[13, 13], [11, 13], [2, 2], [2, 13]].map((n) => words(...n)), ["All 13 eat everything", "The other 11 eat everything", "Both eat everything", "The other 2 eat everything"]);
  const { G, guestsOf, WEDDINGS } = rules({ samples: true }), S = guestsOf(WEDDINGS.mara()), open = S.households.flatMap((h) => h.people.filter((p) => h.invited === "day" && p.reply === "yes" && !p.ate)).map((p) => p.id);
  assert.ok(open.length > 2); assert.equal(G.CHANGE.eatAll(S, open), `${open.length} people eat everything.`);
});
