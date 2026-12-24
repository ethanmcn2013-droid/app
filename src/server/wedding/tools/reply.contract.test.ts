import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import type { GuestPlan, GuestSay } from "@wedding-tools/made/reply";
import { freshFileDb } from "../../db/memory-test-db";
import { users, weddingGuests, weddingHouseholds, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import { generateShareSecret } from "../../share-token";
import { mintReplyLinkWith, readReplyPageWith, turnOffReplyLinkWith, type ReplyLimiter } from "../reply";
import { runWeddingWrite } from "../write-guard";
import { guestPlan, sendGuestSay, type GuestResult } from "./reply";

/**
 * Contract: an answer from a guest's page, down to the rows. It changes only
 * its own family, twice is the same as once, and of two phones neither wipes
 * what the other one said. A link that was turned off answers like one that
 * never was, and the limits come before anything is read.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --test src/server/wedding/tools/reply.contract.test.ts
 */

const P = "p-0000000000000000000021", TODAY = "2027-03-01";
const open: ReplyLimiter = async () => true;
const now = Math.floor(Date.now() / 1000);

const local = freshFileDb();
after(async () => (await local).cleanup());
/** One wedding. Every test has a family of its own in it, and Tadhg is in none of them. */
const wedding = local.then(async ({ db }) => {
  await db.insert(users).values([{ id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" }]);
  await db.insert(workspaces).values([{ id: P, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", primaryDate: "2027-06-12" }]);
  await db.insert(workspaceMembers).values([{ workspaceId: P, userId: "mara", role: "owner" }]);
  await db.insert(weddingSettings).values({ workspaceId: P, mealsOn: true, venue: "The Orchard", place: "Co. Wicklow", ceremonyTime: "2 o’clock", replyBy: "2027-04-30", updatedAt: now });
  await house(db, "other", ["Tadhg"]);
  return db;
});
type Db = Awaited<typeof wedding>;
const house = async (db: Db, id: string, names: readonly string[]) => {
  await db.insert(weddingHouseholds).values({ id: `wh-${id}`, workspaceId: P, name: `${id} household`, notes: "PRIVATE of the couple", createdBy: "mara", createdAt: now, updatedAt: now });
  await db.insert(weddingGuests).values(names.map((firstName, i) => ({ id: `wg-${id}${i + 1}`, workspaceId: P, householdId: `wh-${id}`, firstName, lastName: "Quinlan", createdAt: now, updatedAt: now })));
};
let families = 0;
async function family() {
  const db = await wedding, id = `f${(families += 1)}-`, one = `wg-${id}1`, two = `wg-${id}2`, hh = `wh-${id}`;
  await house(db, id, ["Orla", "Cian"]);
  const made = await runWeddingWrite(db, "mara", P, (proven, tx) => mintReplyLinkWith(tx, proven, hh));
  assert.ok(made.ok);
  const a = made.value, plan = async (): Promise<GuestPlan> => guestPlan((await readReplyPageWith(db, a))!, TODAY);
  const send = (say: GuestSay, seen: Record<string, string[]> = {}, token = a) => sendGuestSay(db, open, "test", token, { say, seen }, TODAY);
  return { db, a, hh, one, two, plan, send, everything: async () => JSON.stringify([await db.select().from(weddingGuests), await db.select().from(weddingHouseholds)]) };
}
const good = (r: GuestResult) => { assert.ok(r.ok, JSON.stringify(r)); return r; };

test("an answer gets into the rows, and comes back as it was said", async () => {
  const { db, plan, send, one, two } = await family();
  assert.doesNotMatch(JSON.stringify(await plan()), /PRIVATE|household|Tadhg|wg-other|wh-|mara@/);
  const r = good(await send({ answers: { [one]: "yes", [two]: "no" }, diets: { [one]: "vegan" }, allergies: { [one]: "Nuts" }, note: "A song by <b>Enya</b>" }));
  assert.equal(r.changed, true); assert.deepEqual(r.kept, []);
  assert.deepEqual(r.plan, await plan());
  assert.deepEqual(r.plan.people.map((p) => [p.reply, p.diet, p.allergy, p.ate]), [["yes", "vegan", "Nuts", true], ["no", null, null, false]]); assert.equal(r.plan.note, "A song by <b>Enya</b>");
  const row = (await db.select().from(weddingGuests).where(eq(weddingGuests.id, one)))[0]!; assert.deepEqual([row.rsvp, row.meal, row.dietary], ["attending", "vegan", "Nuts"]);
});

test("every diet and allergy comes back as it was said, with a choice of meals and without one", async () => {
  for (const mealsOn of [true, false]) {
    const { db, plan, send, one } = await family();
    await db.update(weddingSettings).set({ mealsOn }).where(eq(weddingSettings.workspaceId, P));
    good(await send({ answers: { [one]: "yes" } }));
    let seen: string[] = [""], had: string[] = [""];
    for (const [diet, allergy] of [["vegetarian", null], ["vegan", "Nuts"], ["pescatarian", null], ["halal", null], ["halal", "No nuts, and no celery"], [null, "Eggs"], [null, null]] as const) {
      const r = good(await send({ diets: { [one]: diet }, allergies: { [one]: allergy } }, { [`d:${one}`]: seen, [`l:${one}`]: had })), p = (await plan()).people[0]!;
      assert.deepEqual([r.plan.people[0]!.diet, r.plan.people[0]!.allergy], [diet, allergy]); assert.deepEqual([p.diet, p.allergy], [diet, allergy], `meals ${mealsOn}: ${diet}, ${allergy}`);
      seen = [diet ?? ""]; had = [allergy ?? ""];
    }
  }
});

test("the same answer twice is the same as once", async () => {
  const { send, everything, one } = await family(), say = { answers: { [one]: "yes" }, note: "See you there" } as const, seen = { [`a:${one}`]: [""], w: [""] };
  assert.equal(good(await send(say, seen)).changed, true); const once = await everything();
  const again = good(await send(say, seen)); assert.equal(again.changed, false); assert.deepEqual(again.kept, []); assert.equal(await everything(), once);
});

test("two phones: each says something about somebody else, both at once, and all of it stands", async () => {
  const { db, a, plan, send, one, two } = await family();
  // the other phone's answer gets there after this one's was read, and before it is written
  let first = true;
  const between = new Proxy(db, { get: (on, key) => (key !== "transaction" || !first ? Reflect.get(on, key) : async (...args: Parameters<Db["transaction"]>) => { first = false; good(await send({ answers: { [two]: "no" }, note: "From Cian" }, { [`a:${two}`]: [""], w: [""] })); return on.transaction(...args); }) });
  const r = good(await sendGuestSay(between, open, "test", a, { say: { answers: { [one]: "yes" }, diets: { [one]: "vegan" } }, seen: { [`a:${one}`]: [""], [`d:${one}`]: [""] } }, TODAY));
  assert.deepEqual(r.plan, await plan()); assert.deepEqual(r.plan.people.map((p) => [p.reply, p.diet]), [["yes", "vegan"], ["no", null]]); assert.equal(r.plan.note, "From Cian");
});

test("two phones: the same question answered in the very same moment. The first one stands, and the second page hears of it", async () => {
  const { db, a, plan, send, one } = await family();
  let first = true;
  const between = new Proxy(db, { get: (on, key) => (key !== "transaction" || !first ? Reflect.get(on, key) : async (...args: Parameters<Db["transaction"]>) => { first = false; good(await send({ answers: { [one]: "yes" } }, { [`a:${one}`]: [""] })); return on.transaction(...args); }) });
  const r = good(await sendGuestSay(between, open, "test", a, { say: { answers: { [one]: "no" } }, seen: { [`a:${one}`]: [""] } }, TODAY));
  assert.deepEqual(r.kept, [`a:${one}`]); assert.equal(r.plan.people[0]!.reply, "yes"); assert.equal((await plan()).people[0]!.reply, "yes");
});

test("two phones: what this page never had on its screen isn't written over, and it hears how it stands", async () => {
  const { plan, send, one, two } = await family();
  good(await send({ answers: { [one]: "yes", [two]: "yes" }, note: "From Orla" }, { [`a:${one}`]: [""], [`a:${two}`]: [""], w: [""] }));
  const late = good(await send({ answers: { [one]: "no", [two]: "no" }, note: "From Cian", diets: { [two]: "vegan" } }, { [`a:${one}`]: [""], [`a:${two}`]: [""], w: [""], [`d:${two}`]: [""] }));
  assert.deepEqual([...late.kept].sort(), [`a:${one}`, `a:${two}`, "w"]); assert.deepEqual(late.plan, await plan());
  assert.deepEqual(late.plan.people.map((p) => [p.reply, p.diet]), [["yes", null], ["yes", "vegan"]]); assert.equal(late.plan.note, "From Orla");
  // seen now, so it counts
  assert.deepEqual(good(await send({ answers: { [two]: "no" } }, { [`a:${two}`]: ["yes"] })).plan.people.map((p) => p.reply), ["yes", "no"]);
});

test("whoever isn't in this family can't be answered for, and then nothing at all is saved", async () => {
  const { send, plan, everything, one } = await family(), was = await everything(), w = await plan();
  for (const say of [{ answers: { "wg-other1": "yes" } }, { answers: { [one]: "yes", "wg-other1": "yes" } }, { diets: { "wg-other1": "vegan" } }, { answers: { [one]: "yes" }, finalBy: "2027-01-01" }, { answers: { [one]: "maybe" } }, { note: "x".repeat(501) }]) assert.deepEqual(await send(say as unknown as GuestSay), { ok: false, why: "invalid", plan: w });
  assert.equal(await everything(), was);
});

test("a link that was turned off answers like one that never was, and like a part of one", async () => {
  const { db, a, hh, send, everything, one } = await family(), say = { answers: { [one]: "yes" } } as const, never = generateShareSecret();
  assert.ok((await runWeddingWrite(db, "mara", P, (proven, tx) => turnOffReplyLinkWith(tx, proven, hh))).ok); const was = await everything();
  for (const token of [a, never, never.slice(1), `${never}x`, "", "../..", "1' or '1'='1"]) { assert.deepEqual(await send(say, {}, token), { ok: false, why: "gone" }); assert.equal(await readReplyPageWith(db, token), null); }
  assert.equal(await everything(), was);
});

test("the limits come first: a spent one saves nothing and says nothing about the link", async () => {
  const { db, a, everything, one } = await family(), was = await everything(), asked: string[] = [], input = { say: { answers: { [one]: "yes" } }, seen: {} };
  const spent = (kind: string): ReplyLimiter => async (bucket, key) => { asked.push(`${bucket} ${key.split(":")[0]}`); assert.ok(!key.includes(a), "the secret isn't written anywhere"); return !key.startsWith(kind); };
  for (const token of [a, generateShareSecret()]) for (const kind of ["ip:", "link:"]) assert.deepEqual(await sendGuestSay(db, spent(kind), "1.2.3.4", token, input, TODAY), { ok: false, why: "limit" });
  assert.deepEqual(asked, ["send ip", "send ip", "send link", "send ip", "send ip", "send link"]); assert.equal(await everything(), was);
  // one answer counts once, however often it has to be tried underneath
  let n = 0; await sendGuestSay(db, async () => { n += 1; return true; }, "1.2.3.4", a, input, TODAY); assert.equal(n, 2);
});

test("once the day has been nothing can be said any more", async () => {
  const { db, a, everything, one } = await family(), was = await everything(), r = await sendGuestSay(db, open, "test", a, { say: { answers: { [one]: "yes" } }, seen: {} }, "2027-06-13");
  assert.ok(!r.ok && r.why === "over" && r.plan.day === "2027-06-12"); assert.equal(await everything(), was);
  assert.ok((await sendGuestSay(db, open, "test", a, { say: { answers: { [one]: "yes" } }, seen: {} }, "2027-06-12")).ok, "on the day itself they still can");
});
