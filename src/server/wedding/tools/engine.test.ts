import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { made, rules } from "../../../../wedding-tools/engine.mjs";

/**
 * The rules on the server are the ones the screens have. `engine.js` is made
 * out of the parts in `wedding-tools/` and is in Git, so nothing has to run
 * first on a fresh clone. This says so when it is older than they are.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/engine.test.ts
 */

test("engine.js is as new as the parts it is made of", () => {
  const there = readFileSync(fileURLToPath(new URL("./engine.js", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
  assert.ok(there === made(), "Something in wedding-tools has changed. Run: node wedding-tools/engine.mjs");
});

test("nothing of a page, and none of the demo's weddings, is in it", () => {
  const text = made();
  for (const word of ["document.", "window.", "localStorage", "innerHTML", "WEDDINGS = {"]) assert.ok(!text.includes(word), `${word} is in the rules`);
});

test("every sample wedding is whole, and stays as it is when it is settled or mended", () => {
  const R = rules({ samples: true }) as { WEDDINGS: Record<string, () => object>; settle(W: object): object; mend(W: object): object; wrong(W: object): string[] };
  for (const [name, f] of Object.entries(R.WEDDINGS)) {
    const W = f();
    assert.deepEqual(R.wrong(W), [], name);
    assert.ok(R.settle(W) === W && R.mend(W) === W, name);
  }
});
