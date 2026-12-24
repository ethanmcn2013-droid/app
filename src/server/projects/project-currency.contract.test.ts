import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingSettings, workspaces } from "../db/schema";
import { readWeddingSettingsWith, saveWeddingSettingsWith } from "../wedding/settings";
import { readProjectCurrencyWith, writeProjectCurrencyWith } from "./project-currency";

/**
 * Contract: one currency for a project, whichever screen asks. Tasks and
 * Settings read `readProjectCurrencyWith`; Money and the payment calendar read
 * `readWeddingSettingsWith`. The two must never differ, for any pair of values
 * a real row can hold, and a change writes both.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/projects/project-currency.contract.test.ts
 */

/** What a row can hold: the project's value, the wedding's (absent = no settings row yet), and the one answer. */
const ROWS = [
  { id: "p-nothing-chosen", project: null, wedding: undefined, reads: "EUR" },
  { id: "p-wedding-default", project: null, wedding: "EUR", reads: "EUR" },
  { id: "p-wedding-pound", project: null, wedding: "GBP", reads: "GBP" },
  // The live split this fixes: pound chosen in Settings, Money still on its default.
  { id: "p-pound-over-default", project: "GBP", wedding: "EUR", reads: "GBP" },
  { id: "p-pound-before-money", project: "GBP", wedding: undefined, reads: "GBP" },
  { id: "p-euro-over-pound", project: "EUR", wedding: "GBP", reads: "EUR" },
  // An older choice stays what it was, on every screen, until someone changes it.
  { id: "p-older-dollar", project: "USD", wedding: "EUR", reads: "USD" },
  { id: "p-unknown-code", project: "ZZZ", wedding: "GBP", reads: "GBP" },
] as const;

async function seeded() {
  const local = await freshFileDb();
  after(() => local.cleanup());
  await local.db.insert(users).values({ id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" });
  await local.db.insert(workspaces).values([
    ...ROWS.map((row) => ({ id: row.id, slug: row.id, name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", currency: row.project, budgetCents: 1_840_050 })),
    { id: "p-not-a-wedding", slug: "p-not-a-wedding", name: "Launch", ownerUserId: "mara", currency: null },
  ]);
  await local.db.insert(weddingSettings).values(ROWS.flatMap((row) => row.wedding ? [{ workspaceId: row.id, currency: row.wedding, budgetCents: 2_200_099, updatedAt: 1 }] : []));
  return local.db;
}

test("Tasks and the wedding tools read one currency from every stored pair", async () => {
  const db = await seeded();
  for (const row of ROWS) {
    assert.equal(await readProjectCurrencyWith(db, row.id), row.reads, `${row.id} in Tasks`);
    assert.equal((await readWeddingSettingsWith(db, row.id)).currency, row.reads, `${row.id} in Money`);
  }
});

test("a change writes both values, moves no amount and touches no other project", async () => {
  const db = await seeded();
  for (const id of ["p-nothing-chosen", "p-older-dollar"]) {
    await db.transaction((tx) => writeProjectCurrencyWith(tx, id, "GBP"));
    const [project] = await db.select().from(workspaces).where(eq(workspaces.id, id));
    const [wedding] = await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, id));
    assert.deepEqual([project?.currency, wedding?.currency], ["GBP", "GBP"]);
    assert.equal(project?.budgetCents, 1_840_050);
    assert.equal(wedding?.budgetCents, id === "p-older-dollar" ? 2_200_099 : null);
    await db.transaction((tx) => writeProjectCurrencyWith(tx, id, "EUR"));
    assert.equal(await readProjectCurrencyWith(db, id), "EUR");
    assert.equal((await readWeddingSettingsWith(db, id)).currency, "EUR");
  }
  assert.equal(await readProjectCurrencyWith(db, "p-euro-over-pound"), "EUR");
  assert.equal(await readProjectCurrencyWith(db, "p-pound-over-default"), "GBP");

  await db.transaction((tx) => writeProjectCurrencyWith(tx, "p-not-a-wedding", "GBP"));
  assert.equal(await readProjectCurrencyWith(db, "p-not-a-wedding"), "GBP");
  assert.equal((await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, "p-not-a-wedding"))).length, 0);
});

test("saving the wedding's other details never changes the currency, whatever it is", async () => {
  const db = await seeded();
  for (const row of ROWS) {
    await db.transaction((tx) => saveWeddingSettingsWith(tx, row.id, { dinnerPlaces: 120 }));
    assert.equal(await readProjectCurrencyWith(db, row.id), row.reads, `${row.id} in Tasks`);
    assert.equal((await readWeddingSettingsWith(db, row.id)).currency, row.reads, `${row.id} in Money`);
  }
});
