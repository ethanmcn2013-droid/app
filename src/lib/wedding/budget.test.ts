import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetGroups, OTHER_GROUP, totals } from "./budget";
import { MONEY_SAMPLE } from "./suite-demo";
import type { Cost } from "./suite-demo";

test("a cost with an unknown category is listed under Other, after the named groups", () => {
  const costs = [
    { id: "venue", category: "Venue and food" },
    { id: "boat", category: "Boat trip" },
    { id: "blank", category: "" },
    { id: "aside", category: "Just in case" },
  ];
  const groups = budgetGroups(costs);
  assert.deepEqual(groups.map((g) => g.name), ["Venue and food", "Just in case", OTHER_GROUP]);
  assert.deepEqual(groups.at(-1)!.costs.map((c) => c.id), ["boat", "blank"]);
});

test("every cost the totals count appears in the Budget list exactly once", () => {
  const odd = { ...MONEY_SAMPLE.costs[0]!, id: "odd", name: "Boat trip", category: "Boat trip" as Cost["category"], amount: 333 };
  const data = { ...MONEY_SAMPLE, costs: [...MONEY_SAMPLE.costs, odd] };
  const listed = budgetGroups(data.costs).flatMap((g) => g.costs);
  assert.deepEqual(listed.map((c) => c.id).sort(), data.costs.map((c) => c.id).sort());
  const listedSum = listed.reduce((sum, c) => sum + c.amount, 0);
  assert.equal(listedSum, totals(data).planned, "the list adds up to what the totals count");
});

test("no Other group when every category is known", () => {
  assert.ok(!budgetGroups(MONEY_SAMPLE.costs).some((g) => g.name === OTHER_GROUP));
});
