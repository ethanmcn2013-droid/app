import assert from "node:assert/strict";
import { test } from "node:test";
import { coupleOf, couplePlaces } from "./couple";
import { COUPLE_SEATS, openPlan, type SavedPlan, type SavedTable, type SeatRule } from "./seating";

/**
 * The couple always have two places at a table (24 Dec 2026). Places used to be
 * saved under accounts, so with one account the caterer was told one meal too
 * few, and a place went when the person it was saved under left. Every plan
 * saved that way must keep its places, their order and its rules.
 *
 * Run with: node --import tsx --test src/lib/wedding/seating.test.ts
 */

const table = (id: string, number: number, places = 8): SavedTable => ({ id, number, name: `Table ${number}`, shape: "round", places, x: 0.5, y: 0.5 });
const apart = (a: string, b: string): SeatRule => ({ id: `${a}-${b}`, kind: "apart", a, b });

/** Opens a saved plan as the screen does, and reads the couple's places back as names. */
function opened(wedding: string, accounts: readonly string[], saved: Partial<SavedPlan> & Pick<SavedPlan, "at">, notComing: readonly string[] = []) {
  const places = couplePlaces(coupleOf(wedding, accounts[0] ?? null), accounts);
  const plan = openPlan({ tables: [table("t1", 1), table("t2", 2)], rules: [], ...saved }, places.map((p) => accounts[p.account]?.toLowerCase()), (id) => !notComing.includes(id) && !id.startsWith("couple"));
  const name = (id: string) => places[(COUPLE_SEATS as readonly string[]).indexOf(id)]?.name ?? id;
  return { plan, at: Object.values(plan.at).map((ids) => ids.map(name)), rules: plan.rules.map((r) => [name(r.a), name(r.b)]) };
}

test("a plan made with one account has both of the couple in it, side by side", () => {
  const { at, plan } = opened("Aoife & Conor", ["Aoife"], { at: { t1: ["nora", "couple:aoife", "donal"], t2: [] } });
  assert.deepEqual(at, [["nora", "Aoife", "Conor", "donal"], []]);
  assert.equal(plan.tables[0]!.places, 8, "there was room");
});

test("the couple's table grows if it was full, and nobody loses a place", () => {
  const seven = ["g1", "g2", "g3", "g4", "g5", "g6", "g7"];
  const full = opened("Aoife & Conor", ["Aoife"], { at: { t1: ["couple:aoife", ...seven], t2: [] } });
  assert.deepEqual(full.at[0], ["Aoife", "Conor", ...seven]);
  assert.deepEqual(full.plan.tables.map((t) => t.places), [9, 8]);
  // Someone who can no longer come has already left the room Conor needs.
  const room = opened("Aoife & Conor", ["Aoife"], { at: { t1: ["couple:aoife", ...seven], t2: [] } }, ["g7"]);
  assert.deepEqual(room.plan.tables.map((t) => t.places), [8, 8]);
});

test("a plan saved under two accounts keeps every place, its order and its rules", () => {
  const saved = { at: { t1: ["nora", "couple:conor", "couple:aoife", "donal"], t2: ["teresa"] }, rules: [apart("couple:conor", "teresa"), apart("nora", "teresa")] };
  // Conor signed up first, so his place was the first one saved.
  const both = opened("Aoife & Conor", ["Conor", "Aoife"], saved);
  assert.deepEqual(both.at, [["nora", "Conor", "Aoife", "donal"], ["teresa"]]);
  assert.deepEqual(both.rules, [["Conor", "teresa"], ["nora", "teresa"]]);
  // A helper's account may have been saved as one of the two. The places were always the couple's.
  const helper = opened("Aoife & Conor", ["Orla", "Niamh"], { at: { t1: ["couple:orla", "nora", "couple:niamh"], t2: [] }, rules: [apart("couple:niamh", "nora")] });
  assert.deepEqual(helper.at, [["Aoife", "nora", "Conor"], []]);
  assert.deepEqual(helper.rules, [["Conor", "nora"]]);
});

test("a place stays when the person it was saved under leaves, and when someone joins", () => {
  const saved = { at: { t1: ["couple:orla", "couple:niamh"], t2: [] }, rules: [apart("couple:niamh", "nora")] };
  assert.deepEqual(opened("Aoife & Conor", ["Orla"], saved), opened("Aoife & Conor", ["Orla", "Niamh"], saved), "Niamh left");
  assert.deepEqual(opened("Aoife & Conor", ["Orla", "Fiadh"], saved).at, [["Aoife", "Conor"], []], "and someone else joined");
  assert.deepEqual(opened("Aoife & Conor", ["Fiadh"], saved).at, [["Aoife", "Conor"], []], "or both left");
  assert.deepEqual(opened("Aoife & Conor", ["Aoife", "Conor"], { at: { t1: ["couple:aoife"], t2: [] } }).at, [["Aoife", "Conor"], []], "Conor joined after the tables were made");
  // Neither place was left in the plan: they sit where setting up tables puts them.
  assert.deepEqual(opened("Aoife & Conor", ["Fiadh"], { at: { t1: ["nora"], t2: [] } }).at, [["Aoife", "Conor", "nora"], []]);
});

test("a plan saved now opens exactly as it was, whoever is in the wedding, and one with no tables stays empty", () => {
  const saved: SavedPlan = { tables: [table("t1", 1), table("t2", 2)], at: { t1: ["nora"], t2: ["couple-2", "donal", "couple-1"] }, rules: [apart("couple-1", "nora")] };
  for (const accounts of [["Aoife"], ["Conor", "Aoife"], ["Orla", "Niamh"]]) assert.deepEqual(opened("Aoife & Conor", accounts, saved).plan, saved);
  assert.deepEqual(opened("Aoife & Conor", ["Aoife"], { tables: [], at: {} }).plan, { tables: [], at: {}, rules: [] });
});
