import assert from "node:assert/strict";
import { test } from "node:test";
import type { WeddingDoc } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { part, rules } from "../../../../wedding-tools/engine.mjs";
import { headOf } from "./head";

/**
 * A page of Guests, Money or Seating has the tool's first line before the tool
 * can be drawn, and nothing of it may change when the tool comes. So here the
 * tools' own lines are run beside what the server says: the same words, and
 * Find and Add exactly where the tool has them.
 *
 * Every name here is invented.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/head.test.ts
 */

const COMPUTER = 1920, PHONE = 390;
const { WEDDINGS } = rules({ samples: true }) as unknown as { WEDDINGS: Record<string, () => Wedding> };
const samples = Object.entries(WEDDINGS).map(([name, make]) => [name, make()] as const);
const at = (W: Wedding, day: Partial<Wedding["day"]>): Wedding => ({ ...W, day: { ...W.day, ...day } });
const headOfAll = (W: Wedding, more?: Parameters<typeof headOf>[1]) => headOf(W as unknown as WeddingDoc, more);

const line = (file: string, found: RegExp) => {
  const [text] = part(file).match(found) ?? [];
  assert.ok(text, `${file} still has the line that is run here: ${found}`);
  return text;
};
const read = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const run = <T>(names: string[], script: string) => new Function(...names, `"use strict";\nconst Core = { ways: {} }, CORE = { core: Core }, UI = { open: null }, act = () => "";\n${part("core/couple.js")}\n${script}`) as (...given: unknown[]) => T;

/** What stands beside each tool's name: what its own lines write there. */
const guests = run<string>(["innerWidth", "S"], `${["model", "names", "words"].map((f) => part(`guests/${f}.js`)).join("\n")}\n${line("guests/day.js", /^const whenEl = [\s\S]*?^};$/m)}\nreturn whenEl(S);`);
const money = run<string>(["innerWidth", "S"], `const isPhone = () => false, saidEl = () => "", undoEl = () => "";\n${["model", "plain"].map((f) => part(`money/${f}.js`)).join("\n")}\n${line("money/kit.js", /^const titleRow = .*$/m)}\nreturn titleRow(S).match(/<span class="meta">(.*?)<\\/span><\\/div>/)[1];`);
const seating = run<string>(["innerWidth", "DAY1"], `let made = ""; const D = { S: { day: DAY1 } }, PLACE = DAY1.place, isPhone = () => innerWidth <= 900, esc = String, $ = () => null, setHTML = (_, html) => { made = html; };\n${line("seating/main.js", /^const toGo = .*$/m)}\n${line("seating/main.js", /^const drawDay = .*$/m)}\ndrawDay();\nreturn made;`);
/** On a phone Seating's style sheet leaves the name of the venue out. */
const onPhone = (html: string) => html.replace(/<span[^>]*>.*?<\/span>/g, "");

test("beside the name it says where and when in the words of the tool", () => {
  const [, mara] = samples[0]!, { today } = mara.day, later = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  assert.match(part("seating/shell.css"), /\.meta > span \{ display: none; \}/, "on a phone Seating leaves the venue out by its style sheet");
  for (const place of ["", "The Orchard", "The Old Boathouse at Lough Merrow", "O'Brien & Daughters"]) {
    for (const day of ["", ...[-400, -1, 0, 1, 2, 79, 999, 1000, 1500].map(later)]) {
      const W = at(mara, { place, day }), { when } = headOfAll(W), said = `${place || "no place"}, ${day || "no day"}`, same = (a: string, b: string, of: string) => assert.equal(a.replace(/\u00a0/g, " "), b.replace(/\u00a0/g, " "), `${of}: ${said}`);
      if (!day) { assert.equal(when, null, said); continue; }
      const { long, says, phone, seatingPhone } = when!, S = { ...W.day, ...W.people };
      same(long + says, read(guests(COMPUTER, S)), "Guests"); same(long + says, read(money(COMPUTER, S)), "Money"); same(long + says, read(seating(COMPUTER, W.day)), "Seating");
      same(phone, read(guests(PHONE, S)), "Guests on a phone"); same(phone, read(money(PHONE, S)), "Money on a phone"); same(seatingPhone, read(onPhone(seating(PHONE, W.day))), "Seating on a phone");
      assert.equal(long, /class="far1">([^<]*)</.exec(money(COMPUTER, S))?.[1] ?? "", `the part that gets shorter: ${said}`);
    }
  }
});

test("Find and Add stand there from the first picture exactly when the tool has them", () => {
  const making = run<boolean>(["S"], `UI.run = null;\n${line("guests/list.js", /^const making = .*$/m)}\nreturn making(S);`);
  assert.ok(part("guests/list.js").includes("titleRow(S, early ? (S.households.length > 6 || UI.find ? findEl() : \"\") : `${findEl()}${btn(\"Add guests\""), "while they are making the list Guests has Find from the seventh household on");
  let early = 0;
  for (const [name, W] of samples) {
    const { find, add } = headOfAll(W), S = { ...W.day, ...W.people }; early += +making(S);
    assert.deepEqual([find.guests, add.guests], making(S) ? [W.people.households.length > 6, false] : [true, true], `Guests: ${name}`);
    assert.deepEqual([find.money, add.money], [W.money.costs.length > 0, W.money.costs.length > 0], `Money: ${name}`);
    assert.deepEqual([find.seating, add.seating], [true, true], `Seating: ${name}`);
  }
  assert.ok(early > 0 && early < samples.length, "there are samples of both");
});

test("the card of whom they seat next is only promised where Seating opens with it", () => {
  const asksFirst = run<boolean>(["v", "S"], `CORE.core.venue = { is: v }; const vp = {};\n${line("seating/venue.js", /^const madeFor = .*$/m)}\n${line("seating/venue.js", /^const isHere = .*$/m)}\nreturn asksFirst();`);
  const [, mara] = samples[0]!, room = { id: "r1" }, other = { id: "r2" };
  assert.equal(headOfAll(mara).seats, "card", "no venue has a word to say");
  for (const chosen of [null, room]) for (const changed of [null, other]) for (const choices of [[], [room], [room, other]]) for (const more of [{}, { house: { id: "r1", version: 1 } }, { passed: true }]) {
    const venue = { chosen, changed, choices }, W = { ...mara, room: { ...mara.room, ...more } } as Wedding;
    assert.equal(headOfAll(W, { venue }).seats, asksFirst(venue, W.room) ? "rooms" : "line", JSON.stringify({ chosen, changed, choices, more }));
  }
});

test("on a phone the ground leaves the foot to the words that nothing can be changed", () => {
  const [, mara] = samples[0]!;
  assert.deepEqual([headOfAll(mara).shut, headOfAll(mara, { shut: true }).shut], [false, true]);
});
