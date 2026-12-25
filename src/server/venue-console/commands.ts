import "server-only";
import { and, count, eq, gte, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { organisationEvents, organisationInvitations, organisationLayouts, organisationLayoutVersions, organisationMembers, organisationPlans, organisationRooms, organisations, users } from "@/server/db/schema";
import { bag, cleanPlan, cleanRoom, cleanSeal, day, email, id, list, NotClean, num, whole, words } from "@/lib/venue-console/clean";
import { allowanceYear, irishDay, plus } from "@/lib/venue-console/days";
import { venuePlansOn } from "@/lib/venue-console/flags";
import type { RecordDetail } from "@/lib/venue-console/record";
import type { Plan, Room } from "@/lib/venue-console/room";
import { can, ROLES, type Role, type Snapshot, type VenueCommand, type VenueMade, type VenueReply } from "@/lib/venue-console/types";
import { APP_ORIGIN } from "@/lib/product-urls";
import { opLog } from "@/server/operational-log";
import { hashInviteToken, need, newId, newInviteToken, refuse, seatOf, VenueRefusal, type Seat, type VenueDb, type VenueTx } from "./access";
import { eligible, forgetUnmade, newIssuanceIds, noticeStarts, planCode, stopPlanCode } from "./plans";
import { isSampleUser } from "./sample-team";

/**
 * Every change a venue can make. One command is one immediate transaction:
 * it reads the person's membership again, checks their role, then writes and
 * records what happened. A command names rows by id, and every id is matched
 * inside the person's own venue, so another venue's id matches nothing.
 */
const INVITE_DAYS = 7;
const MOST = { rooms: 40, layouts: 200, invites: 100, versions: 200 } as const;
type Args<K extends VenueCommand["do"]> = Record<Exclude<keyof Extract<VenueCommand, { do: K }>, "do">, unknown>;
type Ctx = Readonly<{ tx: VenueTx; seat: Seat; now: number; today: string; org: string }>;

const planLink = (code: string) => `${APP_ORIGIN}/redeem/${code}`;
const inviteLink = (token: string) => `${APP_ORIGIN}/venue/join/${token}`;

export async function recordWith(tx: Pick<VenueTx, "insert">, organisationId: string, kind: string, detail: RecordDetail = {}, by: { member?: string; plan?: string | null } = {}, now = Date.now()) {
  await tx.insert(organisationEvents).values({ id: newId("oe"), organisationId, kind, actorMemberId: by.member ?? null, planId: by.plan ?? null, detail: JSON.stringify(detail), createdAt: now });
}

export async function runVenueCommand(db: VenueDb, userId: string, raw: unknown, now = Date.now()): Promise<VenueReply> {
  try {
    const command = bag(raw), kind = command.do;
    if (kind === "give" || kind === "plan_link" || kind === "withdraw") return { ok: true, made: await PLANS[kind](db, userId, command, now) };
    if (typeof kind !== "string" || !Object.hasOwn(WRITES, kind)) return refuse("invalid", "That change was not understood.");
    const made = await db.transaction(async (tx) => {
      const seat = await seatOf(tx as unknown as VenueDb, userId);
      if (!seat) return refuse("forbidden", "You no longer have access to this venue.");
      return WRITES[kind as keyof typeof WRITES]({ tx, seat, now, today: irishDay(now), org: seat.organisation.id }, command as never);
    }, { behavior: "immediate" });
    return { ok: true, ...(made ? { made } : {}) };
  } catch (error) {
    if (error instanceof VenueRefusal) return { ok: false, reason: error.reason, message: error.message };
    if (error instanceof NotClean) return { ok: false, reason: "invalid", message: "Something in that was not filled in properly. Nothing was changed." };
    // The name only: a message can carry a couple's details or a code.
    opLog("error", "venue_console", "Change failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return { ok: false, reason: "unavailable", message: "That did not save. Nothing was changed. Try again." };
  }
}

// ── Plans. A gift code is made in its own transaction, so these three work in steps. ──

async function myPlan(tx: Pick<VenueTx, "select">, org: string, planId: unknown) {
  const [plan] = await tx.select().from(organisationPlans).where(and(eq(organisationPlans.id, id(planId)), eq(organisationPlans.organisationId, org), isNull(organisationPlans.withdrawnAt)));
  return plan ?? refuse("invalid", "That couple is no longer on your list.");
}
const optional = (v: unknown, most: number, lines = false) => (v === undefined || v === null ? null : words(v, most, 0, lines) || null);
const mail = (v: unknown) => (typeof v === "string" && v.trim() ? email(v) : null);
const couple = (c: { a?: unknown; b?: unknown; date?: unknown }) => ({ nameA: words(c.a, 60, 1), nameB: words(c.b, 60, 1), weddingDate: c.date === null ? null : day(c.date) });
async function seatFor(db: Pick<VenueTx, "select">, userId: string) {
  const seat = await seatOf(db as VenueDb, userId);
  if (!seat) return refuse("forbidden", "You no longer have access to this venue.");
  need(seat, "give");
  return seat;
}
async function carerIn(tx: Pick<VenueTx, "select">, org: string, member: unknown): Promise<string> {
  const [m] = await tx.select().from(organisationMembers).where(and(eq(organisationMembers.id, id(member)), eq(organisationMembers.organisationId, org), isNull(organisationMembers.pausedAt)));
  return m && can(m.role, "couples") ? m.id : refuse("invalid", "That person cannot look after couples. Choose someone else.");
}

const PLANS = {
  async give(db: VenueDb, userId: string, c: Record<string, unknown>, now: number): Promise<VenueMade> {
    if (!venuePlansOn()) return refuse("unavailable", "Plans cannot be given just now.");
    const requestKey = id(c.key); if (requestKey.length < 8) return refuse("invalid", "That change was not understood.");
    const names = couple(c as never);
    const made = await db.transaction(async (tx) => {
      const seat = await seatFor(tx, userId), o = seat.organisation;
      if (o.standing === "cancelled") return refuse("forbidden", "Your venue’s plan has ended, so new plans cannot be given.");
      eligible(o, now);
      const [again] = await tx.select().from(organisationPlans).where(and(eq(organisationPlans.organisationId, o.id), eq(organisationPlans.requestKey, requestKey)));
      if (again) return { o, plan: again };
      const year = allowanceYear(o.joinedOn, irishDay(now));
      const used = (await tx.select({ at: organisationPlans.createdAt }).from(organisationPlans).where(and(eq(organisationPlans.organisationId, o.id), isNull(organisationPlans.withdrawnAt), gte(organisationPlans.createdAt, Date.parse(`${plus(year.start, -1)}T00:00:00Z`))))).filter((p) => irishDay(p.at) >= year.start).length;
      if (used >= o.allowance) return refuse("limit", `You have given all ${o.allowance} plans for this year.`);
      const ids = newIssuanceIds(), plan = {
        id: newId("op"), organisationId: o.id, requestKey, issuanceId: ids.issuanceId, licenceCodeId: ids.licenceCodeId, ...names,
        email: mail(c.email), phone: optional(c.phone, 40), notes: optional(c.notes, 4000, true), carerMemberId: await carerIn(tx, o.id, c.carer), createdAt: now,
      };
      await tx.insert(organisationPlans).values(plan);
      await recordWith(tx, o.id, "plan_given", {}, { member: seat.member.id, plan: plan.id }, now);
      const [row] = await tx.select().from(organisationPlans).where(eq(organisationPlans.id, plan.id));
      return { o, plan: row! };
    }, { behavior: "immediate" });
    if (made.plan.withdrawnAt) return refuse("invalid", "That plan was withdrawn.");
    try { return { id: made.plan.id, link: planLink(await planCode(db, made.o, made.plan, now)) }; } catch (error) {
      await forgetUnmade(db, made.plan); // So a gift that was refused is not counted, and not on the list.
      throw error;
    }
  },
  async plan_link(db: VenueDb, userId: string, c: Record<string, unknown>, now: number): Promise<VenueMade> {
    const seat = await seatFor(db, userId), plan = await myPlan(db, seat.organisation.id, c.id);
    if (plan.startedOn) return refuse("started", "They have started, so the link has done its job.");
    if (seat.organisation.standing === "cancelled") return refuse("forbidden", "Your venue’s plan has ended, so its links are no longer given out.");
    const link = planLink(await planCode(db, seat.organisation, plan, now));
    await recordWith(db, seat.organisation.id, "plan_link", {}, { member: seat.member.id, plan: plan.id }, now);
    return { id: plan.id, link };
  },
  async withdraw(db: VenueDb, userId: string, c: Record<string, unknown>, now: number): Promise<VenueMade> {
    const seat = await seatFor(db, userId), o = seat.organisation, plan = await myPlan(db, o.id, c.id);
    if (plan.startedOn || !(await stopPlanCode(db, o, plan, now))) {
      await noticeStarts(db, o);
      return refuse("started", "They have just started their plan, so it is theirs to keep.");
    }
    await db.transaction(async (tx) => {
      // What the venue wrote about them goes with the plan.
      await tx.update(organisationPlans).set({ withdrawnAt: now, email: null, phone: null, notes: null, offerLayoutId: null, offerVersion: null, offerOn: null }).where(and(eq(organisationPlans.id, plan.id), eq(organisationPlans.organisationId, o.id)));
      await recordWith(tx, o.id, "plan_withdrawn", {}, { member: seat.member.id, plan: plan.id }, now);
    }, { behavior: "immediate" });
    // A link asked for in the same moment: made before this line it is stopped
    // here, made after it `planCode` sees the plan is withdrawn and stops it.
    await stopPlanCode(db, o, plan, now);
    return { id: plan.id };
  },
};

// ── Everything else. ──

const say = (c: Ctx, kind: string, detail: RecordDetail = {}, plan: string | null = null) => recordWith(c.tx, c.org, kind, detail, { member: c.seat.member.id, plan }, c.now);
const setPlan = (c: Ctx, planId: string, set: Partial<typeof organisationPlans.$inferInsert>) => c.tx.update(organisationPlans).set(set).where(and(eq(organisationPlans.id, planId), eq(organisationPlans.organisationId, c.org)));
const noOffer = { offerLayoutId: null, offerVersion: null, offerOn: null };

async function myLayout(c: Ctx, layoutId: unknown) {
  const [l] = await c.tx.select().from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, id(layoutId))));
  return l ?? refuse("stale", "Someone on your team has deleted that layout.");
}
async function myRoom(c: Ctx, roomId: string): Promise<Room> {
  const [r] = await c.tx.select().from(organisationRooms).where(and(eq(organisationRooms.organisationId, c.org), eq(organisationRooms.id, roomId)));
  return r ? (JSON.parse(r.data) as Room) : refuse("invalid", "That room is no longer there.");
}
async function myMember(c: Ctx, memberId: unknown) {
  const [m] = await c.tx.select().from(organisationMembers).where(and(eq(organisationMembers.organisationId, c.org), eq(organisationMembers.id, id(memberId))));
  if (!m) return refuse("invalid", "That person is no longer on the team.");
  if (m.role === "owner") need(c.seat, "owners");
  return m;
}
/** A venue always keeps one owner who can sign in. */
async function anotherOwner(c: Ctx, not: string) {
  const others = await c.tx.select({ userId: organisationMembers.userId }).from(organisationMembers).where(and(eq(organisationMembers.organisationId, c.org), eq(organisationMembers.role, "owner"), isNull(organisationMembers.pausedAt), ne(organisationMembers.id, not)));
  if (!others.length) refuse("invalid", "A venue always keeps one owner. Make someone else an owner first.");
  if (others.every((o) => isSampleUser(o.userId))) refuse("invalid", "The other owners of this test venue are invented and cannot sign in, so you stay its owner.");
}
const role = (v: unknown): Role => ROLES.find((r) => r.id === v)?.id ?? refuse("invalid", "Choose a role.");
const revise = (l: { revision: number }, expected: unknown) => { if (l.revision !== expected) refuse("stale", "Someone on your team changed this layout while you had it open. Here is theirs."); };
/** Couples still to marry whose room this is, or `ever` for those already married too. */
const using = (c: Ctx, layoutId: string, ever = false) => c.tx.select().from(organisationPlans).where(and(eq(organisationPlans.organisationId, c.org), isNull(organisationPlans.withdrawnAt), eq(organisationPlans.layoutId, layoutId), ever ? undefined : or(isNull(organisationPlans.weddingDate), gte(organisationPlans.weddingDate, c.today))));
async function publishVersion(c: Ctx, l: typeof organisationLayouts.$inferSelect, set: { name: string; offered: boolean }) {
  const [top] = await c.tx.select({ v: sql<number | null>`max(${organisationLayoutVersions.version})` }).from(organisationLayoutVersions).where(and(eq(organisationLayoutVersions.organisationId, c.org), eq(organisationLayoutVersions.layoutId, l.id)));
  const version = (top?.v ?? 0) + 1; if (version > MOST.versions) refuse("limit", "This layout has been published as often as it can be. Copy it and carry on with the copy.");
  const snapshot: Omit<Snapshot, "version" | "on"> = { plan: JSON.parse(l.plan) as Plan, room: await myRoom(c, l.roomId), name: set.name, note: l.note, canMove: l.canMove };
  await c.tx.insert(organisationLayoutVersions).values({ organisationId: c.org, layoutId: l.id, version, publishedOn: c.today, snapshot: JSON.stringify(snapshot) });
  await c.tx.update(organisationLayouts).set({ name: set.name, offered: set.offered, publishedVersion: version, askedOn: null, askedByMemberId: null, revision: l.revision + 1, updatedAt: c.now }).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, l.id)));
  return version;
}
async function newInvite(c: Ctx, address: string, as: Role) {
  const token = newInviteToken();
  const fresh = { role: as, tokenHash: hashInviteToken(token), invitedBy: c.seat.member.id, createdAt: c.now, expiresAt: c.now + INVITE_DAYS * 86_400_000 };
  await c.tx.insert(organisationInvitations).values({ id: newId("oi"), organisationId: c.org, email: address, ...fresh })
    .onConflictDoUpdate({ target: [organisationInvitations.organisationId, organisationInvitations.email], set: fresh });
  return { email: address, link: inviteLink(token) };
}

const WRITES: { [K in Exclude<VenueCommand["do"], keyof typeof PLANS>]: (c: Ctx, a: Args<K>) => Promise<VenueMade | void> } = {
  async couple_save(c, a) {
    need(c.seat, "give"); const plan = await myPlan(c.tx, c.org, a.id);
    await setPlan(c, plan.id, { ...couple(a), email: mail(a.email), phone: optional(a.phone, 40) }); await say(c, "couple_saved", {}, plan.id);
  },
  async couple_notes(c, a) { need(c.seat, "couples"); await setPlan(c, (await myPlan(c.tx, c.org, a.id)).id, { notes: optional(a.notes, 4000, true) }); },
  async couple_carer(c, a) {
    need(c.seat, "couples"); const plan = await myPlan(c.tx, c.org, a.id);
    await setPlan(c, plan.id, { carerMemberId: await carerIn(c.tx, c.org, a.carer) }); await say(c, "couple_carer", {}, plan.id);
  },
  async count_set(c, a) {
    need(c.seat, "couples"); const plan = await myPlan(c.tx, c.org, a.id), n = whole(a.n, 1, 2000);
    await setPlan(c, plan.id, { coming: n }); await say(c, "count_set", { n }, plan.id);
  },
  async count_ask(c, a) {
    need(c.seat, "couples"); const ids = [...new Set(list(a.ids, 200).map(id))]; if (!ids.length) return;
    const done = await c.tx.update(organisationPlans).set({ comingAskedOn: c.today }).where(and(eq(organisationPlans.organisationId, c.org), inArray(organisationPlans.id, ids), isNull(organisationPlans.withdrawnAt), isNotNull(organisationPlans.startedOn))).returning({ id: organisationPlans.id });
    if (!done.length) refuse("invalid", "They have not started their plan yet, so they would not see it.");
    await say(c, "count_asked", { n: done.length }, done.length === 1 ? done[0]!.id : null);
  },
  async offer_yes(c, a) {
    need(c.seat, "couples"); const plan = await myPlan(c.tx, c.org, a.id); if (!plan.offerLayoutId) return refuse("stale", "Nothing is waiting for their answer.");
    await setPlan(c, plan.id, { layoutId: plan.offerLayoutId, layoutVersion: plan.offerVersion, layoutOn: c.today, ...noOffer }); await say(c, "offer_yes", {}, plan.id);
  },
  async offer_back(c, a) { need(c.seat, "couples"); const plan = await myPlan(c.tx, c.org, a.id); await setPlan(c, plan.id, noOffer); await say(c, "offer_back", {}, plan.id); },

  async layout_save(c, a) {
    need(c.seat, "draft"); const l = bag(a.layout), layoutId = id(l.id), only = l.only === undefined ? null : (await myPlan(c.tx, c.org, l.only)).id;
    const roomId = id(l.roomId); await myRoom(c, roomId);
    const set = { roomId, name: words(l.name, 160) || "Untitled layout", note: words(l.note, 400, 0, true), canMove: l.canMove !== false, plan: JSON.stringify(cleanPlan(l.plan)), guests: l.guests === undefined ? null : whole(num(l.guests, 0, 2000), 0, 2000), hand: l.hand === true, updatedAt: c.now };
    const mine = and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, layoutId));
    const [was] = await c.tx.select().from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, layoutId)));
    if (was) {
      revise(was, a.revision); if (was.onlyPlanId !== only) refuse("invalid", "That layout belongs to someone else.");
      await c.tx.update(organisationLayouts).set({ ...set, revision: was.revision + 1 }).where(mine); return { revision: was.revision + 1 };
    }
    if (a.revision !== null) refuse("stale", "Someone on your team has deleted that layout.");
    const [n] = await c.tx.select({ n: count() }).from(organisationLayouts).where(eq(organisationLayouts.organisationId, c.org)); if ((n?.n ?? 0) >= MOST.layouts) refuse("limit", `A venue can keep ${MOST.layouts} layouts. Delete one you no longer use.`);
    await c.tx.insert(organisationLayouts).values({ organisationId: c.org, id: layoutId, ...set, onlyPlanId: only, revision: 1, createdAt: c.now });
    if (!only) await say(c, "layout_started"); return { revision: 1 };
  },
  async layout_publish(c, a) {
    need(c.seat, "publish"); const l = await myLayout(c, a.id), name = words(a.name, 32, 1); revise(l, a.revision); if (l.onlyPlanId) return refuse("invalid", "That room is for one couple only.");
    const [same] = await c.tx.select({ id: organisationLayouts.id }).from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.roomId, l.roomId), eq(organisationLayouts.offered, true), ne(organisationLayouts.id, l.id), sql`lower(${organisationLayouts.name}) = ${name.toLowerCase()}`)); if (same) refuse("invalid", `You already offer ${name} in that room. Couples would see two the same.`);
    const version = await publishVersion(c, l, { name, offered: true });
    if (a.tell === true) {
      // Not those with a room of their own, nor anyone marrying within the week.
      const own = new Set((await c.tx.select({ plan: organisationLayouts.onlyPlanId }).from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), isNotNull(organisationLayouts.onlyPlanId)))).map((x) => x.plan));
      const ask = (await using(c, l.id)).filter((p) => p.weddingDate && p.weddingDate > plus(c.today, 7) && !own.has(p.id)).map((p) => p.id);
      if (ask.length) await c.tx.update(organisationPlans).set({ offerLayoutId: l.id, offerVersion: version, offerOn: c.today }).where(and(eq(organisationPlans.organisationId, c.org), inArray(organisationPlans.id, ask)));
    }
    await say(c, "layout_published", { name, version }); return { version, revision: l.revision + 1 };
  },
  async own_send(c, a) {
    need(c.seat, "couples"); need(c.seat, "draft"); const l = await myLayout(c, a.id); revise(l, a.revision); if (!l.onlyPlanId) return refuse("invalid", "That layout is for every couple."); const plan = await myPlan(c.tx, c.org, l.onlyPlanId);
    const version = await publishVersion(c, l, { name: l.name, offered: false });
    await setPlan(c, plan.id, { offerLayoutId: l.id, offerVersion: version, offerOn: c.today }); await say(c, "own_sent", {}, plan.id); return { version, revision: l.revision + 1 };
  },
  async layout_offer(c, a) {
    need(c.seat, "publish"); const l = await myLayout(c, a.id), offered = a.on === true; if (offered && (!l.publishedVersion || l.onlyPlanId)) return refuse("invalid", "Publish it first.");
    await c.tx.update(organisationLayouts).set({ offered, updatedAt: c.now }).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, l.id))); await say(c, offered ? "layout_offered" : "layout_stopped", { name: l.name });
  },
  async layout_ask(c, a) {
    need(c.seat, "draft"); const l = await myLayout(c, a.id); if (l.onlyPlanId) return refuse("invalid", "That room is for one couple only."); await c.tx.update(organisationLayouts).set({ askedOn: c.today, askedByMemberId: c.seat.member.id }).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.id, l.id))); await say(c, "layout_asked", { name: l.name });
  },
  async layout_delete(c, a) {
    const l = await myLayout(c, a.id); need(c.seat, l.publishedVersion && !l.onlyPlanId ? "publish" : "draft");
    if ((await using(c, l.id, true)).length) return refuse("invalid", "A couple has chosen this layout, so it has to stay. You can stop offering it.");
    await dropLayouts(c, [l.id]); await say(c, l.onlyPlanId ? "own_deleted" : "layout_deleted", l.onlyPlanId ? {} : { name: l.name }, l.onlyPlanId);
  },
  async room_save(c, a) {
    need(c.seat, "draft"); const room = cleanRoom(a.room), mine = and(eq(organisationRooms.organisationId, c.org), eq(organisationRooms.id, room.id));
    const all = await c.tx.select({ id: organisationRooms.id }).from(organisationRooms).where(eq(organisationRooms.organisationId, c.org)), was = all.some((r) => r.id === room.id); if (!was && all.length >= MOST.rooms) return refuse("limit", `A venue can keep ${MOST.rooms} rooms.`);
    if (was) await c.tx.update(organisationRooms).set({ data: JSON.stringify(room), updatedAt: c.now }).where(mine); else await c.tx.insert(organisationRooms).values({ organisationId: c.org, id: room.id, data: JSON.stringify(room), createdAt: c.now, updatedAt: c.now });
    await say(c, was ? "room_changed" : "room_added", { name: room.name });
  },
  async room_delete(c, a) {
    need(c.seat, "publish"); const room = await myRoom(c, id(a.id)); const inside = await c.tx.select({ id: organisationLayouts.id }).from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), eq(organisationLayouts.roomId, room.id)));
    for (const l of inside) if ((await using(c, l.id, true)).length) return refuse("invalid", "Couples have layouts in this room, so it cannot be deleted.");
    await dropLayouts(c, inside.map((l) => l.id)); await c.tx.delete(organisationRooms).where(and(eq(organisationRooms.organisationId, c.org), eq(organisationRooms.id, room.id))); await say(c, "room_deleted", { name: room.name });
  },

  async seal_save(c, a) { need(c.seat, "seal"); await c.tx.update(organisations).set({ sealDraft: JSON.stringify(cleanSeal(a.seal, c.seat.organisation.name)), updatedAt: c.now }).where(eq(organisations.id, c.org)); },
  async seal_use(c, a) {
    need(c.seat, "seal"); const seal = JSON.stringify(cleanSeal(a.seal, c.seat.organisation.name));
    await c.tx.update(organisations).set({ sealDraft: null, sealLive: seal, sealVersion: c.seat.organisation.sealVersion + 1, updatedAt: c.now }).where(eq(organisations.id, c.org)); await say(c, "seal_used");
  },

  async invite(c, a) {
    need(c.seat, "team"); const as = role(a.role); if (as === "owner") need(c.seat, "owners"); const emails = [...new Set(list(a.emails, 20).map(email))]; if (!emails.length) return refuse("invalid", "Add at least one email.");
    const here = new Set((await c.tx.select({ email: users.email }).from(organisationMembers).innerJoin(users, eq(users.id, organisationMembers.userId)).where(eq(organisationMembers.organisationId, c.org))).map((u) => u.email?.toLowerCase()));
    const open = await c.tx.select().from(organisationInvitations).where(eq(organisationInvitations.organisationId, c.org)); if (open.filter((i) => i.expiresAt > c.now).length + emails.length > MOST.invites) return refuse("limit", "There are too many open invitations. Cancel some first.");
    // Someone already asked to be an owner is not quietly asked again as something else.
    const fresh = emails.filter((e) => !here.has(e) && !open.some((i) => i.email === e && i.expiresAt > c.now)); if (!fresh.length) return refuse("invalid", "They are on the team or invited already.");
    const links = []; for (const e of fresh) links.push(await newInvite(c, e, as));
    await say(c, "invited", { n: links.length, role: as }); return { links };
  },
  async invite_link(c, a) {
    need(c.seat, "team"); const [i] = await c.tx.select().from(organisationInvitations).where(and(eq(organisationInvitations.organisationId, c.org), eq(organisationInvitations.id, id(a.id)))); if (!i) return refuse("stale", "That invitation has been used or cancelled."); if (i.role === "owner") need(c.seat, "owners");
    const made = await newInvite(c, i.email, i.role); await say(c, "invite_link"); return { links: [made] };
  },
  async invite_cancel(c, a) {
    need(c.seat, "team"); const [i] = await c.tx.select().from(organisationInvitations).where(and(eq(organisationInvitations.organisationId, c.org), eq(organisationInvitations.id, id(a.id)))); if (i?.role === "owner") need(c.seat, "owners");
    await c.tx.delete(organisationInvitations).where(and(eq(organisationInvitations.organisationId, c.org), eq(organisationInvitations.id, id(a.id)))); await say(c, "invite_cancelled"); },
  async member_role(c, a) {
    need(c.seat, "team"); const m = await myMember(c, a.id), next = role(a.role); if (next === m.role) return; if (next === "owner") need(c.seat, "owners"); if (m.role === "owner") await anotherOwner(c, m.id);
    if (!can(next, "couples") && (await inCare(c, m.id))) refuse("invalid", "They look after couples. Give those to someone else first.");
    await stopInvites(c, m, next);
    await c.tx.update(organisationMembers).set({ role: next }).where(and(eq(organisationMembers.organisationId, c.org), eq(organisationMembers.id, m.id))); await say(c, "role_changed", { role: next });
  },
  async member_pause(c, a) {
    need(c.seat, "team"); const m = await myMember(c, a.id), paused = a.on === true; if (m.id === c.seat.member.id) return refuse("invalid", "You cannot pause yourself."); if (paused && m.role === "owner") await anotherOwner(c, m.id);
    if (paused) await stopInvites(c, m, null);
    await c.tx.update(organisationMembers).set({ pausedAt: paused ? c.now : null }).where(and(eq(organisationMembers.organisationId, c.org), eq(organisationMembers.id, m.id))); await say(c, paused ? "paused" : "unpaused");
  },
  async member_remove(c, a) {
    need(c.seat, "team"); const m = await myMember(c, a.id); if (m.id === c.seat.member.id) return refuse("invalid", "You cannot remove yourself."); if (m.role === "owner") await anotherOwner(c, m.id);
    const to = (await inCare(c, m.id)) ? await carerIn(c.tx, c.org, a.to) : null; if (to === m.id) return refuse("invalid", "Choose someone else to look after their couples.");
    await c.tx.update(organisationPlans).set({ carerMemberId: to }).where(and(eq(organisationPlans.organisationId, c.org), eq(organisationPlans.carerMemberId, m.id)));
    await stopInvites(c, m, null);
    await c.tx.delete(organisationMembers).where(and(eq(organisationMembers.organisationId, c.org), eq(organisationMembers.id, m.id))); await say(c, "removed");
  },
};
/** Someone who can no longer invite leaves no open link behind: not one they made, and not one to their own address. */
async function stopInvites(c: Ctx, m: { id: string; userId: string }, next: Role | null) {
  const [u] = await c.tx.select({ email: users.email }).from(users).where(eq(users.id, m.userId)), address = u?.email?.toLowerCase();
  const open = await c.tx.select().from(organisationInvitations).where(eq(organisationInvitations.organisationId, c.org));
  const gone = open.filter((i) => i.email === address || (i.invitedBy === m.id && !(next && can(next, "team") && (i.role !== "owner" || can(next, "owners"))))).map((i) => i.id);
  if (gone.length) await c.tx.delete(organisationInvitations).where(and(eq(organisationInvitations.organisationId, c.org), inArray(organisationInvitations.id, gone)));
}
async function inCare(c: Ctx, memberId: string): Promise<number> {
  const [n] = await c.tx.select({ n: count() }).from(organisationPlans).where(and(eq(organisationPlans.organisationId, c.org), isNull(organisationPlans.withdrawnAt), eq(organisationPlans.carerMemberId, memberId), or(isNull(organisationPlans.weddingDate), gte(organisationPlans.weddingDate, c.today)))); return n?.n ?? 0;
}
async function dropLayouts(c: Ctx, ids: string[]) {
  if (!ids.length) return;
  await c.tx.update(organisationPlans).set(noOffer).where(and(eq(organisationPlans.organisationId, c.org), inArray(organisationPlans.offerLayoutId, ids)));
  await c.tx.delete(organisationLayoutVersions).where(and(eq(organisationLayoutVersions.organisationId, c.org), inArray(organisationLayoutVersions.layoutId, ids)));
  await c.tx.delete(organisationLayouts).where(and(eq(organisationLayouts.organisationId, c.org), inArray(organisationLayouts.id, ids)));
}
