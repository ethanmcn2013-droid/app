import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { cleanPlan, cleanRoom, cleanSeal } from "@/lib/venue-console/clean";
import { irishDay, plus } from "@/lib/venue-console/days";
import { RECORD_KINDS } from "@/lib/venue-console/record";
import { seatsIn, tightSpots, type Room } from "@/lib/venue-console/room";
import type { Snapshot, VenueCommand, VenueReply, VenueState } from "@/lib/venue-console/types";
import { freshFileDb } from "../db/memory-test-db";
import * as schema from "../db/schema";
import { compCodes, organisationEvents, organisationInvitations, organisationLayouts, organisationLayoutVersions, organisationMembers, organisationPlanLinks, organisationPlans, organisationRooms, organisations, organisationUseDays, users } from "../db/schema";
import { seatOf, VenueRefusal } from "./access";
import { runVenueCommand } from "./commands";
import { joinVenue } from "./join";
import { provisionVenue } from "./provision";
import { fillTestVenue, sampleSeason } from "./sample-season";
import { samplePerson, sampleUser } from "./sample-team";
import { readVenue } from "./snapshot";

/**
 * Contract: a sample season goes only into a test venue with no couples, only
 * for an operator who owns it, and once. What it writes reads as a real season
 * would, on whichever day of the week it is asked for.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/venue-console/sample-season.contract.test.ts
 */
process.env.VENUE_CONSOLE_ENABLED = "true";
const NOW = Date.now(), DAY = 86_400_000, today = irishDay(NOW);
type Db = Awaited<ReturnType<typeof freshFileDb>>["db"];
let db: Db, file = "", cleanup = () => {};
const org: Record<string, string> = {};
const person = (id: string) => ({ id, clerkId: `clerk-${id}`, handle: id, name: `${id[0]!.toUpperCase()}${id.slice(1)} Real`, email: `${id}@venue.example`, initials: "XX", color: "fixture" });
const run = (user: string, command: VenueCommand | object) => runVenueCommand(db, user, command, NOW);
const ok = (r: VenueReply) => { assert.equal(r.ok, true, r.ok ? "" : `${r.reason}: ${r.message}`); return r.ok ? r.made ?? {} : {}; };
const no = (r: VenueReply, reason: string) => { assert.equal(r.ok, false, "it should have been refused"); if (!r.ok) assert.equal(r.reason, reason, r.message); };
const see = async (user: string) => readVenue(db, (await seatOf(db, user))!, NOW);
const refused = (reason: string) => (e: unknown) => e instanceof VenueRefusal && e.reason === reason;
const as = (key: Parameters<typeof sampleUser>[1]) => sampleUser(org.orchard!, key);
/** Every row that belongs to a venue, in a fixed order. */
async function everything(id: string) {
  const all = [organisationMembers, organisationInvitations, organisationPlans, organisationRooms, organisationLayouts, organisationLayoutVersions, organisationEvents, organisationUseDays] as const;
  const rows = await Promise.all(all.map((t) => db.select().from(t as typeof organisationPlans).where(eq((t as typeof organisationPlans).organisationId, id))));
  return JSON.stringify([await db.select().from(organisations).where(eq(organisations.id, id)), ...rows]);
}
const codes = async () => (await db.select().from(compCodes)).length;

before(async () => {
  const local = await freshFileDb(); cleanup = local.cleanup; db = local.db;
  file = pathToFileURL(String((await local.client.execute("PRAGMA database_list")).rows[0]!.file)).href;
  await db.insert(users).values(["roisin", "helper", "realowner", "elsewhere"].map(person));
  const set = async (slug: string, name: string, owner: string, environment: "internal_test" | "production") => {
    const made = await provisionVenue(db, { slug, name, owner: `${owner}@venue.example`, allowance: 10, environment, kind: "pilot", endsOn: plus(today, 365) }, NOW - 3_600_000);
    assert.equal(await joinVenue(db, { token: made.path.split("/venue/join/")[1], userId: owner, verifiedEmails: [`${owner}@venue.example`] }, NOW - 3_000_000), "joined");
    return made.id;
  };
  org.orchard = await set("the-orchard", "The Orchard", "roisin", "internal_test");
  org.real = await set("real-house", "Real House", "realowner", "production");
  org.other = await set("other-test", "Other Test", "elsewhere", "internal_test");
  const link = ok(await run("roisin", { do: "invite", emails: ["helper@venue.example"], role: "manager" })).links![0]!.link;
  assert.equal(await joinVenue(db, { token: link.split("/venue/join/")[1], userId: "helper", verifiedEmails: ["helper@venue.example"] }, NOW), "joined");
});
after(() => cleanup());

test("on every day of the week, weddings keep their weekday and nothing has happened in the future", async () => {
  const seat = (await seatOf(db, "roisin"))!, weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
  // Two weeks in winter, and the weeks when the clocks change.
  for (const from of ["2026-12-25", "2027-03-24", "2027-10-26", "2028-02-24"]) for (let i = 0; i < 14; i++) {
    const day = plus(from, i), now = Date.parse(`${day}T07:30:00Z`), s = sampleSeason(seat, now), saturdays = s.plans.filter((p) => weekday(p.weddingDate) === 6).length;
    assert.equal(s.plans.length, 61); assert.equal(saturdays, 34, `${day}: Saturdays moved`);
    assert.ok(s.plans.every((p) => [0, 4, 5, 6].includes(weekday(p.weddingDate))), `${day}: a wedding fell on a weekday nobody marries`);
    const coming = s.plans.filter((p) => p.weddingDate >= day).sort((a, b) => a.weddingDate.localeCompare(b.weddingDate)), next = coming[0]!;
    assert.equal(coming.length, 35, day); assert.equal(`${next.nameA} & ${next.nameB}`, "Orla & Conor"); assert.equal(weekday(next.weddingDate), 6); assert.ok(next.weddingDate <= plus(day, 6));
    const past = (d: string | null | undefined, what: string) => { if (d) assert.ok(d <= day && d >= s.start, `${day}: ${what} on ${d}`); };
    for (const p of s.plans) {
      const given = irishDay(p.createdAt), who = `${p.nameA} & ${p.nameB}`;
      for (const [d, what] of [[given, "given"], [p.startedOn, "opened"], [p.layoutOn, "chosen"], [p.sentOn, "sent"], [p.comingAskedOn, "asked"], [p.offerOn, "offered"]] as const) past(d, `${who} ${what}`);
      if (p.startedOn) assert.ok(given < p.startedOn, `${who} opened it before it was given`); else assert.deepEqual([p.layoutId, p.sentOn, p.coming, p.offerOn].filter(Boolean), [], `${who} have not opened it`);
      const version = p.layoutId && s.versions.find((v) => v.layoutId === p.layoutId && v.version === p.layoutVersion);
      if (p.layoutId) { assert.ok(version, `${who} chose a version that is not there`); assert.ok(version.publishedOn <= p.layoutOn! && p.startedOn! <= p.layoutOn! && p.layoutOn! < p.weddingDate, `${who} chose too soon`); }
      if (p.sentOn && version && p.weddingDate < day) assert.ok(p.sentCount! <= seatsIn((JSON.parse(version.snapshot) as Snapshot).plan), `${who} had more guests than chairs`);
    }
    for (const e of s.events) { assert.ok(e.createdAt < now, `${day}: ${e.kind} is still to happen`); past(irishDay(e.createdAt), e.kind); assert.ok(RECORD_KINDS.includes(e.kind), e.kind); }
    for (const m of s.team) { past(m.lastSeenOn, "seen"); past(irishDay(m.createdAt), "joined"); }
    for (const u of s.use) assert.ok(u.day >= s.start && u.day <= day);
    assert.equal(new Set(s.use.map((u) => `${u.day}${u.tool}${u.planId}`)).size, s.use.length);
    assert.equal(weekday(s.start), 1);
  }
});

test("its rooms and layouts are ones the console could have saved, and nothing in them is too close", async () => {
  const s = sampleSeason((await seatOf(db, "roisin"))!, NOW), rooms = new Map(s.rooms.map((r) => [r.id, JSON.parse(r.data) as Room]));
  for (const r of rooms.values()) assert.deepEqual(cleanRoom(r), r);
  for (const l of s.layouts) { const plan = JSON.parse(l.plan); assert.deepEqual(cleanPlan(plan), plan); assert.equal(tightSpots(plan, rooms.get(l.roomId)!).length, 0, l.name); }
  for (const v of s.versions) { const { plan, room } = JSON.parse(v.snapshot) as Snapshot; assert.equal(tightSpots(plan, room).length, 0); }
  assert.deepEqual(cleanSeal(s.seal, "The Orchard"), s.seal); assert.equal(s.seal.name, "The Orchard");
});

test("only an operator who owns the test venue can fill it, and never a real venue", async () => {
  const was = await Promise.all(Object.values(org).map(everything));
  for (const who of [{ userId: "roisin", operator: false }, { userId: "helper", operator: true }, { userId: "realowner", operator: true }, { userId: "nobody", operator: true }, { userId: null, operator: true }])
    await assert.rejects(fillTestVenue(db, who, NOW), refused("forbidden"), JSON.stringify(who));
  assert.deepEqual(await Promise.all(Object.values(org).map(everything)), was);
});

test("it is filled once, even when asked twice in the same moment, and no other venue is touched", async () => {
  const others = await Promise.all([everything(org.real!), everything(org.other!)]);
  // A plan somebody tried and withdrew is not a couple.
  const tried = ok(await run("roisin", { do: "give", key: "tried-first", a: "A", b: "B", date: null, carer: (await see("roisin")).me })); ok(await run("roisin", { do: "withdraw", id: tried.id }));
  const before = await codes(), who = { userId: "roisin", operator: true };
  const tabs = [createClient({ url: file }), createClient({ url: file })], both = await Promise.allSettled(tabs.map((tab) => fillTestVenue(drizzle(tab, { schema }), who, NOW)));
  tabs.forEach((tab) => tab.close());
  assert.deepEqual(both.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  const full = await everything(org.orchard!);
  await assert.rejects(fillTestVenue(db, who, NOW), refused("invalid"));
  assert.equal(await everything(org.orchard!), full);
  assert.deepEqual(await Promise.all([everything(org.real!), everything(org.other!)]), others);
  // No gift, no user and no project came of it.
  assert.equal(await codes(), before); assert.equal((await db.select().from(users)).length, 4); assert.equal((await db.select().from(organisationPlanLinks)).length, 0);
});

test("its owner sees a full console whose numbers add up", async () => {
  const s = await see("roisin"), mine = s.people.find((p) => p.id === s.me)!;
  assert.equal(mine.role, "owner"); assert.equal(mine.name, "Roisin Real"); assert.equal(s.people[0]!.id, s.me); assert.equal(s.people.length, 7);
  assert.deepEqual([s.couples.length, s.given, s.allowance], [61, 61, 80]);
  assert.deepEqual([s.couples.filter((c) => c.state === "started").length, s.couples.filter((c) => c.state === "waiting").length, s.couples.filter((c) => c.date! < today).length], [52, 9, 26]);
  assert.equal(s.year.start, s.venue.joined); assert.ok(s.year.renews > today);
  const staff = new Set(s.people.filter((p) => p.role !== "viewer").map((p) => p.id)); assert.ok(s.couples.every((c) => staff.has(c.carer))); assert.equal(new Set(s.couples.map((c) => c.carer)).size, 4);
  for (const c of s.couples) for (const ref of [c.layout, c.offer]) if (ref) assert.ok(s.layouts.find((l) => l.id === ref.id)?.versions.some((v) => v.version === ref.version), `${c.a} & ${c.b}`);
  assert.equal(s.couples.filter((c) => c.offer).length, 2); assert.equal(s.couples.filter((c) => c.asked).length, 2); assert.equal(s.rooms.length, 2);
  assert.deepEqual(s.layouts.map((l) => [l.name, l.versions.length, l.offered, !!l.asked, !!l.only]).sort(), [["Ailbhe & Ned", 1, false, false, true], ["By the windows", 2, true, false, false], ["Long tables", 1, true, false, false], ["Longs and rounds", 0, false, true, false], ["Rounds of ten", 3, true, false, false], ["Winter supper", 0, false, false, false]].sort());
  assert.equal(s.sealLive!.name, "The Orchard"); assert.equal(s.log.length, 60); assert.ok(s.log.every((l) => l.what !== "made a change" && !/undefined|null/.test(l.what)));
  assert.deepEqual(s.people.slice(1).filter((p) => p.email.endsWith("@the-orchard.example")).map((p) => p.name).sort(), ["Dara Flynn", "Eoghan Mulcair", "Pauline Hayes", "Siobhán Lacey", "Tomás Brennan"]);
});

test("the year map has totals in a test venue, and none in a real one", async () => {
  assert.equal(process.env.VENUE_USE_COUNTS_ENABLED, undefined);
  const { use, couples } = await see("roisin"); assert.ok(use);
  // Whoever was still to marry at some time in those days can have been here.
  const planning = (since: number) => couples.filter((c) => c.state === "started" && c.date! >= plus(today, -since)).length;
  assert.ok(use.week.all >= 12 && use.week.all <= planning(6) && use.week.all <= use.month.all && use.month.all <= planning(29), JSON.stringify([use.week, use.month, planning(6), planning(29)]));
  for (const [day, n] of Object.entries(use.days)) for (const t of ["guests", "tasks", "timeline", "seating", "money"] as const) assert.ok((n[t] ?? 0) <= n.all!, day);
  assert.ok(Object.keys(use.days).length > 180);
  // The same rows in a venue that is not a test: no totals, and nobody made up.
  await db.update(organisations).set({ environment: "production" }).where(eq(organisations.id, org.orchard!));
  const real = await see("roisin"); await db.update(organisations).set({ environment: "internal_test" }).where(eq(organisations.id, org.orchard!));
  assert.equal(real.use, null); assert.equal(JSON.stringify(real.people).includes("Dara Flynn"), false);
  assert.equal(samplePerson({ id: org.orchard!, slug: "the-orchard", environment: "production" }, as("dara")), null);
  assert.equal(samplePerson({ id: org.other!, slug: "other-test", environment: "internal_test" }, as("dara")), null);
});

test("a coordinator and a viewer each see their own part of it", async () => {
  const coordinator = await see(as("siobhan")); assert.equal(coordinator.couples.length, 61); assert.equal(coordinator.invites.length, 0); assert.ok(coordinator.couples.some((c) => c.carer === coordinator.me)); assert.equal(coordinator.layouts.length, 6);
  const viewer = await see(as("pauline")), text = JSON.stringify(viewer);
  assert.equal(viewer.couples.length, 61); assert.deepEqual(viewer.layouts.map((l) => l.name).sort(), ["By the windows", "Long tables", "Rounds of ten"]); assert.ok(viewer.use);
  for (const c of (await see("roisin")).couples) for (const secret of [c.id, c.email, c.phone, c.notes, `"${c.a}"`]) if (secret) assert.equal(text.includes(secret), false, `a viewer was sent ${secret}`);
  for (const secret of ["Winter supper", "Longs and rounds", "weddings@the-orchard.example"]) assert.equal(text.includes(secret), false, `a viewer was sent ${secret}`);
});

const find = (s: VenueState, a: string) => s.couples.find((c) => c.a === a)!;
test("a started plan is the couple’s, and a waiting one gets its link when it is asked for", async () => {
  const s = await see("roisin"), started = find(s, "Aoife"), waiting = find(s, "Grace"), quiet = find(s, "Tess"), before = await codes();
  no(await run("roisin", { do: "plan_link", id: started.id }), "started"); no(await run("roisin", { do: "withdraw", id: started.id }), "started");
  const [one, two] = [ok(await run("roisin", { do: "plan_link", id: waiting.id })), ok(await run("roisin", { do: "plan_link", id: waiting.id }))];
  assert.match(one.link!, /\/redeem\/VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}$/); assert.equal(one.link, two.link); assert.equal(await codes(), before + 1);
  ok(await run("roisin", { do: "withdraw", id: waiting.id })); ok(await run("roisin", { do: "withdraw", id: quiet.id })); assert.equal(await codes(), before + 1);
  const [code] = await db.select().from(compCodes).where(eq(compCodes.code, one.link!.split("/redeem/")[1]!)); assert.equal(code!.expiresAt?.getTime(), 0);
  const then = await see("roisin"); assert.deepEqual([then.couples.length, then.given], [59, 59]);
  ok(await run("roisin", { do: "give", key: "after-filling", a: "New", b: "Couple", date: plus(today, 200), carer: then.people.find((p) => p.name === "Dara Flynn")!.id }));
  assert.equal((await see("roisin")).given, 60);
});

test("what a team does every day works on it: an offer, a number, a layout, a person", async () => {
  const s = await see("roisin"), who = (name: string) => s.people.find((p) => p.name === name)!.id, layout = (name: string) => s.layouts.find((l) => l.name === name)!;
  ok(await run("roisin", { do: "offer_yes", id: find(s, "Ailbhe").id })); ok(await run("roisin", { do: "count_ask", ids: [find(s, "Aoife").id] })); ok(await run("roisin", { do: "couple_carer", id: find(s, "Aoife").id, carer: who("Eoghan Mulcair") }));
  const draft = layout("Longs and rounds"); ok(await run("roisin", { do: "layout_publish", id: draft.id, name: draft.name, tell: false, revision: draft.revision }));
  ok(await run("roisin", { do: "member_remove", id: who("Eoghan Mulcair"), to: who("Dara Flynn") })); ok(await run("roisin", { do: "member_role", id: who("Tomás Brennan"), role: "manager" })); ok(await run("roisin", { do: "member_role", id: who("Tomás Brennan"), role: "owner" }));
  const then = await see("roisin"); assert.equal(find(then, "Ailbhe").layout!.id, `p${find(s, "Ailbhe").id}`); assert.equal(find(then, "Aoife").carer, who("Dara Flynn")); assert.equal(then.layouts.find((l) => l.id === draft.id)!.offered, true);
  // The other owner is invented, so the one who can sign in stays.
  no(await run("roisin", { do: "member_role", id: s.me, role: "viewer" }), "invalid"); assert.equal((await seatOf(db, "roisin"))!.member.role, "owner");
});

test("a seal and a room somebody has already made are kept", async () => {
  const seal = cleanSeal({ mark: { id: "letters", name: "Letters", text: "O" }, border: "line", line: "", name: "" }, "Other Test"), room = { id: "barn", name: "The Barn", w: 12, h: 9, fixtures: [] };
  ok(await run("elsewhere", { do: "seal_use", seal })); ok(await run("elsewhere", { do: "room_save", room }));
  assert.ok((await fillTestVenue(db, { userId: "elsewhere", operator: true }, NOW + DAY)) > 3000);
  const s = await see("elsewhere"); assert.deepEqual(s.sealLive, seal); assert.equal(s.rooms.length, 3); assert.equal(s.couples.length, 61);
});
