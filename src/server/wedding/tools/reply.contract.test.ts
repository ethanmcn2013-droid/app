import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import type { GuestPlan, GuestSay } from "@wedding-tools/made/reply";
import { freshFileDb } from "../../db/memory-test-db";
import { users, weddingGuests, weddingHouseholds, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import { generateShareSecret } from "../../share-token";
import { checkAttemptLimit } from "../../../lib/ratelimit";
import { replyLimiter, replyViewAllowed, type ReplyLimiter } from "../reply-limits";
import { familyByLink } from "./answer";
import { replyLinkWith, turnOffReplyLinkWith } from "./links";
import { guestPlan, sendGuestSay, type GuestResult } from "./reply";
import { oneByOne } from "./stored.testkit";

/**
 * Contract: an answer from a guest's page, down to the rows and back. It
 * changes only its own family, twice is the same as once, and of two phones
 * neither wipes what the other one said. A link that was turned off answers
 * like one that never was, and the limits come before anything is read. What
 * an answer does to the rest of the wedding is in answer.test.ts.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --test src/server/wedding/tools/reply.contract.test.ts
 */

const P = "p-0000000000000000000021";
const open: ReplyLimiter = async () => true;
const now = Math.floor(Date.now() / 1000), day = (from: number): string => new Date(Date.now() + from * 864e5).toISOString().slice(0, 10);

const local = freshFileDb();
after(async () => (await local).cleanup());
/** One wedding in half a year. Every test has a family of its own in it, and Tadhg is in none of them. */
const wedding = local.then(async ({ db }) => {
  await db.insert(users).values([{ id: "mara", clerkId: "mara", handle: "mara", name: "Mara Byrne", email: "mara@example.test", initials: "MB", color: "fixture" }]);
  await db.insert(workspaces).values([{ id: P, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", primaryDate: day(180) }]);
  await db.insert(workspaceMembers).values([{ workspaceId: P, userId: "mara", role: "owner" }]);
  await db.insert(weddingSettings).values({ workspaceId: P, venue: "The Orchard", place: "Co. Wicklow", ceremonyTime: "2 o’clock", replyBy: day(120), updatedAt: now });
  await house(db, "other", [["Tadhg", "Quinlan"]]);
  return db;
});
type Db = Awaited<typeof wedding>;
type Named = readonly [first: string | null, last: string | null];
async function house(db: Db, id: string, names: readonly Named[]): Promise<void> {
  await db.insert(weddingHouseholds).values({ id: `wh-${id}`, workspaceId: P, name: `${id} household`, notes: "PRIVATE of the couple", groupLabel: "PRIVATE group", email: "private@example.test", createdBy: "mara", createdAt: now, updatedAt: now });
  await db.insert(weddingGuests).values(names.map(([firstName, lastName], i) => ({ id: `wg-${id}${i + 1}`, workspaceId: P, householdId: `wh-${id}`, firstName, lastName, plusOneOf: firstName ? null : `wg-${id}1`, createdAt: now, updatedAt: now })));
}
let families = 0;
async function family(names: readonly Named[] = [["Orla", "Quinlan"], ["Cian", "Quinlan"]]) {
  const file = await wedding, db = oneByOne(file), id = `f${(families += 1)}-`, one = `wg-${id}1`, two = `wg-${id}2`, hh = `wh-${id}`;
  await house(file, id, names);
  const a = (await replyLinkWith(file, P, hh))!.secret, plan = async (): Promise<GuestPlan> => guestPlan((await familyByLink(file, a))!);
  const send = (say: GuestSay, seen: Record<string, string[]> = {}, token = a) => sendGuestSay(db, open, "test", token, { say, seen });
  return { db, a, hh, one, two, plan, send, everything: async () => JSON.stringify([await file.select().from(weddingGuests), await file.select().from(weddingHouseholds)]) };
}
const good = (r: GuestResult) => { assert.ok(r.ok, JSON.stringify(r)); return r; };
const facts = (plan: GuestPlan) => plan.people.map((p) => [p.reply, p.diet, p.allergy, p.ate]);

test("an answer gets into the rows, and the next visit shows it as it was said", async () => {
  const { db, plan, send, one, two } = await family(), first = await plan();
  assert.deepEqual({ ...first, today: "", people: first.people.length }, { couple: ["Mara", "Finn"], called: null, host: null, day: day(180), place: "The Orchard", where: "Co. Wicklow", at: "2 o’clock", eveningAt: "", replyBy: day(120), today: "", late: false, invited: "day", note: null, people: 2 });
  assert.doesNotMatch(JSON.stringify(first), /PRIVATE|private|household|Tadhg|wg-other|wh-|mara@/);
  const r = good(await send({ answers: { [one]: "yes", [two]: "no" }, diets: { [one]: "vegan" }, allergies: { [one]: "Nuts" }, note: "A song by <b>Enya</b>" }));
  assert.equal(r.changed, true); assert.deepEqual(r.kept, []); assert.deepEqual(r.plan, await plan());
  assert.deepEqual(facts(r.plan), [["yes", "vegan", "Nuts", true], ["no", null, null, false]]); assert.equal("needs" in r.plan.people[0]!, false); assert.equal(r.plan.note, "A song by <b>Enya</b>");
  assert.equal((await db.select().from(weddingGuests).where(eq(weddingGuests.id, one)))[0]!.rsvp, "attending");
});

test("every diet and allergy comes back as it was said, and so does “eats everything”, with a choice of meals and without one", async () => {
  const { db } = await family();
  for (const mealsOn of [true, false]) {
    await db.update(weddingSettings).set({ mealsOn }).where(eq(weddingSettings.workspaceId, P));
    const { plan, send, one } = await family(); good(await send({ answers: { [one]: "yes" } }));
    assert.deepEqual(facts(await plan())[0], ["yes", null, null, false]);
    let seen: string[] = [""], had: string[] = [""];
    for (const [diet, allergy] of [[null, null], ["vegetarian", null], ["vegan", "Nuts"], ["pescatarian", null], ["halal", null], ["halal", "No nuts, and no celery"], [null, "Eggs"], [null, "x".repeat(300)], [null, null]] as const) {
      const r = good(await send({ diets: { [one]: diet }, allergies: { [one]: allergy } }, { [`d:${one}`]: seen, [`l:${one}`]: had }));
      for (const p of [r.plan, await plan()]) assert.deepEqual(facts(p)[0], ["yes", diet, allergy, true], `meals ${mealsOn}: ${diet}, ${allergy}`);
      seen = [diet ?? ""]; had = [allergy ?? ""];
    }
  }
});

test("somebody brings a guest and says who it is, a few words come before any answer, and both are kept", async () => {
  const { plan, send, one, two } = await family([["Theo", "Brady"], [null, null]]);
  assert.deepEqual((await plan()).people.map((p) => [p.first, p.plusOf]), [["Theo", null], ["", one]]);
  assert.equal(good(await send({ note: "We'll know on Friday" })).plan.note, "We'll know on Friday");
  good(await send({ answers: { [one]: "yes", [two]: "yes" } }));
  const r = good(await send({ names: { [two]: "Máire Ní Bhriain" } }, { [`n:${two}`]: [""] }));
  assert.deepEqual(r.plan, await plan()); assert.deepEqual(r.plan.people.map((p) => [p.first, p.last, p.plusOf, p.reply]), [["Theo", "Brady", null, "yes"], ["Máire", "Ní Bhriain", one, "yes"]]); assert.equal(r.plan.note, "We'll know on Friday");
});

test("the same answer twice is the same as once", async () => {
  const { send, everything, one } = await family(), say = { answers: { [one]: "yes" }, note: "See you there" } as const, seen = { [`a:${one}`]: [""], w: [""] };
  assert.equal(good(await send(say, seen)).changed, true); const once = await everything();
  const again = good(await send(say, seen)); assert.equal(again.changed, false); assert.deepEqual(again.kept, []); assert.equal(await everything(), once);
});

test("two phones: each says something about somebody else, both at once, and all of it stands", async () => {
  const { plan, send, one, two } = await family();
  const both = (await Promise.all([send({ answers: { [two]: "no" }, note: "From Cian" }, { [`a:${two}`]: [""], w: [""] }), send({ answers: { [one]: "yes" }, diets: { [one]: "vegan" } }, { [`a:${one}`]: [""], [`d:${one}`]: [""] })])).map(good), is = await plan();
  assert.deepEqual(both.map((r) => r.kept), [[], []]); assert.deepEqual(both[1]!.plan, is, "the later one hears of both"); assert.deepEqual(is.people.map((p) => [p.reply, p.diet]), [["yes", "vegan"], ["no", null]]); assert.equal(is.note, "From Cian");
});

test("two phones: the same question answered in the very same moment. The first one stands, and the second page hears of it", async () => {
  const { plan, send, one } = await family();
  const [first, second] = (await Promise.all((["yes", "no"] as const).map((v) => send({ answers: { [one]: v } }, { [`a:${one}`]: [""] })))).map(good);
  assert.deepEqual(first!.kept, []); assert.deepEqual(second!.kept, [`a:${one}`]); assert.equal(second!.changed, false); for (const p of [second!.plan, await plan()]) assert.equal(p.people[0]!.reply, "yes");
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
  for (const say of [{ answers: { "wg-other1": "yes" } }, { answers: { [one]: "yes", "wg-other1": "yes" } }, { diets: { "wg-other1": "vegan" } }, { answers: { [one]: "yes" }, finalBy: day(10) }, { answers: { [one]: "maybe" } }, { note: "x".repeat(501) }]) assert.deepEqual(await send(say as unknown as GuestSay), { ok: false, why: "invalid", plan: w });
  assert.equal(await everything(), was);
});

test("a link that was turned off answers like one that never was, and like a part of one", async () => {
  const { db, a, hh, send, everything, one } = await family(), say = { answers: { [one]: "yes" } } as const, never = generateShareSecret();
  await turnOffReplyLinkWith(db, P, hh); const was = await everything();
  for (const token of [a, never, never.slice(1), `${never}x`, "", "../..", "1' or '1'='1"]) { assert.deepEqual(await send(say, {}, token), { ok: false, why: "gone" }); assert.equal(await familyByLink(db, token), null); }
  assert.equal(await everything(), was);
});

test("the limits come first: a spent one saves nothing and says nothing about the link", async () => {
  const { db, a, everything, one } = await family(), was = await everything(), asked: string[] = [], input = { say: { answers: { [one]: "yes" } }, seen: {} };
  const spent = (kind: string): ReplyLimiter => async (bucket, key) => { asked.push(`${bucket} ${key.split(":")[0]}`); assert.ok(!key.includes(a), "the secret isn't written anywhere"); return !key.startsWith(kind); };
  for (const token of [a, generateShareSecret()]) for (const kind of ["ip:", "link:"]) assert.deepEqual(await sendGuestSay(db, spent(kind), "1.2.3.4", token, input), { ok: false, why: "limit" });
  assert.deepEqual(asked, ["send ip", "send ip", "send link", "send ip", "send ip", "send link"]); assert.equal(await everything(), was);
});

test("a guest gets through while the counter is missing or down, and is refused only on a spent limit", async () => {
  const { db, a, one, plan } = await family();
  const opens = () => replyViewAllowed(replyLimiter, "1.1.1.1");
  const sends = async (allergy: string) => { const r = await sendGuestSay(db, replyLimiter, "1.1.1.1", a, { say: { allergies: { [one]: allergy } }, seen: { [`l:${one}`]: [(await plan()).people[0]!.allergy ?? ""] } }); return r.ok ? r.changed : r.why; };
  const giftCode = () => checkAttemptLimit("redeem-user", "mara", 10, "10 m");

  const env: Record<string, string | undefined> = process.env;
  const names = ["NODE_ENV", "KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"];
  const before = names.map((name) => [name, env[name]] as const);
  const realFetch = globalThis.fetch;
  try {
    for (const name of names) delete env[name];
    env.NODE_ENV = "production";
    assert.deepEqual(await giftCode(), { allowed: false, reason: "config-miss" }, "gift codes still refuse");
    assert.equal(await opens(), true);
    assert.equal(await sends("No nuts"), true);

    env.KV_REST_API_URL = "https://redis.example.invalid";
    env.KV_REST_API_TOKEN = "synthetic-token";
    globalThis.fetch = async () => { throw new Error("synthetic outage"); };
    assert.deepEqual(await giftCode(), { allowed: false, reason: "unavailable" }, "gift codes still refuse");
    assert.equal(await opens(), true);
    assert.equal(await sends("No dairy"), true);

    globalThis.fetch = async () => Response.json([{ result: 1_000 }, { result: 0 }]);
    assert.deepEqual(await giftCode(), { allowed: false, reason: "quota" });
    assert.equal(await opens(), false);
    assert.equal(await sends("No eggs"), "limit");
    assert.equal((await plan()).people[0]!.allergy, "No dairy", "a refused answer changes nothing");
  } finally {
    globalThis.fetch = realFetch;
    for (const [name, value] of before) if (value === undefined) delete env[name]; else env[name] = value;
  }
});

test("the database can't be reached: it says so, and the phone tries again", async () => {
  const { a, one, everything } = await family(), was = await everything(), away = { transaction: async () => { throw Object.assign(new Error("PRIVATE"), { code: "SERVER_ERROR" }); } } as unknown as Db;
  assert.deepEqual(await sendGuestSay(away, open, "test", a, { say: { answers: { [one]: "yes" } }, seen: {} }), { ok: false, why: "unavailable" }); assert.equal(await everything(), was);
});

test("a guest's answer arrives when the wedding is completed, which is only about the couple's tasks", async () => {
  const { db, plan, send, one } = await family(), completed = (completedAt: Date | null) => db.update(workspaces).set({ completedAt }).where(eq(workspaces.id, P));
  await completed(new Date());
  try { assert.equal(good(await send({ answers: { [one]: "yes" } })).changed, true); assert.equal((await plan()).people[0]!.reply, "yes"); } finally { await completed(null); }
});

test("the couple's own last day only says that it has come, and once the wedding has been nothing can be said any more", async () => {
  const { db, plan, send, everything, one } = await family(), on = (primaryDate: string) => db.update(workspaces).set({ primaryDate }).where(eq(workspaces.id, P));
  const more = async (finalBy: string) => { await db.update(weddingSettings).set({ more: JSON.stringify({ v: 1, day: { finalBy } }) }).where(eq(weddingSettings.workspaceId, P)); };
  await more(day(20)); assert.equal((await plan()).late, false); assert.ok(!JSON.stringify(await plan()).includes(day(20)));
  await more(day(-1)); assert.equal((await plan()).late, true); assert.ok(!JSON.stringify(await plan()).includes(day(-1)));
  try {
    await on(day(0)); assert.ok((await send({ answers: { [one]: "yes" } })).ok, "on the day itself they still can");
    await on(day(-1)); const was = await everything(), r = await send({ answers: { [one]: "no" } }, { [`a:${one}`]: ["yes"] });
    assert.ok(!r.ok && r.why === "over" && r.plan.day === day(-1)); assert.equal(await everything(), was);
  } finally { await on(day(180)); }
});
