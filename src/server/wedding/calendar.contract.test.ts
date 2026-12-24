import assert from "node:assert/strict";
import { after, test } from "node:test";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingCosts, weddingPayments, workspaceMembers, workspaces } from "../db/schema";
import { calendarEntries, readCalendarEntriesWith } from "./calendar";
import { figuresOf, type WeddingFigures } from "./figures";
import { example } from "./tools/example.testkit";

/**
 * Contract: what a wedding has on the Calendar is its own days and its
 * payments, read-only, and only for someone who can open the wedding. Real
 * schema, as a member and as a stranger.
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

test("a member sees the wedding, and each unpaid, dated payment on its day, linked to its cost in Money", async () => {
  const { db } = await seeded();
  const entries = await readCalendarEntriesWith(db, "ronan", P1);
  assert.deepEqual(entries, [
    { id: "wedding", kind: "wedding", date: "2027-06-12", title: "Your wedding", aside: "", page: "/guests" },
    { id: "pay-band", kind: "payment", date: "2027-02-10", title: "Band, deposit", aside: "€500", page: "/money?cost=c-band" },
    { id: "pay-balance", kind: "payment", date: "2027-05-01", title: "Venue hire, the rest", aside: "€4,000", page: "/money?cost=c-venue" },
  ]);
});

test("the wedding's own days stand there until they are done with", () => {
  const f = figuresOf(example("mara")), nobody = { dinner: 0, evening: 0, only: null };
  const days = (x: WeddingFigures) => calendarEntries(x).filter((e) => e.kind !== "payment");
  const titles = (x: Partial<WeddingFigures>) => days({ ...f, ...x }).map((e) => e.title);
  assert.deepEqual(days(f).map(({ date, title, aside, page }) => [date, title, aside, page]), [
    ["2026-10-03", "Your wedding", "The Orchard", "/guests"],
    ["2026-08-14", "Replies due", "", "/guests"],
    ["2026-09-19", "The Orchard needs your numbers", "", "/guests"],
  ]);
  assert.deepEqual(titles({ guests: { ...f.guests, waiting: nobody, notInvited: nobody } }), ["Your wedding", "The Orchard needs your numbers"], "everybody has replied");
  assert.deepEqual(titles({ venue: { ...f.venue, knows: true } }), ["Your wedding", "Replies due"], "the venue has the number");
  assert.deepEqual(titles({ place: "" }), ["Your wedding", "Replies due", "Your venue needs your numbers"]);
  assert.deepEqual(titles({ today: f.day! }), ["Your wedding"], "on the day");
  assert.deepEqual(titles({ day: null }), ["Replies due", "The Orchard needs your numbers"], "no date yet");
});

test("a stranger, a malformed id and a Project that is not a wedding see nothing", async () => {
  const { db } = await seeded();
  assert.deepEqual(await readCalendarEntriesWith(db, "tess", P1), [], "not a member of this wedding");
  assert.deepEqual(await readCalendarEntriesWith(db, "nell", P2), [], "another couple's wedding");
  assert.deepEqual(await readCalendarEntriesWith(db, "nell", "not-a-project"), []);
  assert.deepEqual(await readCalendarEntriesWith(db, "nell", P3), [], "not a wedding");
  // Tess sees only her own.
  assert.deepEqual((await readCalendarEntriesWith(db, "tess", P2)).map((e) => e.id), ["pay-tess"]);
});
