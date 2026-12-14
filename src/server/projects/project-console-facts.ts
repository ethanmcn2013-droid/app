import "server-only";

/**
 * What the Projects console shows beyond the card stats: each Project's lead,
 * next big date, oldest late task (and who could be reminded about it) and
 * the last fortnight's finished work, day by day.
 *
 * ── Authorization ──────────────────────────────────────────────────────────
 *
 * Membership is not decided here. `loadProjectHub` passes only ids from the
 * catalog the re-authenticated caller may open; every select below is
 * filtered to those ids. People are named only when they are the Project's
 * owner or a current member of that same Project.
 *
 * ── Cost ───────────────────────────────────────────────────────────────────
 *
 * Six selects, run together, whatever the number of Projects, then one
 * bounded read of the reader's own Timeline for its dates. Each task read is
 * bounded. Read-only: nothing here inserts, updates or deletes.
 */

import { and, asc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import type { db } from "@/server/db";
import { meta, tasks, users, workspaceMembers, workspaces } from "@/server/db/schema";
import { isTaskDone } from "@/lib/board-columns";
import { parseColumnConfig, type ColumnConfig } from "@/lib/board-config";
import { userDisplayName } from "@/lib/user-display-name";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { projectColumnsMetaKey, projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { withTimelineDates, type LiveProjectDate, type TimelineDatesReader } from "@/server/projects/project-dates";
import { demoTasks } from "@/server/demo/tasks-demo";
import { demoAnalyticsSource } from "@/server/projects/project-analytics-demo";
import {
  CONSOLE_DAYS,
  dayOrdinalIn,
  doneByDay,
  initialsOf,
  ordinalToIsoDate,
  type ConsoleFacts,
  type ConsoleHubFacts,
} from "@/lib/projects/project-console";

type Database = typeof db;

const DAY_MS = 86_400_000;
/** Each task read is bounded; past it the oldest rows win and the rest go without. */
const TASK_ROW_LIMIT = 2_000;
/** Dates sent per Project, the Timeline's own page size; past it the list is marked partial. */
const DATES_PER_PROJECT = 200;

export function validTimeZone(value: string | null | undefined): string {
  if (!value) return "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(0);
    return value;
  } catch {
    return "UTC";
  }
}

export type ConsoleFactsInput = Readonly<{
  /** Already authorized by the caller; nothing here decides membership. */
  projectIds: readonly string[];
  viewerId: string;
  timeZone: string | Promise<string>;
  /** Epoch milliseconds. */
  now: number;
  /** The Timeline's side of the dates. Defaults to the real host. */
  timelineDates?: TimelineDatesReader;
}>;

export async function readConsoleFactsWith(database: Database, input: ConsoleFactsInput): Promise<ConsoleHubFacts> {
  const { projectIds, viewerId, now } = input;
  if (projectIds.length === 0) {
    return { today: ordinalToIsoDate(dayOrdinalIn(await input.timeZone)(now)), byProject: {} };
  }

  const ids = [...projectIds];
  const topLevelOpen = and(inArray(tasks.workspaceId, ids), isNull(tasks.parentTaskId), isNull(tasks.archivedAt));
  const taskColumns = {
    id: tasks.id,
    title: tasks.title,
    workspaceId: tasks.workspaceId,
    lane: tasks.lane,
    boardColumnKey: tasks.boardColumnKey,
    assignees: tasks.assignees,
    dueAt: tasks.dueAt,
  };

  const [timeZone, columnRows, ownerRows, memberRows, lateRows, bigDateRows, finishedRows] = await Promise.all([
    input.timeZone,
    database
      .select({ key: meta.key, value: meta.value })
      .from(meta)
      .where(inArray(meta.key, ids.flatMap((id) => [projectColumnsMetaKey(id), projectTargetDateMetaKey(id)]))),
    database
      .select({ id: workspaces.id, name: users.name, handle: users.handle, email: users.email, initials: users.initials })
      .from(workspaces)
      .leftJoin(users, eq(users.id, workspaces.ownerUserId))
      .where(inArray(workspaces.id, ids)),
    // Names only for current members, as Analytics does: anyone else still
    // assigned to a task is never named here.
    database
      .select({
        workspaceId: workspaceMembers.workspaceId,
        userId: workspaceMembers.userId,
        name: users.name,
        handle: users.handle,
        email: users.email,
      })
      .from(workspaceMembers)
      .leftJoin(users, eq(users.id, workspaceMembers.userId))
      .where(inArray(workspaceMembers.workspaceId, ids)),
    // Same instant comparison as the late count beside it.
    database
      .select(taskColumns)
      .from(tasks)
      .where(and(topLevelOpen, lt(tasks.dueAt, new Date(now))))
      .orderBy(asc(tasks.dueAt), asc(tasks.id))
      .limit(TASK_ROW_LIMIT),
    database
      .select(taskColumns)
      .from(tasks)
      // Undated ones too: the owner may have dated one on the Timeline.
      .where(and(topLevelOpen, eq(tasks.isMilestone, true)))
      .orderBy(asc(tasks.dueAt), asc(tasks.id))
      .limit(TASK_ROW_LIMIT),
    // Finished work counts whether or not it was archived afterwards.
    database
      .select({
        workspaceId: tasks.workspaceId,
        lane: tasks.lane,
        boardColumnKey: tasks.boardColumnKey,
        completedAt: tasks.completedAt,
      })
      .from(tasks)
      .where(
        and(
          inArray(tasks.workspaceId, ids),
          isNull(tasks.parentTaskId),
          gte(tasks.completedAt, new Date(now - (CONSOLE_DAYS + 1) * DAY_MS)),
        ),
      )
      .limit(TASK_ROW_LIMIT * 5),
  ]);

  const dayOf = dayOrdinalIn(timeZone);
  const today = ordinalToIsoDate(dayOf(now));

  const configs = new Map<string, ColumnConfig | null>();
  const rawConfig = new Map(columnRows.map((row) => [row.key, row.value]));
  for (const id of ids) {
    const raw = rawConfig.get(projectColumnsMetaKey(id));
    configs.set(id, raw ? parseColumnConfig(raw) : null);
  }
  const isOpen = (row: { workspaceId: string | null; lane: string; boardColumnKey: string | null }) =>
    row.workspaceId !== null && !isTaskDone(row, configs.get(row.workspaceId) ?? null);

  const display = (row: { name: string | null; handle: string | null; email: string | null }) =>
    userDisplayName({ name: row.name ?? null, handle: row.handle ?? null, email: row.email ?? null });
  const leads = new Map<string, ConsoleFacts["lead"]>();
  for (const row of ownerRows) {
    const name = display(row);
    // The person's own stored initials, as the overview's team list shows
    // them, so one page never gives the same person two different marks.
    leads.set(row.id, name ? { name, initials: row.initials?.trim() || initialsOf(name) } : null);
  }
  const memberNames = new Map<string, string>();
  for (const row of memberRows) {
    const name = display(row);
    if (name) memberNames.set(`${row.workspaceId}:${row.userId}`, name);
  }

  const oldestLate = new Map<string, ConsoleFacts["oldestLate"]>();
  const nudges = new Map<string, ConsoleFacts["nudge"]>();
  for (const row of lateRows) {
    if (!isOpen(row) || !row.dueAt) continue;
    const projectId = row.workspaceId!;
    if (!oldestLate.has(projectId)) {
      oldestLate.set(projectId, { id: row.id, title: row.title, dueDate: ordinalToIsoDate(dayOf(row.dueAt.getTime())) });
    }
    if (!nudges.has(projectId)) {
      // A reminder goes to someone else; nobody nudges themselves.
      const assignees = Array.isArray(row.assignees) ? row.assignees : [];
      const other = assignees.find((id) => id !== viewerId && memberNames.has(`${projectId}:${id}`));
      if (other) nudges.set(projectId, { taskId: row.id, title: row.title, who: memberNames.get(`${projectId}:${other}`)! });
    }
  }

  // One list of dates per Project: Tasks milestones with the reader's
  // Timeline changes applied, the Timeline's own dates, and the big day.
  const liveDates = new Map<string, LiveProjectDate[]>();
  for (const row of bigDateRows) {
    if (!row.workspaceId) continue;
    const list = liveDates.get(row.workspaceId) ?? [];
    list.push({
      id: row.id,
      title: row.title,
      date: row.dueAt ? ordinalToIsoDate(dayOf(row.dueAt.getTime())) : null,
      done: !isOpen(row),
    });
    liveDates.set(row.workspaceId, list);
  }
  const targetDates = new Map(ids.map((id) => [id, rawConfig.get(projectTargetDateMetaKey(id)) ?? null]));
  const readDates: TimelineDatesReader =
    input.timelineDates ?? ((...args) => withTimelineDates(database, ...args));
  const dates = await readDates(ids, viewerId, liveDates, targetDates, { today });

  const nextDates = new Map<string, ConsoleFacts["nextDate"]>();
  const timelines = new Map<string, NonNullable<ConsoleFacts["timeline"]>[number][]>();
  const timelineOverflow = new Set<string>();
  for (const id of ids) {
    const rows = dates.rowsByProject.get(id) ?? [];
    // The whole list, so the Project page counts every date, not the first few.
    timelines.set(id, rows.slice(0, DATES_PER_PROJECT));
    if (rows.length > DATES_PER_PROJECT) timelineOverflow.add(id);
    const next = rows.find((row) => !row.done);
    if (next) nextDates.set(id, { title: next.title, date: next.date });
  }

  const finished = new Map<string, number[]>();
  for (const row of finishedRows) {
    // A finish moment on a task that is no longer done is stale.
    if (!row.workspaceId || !row.completedAt || isOpen(row)) continue;
    const list = finished.get(row.workspaceId) ?? [];
    list.push(row.completedAt.getTime());
    finished.set(row.workspaceId, list);
  }

  const byProject: Record<string, ConsoleFacts> = {};
  for (const id of ids) {
    byProject[id] = {
      lead: leads.get(id) ?? null,
      timeline: timelines.get(id) ?? [],
      // A partial list is never counted: a Timeline that could not be read is partial too.
      timelineTruncated: timelineOverflow.has(id) || bigDateRows.length === TASK_ROW_LIMIT || !dates.complete,
      // Said on its own, so a preview can tell "over the limit" from "partly unread".
      timelinePartial: !dates.complete,
      nextDate: nextDates.get(id) ?? null,
      oldestLate: oldestLate.get(id) ?? null,
      nudge: nudges.get(id) ?? null,
      doneByDay: doneByDay(finished.get(id) ?? [], now, timeZone),
    };
  }
  return { today, byProject };
}

/**
 * Review and demo mode have no database. The one Project reads the same
 * sources its other pages read, on the pinned review clock: the board's tasks
 * for late work and the next big date, and the Analytics source for finished
 * work, so this page and Analytics give the same week.
 */
export function demoConsoleFacts(projectId: string): ConsoleHubFacts {
  const today = REVIEW_SUITE_FIXTURE.reviewToday;
  const reviewNow = Date.parse(`${today}T00:00:00.000Z`);
  const source = demoAnalyticsSource();
  const dayOf = dayOrdinalIn(source.timeZone);
  const open = demoTasks()
    .filter((task) => !task.archivedAt && !isTaskDone(task, null) && task.dueAt)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime() || a.id.localeCompare(b.id));
  const late = open.find((task) => task.dueAt!.getTime() < reviewNow);
  const bigDate = open.find((task) => task.isMilestone);
  const name: string = REVIEW_SUITE_FIXTURE.user.name;
  // The same mark the review overview gives this person in its team list.
  const initials = name.slice(0, 2).toUpperCase() || initialsOf(name);
  return {
    today,
    byProject: {
      [projectId]: {
        lead: { name, initials },
        timeline: demoTasks().filter((task) => !task.archivedAt && task.isMilestone && task.dueAt).sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime()).slice(0, 12).map((task) => ({ id: task.id, title: task.title, date: ordinalToIsoDate(dayOf(task.dueAt!.getTime())), done: isTaskDone(task, null) })),
        nextDate: bigDate ? { title: bigDate.title, date: ordinalToIsoDate(dayOf(bigDate.dueAt!.getTime())) } : null,
        oldestLate: late ? { id: late.id, title: late.title, dueDate: ordinalToIsoDate(dayOf(late.dueAt!.getTime())) } : null,
        // Review never sends anything.
        nudge: null,
        doneByDay: doneByDay(
          source.tasks.filter((task) => task.done && task.completedAt != null).map((task) => task.completedAt!),
          source.now,
          source.timeZone,
        ),
      },
    },
  };
}
