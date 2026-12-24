import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, before, test } from "node:test";

/**
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test scripts/example-wedding.test.ts
 */

let kit: typeof import("../src/server/wedding/tools/stored.testkit");
let script: typeof import("./example-wedding");
before(async () => { [kit, script] = await Promise.all([import("../src/server/wedding/tools/stored.testkit"), import("./example-wedding")]); });

const ids = (x: unknown): string[] => [...new Set(JSON.stringify(x).match(/\b[a-z]{2}-[0-9a-f]{8}-[0-9a-f-]{27}/g) ?? [])];

test("a wedding of the demo is in the project as the demo has it, set on today, and twice it has other ids", async () => {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  for (const name of ["mara", "big", "empty"] as const) {
    const W = await script.putExample(db, { project: kit.ONE, name, today: "2026-12-24", now: Date.parse("2026-12-24T12:00:00Z") / 1000, replace: true });
    const is = await kit.weddingIn(db, kit.ONE, "mara", Date.parse("2026-12-24T12:00:00Z") / 1000);
    assert.equal(is.day.today, "2026-12-24");
    assert.deepEqual([is.people.households.map((h) => h.id), is.money.costs.map((c) => [c.id, c.name, c.pays.length]), is.room.tables.map((t) => [t.id, t.seats])],
      [W.people.households.map((h) => h.id), W.money.costs.map((c) => [c.id, c.name, c.pays.length]), W.room.tables.map((t) => [t.id, t.seats])]);
  }
  const [one, two] = [await script.putExample(db, { project: kit.ONE, name: "mara", replace: true }), await script.putExample(db, { project: kit.TWO, name: "mara", replace: true })];
  assert.ok(ids(one).length > 100);
  assert.deepEqual(ids(one).filter((id) => ids(two).includes(id)), []);
});

test("it takes nothing but a file on this disk, a project that is there, and an empty wedding", async () => {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  assert.deepEqual(["file:./x.db", "file:///C:/x.db", ":memory:", "libsql://signal.turso.io", "https://signal.turso.io", "file://signal.turso.io/x", "wss://x"].map((url) => script.isOnThisDisk(url)), [true, true, true, false, false, false, false]);
  await assert.rejects(script.putExample(db, { project: "p-nowhere", name: "mara" }), /no project/);
  await assert.rejects(script.putExample(db, { project: kit.ONE, name: "nora" as never }), /no wedding called nora/);
  await script.putExample(db, { project: kit.ONE, name: "building" });
  await assert.rejects(script.putExample(db, { project: kit.ONE, name: "mara" }), /--replace/);
});

test("the app has nothing of it", () => {
  const said = execFileSync("git", ["grep", "-lE", "example-wedding|example\\.testkit|walk\\.testkit|checks/window", "--", "src"], { encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(said.filter((f) => !/\.(test|testkit|contract\.test)\.tsx?$|\.d\.mts$/.test(f)), []);
});
