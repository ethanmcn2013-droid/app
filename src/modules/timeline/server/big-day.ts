import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { m4VariantOf } from "@/modules/timeline/components/m4/m4-model";
import { defaultAudienceKind, projectTypeOf, type ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";
import {
  getEffectiveNodesForWorkspace,
  getNodeOverlaysForWorkspace,
  upsertNodeOverlay,
} from "@/modules/timeline/server/db/timeline-queries";

/** One fixed id per plan, so a retry or a race can only ever write one row. */
export function bigDayNodeId(planSlug: string): string {
  return `manual:${encodeURIComponent(planSlug)}:big-day`;
}

export type BigDayKind = "wedding" | "launch" | "school" | "plain";

/**
 * What a page needs to draw the big day before its row is saved: the row's id
 * and the name the row will get, worked out the way the owner view does.
 */
export function bigDaySettings(
  planSlug: string,
  workspace: Readonly<{ name: string; templateId: string | null; projectType?: ProjectTypeFacts }>,
  presentation?: Parameters<typeof m4VariantOf>[0]["presentation"],
): Readonly<{ nodeId: string; title: string; kind: BigDayKind }> {
  const kind = m4VariantOf({
    audienceKind: defaultAudienceKind(projectTypeOf(workspace)),
    presentation,
  });
  return { nodeId: bigDayNodeId(planSlug), title: bigDayTitle(kind), kind };
}

const TITLE_LIMIT = 80;

/**
 * What the big day is called when the owner has not named it. Never the
 * Project's name: the page already carries it, and "days until the big day"
 * reads as a sentence. Callers may still pass that name; it is ignored.
 */
export const bigDayTitle: (
  kind: BigDayKind | null | undefined,
  projectName?: string,
) => string = (kind) => {
  if (kind === "wedding") return "The wedding day";
  if (kind === "launch") return "Opening day";
  if (kind === "school") return "Last day of term";
  return "The big day";
};

export type EnsureBigDayResult = Readonly<{
  nodeId: string;
  outcome:
    | "created"
    | "redated"
    | "unchanged"
    /** Another shown date already sits on the day, so no second row is made. */
    | "covered"
    /** No target date: an existing row stays as it is (a wedding's was undated when its date was cleared). */
    | "no-date";
}>;

/**
 * Keep the Project's target date on the plan as one real, editable row.
 *
 * Never unhides and never deletes: hiding, cancelling and renaming are the
 * owner's calls and survive every run.
 */
export async function ensureBigDayRow(
  workspaceSlug: string,
  planSlug: string,
  targetDate: string | null,
  title: string,
): Promise<EnsureBigDayResult> {
  const nodeId = bigDayNodeId(planSlug);
  if (!targetDate || isDemoMode()) return { nodeId, outcome: "no-date" };

  const overlays = await getNodeOverlaysForWorkspace(workspaceSlug);
  const existing = overlays.find((overlay) => overlay.nodeId === nodeId);

  if (existing) {
    if (existing.manualTargetDate === targetDate) {
      return { nodeId, outcome: "unchanged" };
    }
    // A new target date is the newer word, so an older date edit on the row
    // gives way to it. Hidden, state and title are not named, so they stay.
    await upsertNodeOverlay(workspaceSlug, {
      nodeId,
      source: "manual",
      manualTargetDate: targetDate,
      dateOverrideMode: "inherit",
    });
    await updateSharedPage({ workspaceSlug, projectSlug: planSlug, nodeIds: [nodeId] });
    return { nodeId, outcome: "redated" };
  }

  const nodes = await getEffectiveNodesForWorkspace(workspaceSlug);
  const covered = nodes.some(
    (node) =>
      node.projectSlug === planSlug &&
      !node.hidden &&
      node.audienceState !== "cancelled" &&
      node.targetDate === targetDate,
  );
  if (covered) return { nodeId, outcome: "covered" };

  await upsertNodeOverlay(workspaceSlug, {
    nodeId,
    source: "manual",
    manualTitle: title.trim().slice(0, TITLE_LIMIT) || "The big day",
    manualStatus: "next",
    manualTargetDate: targetDate,
    dateOverrideMode: "inherit",
  });
  await updateSharedPage({ workspaceSlug, projectSlug: planSlug, nodeIds: [nodeId], addToDraft: true });
  return { nodeId, outcome: "created" };
}

/**
 * A wedding's date was saved or cleared away from the Timeline: its wedding
 * day moves with it at once, for guests too, and keeps its name, photos and
 * notes. Only a row that exists is moved; making one is `ensureBigDayRow`'s,
 * when the owner opens the plan. A cleared row holds no date, so the next one
 * puts it back, whatever day that is.
 */
export async function moveBigDayRow(workspaceSlug: string, planSlug: string, day: string | null): Promise<void> {
  const nodeId = bigDayNodeId(planSlug);
  const row = (await getEffectiveNodesForWorkspace(workspaceSlug)).find((node) => node.id === nodeId);
  // On that day already: the owner has just moved it there, and this is the wedding date following.
  if (!row || (day && row.targetDate === day)) return;
  await upsertNodeOverlay(workspaceSlug, {
    nodeId,
    source: "manual",
    manualTargetDate: day,
    dateOverrideMode: "inherit",
  });
  await updateSharedPage({ workspaceSlug, projectSlug: planSlug, nodeIds: [nodeId] });
}

/**
 * Guests who can see the big day see its new date. One just made also joins a
 * page that has not been shared yet, and no other. The row is already saved,
 * so a failure here is logged and the owner is shown the difference.
 */
async function updateSharedPage(
  input: Parameters<typeof import("./shared-page")["sharedPageAfterSave"]>[0],
): Promise<void> {
  const { sharedPageAfterSave } = await import("@/modules/timeline/server/shared-page");
  await sharedPageAfterSave(input);
}

/**
 * The plan the big day lives on: the one bound to the Project, else the first
 * plan that names no Project (the one a first sync would bind). Read-only.
 */
export function primaryPlanSlug(
  plans: ReadonlyArray<Readonly<{ slug: string; sourceTasksWorkspaceId: string | null }>>,
  tasksWorkspaceId: string | null | undefined,
): string | null {
  if (!tasksWorkspaceId) return null;
  const bound = plans.find((plan) => plan.sourceTasksWorkspaceId === tasksWorkspaceId);
  return (bound ?? plans.find((plan) => !plan.sourceTasksWorkspaceId))?.slug ?? null;
}

export type HealBigDayReason = "rate-limited" | "unavailable" | "archived";

export type HealBigDayResult =
  /** `changed` is true when a row was written, so the page is worth re-reading. */
  | { ok: true; changed: boolean }
  | { error: string; reason: HealBigDayReason };

export const HEAL_BIG_DAY_COPY: Record<Exclude<HealBigDayReason, "archived">, string> = {
  "rate-limited": "Too many tries. Wait a minute and try again.",
  unavailable: "Something went wrong. Reload the page and try again.",
};

const KINDS: readonly BigDayKind[] = ["wedding", "launch", "school", "plain"];

export type HealBigDayDeps = Readonly<{
  requireUser(): Promise<string>;
  /** True when the call is within its limit. */
  allow(bucket: string, key: string, limit: number, seconds: number): Promise<boolean>;
  getWorkspace(slug: string): Promise<{
    slug: string;
    name: string;
    ownerUserId: string;
    suiteWorkspaceId: string | null;
  } | null>;
  getPlans(
    workspaceSlug: string,
  ): Promise<ReadonlyArray<Readonly<{ slug: string; sourceTasksWorkspaceId: string | null }>>>;
  /** Current Tasks membership of the bound Project, and whether it is archived. */
  archiveState(
    userId: string,
    workspace: Readonly<{ suiteWorkspaceId: string | null }>,
  ): Promise<Readonly<{ kind: "active" | "archived" | "unknown" }>>;
  /** The Project's target date; null when it has none, undefined when unknown. */
  readTargetDate(userId: string, tasksWorkspaceId: string): Promise<string | null | undefined>;
  ensureBigDayRow(
    workspaceSlug: string,
    planSlug: string,
    targetDate: string | null,
    title: string,
  ): Promise<EnsureBigDayResult>;
  /**
   * Finish a move of the big day that the target date could not follow when
   * it was made (`finishBigDayMove`). `none` when there is nothing to finish.
   */
  finishMove?(
    input: Readonly<{ workspaceSlug: string; planSlug: string; tasksWorkspaceId: string; targetDate: string }>,
  ): Promise<"none" | "followed" | "failed">;
  archivedRefusal: string;
  revalidate(planSlug: string): void;
}>;

/**
 * Put the big day row right when the plan opens: a target date set on the
 * Project page, or before this row existed, has no row until something writes
 * it. A render must not write, so the owner view calls this once on mount.
 */
export async function healBigDay(
  deps: HealBigDayDeps,
  workspaceSlug: string,
  planSlug: string,
  variant?: BigDayKind,
): Promise<HealBigDayResult> {
  const userId = await deps.requireUser();
  const refuse = (reason: Exclude<HealBigDayReason, "archived">): HealBigDayResult => ({
    error: HEAL_BIG_DAY_COPY[reason],
    reason,
  });

  // It runs on every open of the plan, so the limit is generous.
  if (!(await deps.allow("heal-big-day", userId, 30, 60))) return refuse("rate-limited");

  // One answer for "not yours" and "not there", so neither can be told apart.
  const workspace =
    typeof workspaceSlug === "string" ? await deps.getWorkspace(workspaceSlug) : null;
  if (!workspace || workspace.ownerUserId !== userId) return refuse("unavailable");
  // No Project behind this Timeline means no target date to follow.
  if (!workspace.suiteWorkspaceId) return { ok: true, changed: false };

  // Only the Project's own plan carries its big day.
  const plans = await deps.getPlans(workspace.slug);
  if (primaryPlanSlug(plans, workspace.suiteWorkspaceId) !== planSlug) {
    return plans.some((plan) => plan.slug === planSlug)
      ? { ok: true, changed: false }
      : refuse("unavailable");
  }

  const archive = await deps.archiveState(userId, workspace);
  if (archive.kind === "archived") return { error: deps.archivedRefusal, reason: "archived" };
  // Membership not proved: write nothing.
  if (archive.kind !== "active") return refuse("unavailable");

  const targetDate = await deps.readTargetDate(userId, workspace.suiteWorkspaceId);
  if (targetDate === undefined) return refuse("unavailable");
  if (targetDate === null) return { ok: true, changed: false };

  const finished = await deps.finishMove?.({
    workspaceSlug: workspace.slug,
    planSlug,
    tasksWorkspaceId: workspace.suiteWorkspaceId,
    targetDate,
  });
  if (finished === "failed") return refuse("unavailable");
  if (finished === "followed") {
    deps.revalidate(planSlug);
    return { ok: true, changed: true };
  }

  const kind = KINDS.includes(variant as BigDayKind) ? variant : undefined;
  let result: EnsureBigDayResult;
  try {
    result = await deps.ensureBigDayRow(
      workspace.slug,
      planSlug,
      targetDate,
      bigDayTitle(kind),
    );
  } catch {
    return refuse("unavailable");
  }
  const changed = result.outcome === "created" || result.outcome === "redated";
  if (changed) deps.revalidate(planSlug);
  return { ok: true, changed };
}
