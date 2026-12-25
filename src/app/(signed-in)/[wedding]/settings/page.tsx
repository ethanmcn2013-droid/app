import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { users, workspaceMembers, workspaces } from "@/server/db/schema";
import { DEFAULT_CURRENCY } from "@/lib/money";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { readProjectCurrencyWith } from "@/server/projects/project-currency";
import { getEffectiveTier } from "@/server/db/entitlements";
import { getMemberCapacity } from "@/server/db/membership";
import {
  getMyRoleInProject,
  getNotificationPrefs,
  listPendingInvitesAction,
  listWorkspaceActivityAction,
} from "@/server/actions/settings";
import { getSecurityData } from "@/server/actions/security";
import { getSampleDataViewAction } from "@/server/actions/sample-data";
import { callerIsAdmin } from "@/server/admin";
import { getUserPreferences } from "@/server/db/preferences";
import { getWorkspaceStorageUsage } from "@/server/actions/attachments";
import { SettingsApp } from "@/components/app/settings/settings-app";
import { AppPageHeader } from "@/components/app/page-header";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { isDemoMode } from "@/lib/access-mode";
import {
  DEMO_USER_ID,
  DEMO_WORKSPACE_ID,
  DEMO_WORKSPACE_SLUG,
  DEMO_WORKSPACE_NAME,
} from "@/server/demo/tasks-demo";
import { readWeddingIdsWith } from "@/server/wedding/guests";
import { maySetWeddingDate } from "@/server/db/sponsored-wedding-date";
import { sampleFigures } from "@/server/wedding/figures";
import { readProjectMetaWith } from "@/server/db/wedding-day";
import { projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { listInvoicesForWorkspace } from "@/server/invoices/store";
import { todayInDublin } from "@/lib/invoices/model";

export const dynamic = "force-dynamic";

/**
 * Settings for the wedding in the address: a single page with tabbed
 * sub-views. NOT split into /settings/billing etc., owner-gated mutations
 * would have to re-resolve role in every nested layout, and the v1.0 spec is
 * small enough that one client-rendered tab switcher beats nine layouts.
 *
 * All sub-views (workspace, members, notifications, appearance,
 * security, storage, billing, privacy, danger) read their server-side
 * state at this top level so the client shell stays a pure UI
 * orchestrator. New data fetches are folded into the existing
 * Promise.all — never serial.
 */
export default async function SettingsPage(props: WeddingPageProps) {
  // The address decides which Project this is, after the membership check
  // every other page runs: Money links here to change one wedding's currency,
  // and must never land on another's. The chrome is mounted on the same
  // Project, so the two cannot disagree (ADR 0001 §2).
  const project = await openWedding({ page: "/settings", ...props });
  if (!project) return <ProjectUnavailable />;
  const { workspaceId: ws, actorUserId: me } = project;
  // Demo/Review: render a coherent settings surface from the synthetic
  // workspace instead of the real DB (whose tables aren't present on a
  // keyless preview). Interactions are inert in demo; the surface is for
  // visual review.
  if (isDemoMode()) {
    const nowIso = new Date().toISOString();
    return (
      <TasksRuntimePageMount projectId={ws}>
        {/* The read-only notice rides the title row as a status pill: it
            names the page's state once, in the column, instead of a
            full-bleed band between the header and the content. */}
        <AppPageHeader
          actions={
            <p
              role="status"
              className="inline-flex h-[28px] items-center gap-2 rounded-full max-sm:w-[calc(100vw-32px)] border border-[color:color-mix(in_srgb,var(--v3-review)_30%,transparent)] bg-[color-mix(in_srgb,var(--v3-review)_10%,transparent)] px-3 text-[12.5px] font-medium text-[color:color-mix(in_srgb,var(--v3-review)_72%,var(--v3-text))]"
            >
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--v3-review)]" />
              Review preview, settings are read-only.
            </p>
          }
        />
        <SettingsApp
            readOnly
            invoices={await listInvoicesForWorkspace(DEMO_WORKSPACE_ID, todayInDublin())}
            isWeddingProject
            weddingDay={(await sampleFigures()).day}
            weddingDaySetBy="you"
            currentUserId={DEMO_USER_ID}
            currentUserEmail="you@theorchard.example"
            myRole="owner"
            workspace={{
              id: DEMO_WORKSPACE_ID,
              slug: DEMO_WORKSPACE_SLUG,
              name: DEMO_WORKSPACE_NAME,
              activeDomain: "wedding",
              contextType: "wedding",
              templateId: null,
              primaryUseCase: "venue",
              secondaryContext: null,
              currency: DEFAULT_CURRENCY,
              budgetCents: null,
              createdAt: nowIso,
              ownerUserId: DEMO_USER_ID,
              publishedAt: null,
            }}
            members={[
              {
                userId: DEMO_USER_ID,
                role: "owner",
                joinedAt: nowIso,
                name: "You",
                email: "you@theorchard.example",
                handle: "you",
                color: null,
                initials: "YO",
              },
            ]}
            tier="free"
            memberCapacity={{ current: 1, max: 3, tier: "free" }}
            notificationPrefs={{
              dailyDigest: true,
              mentions: true,
              commentReplies: true,
              nudges: true,
            }}
            pendingInvites={[]}
            recentActivity={[]}
            securityData={{ clerkAvailable: false, signInMethods: [], sessions: [], recentActivity: [] }}
            initialThemeMode="system"
            storageUsageBytes={0}
          />
      </TasksRuntimePageMount>
    );
  }

  const [workspaceRow] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, ws));

  const memberRows = await db
    .select({
      userId: workspaceMembers.userId,
      role: workspaceMembers.role,
      joinedAt: workspaceMembers.joinedAt,
      name: users.name,
      email: users.email,
      handle: users.handle,
      color: users.color,
      initials: users.initials,
    })
    .from(workspaceMembers)
    .leftJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, ws));

  // All remaining fetches run in parallel — no serial reads after this point.
  const [
    myRole,
    tier,
    prefs,
    memberCapacity,
    pendingInvites,
    recentActivity,
    securityData,
    userPreferences,
    storageUsageBytes,
    sampleData,
    weddingIds,
    invoiceList,
    currency,
    dates,
    canSetWeddingDay,
  ] = await Promise.all([
    // The gate and the surface it gates now name the same Project. This used
    // to resolve one ambiently of its own accord, so the role shown could in
    // principle have been held in a different Project from the one rendered.
    getMyRoleInProject(ws, me),
    getEffectiveTier(me, ws),
    getNotificationPrefs(),
    getMemberCapacity(ws),
    listPendingInvitesAction(ws),
    listWorkspaceActivityAction(ws),
    getSecurityData(),
    getUserPreferences(me),
    getWorkspaceStorageUsage(ws),
    // Null unless the caller is an operator (ADMIN_USER_IDS), decided on the
    // server. Null means the section does not exist for this person.
    callerIsAdmin(me) ? getSampleDataViewAction() : null,
    // Settings speaks of Guests, Money and Seating only on a wedding Project,
    // by the same rule the sidebar uses for them.
    readWeddingIdsWith(db, [ws]).catch(() => [] as string[]),
    // Owners see the workspace's invoices under Billing; nobody else does.
    getMyRoleInProject(ws, me).then((role) => role === "owner" ? listInvoicesForWorkspace(ws, todayInDublin()) : []).catch(() => []),
    readProjectCurrencyWith(db, ws),
    readProjectMetaWith(db, [ws], [projectTargetDateMetaKey(ws)]),
    maySetWeddingDate(db, { projectId: ws, actorUserId: me }),
  ]);

  // Resolve the current user's email from the member rows (already fetched).
  const myMember = memberRows.find((m) => m.userId === me);
  const currentUserEmail = myMember?.email ?? "";

  return (
    <TasksRuntimePageMount projectId={ws}>
      <AppPageHeader />
      <SettingsApp
        isWeddingProject={weddingIds.includes(ws)}
        weddingDay={dates[0]?.value.slice(0, 10) || null}
        weddingDaySetBy={canSetWeddingDay ? "you" : project.kind === "archived" ? "nobody" : "owner"}
        currentUserId={me}
        currentUserEmail={currentUserEmail}
        myRole={myRole}
        workspace={
          workspaceRow
            ? {
                id: workspaceRow.id,
                slug: workspaceRow.slug,
                name: project.project.name,
                activeDomain: workspaceRow.activeDomain ?? null,
                contextType: workspaceRow.contextType ?? null,
                templateId: workspaceRow.templateId ?? null,
                primaryUseCase: workspaceRow.primaryUseCase ?? null,
                secondaryContext: workspaceRow.secondaryContext ?? null,
                currency,
                budgetCents: workspaceRow.budgetCents ?? null,
                createdAt: workspaceRow.createdAt
                  ? workspaceRow.createdAt.toISOString()
                  : null,
                ownerUserId: workspaceRow.ownerUserId ?? null,
                publishedAt: workspaceRow.publishedAt
                  ? workspaceRow.publishedAt.toISOString()
                  : null,
              }
            : null
        }
        members={memberRows.map((m) => ({
          userId: m.userId,
          role: m.role,
          joinedAt: m.joinedAt ? m.joinedAt.toISOString() : null,
          name: m.name,
          email: m.email,
          handle: m.handle,
          color: m.color,
          initials: m.initials,
        }))}
        tier={tier}
        memberCapacity={memberCapacity}
        notificationPrefs={prefs}
        pendingInvites={pendingInvites}
        recentActivity={recentActivity}
        securityData={securityData}
        initialThemeMode={userPreferences.themeMode}
        storageUsageBytes={storageUsageBytes}
        sampleData={sampleData}
        invoices={invoiceList}
      />
    </TasksRuntimePageMount>
  );
}
