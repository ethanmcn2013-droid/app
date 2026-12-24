import assert from "node:assert/strict";
import { after, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingGuests, weddingHouseholds, weddingSeats, weddingTables, workspaceMembers, workspaces } from "../db/schema";
import { readSeatingStateWith, readSeatingWith, saveSeatingWith } from "./seating";
import { readWeddingPartnersWith } from "./settings";
import { runWeddingWrite } from "./write-guard";
import { COUPLE_SEATS, brokenRules, type SavedPlan, type SeatRule } from "@/lib/wedding/seating";

/**
 * Contract: the seating plan saves and reads back whole, in order, through
 * the guard; only this wedding's guests and the couple can be seated; a save
 * made from an older revision is refused with the latest plan and writes
 * nothing; what only the new Seating knows, a turned table and a free chair,
 * survives a save; and a wedding of 150 dinner guests saves, reads and checks
 * its rules quickly.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/seating.contract.test.ts
 */

const P1 = "p-0000000000000000000021";
const P2 = "p-0000000000000000000022";
const now = Math.floor(Date.now() / 1000);

async function seeded(guestCount: number) {
  const local = await freshFileDb();
  after(() => local.cleanup());
  const { db } = local;
  await db.insert(users).values([
    { id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" },
    { id: "finn", clerkId: "finn", handle: "finn", name: "Finn Doyle", email: "finn@example.test", initials: "FD", color: "fixture" },
    { id: "aoife", clerkId: "aoife", handle: "aoife", name: "Aoife Kelly", email: "aoife@example.test", initials: "AK", color: "fixture" },
  ]);
  await db.insert(workspaces).values([
    { id: P1, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding" },
    { id: P2, slug: "aoife", name: "Aoife’s wedding", ownerUserId: "aoife", activeDomain: "wedding" },
  ]);
  await db.insert(workspaceMembers).values([
    { workspaceId: P1, userId: "mara", role: "owner" },
    { workspaceId: P1, userId: "finn", role: "member" },
    { workspaceId: P2, userId: "aoife", role: "owner" },
  ]);
  const households = Array.from({ length: Math.ceil(guestCount / 3) }, (_, i) => ({ id: `wh-${i}`, workspaceId: P1, name: `Household ${i}`, createdBy: "mara", createdAt: now, updatedAt: now }));
  await db.insert(weddingHouseholds).values([...households, { id: "wh-other", workspaceId: P2, name: "Tolan household", createdBy: "aoife", createdAt: now, updatedAt: now }]);
  const guests = Array.from({ length: guestCount }, (_, i) => ({ id: `wg-${i}`, workspaceId: P1, householdId: `wh-${Math.floor(i / 3)}`, firstName: `Guest${i}`, lastName: "Invented", rsvp: "attending", createdAt: now, updatedAt: now }));
  for (let i = 0; i < guests.length; i += 100) await db.insert(weddingGuests).values(guests.slice(i, i + 100));
  await db.insert(weddingGuests).values({ id: "wg-other", workspaceId: P2, householdId: "wh-other", firstName: "Ríona", lastName: "Tolan", createdAt: now, updatedAt: now });
  return { db, guestIds: guests.map((g) => g.id) };
}

function planFor(guestIds: readonly string[], perTable: number, rules: readonly SeatRule[] = []): SavedPlan {
  const people = [...COUPLE_SEATS, ...guestIds];
  const count = Math.ceil(people.length / perTable);
  const tables = Array.from({ length: count }, (_, i) => ({
    id: `t${i + 1}`, number: i + 1, name: i === 0 ? "Top table" : `Table ${i + 1}`, shape: i === 0 ? "long" as const : "round" as const,
    places: perTable, x: (i % 5 + 0.5) / 5, y: (Math.floor(i / 5) + 0.5) / Math.ceil(count / 5), oneSide: i === 0,
  }));
  const at: Record<string, string[]> = {};
  tables.forEach((t, i) => { at[t.id] = people.slice(i * perTable, (i + 1) * perTable); });
  return { tables, at, rules };
}

type Db = Awaited<ReturnType<typeof seeded>>["db"];

/** Saves from the revision given, or from the latest one the database holds. */
const save = async (db: Db, actor: string, project: string, plan: SavedPlan, expectedRevision?: number) => {
  const from = expectedRevision ?? (await readSeatingStateWith(db, project)).revision;
  return runWeddingWrite(db, actor, project, async (ws, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return saveSeatingWith(tx, { workspaceId: ws, memberIds: new Set(partners.map((p) => p.id)), actorUserId: actor }, plan, from);
  });
};

test("a plan saves and reads back whole, in order, and a second save replaces it", async () => {
  const { db, guestIds } = await seeded(12);
  const rules: SeatRule[] = [{ id: "r1", kind: "apart", a: "wg-0", b: "wg-5" }, { id: "r2", kind: "together", a: "wg-1", b: "wg-11" }];
  const plan = planFor(guestIds, 7, rules);
  const saved = await save(db, "finn", P1, plan);
  assert.deepEqual(saved, { ok: true, value: { saved: true, revision: 1, tables: 2, seats: 14, rules: 2 } });
  const read = await readSeatingWith(db, P1);
  assert.deepEqual(read.tables.map((t) => t.id), ["t1", "t2"]);
  assert.deepEqual(read.at, plan.at, "every seat, in order around its table");
  assert.equal(read.tables[0]!.oneSide, true);
  assert.deepEqual(read.rules.map((r) => [r.kind, r.a, r.b]), [["apart", "wg-0", "wg-5"], ["together", "wg-1", "wg-11"]]);

  const smaller = planFor(guestIds.slice(0, 4), 10);
  assert.ok((await save(db, "mara", P1, smaller)).ok);
  const again = await readSeatingWith(db, P1);
  assert.equal(again.tables.length, 1);
  assert.equal(again.rules.length, 0);
  assert.deepEqual(await readSeatingWith(db, P2), { tables: [], at: {}, rules: [] }, "another wedding is untouched");
});

test("both of the couple are saved when only one has an account, and a window left open still saves the old way", async () => {
  const { db } = await seeded(3);
  const alone = planFor(["wg-other"], 10);
  assert.ok((await save(db, "aoife", P2, alone)).ok, "Aoife is planning on her own");
  assert.deepEqual((await readSeatingWith(db, P2)).at, { t1: ["couple-1", "couple-2", "wg-other"] });
  assert.ok((await save(db, "aoife", P2, { ...alone, at: { t1: ["couple:aoife", "wg-other"] } })).ok);
  assert.deepEqual((await readSeatingWith(db, P2)).at, { t1: ["couple:aoife", "wg-other"] });
});

test("only this wedding's guests and the couple can be seated, and a stranger can't save", async () => {
  const { db, guestIds } = await seeded(6);
  const foreign = planFor([...guestIds, "wg-other"], 10);
  const refused = await save(db, "mara", P1, foreign);
  assert.equal(refused.ok ? null : refused.reason, "invalid");
  const notMember = planFor(guestIds, 10);
  (notMember.at as Record<string, string[]>).t1![0] = "couple:aoife";
  assert.equal((await save(db, "mara", P1, notMember)).ok, false);
  const twice = planFor(guestIds, 10);
  (twice.at as Record<string, string[]>).t1!.push("wg-0");
  assert.equal((await save(db, "mara", P1, twice)).ok, false, "someone seated twice is refused");
  assert.equal((await save(db, "aoife", P1, planFor(guestIds, 10))).ok, false, "a stranger can't save");
  assert.equal((await save(db, "mara", P1, planFor(guestIds, 10, [{ id: "x", kind: "apart", a: "wg-0", b: "wg-other" }]))).ok, false, "a rule naming another wedding's guest is refused");
  assert.equal((await readSeatingWith(db, P1)).tables.length, 0, "nothing from a refused save was kept");
});

test("a save made from an older revision is refused, writes nothing and gets the latest plan back", async () => {
  const { db, guestIds } = await seeded(9);
  const opened = await readSeatingStateWith(db, P1);
  assert.deepEqual(opened, { plan: { tables: [], at: {}, rules: [] }, revision: 0, by: null }, "a wedding that never saved a plan is revision 0");

  // Both partners open the plan at revision 0. Finn saves first.
  const finns = planFor(guestIds, 5);
  const first = await save(db, "finn", P1, finns, 0);
  assert.ok(first.ok && first.value.saved && first.value.revision === 1);

  // Mara's save was made from revision 0 too, so it is refused.
  const maras = planFor(guestIds.slice(0, 3), 10, [{ id: "r1", kind: "apart", a: "wg-0", b: "wg-1" }]);
  const stale = await save(db, "mara", P1, maras, 0);
  assert.ok(stale.ok, "a stale save is an answer, not a failure");
  assert.equal(stale.value.saved, false);
  if (stale.value.saved) return;
  assert.equal(stale.value.latest.revision, 1);
  assert.equal(stale.value.latest.by, "finn", "the answer says who saved first");
  assert.deepEqual(stale.value.latest.plan.at, finns.at, "the answer carries Finn's plan");

  const after = await readSeatingStateWith(db, P1);
  assert.deepEqual(after.plan.at, finns.at, "Mara's stale save wrote nothing");
  assert.equal(after.plan.rules.length, 0);
  assert.equal(after.revision, 1);

  // Mara's Undo saves her change again, now from revision 1, and it lands.
  const again = await save(db, "mara", P1, maras, stale.value.latest.revision);
  assert.ok(again.ok && again.value.saved && again.value.revision === 2);
  const landed = await readSeatingStateWith(db, P1);
  assert.deepEqual(landed.plan.at, maras.at);
  assert.equal(landed.by, "mara");

  // A save with no revision at all (a screen from before this change) is refused, never written blind.
  const blind = await save(db, "finn", P1, finns, Number.NaN);
  assert.ok(blind.ok && !blind.value.saved);
  assert.equal((await readSeatingStateWith(db, P1)).revision, 2);
  assert.equal((await readSeatingStateWith(db, P2)).revision, 0, "another wedding's revision is untouched");
});

test("a save leaves turned tables turned and free chairs free, and only whoever is new at a table gets another one", async () => {
  const { db } = await seeded(9);
  const table = (n: number) => ({ id: `t${n}`, number: n, name: `Table ${n}`, shape: "long" as const, places: 6, x: n / 4, y: 0.5, oneSide: false });
  const plan: SavedPlan = { tables: [table(1), table(2)], at: { t1: ["couple-1", "couple-2", "wg-0", "wg-1"], t2: ["wg-2", "wg-3", "wg-4"] }, rules: [] };
  assert.ok((await save(db, "mara", P1, plan)).ok);
  // Mara turns the second table on her computer, and leaves chairs free between two families.
  const turned = JSON.stringify({ rot: 90 });
  await db.update(weddingTables).set({ more: turned }).where(eq(weddingTables.id, `${P1}~t2`));
  const sit = (person: string, position: number) => db.update(weddingSeats).set({ position }).where(and(eq(weddingSeats.workspaceId, P1), eq(weddingSeats.personId, person)));
  await sit("wg-1", 5);
  await sit("wg-3", 2);
  await sit("wg-4", 3);
  const chairs = async () => {
    const at: Record<string, (string | null)[]> = { t1: Array(6).fill(null), t2: Array(6).fill(null) };
    for (const seat of await db.select().from(weddingSeats)) at[seat.tableId.split("~")[1]!]![seat.position] = seat.personId;
    return at;
  };
  const before = await chairs();
  assert.deepEqual(before.t2, ["wg-2", null, "wg-3", "wg-4", null, null]);

  /** What the screen does: it opens the plan, changes the people at one table, and saves all of it. */
  const change = async (at: (now: SavedPlan["at"]) => Record<string, readonly string[]>) => {
    const { plan: now, revision } = await readSeatingStateWith(db, P1);
    const next = { ...now, at: { ...now.at, ...at(now.at) } };
    const saved = await save(db, "finn", P1, next, revision);
    assert.ok(saved.ok && saved.value.saved);
    assert.equal((await db.select().from(weddingTables).where(eq(weddingTables.id, `${P1}~t2`)))[0]!.more, turned);
    assert.deepEqual((await readSeatingWith(db, P1)).at, next.at, "opened again, everybody sits in the order they had on the screen");
    return chairs();
  };
  // Finn takes one guest off the first table on his phone.
  assert.deepEqual(await change((at) => ({ t1: at.t1!.filter((p) => p !== "wg-0") })), { t1: ["couple-1", "couple-2", null, null, null, "wg-1"], t2: before.t2 });
  // Three more sit down at the second one, behind everybody else, and the table is full: they come after the others, as on the screen.
  assert.deepEqual((await change((at) => ({ t2: [...at.t2!, "wg-0", "wg-5", "wg-6"] }))).t2, ["wg-2", "wg-3", "wg-4", "wg-0", "wg-5", "wg-6"]);
  assert.deepEqual((await change((at) => ({ t2: at.t2!.filter((p) => !["wg-0", "wg-6"].includes(p)) }))).t2, ["wg-2", "wg-3", "wg-4", null, "wg-5", null]);
  // Moved to another place at the table, by dragging: the same chairs in the new order.
  const moved = await change((at) => ({ t2: ["wg-5", ...at.t2!.filter((p) => p !== "wg-5")] }));
  assert.deepEqual(moved.t2, ["wg-5", "wg-2", "wg-3", null, "wg-4", null]);
  // Two places fewer: the chair at the end is gone, and everybody finds one in the same order.
  const { plan: now, revision } = await readSeatingStateWith(db, P1);
  assert.ok((await save(db, "mara", P1, { ...now, tables: now.tables.map((t) => (t.id === "t2" ? { ...t, places: 4 } : t)) }, revision)).ok);
  assert.deepEqual((await chairs()).t2, ["wg-5", "wg-2", "wg-3", "wg-4", null, null]);
});

test("150 dinner guests: save, read and the rule check stay quick", async () => {
  const { db, guestIds } = await seeded(150);
  const rules: SeatRule[] = Array.from({ length: 75 }, (_, i) => ({ id: `r${i}`, kind: i % 2 ? "together" : "apart", a: guestIds[i]!, b: guestIds[149 - i]! }));
  const plan = planFor(guestIds, 10, rules);
  assert.equal(plan.tables.length, 16);
  let started = performance.now();
  const saved = await save(db, "mara", P1, plan);
  const saveMs = performance.now() - started;
  assert.deepEqual(saved, { ok: true, value: { saved: true, revision: 1, tables: 16, seats: 152, rules: 75 } });
  started = performance.now();
  const read = await readSeatingWith(db, P1);
  const readMs = performance.now() - started;
  assert.equal(Object.values(read.at).flat().length, 152);
  started = performance.now();
  const seats = new Map(Object.entries(read.at).flatMap(([t, ids]) => ids.map((id) => [id, t] as const)));
  for (let i = 0; i < 100; i++) brokenRules(read.rules, seats);
  const checkMs = (performance.now() - started) / 100;
  console.log(`150 guests: save ${saveMs.toFixed(0)} ms, read ${readMs.toFixed(0)} ms, rule check ${checkMs.toFixed(3)} ms`);
  assert.ok(saveMs < 2000, `save took ${saveMs} ms`);
  assert.ok(readMs < 1000, `read took ${readMs} ms`);
  assert.ok(checkMs < 5, `rule check took ${checkMs} ms`);
});
