import assert from "node:assert/strict";
import { test } from "node:test";
import { part } from "../../../../wedding-tools/engine.mjs";

/**
 * What a couple types or pastes in "Add guests". Nobody may be dropped without
 * a word, and nor may what somebody can't eat: whatever isn't understood goes
 * to the couple's own note.
 *
 * Every name here is invented.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/typed-lists.test.ts
 */

type Person = { first: string; last: string; child: boolean; guest: boolean; diet: string | null; allergy: string | null };
type Row = { typed: string; name: string; group: string | null; invited: string; ours: string | null; ask: string | null; people: Person[] };

const { readList } = new Function(
  `"use strict";\n${["core/couple", "guests/model", "guests/names"].map((f) => part(`${f}.js`)).join("\n")}\nreturn { readList };`,
)() as { readList(words: string): Row[] };

const one = (line: string) => {
  const rows = readList(line);
  assert.equal(rows.length, 1, `"${line}" is one invitation`);
  return rows[0];
};
const names = (r: Row) => r.people.map((p) => (p.first ? [p.first, p.last].filter(Boolean).join(" ") : p.child ? "a child" : "a guest"));

test("a group with more than one word keeps everybody who is named after it", () => {
  for (const [line, title, who] of [
    ["The Rowing Club: Ray Colgan, Jess Colgan, Tim Hale", "The Rowing Club", ["Ray Colgan", "Jess Colgan", "Tim Hale"]],
    ["The Rowing Club: Ray and Jess Colgan, Tim Hale", "The Rowing Club", ["Ray Colgan", "Jess Colgan", "Tim Hale"]],
    ["The Rowing Club: Ray", "The Rowing Club", ["Ray"]],
    ["The Rowing Club - Ray Colgan, Jess Colgan", "The Rowing Club", ["Ray Colgan", "Jess Colgan"]],
    ["The girls from work: Ann Daly, Sue Ryan", "The girls from work", ["Ann Daly", "Sue Ryan"]],
    ["The five a side lads: Tom Daly, Joe Ryan", "The five a side lads", ["Tom Daly", "Joe Ryan"]],
    ["The lads and lasses: Tom Daly, Ann Ryan", "The lads and lasses", ["Tom Daly", "Ann Ryan"]],
    ["The Dalys: Tom, Ann, Jack", "The Dalys", ["Tom Daly", "Ann Daly", "Jack Daly"]],
  ] as const) {
    const r = one(line);
    assert.deepEqual([r.name, names(r), r.ask], [title, [...who], null], line);
  }
});

test("a surname in two parts is one surname, and a word for a group is none", () => {
  assert.deepEqual(names(one("The Mac Mahons: Pat, Joan")), ["Pat Mac Mahon", "Joan Mac Mahon"]);
  assert.deepEqual(names(one("The de Burcas: Pat, Joan")), ["Pat de Burca", "Joan de Burca"]);
  assert.deepEqual(names(one("The neighbours: Pat, Joan")), ["Pat", "Joan"]);
  assert.deepEqual(names(one("The girls: Ann, Sue")), ["Ann", "Sue"]);
});

test("what somebody can't eat is never lost", () => {
  const lynch = one("The Lynch family: Ann (coeliac), Tom");
  assert.deepEqual(names(lynch), ["Ann Lynch", "Tom Lynch"]);
  assert.deepEqual(lynch.people.map((p) => p.allergy), ["coeliac", null]);
  const daly = one("The Dalys: Tom (vegetarian), Ann, Jack (nut allergy)");
  assert.deepEqual(daly.people.map((p) => p.diet || p.allergy), ["vegetarian", null, "nuts"]);
  // nobody to say it about: it stands in their own note
  for (const [line, words] of [["The Lynch family (Ann, Tom coeliac)", /coeliac/], ["The Dalys (vegetarian)", /vegetarian/]] as const) assert.match(one(line).ours ?? "", words, line);
});

test("the evening after a group's name is about the group, and is nobody's name", () => {
  for (const line of ["The Dalys - evening only", "The Dalys (evening)", "The Rowing Club: evening"]) {
    const r = one(line);
    assert.deepEqual([r.invited, r.people.length, r.ask], ["evening", 0, "names"], line);
  }
  assert.equal(one("The Dalys: Tom, Ann (evening)").invited, "evening");
  const count = one("The Dalys: 2 adults, 2 kids");
  assert.deepEqual([count.people.length, count.ask], [0, "names"]);
  assert.match(count.ours ?? "", /2 adults, 2 kids/);
});

test("a word for a group before a colon says where they belong, as it does on a line of its own", () => {
  const work = readList("Work: Tom Daly, Ann Byrne");
  assert.deepEqual(work.map((r) => [r.name, r.group]), [["Tom Daly", "Work"], ["Ann Byrne", "Work"]]);
  const club = readList("Rowing club: Ray Colgan, Jess Colgan, Tim Hale");
  assert.deepEqual(club.flatMap(names), ["Ray Colgan", "Jess Colgan", "Tim Hale"]);
  assert.ok(club.every((r) => r.group === "Rowing club"));
  const side = readList("Mara's side: Tom Daly + guest\nEvening: Ger Mackey\nPat Ryan");
  assert.deepEqual(side.map((r) => [names(r).join(", "), r.group, r.invited]), [["Tom Daly, a guest", "Mara's side", "day"], ["Ger Mackey", null, "evening"], ["Pat Ryan", null, "day"]]);
  // under a heading of its own it stays with the evening
  assert.deepEqual(readList("Evening:\nWork: Tom Daly").map((r) => [r.group, r.invited]), [["Work", "evening"]]);
});

test("any other word before a colon could be somebody, so it stays in sight", () => {
  for (const line of ["John Murphy: Mary, Sean", "Mum: Ann Daly", "Tom: 2"]) {
    const all = readList(line).flatMap((r) => [r.typed, ...names(r)]).join(" ");
    for (const word of line.replace(/[:,]/g, "").split(" ")) assert.ok(all.includes(word), `${word} of "${line}"`);
  }
});
