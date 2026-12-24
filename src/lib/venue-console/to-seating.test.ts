import assert from "node:assert/strict";
import test from "node:test";
import { roomToSeating } from "./to-seating";

const room = { id: "hall", name: "Hall", w: 20, h: 10, fixtures: [] };
const table = (no: number, seats: number, shape: "round" | "long" | "top" = "round") => ({ id: `x${no}`, shape, seats, x: 5, y: 5, rot: 0, no });

test("nobody seated is ever lost: each keeps a place or is handed back", () => {
  const mine = { tables: [{ id: "a", number: 1, name: "Top table", shape: "long" as const, places: 4, x: 0.5, y: 0.1, oneSide: true }, { id: "b", number: 2, name: "Table 2", shape: "round" as const, places: 8, x: 0.5, y: 0.5 }, { id: "c", number: 9, name: "Table 9", shape: "round" as const, places: 8, x: 0.5, y: 0.8 }], at: { a: ["o", "c"], b: ["1", "2", "3"], c: ["4"] } };
  const { plan, kept, left } = roomToSeating({ room, plan: { tables: [table(0, 6, "top"), table(1, 8), table(2, 2)], items: [] } }, mine);
  const seated = Object.values(plan.at).flat();
  assert.deepEqual([...seated, ...left].sort(), ["1", "2", "3", "4", "c", "o"]);
  assert.deepEqual(left, ["3", "4"]); assert.equal(kept, 4);
  const top = plan.tables.find((t) => t.oneSide)!; assert.deepEqual(plan.at[top.id], ["o", "c"]);
  assert.equal(new Set(plan.tables.map((t) => t.number)).size, 3); assert.ok(plan.tables.every((t) => t.number >= 1 && t.x > 0 && t.x < 1));
  for (const t of plan.tables) assert.ok(plan.at[t.id]!.length <= t.places);
});
