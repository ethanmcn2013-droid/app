import assert from "node:assert/strict";
import { test } from "node:test";
import { createPhotoGate } from "./photo-gate";

test("one owner, and one server, hold only so many uploads at once", () => {
  const gate = createPhotoGate({ perOwner: 2, atOnce: 3, decoding: 1 });
  const first = gate.enter("a");
  assert.ok(first && gate.enter("a"));
  assert.equal(gate.enter("a"), null, "this owner has enough going");
  assert.ok(gate.enter("b"));
  assert.equal(gate.enter("c"), null, "and so has the server");
  first();
  assert.ok(gate.enter("c"));
});

test("pictures are opened a few at a time, and one that fails gives its place up", async () => {
  const gate = createPhotoGate({ perOwner: 9, atOnce: 9, decoding: 2 });
  let open = 0, most = 0;
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, index) => gate.decode(async () => {
    most = Math.max(most, ++open);
    await new Promise((resolve) => setTimeout(resolve, 2));
    open -= 1;
    if (index % 3 === 0) throw new Error("synthetic");
    return index;
  })));
  assert.equal(most, 2);
  assert.equal(results.filter((result) => result.status === "rejected").length, 3);
  assert.equal(await gate.decode(async () => "still open"), "still open");
});
