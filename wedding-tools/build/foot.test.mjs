import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../engine.mjs";

const ROOM = part("seating/room.js"), of = (name) => ROOM.match(new RegExp(`^const ${name} = .*(?:\\{\\n[\\s\\S]*?^\\};|;)$`, "m"))[0];
const EDGES = 150, REST = 299, ALL_NAMES = 144, CLOSE = 40 + 70, ARRANGE = 187; // as in room.js. A letter is 8 wide here, so "Close" is 40

/** The two at the left of the bar under the room, for a bar so wide in a window so wide: who is next, and the button that seats them. */
const lead = ({ bar, window: innerWidth, name, words, waiting = [name], widest = words[0], tables = ["Oak", "Rowan"], still = "", bring = [], bare = false }) => new Function("innerWidth", "$", "S", "nowHH", "titleIn", "mates", "matesText", "keptStill", "inText", "leadW", "words", "wide", `"use strict";
  const textW = (t) => t.length * 8, fitText = (l, w) => l.find((s) => textW(s) <= w) || l[l.length - 1], KEYED = 84;
  ${["removeWord", "barLess", "leadFits"].map(of).join("\n")}
  leadFits.bare = ${bare}; return leadFits(words, wide, "");`)(innerWidth, () => ({ clientWidth: bar }), { open: null, tables }, () => name, String, () => bring.length ? bring : null, (l, w) => l.find((s) => s.length * 8 <= w) || l[l.length - 1], () => still, String, () => Math.max(...waiting.map((n) => Math.min(280, n.length * 8))), words, widest.length * 8 + 84);
const nameOf = (f) => +/(?:max|min)-width:(\d+)px$/.exec(f.name)[1];

test("with usual names the bar keeps every word and every width it has", () => {
  const f = lead({ bar: 1100, window: 1366, name: "Ann and Tom Daly", words: ["Seat them at Oak", "Seat at Oak"], widest: "Seat Siobhan at Rowan" });
  assert.deepEqual(f, { words: "Seat them at Oak", wide: 21 * 8 + 84, name: "min-width:128px", bring: "" });
});

test("with long names the name and the button leave room for all that comes after them, with a table open and without", () => {
  const names = ["Anne-Marguerite Featherstonehaugh-Cholmondeley and six more", "Mary Murphy", "The people from the house beside the old mill"], tables = ["Oak", "The neighbours from Kilkenny", "Rowan"];
  let looked = 0; for (let width = 901; width <= 2200; width += 7) for (const name of names) for (const table of tables) for (const still of ["", "Ballyhale House sets the tables in this room."]) for (const bare of [false, true]) {
    const bar = width - (width > 1200 ? 330 : 120), long = `Seat ${name} at ${table}`, short = `Seat at ${table}`, f = lead({ bar, window: width, name, words: [long, short], widest: `Seat ${names[0]} at ${table}`, tables, still, bare });
    const open = EDGES + (still ? 0 : "Remove table".length * 8) + CLOSE + (width > 1500 ? ARRANGE : 0), rest = Math.max(open, REST + (bare ? 0 : ALL_NAMES)); looked++;
    assert.ok(f.wide >= f.words.length * 8 + 84, "the words are on the button as a whole");
    assert.ok(nameOf(f) + f.wide + rest <= bar || nameOf(f) === 64, `${width}: ${nameOf(f)} and ${f.wide} leave no room for ${rest} in ${bar}`);
  }
  assert.ok(looked > 3000);
});

test("the words on the button get shorter before the name does, and the button stays as wide for everybody who waits", () => {
  const waiting = ["Maximiliana-Theodora Montgomery", "Mary Murphy"], [long, short] = waiting.map((name) => lead({ bar: 1022, window: 1366, name, waiting, words: [`Seat ${name} at Oak`, "Seat at Oak"], widest: `Seat ${waiting[0]} at Oak` }));
  assert.deepEqual([long.words, short.words], ["Seat at Oak", "Seat Mary Murphy at Oak"]);
  assert.ok(nameOf(long) >= waiting[0].length * 8, "the whole name is there");
  assert.deepEqual([short.wide, short.name], [long.wide, long.name]);
});

test("the way to bring others along gets shorter before anybody's name does", () => {
  const bring = ["Bring Rob, Ella and Kathleen too", "Bring Rob and 2 more", "Bring the other 3"], at = (bar) => lead({ bar, window: 1366, name: "Ann and Tom Daly", words: ["Seat them at Oak", "Seat at Oak"], bring });
  assert.deepEqual([1200, 1030, 970].map((bar) => at(bar).bring), bring);
  for (const bar of [1200, 1030, 970]) { const f = at(bar); assert.equal(f.words, "Seat them at Oak"); assert.equal(f.name, "min-width:128px"); }
});

test("two sentences beside Undo that lead to the same table have names of their own, or the second takes the place of the first when the page is drawn again", () => {
  const to = { part: "seating", id: "hazel" }, l = [{ text: "Kathleen can't come after all.", to }, { text: "A chair at Hazel is free.", to }];
  for (const [file, name] of [["guests/kit.js", "noteEl"], ["money/kit.js", "saidEl"]]) {
    const html = new Function("l", `const UI = {}, byUndo = () => l, act = () => "", plain = String, words = String, esc = String, inBits = String, CORE = { shut: () => [] }, NEXT = { newFor: () => 0 }, noteN = 0; let newT = 0;
      ${part(file).match(new RegExp(`^const ${name} = .*$`, "m"))[0]}
      return ${name}();`)(l);
    const names = [...html.matchAll(/<button [^>]*data-k="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(names.length, 2, file); assert.notEqual(names[0], names[1], file);
  }
});

/** One line of a tool as it stands in its file, by the name it gives */
const lineOf = (file, name) => part(file).replaceAll("\r\n", "\n").match(new RegExp(`^const ${name} = .*;`, "m"))[0];

test("On a phone the bill that is to be paid next counts as seen, so it can say Paid before it goes", () => {
  const seen = (phone, headsAt) => new Function("isPhone", `${lineOf("money/motion.js", "seenPart")} return seenPart;`)(() => phone)({ getBoundingClientRect: () => ({ left: 0, right: 390, top: 60, bottom: 800 }), children: [{ matches: () => false }, { matches: () => true, getBoundingClientRect: () => ({ top: headsAt, bottom: headsAt + 44 }) }] }).top;
  assert.equal(seen(true, 440), 60, "the heading stands under the bill: all of the list is in sight");
  assert.equal(seen(true, 60), 104, "the heading has come to the top: what is under it is hidden");
  assert.equal(seen(false, 60), 104, "a computer has it at the top all the time");
});

test("On a phone two or more have a third answer, and whoever is invited alone keeps two", () => {
  const some = (phone) => new Function("isPhone", `${lineOf("guests/list.js", "SOME")} return SOME;`)(() => phone);
  assert.deepEqual([1, 2, 3, 5].map(some(true)), ["", "One of them", "Some of them", "Some of them"]);
  assert.deepEqual([1, 2, 3].map(some(false)), ["", "", ""], "a computer stays as it is");
});
