/**
 * The pure half of the owner's photos: moving one photo a place, and laying
 * what changed on this screen over what the page came with.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { reorder, withChanges, type Change } from "./use-date-photos";

const photo = (id: string) => ({ id, large: `/${id}-large`, small: `/${id}-small`, width: 1536, height: 1024 });
const [a, b, c] = ["a", "b", "c"].map(photo);
const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);

test("a photo moves one place earlier or later, and never past either end", () => {
  const list = [a, b, c];
  assert.deepEqual(ids(reorder(list, 1, -1)), ["b", "a", "c"]);
  assert.deepEqual(ids(reorder(list, 1, 1)), ["a", "c", "b"]);
  assert.equal(reorder(list, 0, -1), list);
  assert.equal(reorder(list, 2, 1), list);
  assert.equal(reorder(list, -1, 1), list, "a photo that is not there moves nothing");
  assert.deepEqual(ids(list), ["a", "b", "c"], "the list it was given is left alone");
});

test("what changed here is laid over the page's photos in the order it happened", () => {
  assert.deepEqual(withChanges([a, b], []), [a, b]);
  const added: Change = { kind: "added", photo: c };
  assert.deepEqual(ids(withChanges([a, b], [added])), ["a", "b", "c"], "a new photo goes on the end");
  assert.deepEqual(ids(withChanges([a, b, c], [added])), ["a", "b", "c"], "once, even when the page has it too");
  assert.deepEqual(ids(withChanges([a, b, c], [{ kind: "removed", id: "a" }])), ["b", "c"], "removing the cover leaves the next as cover");
  assert.deepEqual(ids(withChanges([a, b, c], [{ kind: "ordered", ids: ["c", "a", "b"] }])), ["c", "a", "b"]);
  assert.deepEqual(
    ids(withChanges([a, b], [added, { kind: "ordered", ids: ["c", "a", "b"] }, { kind: "removed", id: "a" }])),
    ["c", "b"],
  );
  // An order made before a photo arrived keeps the new one after the ones it names.
  assert.deepEqual(ids(withChanges([a, b, c], [{ kind: "ordered", ids: ["b", "a"] }])), ["b", "a", "c"]);
  assert.deepEqual(withChanges([a], [{ kind: "removed", id: "a" }]), []);
  const swapped: Change = { kind: "replaced", id: "a", photo: c };
  assert.deepEqual(ids(withChanges([a, b], [swapped])), ["c", "b"], "a new picture stands where the old one stood");
  assert.deepEqual(ids(withChanges([c, b], [swapped])), ["c", "b"], "and only once when the page has it too");
});
