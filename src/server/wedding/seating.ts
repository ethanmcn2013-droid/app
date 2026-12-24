import { and, eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/server/db/schema";
import { weddingGuests, weddingSeatRules, weddingSeats, weddingSettings, weddingTables } from "@/server/db/schema";
import { GuestListError } from "@/server/wedding/guests";
import { COUPLE_PREFIX, RULES_MAX, TABLES_MAX, TABLE_NAME_MAX, isCoupleSeat, type SavedPlan, type SavedTable, type SeatRule, type SeatingState } from "@/lib/wedding/seating";

/**
 * Wedding tools: the seating plan, server side (19 Dec 2026).
 *
 * The screen saves the whole plan after each change (debounced): every
 * table, every seat in order and every rule, replaced inside the guarded
 * transaction. A plan for 150 dinner guests is a few hundred small rows, so
 * a replace is simpler and safer than a diff, and an Undo is just the plan
 * before. Table ids from the screen are short ("t3"), so the stored id is
 * prefixed with the Project id and stripped on the way back.
 *
 * Stale saves (21 Dec 2026): the plan has one revision, kept on the
 * wedding's settings row. A save names the revision it was made from and
 * claims the next one with a conditional update; if the other partner saved
 * first, nothing is written and the latest plan goes back to the screen.
 */

type Executor = Pick<LibSQLDatabase<typeof schema>, "select" | "insert" | "update" | "delete">;

const nowSeconds = () => Math.floor(Date.now() / 1000);
const CLIENT_ID = /^[A-Za-z0-9_-]{1,48}$/;
const storedId = (ws: string, id: string) => `${ws}~${id}`;
const clientId = (ws: string, id: string) => (id.startsWith(`${ws}~`) ? id.slice(ws.length + 1) : id);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export async function readSeatingWith(ex: Executor, workspaceId: string): Promise<SavedPlan> {
  const [tables, seats, rules] = await Promise.all([
    ex.select().from(weddingTables).where(eq(weddingTables.workspaceId, workspaceId)).orderBy(weddingTables.number, weddingTables.id),
    ex.select().from(weddingSeats).where(eq(weddingSeats.workspaceId, workspaceId)).orderBy(weddingSeats.position, weddingSeats.personId),
    ex.select().from(weddingSeatRules).where(eq(weddingSeatRules.workspaceId, workspaceId)).orderBy(weddingSeatRules.createdAt, weddingSeatRules.id),
  ]);
  const at: Record<string, string[]> = {};
  for (const table of tables) at[clientId(workspaceId, table.id)] = [];
  for (const seat of seats) at[clientId(workspaceId, seat.tableId)]?.push(seat.personId);
  return {
    tables: tables.map((t): SavedTable => ({
      id: clientId(workspaceId, t.id), number: t.number, name: t.name, shape: t.shape === "long" ? "long" : "round",
      places: t.places, x: t.x, y: t.y, oneSide: t.oneSide,
    })),
    at,
    rules: rules.map((r): SeatRule => ({ id: r.id, kind: r.kind === "together" ? "together" : "apart", a: r.guestA, b: r.guestB })),
  };
}

/** The plan with its revision and who saved it last. A wedding that has never saved a plan is revision 0. */
export async function readSeatingStateWith(ex: Executor, workspaceId: string): Promise<SeatingState> {
  const [plan, [row]] = await Promise.all([
    readSeatingWith(ex, workspaceId),
    ex.select({ revision: weddingSettings.seatingRevision, by: weddingSettings.seatingBy }).from(weddingSettings).where(eq(weddingSettings.workspaceId, workspaceId)).limit(1),
  ]);
  return { plan, revision: row?.revision ?? 0, by: row?.by ?? null };
}

export type SeatingSaved =
  | Readonly<{ saved: true; revision: number; tables: number; seats: number; rules: number }>
  | Readonly<{ saved: false; latest: SeatingState }>;

const refuse = (message: string): never => { throw new GuestListError("invalid", message); };

/**
 * Replaces the plan. Every person must be a guest on this wedding's list or
 * one of the couple's two places; anything else refuses the whole save, so an
 * id from another wedding can never be seated here. A window left open since
 * before 24 December 2026 names a place by account, so a member's still counts.
 */
export async function saveSeatingWith(
  ex: Executor,
  ctx: Readonly<{ workspaceId: string; memberIds: ReadonlySet<string>; actorUserId: string }>,
  plan: SavedPlan,
  expectedRevision: number,
): Promise<SeatingSaved> {
  const ws = ctx.workspaceId;
  const tables = Array.isArray(plan?.tables) ? plan.tables : refuse("That plan doesn’t look right.");
  const rules = Array.isArray(plan?.rules) ? plan.rules : [];
  if (tables.length > TABLES_MAX) refuse(`A plan can have up to ${TABLES_MAX} tables.`);
  if (rules.length > RULES_MAX) refuse("That is more rules than a plan can keep.");
  const guestIds = new Set((await ex.select({ id: weddingGuests.id }).from(weddingGuests).where(eq(weddingGuests.workspaceId, ws))).map((g) => g.id));
  const known = (person: unknown): person is string =>
    typeof person === "string" && (guestIds.has(person) || isCoupleSeat(person) || (person.startsWith(COUPLE_PREFIX) && ctx.memberIds.has(person.slice(COUPLE_PREFIX.length))));
  const ids = new Set<string>();
  for (const t of tables) {
    if (!t || typeof t.id !== "string" || !CLIENT_ID.test(t.id) || ids.has(t.id)) refuse("That plan doesn’t look right.");
    ids.add(t.id);
    if (!Number.isInteger(t.places) || t.places < 1 || t.places > 60) refuse("A table seats between 1 and 60.");
    if (!Number.isInteger(t.number) || t.number < 0 || t.number > 999) refuse("That plan doesn’t look right.");
    if (typeof t.name !== "string" || !t.name.trim() || t.name.length > TABLE_NAME_MAX) refuse("Give each table a short name.");
    if (t.shape !== "round" && t.shape !== "long") refuse("That plan doesn’t look right.");
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) refuse("That plan doesn’t look right.");
  }
  const seated = new Set<string>();
  const seatRows: (typeof weddingSeats.$inferInsert)[] = [];
  for (const [tableId, people] of Object.entries(plan.at ?? {})) {
    if (!ids.has(tableId) || !Array.isArray(people)) refuse("That plan doesn’t look right.");
    people.forEach((person, position) => {
      if (!known(person)) refuse("Someone in that plan isn’t on your guest list.");
      if (seated.has(person)) refuse("Someone is seated twice.");
      seated.add(person);
      seatRows.push({ workspaceId: ws, personId: person, tableId: storedId(ws, tableId), position });
    });
  }
  const pairs = new Set<string>();
  const ruleRows: (typeof weddingSeatRules.$inferInsert)[] = [];
  const now = nowSeconds();
  for (const rule of rules) {
    if (!rule || (rule.kind !== "together" && rule.kind !== "apart") || !known(rule.a) || !known(rule.b) || rule.a === rule.b) refuse("That rule doesn’t look right.");
    const key = [rule.a, rule.b].sort().join("|");
    if (pairs.has(key)) continue;
    pairs.add(key);
    ruleRows.push({ id: `wr-${crypto.randomUUID()}`, workspaceId: ws, kind: rule.kind, guestA: rule.a, guestB: rule.b, createdAt: now + ruleRows.length });
  }
  // Claim the next revision before writing anything. A save from an older
  // copy of the plan matches no row, so it writes nothing and gets the latest.
  const fresh = Number.isSafeInteger(expectedRevision) && expectedRevision >= 0;
  if (fresh) await ex.insert(weddingSettings).values({ workspaceId: ws, updatedAt: now }).onConflictDoNothing();
  const claimed = fresh
    ? await ex.update(weddingSettings).set({ seatingRevision: expectedRevision + 1, seatingBy: ctx.actorUserId })
      .where(and(eq(weddingSettings.workspaceId, ws), eq(weddingSettings.seatingRevision, expectedRevision)))
      .returning({ revision: weddingSettings.seatingRevision })
    : [];
  if (!claimed.length) return { saved: false, latest: await readSeatingStateWith(ex, ws) };
  await ex.delete(weddingSeats).where(eq(weddingSeats.workspaceId, ws));
  await ex.delete(weddingSeatRules).where(eq(weddingSeatRules.workspaceId, ws));
  await ex.delete(weddingTables).where(eq(weddingTables.workspaceId, ws));
  if (tables.length) {
    await ex.insert(weddingTables).values(tables.map((t) => ({
      id: storedId(ws, t.id), workspaceId: ws, number: t.number, name: t.name.trim(), shape: t.shape, places: t.places,
      x: clamp01(t.x), y: clamp01(t.y), oneSide: t.oneSide === true, createdAt: now, updatedAt: now,
    })));
  }
  for (let i = 0; i < seatRows.length; i += 200) await ex.insert(weddingSeats).values(seatRows.slice(i, i + 200));
  if (ruleRows.length) await ex.insert(weddingSeatRules).values(ruleRows);
  return { saved: true, revision: expectedRevision + 1, tables: tables.length, seats: seatRows.length, rules: ruleRows.length };
}
