import assert from "node:assert/strict";
import { test } from "node:test";
import { errorReference } from "./error-reference";

test("an error screen rendered twice reports once and keeps the reference that was sent", () => {
  const sent: unknown[] = [];
  const report = (error: unknown) => `id-${sent.push(error)}`;
  const first = new Error("first");

  assert.equal(errorReference(first, report), "id-1");
  assert.equal(errorReference(first, report), "id-1");
  assert.equal(errorReference(new Error("first"), report), "id-2", "another failure is another report");
  assert.equal(sent.length, 2);
});
