import "server-only";

import { and, asc, eq, getTableColumns, inArray, sql, type SQL } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/server/db/schema";
import {
  meta, userPreferences, users, weddingCosts, weddingGuests, weddingHouseholds, weddingPayments, weddingQuotes, weddingRun, weddingRunLinks, weddingSeatRules, weddingSeats, weddingSettings, weddingSources, weddingTables, workspaceMembers, workspaces,
} from "@/server/db/schema";
import { PROJECT_DATE_COLUMNS, PROJECT_TARGET_ROW } from "@/server/db/wedding-day";
import { isUnnamedWedding, NAMING_COLUMNS } from "@/server/projects/wedding-name";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { GuestListError } from "@/server/wedding/guests";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { currencyOf } from "@/lib/money";
import { coupleOf } from "@/lib/wedding/couple";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import { projectOwnDay } from "@/lib/wedding/wedding-day";
import type { HouseholdRow, RowContext, WeddingRows } from "./rows";
import { digest } from "./rules";
import { apart, together, type Done } from "./told";

/**
 * The rows of one wedding, read and written in one go.
 *
 * The database is across a network, and it answers everything asked in one
 * tick, or in one batch, in one trip. So a wedding is one trip to read,
 * however many tables it has, and one to write.
 *
 * Nothing here decides who may. Whoever calls has proved the project, and
 * every statement carries its id. A row's id is its key in the whole table,
 * so a write over somebody else's row writes nothing, and is refused.
 */

export type ToolsDatabase = LibSQLDatabase<typeof schema>;
export type Reader = Pick<ToolsDatabase, "select">;
type Writer = Pick<ToolsDatabase, "insert" | "delete">;

export type Stored = Readonly<{
  rows: WeddingRows;
  context: RowContext;
  /** What the couple call it, or null while nobody has named it. */
  name: string | null;
  rev: number;
  isWedding: boolean;
  /** What was done last, and by whom (`told.ts`). It stands beside the wedding and is no part of it. */
  done: readonly Done[];
}>;

/* ---------- reading ---------- */

const PROJECT = { id: workspaces.id, name: workspaces.name, currency: workspaces.currency, target: meta.value, ...NAMING_COLUMNS, ...PROJECT_DATE_COLUMNS };
const facts = (ex: Reader, ws: string) => ex
  .select({ ...PROJECT, settings: weddingSettings })
  .from(workspaces)
  .leftJoin(users, eq(users.id, workspaces.ownerUserId))
  .leftJoin(meta, PROJECT_TARGET_ROW)
  .leftJoin(weddingSettings, eq(weddingSettings.workspaceId, workspaces.id))
  .where(eq(workspaces.id, ws))
  .limit(1);
/** The same with only a few of the settings: an open page asks for these every twenty seconds. */
const latest = (ex: Reader, ws: string) => ex
  .select({ ...PROJECT, settings: { revision: weddingSettings.revision, currency: weddingSettings.currency } })
  .from(workspaces)
  .leftJoin(users, eq(users.id, workspaces.ownerUserId))
  .leftJoin(meta, PROJECT_TARGET_ROW)
  .leftJoin(weddingSettings, eq(weddingSettings.workspaceId, workspaces.id))
  .where(eq(workspaces.id, ws))
  .limit(1);
const members = (ex: Reader, ws: string) => ex
  .select({ id: workspaceMembers.userId, role: workspaceMembers.role, name: users.name, zone: userPreferences.timeZone })
  .from(workspaceMembers)
  .innerJoin(users, eq(users.id, workspaceMembers.userId))
  .leftJoin(userPreferences, eq(userPreferences.userId, workspaceMembers.userId))
  .where(eq(workspaceMembers.workspaceId, ws))
  .orderBy(asc(workspaceMembers.joinedAt), asc(workspaceMembers.userId));

/** Everything a wedding is made of. */
const everything = (ex: Reader, ws: string) => [
  facts(ex, ws),
  members(ex, ws),
  ex.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, ws)),
  ex.select().from(weddingGuests).where(eq(weddingGuests.workspaceId, ws)),
  ex.select().from(weddingCosts).where(eq(weddingCosts.workspaceId, ws)),
  ex.select().from(weddingPayments).where(eq(weddingPayments.workspaceId, ws)),
  ex.select().from(weddingQuotes).where(eq(weddingQuotes.workspaceId, ws)),
  ex.select().from(weddingSources).where(eq(weddingSources.workspaceId, ws)),
  ex.select().from(weddingTables).where(eq(weddingTables.workspaceId, ws)),
  ex.select().from(weddingSeats).where(eq(weddingSeats.workspaceId, ws)),
  ex.select().from(weddingSeatRules).where(eq(weddingSeatRules.workspaceId, ws)),
  ex.select().from(weddingRun).where(eq(weddingRun.workspaceId, ws)),
  ex.select().from(weddingRunLinks).where(eq(weddingRunLinks.workspaceId, ws)),
] as const;

type Facts = Awaited<ReturnType<typeof facts>>[number];
type Project = Awaited<ReturnType<typeof latest>>[number];
type Member = Awaited<ReturnType<typeof members>>[number];

/** `reader`: whose day "today" is. Somebody who isn't signed in, a guest, reads it where the wedding's owner is. */
function contextOf(ws: string, project: Project, people: readonly Member[], reader: string | null, now: number): RowContext {
  const ordered = [...people.filter((m) => m.role === "owner"), ...people.filter((m) => m.role !== "owner")];
  const ordinal = dayOrdinalIn(validTimeZone((ordered.find((m) => m.id === reader) ?? ordered[0])?.zone));
  const dayOf = (seconds: number) => ordinalToIsoDate(ordinal(seconds * 1000));
  return {
    workspaceId: ws, today: dayOf(now), dayOf, day: projectOwnDay(project, project.target), couple: coupleOf(nameOf(project), project.ownerName),
    cur: currencyOf({ project: project.currency, wedding: project.settings?.currency }), accounts: ordered.map((m) => ({ id: m.id, name: m.name?.trim().split(/\s+/)[0] || null })),
  };
}
const nameOf = (project: Project): string | null => (isUnnamedWedding(project, project) ? null : project.name);

const storedOf = (ws: string, reader: string | null, now: number, project: Facts, people: readonly Member[], rows: Omit<WeddingRows, "settings">, { more, done } = apart(project.settings?.more ?? null)): Stored => ({
  rows: { settings: project.settings && { ...project.settings, more }, ...rows }, done, context: contextOf(ws, project, people, reader, now), name: nameOf(project), rev: project.settings?.revision ?? 0, isWedding: isWeddingWorkspace(project),
});

type All = Readonly<{ [K in keyof ReturnType<typeof everything>]: Awaited<ReturnType<typeof everything>[K]> }>;
const whole = (ws: string, reader: string | null, now: number, [[project], people, households, guests, costs, payments, quotes, sources, tables, seats, rules, [run], runLinks]: All): Stored | null =>
  project ? storedOf(ws, reader, now, project, people, { households, guests, costs, payments, quotes, sources, tables, seats, rules, run: run ?? null, runLinks }) : null;

const seconds = (): number => Math.floor(Date.now() / 1000);

/**
 * What the project says and the wedding doesn't: the names, the day, the
 * currency, and which day it is today. The revision only counts what is changed
 * in the wedding itself, so a page keeps this short sum beside it.
 */
export const projectSum = ({ couple, accounts, day, today, cur }: RowContext): string => digest({ couple, accounts, day, today, cur });

/** Enough to say whether a page has the newest: one trip. */
export async function readLatest(ex: Reader, ws: string, reader: string | null, now = seconds()): Promise<Readonly<{ rev: number; day: string }> | null> {
  const [[project], people] = await Promise.all([latest(ex, ws), members(ex, ws)]);
  return project ? { rev: project.settings?.revision ?? 0, day: projectSum(contextOf(ws, project, people, reader, now)) } : null;
}
/** The whole wedding inside a transaction: one trip. */
export async function readStoredWith(tx: Reader, ws: string, reader: string | null, now = seconds()): Promise<Stored | null> {
  return whole(ws, reader, now, (await Promise.all(everything(tx, ws))) as unknown as All);
}
/** The same outside of one: a batch, so that all of it is from the same moment. */
export async function readStored(database: Reader & Pick<ToolsDatabase, "batch">, ws: string, reader: string | null, now = seconds()): Promise<Stored | null> {
  return whole(ws, reader, now, (await database.batch(everything(database, ws))) as unknown as All);
}
/** One household with its people, and nothing of anybody else's. */
export async function readHouseholdWith(ex: Reader, ws: string, householdId: string, now = seconds()): Promise<Stored | null> {
  const [[project], people, households, guests] = await Promise.all([
    facts(ex, ws),
    members(ex, ws),
    ex.select().from(weddingHouseholds).where(and(eq(weddingHouseholds.workspaceId, ws), eq(weddingHouseholds.id, householdId))),
    ex.select().from(weddingGuests).where(and(eq(weddingGuests.workspaceId, ws), eq(weddingGuests.householdId, householdId))),
  ]);
  return project ? storedOf(ws, null, now, project, people, { households, guests, costs: [], payments: [], quotes: [], sources: [], tables: [], seats: [], rules: [], run: null, runLinks: [] }) : null;
}

/* ---------- writing ---------- */

type OwnTable = typeof weddingHouseholds | typeof weddingGuests | typeof weddingCosts | typeof weddingPayments | typeof weddingQuotes | typeof weddingSources | typeof weddingTables | typeof weddingSeatRules;
type Row = Readonly<{ id: string }>;

/** So many rows in one statement. */
const ROWS = 200;
const inLots = <T>(rows: readonly T[]): T[][] => Array.from({ length: Math.ceil(rows.length / ROWS) }, (_, i) => rows.slice(i * ROWS, (i + 1) * ROWS));

const news = new Map<object, Record<string, SQL>>();
/** Every column but the key gets what the new row says. */
function asNew(table: OwnTable | typeof weddingSeats | typeof weddingSettings | typeof weddingRun | typeof weddingRunLinks, key: readonly string[]): Record<string, SQL> {
  let set = news.get(table);
  if (!set) {
    set = Object.fromEntries(Object.entries(getTableColumns(table)).filter(([field]) => !key.includes(field)).map(([field, column]) => [field, sql`excluded.${sql.identifier(column.name)}`]));
    news.set(table, set);
  }
  return set;
}

/** New rows, and rows that say something else now. Each knows how many it has to have written. */
function put(tx: Writer, table: OwnTable, was: readonly Row[], is: readonly Row[]): Promise<boolean>[] {
  const had = new Set<Row>(was);
  // Every one of these tables has an id and a project, and that is all this needs to know about them.
  const one = table as typeof weddingGuests;
  return inLots(is.filter((row) => !had.has(row))).map(async (rows) => {
    const done = await tx.insert(one).values(rows as (typeof weddingGuests.$inferInsert)[])
      .onConflictDoUpdate({ target: one.id, set: asNew(table, ["id", "workspaceId"]), setWhere: eq(one.workspaceId, sql`excluded.workspace_id`) })
      .returning({ id: one.id });
    return done.length === rows.length;
  });
}
function drop(tx: Writer, table: OwnTable, ws: string, was: readonly Row[], is: readonly Row[]): Promise<unknown>[] {
  const now = new Set(is.map((row) => row.id));
  const one = table as typeof weddingGuests;
  return inLots(was.filter((row) => !now.has(row.id))).map(async (rows) => tx.delete(one).where(and(eq(one.workspaceId, ws), inArray(one.id, rows.map((row) => row.id)))));
}
function putSeats(tx: Writer, ws: string, was: WeddingRows["seats"], is: WeddingRows["seats"]): Promise<unknown>[] {
  const had = new Set(was);
  const now = new Set(is.map((row) => row.personId));
  return [
    ...inLots(is.filter((row) => !had.has(row))).map(async (rows) => tx.insert(weddingSeats).values(rows)
      .onConflictDoUpdate({ target: [weddingSeats.workspaceId, weddingSeats.personId], set: asNew(weddingSeats, ["workspaceId", "personId"]) })),
    ...inLots(was.filter((row) => !now.has(row.personId))).map(async (rows) => tx.delete(weddingSeats).where(and(eq(weddingSeats.workspaceId, ws), inArray(weddingSeats.personId, rows.map((row) => row.personId))))),
  ];
}

/** The run sheet is one row, and a link in it is only ever made or changed: with Undo the same one works again. */
function putRun(tx: Writer, was: WeddingRows, is: WeddingRows): Promise<unknown>[] {
  const had = new Set(was.runLinks), links = is.runLinks.filter((row) => !had.has(row));
  return [
    ...(is.run && is.run !== was.run ? [is.run] : []).map(async (row) => tx.insert(weddingRun).values(row).onConflictDoUpdate({ target: weddingRun.workspaceId, set: asNew(weddingRun, ["workspaceId"]) })),
    ...inLots(links).map(async (rows) => tx.insert(weddingRunLinks).values(rows).onConflictDoUpdate({ target: [weddingRunLinks.workspaceId, weddingRunLinks.personId], set: asNew(weddingRunLinks, ["workspaceId", "personId"]) })),
  ];
}

/** The database is busy, or it can't be reached: the same again in a while can go well. Anything else would go wrong in the same way. */
export function isAway(error: unknown): boolean {
  const { code, cause } = (error ?? {}) as { code?: unknown; cause?: unknown };
  return typeof code === "string" ? !/CONSTRAINT|TOOBIG|RANGE|MISMATCH/.test(code) : cause ? isAway(cause) : false;
}

const sameList = (was: readonly object[], is: readonly object[]): boolean => {
  const had = new Set(was);
  return was.length === is.length && is.every((row) => had.has(row));
};

/** Whether two sets of rows say the same: `toRows` gives back the very same object for a row that does. */
export const sameRows = (was: WeddingRows, is: WeddingRows): boolean =>
  was.settings === is.settings && was.run === is.run && (Object.keys(was) as (keyof WeddingRows)[]).every((k) => k === "settings" || k === "run" || sameList(was[k], is[k]));

/** Households whose reply links are new, and nothing else about them. Nobody has to hear of it. */
export async function writeHouseholdsWith(tx: Writer, was: readonly HouseholdRow[], is: readonly HouseholdRow[]): Promise<void> {
  await Promise.all(put(tx, weddingHouseholds, was, is));
}

/**
 * Writes what differs, all in one trip, and gives the wedding its next
 * revision. Parents come before their children and go after them, so this holds with foreign keys on or off.
 */
export async function writeStoredWith(tx: Writer, stored: Stored, is: WeddingRows, by: string | null, more: Readonly<{ recentSaves?: string | null; now?: number; done?: readonly Done[] }> = {}): Promise<number> {
  const { rows: was, context: { workspaceId: ws } } = stored;
  if (!is.settings) throw new GuestListError("invalid", "That didn’t save. Nothing was changed. Try again.");
  const rev = stored.rev + 1;
  const now = more.now ?? seconds();
  const plan = sameList(was.tables, is.tables) && sameList(was.seats, is.seats) && sameList(was.rules, is.rules);
  const settings: typeof weddingSettings.$inferInsert = {
    ...is.settings, more: together(is.settings.more, [...stored.done, ...(more.done ?? [])]), updatedAt: now, revision: rev, ...(more.recentSaves !== undefined && { recentSaves: more.recentSaves }),
    // The screens from before ask only for this one, and refuse a plan that was made from an older one.
    ...(!plan && { seatingRevision: (was.settings?.seatingRevision ?? 0) + 1, seatingBy: by }),
  };
  const written = await Promise.all([
    ...put(tx, weddingHouseholds, was.households, is.households), ...put(tx, weddingGuests, was.guests, is.guests),
    ...put(tx, weddingCosts, was.costs, is.costs), ...put(tx, weddingPayments, was.payments, is.payments), ...put(tx, weddingQuotes, was.quotes, is.quotes), ...put(tx, weddingSources, was.sources, is.sources),
    ...put(tx, weddingTables, was.tables, is.tables), ...putSeats(tx, ws, was.seats, is.seats), ...put(tx, weddingSeatRules, was.rules, is.rules),
    ...drop(tx, weddingSeatRules, ws, was.rules, is.rules), ...drop(tx, weddingTables, ws, was.tables, is.tables),
    ...drop(tx, weddingSources, ws, was.sources, is.sources), ...drop(tx, weddingQuotes, ws, was.quotes, is.quotes), ...drop(tx, weddingPayments, ws, was.payments, is.payments), ...drop(tx, weddingCosts, ws, was.costs, is.costs),
    ...drop(tx, weddingGuests, ws, was.guests, is.guests), ...drop(tx, weddingHouseholds, ws, was.households, is.households), ...putRun(tx, was, is),
    tx.insert(weddingSettings).values(settings).onConflictDoUpdate({ target: weddingSettings.workspaceId, set: asNew(weddingSettings, ["workspaceId"]) }),
  ]);
  if (written.includes(false)) throw new GuestListError("invalid", "That didn’t save. Nothing was changed. Try again.");
  return rev;
}
