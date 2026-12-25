import assert from "node:assert/strict";
import test from "node:test";
import { part, rules } from "../engine.mjs";

/** What a family is sent, made without a page. links: each family's own, as from the server */
const { guestsOf, WEDDINGS, G } = rules({ samples: true }), LINK = "https://example.test/r/abc234";
const say = (links) => new Function("CORE", "Core", `"use strict"; ${["core/couple.js", "guests/model.js", "guests/names.js", "guests/say.js"].map(part).join("\n")}\nreturn { message, askFoodOf, askName, Couple };`)({ core: { links } }, { W: WEDDINGS.mara() });
const plan = () => guestsOf(WEDDINGS.mara()), all = (S) => S.households, own = (S) => Object.fromEntries(all(S).map((h) => [h.id, LINK]));

test("a message ends with the names of the couple, and where to reply stands before them on a line of its own", () => {
  const S = plan(), { message, askFoodOf, askName, Couple } = say(own(S)); let asked = 0, food = 0, named = 0;
  for (const h of all(S)) {
    const name = Couple.sign(S, h.care), end = `. You can reply here:\n${LINK}\n${name}`.slice(1), sent = [message(S, h), askFoodOf(S, h), ...h.people.filter((p) => !p.first && p.reply === "yes").map((p) => askName(S, h, p))].filter(Boolean);
    asked += !!message(S, h); food += !!askFoodOf(S, h); named += sent.length - !!message(S, h) - !!askFoodOf(S, h);
    for (const t of sent) { assert.ok(t.endsWith(end), t); assert.match(t.slice(0, -end.length), /[.?]$/, t); assert.equal(t.split(LINK).length, 2, "the link once"); }
  }
  assert.ok(asked > 5 && food > 5 && named > 0, `${asked} asked, ${food} about food, ${named} for a name`);
});

test("without a link nothing speaks of one, and the names still come last", () => {
  const S = plan(), { message, Couple } = say({}); let n = 0;
  for (const h of all(S)) { const t = message(S, h); if (!t) continue; n++; assert.doesNotMatch(t, /reply here/); assert.ok(t.endsWith(`\n${Couple.sign(S, h.care)}`)); }
  assert.ok(n > 5 && G);
});
