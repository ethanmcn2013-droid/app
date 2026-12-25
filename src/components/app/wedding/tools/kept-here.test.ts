import assert from "node:assert/strict";
import { test } from "node:test";
import { cameIn, forgetKept, forgetWedding, goesWithClerk, keptFor, savedKept, tellUnsaved } from "./kept-here";

/** A browser's own store, as far as it is asked here: its keys are its own properties. */
class Kept {
  [key: string]: unknown;
  constructor() {
    const mine = { enumerable: false, configurable: true };
    Object.defineProperties(this, {
      getItem: { ...mine, value: (key: string) => (Object.hasOwn(this, key) ? this[key] : null) },
      setItem: { ...mine, value: (key: string, value: string) => { this[key] = String(value); } },
      removeItem: { ...mine, value: (key: string) => { delete this[key]; } },
      length: { ...mine, get: () => Object.keys(this).length },
      key: { ...mine, value: (i: number) => Object.keys(this)[i] ?? null },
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

/** What the tools keep when something isn't saved yet (`wedding-tools/core/net.js`). */
const waiting = (project: string, n = 1) => JSON.stringify({ net: { project, rev: 3, day: null, out: Array.from({ length: n }, (_, i) => ({ page: "a-page", nr: i + 1, steps: [["people"]] })) } });
const saves = (answer: unknown) => {
  const sent: { project: string }[] = [];
  globalThis.fetch = (async (_: unknown, { body }: { body: string }) => { sent.push(JSON.parse(body) as { project: string }); return Response.json(answer); }) as typeof fetch;
  return sent;
};
const kept = () => Object.keys(real).filter((key) => key.startsWith("signal-wedding-tools:") && key.slice(21).includes(":")).sort();

test("whoever comes in next finds nothing of the others, except what isn't saved yet, and it isn't sent for them", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const [mara, finn] = [keptFor("mara00000001-w1"), keptFor("finn00000002-w1")];
  mara.setItem("done", "Nora added"); mara.setItem("signal-wedding-1", waiting("p1", 2));
  keptFor("mara00000001-w2").setItem("signal-wedding-1", waiting("p2", 0));
  finn.setItem("done", "Finn wrote a note"); finn.setItem("signal-wedding-1", waiting("p1"));
  cameIn("finn00000002");
  assert.deepEqual(kept(), ["signal-wedding-tools:finn00000002-w1:done", "signal-wedding-tools:finn00000002-w1:signal-wedding-1", "signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);

  // He logs out: his goes to the server, and hers isn't his to send.
  const sent = saves({ ok: true, rev: 4 });
  assert.equal(await savedKept(), true);
  assert.deepEqual(sent.map((s) => s.project), ["p1"]);
  forgetKept();
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);

  // She comes back, and hers goes when she logs out.
  await new Promise((ok) => setTimeout(ok, 5));
  cameIn("mara00000001");
  sent.length = 0;
  assert.equal(await savedKept(), true);
  assert.deepEqual([sent.map((s) => s.project), kept()], [["p1", "p1"], []]);
});

test("logging out anyway takes what isn't saved, and only what is theirs", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  keptFor("mara00000001-w1").setItem("signal-wedding-1", waiting("p1"));
  keptFor("finn00000002-w1").setItem("signal-wedding-1", waiting("p1"));
  saves({ ok: false, why: "denied" });
  assert.equal(await savedKept(), false);
  assert.equal(kept().length, 2);
  forgetKept();
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);
});

test("the tools close while somebody waits to be logged out: what is kept says the rest", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  keptFor("mara00000001-w1").setItem("signal-wedding-1", waiting("p1"));
  const sent = saves({ ok: true, rev: 4 });
  const closed = tellUnsaved(() => new Promise(() => {})); // their clocks were stopped, so no answer comes
  const [first, second] = [savedKept(), savedKept()];
  closed();
  assert.deepEqual([await first, await second], [true, true]);
  assert.ok(sent.length >= 1 && sent.every((s) => s.project === "p1"));
  // Others that were opened since are asked themselves.
  const again = tellUnsaved(async () => false);
  closed();
  assert.equal(await savedKept(), false);
  again();
});

test("signed out by Clerk's own button, what isn't saved stays and the rest goes", () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const mara = keptFor("mara00000001-w1");
  mara.setItem("done", "Nora added"); mara.setItem("signal-wedding-1", waiting("p1"));
  let say: (to: { user?: unknown }) => void = () => assert.fail("nobody listens");
  goesWithClerk({ addListener: (heard) => { say = heard; } });
  say({ user: undefined });
  say({ user: { id: "mara" } });
  say({ user: undefined }); // on its way
  assert.equal(kept().length, 2);
  say({ user: null });
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);
  mara.setItem("done", "written by a tab that is still open");
  assert.equal(kept().length, 1);
});

test("a deleted wedding goes from this browser, and a tab that still has it open keeps nothing more of it", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const [here, otherTab, other] = [keptFor("mara00000001-w1"), keptFor("mara00000001-w1"), keptFor("mara00000001-w2")];
  here.setItem("done", "Nora added"); here.setItem("signal-wedding-1", waiting("p1", 0)); here.setItem("signal-wedding-unread", waiting("p1", 0));
  other.setItem("done", "Table 3 is round"); other.setItem("signal-wedding-1", waiting("p2", 0));
  const left = ["signal-wedding-tools:mara00000001-w2:done", "signal-wedding-tools:mara00000001-w2:signal-wedding-1"];
  forgetWedding("p1");
  assert.deepEqual(kept(), left);
  // The tools close, and write it down once more on the way out. The other tab does, too.
  here.setItem("signal-wedding-1", waiting("p1", 0)); here.setItem("done", "Nora added");
  otherTab.setItem("done", "Nora added"); otherTab.setItem("signal-wedding-1", waiting("p1", 0));
  assert.deepEqual(kept(), left);
  other.setItem("done", "Table 3 is long");
  assert.equal(other.getItem("done"), "Table 3 is long");
  // A day later nobody has to remember it any more.
  const day = Date.now;
  Date.now = () => day() + 90_000_000;
  try { cameIn("mara00000001"); } finally { Date.now = day; }
  assert.equal(real.getItem("signal-wedding-tools:gone"), null);
  assert.deepEqual(kept(), left);
});
