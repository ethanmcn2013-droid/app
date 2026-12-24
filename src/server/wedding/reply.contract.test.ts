import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { freshFileDb } from "../db/memory-test-db";
import { users, weddingCosts, weddingGuests, weddingHouseholds, weddingSettings, workspaceMembers, workspaces } from "../db/schema";
import { checkAttemptLimit } from "../../lib/ratelimit";
import { generateShareSecret, hashShareToken } from "../share-token";
import { mintReplyLinkWith, readReplyPageWith, replyViewAllowed, submitReplyWith, turnOffReplyLinkWith, type ReplyLimiter } from "./reply";
import { replyLimiter } from "./reply-limits";
import { readWeddingPartnersWith } from "./settings";
import { draftsFrom, mergeDrafts, type ReplyDraft, type ReplyPageData, type ReplySubmission } from "../../lib/wedding/reply";
import { runWeddingWrite } from "./write-guard";

/**
 * Contract: the guest reply link. A forged link, a turned-off link and a
 * replaced link open nothing; a link that was sent before the new wedding tools
 * made theirs opens as it did; a link changes only its own household; an id
 * from another household refuses the whole reply; the page holds no other
 * household's names and no money; sending twice is harmless; and the limiter
 * runs before any lookup and refuses only on a spent limit.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/reply.contract.test.ts
 */

const P1 = "p-0000000000000000000011";
const P2 = "p-0000000000000000000012";
const open: ReplyLimiter = async () => true;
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
  // The couple make two links through the guard, as the app does.
  const mint = (ws: string, hh: string, actor: string) => runWeddingWrite(db, actor, ws, (proven, tx) => mintReplyLinkWith(tx, proven, hh));
  const a = await mint(P1, "wh-a", "finn");
  const b = await mint(P1, "wh-b", "mara");
  const c = await mint(P2, "wh-c", "aoife");
  assert.ok(a.ok && b.ok && c.ok);
  return { db, a: a.value, b: b.value, c: c.value };
}

const guestRow = async (db: Awaited<ReturnType<typeof seeded>>["db"], id: string) => (await db.select().from(weddingGuests).where(eq(weddingGuests.id, id)))[0]!;

test("only the hash is stored, and the page shows one household with no money and no other names", async () => {
  const { db, a } = await seeded();
  const [row] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.equal(row!.replyTokenHash, hashShareToken(a));
  assert.ok(!JSON.stringify(await db.select().from(weddingHouseholds)).includes(a), "the secret is never written");

  const page = await readReplyPageWith(db, a);
  assert.ok(page);
  assert.deepEqual(page.couple.names, ["Mara", "Finn"]);
  assert.equal(page.household.name, "Quinlan household");
  assert.deepEqual(page.guests.map((g) => g.id), ["wg-a1", "wg-a2"]);
  assert.equal(page.guests[1]!.guestOf, "Orla");
  const html = JSON.stringify(page);
  for (const other of ["Ferris", "Tadhg", "Tolan", "Ríona", "wg-b1", "wh-b"]) assert.ok(!html.includes(other), `${other} must not reach the page`);
  for (const money of ["2450000", "1200000", "budget", "amount", "cents", "Marquee"]) assert.ok(!html.toLowerCase().includes(money.toLowerCase()), `${money} must not reach the page`);
  assert.ok(!html.includes("@example.test"), "no contact details");
});

test("a guest reads what the wedding is called, and never the name of someone who is only helping", async () => {
  const { db, a } = await seeded();
  const called = async (name: string): Promise<ReplyPageData> => {
    await db.update(workspaces).set({ name }).where(eq(workspaces.id, P1));
    return (await readReplyPageWith(db, a))!;
  };
  // Mara owns this one and Finn joined it, but neither is getting married.
  const named = await called("Aoife & Conor");
  assert.deepEqual(named.couple, { names: ["Aoife", "Conor"], called: null, host: null });
  const other = await called("The Murphy wedding");
  assert.deepEqual(other.couple, { names: null, called: "The Murphy wedding", host: null });
  for (const page of [named, other]) assert.doesNotMatch(JSON.stringify(page), /Mara|Byrne|Finn|Doyle/);
  // Until someone names it there is only its owner to go by, and what sign-up stored stays out of sight.
  const unnamed = await called("Personal");
  assert.deepEqual(unnamed.couple, { names: null, called: null, host: "Mara" });
  assert.doesNotMatch(JSON.stringify(unnamed), /Personal|Byrne|Finn|Doyle/);
});

test("someone who saved no name is never called by a part of their email", async () => {
  const { db, a } = await seeded();
  await db.update(workspaces).set({ name: "Personal" }).where(eq(workspaces.id, P1));
  await db.update(users).set({ name: " ", email: "mara.private@example.test" }).where(eq(users.id, "mara"));
  await db.update(users).set({ name: null, email: "finn.private@example.test" }).where(eq(users.id, "finn"));
  const page = await readReplyPageWith(db, a);
  assert.deepEqual(page?.couple, { names: null, called: null, host: null });
  assert.doesNotMatch(JSON.stringify(page), /private/);
  assert.deepEqual((await readWeddingPartnersWith(db, P1)).map((p) => p.name), ["Partner", "Partner"]);
});

test("a forged link opens nothing and writes nothing", async () => {
  const { db } = await seeded();
  const forged = generateShareSecret();
  assert.equal(await readReplyPageWith(db, forged), null);
  assert.equal(await readReplyPageWith(db, "not a token"), null);
  assert.equal(await readReplyPageWith(db, hashShareToken(forged)), null, "a stored hash is not a credential");
  const sent = await submitReplyWith(db, open, "1.1.1.1", forged, { answers: [{ guestId: "wg-a1", rsvp: "attending" }] });
  assert.equal(sent.ok, false);
  assert.equal(sent.ok ? null : sent.reason, "not-found");
  assert.equal((await guestRow(db, "wg-a1")).rsvp, "awaiting");
});

test("a turned-off link and a replaced link open nothing", async () => {
  const { db, a, b } = await seeded();
  const off = await runWeddingWrite(db, "mara", P1, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"));
  assert.ok(off.ok);
  assert.equal(await readReplyPageWith(db, a), null);
  const sent = await submitReplyWith(db, open, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending" }] });
  assert.equal(sent.ok ? null : sent.reason, "not-found");
  assert.equal((await guestRow(db, "wg-a1")).rsvp, "awaiting");

  const fresh = await runWeddingWrite(db, "mara", P1, (ws, tx) => mintReplyLinkWith(tx, ws, "wh-b"));
  assert.ok(fresh.ok);
  assert.equal(await readReplyPageWith(db, b), null, "the old link stops working");
  assert.ok(await readReplyPageWith(db, fresh.value));
});

test("a link that was sent goes on working beside the one the new tools made, and off means both", async () => {
  const { db, a: sent } = await seeded();
  // What opening the wedding in the new tools does: one more link, and the one from before beside it.
  const opened = async (before: string) => {
    const shown = generateShareSecret();
    await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(shown), replyTokenHashBefore: hashShareToken(before), replyTokenSealed: "sealed" }).where(eq(weddingHouseholds.id, "wh-a"));
    return shown;
  };
  const opens = async (...links: string[]) => Promise.all(links.map(async (link) => (await readReplyPageWith(db, link))?.household.name ?? null));
  const shown = await opened(sent);
  assert.deepEqual(await opens(sent, shown), ["Quinlan household", "Quinlan household"]);
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", sent, { answers: [{ guestId: "wg-a1", rsvp: "attending" }] }), { ok: true, changed: true });
  assert.equal((await guestRow(db, "wg-a1")).rsvp, "attending");

  // "New link copied. The old one no longer works." Neither of them does.
  const fresh = await runWeddingWrite(db, "mara", P1, (ws, tx) => mintReplyLinkWith(tx, ws, "wh-a"));
  assert.ok(fresh.ok);
  assert.deepEqual(await opens(sent, shown, fresh.value), [null, null, "Quinlan household"]);

  const again = await opened(fresh.value);
  assert.ok((await runWeddingWrite(db, "mara", P1, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"))).ok);
  assert.deepEqual(await opens(fresh.value, again), [null, null]);
  const [off] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.ok(off!.replyLinkOffAt, "and the new tools know not to make one by themselves");
  assert.deepEqual([off!.replyTokenHash, off!.replyTokenHashBefore, off!.replyTokenSealed, off!.replyLinkAt], [null, null, null, null]);
  // Off is off, whatever else a row says.
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(again) }).where(eq(weddingHouseholds.id, "wh-a"));
  assert.deepEqual(await opens(again), [null]);
  const back = await runWeddingWrite(db, "mara", P1, (ws, tx) => mintReplyLinkWith(tx, ws, "wh-a"));
  assert.ok(back.ok);
  assert.deepEqual(await opens(back.value), ["Quinlan household"], "a new one, made after that, works");
});

test("a stranger can't make or turn off a link for someone else's household", async () => {
  const { db, a } = await seeded();
  const made = await runWeddingWrite(db, "aoife", P1, (ws, tx) => mintReplyLinkWith(tx, ws, "wh-a"));
  assert.equal(made.ok, false);
  // Aoife's own wedding, Mara's household id: matches nothing.
  const crossed = await runWeddingWrite(db, "aoife", P2, (ws, tx) => mintReplyLinkWith(tx, ws, "wh-a"));
  assert.equal(crossed.ok ? null : crossed.reason, "not-found");
  await runWeddingWrite(db, "aoife", P2, (ws, tx) => turnOffReplyLinkWith(tx, ws, "wh-a"));
  assert.ok(await readReplyPageWith(db, a), "Mara's link still opens");
});

test("a link changes only its household, and another household's ids refuse the whole reply", async () => {
  const { db, a } = await seeded();
  for (const foreign of ["wg-b1", "wg-c1"]) {
    const sent = await submitReplyWith(db, open, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending" }, { guestId: foreign, rsvp: "not_attending" }] });
    assert.equal(sent.ok ? null : sent.reason, "invalid");
  }
  assert.equal((await guestRow(db, "wg-a1")).rsvp, "awaiting", "nothing from the refused reply was kept");
  assert.equal((await guestRow(db, "wg-b1")).rsvp, "awaiting");
  assert.equal((await guestRow(db, "wg-c1")).rsvp, "awaiting");

  const sent = await submitReplyWith(db, open, "1.1.1.1", a, {
    answers: [
      { guestId: "wg-a1", rsvp: "attending", meal: "vegetarian", dietary: "  No nuts  " },
      { guestId: "wg-a2", rsvp: "attending", name: "Ciarán Moss" },
    ],
    note: "See you there.",
  });
  assert.deepEqual(sent, { ok: true, changed: true });
  const orla = await guestRow(db, "wg-a1");
  assert.equal(orla.rsvp, "attending");
  assert.equal(orla.meal, "vegetarian");
  assert.equal(orla.dietary, "No nuts");
  const plusOne = await guestRow(db, "wg-a2");
  assert.equal(plusOne.firstName, "Ciarán");
  assert.equal(plusOne.lastName, "Moss");
  const [house] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.equal(house!.replyVia, "link");
  assert.equal(house!.replyNote, "See you there.");
  assert.equal(house!.invitation, "sent");
  assert.ok(house!.repliedAt);
  const [{ revision }] = await db.select({ revision: weddingSettings.revision }).from(weddingSettings).where(eq(weddingSettings.workspaceId, P1)) as [{ revision: number }];
  assert.equal(revision, 3, "the two links the couple made, and this answer: an open page of the new tools hears of each");
  assert.equal((await guestRow(db, "wg-b1")).rsvp, "awaiting", "the other household is untouched");
});

test("sending the same reply twice changes nothing the second time", async () => {
  const { db, a } = await seeded();
  const reply = { answers: [{ guestId: "wg-a1", rsvp: "not_attending" as const }, { guestId: "wg-a2", rsvp: "not_attending" as const }] };
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", a, reply), { ok: true, changed: true });
  const [first] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  await db.update(weddingHouseholds).set({ repliedAt: 1 }).where(eq(weddingHouseholds.id, "wh-a"));
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", a, reply), { ok: true, changed: false });
  const [second] = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, "wh-a"));
  assert.ok(first!.repliedAt);
  assert.equal(second!.repliedAt, 1, "an unchanged reply writes nothing");
  const dup = await submitReplyWith(db, open, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending" }, { guestId: "wg-a1", rsvp: "not_attending" }] });
  assert.equal(dup.ok ? null : dup.reason, "invalid");
});

test("the limiter runs first, per address and per link", async () => {
  const { db, a } = await seeded();
  const seen: string[] = [];
  const shut: ReplyLimiter = async (bucket, key) => { seen.push(`${bucket}:${key.split(":")[0]}`); return !key.startsWith("link:"); };
  const sent = await submitReplyWith(db, shut, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending" }] });
  assert.equal(sent.ok ? null : sent.reason, "limit");
  assert.deepEqual(seen, ["send:ip", "send:link"]);
  assert.equal((await guestRow(db, "wg-a1")).rsvp, "awaiting");
});

test("a guest gets through while the counter is missing or down, and is refused only on a spent limit", async () => {
  const { db, a } = await seeded();
  const opens = () => replyViewAllowed(replyLimiter, "1.1.1.1");
  const sends = (dietary: string) => submitReplyWith(db, replyLimiter, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending", dietary }] });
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
    assert.deepEqual(await sends("No nuts"), { ok: true, changed: true });

    env.KV_REST_API_URL = "https://redis.example.invalid";
    env.KV_REST_API_TOKEN = "synthetic-token";
    globalThis.fetch = async () => { throw new Error("synthetic outage"); };
    assert.deepEqual(await giftCode(), { allowed: false, reason: "unavailable" }, "gift codes still refuse");
    assert.equal(await opens(), true);
    assert.deepEqual(await sends("No dairy"), { ok: true, changed: true });

    globalThis.fetch = async () => Response.json([{ result: 1_000 }, { result: 0 }]);
    assert.deepEqual(await giftCode(), { allowed: false, reason: "quota" });
    assert.equal(await opens(), false);
    const refused = await sends("No eggs");
    assert.equal(refused.ok ? null : refused.reason, "limit");
    assert.equal((await guestRow(db, "wg-a1")).dietary, "No dairy", "a refused reply changes nothing");
  } finally {
    globalThis.fetch = realFetch;
    for (const [name, value] of before) if (value === undefined) delete env[name]; else env[name] = value;
  }
});

test("meals are ignored while the couple hasn't turned them on, and an archived wedding closes its links", async () => {
  const { db, c } = await seeded();
  const sent = await submitReplyWith(db, open, "1.1.1.1", c, { answers: [{ guestId: "wg-c1", rsvp: "attending", meal: "vegan" }] });
  assert.deepEqual(sent, { ok: true, changed: true });
  assert.equal((await guestRow(db, "wg-c1")).meal, "not_provided");
  await db.update(workspaces).set({ archivedAt: new Date() }).where(eq(workspaces.id, P2));
  assert.equal(await readReplyPageWith(db, c), null);
});

/** What the page sends: every answer on screen, beside what the page showed when it was opened. */
function sendFrom(page: ReplyPageData, drafts: Record<string, ReplyDraft>, note = page.household.note ?? ""): ReplySubmission {
  return {
    answers: page.guests.map((g) => {
      const a = drafts[g.id]!;
      return { guestId: g.id, rsvp: a.rsvp === "awaiting" ? "attending" : a.rsvp, meal: a.meal, dietary: a.dietary.trim() || null, ...(!g.firstName && a.name ? { name: a.name } : {}), seen: { rsvp: g.rsvp, meal: g.meal, dietary: g.dietary } };
    }),
    note: note.trim() || null,
    seenNote: page.household.note,
  };
}

test("an older page can't erase what someone else in the household has said since", async () => {
  const { db, a } = await seeded();
  const page = (await readReplyPageWith(db, a))!;
  const mine = draftsFrom(page), theirs = draftsFrom(page);
  mine["wg-a1"] = { rsvp: "attending", meal: "vegan", dietary: "Severe peanut allergy", name: "" };
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(page, mine, "Needs a ramp.")), { ok: true, changed: true });

  assert.equal((await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(page, theirs))).ok, true);
  const orla = await guestRow(db, "wg-a1");
  assert.equal(orla.dietary, "Severe peanut allergy");
  assert.equal(orla.meal, "vegan");
  assert.equal((await readReplyPageWith(db, a))!.household.note, "Needs a ramp.");

  // A blank with no record of what the page showed doesn't erase either.
  await submitReplyWith(db, open, "1.1.1.1", a, { answers: [{ guestId: "wg-a1", rsvp: "attending", meal: "not_provided", dietary: null }], note: null });
  assert.equal((await guestRow(db, "wg-a1")).dietary, "Severe peanut allergy");
  assert.equal((await readReplyPageWith(db, a))!.household.note, "Needs a ramp.");
});

test("two different answers to the same question save nothing, then keep both people's words", async () => {
  const { db, a } = await seeded();
  const page = (await readReplyPageWith(db, a))!;
  const first = draftsFrom(page), second = draftsFrom(page);
  first["wg-a1"] = { rsvp: "attending", meal: "vegan", dietary: "Peanut allergy", name: "" };
  await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(page, first));
  second["wg-a1"] = { rsvp: "attending", meal: "not_provided", dietary: "Coeliac", name: "" };
  second["wg-a2"] = { rsvp: "not_attending", meal: "not_provided", dietary: "", name: "" };
  const refused = await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(page, second, "Can’t wait."));
  assert.ok(!refused.ok && refused.reason === "changed");
  assert.equal((await guestRow(db, "wg-a1")).dietary, "Peanut allergy");
  assert.equal((await readReplyPageWith(db, a))!.household.note, null, "nothing from the refused reply was kept");

  const merged = mergeDrafts(page, refused.latest, second, "Can’t wait.");
  assert.equal(merged.drafts["wg-a1"]!.dietary, "Peanut allergy, Coeliac");
  assert.equal(merged.drafts["wg-a1"]!.meal, "vegan");
  assert.equal(merged.note, "Can’t wait.");
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(refused.latest, merged.drafts, merged.note)), { ok: true, changed: true });
  assert.equal((await guestRow(db, "wg-a1")).dietary, "Peanut allergy, Coeliac");
});

test("a guest can still clear their own answer", async () => {
  const { db, a } = await seeded();
  const page = (await readReplyPageWith(db, a))!;
  const drafts = draftsFrom(page);
  drafts["wg-a1"] = { rsvp: "attending", meal: "vegan", dietary: "No nuts", name: "" };
  await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(page, drafts, "Hello"));
  const again = (await readReplyPageWith(db, a))!;
  const cleared = draftsFrom(again);
  cleared["wg-a1"] = { ...cleared["wg-a1"]!, dietary: "" };
  assert.deepEqual(await submitReplyWith(db, open, "1.1.1.1", a, sendFrom(again, cleared, "")), { ok: true, changed: true });
  assert.equal((await guestRow(db, "wg-a1")).dietary, null);
  assert.equal((await readReplyPageWith(db, a))!.household.note, null);
});
