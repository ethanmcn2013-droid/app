import assert from "node:assert/strict";
import test from "node:test";
import { floorViewPage } from "./floor-view-href";
import { weddingUrl } from "./wedding-address";

test("each Tasks view keeps the task that is open, on the same wedding", () => {
  const wedding = { id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" };
  const to = (view: Parameters<typeof floorViewPage>[0], task: string | null) => weddingUrl(wedding, floorViewPage(view, task));
  assert.equal(to("board", "task 42"), "/aoife-and-conor-3f2b8c/tasks?task=task+42");
  assert.equal(to("list", "task 42"), "/aoife-and-conor-3f2b8c/tasks/list?task=task+42");
  assert.equal(to("calendar", "task 42"), "/aoife-and-conor-3f2b8c/tasks/calendar?task=task+42");
  assert.equal(to("list", null), "/aoife-and-conor-3f2b8c/tasks/list");
});
