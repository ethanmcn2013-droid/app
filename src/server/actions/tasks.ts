"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { isDoneColumnKey, isTaskDone } from "@/lib/board-columns";
import { nextTaskSeq } from "@/server/db/task-seq";
import { createTaskInTransaction, prepareCanonicalTaskCreate } from "@/server/tasks/create-task-core";
import {
  activities,
  attachments,
  comments,
  meta,
  notifications,
  planningPeriods,
  workspaceMembers,
  resources,
  tasks,
  users,
  workspaces,
} from "@/server/db/schema";
import { getSubtasks, getTasks } from "@/server/db/queries";
import { recordActivity } from "@/server/db/activity";
import { emitTasksChanged } from "@/server/events";
import { activeWorkspaceOrNullForUser, getCurrentUser, getCurrentUserAndActiveWorkspaceOrNull } from "@/server/auth";
import { withIdentityOutboundScope } from "@/server/diagnostics/identity-outbound";
import { measureTaskStage, withTaskActionTiming } from "@/server/diagnostics/task-timing";
import { privateTaskDbWrite } from "@/server/actions/private-task-db-write";
import {
  authorizeStoredProject,
  evaluateProjectCapability,
  readableProjectOrNull,
  scopeForTask,
} from "@/server/actions/project-authz";
import { isDemoMode } from "@/lib/access-mode";
import { advanceRecurringDueAt, dateOnlyDueLabel, isDateOnlyDue } from "@/lib/tasks/stored-due-transition";
import { maybeAwardCompletionMilestone } from "@/server/milestones";
import { demoTasks } from "@/server/demo/tasks-demo";
import {
  LANE_ORDER,
  type LaneId,
  type Priority,
  type RecurrenceSpec,
  type Task,
  type UpdateField,
  type UserId,
} from "@/lib/data";
import {
  classifyLaneTransition,
  recordSponsoredUse,
} from "@/lib/account/instrumentation/call-site";
import { deleteNativeByteCleanupTargetConfirmed } from "@/server/attachments/native-byte-cleanup";
import { repairExactNativeByteCleanupReceipts } from "@/server/attachments/native-upload-cleanup";
import { deleteNativeAttachmentRowsInTransaction } from "@/server/attachments/native-upload-custody";
import {
  assertProjectNotDeleting,
  projectDeletionInProgress,
  ProjectDeletionInProgressError,
} from "@/server/projects/project-deletion-fence";
import { accountDeletionTombstoneKey } from "@/server/account-deletion-key";
import { parseProjectId } from "@/lib/projects/project-ref";
import { captureTaskCreated } from "@/server/sponsored-use/capture";
import { TaskMutationRefusedError, taskMutationExpectedProject } from "@/server/tasks/mutation-refusal";

/**
 * Pure read pass-through used by the realtime sync hook to refetch
 * the canonical task list when an SSE "tasks-changed" event arrives.
 * The displayed Project is explicit and independently proved for this request.
 * A global change notification never supplies authority or selects a Project.
 */
export async function getTasksAction(candidateProjectId: string): Promise<Task[]> {
  if (isDemoMode()) return demoTasks();
  // Missing, malformed and inaccessible candidates stay neutral. Never replace
  // an explicit B store with the caller's authorized ambient A task list.
  const ws = await withIdentityOutboundScope("readControl", () => readableProjectOrNull(candidateProjectId));
  return ws ? getTasks(ws) : [];
}

/**
 * Server-action wrapper around `getSubtasks` so the detail panel's
 * SubtasksSection can fetch a parent's children client-side without
 * importing server-only code. Returned rows are ordered oldest-first.
 *
 * Project guard: the parent's own Project is proved openable to the caller
 * before its subtasks are returned. A caller who knows a foreign
 * parentTaskId gets an empty array, not a data leak — and a caller who is
 * simply looking at a Project other than the cookie's gets their subtasks
 * rather than a false empty.
 */
export async function getSubtasksAction(
  parentTaskId: string,
): Promise<Task[]> {
  if (isDemoMode()) return [];
  const me = await getCurrentUser();
  const scope = await scopeForTask(parentTaskId, me, "open");
  if (!scope.ok) return [];
  const ws = scope.ws;
  const [parent] = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.id, parentTaskId), eq(tasks.workspaceId, ws)));
  if (!parent) return [];
  return getSubtasks(parentTaskId, ws);
}

/**
 * What a refused or unknown target returns.
 *
 * The caller's own list, never the target's — a refusal must not become a
 * channel for reading the Project it refused. `Task[]` has no room for "no",
 * so the honest neutral answer is the list the caller already had.
 */
async function neutralTaskList(ambient: string | null, actorUserId: UserId): Promise<Task[]> {
  const ws = await readableProjectOrNull(ambient, actorUserId);
  return ws ? getTasks(ws) : [];
}

const taskOwnerUser = alias(users, "task_owner_user");

/** Read deletion and account guards before decoding any task columns. */
async function taskWriterState(executor: Pick<typeof db, "select">, ws: string, me: UserId) {
  const [state] = await executor.select({
    projectDeleting: projectDeletionInProgress(ws),
    actorClerkId: users.clerkId,
    actorId: users.id,
    ownerId: taskOwnerUser.id,
    ownerClerkId: taskOwnerUser.clerkId,
  }).from(workspaces)
    .leftJoin(users, eq(users.id, me))
    .leftJoin(taskOwnerUser, eq(taskOwnerUser.id, workspaces.ownerUserId))
    .where(eq(workspaces.id, ws)).limit(1);
  return checkTaskWriterState(executor, state, me);
}

async function checkTaskWriterState(
  executor: Pick<typeof db, "select">,
  state: {projectDeleting: unknown; actorClerkId: string | null; actorId: string | null; ownerId: string | null; ownerClerkId: string | null} | undefined,
  me: UserId,
) {
  if (state?.projectDeleting) throw new ProjectDeletionInProgressError();
  if (state?.actorId === null || state?.actorId === undefined) return null;

  const actorKey = accountDeletionTombstoneKey(state.actorClerkId ?? me);
  let ownerKey: string | null = null;
  let ownerKeyError: unknown;
  if (state.ownerId !== null && state.ownerId !== undefined) {
    try {
      ownerKey = accountDeletionTombstoneKey(state.ownerClerkId ?? state.ownerId);
    } catch (error) {
      // The old order checks the actor tombstone before deriving the owner
      // key. Preserve that refusal even if the owner identifier is malformed.
      ownerKeyError = error;
    }
  }
  const keys = ownerKey && ownerKey !== actorKey ? [actorKey, ownerKey] : [actorKey];
  const tombstones = await executor.select({ key: meta.key }).from(meta)
    .where(inArray(meta.key, keys)).limit(keys.length);
  if (tombstones.some(({ key }) => key === actorKey)) return null;
  if (ownerKeyError !== undefined) throw ownerKeyError;
  return tombstones.length === 0 ? state : null;
}

/** Membership and writer state share one fresh relational projection on the writer snapshot. */
async function taskWriterProjectProof(executor: Pick<typeof db, "select">, candidate: string, me: UserId, archivePolicy: "defer" | "enforce" = "defer") {
  const ws = parseProjectId(candidate);
  if (!ws) return null;
  const [row] = await executor.select({
    membershipRole: workspaceMembers.role,
    workspaceOwnerUserId: workspaces.ownerUserId,
    planningPeriodOwnerUserId: planningPeriods.ownerUserId,
    archivedAt: sql<number | null>`${workspaces.archivedAt}`,
    completedAt: sql<number | null>`${workspaces.completedAt}`,
    projectDeleting: projectDeletionInProgress(ws),
    actorClerkId: users.clerkId, actorId: users.id,
    ownerId: taskOwnerUser.id, ownerClerkId: taskOwnerUser.clerkId,
  }).from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .leftJoin(planningPeriods, eq(planningPeriods.id, workspaces.planningPeriodId))
    .leftJoin(users, eq(users.id, me))
    .leftJoin(taskOwnerUser, eq(taskOwnerUser.id, workspaces.ownerUserId))
    .where(and(eq(workspaceMembers.userId, me), eq(workspaceMembers.workspaceId, ws))).limit(1);
  // Refusal precedence stays permission, then project/actor/owner deletion fences.
  const grant = evaluateProjectCapability(me, ws, "createOrEditTasks", archivePolicy, row);
  if (!grant.ok) return null;
  return await checkTaskWriterState(executor, row, me) ? grant : null;
}

/** Prove the stored Project and deletion fences on the immediate writer snapshot. */
async function taskWriteTarget(executor: Pick<typeof db, "select">, id: string, me: UserId) {
  const [target] = await executor.select({ workspaceId: tasks.workspaceId }).from(tasks).where(eq(tasks.id, id));
  if (!target?.workspaceId) return null;
  const grant = await taskWriterProjectProof(executor, target.workspaceId, me);
  if (!grant) return null;
  const ws = grant.projectId;
  // Drizzle's JSON columns can throw while mapping the result. Keep that
  // fallible read after deletion and account fences, as in the prior writer.
  const [row] = await executor.select().from(tasks).where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  return row ? { ws, row } : null;
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function bump() {
  return { updatedAt: new Date(nowSeconds() * 1000) };
}

/** Compute the next gap-number for end-of-lane inserts. Workspace-
 *  scoped so a tenant's positions don't fight with another tenant's. */
async function nextPositionForLane(
  lane: LaneId,
  workspaceId: string,
): Promise<number> {
  const [row] = await db
    .select({ max: sql<number | null>`MAX(${tasks.position})` })
    .from(tasks)
    .where(
      and(
        eq(tasks.lane, lane),
        eq(tasks.workspaceId, workspaceId),
      ),
    );
  const max = row?.max ?? 0;
  return max + 1.0;
}

/**
 * The completedAt stamp for a done-state transition (T·122). Done-ness is
 * the config predicate — a rename or an extra done column changes what
 * counts — and the stamp only moves on a real transition, so nudging a
 * task around inside done columns keeps its original completion time.
 */
function completionStamp(
  wasDone: boolean,
  isDoneNow: boolean,
): { completedAt?: Date | null } {
  if (wasDone === isDoneNow) return {};
  return { completedAt: isDoneNow ? new Date() : null };
}

export async function moveTaskAction(
  id: string,
  toLane: LaneId,
): Promise<Task[]> {
  if (!id || !LANE_ORDER.includes(toLane)) return [];
  if (isDemoMode()) return demoTasks();
  // Resolve the subject once for both the write and fresh ambient selection.
  // `ambient` is context for the neutral response only; it is not an input to
  // the authorization decision.
  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;
  // Pre-read prior lane under the proved Project, so a row that moved between
  // the proof and here is refused rather than written blind.
  const [row] = await db
    .select({ lane: tasks.lane, boardColumnKey: tasks.boardColumnKey })
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  if (!row || (row.lane === toLane && !row.boardColumnKey)) return getTasks(ws);
  // Park the moved task at the end of its new lane so cross-lane drops
  // get a stable, predictable order without renumbering siblings.
  const position = await nextPositionForLane(toLane, ws);
  // A lane move is canonical: it clears any custom-column claim (the same
  // contract as moveTaskToColumnAction) and stamps the done transition.
  const columnConfig = await readWorkspaceColumnConfig(ws);
  const stamp = completionStamp(
    isTaskDone(row, columnConfig),
    isDoneColumnKey(toLane, columnConfig),
  );
  await db
    .update(tasks)
    .set({ lane: toLane, boardColumnKey: null, idleDays: null, position, ...stamp, ...bump() })
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  await recordActivity(id, {
    kind: "move",
    from: row.lane,
    to: toLane,
  }, { workspaceId: ws, userId: me });
  {
    // The no-op guard above already returned, so any transition here is real.
    const transition = classifyLaneTransition(row.lane, toLane);
    if (transition) {
      await recordSponsoredUse(
        { product: "tasks", kind: transition, objectKey: id, subjectId: me, workspaceId: ws },
        true,
      );
    }
  }
  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}

export async function toggleCompleteAction(id: string, expectedProjectId?: string): Promise<Task[]> {
  const expectedProject = taskMutationExpectedProject(expectedProjectId);
  if (isDemoMode()) {
    if (expectedProject !== undefined) throw new TaskMutationRefusedError();
    return demoTasks();
  }
  return withTaskActionTiming("complete", async () => {
    const me = await measureTaskStage("identity", () => withIdentityOutboundScope("taskAction", getCurrentUser));
    const outcome = await measureTaskStage("writeAndActivity", () => db.transaction(async (tx) => {
      const target = await measureTaskStage("projectProof", () => taskWriteTarget(tx, id, me));
      if (!target) return null;
      const { ws, row } = target;
      if (expectedProject !== undefined && ws !== expectedProject) return null;
      const recurring = Boolean(row.recurrence && row.lane !== "done");
      const columnConfig = recurring ? null : await measureTaskStage("projectProof", () => readWorkspaceColumnConfig(ws, tx));
      const wasDone = recurring ? false : isTaskDone(row, columnConfig);
      const lane: LaneId = recurring ? "todo" : wasDone ? "todo" : "done";
      const recurrenceUpdate = recurring ? (() => {
        const dateOnly = isDateOnlyDue(row.due, row.dueAt);
        const nextDueAt = advanceRecurringDueAt(row.dueAt ?? new Date(), row.recurrence!, dateOnly);
        return { dueAt: nextDueAt, due: dateOnly ? dateOnlyDueLabel(nextDueAt) : formatDueLabelForStorage(nextDueAt) };
      })() : {};
      const updated = await privateTaskDbWrite(() => tx.update(tasks).set({
        lane, boardColumnKey: null, idleDays: null,
        ...(recurring ? { ...recurrenceUpdate, completedAt: new Date() } : completionStamp(wasDone, !wasDone)),
        ...bump(),
      }).where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws))).returning({ id: tasks.id }));
      if (updated.length !== 1) return null;
      await recordActivity(id, { kind: "toggleComplete", to: wasDone ? "open" : "done" },
        { workspaceId: ws, userId: me, executor: tx });
      if (!wasDone) await maybeAwardCompletionMilestone(me, id, { executor: tx, expectedWorkspaceId: ws });
      return { ws, sponsoredKind: recurring ? "task_completed" as const : classifyLaneTransition(row.lane, lane) };
    }, { behavior: "immediate" }));
    if (!outcome) {
      if (expectedProject !== undefined) throw new TaskMutationRefusedError();
      return neutralTaskList(await activeWorkspaceOrNullForUser(me), me);
    }
    if (outcome.sponsoredKind) await recordSponsoredUse({
      product: "tasks", kind: outcome.sponsoredKind, objectKey: id, subjectId: me, workspaceId: outcome.ws,
    }, true);
    revalidatePath("/app", "layout");
    emitTasksChanged({ kind: "tasks" });
    return measureTaskStage("finalRead", () => getTasks(outcome.ws));
  });
}

const DOW_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDueLabelForStorage(d: Date): string {
  const now = new Date();
  const startOfDay = (x: Date) => {
    const c = new Date(x);
    c.setHours(0, 0, 0, 0);
    return c.getTime();
  };
  const dayDelta = (startOfDay(d) - startOfDay(now)) / (24 * 60 * 60 * 1000);
  if (dayDelta === 0) return "Today";
  if (dayDelta === 1) return "Tomorrow";
  if (dayDelta > 1 && dayDelta < 7) return DOW_SHORT[d.getDay()];
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

const TRACKED_UPDATE_FIELDS: ReadonlySet<UpdateField> = new Set([
  "title",
  "description",
  "priority",
  "due",
  "assignees",
  "tags",
  "estimate",
  "recurrence",
]);

/** Server-side guardrail for `cents` writes. Mirrors the client cap
 *  ($999,999.99 = 99_999_999¢) but also rejects NaN / Infinity / floats
 *  in case a hand-rolled client slips a bad value past the editor. */
function sanitizeCents(value: number | null): number | null {
  if (value === null) return null;
  if (!Number.isFinite(value)) return null;
  const int = Math.round(value);
  if (int <= 0) return null;
  return Math.min(int, 99_999_999);
}

/**
 * Columns in the `Task` type that `updateTaskAction` is permitted to
 * write. Structural / ownership / identity columns are intentionally
 * absent and will be stripped even if the caller somehow submits them.
 *
 * Non-patchable via this action (and why):
 *   - `id`           , PK; never mutated after insert
 *   - `workspaceId`  , tenant boundary; relocating a task into a
 *                       foreign workspace is the P1-1 vuln
 *   - `parentTaskId` , structural relationship; set only at creation
 *                       via `addTaskAction`
 *   - `sourceNoteId` , provenance metadata; set at creation only
 *   - `isMilestone`  , has its own dedicated `setTaskMilestoneAction`
 *   - `createdAt`    , server-managed; immutable after insert
 *   - `updatedAt`    , server-managed; always written via `bump()`
 *   - `comments`     , derived count in the query layer, not a column
 */
const PATCHABLE_TASK_COLUMNS = new Set([
  "title",
  "description",
  "lane",
  "priority",
  "assignees",
  "due",
  "dueAt",
  "estimate",
  "tags",
  "idleDays",
  "blockedBy",
  "recurrence",
  "startDay",
  "durationDays",
  "position",
  "externalContactName",
  "externalContactEmail",
  "cents",
] as const);

export async function updateTaskAction(
  id: string,
  patch: Partial<Omit<Task, "id">>,
  expectedProjectId?: string,
): Promise<Task[]> {
  const expectedProject = taskMutationExpectedProject(expectedProjectId);
  if (isDemoMode()) {
    if (expectedProject !== undefined) throw new TaskMutationRefusedError();
    return demoTasks();
  }
  return withTaskActionTiming("edit", async () => {
  const me = await measureTaskStage("identity", () => withIdentityOutboundScope("taskAction", getCurrentUser));
  const outcome = await measureTaskStage("writeAndActivity", () => db.transaction(async (tx) => {
  const target = await measureTaskStage("projectProof", () => taskWriteTarget(tx, id, me));
  if (!target) return null;
  const { ws, row: ownedTask } = target;
  if (expectedProject !== undefined && ws !== expectedProject) return null;
  // Build the SET payload from only explicitly allowed columns.
  // This is an action-boundary allowlist, it strips ownership /
  // structural / identity columns (workspaceId, parentTaskId,
  // sourceNoteId, isMilestone, createdAt, updatedAt) regardless of
  // what the caller submits, and independently of the input type.
  // Also strips undefined values so Drizzle doesn't overwrite with NULL
  // on a sparse patch.
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined && PATCHABLE_TASK_COLUMNS.has(k as never)) {
      cleaned[k] = v;
    }
  }
  if ("cents" in cleaned) {
    cleaned.cents = sanitizeCents(cleaned.cents as number | null);
  }
  // A lane patch through the generic update is still a workflow move:
  // clear any custom-column claim and stamp the done transition so no
  // write path can change done-ness without moving completedAt (T·122).
  if ("lane" in cleaned) {
    const columnConfig = await measureTaskStage("projectProof", () => readWorkspaceColumnConfig(ws, tx));
    cleaned.boardColumnKey = null;
    Object.assign(
      cleaned,
      completionStamp(
        isTaskDone(ownedTask, columnConfig),
        isDoneColumnKey(cleaned.lane as string, columnConfig),
      ),
    );
  }
  // Confirm the scoped row changed before activity or usage effects.
  const updated = await privateTaskDbWrite(() => tx
    .update(tasks)
    .set({ ...cleaned, ...bump() })
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)))
    .returning({ id: tasks.id }));
  if (updated.length !== 1) return null;

  // Emit one best-effort activity per tracked field on this writer transaction.
  // Untracked fields like `idleDays` are skipped.
  const trackedKeys = Object.keys(patch).filter((k): k is UpdateField =>
    TRACKED_UPDATE_FIELDS.has(k as UpdateField),
  );
  await Promise.all(
    trackedKeys.map((field) =>
      recordActivity(id, { kind: "update", field }, { workspaceId: ws, userId: me, executor: tx }),
    ),
  );

  // One gesture can be several facts: a patch may move a lane and reschedule.
  // Each is emitted once, and only when the value genuinely changed.
  {
    const changed = (key: keyof typeof ownedTask) =>
      key in cleaned &&
      JSON.stringify((cleaned as Record<string, unknown>)[key]) !==
        JSON.stringify(ownedTask[key]);

    const emits: Array<"task_reassigned" | "task_rescheduled" | "task_completed" | "task_reopened" | "task_status_changed"> = [];
    if (changed("assignees")) emits.push("task_reassigned");
    if (["due", "dueAt", "startDay", "durationDays"].some((k) => changed(k as keyof typeof ownedTask))) {
      emits.push("task_rescheduled");
    }
    if (changed("lane")) {
      const transition = classifyLaneTransition(
        ownedTask.lane,
        (cleaned as { lane?: string }).lane,
      );
      if (transition) emits.push(transition);
    }
    return { ws, emits };
  }
  }, { behavior: "immediate" }));
  if (!outcome) {
    if (expectedProject !== undefined) throw new TaskMutationRefusedError();
    return neutralTaskList(await activeWorkspaceOrNullForUser(me), me);
  }
  for (const kind of outcome.emits) await recordSponsoredUse(
    { product: "tasks", kind, objectKey: id, subjectId: me, workspaceId: outcome.ws }, true);

  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return measureTaskStage("finalRead", () => getTasks(outcome.ws));
  });
}

export async function addTaskAction(input: {
  id?: string;
  title: string;
  description?: string;
  lane?: LaneId;
  priority?: Priority;
  assignees?: UserId[];
  estimate?: number;
  due?: string;
  /** Structured datetime parallel to `due`. Set by the NLP quick-add
   *  parser. Date instances cross the server boundary as ISO strings;
   *  Drizzle's `mode: "timestamp"` column accepts Date directly. */
  dueAt?: Date;
  tags?: string[];
  /** Optional recurrence spec parsed from the NLP quick-add input. */
  recurrence?: RecurrenceSpec;
  /** Optional outside-person contact attached at create time. Both
   *  fields independently nullable. */
  externalContactName?: string | null;
  externalContactEmail?: string | null;
  /** Optional dollar amount in integer cents. Clamped server-side to
   *  [0, 99_999_999]; NaN / Infinity collapse to null. */
  cents?: number | null;
  /** Optional parent task id. When set, this row is created as a
   *  subtask, it inherits its parent's workspace and stays out of
   *  the top-level views (`getTasks` filters on parent_task_id IS
   *  NULL). One level of nesting only in v1. */
  parentTaskId?: string | null;
  /**
   * Optional explicit destination Project (ADR 0001 §9, create/list).
   * Additive: a caller that knows its Project names it and stops depending on
   * the cookie; a caller that does not keeps working. Naming one is not a
   * privilege — it is proved against live membership exactly like the ambient
   * value, so a Project the caller is not in is refused either way.
   */
  projectId?: string;
}, expectedProjectId?: string): Promise<Task[]> {
  const expectedProject = taskMutationExpectedProject(expectedProjectId);
  if (expectedProject !== undefined && input.projectId !== expectedProject) {
    throw new TaskMutationRefusedError();
  }
  if (isDemoMode()) {
    if (expectedProject !== undefined) throw new TaskMutationRefusedError();
    return demoTasks();
  }
  return withTaskActionTiming("create", async () => {
  const [me, ambient] = await measureTaskStage("identity", () => withIdentityOutboundScope("taskAction", async () => {
    const actor = await getCurrentUser();
    return [actor, input.projectId == null ? await activeWorkspaceOrNullForUser(actor) : null] as const;
  }));
  const ws = parseProjectId(input.projectId ?? ambient);
  // A missing or malformed candidate has no destination. A valid candidate
  // still needs the fresh membership and archive proof in the writer below.
  if (!ws) {
    // An explicitly displayed Project must never reconcile its optimistic
    // state with the caller's different ambient Project after a refusal.
    if (input.projectId != null) throw new Error("Task Project is unavailable");
    return neutralTaskList(ambient, me);
  }
  const id =
    input.id ??
    `t-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 8)}`;
  const created = await measureTaskStage("writeAndActivity", () => db.transaction(async (tx) => {
    const current = await measureTaskStage("projectProof", () => taskWriterProjectProof(tx, ws, me, "enforce"));
    if (!current) return false;
    if (input.parentTaskId) {
      // A subtask inherits its parent's tenant. Require a top-level parent in
      // the active workspace; this rejects both foreign-parent injection and
      // unsupported deeper nesting before any child row is inserted.
      const [parent] = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.id, input.parentTaskId),
            eq(tasks.workspaceId, ws),
            isNull(tasks.parentTaskId),
          ),
        );
      if (!parent) {
        throw new Error(
          "addTaskAction: parent task is not in the active workspace",
        );
      }
    }
    const lane = input.lane ?? "todo";
    // Column truth and completion must use the same transaction as creation.
    const createdDone = isDoneColumnKey(lane, await readWorkspaceColumnConfig(ws, tx));
    const task = prepareCanonicalTaskCreate({
      id, workspaceId: ws, title: input.title, description: input.description, lane,
      priority: input.priority, assignees: input.assignees, estimate: input.estimate,
      due: input.due, dueAt: input.dueAt, tags: input.tags, recurrence: input.recurrence,
      externalContactName: input.externalContactName, externalContactEmail: input.externalContactEmail,
      cents: sanitizeCents(input.cents ?? null), parentTaskId: input.parentTaskId,
      completedAt: createdDone ? new Date() : null,
    });
    await createTaskInTransaction({
      async nextPosition(value) {
        const [row] = await tx.select({ max: sql<number | null>`MAX(${tasks.position})` }).from(tasks)
          .where(and(eq(tasks.lane, value.lane), eq(tasks.workspaceId, value.workspaceId)));
        return (row?.max ?? 0) + 1;
      },
      async insertTask(value) {
        const [row] = await privateTaskDbWrite(() => tx.insert(tasks).values({
          id: value.id, workspaceId: value.workspaceId, seq: nextTaskSeq(value.workspaceId), title: value.title,
          description: value.description, lane: value.lane, priority: value.priority,
          assignees: [...value.assignees], estimate: value.estimate, due: value.due,
          dueAt: value.dueAtSeconds == null ? null : new Date(value.dueAtSeconds * 1000),
          tags: value.tags == null ? null : [...value.tags], recurrence: value.recurrence,
          externalContactName: value.externalContactName, externalContactEmail: value.externalContactEmail,
          cents: value.cents, parentTaskId: value.parentTaskId, position: value.position,
          completedAt: value.completedAtSeconds == null ? null : new Date(value.completedAtSeconds * 1000),
          isMilestone: value.isMilestone, updatedAt: new Date(value.createdAtSeconds * 1000),
        }).returning({ seq: tasks.seq }));
        return { seq: row?.seq ?? 0 };
      },
      async insertActivity(value) {
        await tx.insert(activities).values({
          id: `a-${globalThis.crypto.randomUUID()}`,
          workspaceId: value.workspaceId, taskId: value.id, userId: me, kind: "taskAdd",
          payload: { kind: "taskAdd", lane: value.lane }, createdAt: new Date(value.createdAtSeconds * 1000),
        });
      },
    }, task);
    await captureTaskCreated(tx, { actorUserId: me, projectId: ws });
    return true;
  }, { behavior: "immediate" }));
  if (!created) {
    if (expectedProject !== undefined) throw new TaskMutationRefusedError();
    if (input.projectId != null) throw new Error("Task Project is unavailable");
    return neutralTaskList(ambient, me);
  }
  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return measureTaskStage("finalRead", () => getTasks(ws));
  });
}

/**
 * Persist a drag, write the new lane and float position. When the
 * lane changes, also record a "move" activity row matching what
 * `moveTaskAction` writes, so the conversation feed stays consistent
 * regardless of which entry point the user took.
 *
 * `position` uses gap-numbering: the client computes (prev + next) / 2
 * for an insert between two siblings, so neighbors never need
 * renumbering. Any finite float is accepted; the query layer ORDERs
 * by COALESCE(position, createdAt) ascending.
 */
export async function reorderTaskAction(
  id: string,
  lane: LaneId,
  position: number,
): Promise<Task[]> {
  if (!Number.isFinite(position)) {
    throw new Error(
      `reorderTaskAction: position must be finite, got ${position}`,
    );
  }
  if (!LANE_ORDER.includes(lane)) {
    throw new Error(`reorderTaskAction: unknown lane "${lane}"`);
  }
  if (isDemoMode()) return demoTasks();

  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;
  // Re-read under the proved Project so a row that moved between the proof
  // and the write is refused rather than reordered.
  const [row] = await db
    .select({ lane: tasks.lane, boardColumnKey: tasks.boardColumnKey })
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  if (!row) return getTasks(ws);

  const laneChanged = row.lane !== lane;
  // Positional reorder is a canonical lane placement: clear any claim and
  // stamp a done transition exactly like moveTaskAction (T·122).
  const columnConfig = await readWorkspaceColumnConfig(ws);
  const stamp = completionStamp(
    isTaskDone(row, columnConfig),
    isDoneColumnKey(lane, columnConfig),
  );
  await db
    .update(tasks)
    .set({
      lane,
      boardColumnKey: null,
      position,
      ...stamp,
      ...(laneChanged ? { idleDays: null } : {}),
      ...bump(),
    })
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));

  if (laneChanged) {
    await recordActivity(id, {
      kind: "move",
      from: row.lane,
      to: lane,
    }, { workspaceId: ws, userId: me });
  }

  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}

export async function removeTaskAction(id: string): Promise<Task[]> {
  if (isDemoMode()) return demoTasks();
  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  // Destructive, and it deletes a subtree. The capability proof is explicit
  // and precedes every read below, so no empty result anywhere in this
  // function is ever the thing that decides a delete may proceed.
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;

  // FK cascade does NOT fire over Turso stateless HTTP, so delete the full
  // subtree explicitly. Native byte receipts, attachment rows, child rows and
  // the parent commit under one writer lock: no upload can enter between the
  // attachment snapshot and task deletion.
  const deletion = await db.transaction(
    async (transaction) => {
      const grant = await authorizeStoredProject({
        storedProjectId: ws,
        capability: "createOrEditTasks",
        actorUserId: me,
        executor: transaction,
      });
      if (!grant.ok) {
        return { deleted: false, cleanupReceiptKeys: [] as string[] };
      }
      await assertProjectNotDeleting(transaction, ws);
      const [parent] = await transaction
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)))
        .limit(1);
      if (!parent) {
        return { deleted: false, cleanupReceiptKeys: [] as string[] };
      }
      const childRows = await transaction
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(eq(tasks.parentTaskId, id), eq(tasks.workspaceId, ws)));
      const childIds = childRows.map((row) => row.id);
      const taskIds = [id, ...childIds];
      const attachmentRows = await transaction
        .select({ id: attachments.id })
        .from(attachments)
        .where(inArray(attachments.taskId, taskIds));
      const { cleanupReceiptKeys } =
        await deleteNativeAttachmentRowsInTransaction(transaction, {
          workspaceId: ws,
          attachmentIds: attachmentRows.map((row) => row.id),
        });

      await transaction
        .delete(activities)
        .where(inArray(activities.taskId, taskIds));
      await transaction
        .delete(comments)
        .where(inArray(comments.taskId, taskIds));
      await transaction
        .delete(notifications)
        .where(inArray(notifications.taskId, taskIds));
      await transaction
        .delete(resources)
        .where(inArray(resources.taskId, taskIds));
      if (childIds.length > 0) {
        await transaction.delete(tasks).where(inArray(tasks.id, childIds));
      }
      const deletedParent = await transaction
        .delete(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)))
        .returning({ id: tasks.id });
      if (deletedParent.length !== 1) {
        throw new Error("task deletion conflicted");
      }
      return { deleted: true, cleanupReceiptKeys };
    },
    { behavior: "immediate" },
  );
  if (!deletion.deleted) return getTasks(ws);
  await repairExactNativeByteCleanupReceipts(
    { database: db, deleteTarget: deleteNativeByteCleanupTargetConfirmed },
    deletion.cleanupReceiptKeys,
  );

  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}

/**
 * Archive or restore a task. Non-destructive: sets/clears `archived_at`
 * so the task leaves (or returns to) every active view without deleting
 * it. Workspace-guarded like every other write here. Returns the active
 * task list (archived rows are filtered out of it by getTasks).
 *
 * Cascades to children in the same write (per review §1.2 option (a)):
 * archiving a parent hides the whole subtree; restoring a parent restores
 * every child too. Emits per-task activity for the parent and each child.
 */
export async function setTaskArchivedAction(
  id: string,
  archived: boolean,
): Promise<Task[]> {
  if (isDemoMode()) return demoTasks();
  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;

  // Re-read under the proved Project before the cascade.
  const [ownedTask] = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  if (!ownedTask) return getTasks(ws);

  const archivedAt = archived ? new Date() : null;
  const activityPayload = archived
    ? ({ kind: "archived" } as const)
    : ({ kind: "restored" } as const);

  // Update parent.
  await db
    .update(tasks)
    .set({ archivedAt, ...bump() })
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  await recordActivity(id, activityPayload, { workspaceId: ws, userId: me });

  // Cascade to children — fetch their ids then update + record per-child.
  const children = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.parentTaskId, id), eq(tasks.workspaceId, ws)));
  for (const child of children) {
    await db
      .update(tasks)
      .set({ archivedAt, ...bump() })
      .where(and(eq(tasks.id, child.id), eq(tasks.workspaceId, ws)));
    await recordActivity(child.id, activityPayload, { workspaceId: ws, userId: me });
  }

  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}

/** Mint a fresh task id in the `t-<8hex>` convention. */
function freshTaskId(): string {
  return `t-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 8)}`;
}

/**
 * Duplicate a task within the active workspace (Phase 3E "Duplicate in
 * session"). Copies the reusable fields — title, description, lane,
 * priority, assignees, estimate, dates, tags, recurrence, external
 * contact, amount, milestone flag, and board column — plus every subtask,
 * as fresh rows. Deliberately does NOT copy immutable identifiers, the
 * activity history, comments, or cross-product provenance (sourceNote*).
 *
 * The copy is positioned directly after the original in its lane (a hair
 * past the original's float position) so it lands as the next card.
 */
export async function duplicateTaskAction(id: string): Promise<Task[]> {
  if (isDemoMode()) return demoTasks();
  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;

  const [source] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws), isNull(tasks.parentTaskId)));
  if (!source) return getTasks(ws); // workspace guard / unknown id → no-op

  const newId = freshTaskId();
  const basePosition =
    typeof source.position === "number"
      ? source.position + 0.0001
      : await nextPositionForLane(source.lane as LaneId, ws);

  await privateTaskDbWrite(() => db.insert(tasks).values({
    id: newId,
    workspaceId: ws,
    seq: nextTaskSeq(ws),
    title: source.title,
    description: source.description,
    lane: source.lane,
    priority: source.priority,
    assignees: source.assignees,
    estimate: source.estimate,
    due: source.due,
    dueAt: source.dueAt,
    tags: source.tags,
    recurrence: source.recurrence,
    blockedBy: source.blockedBy,
    startDay: source.startDay,
    durationDays: source.durationDays,
    position: basePosition,
    externalContactName: source.externalContactName,
    externalContactEmail: source.externalContactEmail,
    cents: sanitizeCents(source.cents ?? null),
    isMilestone: source.isMilestone,
    boardColumnKey: source.boardColumnKey,
    completedAt: source.completedAt ?? null,
    parentTaskId: null,
    ...bump(),
  }));

  // Copy every subtask as a child of the new task.
  const children = await getSubtasks(id, ws);
  for (const child of children) {
    await privateTaskDbWrite(() => db.insert(tasks).values({
      id: freshTaskId(),
      workspaceId: ws,
      seq: nextTaskSeq(ws),
      title: child.title,
      description: child.description,
      lane: child.lane,
      priority: child.priority,
      assignees: child.assignees,
      estimate: child.estimate,
      due: child.due,
      dueAt: child.dueAt,
      tags: child.tags,
      cents: sanitizeCents(child.cents ?? null),
      parentTaskId: newId,
      ...bump(),
    }));
  }

  await recordActivity(newId, { kind: "taskAdd", lane: source.lane }, { workspaceId: ws, userId: me });
  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}

/**
 * RW-3b, toggle the milestone flag on a task.
 *
 * D6 contract: setting isMilestone=true fills the Roadmap's PRIVATE draft
 * only. Nothing here auto-publishes. The publish gate is separate and
 * lives entirely in the Roadmap app. This action ONLY sets the flag.
 *
 * Reversible: calling with `false` unsets the flag. If a Roadmap node
 * was generated from this task, the Roadmap curation overlay controls
 * visibility (hide toggle), the node is NOT auto-deleted on unset,
 * preventing accidental data loss from an accidental mis-tap.
 *
 * Project guard: this was the one task mutation with no pre-read at all — a
 * bare `UPDATE … WHERE id = ? AND workspace_id = <cookie>`, where the guard
 * was structural rather than stated. Behaviourally that matched its siblings,
 * and it shared their defect: a task in a Project other than the cookie's
 * matched nothing, promoted nothing, and reported success. It now gets the
 * same explicit treatment as every other mutation here — the target's own
 * Project is derived and proved before the update, which is also the only way
 * the caller can be told apart from someone guessing task ids.
 */
export async function setTaskMilestoneAction(
  id: string,
  isMilestone: boolean,
): Promise<Task[]> {
  if (isDemoMode()) return demoTasks();
  const [me, ambient] = await getCurrentUserAndActiveWorkspaceOrNull();
  const scope = await scopeForTask(id, me);
  if (!scope.ok) return neutralTaskList(ambient, me);
  const ws = scope.ws;
  await db
    .update(tasks)
    .set({ isMilestone, ...bump() })
    .where(and(eq(tasks.id, id), eq(tasks.workspaceId, ws)));
  revalidatePath("/app", "layout");
  emitTasksChanged({ kind: "tasks" });
  return getTasks(ws);
}
