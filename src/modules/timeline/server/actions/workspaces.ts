"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { redirect } from "next/navigation";
import { clerkClient } from "@clerk/nextjs/server";
import { requireUser } from "@/modules/timeline/server/auth";
import { db } from "@/modules/timeline/server/db/timeline-client";
import {
  createWorkspace,
  createProject,
  getWorkspace,
  getWorkspacesForUser,
  getProjectsForWorkspace,
  getEffectiveNodesForWorkspace,
  seedWorkspaceFromTemplate,
  isWorkspacePublished,
  writeRoadmapNodes,
  upsertNodeOverlay,
  batchUpsertNodeSortOrders,
  bindProjectToTasksWorkspace,
  type NodeOverlayInput,
} from "@/modules/timeline/server/db/timeline-queries";
import { isValidSlug, slugify } from "@/modules/timeline/lib/reserved-slugs";
import { planMilestoneReconciliation } from "@/modules/timeline/lib/milestone-reconciliation";
import { checkRateLimit, getClientIp, type RateLimitResult } from "@/modules/timeline/lib/rate-limit";
import { getSyncedTemplateRoadmap } from "@/modules/timeline/lib/templates.generated";
import { getPersonalFeatureTier } from "@/server/db/entitlements";
import { tierAtLeast } from "@/lib/entitlements-shared/tiers";
import { isDemoMode } from "@/lib/access-mode";
import { demoEffectiveNodes } from "@/modules/timeline/lib/roadmap/demo-data";
import type {
  AudienceItemState,
  Status,
} from "@/modules/timeline/server/db/timeline-schema";
import type { FollowBigDayOutcome } from "@/modules/timeline/server/big-day-target";
import { recordSponsoredUse } from "@/lib/account/instrumentation/call-site";
import { isCurrentSyncTarget } from "@/modules/timeline/server/sync/sync-target";
import type { SharedPageAfterSave } from "@/modules/timeline/server/shared-page";

/** Translate a denied RateLimitResult into the correct user-facing error string. */
function rateLimitError(result: RateLimitResult & { allowed: false }): string {
  if (result.reason !== "quota") {
    return "This isn’t available right now. Try again shortly.";
  }
  return "Too many requests. Try again later.";
}

/** Roadmap's tier policy (E-4, 2026-05-14; revised post-validation):
 *  - Free / Event / Wedding: max 1 workspace.
 *  - Workspace / Studio: unlimited.
 *  Matches signalstudio.ie/pricing, Event sells "One workspace,
 *  event-shaped" and Wedding is for one wedding. Only Workspace+
 *  bypasses the cap. Tier is read from the shared signal-entitlements
 *  DB. Failures resolve to "free" so a transient DB blip can't unlock
 *  paid capacity. */
const FREE_WORKSPACE_CAP = 1;

/**
 * Pull the user's display name + primary email from Clerk for
 * attribution + reply gesture on the public guest view (Sprint 2
 * cycles 10.2 + 10.3). Best-effort: any failure returns nulls so
 * workspace creation never blocks on Clerk.
 *
 * Cached together because both come from the same Clerk.users.getUser
 * call. Owner email powers the mailto reply on /[workspaceSlug]/update.
 */
async function resolveOwnerIdentity(
  userId: string,
): Promise<{ name: string | null; email: string | null }> {
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const email = user.emailAddresses?.[0]?.emailAddress ?? null;
    const full = [user.firstName, user.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (full) return { name: full, email };
    if (user.username) return { name: user.username, email };
    if (email) return { name: email.split("@")[0], email };
    return { name: null, email };
  } catch {
    return { name: null, email: null };
  }
}

// ---------------------------------------------------------------------------
// Workspace creation
// ---------------------------------------------------------------------------

export type CreateWorkspaceResult =
  | { ok: true }
  | { error: string };

export async function createWorkspaceAction(
  formData: FormData,
): Promise<CreateWorkspaceResult> {
  const userId = await requireUser();

  // Rate limit: 5 workspace creations per IP per hour
  const ip = await getClientIp();
  const rlResult = await checkRateLimit("create-workspace", ip, 5, 3600);
  if (!rlResult.allowed) return { error: rateLimitError(rlResult) };

  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const slug = (formData.get("slug") as string | null)?.trim() ?? "";
  const fromTemplate =
    (formData.get("fromTemplate") as string | null)?.trim() || null;

  if (!name) return { error: "Workspace name is required." };
  if (name.length > 80) {
    return { error: "Workspace name must be 80 characters or fewer." };
  }
  if (!slug) return { error: "Slug is required." };
  if (!isValidSlug(slug)) {
    return {
      error:
        "Slug must be 3–32 characters, lowercase letters, numbers, and hyphens only. No reserved words.",
    };
  }

  // Resolve template up front so we don't create a workspace then fail
  // on the seed step.
  const template = fromTemplate ? getSyncedTemplateRoadmap(fromTemplate) : null;
  if (fromTemplate && !template) {
    return { error: `Unknown template id: ${fromTemplate}` };
  }

  // A template whose plan points at one known day asks for that day here. The
  // answer stays optional, so a workspace still seeds without it, but a date
  // that was typed must be a real calendar day rather than a silently dropped
  // typo. Templates with no anchor ignore the field entirely.
  const anchorDateInput =
    (formData.get("anchorDate") as string | null)?.trim() || null;
  if (anchorDateInput && !isCalendarDate(anchorDateInput)) {
    return { error: "Enter that date as a real calendar day, like 2026-10-03." };
  }
  const anchorDate = template?.roadmap.anchor ? anchorDateInput : null;

  // Uniqueness check
  const existing = await getWorkspace(slug);
  if (existing) {
    return { error: "That slug is already taken. Try another." };
  }

  // January Pro retains an unlimited workspace count. This personal allowance
  // checks local revocations too; it does not grant another project's features.
  // Event and Wedding retain the existing one-workspace creation cap.
  const tier = await getPersonalFeatureTier(userId);
  if (!tierAtLeast(tier, "workspace")) {
    const owned = await getWorkspacesForUser(userId);
    if (owned.length >= FREE_WORKSPACE_CAP) {
      const message =
        tier === "event"
          ? "Event includes one workspace, and you already have it."
          : tier === "wedding"
            ? "Wedding includes one workspace, and you already have it."
            : "Free includes one workspace, and you already have it.";
      return { error: message };
    }
  }

  const owner = await resolveOwnerIdentity(userId);

  await createWorkspace({
    slug,
    name,
    ownerUserId: userId,
    ownerName: owner.name,
    ownerEmail: owner.email,
    templateId: template?.id ?? null,
  });

  if (template) {
    await seedWorkspaceFromTemplate({ workspaceSlug: slug, template, anchorDate });
  }

  revalidatePath(WEDDING_PAGES, "layout");
  redirect(template ? `/${slug}` : PRODUCT_APP_PATHS.timeline);
}

// ---------------------------------------------------------------------------
// Project creation
// ---------------------------------------------------------------------------

export type CreateProjectResult =
  | { ok: true; slug: string }
  | { error: string };

export async function createProjectAction(
  workspaceSlug: string,
  formData: FormData,
): Promise<CreateProjectResult> {
  const userId = await requireUser();

  // Rate limit: 20 project creations per IP per hour. createWorkspaceAction
  // is also limited; this covers the project-creation path (reviewer P1, 2026-05-15).
  const ip = await getClientIp();
  const rlResult = await checkRateLimit("create-project", ip, 20, 3600);
  if (!rlResult.allowed) return { error: rateLimitError(rlResult) };

  // Verify user owns this workspace
  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Workspace not found." };
  }

  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const rawSlug = (formData.get("slug") as string | null)?.trim() ?? "";
  const slug = rawSlug || slugify(name);

  if (!name) return { error: "Project name is required." };
  if (!isValidSlug(slug)) {
    return {
      error:
        "Slug must be 3–32 characters, lowercase letters, numbers, and hyphens only.",
    };
  }

  // Check slug uniqueness within workspace
  const projects = await getProjectsForWorkspace(workspaceSlug);
  if (projects.some((p) => p.slug === slug)) {
    return { error: "A project with that slug already exists in this workspace." };
  }

  // If the workspace is currently published, new projects inherit that state
  // so the public view doesn't go dark when the owner adds a project to an
  // already-live workspace. (seamless-ecosystem-2026-05-18)
  const workspaceIsPublished = await isWorkspacePublished(workspaceSlug);
  const publishedAt = workspaceIsPublished ? new Date() : null;
  await createProject({ slug, name, workspaceSlug, publishedAt });

  revalidatePath(WEDDING_PAGES, "layout");
  return { ok: true, slug };
}

// ---------------------------------------------------------------------------
// Sync milestones from Tasks DB → private draft
// ---------------------------------------------------------------------------

export type SyncMilestonesResult =
  | {
      ok: true;
      count: number;
      /** False when the source was truncated, so the caller can say
       *  "showing the first N" instead of implying the list is whole. */
      complete: boolean;
      /** Present when the source was truncated. */
      totalCount?: number;
      /**
       * When this refresh actually landed, so a surface can say "Last
       * refreshed …" from the value it was given rather than from the moment
       * it happened to render (WP4, plan §6.5).
       */
      refreshedAt?: number;
      /**
       * True when a NEWER refresh committed while this one was reading, so
       * this result was deliberately not written.
       *
       * It is `ok` because nothing failed and nothing is stale — the newer
       * snapshot is already on screen. Reporting it as an error would send the
       * user to Retry to fix something that is already correct.
       */
      superseded?: boolean;
      /**
       * False when the source digest was identical to the last committed one,
       * so no node was rewritten (plan §6.5). The surface uses it to skip a
       * full router refresh of a page that is already correct.
       */
      changed?: boolean;
    }
  | {
      error: string;
      /**
       * Whether pressing Retry could plausibly change the answer.
       *
       * A dropped connection is worth retrying. An archived Project, a Project
       * the actor no longer has access to, or a plan that was never connected
       * to one are SETTLED — they answer the same way every time, and a button
       * that cannot work is worse than no button. The surface renders the two
       * differently, so the decision belongs here, where the reason is known.
       */
      retryable: boolean;
    };

export async function syncMilestonesAction(
  workspaceSlug: string,
  projectSlug: string,
): Promise<SyncMilestonesResult> {
  // Demo/review is a read-only fixture boundary. The editor still exercises
  // its real autosync POST lifecycle, but the action returns deterministic
  // fixture evidence before auth, Tasks, or Timeline databases are touched.
  if (isDemoMode()) {
    return {
      ok: true,
      count: demoEffectiveNodes(workspaceSlug).length,
      complete: true,
    };
  }

  const userId = await requireUser();

  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Workspace not found.", retryable: false };
  }

  const ownedProjects = await getProjectsForWorkspace(workspaceSlug);
  if (ownedProjects.length === 0) {
    return { error: "Create a project first.", retryable: false };
  }

  const targetProject = ownedProjects.find((project) => project.slug === projectSlug);
  if (!targetProject) {
    return { error: "Project not found.", retryable: false };
  }
  const canonicalWorkspaceId =
    targetProject.sourceTasksWorkspaceId ?? workspace.suiteWorkspaceId;
  if (!canonicalWorkspaceId) {
    return {
      error:
        "Connect this plan to one canonical Signal Tasks workspace before syncing.",
      retryable: false,
    };
  }
  if (
    targetProject.sourceTasksWorkspaceId &&
    workspace.suiteWorkspaceId &&
    targetProject.sourceTasksWorkspaceId !== workspace.suiteWorkspaceId
  ) {
    return {
      error: "This project is connected to a different canonical workspace.",
      retryable: false,
    };
  }

  // Import lazily to avoid bundling in the non-sync path
  const { makeMilestoneSyncSource } = await import("@/modules/timeline/server/sync/tasks-milestone-source");
  const { getCurrentTasksWorkspaceContext } = await import(
    "@/modules/timeline/server/sync/tasks-workspace-context"
  );

  // Current Tasks membership of the exact Project being synced, proved BEFORE
  // anything is read or written.
  //
  // Everything above this line authorizes the LOCAL Timeline: `getWorkspace`
  // plus `ownerUserId !== userId` proves who owns the Timeline row, and says
  // nothing whatever about whether the actor may still read the Tasks Project
  // it is bound to. A couple whose Tasks Project was deleted, or a
  // collaborator who was removed from it, still owned their Timeline and still
  // reached this code — and the read then returned zero rows, which used to
  // mean "delete everything". Tasks membership is the authorization boundary
  // for Tasks data (ADR 0001 §4); local Timeline ownership is not a substitute
  // for it and never was.
  const membership = await getCurrentTasksWorkspaceContext(
    userId,
    canonicalWorkspaceId,
  );

  // "Not a member" and "could not ask" are different facts and get different
  // answers. Collapsing them is what told every Timeline owner they had lost
  // access to their own project during a ninety-second Tasks migration, with
  // no way to retry — the same authorization-as-absence confusion this wave
  // exists to remove, one layer up from the milestone read.
  if (membership.kind === "unavailable") {
    return {
      error: "Tasks could not be reached. Your timeline is unchanged.",
      retryable: true,
    };
  }
  if (membership.kind === "not-a-member") {
    return {
      error:
        "You no longer have access to the Signal Tasks project this plan is " +
        "connected to. Dates will not refresh from Tasks.",
      retryable: false,
    };
  }
  const tasksContext = membership.context;
  if (tasksContext.archivedAt !== null) {
    // An archived Project takes no new Project-scoped writes (ADR 0001 §5),
    // and reconciliation is a write. Refusing here keeps the archived
    // Project's timeline exactly as the owner left it.
    //
    // The copy says only what is true. Nothing in this module enforces
    // read-only on the timeline itself: `upsertNodeOverlayAction` and every
    // other mutation here check local Timeline ownership and nothing else, so
    // the owner can still edit, reorder, hide, add and publish. Refreshing
    // from Tasks is the one thing that stops. Enforcing the rest is F6/WP7.
    return {
      error:
        "This Signal Tasks project is archived, so Timeline will not refresh " +
        "dates from it.",
      retryable: false,
    };
  }

  const source = makeMilestoneSyncSource();
  if (!source) {
    return {
      error:
        "Tasks sync is not configured. Set TASKS_DATABASE_URL and TASKS_AUTH_TOKEN.",
      retryable: false,
    };
  }

  // ── THE GENERATION, TAKEN BEFORE THE READ ────────────────────────────────
  // Plan §6.5: "a reconcile commits only when its generation/lease is still
  // current". Taking it here — not at commit time — is what lets a later
  // refresh invalidate this one while it is still in flight. Open A, switch to
  // B, come back to A: three overlapping reads, and before this the one that
  // finished LAST won regardless of which had read Tasks most recently.
  //
  // The binding is established first because the state table is keyed to it.
  // A Timeline whose legacy mirrors do not yet prove an exact binding gets no
  // lease and syncs exactly as it did before — that is a reconciliation case
  // (plan §6.3), and refusing to sync it here would break real couples for a
  // safety property that only applies once the binding exists.
  const { acquireSyncLease, commitSyncGeneration, ensureSuiteProjectBinding } =
    await import("@/modules/timeline/server/sync/sync-state");
  const syncTarget = {
    ownerUserId: userId,
    workspaceSlug,
    projectSlug: targetProject.slug,
    tasksWorkspaceId: canonicalWorkspaceId,
  };
  const unavailableTarget = {
    error: "This timeline is no longer available for this refresh. Reload and try again.",
    retryable: false,
  };
  // Binding/lease creation can itself race erasure when FKs are off. Guard
  // those writes too, using one executor for every preparation read and write.
  const preparation = await db.transaction(async (tx) => {
    if (!await isCurrentSyncTarget(tx, syncTarget)) return null;
    const bound = await ensureSuiteProjectBinding({
      tasksWorkspaceId: canonicalWorkspaceId,
      timelineWorkspaceSlug: workspaceSlug,
      primaryTimelineSlug: targetProject.slug,
      authority: { kind: "inherits-workspace-binding" },
    }, tx);
    const lease = bound.kind === "bound"
      ? await acquireSyncLease({
          tasksWorkspaceId: canonicalWorkspaceId,
          timelineWorkspaceSlug: workspaceSlug,
          timelineSlug: targetProject.slug,
        }, tx)
      : null;
    return { lease };
  });
  if (!preparation) return unavailableTarget;
  const { lease } = preparation;

  const snapshot = await source.getMilestonesForClerkId(
    userId,
    canonicalWorkspaceId,
  );

  // What the read proved decides what may be written. A failed, unauthorized
  // or truncated read preserves the previous snapshot; only a snapshot that
  // saw the whole Project may delete anything (plan §6.5). The rule itself is
  // in `planMilestoneReconciliation`, pure and tested there.
  const plan = planMilestoneReconciliation(snapshot);
  if (plan.kind === "skip") {
    // Nothing is written and nothing is deleted. The existing timeline stands
    // and the owner is told, rather than being shown a successful sync of a
    // Project that was never read.
    //
    // The lease is released with the failure recorded, so the next refresh is
    // not blocked behind a lease this one will never use, and "Last refreshed"
    // keeps naming the last time the read actually SUCCEEDED.
    if (lease) {
      await commitSyncGeneration(db, lease, {
        status: plan.reason === "unauthorized" ? "unauthorized" : "error",
        errorCode: plan.code,
      });
    }
    return {
      error:
        plan.reason === "unauthorized"
          ? "Tasks would not authorise this read. Your timeline is unchanged."
          : "Tasks could not be reached. Your timeline is unchanged.",
      // Membership was proved above, so an unauthorized answer here is the
      // read token or the connection, not the actor. Both are worth retrying.
      retryable: true,
    };
  }

  // One canonical Tasks workspace maps to this one explicitly selected
  // Timeline project. Never pool every member workspace into a first project.
  const milestones = plan.items.map((m) => ({
    ...m,
    workspaceSlug,
    projectSlug: targetProject.slug,
  }));

  const refreshedAt = Date.now();
  const outcome = {
    status:
      plan.reconcile === "destructive"
        ? milestones.length === 0
          ? ("empty" as const)
          : ("complete" as const)
        : ("partial" as const),
    sourceCount:
      snapshot.kind === "complete" || snapshot.kind === "partial"
        ? snapshot.totalCount
        : null,
    importedCount: milestones.length,
    snapshotDigest: snapshot.kind === "complete" ? snapshot.digest : null,
  };

  // Plan §6.5: "unchanged digest updates freshness without rewriting nodes".
  // A whole snapshot identical to the last committed one means every row this
  // write would make is already there, so the refresh costs a freshness update
  // and nothing else — no upsert of every node, no delete pass, and no cache
  // invalidation of a page that is already correct. Only a `complete` snapshot
  // carries a digest, and only a destructive plan can claim to have seen
  // everything, so both are required.
  const unchanged =
    plan.reconcile === "destructive" &&
    snapshot.kind === "complete" &&
    lease !== null &&
    lease.previousDigest !== null &&
    lease.previousDigest === snapshot.digest;

  const { changedNodeIds, readPlanNodes, sharedPageAfterSave } = await import(
    "@/modules/timeline/server/shared-page"
  );
  let changedNodes: string[] = [];
  const committed = await db.transaction(async (tx) => {
    // The source read awaited another store. Revalidate this exact local
    // owner/project/binding even for an unchanged digest or a held lease.
    if (!await isCurrentSyncTarget(tx, syncTarget)) return "unavailable";
    if (lease) {
      const current = await commitSyncGeneration(tx, lease, outcome, refreshedAt);
      if (!current) return "superseded";
    }
    // A legacy null child inherits only from the still-current exact parent.
    await bindProjectToTasksWorkspace(
      workspaceSlug, targetProject.slug, canonicalWorkspaceId,
      { kind: "inherits-workspace-binding" }, tx,
    );
    if (unchanged) return "applied";
    const before = await readPlanNodes(tx, workspaceSlug, targetProject.slug);
    await writeRoadmapNodes(workspaceSlug, targetProject.slug, milestones, {
      reconcile: plan.reconcile,
      executor: tx,
    });
    changedNodes = changedNodeIds(before, await readPlanNodes(tx, workspaceSlug, targetProject.slug));
    return "applied";
  });
  if (committed === "unavailable") return unavailableTarget;
  if (committed === "superseded") {
    return {
      ok: true,
      count: milestones.length,
      complete: plan.reconcile === "destructive",
      superseded: true,
    };
  }

  // A date guests can already see follows its source. A new date stays private,
  // and one that left Tasks stays until the owner updates the page.
  await sharedPageAfterSave({ workspaceSlug, projectSlug: targetProject.slug, nodeIds: changedNodes });

  // Revalidate private draft only, NOT the public URL (D6 two-gate).
  // Skipped when the digest did not move: nothing was rewritten, so there is
  // nothing to invalidate.
  if (!unchanged) {
    revalidatePath(WEDDING_PAGES, "layout");
  }

  return plan.reconcile === "destructive"
    ? {
        ok: true,
        count: milestones.length,
        complete: true,
        refreshedAt,
        changed: !unchanged,
      }
    : {
        ok: true,
        count: milestones.length,
        complete: false,
        totalCount: snapshot.kind === "partial" ? snapshot.totalCount : undefined,
        refreshedAt,
        changed: true,
      };
}

// ---------------------------------------------------------------------------
// Curation overlay upsert
// ---------------------------------------------------------------------------

/**
 * Refuse a curation write when the bound Tasks Project is PROVED archived
 * (F6, ADR 0001 §5: archived is read-only for Project-scoped operations).
 *
 * The gate lives in the actions rather than in the page, because the page is
 * not what protects anything: a Server Action is addressable by any
 * authenticated user whatever the UI renders, and until now these three
 * checked local Timeline ownership and nothing else — which is why an archived
 * Project's Timeline rendered as full edit mode and every control in it worked.
 *
 * Only a proved archive refuses. An unreachable Tasks database leaves the
 * behaviour exactly as it was: taking every owner's Timeline read-only for the
 * length of an outage would be a much larger harm than the one being prevented
 * here, which is a private edit to a Timeline the owner still owns. Publishing
 * is the opposite trade and is gated the opposite way, in
 * `requireFreshAudienceMutationAuthority`.
 */
async function refuseArchivedCuration(
  userId: string,
  workspace: Readonly<{ suiteWorkspaceId: string | null }>,
): Promise<{ error: string } | null> {
  const { readBoundProjectArchiveState, ARCHIVED_PROJECT_REFUSAL } = await import(
    "@/modules/timeline/server/archived-project-policy"
  );
  const state = await readBoundProjectArchiveState(userId, workspace);
  return state.kind === "archived" ? { error: ARCHIVED_PROJECT_REFUSAL } : null;
}

export type UpsertOverlayResult =
  | {
      ok: true;
      /** The Project's target date moved with this row. */
      movedBigDay?: true;
      /** Saved, with something the owner should know. */
      notice?: string;
      /**
       * What guests now see, when this date is on the shared page. `stale`:
       * saved here, but the shared page could not be updated. `removed` names
       * the date when hiding it took it off, so undo can pass `showGuests`.
       */
      sharedPage?: SharedPageAfterSave;
    }
  | { error: string };

const AUDIENCE_STATES: readonly AudienceItemState[] = [
  "covered",
  "now",
  "next",
  "later",
  "cancelled",
];

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function validateOverlayInput(overlay: NodeOverlayInput): string | null {
  if (
    typeof overlay?.nodeId !== "string" ||
    !overlay.nodeId ||
    overlay.nodeId.length > 240
  ) {
    return "That date is not valid.";
  }
  if (
    overlay.labelOverride !== undefined &&
    overlay.labelOverride !== null &&
    (typeof overlay.labelOverride !== "string" ||
      overlay.labelOverride.length > 120)
  ) {
    return "Date names must be 120 characters or fewer.";
  }
  if (
    overlay.audienceStateOverride !== undefined &&
    overlay.audienceStateOverride !== null &&
    !AUDIENCE_STATES.includes(overlay.audienceStateOverride)
  ) {
    return "Choose a valid state for guests.";
  }
  if (
    overlay.dateOverrideMode !== undefined &&
    !["inherit", "date", "undated"].includes(overlay.dateOverrideMode)
  ) {
    return "Choose a valid date setting.";
  }
  if (
    overlay.dateOverrideMode === "date" &&
    (typeof overlay.dateOverride !== "string" ||
      !isCalendarDate(overlay.dateOverride))
  ) {
    return "Choose a real calendar date.";
  }
  if (
    (overlay.dateOverrideMode === "inherit" ||
      overlay.dateOverrideMode === "undated") &&
    overlay.dateOverride !== null
  ) {
    return "That date setting is incomplete. Reload and try again.";
  }
  if (
    overlay.dateOverride !== undefined &&
    overlay.dateOverride !== null &&
    overlay.dateOverrideMode !== "date"
  ) {
    return "Choose how this date should be displayed.";
  }
  return null;
}

export async function upsertNodeOverlayAction(
  workspaceSlug: string,
  projectSlug: string,
  overlay: NodeOverlayInput,
  options: Readonly<{
    /** Undo of a move that took the target date along: it brings it back. */
    withBigDay?: boolean;
    /** Undo of a wedding's first day: the day to take back, if it is still the wedding date. */
    takeBack?: string | null;
    /** Undo of a removal that took the date off the shared page: guests see it again. */
    showGuests?: boolean;
  }> = {},
): Promise<UpsertOverlayResult> {
  const inputError = validateOverlayInput(overlay);
  if (inputError) return { error: inputError };
  const userId = await requireUser();

  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Something went wrong. Reload the page and try again." };
  }
  const archived = await refuseArchivedCuration(userId, workspace);
  if (archived) return archived;
  const authorizedProjects = await getProjectsForWorkspace(workspaceSlug);
  if (!authorizedProjects.some((project) => project.slug === projectSlug)) {
    return { error: "That project is no longer available." };
  }
  const projectNodes = (await getEffectiveNodesForWorkspace(workspaceSlug))
    .filter((node) => node.projectSlug === projectSlug);
  const before = projectNodes.find((node) => node.id === overlay.nodeId);
  const isExistingProjectNode = before !== undefined;
  if (!isExistingProjectNode) {
    return { error: "That date is no longer part of this project." };
  }

  try {
    await upsertNodeOverlay(workspaceSlug, overlay);
  } catch {
    return { error: "Couldn’t save that date. Check your connection and try again." };
  }

  // Moving the big day moves the Project's target date with it.
  let bigDay: FollowBigDayOutcome = "not-big-day";
  if (overlay.dateOverrideMode !== undefined) {
    const [{ followBigDay }, { readProjectTargetDate }, { setProjectTargetDateAction }, { bigDaySettings }, { withProjectIdentity }] = await Promise.all([
      import("@/modules/timeline/server/big-day-target"),
      import("@/modules/timeline/server/sync/tasks-target-date"),
      import("@/server/actions/project-overview"),
      import("@/modules/timeline/server/big-day"),
      import("@/modules/timeline/server/project-identity"),
    ]);
    bigDay = await followBigDay(
      {
        getPlans: async () => authorizedProjects,
        readTargetDate: readProjectTargetDate,
        setTargetDate: setProjectTargetDateAction,
        isWedding: async () => bigDaySettings(projectSlug, await withProjectIdentity(userId, workspace)).kind === "wedding",
        stampRow: (slug, nodeId, targetDate) =>
          upsertNodeOverlay(slug, { nodeId, source: "manual", manualTargetDate: targetDate }),
      },
      { userId, workspace, planSlug: projectSlug, edit: overlay, before: projectNodes, claimed: options?.withBigDay === true, takeBack: options?.takeBack },
    );
  }
  if (bigDay === "refused" || bigDay === "newer") {
    // Put the row back as it was. Left moved, a stand-in would get a second big day beside it on the
    // next open, and a wedding's first day, or the Undo of one, would be known to the Timeline alone.
    try {
      await upsertNodeOverlay(workspaceSlug, {
        nodeId: overlay.nodeId,
        dateOverrideMode: before!.dateOverrideMode,
        dateOverride: before!.dateOverride,
        ...(overlay.labelOverride !== undefined ? { labelOverride: before!.labelOverride } : {}),
      });
    } catch {
      return { error: "Something went wrong. Reload the page and try again." };
    }
    return {
      error: bigDay === "newer"
        ? "The wedding date has changed since then, so nothing was undone. Reload the page to see it."
        : "This date couldn’t be saved everywhere it’s used, so nothing was changed. Try again.",
    };
  }

  const sharedPage = options?.showGuests === true
    ? await showGuestsAgain(userId, workspace, projectSlug, overlay.nodeId)
    : await updateSharedPage(userId, workspace, projectSlug, overlay.nodeId);

  // The catch above returns on failure, so reaching here proves the write.
  await recordSponsoredUse(
    {
      product: "timeline",
      kind: "timeline_curated",
      objectKey: `${workspaceSlug}/${projectSlug}`,
      subjectId: userId,
      workspaceId: workspace.suiteWorkspaceId,
    },
    true,
  );

  // Revalidate curation view only, public URL not touched until Publish
  revalidatePath(WEDDING_PAGES, "layout");

  return {
    ok: true,
    ...(bigDay === "followed" ? { movedBigDay: true as const } : {}),
    ...(bigDay === "failed" && overlay.dateOverrideMode === "date"
      ? { notice: "Moved here, but the project’s target date hasn’t changed yet. It will catch up the next time you open this plan." }
      : {}),
    ...(sharedPage.status === "none" ? {} : { sharedPage }),
  };
}

/**
 * Carry a saved date to guests, if they can see it. Never throws: the date is
 * already saved. New words on a live page need the same fresh proof as sharing
 * did, so without it this is `stale`. Taking a date off never does.
 */
async function updateSharedPage(
  userId: string,
  workspace: NonNullable<Awaited<ReturnType<typeof getWorkspace>>>,
  projectSlug: string,
  nodeId: string,
  details?: "exact",
): Promise<SharedPageAfterSave> {
  const [{ sharedPageAfterSave }, { requireFreshAudienceMutationAuthority }] = await Promise.all([
    import("@/modules/timeline/server/shared-page"),
    import("@/modules/timeline/server/audience-authority"),
  ]);
  return sharedPageAfterSave({
    workspaceSlug: workspace.slug,
    projectSlug,
    nodeIds: [nodeId],
    details,
    proveSource: () => requireFreshAudienceMutationAuthority(userId, workspace),
  });
}

/** Undo of a removal. Putting a date in front of guests needs fresh proof, so it can come back `stale`. */
async function showGuestsAgain(
  userId: string,
  workspace: NonNullable<Awaited<ReturnType<typeof getWorkspace>>>,
  projectSlug: string,
  nodeId: string,
): Promise<SharedPageAfterSave> {
  try {
    const [{ setDateVisibility }, { sharedPageDefaults, sharedPageTargetDate }, { withFreshAudienceMutationAuthority }] =
      await Promise.all([
        import("@/modules/timeline/server/shared-page"),
        import("@/modules/timeline/server/shared-page-request"),
        import("@/modules/timeline/server/audience-authority"),
      ]);
    const [defaults, targetDate] = await Promise.all([
      sharedPageDefaults(userId, workspace),
      sharedPageTargetDate(userId, workspace, projectSlug),
    ]);
    return await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      setDateVisibility({ workspaceSlug: workspace.slug, projectSlug, nodeId, visible: true, authority, defaults, targetDate }),
    );
  } catch {
    return { status: "stale" };
  }
}

export type MilestoneDetails = { time: string | null; place: string | null; note: string | null; forYou: boolean };
export type SaveMilestoneDetailsResult =
  | { ok: true; details: MilestoneDetails; /** As in `UpsertOverlayResult`. */ sharedPage?: SharedPageAfterSave }
  | { error: string };

/**
 * A milestone's optional time, place and guest note (Master 4's day panel and
 * rows). Stored in the plan's existing presentation settings, keyed by the
 * milestone's id: no new column. Guests who can see the date see them at once.
 * "For you" is the same kind of flag: guests see the tag and, if they follow,
 * get a reminder a week before.
 */
export async function saveMilestoneDetailsAction(
  workspaceSlug: string,
  projectSlug: string,
  nodeId: string,
  details: { time?: string | null; place?: string | null; note?: string | null; forYou?: boolean | null },
): Promise<SaveMilestoneDetailsResult> {
  if (isDemoMode()) return { error: "Demo mode is read-only." };
  if (typeof nodeId !== "string" || !nodeId || nodeId.length > 200 || typeof details !== "object" || details === null) {
    return { error: "Something went wrong. Reload the page and try again." };
  }
  const userId = await requireUser();
  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Something went wrong. Reload the page and try again." };
  }
  const archived = await refuseArchivedCuration(userId, workspace);
  if (archived) return archived;
  const projectNodes = (await getEffectiveNodesForWorkspace(workspaceSlug))
    .filter((node) => node.projectSlug === projectSlug);
  if (!projectNodes.some((node) => node.id === nodeId)) {
    return { error: "That date is no longer part of this project." };
  }
  try {
    const { master3Settings } = await import("@/modules/timeline/server/master3-settings");
    const saved = await master3Settings.setProjectItemDetails(userId, workspaceSlug, projectSlug, nodeId, {
      ...("time" in details ? { time: details.time ?? null } : {}),
      ...("place" in details ? { place: details.place ?? null } : {}),
      ...("note" in details ? { note: details.note ?? null } : {}),
      ...("forYou" in details ? { forYou: details.forYou === true } : {}),
    });
    const sharedPage = await updateSharedPage(userId, workspace, projectSlug, nodeId, "exact");
    revalidatePath(WEDDING_PAGES, "layout");
    return { ok: true, ...(sharedPage.status === "none" ? {} : { sharedPage }), details: { time: saved.time ?? null, place: saved.place ?? null, note: saved.note ?? null, forYou: saved.forYou === true } };
  } catch (error) {
    if (error instanceof TypeError) return { error: error.message };
    return { error: "Couldn’t save that date. Check your connection and try again." };
  }
}

export type CreateManualMilestoneResult =
  | { ok: true; nodeId: string }
  | { error: string };

export async function createManualMilestoneAction(
  workspaceSlug: string,
  projectSlug: string,
  input: {
    title: string;
    state: AudienceItemState;
    date: string | null;
  },
): Promise<CreateManualMilestoneResult> {
  const title = input.title?.trim();
  if (!title || title.length > 80) {
    return { error: "Date names must be between 1 and 80 characters." };
  }
  if (!AUDIENCE_STATES.includes(input.state)) {
    return { error: "Choose a valid state for guests." };
  }
  if (input.date !== null && !isCalendarDate(input.date)) {
    return { error: "Choose a real calendar date." };
  }

  const userId = await requireUser();
  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Something went wrong. Reload the page and try again." };
  }
  const archived = await refuseArchivedCuration(userId, workspace);
  if (archived) return archived;
  const authorizedProjects = await getProjectsForWorkspace(workspaceSlug);
  if (!authorizedProjects.some((project) => project.slug === projectSlug)) {
    return { error: "That project is no longer available." };
  }

  const statusByState: Record<AudienceItemState, Status> = {
    covered: "shipped",
    now: "in-flight",
    next: "next",
    later: "next",
    cancelled: "refused",
  };
  const nodeId = `manual:${encodeURIComponent(projectSlug)}:${randomUUID()}`;

  try {
    await upsertNodeOverlay(workspaceSlug, {
      nodeId,
      source: "manual",
      manualTitle: title,
      manualStatus: statusByState[input.state],
      manualTargetDate: input.date,
      audienceStateOverride: input.state,
      dateOverrideMode: "inherit",
    });
  } catch {
    return {
      error: "Couldn’t add that date. Check your connection and try again.",
    };
  }

  revalidatePath(WEDDING_PAGES, "layout");
  return { ok: true, nodeId };
}

// ---------------------------------------------------------------------------
// Reorder nodes (BV-2: batch-write ALL sibling sortOverride values)
// ---------------------------------------------------------------------------

export type ReorderNodesResult = { ok: true } | { error: string };

/**
 * Persist the full ordered node list after a drag-drop.
 *
 * Writes sortOverride for EVERY node in the lane, not just the moved node —
 * so reload order is deterministic regardless of the Tasks-side sortOrder
 * values. Fixes the BV-2 defect where sibling nodes reverted to Tasks DB
 * order on the next page load.
 *
 * D6 invariant: revalidates only authenticated /app/timeline owner routes.
 * Never touches /{workspaceSlug}; publication remains the only public gate.
 */
export async function reorderNodesAction(
  workspaceSlug: string,
  projectSlug: string,
  orderedNodeIds: string[],
): Promise<ReorderNodesResult> {
  const userId = await requireUser();

  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) {
    return { error: "Workspace not found." };
  }
  const archived = await refuseArchivedCuration(userId, workspace);
  if (archived) return archived;
  const authorizedProjects = await getProjectsForWorkspace(workspaceSlug);
  if (!authorizedProjects.some((project) => project.slug === projectSlug)) {
    return { error: "That project is no longer available." };
  }
  if (
    orderedNodeIds.length > 200 ||
    new Set(orderedNodeIds).size !== orderedNodeIds.length
  ) {
    return { error: "That order is not valid. Reload and try again." };
  }
  const allowedNodeIds = new Set(
    (await getEffectiveNodesForWorkspace(workspaceSlug))
      .filter((node) => node.projectSlug === projectSlug)
      .map((node) => node.id),
  );
  if (orderedNodeIds.some((nodeId) => !allowedNodeIds.has(nodeId))) {
    return { error: "That order includes another project." };
  }

  const entries = orderedNodeIds.map((nodeId, i) => ({ nodeId, sortOverride: i }));
  try {
    await batchUpsertNodeSortOrders(workspaceSlug, entries);
  } catch {
    // C2 symmetry with upsertNodeOverlayAction, return string error so the
    // caller's optimistic UI can revert + surface a transient role=status
    // message, instead of bubbling a rejected promise into the React tree.
    return { error: "Couldn’t save that reorder. Check your connection and try again." };
  }

  // Revalidate private curation view only, D6 invariant preserved
  revalidatePath(WEDDING_PAGES, "layout");

  return { ok: true };
}

// D6 two-gate path contracts live in ./revalidation-contracts.ts (BV-4).
// NOT re-exported here: a "use server" file may only export async functions.
// Tests import them directly from ./revalidation-contracts.

// ---------------------------------------------------------------------------
// Comments removed 2026-05-12, Suite Review T3 decision. The locked
// refusal on comment threading is now honored at the architecture layer,
// not just at the render gate. Schema column `comments` is preserved
// against any existing owner-side data; the query (getCommentsForTask)
// and the queries-layer addComment helper were also removed. Anything
// reaching for an owner-only annotation surface should ship a private
// description field on the task, not a panel.
