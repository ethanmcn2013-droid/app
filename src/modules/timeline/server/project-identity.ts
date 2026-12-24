import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import { UNNAMED_WEDDING_NAME } from "@/lib/projects/wedding-address";
import { opLog, safeError } from "@/server/operational-log";
import { planPageSource } from "@/modules/timeline/app/audience/project-publications";
import type { ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";
import type { db as timelineDb } from "./db/timeline-client";
import { projects, timelinePublications, workspaces, type Workspace } from "./db/timeline-schema";
import { readTasksProjectIdentities, type TasksProjectIdentity } from "./sync/tasks-workspace-prefs";

/**
 * What a Project is called and what kind it is belong to the Project, and both
 * can change after its Timeline is made. The Timeline keeps its own copy of the
 * name, so this puts the copy right; the type has no copy and is read each time.
 */

type TimelineDatabase = Pick<typeof timelineDb, "select" | "transaction">;

/** What a plan is called before anybody names it. Never shown once the Project's name is known. */
export const UNNAMED_PLAN = "The plan";

/** The limit a guest page's title already has. */
const PAGE_TITLE_LIMIT = 120;

export type IdentifiedWorkspace = Workspace & Readonly<{ projectType?: ProjectTypeFacts }>;

/**
 * Carry the Project's name to its Timeline, the plan it fills, and that plan's
 * guest page. A name the owner gave a plan is theirs: only a plan still called
 * what we called it, or what the Project was called before, follows.
 */
export async function carryProjectName(
  database: TimelineDatabase,
  workspace: Readonly<{ slug: string; name: string }>,
  tasksWorkspaceId: string,
  projectName: string,
): Promise<boolean> {
  const name = projectName.trim();
  if (!name) return false;
  const ours = [UNNAMED_PLAN, workspace.name].filter((old) => old !== name);
  const following = await database
    .select({ slug: projects.slug })
    .from(projects)
    .where(and(
      eq(projects.workspaceSlug, workspace.slug),
      eq(projects.sourceTasksWorkspaceId, tasksWorkspaceId),
      inArray(projects.name, ours),
    ));
  if (workspace.name === name && following.length === 0) return false;

  await database.transaction(async (tx) => {
    await tx
      .update(workspaces)
      .set({ name })
      .where(and(eq(workspaces.slug, workspace.slug), eq(workspaces.suiteWorkspaceId, tasksWorkspaceId)));
    for (const plan of following) {
      await tx
        .update(projects)
        .set({ name })
        .where(and(eq(projects.workspaceSlug, workspace.slug), eq(projects.slug, plan.slug), inArray(projects.name, ours)));
      await tx
        .update(timelinePublications)
        .set({ label: name.slice(0, PAGE_TITLE_LIMIT) })
        .where(and(
          eq(timelinePublications.workspaceSlug, workspace.slug),
          eq(timelinePublications.sourceObjectId, planPageSource(plan.slug)),
          inArray(timelinePublications.label, ours.map((old) => old.trim().slice(0, PAGE_TITLE_LIMIT))),
        ));
    }
  }, { behavior: "immediate" });
  return true;
}

async function identified(workspace: Workspace, identity: TasksProjectIdentity | undefined): Promise<IdentifiedWorkspace> {
  if (!identity || !workspace.suiteWorkspaceId) return workspace;
  const { name, unnamed, ...projectType } = identity;
  // Nothing is carried until somebody names it: what sign-up called it would become the guest page's title.
  if (unnamed) return { ...workspace, name: UNNAMED_WEDDING_NAME, projectType };
  try {
    const { db } = await import("./db/timeline-client");
    await carryProjectName(db, workspace, workspace.suiteWorkspaceId, name);
  } catch (error) {
    // The page still shows the right name; the copy is put right next time.
    opLog("error", "timeline-project-identity", "project name not carried", { error: safeError(error) });
  }
  return { ...workspace, name: name.trim() || workspace.name, projectType };
}

/** The same workspaces, each with its Project's current name and type. Unreadable leaves them as they were. */
export async function withProjectIdentities(
  userId: string,
  list: readonly Workspace[],
): Promise<IdentifiedWorkspace[]> {
  const ids = list.flatMap((workspace) => workspace.suiteWorkspaceId ?? []);
  if (isDemoMode() || ids.length === 0) return [...list];
  const identities = await readTasksProjectIdentities(userId, ids);
  return Promise.all(list.map((workspace) => identified(workspace, identities?.get(workspace.suiteWorkspaceId ?? ""))));
}

export async function withProjectIdentity(userId: string, workspace: Workspace): Promise<IdentifiedWorkspace> {
  const [found] = await withProjectIdentities(userId, [workspace]);
  return found ?? workspace;
}
