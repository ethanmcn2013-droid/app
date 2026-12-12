import "server-only";

/**
 * What "Are we on track?" quotes about one Project: the status and target
 * date its owner set, and how many of its dates are late.
 *
 * The late dates come from the Project's one list of dates (`withTimelineDates`:
 * Tasks milestones with the reader's Timeline changes applied, the Timeline's
 * own dates, and the big day), read the way Home reads them, so Home's chip
 * and the Analytics answer give the same verdict.
 *
 * ── Authorization ──────────────────────────────────────────────────────────
 *
 * Membership is not decided here. The caller passes a Project the route
 * boundary already proved openable; every select is filtered to that id.
 * Read-only.
 */

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { db } from "@/server/db";
import { meta, tasks } from "@/server/db/schema";
import { isTaskDone } from "@/lib/board-columns";
import { parseColumnConfig } from "@/lib/board-config";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { NO_STANDING, type ProjectStanding } from "@/lib/projects/project-analytics-questions";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { isTimelineOnlyDateId } from "@/lib/projects/project-date-ref";
import {
  parseProjectStatus,
  projectColumnsMetaKey,
  projectStatusMetaKey,
  projectTargetDateMetaKey,
} from "@/lib/projects/project-hub";
import { REVIEW_SUITE_FIXTURE, REVIEW_TIMELINE_MILESTONES } from "@/lib/review-suite-fixture";
import {
  withTimelineDates,
  type LiveProjectDate,
  type ProjectDateRow,
  type TimelineDatesReader,
} from "@/server/projects/project-dates";

type Database = Pick<typeof db, "select">;

/** The same bound the Project page puts on this read. */
const DATE_ROW_LIMIT = 2_000;
const DAY_MS = 86_400_000;

export type ProjectStandingInput = Readonly<{
  /** Already authorized by the caller. */
  workspaceId: string;
  viewerId: string;
  timeZone: string;
  /** Epoch milliseconds. */
  now: number;
  /** The Timeline's side of the dates. Defaults to the real host. */
  timelineDates?: TimelineDatesReader;
}>;

const dayNumber = (iso: string) => Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY_MS);

/** The late part of a standing, from one Project's list of dates. */
export function lateDatesOf(
  rows: readonly ProjectDateRow[],
  today: string,
): Required<Pick<ProjectStanding, "lateDates" | "oldestLateDate">> {
  const late = rows.filter((row) => !row.done && row.date.slice(0, 10) < today).sort((a, b) => a.date.localeCompare(b.date));
  const oldest = late[0];
  return {
    lateDates: late.length,
    oldestLateDate: oldest
      ? {
          id: isTimelineOnlyDateId(oldest.id) ? null : oldest.id,
          title: oldest.title,
          daysLate: dayNumber(today) - dayNumber(oldest.date),
        }
      : null,
  };
}

export async function readProjectStandingWith(database: Database, input: ProjectStandingInput): Promise<ProjectStanding> {
  const { workspaceId, viewerId, now } = input;
  const statusKey = projectStatusMetaKey(workspaceId);
  const targetKey = projectTargetDateMetaKey(workspaceId);
  const columnsKey = projectColumnsMetaKey(workspaceId);

  let owned: ProjectStanding;
  let rawColumns: string | null = null;
  try {
    const rows = await database
      .select({ key: meta.key, value: meta.value })
      .from(meta)
      .where(inArray(meta.key, [statusKey, targetKey, columnsKey]));
    const byKey = new Map(rows.map((row) => [row.key, row.value]));
    const target = byKey.get(targetKey)?.trim().slice(0, 10) ?? "";
    rawColumns = byKey.get(columnsKey) ?? null;
    owned = {
      status: parseProjectStatus(byKey.get(statusKey)),
      targetDate: /^\d{4}-\d{2}-\d{2}$/.test(target) ? target : null,
    };
  } catch {
    return NO_STANDING;
  }

  // A failed dates read leaves the late dates out, and the verdict falls back
  // to late Tasks milestones: an answer without them, never an error.
  try {
    const dayOf = dayOrdinalIn(input.timeZone);
    const today = ordinalToIsoDate(dayOf(now));
    const config = rawColumns ? parseColumnConfig(rawColumns) : null;
    const taskRows = await database
      .select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, lane: tasks.lane, boardColumnKey: tasks.boardColumnKey })
      .from(tasks)
      // Undated ones too: the owner may have dated one on the Timeline.
      .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.isMilestone, true), isNull(tasks.parentTaskId), isNull(tasks.archivedAt)))
      .orderBy(asc(tasks.dueAt), asc(tasks.id))
      .limit(DATE_ROW_LIMIT);
    const live: LiveProjectDate[] = taskRows.map((row) => ({
      id: row.id,
      title: row.title,
      date: row.dueAt ? ordinalToIsoDate(dayOf(row.dueAt.getTime())) : null,
      done: isTaskDone(row, config),
    }));
    const readDates: TimelineDatesReader = input.timelineDates ?? ((...args) => withTimelineDates(database, ...args));
    const dates = await readDates(
      [workspaceId],
      viewerId,
      new Map([[workspaceId, live]]),
      new Map([[workspaceId, owned.targetDate]]),
      { today },
    );
    return {
      ...owned,
      ...lateDatesOf(dates.rowsByProject.get(workspaceId) ?? [], today),
      // Tasks rows alone can call a date late that the owner has ticked on the Timeline.
      ...(dates.complete ? {} : { datesPartial: true }),
    };
  } catch {
    return owned;
  }
}

/**
 * Review has no database. Its standing is what its overview shows, and its
 * late dates are counted from the same dates its Home card draws.
 */
export function reviewProjectStanding(): ProjectStanding {
  const rows: ProjectDateRow[] = REVIEW_TIMELINE_MILESTONES.filter((m) => m.date !== null && m.state !== "cancelled").map((m) => ({
    id: m.sourceId,
    title: m.title,
    date: m.date as string,
    done: m.state === "covered",
  }));
  return {
    status: "on-track",
    targetDate: REVIEW_SUITE_FIXTURE.primaryDate.date,
    ...lateDatesOf(rows, PINNED_REVIEW_CALENDAR_FRAME.today),
  };
}
