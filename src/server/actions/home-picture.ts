"use server";

/**
 * What can be changed from the picture on Home: a task is ticked or put back,
 * and the wedding gets its day. The changes themselves are the board's and the
 * Project page's own actions, so everything that follows from one (what was
 * done last, the Timeline's wedding day, a venue's gift) follows here too.
 *
 * What is added is what Home needs to be sure of. The task has to be in this
 * project, on the board and not archived. A tick is a tick: pressed twice, or
 * by both of them at once, the task stays done. And there is always an answer,
 * never an error with something in it. Somebody who isn't in the project gets
 * the same one as for a task that nobody has.
 */

import { and, eq, isNull } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";
import { effectiveColumnKey, isTaskDone, resolveBoardColumns, resolveDoneKeys } from "@/lib/board-columns";
import type { Task } from "@/lib/data";
import type { HomeAnswer, HomeBefore } from "@/lib/home/picture";
import { isCalendarDate } from "@/lib/planning/dates";
import { WEDDING_DATE_ERRORS } from "@/lib/sponsored-wedding-date";
import { taskDueCalendarDate } from "@/lib/tasks/anchor-due";
import { moveTaskToColumnAction } from "@/server/actions/board";
import { authorizeProjectCandidate } from "@/server/actions/project-authz";
import { setProjectTargetDateAction } from "@/server/actions/project-overview";
import { toggleCompleteAction, updateTaskAction } from "@/server/actions/tasks";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { getUserPreferences } from "@/server/db/preferences";
import { tasks } from "@/server/db/schema";
import { maySetWeddingDate } from "@/server/db/sponsored-wedding-date";
import { opLog } from "@/server/operational-log";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { ProjectDeletionInProgressError } from "@/server/projects/project-deletion-fence";
import { isTaskMutationRefused } from "@/server/tasks/mutation-refusal";

const OK: HomeAnswer = { ok: true };
const GONE: HomeAnswer = { ok: false, why: "gone" };
const REFUSED: HomeAnswer = { ok: false, why: "refused" };
const AGAIN: HomeAnswer = { ok: false, why: "again" };

/**
 * Ticks a task off. One that repeats stays open and gets its next day, and then
 * `before` in the answer says how to take that back. `due`: the day the page had
 * for it. When it has another one by now it has been ticked already, and a
 * second press doesn't send it two weeks ahead.
 */
export async function tickFromHome(projectId: string, taskId: string, due?: string | null): Promise<HomeAnswer> {
  if (isDemoMode()) return OK;
  return answered(async () => {
    const found = await taskIn(projectId, taskId);
    if ("ok" in found) return found;
    const { ws, me, row, config } = found;
    if (isTaskDone(row, config)) return OK;
    const repeats = Boolean(row.recurrence && row.lane !== "done");
    if (repeats && due !== undefined && due !== taskDueCalendarDate(row.due, row.dueAt, validTimeZone((await getUserPreferences(me)).timeZone))) return OK;
    const now = (await toggleCompleteAction(row.id, ws)).find(({ id }) => id === row.id);
    if (repeats) return { ok: true, before: { due: row.due, dueAt: row.dueAt?.getTime() ?? null, next: now?.dueAt?.getTime() ?? null } };
    // The other one ticked it in the same moment, so this press took it back. Or on this board something else than Done counts as done.
    if (now && !isTaskDone(now, config)) await moveTaskToColumnAction(row.id, resolveDoneKeys(config)[0]!);
    return OK;
  });
}

/** Puts a task back into the column it was in. For one that repeats, `before` is what its tick answered. */
export async function untickFromHome(projectId: string, taskId: string, column: string, before?: HomeBefore): Promise<HomeAnswer> {
  if (isDemoMode()) return OK;
  return answered(async () => {
    const found = await taskIn(projectId, taskId);
    if ("ok" in found) return found;
    const { ws, row, config } = found, open = resolveBoardColumns(config).filter((x) => !x.isDone);
    // It can have been deleted since, or count as done by now.
    const to = (open.find(({ key }) => key === column) ?? open[0])?.key;
    if (!to) return REFUSED;
    if (!isTaskDone(row, config)) {
      // Open again already, wherever somebody has put it.
      if (!row.recurrence) return OK;
      // It was never done: its day moved on. Somebody may have moved it once more since, and then that counts.
      if (!isBefore(before) || (row.dueAt?.getTime() ?? null) !== before.next) return REFUSED;
      const back = { due: before.due, dueAt: before.dueAt === null ? null : new Date(before.dueAt) };
      await updateTaskAction(row.id, back as unknown as Partial<Task>, ws);
      if (effectiveColumnKey(row) !== to) await moveTaskToColumnAction(row.id, to);
      return OK;
    }
    await moveTaskToColumnAction(row.id, to);
    // The board's action says yes whatever happens, so this looks.
    const [now] = await db.select({ lane: tasks.lane, boardColumnKey: tasks.boardColumnKey }).from(tasks).where(and(eq(tasks.id, row.id), eq(tasks.workspaceId, ws)));
    return now ? (isTaskDone(now, config) ? REFUSED : OK) : GONE;
  });
}

/** Sets the day of the wedding. Taking it away is done on the Project page. */
export async function dateFromHome(projectId: string, iso: string): Promise<HomeAnswer> {
  if (isDemoMode()) return OK;
  if (!isCalendarDate(iso)) return REFUSED;
  return answered(async () => {
    const proved = await projectFor(projectId);
    if ("ok" in proved) return proved;
    // The same question as `can.date`: whom the page asks for the day.
    if (!(await maySetWeddingDate(db, { projectId: proved.ws, actorUserId: proved.me }))) return REFUSED;
    await setProjectTargetDateAction(iso, proved.ws);
    return OK;
  });
}

/** The project, when this person may change things in it. An archived one, or one that is completed, is only there to look at. */
async function projectFor(projectId: unknown) {
  const me = await getCurrentUser();
  const grant = await authorizeProjectCandidate({ candidateProjectId: typeof projectId === "string" ? projectId : null, capability: "createOrEditTasks", actorUserId: me, archivePolicy: "enforce" });
  if (!grant.ok) return grant.reason === "forbidden" ? REFUSED : GONE;
  return { ws: grant.projectId, me };
}

/** The task as it is now, when Home could show it. */
async function taskIn(projectId: unknown, taskId: unknown) {
  const proved = await projectFor(projectId);
  if ("ok" in proved) return proved;
  if (typeof taskId !== "string") return GONE;
  const [[row], config] = await Promise.all([
    db
      .select({ id: tasks.id, lane: tasks.lane, boardColumnKey: tasks.boardColumnKey, recurrence: tasks.recurrence, due: tasks.due, dueAt: tasks.dueAt })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, proved.ws), isNull(tasks.parentTaskId), isNull(tasks.archivedAt))),
    readWorkspaceColumnConfig(proved.ws),
  ]);
  return row ? { ...proved, row, config } : GONE;
}

const isMoment = (x: unknown): x is number | null => x === null || (Number.isSafeInteger(x) && Math.abs(x as number) < 8.64e15);
/** It comes back from the browser, so it can be anything. */
const isBefore = (x: unknown): x is HomeBefore => {
  const { due, dueAt, next } = (x ?? {}) as Partial<HomeBefore>;
  return (due === null || (typeof due === "string" && due.length <= 40)) && isMoment(dueAt) && isMoment(next);
};

const NO_DATE: readonly string[] = [WEDDING_DATE_ERRORS.unavailable, WEDDING_DATE_ERRORS["invalid-date"]];

async function answered(work: () => Promise<HomeAnswer>): Promise<HomeAnswer> {
  try {
    return await work();
  } catch (error) {
    // Whoever is signed out is led to sign in: that comes as an error too, and is none.
    unstable_rethrow(error);
    if (isTaskMutationRefused(error) || error instanceof ProjectDeletionInProgressError || (error instanceof Error && NO_DATE.includes(error.message))) return REFUSED;
    opLog("warn", "home_picture", "What was pressed on Home could not be saved", { failureKind: error instanceof Error ? error.name : "unknown" });
    return AGAIN;
  }
}
