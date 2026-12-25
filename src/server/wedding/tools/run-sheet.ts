import "server-only";

import { and, eq } from "drizzle-orm";
import { LATE_BY, type RunAnswer, type RunCall, type RunPress, type RunSheet } from "@/lib/wedding/tools/run-sheet";
import { calendarDateInTimeZone } from "@/lib/planning/dates";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { weddingRunLinks } from "@/server/db/schema";
import { opLog } from "@/server/operational-log";
import { hashShareToken, isShareSecretShape } from "@/server/share-token";
import type { ReplyLimiter } from "@/server/wedding/reply-limits";
import { raiseRevisionWith } from "@/server/wedding/revision";
import { holderAt, LATE, pressedIn, runRow, toWedding, type RowContext } from "./rows";
import { pressed, sheetOf } from "./rules";
import { findRunLinkWith, type FoundRunLink } from "./run-links";
import { readStored, readStoredWith, writeStoredWith, type ToolsDatabase } from "./stored";
import { doneByLink } from "./told";

/**
 * The run sheet for whoever has a link to it: no account, one phone, the
 * wedding day. What it says is worked out by the tools' own rules (`Run.sheet`).
 *
 *   sheetFor(W, id, over)                  all that leaves
 *   readPress(input)                       all that comes in
 *   sheetByLink(database, secret, rev)     what a page asks for, also every 30 seconds while it is seen
 *   pressByLink(database, secret, input)   what somebody pressed on it
 */

/* ---------- what leaves ---------- */

const callOf = ({ who, phone }: RunCall): RunCall => ({ who, phone });

/**
 * Field by field, so nothing new in a wedding or in the tools can ever slip out
 * by itself. Null for somebody who doesn't have the sheet. `over`: the day has
 * been. Then no guest's name, food or seat stays about on somebody's phone.
 */
export function sheetFor(W: Wedding, id: string, over = false): RunSheet | null {
  const s = sheetOf(W, id);
  return s && {
    v: 1,
    to: { name: s.to.name },
    title: s.title,
    couple: s.couple && [s.couple[0], s.couple[1]],
    day: s.day,
    place: s.place,
    where: s.where,
    late: s.late && { from: s.late.from, by: s.late.by, ...(s.late.who && { who: s.late.who }) },
    dinner: { n: s.dinner.n, children: s.dinner.children },
    later: { n: s.later.n },
    food: over ? [] : s.food.map(({ name, eats, allergy, table }) => ({ name, eats, allergy, table })),
    needs: over ? [] : s.needs.map(({ name, needs, table }) => ({ name, needs, table })),
    tables: over ? [] : s.tables.map(({ name, who }) => ({ name, who: [...who] })),
    loose: over ? [] : [...(s.loose ?? [])],
    calls: s.calls.map((c) => ({ ...callOf(c), name: c.name, id: c.id })),
    list: s.list.map((x) => ({
      id: x.id, at: x.at, plan: x.plan, late: x.late, long: x.long, end: x.end, usual: x.usual, fixed: x.fixed,
      what: x.what, where: x.where, who: [...x.who], mine: x.mine, note: x.note, call: x.call && callOf(x.call), n: x.n, done: x.done,
    })),
  };
}

/* ---------- what comes in ---------- */

/** 6 in the morning, after the night that belongs to the day. */
const NIGHT = 1800;
/** What was pressed without a signal can wait this long, in seconds. */
const WAITED = 48 * 3600;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const isWhole = (value: unknown, most: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most;

/** One press as the page sends it, or null when anything at all in it isn't what the page can say. */
export function readPress(input: unknown): (RunPress & Readonly<{ ago: number }>) | null {
  if (!isRecord(input)) return null;
  const { done, late, ago = 0, ...more } = input;
  if (Object.keys(more).length || (done === undefined) === (late === undefined) || !isWhole(ago, WAITED)) return null;
  if (done !== undefined) {
    if (!Array.isArray(done) || done.length !== 2) return null;
    const [id, minute] = done as unknown[];
    return typeof id === "string" && /^[\w-]{1,80}$/.test(id) && (minute === null || isWhole(minute, NIGHT)) ? { done: [id, minute], ago } : null;
  }
  if (late === null) return { late, ago };
  const by = isRecord(late) && Object.keys(late).length === 2 && isWhole(late.from, NIGHT) ? LATE_BY.find((n) => n === late.by) : undefined;
  return by ? { late: { from: (late as { from: number }).from, by }, ago } : null;
}

/** The clocks on earth are at most this many minutes ahead of each other. */
const AHEAD = 14 * 60;
/** What day it is in a zone that is only guessed. One that is none says nothing, and that is before any day. */
const dayThere = (zone: string | null, at: number): string => {
  try {
    return zone ? calendarDateInTimeZone(new Date(at * 1000), zone) : "";
  } catch {
    return "";
  }
};
/** Wherever the wedding is, its night is over at the latest when it is evening again where the couple are at home. */
const isOver = (day: string | null, { dayOf }: Pick<RowContext, "dayOf">, at: number): boolean => day !== null && dayOf(at - 18 * 3600) > day;
/**
 * Whether something can be pressed at that moment, and if not, why. The day is
 * the one where the couple are at home. A wedding far away can have begun by
 * then already, and the minute it is on that phone says so, or the zone that it
 * seems to be in.
 */
export function notThen(day: string | null, context: Pick<RowContext, "dayOf">, at: number, press: RunPress, zone: string | null = null): "day" | "over" | null {
  const { dayOf } = context, minute = "done" in press ? press.done[1] : null;
  if (day === null || (dayOf(at) < day && dayThere(zone, at) < day && (minute === null || dayOf(at + (AHEAD - minute) * 60) < day))) return "day";
  return isOver(day, context, at) ? "over" : null;
}

/* ---------- a page asks ---------- */

const seconds = (): number => Math.floor(Date.now() / 1000);
/** When a page was last open is known to the hour, so most of its questions write nothing. */
const HOUR = 3600;

/**
 * The sheet as it is now, or only its number when that is the one the page has.
 * `open`: a page asks that is on somebody's screen. Whoever shows a picture of
 * the link in a message fetches it too, and that is nobody who has opened it.
 */
export async function sheetByLink(database: Pick<ToolsDatabase, "select" | "batch" | "update" | "insert">, secret: string, rev: number | null = null, open = false, now = seconds()): Promise<RunAnswer> {
  const found = await findRunLinkWith(database, secret);
  if (!found) return { ok: false, why: "gone" };
  if (open && now - (found.openedAt ?? 0) >= HOUR) await opened(database, found, now);
  if (found.rev === rev) return { ok: true, rev };
  const stored = await readStored(database, found.workspaceId, null, now);
  if (!stored) return { ok: false, why: "gone" };
  const { rows, context, rev: is } = stored, W = toWedding(rows, context), sheet = sheetFor(W, holderAt(context, found.personId), isOver(W.day.day, context, now));
  return sheet ? { ok: true, rev: is, sheet } : { ok: false, why: "gone" };
}
/** The first time is news for the couple, whose open pages ask only for another revision. Nobody has to hear of the times after that. */
async function opened(database: Pick<ToolsDatabase, "update" | "insert">, { workspaceId, personId, openedAt }: FoundRunLink, now: number): Promise<void> {
  try {
    await database.update(weddingRunLinks).set({ openedAt: now }).where(and(eq(weddingRunLinks.workspaceId, workspaceId), eq(weddingRunLinks.personId, personId)));
    if (openedAt === null) await raiseRevisionWith(database, workspaceId);
  } catch (error) {
    // They get their page all the same.
    opLog("warn", "wedding_run_sheet", "When a link was opened could not be written down", { failureKind: error instanceof Error ? error.name : "unknown" });
  }
}

/* ---------- somebody presses something ---------- */

/**
 * One press, in one transaction, on the wedding as it is at this moment. It
 * only ever changes its own thing, so nobody undoes what somebody else pressed.
 * For the same thing the later press counts: one that had to wait for a signal
 * changes nothing when somebody has pressed there since. The same one twice
 * counts once. The couple's open pages hear of it like of any other change.
 * `zone`: where the phone seems to be.
 */
export async function pressByLink(database: Pick<ToolsDatabase, "transaction">, secret: string, input: unknown, now = seconds(), zone: string | null = null): Promise<RunAnswer> {
  const press = readPress(input);
  return database.transaction(async (tx): Promise<RunAnswer> => {
    const found = await findRunLinkWith(tx, secret);
    const stored = found && (await readStoredWith(tx, found.workspaceId, null, now));
    if (!stored) return { ok: false, why: "gone" };
    const { rows, context, rev } = stored, W = toWedding(rows, context), id = holderAt(context, found.personId);
    const over = isOver(W.day.day, context, now), sheet = sheetFor(W, id, over);
    if (!sheet) return { ok: false, why: "gone" };
    const at = now - (press?.ago ?? 0), not = press ? notThen(W.day.day, context, at, press, zone) : "invalid";
    if (!press || not) return { ok: false, why: not ?? "invalid", rev, sheet };
    if (at < (pressedIn(rows.run)["done" in press ? press.done[0] : LATE] ?? 0)) return { ok: true, rev, sheet };
    const is = pressed(W, press, id);
    if (!is) return { ok: false, why: "invalid", rev, sheet };
    const run = runRow(is.W.run, rows.run, context, { at: now, by: "link" }, at);
    if (run === rows.run) return { ok: true, rev, sheet };
    const { name } = W.run.given.find((g) => g.id === id)!;
    const did = is.said ? [{ part: "run" as const, text: is.said, at: "done" in press ? press.done[0] : null }] : [];
    const next = await writeStoredWith(tx, stored, { ...rows, run }, null, { now, done: doneByLink(name, rev + 1, now, did) });
    return { ok: true, rev: next, sheet: sheetFor(is.W, id, over)! };
  }, { behavior: "immediate" });
}

/** What a phone sends. The limits come first, for the address and for the link, as with an answer to an invitation. */
export async function sendPress(database: Pick<ToolsDatabase, "transaction">, limiter: ReplyLimiter, client: string, secret: string, input: unknown, zone: string | null = null): Promise<RunAnswer> {
  if (!isShareSecretShape(secret)) return { ok: false, why: "gone" };
  if (!(await limiter("send", `ip:${client}`)) || !(await limiter("send", `link:${hashShareToken(secret).slice(0, 32)}`))) return { ok: false, why: "limit" };
  return pressByLink(database, secret, input, seconds(), zone);
}
