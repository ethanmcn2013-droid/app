import assert from "node:assert/strict";
import { test } from "node:test";
import { createSeatingSaver, planKey, rebaseSeating, staleNotice, type StaleSave } from "./seating-rebase";
import type { SavedPlan, SavedTable, SeatingSaveResult } from "./seating";

/**
 * When both partners edit the seating plan at once (21 Dec 2026): the screen
 * recovers from a refused save by showing the latest plan, and Undo replays
 * this person's change on top of it without losing the other partner's.
 *
 * Run with: node --import tsx --test src/lib/wedding/seating-rebase.test.ts
 */

const table = (id: string, number: number, extra: Partial<SavedTable> = {}): SavedTable =>
  ({ id, number, name: `Table ${number}`, shape: "round", places: 8, x: 0.5, y: 0.5, ...extra });

const base: SavedPlan = {
  tables: [table("t1", 1, { name: "Top table", shape: "long" }), table("t2", 2), table("t3", 3)],
  at: { t1: ["couple:mara", "couple:finn"], t2: ["aoife", "orla"], t3: ["cian", "niamh"] },
  rules: [{ id: "r1", kind: "apart", a: "cian", b: "orla" }],
};

test("my move is replayed on top of theirs, and their move is kept", () => {
  // Mara moved Aoife to table 3. Finn, meanwhile, moved Niamh to table 2.
  const mine: SavedPlan = { ...base, at: { ...base.at, t2: ["orla"], t3: ["cian", "niamh", "aoife"] } };
  const theirs: SavedPlan = { ...base, at: { ...base.at, t2: ["aoife", "orla", "niamh"], t3: ["cian"] } };
  const merged = rebaseSeating(theirs, base, mine);
  assert.deepEqual(merged.at.t2, ["orla", "niamh"], "Niamh stays where Finn put her");
  assert.deepEqual(merged.at.t3, ["cian", "aoife"], "Aoife goes where Mara put her");
  assert.equal(Object.values(merged.at).flat().length, 6, "nobody is lost or seated twice");
});

test("a table I added comes back, a table they added stays, and a table I renamed keeps their other changes", () => {
  const mine: SavedPlan = {
    tables: [...base.tables.map((t) => (t.id === "t2" ? { ...t, name: "The Orchard" } : t)), table("t4-mine", 4)],
    at: { ...base.at, "t4-mine": ["niamh"], t3: ["cian"] },
    rules: base.rules,
  };
  const theirs: SavedPlan = {
    tables: [...base.tables.map((t) => (t.id === "t2" ? { ...t, places: 10 } : t)), table("t5-theirs", 5)],
    at: { ...base.at, "t5-theirs": [] },
    rules: base.rules,
  };
  const merged = rebaseSeating(theirs, base, mine);
  assert.deepEqual(merged.tables.map((t) => t.id), ["t1", "t2", "t3", "t5-theirs", "t4-mine"]);
  const t2 = merged.tables.find((t) => t.id === "t2")!;
  assert.equal(t2.name, "The Orchard", "my rename");
  assert.equal(t2.places, 10, "their extra places");
  assert.deepEqual(merged.at["t4-mine"], ["niamh"]);
  assert.deepEqual(merged.at.t3, ["cian"]);
});

test("a table I removed goes, and a table they removed stays gone unless I worked on it", () => {
  const mine: SavedPlan = { tables: base.tables.filter((t) => t.id !== "t3"), at: { t1: base.at.t1!, t2: [...base.at.t2!, "cian", "niamh"] }, rules: base.rules };
  const theirs: SavedPlan = { tables: base.tables.filter((t) => t.id !== "t1"), at: { t2: base.at.t2!, t3: base.at.t3! }, rules: base.rules };
  const merged = rebaseSeating(theirs, base, mine);
  assert.deepEqual(merged.tables.map((t) => t.id), ["t2"], "t3 removed by me, t1 removed by them");
  assert.deepEqual(merged.at.t2, ["aoife", "orla", "cian", "niamh"]);
});

test("rules: mine are added or removed, theirs are kept", () => {
  const mine: SavedPlan = { ...base, rules: [{ id: "r2", kind: "together", a: "aoife", b: "orla" }] };
  const theirs: SavedPlan = { ...base, rules: [...base.rules, { id: "r3", kind: "apart", a: "niamh", b: "aoife" }] };
  const merged = rebaseSeating(theirs, base, mine);
  assert.deepEqual(merged.rules.map((r) => r.id), ["r3", "r2"], "r1 removed by me, r3 theirs, r2 mine");
});

/** A fake server: holds a plan at a revision, and refuses a save from any other revision. */
function server(start: SavedPlan) {
  const state = { plan: start, revision: 1, by: "mara" as string | null };
  const sent: { plan: SavedPlan; from: number }[] = [];
  const send = async (plan: SavedPlan, from: number, actor = "mara"): Promise<SeatingSaveResult> => {
    sent.push({ plan, from });
    if (from !== state.revision) return { ok: false, reason: "stale", message: "stale", latest: { ...state } };
    Object.assign(state, { plan, revision: state.revision + 1, by: actor });
    return { ok: true, value: { revision: state.revision } };
  };
  return { state, sent, send };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("the screen recovers from a refused save, and Undo re-applies the change on top of the latest revision", async () => {
  const db = server(base);
  let showing: SavedPlan = base;
  const stales: StaleSave[] = [];
  const problems: string[] = [];
  const saver = createSeatingSaver({
    revision: 1,
    base,
    send: (plan, from) => db.send(plan, from),
    onStale: (stale) => { stales.push(stale); showing = stale.latest.plan; return showing; },
    onProblem: (message) => problems.push(message),
  });

  // The plan the screen opened with is already held: nothing is sent.
  saver.push(base);
  await settle();
  assert.equal(db.sent.length, 0);

  // Finn saves from another screen; Mara's next save is from revision 1, now stale.
  await db.send({ ...base, at: { ...base.at, t2: ["aoife", "orla", "niamh"], t3: ["cian"] } }, 1, "finn");
  const maras: SavedPlan = { ...base, at: { ...base.at, t2: ["orla"], t3: ["cian", "niamh", "aoife"] } };
  saver.push(maras);
  await settle();
  assert.equal(stales.length, 1, "the screen is told once");
  assert.equal(stales[0]!.latest.by, "finn");
  assert.deepEqual(showing, db.state.plan, "the screen shows the latest plan");
  assert.equal(saver.revision(), 2, "and saves from its revision next");
  assert.deepEqual(problems, []);
  assert.equal(db.state.revision, 2, "the refused save wrote nothing");

  // Showing the latest plan is not itself a change, so it is not sent back.
  saver.push(showing);
  await settle();
  assert.equal(db.sent.length, 2);

  // Undo: Mara's change on top of the latest plan, saved from revision 2.
  const undone = rebaseSeating(showing, stales[0]!.base, stales[0]!.mine);
  saver.push(undone);
  await settle();
  assert.equal(db.sent.at(-1)!.from, 2);
  assert.equal(db.state.revision, 3);
  assert.deepEqual(db.state.plan.at.t3, ["cian", "aoife"], "Mara's move landed");
  assert.deepEqual(db.state.plan.at.t2, ["orla", "niamh"], "Finn's move survived");
});

test("changes made while a save is on its way go next, from the new revision, never in parallel", async () => {
  const db = server(base);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const saver = createSeatingSaver({
    revision: 1,
    base,
    send: async (plan, from) => { await gate; return db.send(plan, from); },
    onStale: () => assert.fail("one person's own quick changes never collide"),
    onProblem: (message) => assert.fail(message),
  });
  const one: SavedPlan = { ...base, at: { ...base.at, t2: ["orla", "aoife"] } };
  const two: SavedPlan = { ...base, at: { ...base.at, t2: ["orla"], t3: ["cian", "niamh", "aoife"] } };
  const three: SavedPlan = { ...two, rules: [] };
  saver.push(one);
  saver.push(two);
  saver.push(three);
  release();
  await settle();
  await settle();
  assert.deepEqual(db.sent.map((s) => s.from), [1, 2], "the first, then only the latest");
  assert.equal(planKey(db.state.plan), planKey(three));
});

test("the notice names the other partner, or says it was this person elsewhere", () => {
  assert.equal(staleNotice("Finn", false), "Finn changed the plan. Showing the latest.");
  assert.equal(staleNotice(null, false), "Your partner changed the plan. Showing the latest.");
  assert.equal(staleNotice(null, true), "You changed the plan in another window. Showing the latest.");
});
