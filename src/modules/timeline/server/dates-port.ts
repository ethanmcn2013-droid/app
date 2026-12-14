import "server-only";

/**
 * The one way out of the Timeline for a Project's dates. The Project page and
 * Home pass in the Tasks milestones they just read; this applies the owner's
 * Timeline changes with the same merge the Timeline uses, and adds the dates
 * that live only on the Timeline.
 *
 * Owner only: a Timeline belongs to one person, and nobody else's page may
 * learn what is on it. Hidden and cancelled rows never leave. Titles, days
 * and a done flag are all that is returned, plus two facts about how the plan
 * counts: no notes, places or publications.
 * Read-only.
 */

import { and, asc, eq, inArray } from "drizzle-orm";
import type { db } from "./db/timeline-client";
import { nodeOverlays, projects, timelineProjectPresentation, workspaces } from "./db/timeline-schema";
import { effectiveNodesFrom, type EffectiveNodeSourceRow } from "./db/timeline-queries";
import { isDemoMode } from "@/lib/access-mode";
import { bigDayNodeId } from "./big-day";
import { passedIsDoneFor } from "@/modules/timeline/components/m4/m4-model";
import { defaultAudienceKind, type ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";

type Database = Pick<typeof db, "select">;

/** A Tasks milestone as the caller read it, already authorized by the caller. */
export type LiveDateRow = Readonly<{
  /** Tasks task id. */
  id: string;
  title: string;
  /** Calendar day in the reader's time zone, or null when undated. */
  date: string | null;
  done: boolean;
}>;

export type TimelineDate = Readonly<{
  /** The Timeline's own id for the row. */
  id: string;
  /** The Tasks task behind it; null for a date added on the Timeline. */
  taskId: string | null;
  title: string;
  date: string | null;
  done: boolean;
  /** The plan's big-day row. */
  bigDay: boolean;
}>;

export type TimelineDates = Readonly<{
  dates: readonly TimelineDate[];
  /** `hidden` when the owner hid or cancelled the big day: it must not be re-added. */
  bigDay: "shown" | "hidden" | "none";
  /**
   * The owner moved the big day, or took its date off, on the Timeline. Its
   * row's date is then their word; otherwise it follows the target date.
   */
  bigDayMoved: boolean;
  /**
   * The target date that row was last saved against. When the Project's target
   * date has changed since, the target date is the newer word and wins, which
   * is also how the row is put right the next time the Timeline opens.
   */
  bigDaySavedFor?: string | null;
  /** The plan counts a date behind today as done (a school year, or the owner's setting). */
  passedIsDone: boolean;
}>;

// One definition of the big-day row's id, owned by the code that writes it.
export { bigDayNodeId };

/** The id a Tasks milestone has on the Timeline. */
export function syncedNodeId(tasksWorkspaceId: string, taskId: string): string {
  return `ms-${tasksWorkspaceId}-${taskId}`;
}

/** The two settings that decide how a plan counts, and nothing else from them. */
function countRuleOf(settings: unknown): { market?: "wedding" | "event" | "launch" | "school"; calAll?: boolean } | undefined {
  const presentation = (settings as { presentation?: { market?: unknown; calAll?: unknown } } | null | undefined)?.presentation;
  if (!presentation || typeof presentation !== "object") return undefined;
  const market = presentation.market;
  return {
    ...(market === "wedding" || market === "event" || market === "launch" || market === "school" ? { market } : {}),
    ...(presentation.calAll === true ? { calAll: true } : {}),
  };
}

/** Epoch, not a clock read: the merge only carries this through, and nothing here returns it. */
const NO_TIMESTAMP = new Date(0);

/**
 * `viewerClerkId` must own the Timeline. A Project with no Timeline owned by
 * the viewer is simply absent from the result, and the caller keeps its own
 * rows for it.
 */
export async function effectiveDatesForWith(
  database: Database,
  viewerClerkId: string,
  liveRowsByTasksWorkspace: ReadonlyMap<string, readonly LiveDateRow[]>,
  /** Each Project's current type, as the caller read it. It decides how a plan counts. */
  types: ReadonlyMap<string, ProjectTypeFacts> = new Map(),
): Promise<Map<string, TimelineDates>> {
  const out = new Map<string, TimelineDates>();
  const tasksWorkspaceIds = [...liveRowsByTasksWorkspace.keys()];
  if (!viewerClerkId || tasksWorkspaceIds.length === 0) return out;

  const bound = await database
    .select({
      workspaceSlug: projects.workspaceSlug,
      planSlug: projects.slug,
      sortOrder: projects.sortOrder,
      tasksWorkspaceId: projects.sourceTasksWorkspaceId,
      suiteWorkspaceId: workspaces.suiteWorkspaceId,
      templateId: workspaces.templateId,
    })
    .from(projects)
    .innerJoin(workspaces, eq(workspaces.slug, projects.workspaceSlug))
    .where(and(eq(workspaces.ownerUserId, viewerClerkId), inArray(projects.sourceTasksWorkspaceId, tasksWorkspaceIds)))
    .orderBy(asc(projects.workspaceSlug), asc(projects.sortOrder), asc(projects.slug));

  // One primary plan per Project: the Timeline joined to this Project wins,
  // then the first plan in a stable order.
  const primary = new Map<string, (typeof bound)[number]>();
  for (const row of bound) {
    if (!row.tasksWorkspaceId) continue;
    const held = primary.get(row.tasksWorkspaceId);
    const joined = row.suiteWorkspaceId === row.tasksWorkspaceId;
    const heldJoined = held ? held.suiteWorkspaceId === held.tasksWorkspaceId : false;
    if (!held || (joined && !heldJoined)) primary.set(row.tasksWorkspaceId, row);
  }
  if (primary.size === 0) return out;

  const slugs = [...new Set([...primary.values()].map((row) => row.workspaceSlug))];
  const [overlayRows, planRows, countRules] = await Promise.all([
    database.select().from(nodeOverlays).where(inArray(nodeOverlays.workspaceSlug, slugs)).orderBy(asc(nodeOverlays.nodeId)),
    database
      .select({ workspaceSlug: projects.workspaceSlug, slug: projects.slug })
      .from(projects)
      .where(inArray(projects.workspaceSlug, slugs))
      .orderBy(asc(projects.sortOrder)),
    // Only how the plan counts is read from its settings. The table is newer
    // than some databases: without it, a plan counts the ordinary way.
    database
      .select({
        workspaceSlug: timelineProjectPresentation.workspaceSlug,
        planSlug: timelineProjectPresentation.projectSlug,
        settings: timelineProjectPresentation.settingsJson,
      })
      .from(timelineProjectPresentation)
      .where(inArray(timelineProjectPresentation.workspaceSlug, slugs))
      .then(
        (rows) => rows,
        () => [],
      ),
  ]);

  for (const [tasksWorkspaceId, plan] of primary) {
    const live = liveRowsByTasksWorkspace.get(tasksWorkspaceId) ?? [];
    const taskIdByNode = new Map<string, string>();
    const rows: EffectiveNodeSourceRow[] = live.map((row, index) => {
      const id = syncedNodeId(tasksWorkspaceId, row.id);
      taskIdByNode.set(id, row.id);
      return {
        id,
        projectSlug: plan.planSlug,
        title: row.title,
        status: row.done ? "shipped" : "next",
        targetDate: row.date,
        sortOrder: index,
        updatedAt: NO_TIMESTAMP,
      };
    });
    const overlays = overlayRows.filter((overlay) => overlay.workspaceSlug === plan.workspaceSlug);
    const nodes = effectiveNodesFrom(
      plan.workspaceSlug,
      rows,
      overlays,
      planRows.filter((row) => row.workspaceSlug === plan.workspaceSlug),
    );
    const bigDayId = bigDayNodeId(plan.planSlug);
    const onPlan = nodes.filter((node) => node.projectSlug === plan.planSlug);
    const bigDayNode = onPlan.find((node) => node.id === bigDayId);
    const shown = onPlan.filter((node) => !node.hidden && node.audienceState !== "cancelled");
    out.set(tasksWorkspaceId, {
      dates: shown.map((node) => ({
        id: node.id,
        taskId: taskIdByNode.get(node.id) ?? null,
        title: node.title,
        date: node.targetDate,
        done: node.audienceState === "covered",
        bigDay: node.id === bigDayId,
      })),
      bigDay: !bigDayNode ? "none" : shown.includes(bigDayNode) ? "shown" : "hidden",
      bigDayMoved: Boolean(bigDayNode && bigDayNode.dateOverrideMode !== "inherit"),
      bigDaySavedFor: bigDayNode?.sourceTargetDate ?? null,
      passedIsDone: passedIsDoneFor({
        audienceKind: defaultAudienceKind(types.get(tasksWorkspaceId) ?? { templateId: plan.templateId }),
        presentation: countRuleOf(countRules.find((row) => row.workspaceSlug === plan.workspaceSlug && row.planSlug === plan.planSlug)?.settings),
      }),
    });
  }
  return out;
}

/** The host bridge. Review and demo have no Timeline database to read. */
export async function effectiveDatesFor(
  viewerClerkId: string,
  liveRowsByTasksWorkspace: ReadonlyMap<string, readonly LiveDateRow[]>,
  /** Each Project's current type, as the caller read it. It decides how a plan counts. */
  types: ReadonlyMap<string, ProjectTypeFacts> = new Map(),
): Promise<Map<string, TimelineDates>> {
  if (isDemoMode()) return new Map();
  const { db: database } = await import("./db/timeline-client");
  return effectiveDatesForWith(database, viewerClerkId, liveRowsByTasksWorkspace, types);
}
