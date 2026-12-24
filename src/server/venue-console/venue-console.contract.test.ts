import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { freshFileDb } from "../db/memory-test-db";
import { compCodes, entitlements, organisationEvents, organisationInvitations, organisationMembers, organisationPlanLinks, organisationPlans, organisations, users, workspaceMembers, workspaces } from "../db/schema";
import { runVenueCommand } from "./commands";
import { answerRoomWith, chooseRoomWith, readCoupleVenue, sendCountWith } from "./couple";
import { eraseCoupleFromVenueWith, eraseVenueMemberWith } from "./erasure";
import { joinVenue, readInvite } from "./join";
import { provisionVenue, VenueExists } from "./provision";
import { readVenue } from "./snapshot";
import { newIssuanceIds, noticeStarts, planCode } from "./plans";
import { seatOf } from "./access";
import { irishDay, plus } from "@/lib/venue-console/days";
import type { VenueCommand, VenueReply } from "@/lib/venue-console/types";

/**
 * Contract: what a venue can see and change, by role and by venue; that a
 * plan becomes one real gift, counted, withdrawn or started; that a couple
 * sends back only what they chose to; and that erasing either side leaves
 * nothing of theirs. Every name here is invented.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/venue-console/venue-console.contract.test.ts
 */
process.env.VENUE_CONSOLE_ENABLED = "true";
const T0 = Date.now() - 86_400_000, NOW = T0 + 3_600_000, today = irishDay(NOW);
type Db = Awaited<ReturnType<typeof freshFileDb>>["db"];
let db: Db, orgA = "", orgB = "";
const person = (id: string) => ({ id, clerkId: `clerk-${id}`, handle: id, name: id[0]!.toUpperCase() + id.slice(1), email: `${id}@venue.example`, initials: "XX", color: "fixture" });
const run = (user: string, command: VenueCommand | object, now = NOW) => runVenueCommand(db, user, command, now);
const ok = (r: VenueReply) => { assert.equal(r.ok, true, r.ok ? "" : `${r.reason}: ${r.message}`); return r.ok ? r.made ?? {} : {}; };
const no = (r: VenueReply, reason: string) => { assert.equal(r.ok, false, "it should have been refused"); if (!r.ok) assert.equal(r.reason, reason, r.message); };
const see = async (user: string) => readVenue(db, (await seatOf(db, user))!, NOW);
const idOf = async (user: string) => (await db.select().from(organisationMembers).where(eq(organisationMembers.userId, user)))[0]!.id;
const token = (link: string) => link.split("/venue/join/")[1]!;
const room = { id: "hall", name: "The Hall", w: 20, h: 12, fixtures: [{ kind: "door", x: 10, y: 12, w: 2, wall: "s" }] };
const plan = (n: number) => ({ tables: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, shape: "round", seats: 10, x: 3 + i * 3, y: 5, rot: 0, no: i + 1 })), items: [] });
let key = 0, cleanup = () => {};
after(() => cleanup());
const give = async (user: string, a = "Orla", b = "Conor", date: string | null = plus(today, 60)) => ok(await run(user, { do: "give", key: `request-${key++}`, a, b, date, carer: await idOf(user), email: "couple@mail.example", phone: "01 555 0142", notes: "Loves the oak" }));
/** What redeeming does to the database, without the rest of the redeem flow. */
async function start(link: string, workspaceId: string) {
  const code = link.split("/redeem/")[1]!;
  await db.insert(users).values(person(`c${workspaceId}`));
  await db.insert(workspaces).values({ id: workspaceId, slug: workspaceId, name: "A wedding", ownerUserId: `c${workspaceId}`, activeDomain: "wedding" });
  await db.insert(workspaceMembers).values({ workspaceId, userId: `c${workspaceId}`, role: "owner" });
  await db.update(compCodes).set({ redeemed: 1 }).where(eq(compCodes.code, code));
  await db.insert(entitlements).values({ id: `ent-${workspaceId}`, userId: `c${workspaceId}`, workspaceId, tier: "wedding", source: "comp", startedAt: new Date(NOW), expiresAt: new Date(NOW + 548 * 86_400_000), notes: `comp:${code}` });
}

before(async () => {
  const local = await freshFileDb(); cleanup = local.cleanup; db = local.db;
  await db.insert(users).values(["roisin", "dara", "siobhan", "pauline", "other", "stranger"].map(person));
  const at = { allowance: 6, environment: "internal_test" as const, kind: "pilot" as const, endsOn: plus(today, 365) };
  const a = await provisionVenue(db, { slug: "glenmara", name: "Glenmara House", owner: "roisin@venue.example", ...at }, T0);
  const b = await provisionVenue(db, { slug: "other-house", name: "Other House", owner: "other@venue.example", ...at }, T0);
  orgA = a.id; orgB = b.id;
  assert.equal(await joinVenue(db, { token: token(a.path), userId: "roisin", verifiedEmails: ["roisin@venue.example"] }, NOW), "joined");
  assert.equal(await joinVenue(db, { token: token(b.path), userId: "other", verifiedEmails: ["other@venue.example"] }, NOW), "joined");
});

test("an invitation opens only for the proved address it was made for, once, for seven days", async () => {
  const made = ok(await run("roisin", { do: "invite", emails: ["DARA@venue.example", "siobhan@venue.example", "pauline@venue.example"], role: "coordinator" }));
  const link = (who: string) => token(made.links!.find((l) => l.email.startsWith(who))!.link);
  assert.equal((await readInvite(db, link("dara"), NOW))?.venue, "Glenmara House");
  assert.equal(await joinVenue(db, { token: link("dara"), userId: "stranger", verifiedEmails: ["stranger@venue.example"] }, NOW), "wrong_person");
  assert.equal(await joinVenue(db, { token: link("dara"), userId: "dara", verifiedEmails: ["dara@venue.example"] }, NOW + 8 * 86_400_000), "gone");
  for (const who of ["dara", "siobhan", "pauline"]) assert.equal(await joinVenue(db, { token: link(who), userId: who, verifiedEmails: [`${who}@venue.example`] }, NOW), "joined");
  assert.equal(await joinVenue(db, { token: link("dara"), userId: "dara", verifiedEmails: ["dara@venue.example"] }, NOW), "gone");
  ok(await run("roisin", { do: "member_role", id: await idOf("dara"), role: "manager" })); ok(await run("roisin", { do: "member_role", id: await idOf("pauline"), role: "viewer" }));
});

test("someone removed, paused or moved down leaves no open link to come back by", async () => {
  const asOwner = ok(await run("roisin", { do: "invite", emails: ["temp@venue.example"], role: "manager" })).links![0]!.link;
  await db.insert(users).values(person("temp")); assert.equal(await joinVenue(db, { token: token(asOwner), userId: "temp", verifiedEmails: ["temp@venue.example"] }, NOW), "joined");
  const second = async (n: number) => token(ok(await run("temp", { do: "invite", emails: [`second${n}@venue.example`], role: "manager" })).links![0]!.link);
  const paused = await second(1); ok(await run("roisin", { do: "member_pause", id: await idOf("temp"), on: true })); assert.equal(await readInvite(db, paused, NOW), null);
  ok(await run("roisin", { do: "member_pause", id: await idOf("temp"), on: false }));
  const removed = await second(2); ok(await run("roisin", { do: "member_remove", id: await idOf("temp") })); assert.equal(await readInvite(db, removed, NOW), null);
});

test("setting up a venue again never hands it over without being asked to", async () => {
  const again = { slug: "glenmara", name: "Glenmara House", owner: "stranger@venue.example", allowance: 6, environment: "internal_test" as const, kind: "pilot" as const, endsOn: plus(today, 365) };
  await assert.rejects(provisionVenue(db, again, NOW), (e: unknown) => e instanceof VenueExists && e.same);
  await assert.rejects(provisionVenue(db, { ...again, name: "Glenmara Hotel", again: true }, NOW), (e: unknown) => e instanceof VenueExists && !e.same);
  const link = await provisionVenue(db, { ...again, again: true }, NOW); assert.equal(link.id, orgA);
  await db.delete(organisationInvitations).where(eq(organisationInvitations.email, "stranger@venue.example"));
});

test("each role can do its own work and no more", async () => {
  const owner = await idOf("roisin"), manager = await idOf("dara"), coordinator = await idOf("siobhan");
  no(await run("pauline", { do: "give", key: "viewer-gives", a: "A", b: "B", date: null, carer: owner }), "forbidden");
  no(await run("pauline", { do: "room_save", room }), "forbidden");
  no(await run("siobhan", { do: "invite", emails: ["new@venue.example"], role: "viewer" }), "forbidden");
  no(await run("siobhan", { do: "seal_use", seal: {} }), "forbidden");
  no(await run("dara", { do: "member_role", id: coordinator, role: "owner" }), "forbidden");
  no(await run("dara", { do: "member_remove", id: owner, to: manager }), "forbidden");
  no(await run("dara", { do: "invite", emails: ["new@venue.example"], role: "owner" }), "forbidden");
  ok(await run("roisin", { do: "invite", emails: ["owner2@venue.example"], role: "owner" })); const open = (await see("dara")).invites[0]!.id;
  no(await run("dara", { do: "invite_cancel", id: open }), "forbidden"); ok(await run("roisin", { do: "invite_cancel", id: open }));
  no(await run("roisin", { do: "member_role", id: owner, role: "manager" }), "invalid");
  no(await run("stranger", { do: "room_save", room }), "forbidden");
  ok(await run("roisin", { do: "member_pause", id: coordinator, on: true })); no(await run("siobhan", { do: "room_save", room }), "forbidden"); assert.equal(await seatOf(db, "siobhan"), null);
  ok(await run("roisin", { do: "member_pause", id: coordinator, on: false }));
});

test("one request makes one gift, and the year’s number is kept", async () => {
  const command = { do: "give", key: "same-request", a: "Aoife", b: "Mark", date: plus(today, 90), carer: await idOf("roisin") };
  const [one, two] = [ok(await run("roisin", command)), ok(await run("roisin", command))];
  assert.equal(one.id, two.id); assert.equal(one.link, two.link); assert.match(one.link!, /\/redeem\/VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}$/);
  const rest = []; for (let i = 0; i < 5; i++) rest.push(await give("siobhan", `Name${i}`));
  no(await run("roisin", { ...command, key: "one-too-many" }), "limit");
  ok(await run("siobhan", { do: "withdraw", id: rest[0]!.id }));
  const [code] = await db.select().from(compCodes).where(eq(compCodes.code, rest[0]!.link!.split("/redeem/")[1]!)); assert.equal(code!.expiresAt?.getTime(), 0);
  const [gone] = await db.select().from(organisationPlans).where(eq(organisationPlans.id, rest[0]!.id!)); assert.deepEqual([gone!.email, gone!.phone, gone!.notes], [null, null, null]);
  for (const g of rest.slice(1)) ok(await run("siobhan", { do: "withdraw", id: g.id }));
  assert.equal((await see("roisin")).given, 1);
});

test("a plan withdrawn while its link is being made leaves no live link", async () => {
  const made = await give("siobhan", "Race"), o = (await seatOf(db, "roisin"))!.organisation;
  const [plan] = await db.select().from(organisationPlans).where(eq(organisationPlans.id, made.id!));
  // As if the withdrawal finished between reading the plan and making its code.
  const fresh = { ...plan!, ...newIssuanceIds() };
  await db.update(organisationPlans).set({ issuanceId: fresh.issuanceId, licenceCodeId: fresh.licenceCodeId, withdrawnAt: NOW }).where(eq(organisationPlans.id, plan!.id));
  await assert.rejects(planCode(db, o, fresh, NOW), /withdrawn/);
  const live = (await db.select().from(compCodes)).filter((c) => c.expiresAt === null && c.notes?.includes(fresh.licenceCodeId)); assert.equal(live.length, 0);
});

test("a gift that is refused is neither counted nor listed", async () => {
  const before = (await see("roisin")).couples.length, later = NOW + 366 * 86_400_000;
  no(await run("roisin", { do: "give", key: "after-the-term", a: "A", b: "B", date: null, carer: await idOf("roisin") }, later), "forbidden");
  assert.equal((await see("roisin")).couples.length, before);
});

test("a started plan is the couple’s to keep, and the venue learns only the day", async () => {
  const made = await give("siobhan", "Orla", "Conor"); await start(made.link!, "ws-orla");
  no(await run("siobhan", { do: "withdraw", id: made.id }), "started");
  await noticeStarts(db, (await seatOf(db, "roisin"))!.organisation);
  const state = await see("siobhan"), c = state.couples.find((x) => x.id === made.id)!; assert.equal(c.state, "started"); assert.equal(c.started, today);
  assert.equal(JSON.stringify(state).includes("ws-orla"), false); assert.equal(JSON.stringify(state).includes("VENUE-"), false);
  no(await run("siobhan", { do: "plan_link", id: made.id }), "started");
});

test("no venue can reach another’s couples, layouts or people", async () => {
  ok(await run("roisin", { do: "room_save", room })); ok(await run("siobhan", { do: "layout_save", revision: null, layout: { id: "rounds", roomId: "hall", name: "Rounds", note: "", canMove: true, plan: plan(3) } }));
  const theirs = (await see("roisin")).couples[0]!.id, mine = await idOf("other");
  for (const command of [{ do: "couple_notes", id: theirs, notes: "x" }, { do: "count_set", id: theirs, n: 9 }, { do: "withdraw", id: theirs }, { do: "plan_link", id: theirs }, { do: "couple_carer", id: theirs, carer: mine }, { do: "member_role", id: await idOf("dara"), role: "viewer" }, { do: "member_remove", id: await idOf("dara"), to: mine }, { do: "room_delete", id: "hall" }]) no(await run("other", command), "invalid");
  no(await run("other", { do: "layout_publish", id: "rounds", name: "Mine", tell: false, revision: 1 }), "stale");
  const empty = await see("other"); assert.deepEqual([empty.couples.length, empty.layouts.length, empty.rooms.length, empty.people.length], [0, 0, 0, 1]);
});

test("a viewer is never sent a couple, a draft or an invitation", async () => {
  const text = JSON.stringify(await see("pauline"));
  for (const secret of ["Orla", "Conor", "couple@mail.example", "01 555 0142", "Loves the oak", "Rounds"]) assert.equal(text.includes(secret), false, `a viewer was sent ${secret}`);
});

test("a layout is drafted, published and changed; an old copy never writes over a new one", async () => {
  const layout = { id: "rounds", roomId: "hall", name: "Rounds", note: "The classic.", canMove: true, plan: plan(4) };
  assert.equal(ok(await run("siobhan", { do: "layout_save", revision: 1, layout })).revision, 2); no(await run("dara", { do: "layout_save", revision: 1, layout }), "stale");
  no(await run("siobhan", { do: "layout_publish", id: "rounds", name: "Rounds of ten", tell: true, revision: 2 }), "forbidden");
  ok(await run("dara", { do: "layout_publish", id: "rounds", name: "Rounds of ten", tell: true, revision: 2 }));
  for (const bad of [{ ...layout, plan: { tables: [{ id: "t", shape: "round", seats: 900, x: 1, y: 1, rot: 0, no: 1 }], items: [] } }, { ...layout, plan: { tables: "all", items: [] } }, { ...layout, name: 4 }]) no(await run("dara", { do: "layout_save", revision: 3, layout: bad }), "invalid");
});

test("a couple chooses a room, answers a change and sends a number; the venue sees those three and nothing else", async () => {
  const before = (await readCoupleVenue(db, "ws-orla"))!; assert.equal(before.venue, "Glenmara House"); assert.deepEqual(before.choices.map((c) => c.name), ["Rounds of ten"]);
  await db.transaction((tx) => chooseRoomWith(tx, "ws-orla", { id: "rounds", version: 9 }, NOW)).then((r) => assert.equal(r, null, "a version they were not shown is not chosen"));
  await db.transaction((tx) => chooseRoomWith(tx, "ws-orla", { id: "rounds", version: 1 }, NOW));
  no(await run("dara", { do: "layout_delete", id: "rounds" }), "invalid"); no(await run("dara", { do: "room_delete", id: "hall" }), "invalid");
  ok(await run("dara", { do: "layout_save", revision: 3, layout: { id: "rounds", roomId: "hall", name: "Rounds of ten", note: "", canMove: true, plan: plan(5) } })); ok(await run("dara", { do: "layout_publish", id: "rounds", name: "Rounds of ten", tell: true, revision: 4 }));
  const asked = (await readCoupleVenue(db, "ws-orla"))!; assert.equal(asked.chosen!.plan.tables.length, 4); assert.equal(asked.changed!.plan.tables.length, 5);
  assert.equal(await db.transaction((tx) => answerRoomWith(tx, "ws-orla", true, { id: "rounds", version: 1 }, NOW)), null, "a yes to an older version is not a yes");
  assert.notEqual(await db.transaction((tx) => answerRoomWith(tx, "ws-orla", true, { id: "rounds", version: 2 }, NOW)), null);
  await db.transaction((tx) => sendCountWith(tx, "ws-orla", 142, NOW)); await db.transaction((tx) => sendCountWith(tx, "ws-orla", 140, NOW));
  const c = (await see("siobhan")).couples.find((x) => x.a === "Orla")!; assert.deepEqual(c.sent, { n: 140, on: today, was: 142 }); assert.equal(c.coming, 140); assert.equal(c.layout!.version, 2); assert.equal(c.offer, undefined);
  assert.equal(await db.transaction((tx) => sendCountWith(tx, "ws-nobody", 10, NOW)), null);
});

test("a couple’s erasure takes back everything they sent", async () => {
  await db.transaction((tx) => eraseCoupleFromVenueWith(tx, "ws-orla"));
  const [p] = await db.select().from(organisationPlans).where(eq(organisationPlans.nameA, "Orla")); assert.deepEqual([p!.layoutId, p!.sentCount, p!.sentWas, p!.coming], [null, null, null, null]);
  assert.equal((await db.select().from(organisationPlanLinks)).length, 0);
  const kinds = (await db.select().from(organisationEvents).where(eq(organisationEvents.planId, p!.id))).map((e) => e.kind); assert.equal(kinds.some((k) => /^couple_(chose|yes|no)$|^count_sent$/.test(k)), false);
});

test("a venue keeps someone who can run it when its last owner’s account goes", async () => {
  await db.transaction((tx) => eraseVenueMemberWith(tx, "roisin", ["roisin@venue.example"]));
  assert.equal(await seatOf(db, "roisin"), null); assert.equal((await seatOf(db, "dara"))!.member.role, "owner");
  assert.equal(JSON.stringify(await see("dara")).includes("roisin@venue.example"), false);
});

test("a venue whose plan has ended can give nothing more", async () => {
  await db.update(organisations).set({ standing: "cancelled" }).where(eq(organisations.id, orgB));
  no(await run("other", { do: "give", key: "after-the-end", a: "A", b: "B", date: null, carer: await idOf("other") }), "forbidden");
  assert.notEqual(orgA, orgB);
});
