import "server-only";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { CrossWorkspaceOverdue } from "@/components/app/cross-workspace-overdue";
import { CrossWorkspaceSearch } from "@/components/app/cross-workspace-search";
import { FirstCompletionMoment } from "@/components/app/done-dopamine/first-completion-moment";
import { FocusMode } from "@/components/app/focus-mode";
import { AddTaskRoot } from "@/components/app/add-task/add-task-context";
import { PaletteRoot } from "@/components/app/palette/command-palette";
import { ProductWorkspaceShell } from "@/components/app/product-workspace-shell";
import { RoomBriefProvider } from "@/components/app/room/room-brief-context";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TaskDetailPanel } from "@/components/app/detail-panel/task-detail-panel";
import {
  StudioChromeBridge,
  StudioChromePublisher,
} from "@/components/studio-bar/studio-chrome-context";
import { ToastRoot } from "@/components/primitives/toast";
import { CurrentUserProvider } from "@/lib/auth-context";
import { DomainProvider } from "@/lib/domain-context";
import {
  editionLabel,
  resolveEntitlement,
  type EntitlementSource,
} from "@/lib/entitlements-shared";
import { getWorkspacePersonalization } from "@/lib/onboarding/personalization";
import { TasksProvider } from "@/lib/tasks/tasks-context";
import { normalizeTaskSnapshotEpoch, TASK_SNAPSHOT_EPOCH_COOKIE } from "@/lib/tasks/task-snapshot-epoch";
import { isDemoMode } from "@/lib/access-mode";
import { requireAppAccessTasks } from "@/server/app-access";
import { getCurrentUser } from "@/server/auth";
import { firstRunSetupPath } from "@/server/projects/first-run-setup";
import { resolveProjectForRouteWithActor } from "@/server/projects/route-authz";
import type { ProjectId } from "@/lib/projects/project-ref";
import { getBoardName, getColumnConfig } from "@/server/actions/board";
import { getWorkspaceMemberMeta } from "@/server/db/members";
import { listMyWorkspacesForUser } from "@/server/projects/member-workspaces";
import { getProjectsTreeForWorkspaces } from "@/server/projects/projects-tree-read";
import { startTasksRenderReads } from "@/server/projects/tasks-render-reads";
import { getRoomBriefData } from "@/server/actions/room";
import { getTagDefs } from "@/server/actions/tags";
import { DEFAULT_CURRENCY } from "@/lib/money";
import { readProjectCurrencyWith } from "@/server/projects/project-currency";
import { db } from "@/server/db";
import {
  getActiveDomain,
  getTasks,
  isFirstRun,
} from "@/server/db/queries";
import { meta, workspaces } from "@/server/db/schema";
import { PROJECT_DATE_COLUMNS, PROJECT_TARGET_ROW } from "@/server/db/wedding-day";
import { projectOwnDay } from "@/lib/wedding/wedding-day";
import {
  DEMO_PRIMARY_USE_CASE,
  DEMO_WORKSPACE_SLUG,
} from "@/server/demo/tasks-demo";

/**
 * The Tasks-only runtime boundary.
 *
 * The suite layout owns only shared authentication and chrome. All Tasks data,
 * providers, panels, palette actions, project navigation, and first-run logic
 * live here so Timeline and Home never wait on the board runtime.
 *
 * Everything downstream inherits the Project resolved here. The caller names
 * it from the path (`tasks-runtime-mount.tsx`), and it is still authorized
 * here, never trusted. There is no fallback: a Project the reader can't open
 * gives the neutral refusal, never the last one chosen and never
 * LEGACY_WORKSPACE_ID (DECISIONS D-005).
 */
export async function TasksRuntimeShell({
  children,
  projectId,
}: {
  children: React.ReactNode;
  projectId: ProjectId;
}) {
  await requireAppAccessTasks("tasksShell");

  const { actorUserId, decision: project } = await resolveProjectForRouteWithActor(projectId);
  if (project.kind !== "ready" && project.kind !== "archived") return <ProjectUnavailable />;

  const workspaceId = project.workspaceId;
  if (await isFirstRun(workspaceId)) {
    redirect(await firstRunSetupPath(project.project));
  }

  // This request's cookie is an immutable snapshot label for client hydration.
  // It never selects the actor or Project and grants no access.
  const initialTasksEpoch = normalizeTaskSnapshotEpoch(
    (await cookies()).get(TASK_SNAPSHOT_EPOCH_COOKIE)?.value,
  );

  const demo = isDemoMode();
  const renderReads = startTasksRenderReads({
    getCurrentUser,
    listMyWorkspacesForUser,
    getProjectsTreeForWorkspaces,
    getEdition: async (actor) => editionLabel(
      (await resolveEntitlement(actor)).source as EntitlementSource | null,
    ),
  }, demo, actorUserId);
  // Defer each independent read into its own promise so synchronous failures
  // cannot strand a dependent identity/list/tree/edition rejection.
  const read = <T,>(operation: () => Promise<T> | T): Promise<T> => Promise.resolve().then(operation);
  const [
    tasks,
    domain,
    currentUser,
    workspace,
    currency,
    myWorkspaces,
    roomBrief,
    projectsTree,
    boardName,
    columnConfig,
    tagDefs,
    members,
    edition,
  ] = await Promise.all([
    read(() => getTasks(workspaceId)),
    read(() => getActiveDomain(workspaceId)),
    renderReads.currentUser,
    read(() => demo
      ? Promise.resolve({
          slug: DEMO_WORKSPACE_SLUG,
          description: null,
          budgetCents: null,
          primaryUseCase: DEMO_PRIMARY_USE_CASE,
          contextType: "wedding" as const,
          activeDomain: null,
          templateId: null,
          primaryDate: null,
          primaryDateLabel: null,
          target: null,
        })
      : db
          .select({
            slug: workspaces.slug,
            description: workspaces.description,
            budgetCents: workspaces.budgetCents,
            primaryUseCase: workspaces.primaryUseCase,
            ...PROJECT_DATE_COLUMNS,
            target: meta.value,
          })
          .from(workspaces)
          .leftJoin(meta, PROJECT_TARGET_ROW)
          .where(eq(workspaces.id, workspaceId))
          .then((rows) => rows[0])),
    // The sample venue is Irish, so the sample is in euro.
    read(() => demo ? DEFAULT_CURRENCY : readProjectCurrencyWith(db, workspaceId)),
    renderReads.myWorkspaces,
    read(() => getRoomBriefData(workspaceId)),
    renderReads.projectsTree,
    read(() => getBoardName(workspaceId)),
    read(() => getColumnConfig(workspaceId)),
    read(() => getTagDefs(workspaceId)),
    read(() => getWorkspaceMemberMeta(workspaceId)),
    renderReads.edition,
    // The theme preference used to be read here, for a data-theme attribute
    // this shell hung on a display:contents wrapper. The app layout owns the
    // resolved theme now (src/app/(signed-in)/theme-runtime.tsx) — one read for all
    // three products instead of one read on the Tasks path only, and Notes
    // and Timeline stop being the products where the switch did not reach.
  ]);

  const workspaceSlug = workspace?.slug ?? workspaceId;
  // Account edition badge only (Venue/School), never the current project's
  // plan or an upgrade gate. Project billing uses getEffectiveTier(me, ws).
  const personalization = getWorkspacePersonalization({
    primaryUseCase: workspace?.primaryUseCase,
    activeDomain: domain,
  });
  return (
    <>
      <CurrentUserProvider user={currentUser}>
        <DomainProvider
          domain={domain}
          boardName={boardName}
          workspaceName={project.project.name}
          boardDescription={workspace?.description ?? null}
          currency={currency}
          budgetCents={workspace?.budgetCents ?? null}
          columnConfig={columnConfig}
          personalization={personalization}
          tagDefs={tagDefs}
          members={members}
          // The workspace's one anchor date. In a wedding workspace this is
          // the wedding day, and the task panel reads every due date
          // against it.
          anchorDate={workspace ? projectOwnDay(workspace, workspace.target) : null}
          anchorLabel={workspace?.primaryDateLabel ?? null}
          workspaceId={workspaceId}
          workspaceSlug={workspaceSlug}
        >
          <TasksProvider
            key={JSON.stringify([currentUser, workspaceId])}
            actorId={currentUser}
            projectId={workspaceId}
            initialTasks={tasks}
            initialTasksEpoch={initialTasksEpoch}
          >
            <RoomBriefProvider value={roomBrief}>
              <ToastRoot>
                {/* The chrome may name a Project only from a server-verified
                    snapshot, and this boundary holds one: this exact Project
                    was authorized above for this exact route. Inert with the
                    flag off, because the provider is not mounted. */}
                <ActiveProjectRouteSync project={project.project} />
                <AddTaskRoot>
                  <PaletteRoot>
                    <StudioChromePublisher
                      activeWorkspaceId={workspaceId}
                      edition={edition}
                      periodName={roomBrief?.periodName ?? null}
                      workspaceTitle={project.project.name}
                      workspaces={myWorkspaces}
                    />
                    <StudioChromeBridge />
                    <FirstCompletionMoment />
                    <ProductWorkspaceShell
                      activeWorkspaceId={workspaceId}
                      tree={projectsTree}
                    >
                      {children}
                    </ProductWorkspaceShell>
                    <TaskDetailPanel />
                    <CrossWorkspaceOverdue />
                    <CrossWorkspaceSearch />
                    <FocusMode />
                  </PaletteRoot>
                </AddTaskRoot>
              </ToastRoot>
            </RoomBriefProvider>
          </TasksProvider>
        </DomainProvider>
      </CurrentUserProvider>
    </>
  );
}
