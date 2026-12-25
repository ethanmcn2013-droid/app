import assert from "node:assert/strict";
import test from "node:test";
import { part, rules } from "../engine.mjs";

/** The days as Guests and Money write them, each out of its own files. */
const run = (files, gives) => new Function(`"use strict"; ${files.map(part).join("\n")}\nreturn { ${gives} };`)();
const guests = run(["guests/model.js"], "dayText"), money = run(["money/model.js"], "dayText");
const plain = (t) => t.replace(/\u00a0/g, " ");

test("a day has its year only when it is more than eleven months away, before or after today", () => {
  for (const { dayText } of [guests, money]) {
    const say = (today, iso) => plain(dayText(iso, { today }));
    assert.equal(say("2026-12-25", "2026-12-17"), "17 December", "last week");
    assert.equal(say("2026-12-25", "2027-01-22"), "22 January", "next month, in another year");
    assert.equal(say("2026-12-25", "2026-11-16"), "16 November");
    assert.equal(say("2027-01-04", "2026-11-16"), "16 November", "the new year changes nothing about it");
    assert.equal(say("2026-12-25", "2027-11-25"), "25 November", "eleven months");
    assert.equal(say("2026-12-25", "2027-11-27"), "27 November 2027", "and more than that");
    assert.equal(say("2026-12-25", "2026-01-20"), "20 January 2026", "the same into the past");
    assert.equal(say("2026-12-25", "2028-06-10"), "10 June 2028");
    assert.equal(plain(dayText("2028-06-10")), "10 June", "without a today there is nothing to go by");
  }
});

/** What Guests says to others, and the sample wedding: as it is, and in the summer after next. */
function saying() {
  const { guestsOf, WEDDINGS } = rules({ samples: true }), W = WEDDINGS.mara();
  const { message, venueWords } = new Function("CORE", "Core", `"use strict"; ${["core/couple.js", "guests/model.js", "guests/names.js", "guests/say.js"].map(part).join("\n")}\nreturn { message, venueWords };`)({ core: { links: {} } }, { W });
  return { S: guestsOf(W), message, venueWords, later: (S) => ({ ...S, day: "2028-06-10", replyBy: "2028-04-28" }) };
}

test("the note for the venue says the year of the wedding, and says it once", () => {
  const { S, venueWords, later } = saying(), first = (S) => venueWords(S).split("\n")[0];
  assert.match(first(S), /, Saturday 3 October 2026$/);
  assert.match(first(later(S)), /, Saturday 10 June 2028$/);
});

test("the invitation to a wedding that is far away says in which year it is", () => {
  const { S, message, later } = saying(), h = { ...S.households.find((h) => h.invited === "day" && message(S, h)), sent: null, again: [] };
  assert.match(message(S, h), /Saturday 3 October\b(?! 2026)/); assert.match(message(later(S), h), /Saturday 10 June 2028\b/); assert.match(message(later(S), h), /by 28 April 2028\?/);
});
