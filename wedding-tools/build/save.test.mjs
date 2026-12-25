/* the save the date: its words, four of them on a sheet of A4, and when it comes first. node --test build/save.test.mjs */
import test from "node:test"; import assert from "node:assert/strict"; import { part } from "../engine.mjs";
const src = part("seating/savedate.js"), take = (name, end) => { const a = src.indexOf(`const ${name} = `); assert.ok(a >= 0, `${name} is in savedate.js`); return src.slice(a, src.indexOf(end, a) + end.length); };
const { saveWords, saveMoved, saveFour, saveFirst } = new Function(`${take("saveWords", ".`;")}\n${take("saveMoved", "\n});")}\n${take("saveFour", "\n};")}\n${take("saveFirst", ");\n")}\nreturn { saveWords, saveMoved, saveFour, saveFirst };`)();
const day = { words: "Saturday 3 October 2026" };

test("the card as words, for a chat", () => {
  assert.equal(saveWords({ names: ["Mara", "Finn"], day, place: "The Orchard" }), "Save the date! Mara and Finn are getting married on Saturday 3 October 2026 at The Orchard. Invitation to follow.");
  assert.equal(saveWords({ names: null, day, place: "" }), "Save the date! We are getting married on Saturday 3 October 2026. Invitation to follow.");
  assert.equal(saveWords({ names: ["Aoibheann", "Christopher"], day: null, place: "" }), "Save the date! Aoibheann and Christopher are getting married. Invitation to follow.");
  for (const o of [{ names: null, day: null, place: "" }, { names: ["A", "B"], day, place: "" }]) assert.ok(!/undefined|null| \.| {2}/.test(saveWords(o)));
});
test("four on A4: whole, apart, the same shape as the card, and where a printer at home still prints", () => {
  for (const [w, h] of [[105, 148], [148, 105]]) {
    const o = saveFour(w, h); assert.deepEqual([o.W, o.H].sort((a, b) => a - b), [210, 297]); assert.equal(o.W > o.H, w > h, "the sheet lies as the card does"); assert.equal(o.at.length, 4); assert.ok(Math.abs(o.w / o.h - w / h) < 1e-9);
    for (const [x, y] of o.at) assert.ok(x > 5 && y > 5 && x + o.w < o.W - 5 && y + o.h < o.H - 5, "5 mm from every edge of the sheet");
    for (const [i, a] of o.at.entries()) for (const b of o.at.slice(i + 1)) assert.ok(Math.abs(a[0] - b[0]) >= o.w + 3 || Math.abs(a[1] - b[1]) >= o.h + 3, "white between any two");
    assert.ok(o.w > 90 && o.w < 105 || o.w > 130 && o.w < 148, "a hair smaller than A6");
  }
});
test("the marks to cut along stand on the lines, outside every card and on the sheet", () => {
  for (const [w, h] of [[105, 148], [148, 105]]) { const o = saveFour(w, h), xs = [...new Set(o.at.flatMap(([x]) => [x, x + o.w]).map((v) => v.toFixed(6)))], ys = [...new Set(o.at.flatMap(([, y]) => [y, y + o.h]).map((v) => v.toFixed(6)))]; assert.equal(o.marks.length, 24);
    for (const [a, b, c, d] of o.marks) { const up = a === c; assert.ok(up ? xs.includes(a.toFixed(6)) : b === d && ys.includes(b.toFixed(6))); assert.ok(Math.min(a, b, c, d) > 0 && Math.max(a, c) < o.W && Math.max(b, d) < o.H); const [m, n] = [(a + c) / 2, (b + d) / 2]; assert.ok(!o.at.some(([x, y]) => m > x + .01 && m < x + o.w - .01 && n > y + .01 && n < y + o.h - .01), "no mark on a card"); }
    for (const v of xs) assert.ok(o.marks.filter((q) => q[0] === q[2] && q[0].toFixed(6) === v).length >= 2, "two marks for every cut"); for (const v of ys) assert.ok(o.marks.filter((q) => q[1] === q[3] && q[1].toFixed(6) === v).length >= 2); }
});
test("a line that is moved and made smaller is the same line", () => {
  assert.equal(saveMoved("M10 20L30 40Z", .5, 5, 7), "M10 17L20 27Z"); assert.equal(saveMoved("M10 20l30 40h4v-2", .5, 5, 7), "M10 17l15 20h2v-1"); assert.equal(saveMoved("M0 0H10V20", 2, 1, 3), "M1 3H21V43");
  assert.equal(saveMoved("M0 0a4 4 0 0 1 8 0", .5, 1, 1), "M1 1a2 2 0 0 1 4 0"); assert.equal(saveMoved("M1 1A4 4 0 1 0 9 9", 2, 0, 1), "M2 3A8 8 0 1 0 18 19"); assert.equal(saveMoved("M-1.5-2C1,2 3,4 5,6", 1, 1, 1), "M-0.5 -1C2 3 4 5 6 7");
});
test("it is the first print while the day is far away and nobody has a chair yet", () => {
  const t = (...ids) => [{ seats: [...ids, null] }], us = ["a", "b"]; assert.equal(saveFirst({ today: "2026-01-01", day: "2026-10-03" }, t("a", "b"), us), true); assert.equal(saveFirst({ today: "2026-01-01", day: "2026-10-03" }, [], us), true);
  assert.equal(saveFirst({ today: "2026-01-01", day: "2026-10-03" }, t("a", "b", "c"), us), false); assert.equal(saveFirst({ today: "2026-07-16", day: "2026-10-03" }, [], us), false); assert.equal(saveFirst({ today: "2026-01-01", day: "" }, [], us), false); assert.equal(saveFirst({ today: "2026-05-06", day: "2026-10-03" }, [], us), false, "150 days are not more than 150");
});
