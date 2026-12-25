import assert from "node:assert/strict";
import { before, test } from "node:test";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";

/**
 * What a page sends is taken apart here: every field once with something in it
 * that can't be, and every one of those is refused. Nothing else is: every
 * state random presses take the demo's weddings to is let through.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/check.test.ts
 */

let check: typeof import("./check");
let rules: typeof import("./rules");
let save: typeof import("./save");
let says: typeof import("./says");
let walk: typeof import("./walk.testkit");
let ids: typeof import("./example.testkit");
before(async () => { [check, rules, save, says, walk, ids] = await Promise.all([import("./check"), import("./rules"), import("./save"), import("./says"), import("./walk.testkit"), import("./example.testkit")]); });

const quiet = <T>(f: () => T): T => { const { warn } = console; console.warn = () => {}; try { return f(); } finally { console.warn = warn; } };
const asApp = (W: Wedding): Wedding => ({ ...W, day: { ...W.day, called: null, host: null, place: W.day.place ?? "", where: W.day.where ?? "", at: W.day.at ?? "", eveningAt: W.day.eveningAt ?? "" }, people: { ...W.people, ids: { h: 0, p: 0 } } });
/** What a page would send, the way it comes in, and what is kept of it. Null: it is refused. */
const kept = (W: Wedding, steps: readonly Step[]): Wedding | null => quiet(() => {
  const sent = check.stepsOf(structuredClone(steps));
  if (!sent) return null;
  try {
    return save.changedWedding(W, sent.steps, false);
  } catch (error) {
    if ((error as { code?: string }).code !== "invalid") throw error;
    return null;
  }
});
const taken = (W: Wedding, steps: readonly Step[]): "taken" | "refused" => (kept(W, steps) ? "taken" : "refused");

/** One wedding with everything in it that there is: something was put aside, called off, told and seated. */
function full(): Wedding {
  const at = ids.example("changed");
  const W = asApp(at);
  const yes = W.people.households.filter((h) => h.invited === "day" && h.sent && h.people.every((p) => p.reply === "yes"));
  let N = rules.changed(W, "removeHousehold", yes[0]!.id)!;
  N = { ...N, people: { ...N.people, households: N.people.households.map((h) => (h.id === yes[1]!.id ? { ...h, care: 1 as const, newIn: [h.people[0]!.id], fed: "2026-07-01" } : h)) } };
  const [t] = N.room.tables;
  const c = N.money.costs.find((x) => x.state === "agreed" && x.pays.some((p) => !p.paid))!;
  const free = N.room.tables.flatMap((x) => x.seats.flatMap((s, i) => (s === null ? [{ at: x.id, i }] : [])))[0]!;
  const who = N.people.households.flatMap((h) => h.people).find((p) => p.reply === "no")!;
  return rules.settle({
    ...N,
    day: { ...N.day, finalBy: "2026-09-20" },
    money: { ...N.money, aside: 50_000, gone: [{ at: 0, c: { ...c, id: "wc-0b1f7c1e-0000-4000-a000-000000000009", pays: [], quotes: [{ id: "wq-0b1f7c1e-0000-4000-a000-000000000009", who: "Lark", amount: 100, note: "Two hours" }] } }] },
    room: {
      ...N.room, did: [yes[1]!.id], mine: { [yes[1]!.id]: true }, offer: { [yes[1]!.id]: t!.id }, freed: [{ id: who.id, ...free }],
      dance: { on: true, x: 700, y: 400, w: 300, h: 200 },
      house: { id: "orangery", version: 2, name: "The Orangery", venue: "Ballyhale House", can: true, k: 62, side: false, doors: [{ x: 10, y: 0, w: 90, wall: "n" }], windows: [], pillars: [{ x: 5, y: 5, w: 30, wall: "n" }], fires: [], items: [{ kind: "bar", x: 1, y: 2, w: 3, h: 4 }] },
      tables: N.room.tables.map((x, i) => (i ? x : { ...x, no: 1, of: "a", gap: 48 })),
    },
  });
}

type Leaf = Readonly<{ path: (string | number)[]; value: unknown }>;
/** Everything in it with its path, each kind of field once. */
function leaves(W: Wedding): { fields: Leaf[]; things: Leaf[] } {
  const seen = new Set<string>();
  const fields: Leaf[] = [];
  const things: Leaf[] = [];
  const go = (x: unknown, path: (string | number)[], shape: string) => {
    if (x !== null && typeof x === "object") {
      if (Array.isArray(x)) { x.forEach((y, i) => go(y, [...path, y !== null && typeof y === "object" && typeof (y as { id?: unknown }).id === "string" && x.every((z) => typeof (z as { id?: unknown })?.id === "string") ? (y as { id: string }).id : i], `${shape}[]`)); return; }
      if (path.length > 1 && !seen.has(shape)) { seen.add(shape); things.push({ path, value: x }); }
      // The keys of these are ids. The first stands for all of them.
      const named = !/(\.offer|\.mine|\.said|\.food|\.done)$/.test(shape) || shape.endsWith("[].food") || shape.endsWith("came[].said");
      for (const [k, y] of Object.entries(x)) go(y, [...path, k], `${shape}.${named ? k : "*"}`);
      return;
    }
    const key = `${shape} ${x === null ? "null" : typeof x}`;
    if (path.length > 1 && !seen.has(key)) { seen.add(key); fields.push({ path, value: x }); }
  };
  const { rev: _, day, ...rest } = W;
  for (const [k, y] of Object.entries(rest)) go(y, [k], k);
  for (const k of ["place", "where", "at", "eveningAt", "replyBy", "finalBy", "seats", "meals"] as const) go(day[k], ["day", k], `day.${k}`);
  return { fields, things };
}

const FOREIGN = "0b1f7c1e-0000-4000-a000-0000000000aa";
/** Nobody has to have said these. */
const OPEN = new Set(["care", "budget", "promised", "amount", "guess", "seats"]);
/** These stand somewhere on a plan, or are how large it is drawn. Half of one is one. */
const PLACES = new Set(["x", "y", "w", "h", "rot", "k", "gap", "version"]);

test("every field once with a wrong kind of thing, too long, out of range, or with an id of another wedding", () => {
  const W = full();
  assert.deepEqual([check.faults(W), rules.wrong(W)], [[], []], "to begin with it is whole");
  const typed = rules.asTyped(W);
  const { fields, things } = leaves(typed);
  const names = new Set(fields.map((f) => f.path.filter((k) => typeof k === "string" && !/\d/.test(k)).join(".")));
  assert.ok(fields.length > 150, `${fields.length} fields: ${[...names].join(" ")}`);
  const let1: string[] = [];
  const put = (path: Leaf["path"], value: unknown, why: string) => { if (taken(W, [[path, value]]) !== "refused") let1.push(`${path.join(".")}: ${why}`); };
  for (const { path, value } of fields) {
    const key = String(path.at(-1));
    for (const [wrong, why] of [[{}, "a map"], [["x"], "a list"], ["x".repeat(100_001), "too long"], [1e16, "too much"], [-1e16, "too little"]] as const) put(path, wrong, why);
    if (typeof value === "string") for (const wrong of [5, true]) put(path, wrong, "no text");
    if (typeof value === "number") { put(path, String(value), "a number as text"); if (!OPEN.has(key) || path.includes("pays") || path.includes("quotes")) put(path, null, "no number"); if (!PLACES.has(key)) put(path, value + 0.5, "half of one"); }
    if (typeof value === "boolean") for (const wrong of [1, "true", null]) put(path, wrong, "neither yes nor no");
    if (typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value)) for (const wrong of ["2027-02-30", "tomorrow", "2027-2-3", "", `${value} `]) put(path, wrong, "no day");
    if (typeof value === "string" && /^(w[a-z]|gi)-[0-9a-f-]{36}/.test(value) && key !== "id" && key !== "who") for (const wrong of [`${value.slice(0, 3)}${FOREIGN}`, "couple:7", "../x", "a b"]) if (JSON.stringify(kept(W, [[path, wrong]]))?.includes(wrong)) let1.push(`${path.join(".")}: somebody else's`);
    if (typeof value === "string" && ["state", "reply", "how", "invited", "sentFor", "shape", "kind", "wall", "to"].includes(key)) put(path, "other", "a word nobody knows");
  }
  for (const { path, value } of things) {
    // What is ticked off stands there by the thing's name, and a newer page may know more things than this server does.
    if (path.at(-1) !== "done") put([...path, "zz"], 1, "a field nobody knows");
    put([...path, "__proto__"], { id: "x" }, "what every object comes from");
    // A thing without one of its fields. Those that needn't be there are left out here: what stands in for them is the rules' own.
    for (const k of Object.keys(value as object)) if (["id", "people", "came", "seats", "pays", "parts", "amount", "first", "cap", "reply"].includes(k) && !path.includes("dance")) put([...path, k], undefined, "is gone");
  }
  assert.deepEqual(let1, [], `${let1.length} got through`);
});

test("an id that only remembers something never stands in the way", () => {
  const W = full();
  const c = W.money.costs.find((x) => x.pays.some((p) => p.paid))!;
  const p = c.pays.find((x) => x.paid)!;
  const h = W.people.households[0]!;
  // A table and a payment that came and went between two saves: Seating still offers the one, and a payment still says it was taken off the other.
  const gone: Step[] = [
    [["room", "offer", h.id], `wt-${FOREIGN}`], [["room", "did", "+", 0, 1], `wh-${FOREIGN}`], [["room", "mine", `wh-${FOREIGN}`], true], [["money", "costs", c.id, "pays", p.id, "off"], `wp-${FOREIGN}`],
    [["money", "costs", c.id, "pays", p.id, "gave"], { to: `wp-${FOREIGN}`, n: 5 }], [["people", "households", h.id, "newIn"], [`wg-${FOREIGN}`]], [["people", "off", 0, "theirs"], [`wh-${FOREIGN}`]],
  ];
  const typed: Step = [["people", "households", h.id, "ours"], "Ask them about the train"];
  const N = kept(W, [...gone, typed]);
  assert.equal(N?.people.households[0]!.ours, "Ask them about the train");
  assert.equal(JSON.stringify(N).includes(FOREIGN), false);
  assert.deepEqual(rules.diff(W, { ...N!, rev: W.rev }).filter(([path]) => !/ (newIn|theirs|offer)\b/.test(path.join(" "))), [typed], "and nothing else is different");
  for (const step of gone) assert.equal(JSON.stringify(kept(W, [step]) ?? "refused").includes(FOREIGN), false, String(step[0]));
  // One that matters is refused as before: who sits there, whose guest somebody is, and who paid.
  for (const step of [[["money", "costs", c.id, "pays", p.id, "parts", 0, "from"], `ws-${FOREIGN}`], [["people", "households", h.id, "people", h.people[0]!.id, "plusOf"], `wg-${FOREIGN}`], [["people", "apart", "+", 0, 1], [h.people[0]!.id, `wg-${FOREIGN}`]]] as Step[]) assert.equal(taken(W, [step]), "refused", String(step[0]));
  const t = W.room.tables.find((x) => x.seats.includes(null))!;
  assert.equal(taken(W, [[["room", "tables", t.id, "seats", t.seats.indexOf(null)], `wg-${FOREIGN}`]]), "refused");
});

test("a chair, a table and a price that would keep the rules busy for good are refused before they are asked", () => {
  const W = full();
  const t = W.room.tables[0]!;
  const start = performance.now();
  for (const [path, value] of [[["room", "tables", t.id, "cap"], 1e9], [["room", "tables", t.id, "seats"], Array(5000).fill(null)], [["room", "tables", t.id, "seats", "#"], 5000], [["money", "budget"], 2 ** 53]] as Step[]) assert.equal(taken(W, [[path, value]]), "refused", String(path));
  assert.ok(performance.now() - start < 3000);
});

test("steps that would keep the server busy for good are refused, and the largest wedding there can be is not", () => {
  const { alike, diff, MOST, stepped, within } = rules;
  const W = asApp(ids.example("mara"));
  const flip = Array.from({ length: 19_999 }, (_, i): Step => [["room", "queue", "#"], i % 2 ? 0 : 5000]);
  const look = Array.from({ length: 19_999 }, (): Step => [["room", "queue", "-", 0], "nobody"]);
  const queue = Array.from({ length: 5000 }, (_, i) => `x${i}`);
  // Things that are only different in the last of their fields, and one of them is looked for again and again.
  const thing = (last: number) => ({ ...Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`f${i}`, 1])), last });
  const deep = [[["room", "queue"], queue.map(() => thing(0))], ...look.slice(0, 800).map(([path]) => [path, thing(1)])] as Step[];
  for (const merged of [false, true]) {
    for (const steps of [[[["room", "queue"], queue], ...look] as Step[], deep]) assert.throws(() => save.changedWedding(W, steps, merged), /too much/);
    quiet(() => assert.throws(() => save.changedWedding(W, flip, merged)));
  }
  // What a page says it knew is looked at for every step, so it can't be larger than anything in a wedding is.
  const h0 = W.people.households[0]!;
  const large = { ...h0, people: Array.from({ length: 100_000 }, (_, i) => ({ id: `wg-${i}` })) };
  const sent = [[["mark"], ["", "", { nr: 1, was: [large, h0.people[0]] }]], ...look.map(() => [["people", "households", h0.id]])] as Step[];
  const said = says.pageSays(sent, 0);
  assert.deepEqual([said.known("people", h0.id), said.known("people", h0.people[0]!.id)], [undefined, h0.people[0]]);
  save.changedWedding(W, sent.slice(1), true, said);
  assert.equal(stepped(W, [[["room", "queue", "#"], 5001]]).room.queue.length, W.room.queue.length, "no list gets longer than one may be");
  // All two thousand families there can be go, and two thousand others come in, with as many waiting for a chair as a list can hold.
  const h = W.people.households[0]!;
  const full = (key: string, waiting: string[]): Wedding => {
    const households = Array.from({ length: 2000 }, (_, i) => ({ ...h, id: `wh-${key}${i}`, people: [{ ...h.people[0]!, id: `wg-${key}${i}`, plusOf: null, pair: null }] }));
    return { ...W, people: { ...W.people, households }, room: { ...W.room, queue: waiting } };
  };
  const [was, is] = [full("a", []), full("b", queue)];
  const steps = diff(was, is);
  assert.ok(alike(within(MOST / 2, () => stepped(was, steps)), is));
});

test("only a list of steps is one, and nobody writes what the project says", () => {
  const W = full();
  for (const given of [null, "x", {}, [1], [[]], [[["people"], 1]], [[["people", "asking"], true, 1]], [["people.asking", true]], [[["other", "x"], 1]], [[["people", 1.5], 1]], [[["people", "asking"], new Date()]], [[["people", "asking"], new Map()]],
    [[["people", "asking"], () => 1]], [[["people", "asking"], NaN]], [[["people", "asking"], Infinity]], [[["money", "typed"], {}]], [[["money", "typed", "wc-1"], {}]], [[["mark"], "x"]], [[["mark"], ["not one", "x"]]], Array(20_001).fill([["people", "asking"], true]),
    [[["day", "place"], [undefined]]], [[Array(15).fill("people"), 1]]]) assert.equal(check.stepsOf(given), null, JSON.stringify(given)?.slice(0, 80));
  for (const k of ["couple", "called", "host", "day", "today", "cur", "other"]) assert.equal(check.stepsOf([[["day", k], "x"]]), null, k);
  let deep: unknown = "x";
  for (let i = 0; i < 40; i++) deep = [deep];
  assert.equal(check.stepsOf([[["people", "asking"], deep]]), null);
  assert.equal(taken(W, [[["day", "place"], "Ballyhale House"], [["day", "where"], "County Kilkenny"], [["day", "at"], "two o’clock"], [["day", "replyBy"], "2026-09-01"], [["day", "meals"], false], [["day", "seats"], 120]]), "taken");
  // A letter cut in half by a field that counts them.
  assert.deepEqual(check.stepsOf([[["day", "place"], "The Barn \ud83c"]])?.steps, [[["day", "place"], "The Barn \ufffd"]]);
});

test("letters are counted as where the tools cut them: a flower is one", () => {
  const W = full(), h = W.people.households[0]!, tulips = (n: number) => "\u{1f337}".repeat(n);
  const fields: [path: string[], most: number][] = [[["people", "households", h.id, "people", h.people[0]!.id, "first"], 60], [["people", "households", h.id, "ours"], 1000], [["money", "costs", W.money.costs[0]!.id, "who"], 1000], [["room", "tables", W.room.tables[0]!.id, "name"], 120]];
  for (const [path, most] of fields) assert.deepEqual([taken(W, [[path, tulips(most)]]), taken(W, [[path, tulips(most + 1)]])], ["taken", "refused"], path.join(" "));
});

test("what was wrong already is not held against somebody who changes something else", () => {
  const W = full();
  const old = { ...W, money: { ...W.money, costs: W.money.costs.map((c, i) => (i ? c : { ...c, note: "x".repeat(30_000) })) } };
  assert.equal(check.faults(old).length, 1);
  assert.equal(taken(old, [[["day", "place"], "Ballyhale House"]]), "taken");
  assert.equal(taken(old, [[["money", "costs", W.money.costs[1]!.id, "note"], "x".repeat(30_000)]]), "refused");
});

test("whatever can be pressed is let through, and comes out as it was on the page", async () => {
  let was: Wedding | null = null;
  let names = new Map<string, string>();
  let most = 0;
  const n = await walk.walk(14, 60, 4200, (is, at, first) => {
    if (first) names = new Map();
    const W = ids.withNewIds(asApp(is), names);
    const start = performance.now();
    assert.deepEqual(check.faults(W), [], at);
    most = Math.max(most, performance.now() - start);
    if (!first) {
      assert.deepEqual(check.strangers(W, was!), [], at);
      const strip = ({ rev: _, ...x }: Wedding) => x;
      const N = quiet(() => save.changedWedding(was!, rules.diff(strip(rules.asTyped(was!)), strip(rules.asTyped(W))), false));
      assert.ok(rules.alike(strip(N), strip(W)), `${at}\n${JSON.stringify(rules.diff(strip(W), strip(N))).slice(0, 500)}`);
    }
    was = W;
  });
  assert.ok(n > 400, `${n} presses`);
});
