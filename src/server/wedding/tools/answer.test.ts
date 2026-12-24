import assert from "node:assert/strict";
import { after, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { weddingGuests, weddingHouseholds, weddingPayments, weddingSeats, weddingSettings, weddingTables } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import type { Wedding } from "@/lib/wedding/tools/wedding";

Object.assign(globalThis, { NO_NET: true });

const kits = () => Promise.all([import("./answer"), import("./stored.testkit"), import("./example.testkit"), import("./walk.testkit"), import("./rules"), import("./rows"), import("./links")]);
type Db = Awaited<ReturnType<typeof import("./stored.testkit").seeded>>["db"];

async function wedding(name: Parameters<typeof import("./example.testkit").example>[0] = "mara") {
  const [answer, kit, { example }, walk, rules, rows, links] = await kits();
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const today = new Date().toISOString().slice(0, 10);
  const W = example(name, today);
  await kit.putWedding(db, kit.ONE, W, Math.floor(Date.now() / 1000));
  return { answer, kit, walk, rules, rows, links, db, W, today };
}
/** Gives a household a link, as the couple would. */
async function link(db: Db, ws: string, householdId: string): Promise<string> {
  const secret = generateShareSecret();
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(secret) }).where(and(eq(weddingHouseholds.id, householdId), eq(weddingHouseholds.workspaceId, ws)));
  return secret;
}
const named = (W: Wedding, first: string) => {
  for (const h of W.people.households) for (const p of h.people) if (p.first === first) return { h, p };
  throw new Error(`nobody is called ${first}`);
};
/** Waiting for an answer, in this wedding. */
const open = (W: Wedding, more: (h: Wedding["people"]["households"][number]) => boolean = () => true) => W.people.households.find((h) => h.sent && h.people.every((p) => !p.reply) && more(h))!;

test("an answer from a link is the same wedding as in the demo: news, chairs and bills are right in the rows at once", async () => {
  const { answer, kit, walk, rules, db, W } = await wedding();
  const before = await kit.weddingIn(db, kit.ONE);
  const h = open(before, (x) => x.people.length > 1);
  const secret = await link(db, kit.ONE, h.id);
  const [a, b] = h.people;
  const say = { answers: { [a!.id]: "yes" as const, [b!.id]: "no" as const }, diets: { [a!.id]: "vegan" }, allergies: { [a!.id]: "sesame" }, note: "Can’t wait" };
  const done = await answer.answerByLink(db, secret, (family) => {
    assert.deepEqual(family.household.people.map((p) => p.id), h.people.map((p) => p.id));
    return { say, value: 7 };
  });
  assert.ok(done.ok && done.changed && done.value === 7);
  assert.equal(done.family.household.people[0]!.reply, "yes");
  const now = await kit.weddingIn(db, kit.ONE);
  assert.deepEqual(walk.bare(now), walk.bare(rules.changed(before, "send", h.id, say)!), "as CHANGE.send and settle make it");
  assert.deepEqual(rules.wrong(now), []);
  const mine = now.people.households.find((x) => x.id === h.id)!;
  assert.equal(mine.came.length, 1, "it is news for the couple");
  assert.equal(await kit.revisionOf(db, kit.ONE), 2, "and an open page hears of it");
  // Dinner is paid for each person, and the bill in the rows, which Home and Calendar add up, has followed.
  const dinner = W.money.costs.find((c) => c.head)!;
  const open1 = (await db.select().from(weddingPayments).where(eq(weddingPayments.costId, dinner.id))).filter((p) => !p.paid).reduce((n, p) => n + p.amountCents, 0);
  const price = rules.M.costOf(rules.moneyFor(now), now.money.costs.find((c) => c.id === dinner.id)!);
  assert.equal(open1, price - now.money.costs.find((c) => c.id === dinner.id)!.pays.filter((p) => p.paid).reduce((n, p) => n + p.amount, 0));
  assert.notEqual(price, rules.M.costOf(rules.moneyFor(before), before.money.costs.find((c) => c.id === dinner.id)!));

  // Somebody who had a chair and can't come after all gives it back at once.
  const seated = now.people.households.find((x) => x.people.some((p) => p.reply === "yes" && now.room.tables.some((t) => t.seats.includes(p.id))))!;
  const who = seated.people.find((p) => p.reply === "yes" && now.room.tables.some((t) => t.seats.includes(p.id)))!;
  await answer.answerByLink(db, await link(db, kit.ONE, seated.id), () => ({ say: { answers: { [who.id]: "no" } }, value: null }));
  assert.equal((await db.select().from(weddingSeats).where(eq(weddingSeats.personId, who.id))).length, 0);
});

test("two phones in one family: each sees what is saved, and neither wipes the other", async () => {
  const { answer, kit, db } = await wedding();
  const h = open(await kit.weddingIn(db, kit.ONE), (x) => x.people.length > 1);
  const secret = await link(db, kit.ONE, h.id);
  const [a, b] = h.people;
  const both = kit.oneByOne(db);
  const [one, two] = await Promise.all([
    answer.answerByLink(both, secret, () => ({ say: { answers: { [a!.id]: "yes" } }, value: null })),
    answer.answerByLink(both, secret, () => ({ say: { answers: { [b!.id]: "no" } }, value: null })),
  ]);
  assert.ok(one.ok && two.ok);
  const now = (await kit.weddingIn(db, kit.ONE)).people.households.find((x) => x.id === h.id)!;
  assert.deepEqual(now.people.slice(0, 2).map((p) => p.reply), ["yes", "no"]);
  // The same once more, and nothing at all: nothing is written, and it still says how it stands.
  const rev = await kit.revisionOf(db, kit.ONE);
  for (const say of [{ answers: { [a!.id]: "yes" as const } }, {}, null]) {
    const again = await answer.answerByLink(db, secret, () => ({ say, value: null }));
    assert.ok(again.ok && !again.changed && again.family.household.people[0]!.reply === "yes");
  }
  assert.equal(await kit.revisionOf(db, kit.ONE), rev);
});

test("a family gets its own people and the day, and nothing else of anybody", async () => {
  const { answer, kit, db } = await wedding();
  const W = await kit.weddingIn(db, kit.ONE);
  const h = W.people.households.find((x) => x.people.length > 1 && x.people.some((p) => p.reply))!;
  await db.update(weddingHouseholds).set({ notes: "PRIVATE-NOTE", groupLabel: "PRIVATE-GROUP", email: "private@example.test" }).where(eq(weddingHouseholds.id, h.id));
  const family = (await answer.familyByLink(db, await link(db, kit.ONE, h.id)))!;
  assert.deepEqual(Object.keys(family.day), ["couple", "called", "host", "day", "place", "where", "at", "eveningAt", "replyBy", "meals", "today"]);
  assert.deepEqual(Object.keys(family.household), ["id", "name", "invited", "note", "replied", "people"]);
  assert.deepEqual([...new Set(family.household.people.flatMap((p) => Object.keys(p)))], ["id", "first", "last", "child", "plusOf", "reply", "diet", "allergy", "ate", "needs"]);
  const text = JSON.stringify(family);
  for (const secret of ["PRIVATE", "private@", "budget", "short"]) assert.ok(!text.includes(secret), secret);
  for (const other of W.people.households) if (other !== h) for (const p of other.people) assert.ok(!text.includes(p.id));
});

test("an answer is for one household: somebody else's people in it are left out, and a link that is off opens nothing", async () => {
  const { answer, kit, links, db } = await wedding();
  const W = await kit.weddingIn(db, kit.ONE);
  const [h, other] = W.people.households.filter((x) => x.sent && x.people.every((p) => !p.reply));
  const secret = await link(db, kit.ONE, h!.id);
  const before = await db.select().from(weddingGuests).where(eq(weddingGuests.householdId, other!.id));
  const done = await answer.answerByLink(db, secret, () => ({ say: { answers: { [other!.people[0]!.id]: "yes" }, names: { [other!.people[0]!.id]: "Mallory" } }, value: null }));
  assert.ok(done.ok && !done.changed);
  assert.deepEqual(await db.select().from(weddingGuests).where(eq(weddingGuests.householdId, other!.id)), before);
  await links.turnOffReplyLinkWith(db, kit.ONE, h!.id);
  const never = () => assert.fail("nobody is asked");
  assert.deepEqual(await answer.answerByLink(db, secret, never), { ok: false, reason: "not-found" });
  assert.deepEqual(await answer.answerByLink(db, generateShareSecret(), never), { ok: false, reason: "not-found" });
  assert.equal(await answer.familyByLink(db, secret), null);
});

test("somebody the couple never marked as asked has been, once their page answers", async () => {
  const { answer, kit, db, today } = await wedding("building");
  const W = await kit.weddingIn(db, kit.ONE);
  const h = W.people.households.find((x) => !x.sent)!;
  const done = await answer.answerByLink(db, await link(db, kit.ONE, h.id), () => ({ say: { answers: { [h.people[0]!.id]: "yes" } }, value: null }));
  assert.ok(done.ok && done.changed);
  const now = (await kit.weddingIn(db, kit.ONE)).people.households.find((x) => x.id === h.id)!;
  assert.deepEqual([now.sent, now.undated, now.people[0]!.reply, now.people[0]!.how], [today, true, "yes", "link"]);
});

test("an answer gets in even when the rest of the wedding stands in its way, and an error of the caller changes nothing", async () => {
  const { answer, kit, db } = await wedding();
  const h = open(await kit.weddingIn(db, kit.ONE));
  const secret = await link(db, kit.ONE, h.id);
  const rev = await kit.revisionOf(db, kit.ONE);
  await assert.rejects(answer.answerByLink(db, secret, () => { throw new RangeError("not ours"); }), RangeError);
  assert.equal(await kit.revisionOf(db, kit.ONE), rev);
  // A table can't be written any more, so nothing that has to do with the room can be saved.
  const room = await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE));
  const who = h.people[0]!;
  let tries = 0;
  const broken = { transaction: (f: Parameters<Db["transaction"]>[0], c: Parameters<Db["transaction"]>[1]) => { if (!tries++) return Promise.reject(new Error("the whole wedding")); return db.transaction(f, c); } } as unknown as Db;
  const done = await answer.answerByLink(broken, secret, () => ({ say: { answers: { [who.id]: "yes" }, allergies: { [who.id]: "nuts" } }, value: null }));
  assert.ok(done.ok && done.changed && tries === 2);
  const [settings] = await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE));
  assert.deepEqual({ ...settings, revision: 0, updatedAt: 0 }, { ...room[0], revision: 0, updatedAt: 0 }, "nothing else is touched");
  assert.equal(settings!.revision, rev + 1);
  assert.equal((await db.select().from(weddingTables)).length, 9);
  const now = named(await kit.weddingIn(db, kit.ONE), who.first).p;
  assert.deepEqual([now.reply, now.allergy], ["yes", "nuts"]);
});
