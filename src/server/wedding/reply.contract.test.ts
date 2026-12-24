import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingCosts, weddingGuests, weddingHouseholds, weddingSettings, workspaceMembers, workspaces } from "../db/schema";
import { generateShareSecret, hashShareToken } from "../share-token";
import { readWeddingPartnersWith } from "./settings";
import { familyByLink } from "./tools/answer";
import { replyLinkWith, turnOffReplyLinkWith } from "./tools/links";
import { runWeddingWrite, type WeddingTx } from "./write-guard";

/**
 * Contract: the reply link as the guest list from before makes it and turns it
 * off, by the same rules as the new tools. "The old one no longer works" is
 * said there after a new one, so it is true of every older one. And what a
 * guest who opens it is told of whose wedding it is.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/reply.contract.test.ts
 */

const P1 = "p-0000000000000000000011";
const P2 = "p-0000000000000000000012";
const now = Math.floor(Date.now() / 1000);

async function seeded() {
  const local = await freshFileDb();
  after(() => local.cleanup());
  const { db } = local;
  await db.insert(users).values([
    { id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" },
    { id: "finn", clerkId: "finn", handle: "finn", name: "Finn Doyle", email: "finn@example.test", initials: "FD", color: "fixture" },
    { id: "aoife", clerkId: "aoife", handle: "aoife", name: "Aoife Kelly", email: "aoife@example.test", initials: "AK", color: "fixture" },
  ]);
  await db.insert(workspaces).values([
    { id: P1, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", primaryDate: "2027-06-12" },
    { id: P2, slug: "aoife-wedding", name: "Aoife’s wedding", ownerUserId: "aoife", activeDomain: "wedding" },
  ]);
  await db.insert(workspaceMembers).values([
    { workspaceId: P1, userId: "mara", role: "owner" },
    { workspaceId: P1, userId: "finn", role: "member" },
    { workspaceId: P2, userId: "aoife", role: "owner" },
  ]);
  await db.insert(weddingSettings).values({ workspaceId: P1, mealsOn: true, venue: "The Orchard", place: "Co. Wicklow", ceremonyTime: "2 o’clock", replyBy: "2027-04-30", budgetCents: 2_450_000, updatedAt: now });
  await db.insert(weddingCosts).values({ id: "wc-venue", workspaceId: P1, name: "Marquee hire", category: "venue", state: "booked", amountCents: 1_200_000, createdAt: now, updatedAt: now });
  const house = (id: string, ws: string, name: string) => ({ id, workspaceId: ws, name, createdBy: "mara", createdAt: now, updatedAt: now });
  await db.insert(weddingHouseholds).values([house("wh-a", P1, "Quinlan household"), house("wh-b", P1, "Ferris household"), house("wh-c", P2, "Tolan household")]);
  const guest = (id: string, ws: string, hh: string, firstName: string | null, lastName: string | null, extra: Partial<typeof weddingGuests.$inferInsert> = {}) =>
    ({ id, workspaceId: ws, householdId: hh, firstName, lastName, createdAt: now, updatedAt: now, ...extra });
  await db.insert(weddingGuests).values([
    guest("wg-a1", P1, "wh-a", "Orla", "Quinlan"),
    guest("wg-a2", P1, "wh-a", null, null, { plusOneOf: "wg-a1" }),
    guest("wg-b1", P1, "wh-b", "Tadhg", "Ferris"),
    guest("wg-c1", P2, "wh-c", "Ríona", "Tolan"),
  ]);
  return { db, a: await make(db, "finn", P1, "wh-a"), c: await make(db, "aoife", P2, "wh-c") };
}
type Db = Awaited<ReturnType<typeof freshFileDb>>["db"];

/** What the two buttons of that page do, through the guard of every wedding write. */
const press = <T,>(db: Db, who: string, ws: string, write: (ws: string, tx: WeddingTx) => Promise<T>) => runWeddingWrite(db, who, ws, (proven, tx) => write(proven, tx));
const make = async (db: Db, who: string, ws: string, household: string) => { const done = await press(db, who, ws, (proven, tx) => replyLinkWith(tx, proven, household, true)); assert.ok(done.ok && done.value); return done.value.secret; };
const opens = (db: Db, ...links: string[]) => Promise.all(links.map(async (link) => (await familyByLink(db, link))?.household.name ?? null));

test("a link that was sent goes on working beside the one the new tools made, and after a new one or none neither of them does", async () => {
  const { db, a: sent } = await seeded();
  // What opening the wedding in the new tools does: one more link, and the one from before beside it.
  const opened = async (before: string) => {
    const shown = generateShareSecret();
    await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(shown), replyTokenHashBefore: hashShareToken(before), replyTokenSealed: "sealed" }).where(eq(weddingHouseholds.id, "wh-a"));
    return shown;
  };
  const shown = await opened(sent);
  assert.deepEqual(await opens(db, sent, shown), ["Quinlan household", "Quinlan household"]);
  const fresh = await make(db, "mara", P1, "wh-a");
  assert.deepEqual(await opens(db, sent, shown, fresh), [null, null, "Quinlan household"]);
  assert.ok(!JSON.stringify(await db.select().from(weddingHouseholds)).includes(fresh), "the secret itself is never written");

  const again = await opened(fresh);
  assert.ok((await press(db, "mara", P1, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"))).ok);
  assert.deepEqual(await opens(db, fresh, again), [null, null]);
  const [off] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.ok(off!.replyLinkOffAt, "and the new tools know not to make one by themselves");
  assert.deepEqual([off!.replyTokenHash, off!.replyTokenHashBefore, off!.replyTokenSealed, off!.replyLinkAt], [null, null, null, null]);
  assert.deepEqual(await opens(db, await make(db, "mara", P1, "wh-a")), ["Quinlan household"], "a new one, made after that, works");
});

test("a link from that page doesn't change the day on which a family was asked", async () => {
  const { db } = await seeded();
  const asked = now - 40 * 86_400;
  await db.update(weddingHouseholds).set({ invitation: "sent", replyLinkAt: asked }).where(eq(weddingHouseholds.id, "wh-a"));
  await make(db, "mara", P1, "wh-a");
  await press(db, "mara", P1, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"));
  const [row] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.deepEqual(JSON.parse(row!.more!), { old: true, asked });
});

test("a stranger can't make or turn off a link for someone else's household", async () => {
  const { db, a } = await seeded();
  assert.equal((await press(db, "aoife", P1, (ws, tx) => replyLinkWith(tx, ws, "wh-a", true))).ok, false);
  // Aoife's own wedding, Mara's household id: matches nothing.
  const crossed = await press(db, "aoife", P2, (ws, tx) => replyLinkWith(tx, ws, "wh-a", true));
  assert.equal(crossed.ok && crossed.value, null);
  await press(db, "aoife", P2, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"));
  assert.deepEqual(await opens(db, a), ["Quinlan household"], "Mara's link still opens");
});

test("a guest reads what the wedding is called, and never the name of someone who is only helping", async () => {
  const { db, a } = await seeded();
  const called = async (name: string) => {
    await db.update(workspaces).set({ name }).where(eq(workspaces.id, P1));
    const { couple, called, host } = (await familyByLink(db, a))!.day;
    return { couple, called, host };
  };
  // Mara owns this one and Finn joined it, but neither is getting married.
  assert.deepEqual(await called("Aoife & Conor"), { couple: ["Aoife", "Conor"], called: null, host: null });
  assert.deepEqual(await called("The Murphy wedding"), { couple: ["", ""], called: "The Murphy wedding", host: null });
  // Until someone names it there is only its owner to go by, and what sign-up stored stays out of sight.
  assert.deepEqual(await called("Personal"), { couple: ["", ""], called: null, host: "Mara" });
});

test("someone who saved no name is never called by a part of their email", async () => {
  const { db, a } = await seeded();
  await db.update(workspaces).set({ name: "Personal" }).where(eq(workspaces.id, P1));
  await db.update(users).set({ name: " ", email: "mara.private@example.test" }).where(eq(users.id, "mara"));
  await db.update(users).set({ name: null, email: "finn.private@example.test" }).where(eq(users.id, "finn"));
  const family = await familyByLink(db, a);
  assert.deepEqual([family?.day.couple, family?.day.called, family?.day.host], [["", ""], null, null]);
  assert.doesNotMatch(JSON.stringify(family), /private/);
  assert.deepEqual((await readWeddingPartnersWith(db, P1)).map((p) => p.name), ["Partner", "Partner"]);
});
