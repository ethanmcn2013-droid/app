import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetKept, keptFor } from "./kept-here";

/** A browser's own store, as far as it is asked here: its keys are its own properties. */
class Kept {
  [key: string]: unknown;
  constructor() {
    const mine = { enumerable: false, configurable: true };
    Object.defineProperties(this, {
      getItem: { ...mine, value: (key: string) => (Object.hasOwn(this, key) ? this[key] : null) },
      setItem: { ...mine, value: (key: string, value: string) => { this[key] = String(value); } },
      removeItem: { ...mine, value: (key: string) => { delete this[key]; } },
    });
  }
}

const real = new Kept() as unknown as Storage;
(globalThis as { window?: unknown }).window = { localStorage: real };

test("each wedding and each person has a place of its own", () => {
  const [mine, partner] = [keptFor("a1"), keptFor("b2")];
  mine.setItem("done", "Nora added");
  assert.equal(mine.getItem("done"), "Nora added");
  assert.equal(partner.getItem("done"), null);
});

test("signing out leaves nothing, and a tab still open keeps nothing more", async () => {
  real.setItem("signal:theme-mode", "dark");
  const [here, otherTab] = [keptFor("a1"), keptFor("a1")];
  here.setItem("done", "Nora added");
  forgetKept();
  here.setItem("done", "written as the page goes");
  otherTab.setItem("done", "written by the other tab");
  assert.deepEqual(Object.keys(real).filter((key) => key.includes("a1")), []);
  assert.equal(real.getItem("signal:theme-mode"), "dark");
  await new Promise((ok) => setTimeout(ok, 5));
  const again = keptFor("a1");
  again.setItem("done", "signed in again");
  assert.equal(again.getItem("done"), "signed in again");
});
