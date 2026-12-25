import assert from "node:assert/strict";
import { test } from "node:test";
import type { ToolsTab } from "@/components/app/wedding/tools/ground";
import type { WeddingDoc } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { part, rules } from "../../../wedding-tools/engine.mjs";
import { rowsOf } from "./ground-rows";
import { Couple } from "./tools/engine";

/**
 * A page of Guests, Money or Run sheet has the tool's row of tabs before the
 * tool can be drawn, with their names and their numbers. None of it may change
 * when the tool comes. So here the tools' own lines are run beside what the
 * server says.
 *
 * Every name here is invented.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/ground-rows.test.ts
 */

type Rules = Readonly<{ WEDDINGS: Record<string, () => Wedding>; guestsOf(W: Wedding): object; moneyOf(W: Wedding): object; Run: { dayOf(W: Wedding): object; CHANGE: { who(W: Wedding, id: string, people: string[]): string | null } } }>;
const { WEDDINGS, guestsOf, moneyOf, Run } = rules({ samples: true }) as unknown as Rules;
const rowsOfAll = (W: Wedding) => rowsOf(W as unknown as WeddingDoc)!;

const line = (file: string, found: RegExp) => {
  const [text] = part(file).match(found) ?? [];
  assert.ok(text, `${file} still has the line that is run here: ${found}`);
  return text;
};
/** A tool's own row: its rules, a few of its lines, and nothing of a page. What stands outside the brackets is for what they don't bring along. */
const drawn = (dir: string, files: readonly string[], lines: readonly string[], UI: object) =>
  new Function("innerWidth", "S", `"use strict";\nconst UI = ${JSON.stringify(UI)}, Store = { S }, RG = {}, esc = String, act = () => "", ico = () => "", btn = (t) => t, isPhone = () => false, finderEl = () => "", addEl = () => "", tools = () => "";\n{\n${files.map((f) => part(`${dir}/${f}.js`)).join("\n")}\n${lines.join("\n")}\nreturn tabsEl(S${dir === "money" ? ", facts(S)" : ""});\n}`) as (innerWidth: number, S: object) => string;
const guests = drawn("guests", ["model", "names"], [line("guests/list.js", /^const making = .*$/m), line("guests/tabs.js", /^const TABS = .*$/m).replace(/, onDesk = .*$/, ";"), line("guests/tabs.js", /^const inTab = .*$/m), line("guests/tabs.js", /^const tabsOf = .*$/m), line("guests/tabs.js", /^const tabsEl = [\s\S]*?^};$/m)], { tab: "", find: "", run: null, adds: false });
const money = drawn("money", ["model", "plain"], [line("money/view.js", /^ *const tabsEl = .*$/m)], { tab: "costs", side: "", open: null });
const run = drawn("run", [], [...["isGap", "isOpen", "carersOf", "shortOf", "tabsOf1", "tabsEl"].map((name) => line("run/day.js", new RegExp(`^const ${name} = .*$`, "m")))], { tab: "all" });

const read = (html = "") => html.replace(/<[^>]*>/g, "").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
/** The tabs in what a tool draws: the name, the number, the mark before it, and whether it is the one that is open. */
const tabsIn = (html: string): ToolsTab[] => [...html.matchAll(/<(h2|button)[^>]*class="(?:tab|tab1|tb1)"([^>]*)>([\s\S]*?)<\/\1>/g)].map(([, , asks, inside]) => {
  const n = /<(b|span)[^>]*?(?:class="(?:tn|num)"[^>]*)?>([\d,]+)<\/\1>/.exec(inside!)?.[2], mark = /class="tm (\w+)"/.exec(inside!)?.[1] as ToolsTab["mark"];
  return { name: read(inside!.replace(/<(b|span)[^>]*>[\d,]+<\/\1>/, "")), ...(n && { n: Number(n.replace(",", "")) }), ...(mark && { mark }), ...(/aria-selected="true"/.test(asks!) && { on: true as const }) };
});
const bare = (tabs: readonly ToolsTab[], all = true) => tabs.filter((t) => all || !t.wide).map(({ name, n, mark, on }) => ({ name, ...(n !== undefined && { n }), ...(mark && { mark }), ...(on && { on }) }));

/** This many of the guests look after something on the day, the first of them after most. */
const helped = (W: Wedding, n: number): Wedding => {
  const own = structuredClone(W), ids = own.people.households.flatMap((h) => h.people).filter((p) => p.first).slice(0, n).map((p) => p.id);
  for (const [i, id] of ["flowers", "dress", "photos", "tables", "speeches", "cut"].entries()) if (ids.length) Run.CHANGE.who(own, id, ids.slice(0, 1 + (i % ids.length)));
  return own;
};
/** The demo's weddings, and each of them in other states. */
const weddings = Object.entries(WEDDINGS).flatMap(([name, make]): [string, Wedding][] => {
  const W = make(), people = (of: (h: Wedding["people"]["households"][number], i: number) => object) => ({ ...W, people: { ...W.people, households: W.people.households.map((h, i) => ({ ...h, ...of(h, i) })) } }) as Wedding;
  return [[name, W],
    ...[1, 2, 3, 5].map((n): [string, Wedding] => [`${name}, with ${n} who help`, helped(W, n)]),
    [`${name}, without a day`, { ...W, day: { ...W.day, day: null as unknown as string } }],
    [`${name}, and nobody was asked`, people((h) => ({ sent: null, people: h.people.map((p) => ({ ...p, reply: null })) }))],
    [`${name}, and everybody was asked`, people((h) => ({ sent: h.sent || W.day.today }))],
    [`${name}, and everybody is coming`, people((h) => ({ sent: h.sent || W.day.today, people: h.people.map((p) => ({ ...p, reply: "yes" })) }))],
    [`${name}, without costs`, { ...W, money: { ...W.money, costs: [] } }],
    [`${name}, without a budget`, { ...W, money: { ...W.money, budget: null } } as Wedding],
    [`${name}, with neither`, { ...W, money: { ...W.money, budget: null, costs: [], usual: undefined } } as unknown as Wedding]];
});

test("the tabs of Guests, Money and Run sheet are the ones the tool draws, with its numbers", () => {
  const seen = new Set<string>();
  for (const [name, W] of weddings) {
    const rows = rowsOfAll(W); assert.ok(rows, name);
    assert.deepEqual(bare(rows.guests.tabs), tabsIn(guests(1920, guestsOf(W))), `Guests: ${name}`);
    assert.deepEqual(bare(rows.money.tabs), tabsIn(money(1920, moneyOf(W))), `Money: ${name}`);
    for (const [width, wide] of [[1920, true], [1700, false]] as const) assert.deepEqual(bare(rows.run.tabs, wide), tabsIn(run(width, Run.dayOf(W))), `Run sheet in a window of ${width}: ${name}`);
    seen.add(rows.guests.state).add(rows.money.over).add(`${rows.guests.tabs.length} tabs`).add(rows.run.tabs.some((t) => t.wide) ? "a third name" : "two names");
  }
  assert.deepEqual([...seen].sort(), ["1 tabs", "3 tabs", "4 tabs", "a third name", "asks", "bar", "empty", "list", "making", "sum", "two names"], "there are weddings for each of them");
});

test("Guests' ring has as many marks as the tool puts in it, and the ones who can't come stand last", () => {
  const standing = new Function("Couple", "S", `"use strict";\nconst UI = {}, RG = { came: [] }, inOrder = (k, l) => l;\n{\n${part("guests/model.js")}\n${line("guests/list.js", /^const making = .*$/m)}\n${line("guests/marks.js", /^let launch = null; const SAY = .*$/m)}\n${line("guests/marks.js", /^const standing = [\s\S]*?^};$/m)}\nreturn standing(S);\n}`) as (couple: unknown, S: object) => readonly { k: string }[];
  const free = new Set<boolean>();
  for (const [name, W] of weddings) {
    const l = standing(Couple, guestsOf(W)).map((x) => x.k), { of, no } = rowsOfAll(W).guests.ring;
    assert.deepEqual([of, no], [l.length, l.filter((k) => k === "no").length], name); assert.ok(l.slice(l.length - no).every((k) => k === "no"), name); free.add(l.includes("free"));
  }
  assert.equal(free.size, 2, "there are weddings with chairs that are free, and without");
});

test("Find and Add stand in Guests' row exactly when the tool has them", () => {
  for (const [name, W] of weddings) assert.equal(rowsOfAll(W).guests.state !== "empty", guests(1920, guestsOf(W)).includes('class="tre"'), name);
});

test("what stands over Money's row is what the tool puts there", () => {
  assert.match(part("money/view.js"), /const ask = f\.budget == null && !f\.costs, third = f\.budget != null && f\.cost > 0,/, "the first question, and the three figures");
  assert.match(part("money/view.js"), /const cutEl = \(S, f\) => \{\s*if \(f\.budget == null \|\| !f\.cost\) return "";/, "the bar under them");
});

test("a wedding that can't be counted still opens", () => {
  assert.equal(rowsOf({} as WeddingDoc), undefined);
});
