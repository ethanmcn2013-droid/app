import "server-only";

/**
 * One list of dates per Project, for the Project page and Home: the Tasks
 * milestones the caller just read, with the reader's own Timeline changes
 * applied and the Timeline's own dates added, plus the big day.
 *
 * The module gate allows only this file to reach the Timeline's dates port.
 *
 * ── Authorization ──────────────────────────────────────────────────────────
 *
 * Membership is not decided here: `projectIds` and `liveRows` come from a
 * caller that already proved them. The port then answers only for a Timeline
 * the reader owns.
 *
 * ── Failure ────────────────────────────────────────────────────────────────
 *
 * The Timeline is a second database. If it is slow or down the caller still
 * gets its Tasks rows, marked `complete: false` so no count is shown.
 * Read-only.
 */

import { eq, inArray } from "drizzle-orm";
import type { db } from "@/server/db";
import { users, workspaces } from "@/server/db/schema";
import { isDemoMode } from "@/lib/access-mode";
import { bigDayDateId } from "@/lib/projects/project-date-ref";
import { effectiveDatesFor, type LiveDateRow, type TimelineDates } from "@/modules/timeline/server/dates-port";

type Database = Pick<typeof db, "select">;

export type LiveProjectDate = LiveDateRow;

export type ProjectDateRow = Readonly<{
  /** The Tasks task id, or a Timeline-only id (see `project-date-ref.ts`). */
  id: string;
  title: string;
  /** `YYYY-MM-DD`. Undated rows are not dates. */
  date: string;
  done: boolean;
}>;

export type ProjectDates = Readonly<{
  rowsByProject: ReadonlyMap<string, readonly ProjectDateRow[]>;
  /** False when the Timeline could not be read: show the rows, never a count. */
  complete: boolean;
}>;

export type ProjectDatesDeps = Readonly<{
  /** The reader's suite identity, or null when they have none. */
  clerkIdOf(viewerId: string): Promise<string | null>;
  effectiveDatesFor(
    viewerClerkId: string,
    liveRowsByTasksWorkspace: ReadonlyMap<string, readonly LiveDateRow[]>,
  ): Promise<ReadonlyMap<string, TimelineDates>>;
  timeoutMs?: number;
}>;

export type ProjectDatesOptions = Readonly<{
  /**
   * The reader's calendar day. With it, a plan that counts "passed is done"
   * (a school year) has its dates behind today marked done here, so the
   * Project page and Home count them as the Timeline does.
   */
  today?: string;
}>;

export const TIMELINE_DATES_TIMEOUT_MS = 1_500;
const BIG_DAY_TITLE = "The big day";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeline dates timed out")), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function withTimelineDatesWith(
  deps: ProjectDatesDeps,
  projectIds: readonly string[],
  viewerId: string,
  liveRows: ReadonlyMap<string, readonly LiveProjectDate[]>,
  targetDates: ReadonlyMap<string, string | null>,
  options: ProjectDatesOptions = {},
): Promise<ProjectDates> {
  const today = options.today && ISO_DAY.test(options.today) ? options.today.slice(0, 10) : null;
  const live = new Map<string, readonly LiveProjectDate[]>();
  for (const id of projectIds) live.set(id, liveRows.get(id) ?? []);

  let timeline: ReadonlyMap<string, TimelineDates> = new Map();
  let complete = true;
  if (projectIds.length > 0) {
    try {
      timeline = await withTimeout(
        (async () => {
          const clerkId = await deps.clerkIdOf(viewerId);
          return clerkId ? deps.effectiveDatesFor(clerkId, live) : new Map<string, TimelineDates>();
        })(),
        deps.timeoutMs ?? TIMELINE_DATES_TIMEOUT_MS,
      );
    } catch {
      complete = false;
    }
  }

  const rowsByProject = new Map<string, readonly ProjectDateRow[]>();
  for (const id of projectIds) {
    const merged = timeline.get(id);
    const rawTarget = targetDates.get(id)?.trim() ?? "";
    const target = ISO_DAY.test(rawTarget) ? rawTarget.slice(0, 10) : null;

    // The owner's own date for the big day stands until the target date is
    // changed on the Project page; then that newer day wins.
    const keepsOwnDay = Boolean(
      merged?.bigDayMoved && (!merged.bigDaySavedFor || merged.bigDaySavedFor.slice(0, 10) === target),
    );

    const rows: Array<{ id: string; title: string; date: string | null; done: boolean }> = merged
      ? merged.dates.map((row) => ({
          id: row.taskId ?? row.id,
          title: row.title,
          // The big day follows the Project's target date, unless the owner
          // moved it on the Timeline: then every screen shows where they put it.
          date: row.bigDay && target && !keepsOwnDay ? target : row.date,
          done: row.done,
        }))
      : live.get(id)!.map((row) => ({ ...row }));

    // The big day is a date even before the Timeline has a row for it, unless
    // the owner hid it or another date already sits on that day.
    if (target && (!merged || merged.bigDay === "none") && !rows.some((row) => row.date?.slice(0, 10) === target)) {
      rows.push({ id: bigDayDateId(id), title: BIG_DAY_TITLE, date: target, done: false });
    }

    rowsByProject.set(
      id,
      rows
        .flatMap((row, order) => (row.date && ISO_DAY.test(row.date) ? [{ ...row, date: row.date.slice(0, 10), order }] : []))
        .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
        .map(({ id: rowId, title, date, done }) => ({
          id: rowId,
          title,
          date,
          done: done || Boolean(merged?.passedIsDone && today && date < today),
        })),
    );
  }
  return { rowsByProject, complete };
}

/** For the signed-in reader `viewerId` (a Tasks user id), read from `database`. */
export async function withTimelineDates(
  database: Database,
  projectIds: readonly string[],
  viewerId: string,
  liveRows: ReadonlyMap<string, readonly LiveProjectDate[]>,
  targetDates: ReadonlyMap<string, string | null>,
  options: ProjectDatesOptions = {},
): Promise<ProjectDates> {
  return withTimelineDatesWith(
    {
      // Review and demo have no Timeline database.
      async clerkIdOf(id) {
        if (isDemoMode()) return null;
        const [row] = await database.select({ clerkId: users.clerkId }).from(users).where(eq(users.id, id)).limit(1);
        return row?.clerkId ?? null;
      },
      // A plan counts by what its Project is now, as the Timeline itself does.
      async effectiveDatesFor(clerkId, live) {
        const rows = live.size === 0 ? [] : await database
          .select({ id: workspaces.id, primaryUseCase: workspaces.primaryUseCase, activeDomain: workspaces.activeDomain, templateId: workspaces.templateId })
          .from(workspaces)
          .where(inArray(workspaces.id, [...live.keys()]));
        return effectiveDatesFor(clerkId, live, new Map(rows.map(({ id, ...type }) => [id, type])));
      },
    },
    projectIds,
    viewerId,
    liveRows,
    targetDates,
    options,
  );
}

/** What a caller's read takes, so a test can stand in for the Timeline. */
export type TimelineDatesReader = (
  projectIds: readonly string[],
  viewerId: string,
  liveRows: ReadonlyMap<string, readonly LiveProjectDate[]>,
  targetDates: ReadonlyMap<string, string | null>,
  options?: ProjectDatesOptions,
) => Promise<ProjectDates>;
