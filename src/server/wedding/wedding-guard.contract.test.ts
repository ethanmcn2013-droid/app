import assert from "node:assert/strict";
import { test } from "node:test";
import { and, eq } from "drizzle-orm";
import { after } from "node:test";
import { freshFileDb } from "../db/memory-test-db";
import { projectDriveOperations, users, weddingGuests, weddingHouseholds, weddingPayments, weddingSettings, workspaceMembers, workspaces } from "../db/schema";
import { WEDDING_BEING_DELETED, runWeddingWrite } from "./write-guard";
import { applyGuestOpsWith } from "./guest-sync";
import { readGuestListWith } from "./guests";
import { readWeddingPartnersWith, readWeddingSettingsWith, saveWeddingSettingsWith } from "./settings";
import { applyMoneyOpsWith, readMoneyWith } from "./money";
import { diffMoney, newMoneyId, type MoneyState } from "@/lib/wedding/money-sync";
import type { Cost } from "@/lib/wedding/suite-demo";
import { diffGuestLists, newGuestId, newHouseholdId, type SyncHousehold } from "@/lib/wedding/guest-sync";
import type { Household } from "@/lib/wedding/guests";

/**
 * Contract: every wedding write goes through `runWeddingWrite`, which is
 * called here directly, against the real schema, as a member and as a
 * stranger. A file database, because libSQL drops a :memory: one after a
 * transaction.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/wedding-guard.contract.test.ts
 */

const P1 = "p-0000000000000000000001";
const P2 = "p-0000000000000000000002";
const P3 = "p-0000000000000000000003";

async function seeded() {
  const local = await freshFileDb();
  after(() => local.cleanup());
  await local.db.insert(users).values([
    { id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" },
    { id: "finn", clerkId: "finn", handle: "finn", name: "Finn Doyle", email: "finn@example.test", initials: "FD", color: "fixture" },
    { id: "aoife", clerkId: "aoife", handle: "aoife", name: "Aoife Kelly", email: "aoife@example.test", initials: "AK", color: "fixture" },
  ]);
  await local.db.insert(workspaces).values([
    { id: P1, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", primaryDate: "2027-06-12" },
    { id: P2, slug: "aoife-wedding", name: "Aoife’s wedding", ownerUserId: "aoife", activeDomain: "wedding" },
    { id: P3, slug: "launch", name: "Launch", ownerUserId: "mara" },
  ]);
  await local.db.insert(workspaceMembers).values([
    { workspaceId: P1, userId: "mara", role: "owner" },
    { workspaceId: P1, userId: "finn", role: "member" },
    { workspaceId: P2, userId: "aoife", role: "owner" },
    { workspaceId: P3, userId: "mara", role: "owner" },
  ]);
  return local;
}

const household = (name: string, firsts: string[]): SyncHousehold => {
  const id = newHouseholdId();
  return {
    id, name, email: null, phone: null, address: null, groupLabel: null, invitedTo: "day", invitation: "not_sent", notes: null,
    guests: firsts.map((firstName) => ({ id: newGuestId(), householdId: id, firstName, lastName: "Byrne", rsvp: "awaiting", meal: "not_provided", dietary: null, isChild: false, plusOneOf: null })),
  };
};

async function sync(database: Parameters<typeof runWeddingWrite>[0], actor: string, project: string, before: readonly SyncHousehold[], after: readonly SyncHousehold[]) {
  return runWeddingWrite(database, actor, project, async (ws, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return applyGuestOpsWith(tx, { workspaceId: ws, actorUserId: actor, memberIds: new Set(partners.map((p) => p.id)) }, diffGuestLists(before, after));
  });
}

test("a member saves a change and its Undo through the guard", async () => {
  const { db } = await seeded();
  const byrnes = household("Byrne household", ["Aoife", "Ciarán"]);
  assert.deepEqual(await sync(db, "finn", P1, [], [byrnes]), { ok: true, value: { applied: 1 } });
  let read = await readGuestListWith(db, P1);
  assert.equal(read.households.length, 1);
  assert.equal(read.households[0]!.guests.length, 2);
  assert.equal(read.households[0]!.meta!.linkMadeAt, null, "no reply link until the couple makes one");

  const replied: SyncHousehold = { ...byrnes, guests: byrnes.guests.map((g) => ({ ...g, rsvp: "attending", dietary: "No nuts" })), sync: { lookingAfter: "mara", lastReminder: null, replyVia: "finn" } };
  assert.equal((await sync(db, "finn", P1, [byrnes], [replied])).ok, true);
  read = await readGuestListWith(db, P1);
  assert.deepEqual(read.households[0]!.guests.map((g) => [g.rsvp, g.dietary]), [["attending", "No nuts"], ["attending", "No nuts"]]);
  assert.equal(read.households[0]!.meta!.lookingAfter, "mara");
  assert.equal(read.households[0]!.meta!.replyVia, "finn");

  // Undo is the same diff the other way.
  assert.equal((await sync(db, "finn", P1, [replied], [byrnes])).ok, true);
  read = await readGuestListWith(db, P1);
  assert.deepEqual(read.households[0]!.guests.map((g) => g.rsvp), ["awaiting", "awaiting"]);

  // Delete, then Undo brings the same household back with the same ids.
  assert.equal((await sync(db, "mara", P1, [byrnes], [])).ok, true);
  assert.equal((await readGuestListWith(db, P1)).households.length, 0);
  assert.equal((await sync(db, "mara", P1, [], [byrnes])).ok, true);
  assert.deepEqual((await readGuestListWith(db, P1)).households[0]!.guests.map((g) => g.id), byrnes.guests.map((g) => g.id));
});

test("a stranger is refused and nothing is written", async () => {
  const { db } = await seeded();
  const result = await sync(db, "aoife", P1, [], [household("Kelly household", ["Aoife"])]);
  assert.deepEqual(result, { ok: false, reason: "not-found", message: "This wedding isn’t available." });
  assert.equal((await db.select().from(weddingHouseholds)).length, 0);
  const settings = await runWeddingWrite(db, "aoife", P1, (ws, tx) => saveWeddingSettingsWith(tx, ws, { dinnerPlaces: 120 }));
  assert.equal(settings.ok, false);
  assert.equal((await db.select().from(weddingSettings)).length, 0);
});

test("a completed wedding goes on for those who plan it, and for nobody else; archived or being deleted, it is shut for them too", async () => {
  const { db } = await seeded();
  const set = (values: Partial<typeof workspaces.$inferInsert>) => db.update(workspaces).set(values).where(eq(workspaces.id, P1));
  const adds = (who: string) => sync(db, who, P1, [], [household("Byrne household", ["Aoife"])]);
  const families = async () => (await db.select().from(weddingHouseholds)).length;
  await set({ completedAt: new Date() });
  assert.deepEqual([(await adds("mara")).ok, (await adds("finn")).ok, await families()], [true, true, 2]);

  assert.equal((await adds("aoife")).ok, false);
  await db.delete(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, P1), eq(workspaceMembers.userId, "finn")));
  assert.equal((await adds("finn")).ok, false, "he was taken out of the planning");
  await set({ archivedAt: new Date() });
  assert.equal((await adds("mara")).ok, false);
  await set({ archivedAt: null });
  await db.insert(projectDriveOperations).values({ id: "op-1", workspaceId: P1, operationKind: "project_delete", status: "pending", dedupeKey: "a".repeat(64) });
  assert.deepEqual(await adds("mara"), { ok: false, reason: "not-found", message: WEDDING_BEING_DELETED });
  assert.equal(await families(), 2);
});

test("a Project that is not a wedding, or a malformed id, is refused", async () => {
  const { db } = await seeded();
  assert.equal((await sync(db, "mara", P3, [], [household("Byrne household", ["Aoife"])])).ok, false);
  assert.equal((await sync(db, "mara", "not-a-project", [], [household("Byrne household", ["Aoife"])])).ok, false);
  assert.equal((await db.select().from(weddingHouseholds)).length, 0);
});

test("an id from another wedding matches nothing and the whole batch rolls back", async () => {
  const { db } = await seeded();
  const theirs = household("Kelly household", ["Aoife"]);
  assert.equal((await sync(db, "aoife", P2, [], [theirs])).ok, true);
  const mine = household("Byrne household", ["Ciarán"]);
  // Mara adds her own household and, in the same batch, tries to change Aoife's guest.
  const forged: Household = { ...theirs, guests: theirs.guests.map((g) => ({ ...g, rsvp: "not_attending" })) };
  const result = await sync(db, "mara", P1, [theirs], [mine, forged]);
  assert.equal(result.ok, false);
  const aoifes = await db.select().from(weddingGuests).where(eq(weddingGuests.workspaceId, P2));
  assert.equal(aoifes[0]!.rsvp, "awaiting");
  assert.equal((await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, P1))).length, 0);
});

test("only a member can look after a household; a device id must have the UUID shape", async () => {
  const { db } = await seeded();
  const h = household("Byrne household", ["Aoife"]);
  assert.equal((await sync(db, "mara", P1, [], [{ ...h, sync: { lookingAfter: "aoife", lastReminder: null, replyVia: null } }])).ok, false);
  const bad = { ...h, id: "wh-1" };
  assert.equal((await sync(db, "mara", P1, [], [bad])).ok, false);
  assert.equal((await db.select().from(weddingHouseholds)).length, 0);
});

test("settings save per field, euro by default, meal choices off by default", async () => {
  const { db } = await seeded();
  assert.deepEqual(await readWeddingSettingsWith(db, P1), {
    currency: "EUR", mealsOn: false, dinnerPlaces: null, replyBy: null, venue: null, place: null, ceremonyTime: null, eveningTime: null, budgetCents: null,
  });
  const saved = await runWeddingWrite(db, "finn", P1, (ws, tx) => saveWeddingSettingsWith(tx, ws, { dinnerPlaces: 120, venue: "The Orchard" }));
  assert.equal(saved.ok, true);
  const again = await runWeddingWrite(db, "mara", P1, (ws, tx) => saveWeddingSettingsWith(tx, ws, { mealsOn: true }));
  assert.equal(again.ok, true);
  const read = await readWeddingSettingsWith(db, P1);
  assert.equal(read.dinnerPlaces, 120);
  assert.equal(read.venue, "The Orchard");
  assert.equal(read.mealsOn, true);
  // The currency has one way in, the owner's choice in Settings: sent here, it is ignored.
  await runWeddingWrite(db, "finn", P1, (ws, tx) => saveWeddingSettingsWith(tx, ws, { currency: "GBP" } as never));
  assert.equal((await readWeddingSettingsWith(db, P1)).currency, "EUR");
});

test("every write raises the wedding's revision, by which an open page of the new tools hears of it; one that is refused doesn't", async () => {
  const { db } = await seeded();
  const revision = async () => (await db.select({ is: weddingSettings.revision }).from(weddingSettings).where(eq(weddingSettings.workspaceId, P1)))[0]?.is ?? 0;
  assert.equal(await revision(), 0);
  const kelly = household("Kelly household", ["Saoirse"]);
  assert.equal((await sync(db, "mara", P1, [], [kelly])).ok, true);
  assert.equal(await revision(), 1);
  assert.equal((await money(db, "finn", P1, EMPTY, { ...EMPTY, budget: 20_000 })).ok, true);
  assert.equal(await revision(), 2);
  assert.equal((await money(db, "aoife", P1, EMPTY, { ...EMPTY, budget: 1 })).ok, false);
  assert.equal((await money(db, "mara", P1, EMPTY, { ...EMPTY, budget: -1 })).ok, false);
  assert.equal(await revision(), 2);
  assert.equal((await readWeddingSettingsWith(db, P1)).budgetCents, 2_000_000, "and nothing else in the settings changes with it");
});

test("the partners are the Project's own members, owner first, first names only", async () => {
  const { db } = await seeded();
  assert.deepEqual(await readWeddingPartnersWith(db, P1), [
    { id: "mara", name: "Mara", initial: "M" },
    { id: "finn", name: "Finn", initial: "F" },
  ]);
});

async function money(database: Parameters<typeof runWeddingWrite>[0], actor: string, project: string, before: MoneyState, after: MoneyState) {
  return runWeddingWrite(database, actor, project, async (ws, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return applyMoneyOpsWith(tx, { workspaceId: ws, memberIds: new Set(partners.map((p) => p.id)) }, diffMoney(before, after));
  });
}

const EMPTY: MoneyState = { budget: null, costs: [], sources: [] };
const venue = (): Cost => ({
  id: newMoneyId("wc"), name: "Venue hire", category: "Venue and food", state: "booked", amount: 4500, supplier: "The Orchard",
  phone: null, email: "events@theorchard.example", lookingAfter: "mara", hours: null, note: null, quotes: [], perPerson: null,
  payments: [{ id: newMoneyId("wp"), label: "Deposit", amount: 1500, due: "2027-03-12", paid: null, recordedBy: null }],
});

test("a member saves a budget, a cost with its payment, and who's paying; Undo reverses it", async () => {
  const { db } = await seeded();
  const cost = venue();
  const aside: Cost = { ...venue(), name: "Set aside for surprises", state: "set_aside", amount: 1000, supplier: null, email: null, payments: [] };
  const after: MoneyState = { budget: 24500.5, costs: [cost, aside], sources: [{ id: newMoneyId("ws"), name: "Our savings", promised: 17500, arrived: 9000, arrives: null, covers: null, coversCost: null }] };
  assert.equal((await money(db, "finn", P1, EMPTY, after)).ok, true);
  const read = await readMoneyWith(db, P1);
  assert.equal(read.budget, 24500.5);
  assert.deepEqual(read.costs.map((c) => [c.name, c.state, c.amount]), [["Venue hire", "booked", 4500], ["Set aside for surprises", "set_aside", 1000]]);
  assert.equal(read.costs[0]!.payments[0]!.amount, 1500);
  assert.equal(read.sources[0]!.arrived, 9000);

  const paid: MoneyState = { ...read, costs: read.costs.map((c, i) => (i ? c : { ...c, payments: c.payments.map((p) => ({ ...p, paid: "2027-03-01", recordedBy: "finn" })) })) };
  assert.equal((await money(db, "finn", P1, read, paid)).ok, true);
  assert.equal((await readMoneyWith(db, P1)).costs[0]!.payments[0]!.paid, "2027-03-01");
  assert.equal((await money(db, "finn", P1, paid, read)).ok, true);
  assert.equal((await readMoneyWith(db, P1)).costs[0]!.payments[0]!.paid, null);

  // Deleting a cost takes its payments with it, and its Undo brings both back.
  const without: MoneyState = { ...read, costs: read.costs.slice(1) };
  assert.equal((await money(db, "mara", P1, read, without)).ok, true);
  assert.equal((await readMoneyWith(db, P1)).costs.length, 1);
  assert.equal((await money(db, "mara", P1, without, read)).ok, true);
  assert.equal((await readMoneyWith(db, P1)).costs[0]!.payments.length, 1);
});

test("what is left of a price, as the new Money keeps it, does no harm here: out of sight without a day, and with one it can be paid", async () => {
  const { db } = await seeded();
  const cost = venue();
  const bought: MoneyState = { ...EMPTY, costs: [cost] };
  assert.equal((await money(db, "mara", P1, EMPTY, bought)).ok, true);
  // €1,500 of the €4,500 has a day. The new Money has a payment for the rest, named after the cost.
  const id = `${cost.id}-s0`;
  const more = JSON.stringify({ rest: 300_000 });
  await db.insert(weddingPayments).values({ id, workspaceId: P1, costId: cost.id, label: "Last payment", amountCents: 300_000, sortOrder: 1, createdAt: 1, updatedAt: 1, more });
  const rest = async () => (await db.select().from(weddingPayments).where(eq(weddingPayments.id, id)))[0]!;

  // Every payment on this screen has a day to write: one without would take the whole page down.
  const read = await readMoneyWith(db, P1);
  assert.deepEqual(read.costs[0]!.payments.map((p) => [p.label, p.due]), [["Deposit", "2027-03-12"]]);
  const renamed: MoneyState = { ...read, costs: read.costs.map((c) => ({ ...c, name: "The Orchard", payments: c.payments.map((p) => ({ ...p, label: "First payment" })) })) };
  assert.equal((await money(db, "finn", P1, read, renamed)).ok, true);
  assert.deepEqual([(await rest()).amountCents, (await rest()).more], [300_000, more], "a change to its cost leaves it as it is");

  await db.update(weddingPayments).set({ due: "2027-05-20" }).where(eq(weddingPayments.id, id));
  const dated = await readMoneyWith(db, P1);
  assert.deepEqual(dated.costs[0]!.payments.map((p) => p.due), ["2027-03-12", "2027-05-20"]);
  const paid: MoneyState = { ...dated, costs: dated.costs.map((c) => ({ ...c, payments: c.payments.map((p) => (p.id === id ? { ...p, paid: "2027-05-01", recordedBy: "finn" } : p)) })) };
  assert.deepEqual(await money(db, "finn", P1, dated, paid), { ok: true, value: { applied: 1 } });
  assert.equal((await rest()).paid, "2027-05-01");
  // Paid without ever having had a day, as the new Money can have it: here its day is the one it was paid on, also once it is marked as not paid.
  await db.update(weddingPayments).set({ due: null }).where(eq(weddingPayments.id, id));
  const settled = await readMoneyWith(db, P1);
  assert.deepEqual(settled.costs[0]!.payments.map((p) => [p.due, p.paid]), [["2027-03-12", null], ["2027-05-01", "2027-05-01"]]);
  const open: MoneyState = { ...settled, costs: settled.costs.map((c) => ({ ...c, payments: c.payments.map((p) => (p.id === id ? { ...p, paid: null, recordedBy: null } : p)) })) };
  assert.equal((await money(db, "mara", P1, settled, open)).ok, true);
  assert.deepEqual([(await rest()).due, (await rest()).paid], ["2027-05-01", null]);
  // Its name says which cost it is for, and nothing else may be called so.
  const odd: MoneyState = { ...dated, costs: dated.costs.map((c) => ({ ...c, payments: [...c.payments, { ...c.payments[0]!, id: `${cost.id}-s` }] })) };
  assert.equal((await money(db, "finn", P1, dated, odd)).ok, false);
});

test("a stranger cannot write money, and another wedding's cost cannot be changed", async () => {
  const { db } = await seeded();
  assert.equal((await money(db, "aoife", P1, EMPTY, { ...EMPTY, budget: 10 })).ok, false);
  assert.equal((await readMoneyWith(db, P1)).budget, null);
  const theirs = { ...venue(), lookingAfter: "aoife" };
  assert.equal((await money(db, "aoife", P2, EMPTY, { ...EMPTY, costs: [theirs] })).ok, true);
  // Mara forges Aoife's cost id into her own wedding.
  const forged: MoneyState = { ...EMPTY, costs: [{ ...theirs, lookingAfter: null, amount: 1 }] };
  assert.equal((await money(db, "mara", P1, { ...EMPTY, costs: [theirs] }, forged)).ok, false);
  assert.equal((await readMoneyWith(db, P2)).costs[0]!.amount, 4500);
  assert.equal((await readMoneyWith(db, P1)).costs.length, 0);
});

test("money refuses negative amounts, bad dates and people who are not planning", async () => {
  const { db } = await seeded();
  assert.equal((await money(db, "mara", P1, EMPTY, { ...EMPTY, costs: [{ ...venue(), amount: -5 }] })).ok, false);
  assert.equal((await money(db, "mara", P1, EMPTY, { ...EMPTY, costs: [{ ...venue(), lookingAfter: "aoife" }] })).ok, false);
  const badDate = venue();
  assert.equal((await money(db, "mara", P1, EMPTY, { ...EMPTY, costs: [{ ...badDate, payments: [{ ...badDate.payments[0]!, due: "soon" }] }] })).ok, false);
  assert.equal((await readMoneyWith(db, P1)).costs.length, 0);
});
