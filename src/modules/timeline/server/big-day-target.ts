import "server-only";

import { opLog, safeError } from "@/server/operational-log";
import { bigDayNodeId, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { standsForBigDay } from "@/modules/timeline/lib/big-day-rows";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";

/**
 * The owner moved the big day in the Timeline editor, so the Project's target
 * date moves with it: one day, whichever screen it was changed on.
 *
 * The big day is usually its own row. When an ordinary date already sits on
 * the target date no such row is made, and that date stands in for it (see
 * `standsForBigDay`), so moving it moves the target date too.
 *
 * Only a move to a real day is followed. Taking the date off, hiding the row
 * or cancelling it never clears the target date, and a target date the owner
 * cleared on the Project page is never brought back from here. A wedding is
 * the exception: its row lost its day when the date was cleared, so giving it
 * one again is the couple saying their wedding date, and Undo takes it back.
 *
 * ── Authorization ──────────────────────────────────────────────────────────
 *
 * The caller has proved the signed-in user owns the Timeline, the plan is on
 * it, and the Project is not archived. The target date's own writer then
 * proves the Project again before it stores anything.
 */

export type BigDayDateEdit = Readonly<{
  nodeId: string;
  dateOverrideMode?: "inherit" | "date" | "undated";
  dateOverride?: string | null;
}>;

export type FollowBigDayOutcome =
  /** Not the big day, not a date edit, or not the Project's own plan. */
  | "not-big-day"
  /** The target date now says the day the owner chose. */
  | "followed"
  /** Nothing to move: no target date, the same day, or the date was taken off. */
  | "unchanged"
  /** The move is saved on the Timeline, but the target date could not follow. */
  | "failed"
  /**
   * The target date could not follow a wedding's first day, the Undo of one,
   * or an ordinary date that stands in for the big day. Nothing on the row can
   * say so later, so the caller puts the row back: the two dates move together
   * or not at all.
   */
  | "refused"
  /** The Undo of a wedding's first day, after another day was said elsewhere. That day stands, and the caller puts the row back. */
  | "newer";

export type FollowBigDayDeps = Readonly<{
  getPlans(
    workspaceSlug: string,
  ): Promise<ReadonlyArray<Readonly<{ slug: string; sourceTasksWorkspaceId: string | null }>>>;
  /** Null when the Project has none, undefined when it could not be read. */
  readTargetDate(userId: string, tasksWorkspaceId: string): Promise<string | null | undefined>;
  setTargetDate(isoDate: string | null, tasksWorkspaceId: string): Promise<unknown>;
  /** Asked only for a first day, or the Undo of one. */
  isWedding(): Promise<boolean>;
  /** Note on the row which target date the owner's edit was made against. */
  stampRow(workspaceSlug: string, nodeId: string, targetDate: string): Promise<void>;
}>;

/** True only for an edit that says something about the big day's date. */
export function isBigDayDateEdit(planSlug: string, edit: BigDayDateEdit): boolean {
  return (
    edit.nodeId === bigDayNodeId(planSlug) &&
    (edit.dateOverrideMode === "date" || edit.dateOverrideMode === "undated")
  );
}

/**
 * Runs after the row is saved and never throws. The owner's move stands on the
 * Timeline whether or not the target date could follow it, unless `refused` or
 * `newer`.
 */
export async function followBigDay(
  deps: FollowBigDayDeps,
  input: Readonly<{
    userId: string;
    workspace: Readonly<{ slug: string; suiteWorkspaceId: string | null }>;
    planSlug: string;
    edit: BigDayDateEdit;
    /** The plan's rows as they were before the edit. */
    before?: readonly EffectiveNode[];
    /** Undo of a move that took the target date along. */
    claimed?: boolean;
    /** Undo of a wedding's first day: that day, taken back only while it is still the wedding date. */
    takeBack?: string | null;
  }>,
): Promise<FollowBigDayOutcome> {
  const { userId, workspace, planSlug, edit, before = [], takeBack = null } = input;
  if (!workspace.suiteWorkspaceId) return "not-big-day";
  if (edit.nodeId !== bigDayNodeId(planSlug)) return followStandIn(deps, input, workspace.suiteWorkspaceId);
  if (!isBigDayDateEdit(planSlug, edit)) return "not-big-day";
  let target: string | null | undefined;
  let saved = false;
  // The next open can finish a move only from a target date there still is, on a row that names it.
  const missed = () => (target !== null && !takeBack && before.find((node) => node.id === edit.nodeId)?.sourceTargetDate ? "failed" : "refused");
  try {
    const plans = await deps.getPlans(workspace.slug);
    if (primaryPlanSlug(plans, workspace.suiteWorkspaceId) !== planSlug) return "not-big-day";

    target = await deps.readTargetDate(userId, workspace.suiteWorkspaceId);
    // Unknown is not "none", and none stays none, except on a wedding.
    if (target === undefined) return missed();

    const day = edit.dateOverrideMode === "date" ? (edit.dateOverride ?? null) : null;
    const first = target === null && day !== null;
    const undo = target !== null && day === null && takeBack !== null;
    if ((first || undo) && (await deps.isWedding())) {
      if (undo && target !== takeBack) return "newer";
      await deps.setTargetDate(day, workspace.suiteWorkspaceId);
      saved = true;
      if (day) await deps.stampRow(workspace.slug, edit.nodeId, day);
      return "followed";
    }
    if (target === null) {
      // A target date set later is then newer than this move, whatever day it names.
      if (day) await deps.stampRow(workspace.slug, edit.nodeId, day);
      return "unchanged";
    }
    const moves = day !== null && day !== target;
    if (moves) {
      await deps.setTargetDate(day, workspace.suiteWorkspaceId);
      saved = true;
    }
    // With the row stamped, a target date changed later on the Project page
    // is told apart from this one, and wins.
    await deps.stampRow(workspace.slug, edit.nodeId, moves ? day : target);
    return moves ? "followed" : "unchanged";
  } catch (error) {
    opLog("error", "big-day-target", saved ? "the big day's row was not stamped" : "target date did not follow the big day", { error: safeError(error) });
    // With the date saved, only the row's stamp is missing, and the next open writes that.
    return saved ? "followed" : missed();
  }
}

/** The same, for an ordinary date that stands in for the big day. */
async function followStandIn(
  deps: FollowBigDayDeps,
  input: Parameters<typeof followBigDay>[1],
  tasksWorkspaceId: string,
): Promise<FollowBigDayOutcome> {
  const { userId, workspace, planSlug, edit, before = [], claimed = false } = input;
  const row = before.find((node) => node.id === edit.nodeId);
  const day =
    edit.dateOverrideMode === "date"
      ? (edit.dateOverride ?? null)
      : edit.dateOverrideMode === "inherit"
        ? (row?.sourceTargetDate ?? null)
        : null;
  if (!row?.targetDate || !day || day === row.targetDate) return "not-big-day";
  let stands = false;
  try {
    const plans = await deps.getPlans(workspace.slug);
    if (primaryPlanSlug(plans, tasksWorkspaceId) !== planSlug) return "not-big-day";
    const target = await deps.readTargetDate(userId, tasksWorkspaceId);
    // Unread: this may well be an ordinary date, and its edit must still save.
    if (!target || !standsForBigDay(before, row.id, bigDayNodeId(planSlug), target, claimed)) return "not-big-day";
    stands = true;
    await deps.setTargetDate(day, tasksWorkspaceId);
    return "followed";
  } catch (error) {
    opLog("error", "big-day-target", "target date did not follow the big day", { error: safeError(error) });
    return stands ? "refused" : "not-big-day";
  }
}

/**
 * Finish a move the target date could not follow at the time. The row still
 * names the target date it was saved against, so the state speaks for itself:
 * the owner's own day, beside the target date they moved it from.
 */
export async function finishBigDayMove(
  deps: Pick<FollowBigDayDeps, "setTargetDate" | "stampRow"> & {
    getNodes(workspaceSlug: string): Promise<readonly EffectiveNode[]>;
  },
  input: Readonly<{ workspaceSlug: string; planSlug: string; tasksWorkspaceId: string; targetDate: string }>,
): Promise<"none" | "followed" | "failed"> {
  const { workspaceSlug, planSlug, tasksWorkspaceId, targetDate } = input;
  try {
    const row = (await deps.getNodes(workspaceSlug)).find((node) => node.id === bigDayNodeId(planSlug));
    const day = row?.dateOverrideMode === "date" ? row.targetDate : null;
    if (!row || !day || row.hidden || row.audienceState === "cancelled") return "none";
    if (day === targetDate || row.sourceTargetDate !== targetDate) return "none";
    await deps.setTargetDate(day, tasksWorkspaceId);
    await deps.stampRow(workspaceSlug, row.id, day);
    return "followed";
  } catch (error) {
    opLog("error", "big-day-target", "target date did not follow the big day on retry", { error: safeError(error) });
    return "failed";
  }
}
