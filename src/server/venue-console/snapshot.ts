import "server-only";
import { and, count, countDistinct, desc, eq, gte, isNull } from "drizzle-orm";
import { organisationEvents, organisationInvitations, organisationLayouts, organisationLayoutVersions, organisationMembers, organisationPlans, organisationRooms, organisationUseDays, users } from "@/server/db/schema";
import { allowanceYear, irishDay, plus } from "@/lib/venue-console/days";
import { venuePlansOn, venueSealDrawingOn, venueUseCountsOn } from "@/lib/venue-console/flags";
import { recordLine } from "@/lib/venue-console/record";
import type { Plan, Room } from "@/lib/venue-console/room";
import { can, FEWEST, TOOLS, type Couple, type Layout, type SealSpec, type Snapshot, type ToolId, type UseTotals, type VenueState } from "@/lib/venue-console/types";
import type { Seat, VenueReader } from "./access";
import { samplePerson } from "./sample-team";

const read = <T>(json: string): T => JSON.parse(json) as T;

/**
 * Everything one person may see of their venue, and nothing they may not: a
 * viewer is never sent a couple's name, contact or notes, nor a draft layout.
 * What the console hides, it was not given.
 */
export async function readVenue(reader: VenueReader, seat: Seat, now = Date.now()): Promise<VenueState> {
  const { organisation: o, member } = seat, today = irishDay(now), year = allowanceYear(o.joinedOn, today);
  const seesCouples = can(member.role, "couples"), seesDrafts = can(member.role, "draft"), runsTeam = can(member.role, "team");
  const [people, invites, plans, rooms, layouts, versions, events] = await Promise.all([
    reader.select({ m: organisationMembers, name: users.name, email: users.email }).from(organisationMembers).leftJoin(users, eq(users.id, organisationMembers.userId)).where(eq(organisationMembers.organisationId, o.id)).orderBy(organisationMembers.createdAt),
    runsTeam ? reader.select().from(organisationInvitations).where(eq(organisationInvitations.organisationId, o.id)).orderBy(organisationInvitations.createdAt) : [],
    reader.select().from(organisationPlans).where(and(eq(organisationPlans.organisationId, o.id), isNull(organisationPlans.withdrawnAt))).orderBy(organisationPlans.createdAt),
    reader.select().from(organisationRooms).where(eq(organisationRooms.organisationId, o.id)).orderBy(organisationRooms.createdAt),
    reader.select().from(organisationLayouts).where(eq(organisationLayouts.organisationId, o.id)).orderBy(organisationLayouts.createdAt),
    reader.select().from(organisationLayoutVersions).where(eq(organisationLayoutVersions.organisationId, o.id)).orderBy(organisationLayoutVersions.version),
    reader.select().from(organisationEvents).where(eq(organisationEvents.organisationId, o.id)).orderBy(desc(organisationEvents.createdAt), desc(organisationEvents.id)).limit(60),
  ]);
  const snaps = new Map<string, Snapshot[]>();
  for (const v of versions) snaps.set(v.layoutId, [...(snaps.get(v.layoutId) ?? []), { ...read<Omit<Snapshot, "version" | "on">>(v.snapshot), version: v.version, on: v.publishedOn }]);
  const ref = (id: string | null, version: number | null, on: string | null) => (id && version && on ? { id, version, on } : undefined);
  const shown = layouts.filter((l) => seesDrafts || (l.offered && snaps.get(l.id)?.some((v) => v.version === l.publishedVersion))).map((l): Layout => {
    const all = snaps.get(l.id) ?? [], published = all.find((v) => v.version === l.publishedVersion) ?? null;
    const base = { id: l.id, roomId: l.roomId, revision: l.revision, published, offered: l.offered };
    if (!seesDrafts) return { ...base, name: published!.name, note: published!.note, canMove: published!.canMove, plan: published!.plan, versions: [published!] };
    return { ...base, name: l.name, note: l.note, canMove: l.canMove, plan: read<Plan>(l.plan), versions: all, ...(l.hand ? { hand: true } : {}), ...(l.guests === null ? {} : { guests: l.guests }), ...(l.onlyPlanId ? { only: l.onlyPlanId } : {}), ...(l.askedOn ? { asked: { who: l.askedByMemberId ?? "", on: l.askedOn } } : {}) };
  });
  const couples = plans.map((p, i): Couple => {
    const open = { date: p.weddingDate, state: p.startedOn ? "started" as const : "waiting" as const, given: irishDay(p.createdAt), layout: ref(p.layoutId, p.layoutVersion, p.layoutOn) };
    if (!seesCouples) return { ...open, id: `couple${i}`, a: "", b: "", email: "", carer: "" };
    return {
      ...open, id: p.id, a: p.nameA, b: p.nameB, email: p.email ?? "", carer: p.carerMemberId ?? "", started: p.startedOn ?? undefined, phone: p.phone ?? undefined, notes: p.notes ?? undefined,
      offer: ref(p.offerLayoutId, p.offerVersion, p.offerOn), coming: p.coming ?? undefined, asked: p.comingAskedOn ?? undefined,
      ...(p.sentCount && p.sentOn ? { sent: { n: p.sentCount, on: p.sentOn, ...(p.sentWas ? { was: p.sentWas } : {}) } } : {}),
    };
  });
  const seal = (json: string | null) => (json ? read<SealSpec>(json) : null);
  return {
    me: member.id, today, year, allowance: o.allowance, given: plans.filter((p) => { const d = irishDay(p.createdAt); return d >= year.start && d < year.renews; }).length,
    venue: { name: o.name, joined: o.joinedOn }, rooms: rooms.map((r) => read<Room>(r.data)), layouts: shown, couples,
    people: people.map(({ m, ...user }) => {
      const { name, email } = samplePerson(o, m.userId) ?? user;
      return { id: m.id, name: name || email || "A team member", email: email ?? "", role: m.role, joined: irishDay(m.createdAt), seen: m.lastSeenOn ?? "", ...(m.pausedAt ? { paused: true } : {}) };
    }),
    invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role, by: i.invitedBy ?? "", sent: irishDay(i.createdAt) })),
    // A viewer is not shown the name of a layout that was never published.
    log: events.filter((e) => seesDrafts || (e.kind !== "layout_asked" && e.kind !== "layout_deleted")).map((e) => ({ id: e.id, who: e.kind.startsWith("couple_") && !e.actorMemberId || e.kind === "count_sent" ? `couple:${seesCouples ? e.planId ?? "" : ""}` : e.actorMemberId ?? "", what: recordLine(e.kind, read(e.detail), seesCouples && e.actorMemberId ? e.planId : null), on: irishDay(e.createdAt) })),
    seal: can(member.role, "seal") ? seal(o.sealDraft) ?? seal(o.sealLive) : seal(o.sealLive), sealLive: seal(o.sealLive), sealVersion: o.sealVersion,
    // A test venue's couples are invented, so nobody has to be told that they are counted.
    use: venueUseCountsOn() || o.environment === "internal_test" ? await readUse(reader, o.id, year.start, today, plans) : null,
    may: { give: venuePlansOn() && o.standing !== "cancelled", draw: venueSealDrawingOn() },
  };
}

/** Totals only. Below three couples a number would point at somebody, so none is sent. */
async function readUse(reader: VenueReader, organisationId: string, from: string, today: string, plans: readonly { id: string; startedOn: string | null; weddingDate: string | null }[]): Promise<UseTotals | null> {
  if (plans.filter((p) => p.startedOn && (!p.weddingDate || p.weddingDate >= today)).length < FEWEST) return null;
  const t = organisationUseDays, mine = eq(t.organisationId, organisationId), soft = (n: number) => (n > 0 && n < FEWEST ? 1 : n);
  const since = (day: string) => Promise.all([
    reader.select({ tool: t.tool, n: countDistinct(t.planId) }).from(t).where(and(mine, gte(t.day, day))).groupBy(t.tool),
    reader.select({ n: countDistinct(t.planId) }).from(t).where(and(mine, gte(t.day, day))),
  ]);
  const [byTool, byDay, week, month] = await Promise.all([
    reader.select({ day: t.day, tool: t.tool, n: count() }).from(t).where(and(mine, gte(t.day, from))).groupBy(t.day, t.tool),
    reader.select({ day: t.day, n: countDistinct(t.planId) }).from(t).where(and(mine, gte(t.day, from))).groupBy(t.day),
    since(plus(today, -6)), since(plus(today, -29)),
  ]);
  const days: UseTotals["days"] = {};
  for (const d of byDay) days[d.day] = { all: soft(d.n) };
  for (const d of byTool) (days[d.day] ??= {})[d.tool] = soft(d.n);
  const total = ([tools, [all]]: Awaited<ReturnType<typeof since>>) => Object.fromEntries([["all", soft(all?.n ?? 0)], ...TOOLS.map((id) => [id, soft(tools.find((x) => x.tool === id)?.n ?? 0)])]) as Record<ToolId, number>;
  return { days, week: total(week), month: total(month) };
}
