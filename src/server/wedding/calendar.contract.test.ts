import assert from "node:assert/strict";
import { after, test } from "node:test";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingCosts, weddingPayments, workspaceMembers, workspaces } from "../db/schema";
import { readCalendarPaymentsWith } from "./calendar";

/**
 * Contract: the Calendar's payment entries are derived from the payments,
 * read-only, and only for someone who can open the wedding. Real schema, as
 * a member and as a stranger.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/calendar.contract.test.ts
 */

const P1 = "p-0000000000000000000011";
const P2 = "p-0000000000000000000012";
const P3 = "p-0000000000000000000013";
const NOW = 1_766_000_000;

async function seeded() {
  const local = await freshFileDb();
  after(() => local.cleanup());
  await local.db.insert(users).values([
    { id: "nell", clerkId: "nell", handle: "nell", name: "Nell Quinn", email: "nell@example.test", initials: "NQ", color: "fixture" },
    { id: "ronan", clerkId: "ronan", handle: "ronan", name: "Ronan Hale", email: "ronan@example.test", initials: "RH", color: "fixture" },
    { id: "tess", clerkId: "tess", handle: "tess", name: "Tess Corr", email: "tess@example.test", initials: "TC", color: "fixture" },
  ]);
  await local.db.insert(workspaces).values([
    { id: P1, slug: "nell-ronan", name: "Nell & Ronan", ownerUserId: "nell", activeDomain: "wedding", primaryDate: "2027-06-12" },
    { id: P2, slug: "tess-wedding", name: "Tess’s wedding", ownerUserId: "tess", activeDomain: "wedding" },
    { id: P3, slug: "launch", name: "Launch", ownerUserId: "nell" },
  ]);
  await local.db.insert(workspaceMembers).values([
    { workspaceId: P1, userId: "nell", role: "owner" },
    { workspaceId: P1, userId: "ronan", role: "member" },
    { workspaceId: P2, userId: "tess", role: "owner" },
    { workspaceId: P3, userId: "nell", role: "owner" },
  ]);
  const cost = (id: string, workspaceId: string, name: string) => ({ id, workspaceId, name, category: "Venue and food", state: "booked", amountCents: 500_000, createdAt: NOW, updatedAt: NOW });
  await local.db.insert(weddingCosts).values([cost("c-venue", P1, "Venue hire"), cost("c-band", P1, "Band"), cost("c-tess", P2, "Tess venue")]);
  const pay = (id: string, workspaceId: string, costId: string, label: string, amountCents: number, due: string | null, paid: string | null = null) =>
    ({ id, workspaceId, costId, label, amountCents, due, paid, createdAt: NOW, updatedAt: NOW });
  await local.db.insert(weddingPayments).values([
    pay("pay-deposit", P1, "c-venue", "Deposit", 100_000, "2027-01-15", "2026-12-01"),
    pay("pay-balance", P1, "c-venue", "Balance", 400_000, "2027-05-01"),
    pay("pay-band", P1, "c-band", "Deposit", 50_000, "2027-02-10"),
    pay("pay-undated", P1, "c-band", "Instalment", 25_000, null),
    pay("pay-tess", P2, "c-tess", "Deposit", 90_000, "2027-03-03"),
  ]);
  return local;
}

test("a member sees each unpaid, dated payment on its day, linked to its cost in Money", async () => {
  const { db } = await seeded();
  const entries = await readCalendarPaymentsWith(db, "ronan", P1);
  assert.deepEqual(entries, [
    { id: "pay-band", date: "2027-02-10", title: "Band, deposit", amount: "€500", href: `/app/wedding/money?workspaceId=${P1}&cost=c-band` },
    { id: "pay-balance", date: "2027-05-01", title: "Venue hire, last payment", amount: "€4,000", href: `/app/wedding/money?workspaceId=${P1}&cost=c-venue` },
  ]);
});

test("a stranger, a malformed id and a Project that is not a wedding see nothing", async () => {
  const { db } = await seeded();
  assert.deepEqual(await readCalendarPaymentsWith(db, "tess", P1), [], "not a member of this wedding");
  assert.deepEqual(await readCalendarPaymentsWith(db, "nell", P2), [], "another couple's wedding");
  assert.deepEqual(await readCalendarPaymentsWith(db, "nell", "not-a-project"), []);
  assert.deepEqual(await readCalendarPaymentsWith(db, "nell", P3), [], "not a wedding");
  // Tess sees only her own.
  assert.deepEqual((await readCalendarPaymentsWith(db, "tess", P2)).map((e) => e.id), ["pay-tess"]);
});
