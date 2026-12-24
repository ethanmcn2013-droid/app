import { notFound } from "next/navigation";
import { latestPublicationForProject } from "@/modules/timeline/app/audience/project-publications";
import { TimelineTabs, type SwitcherOption } from "@/components/app/portfolio/timeline-tabs";
import { monogramOf } from "@/lib/projects/project-chooser";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import type { AddressQuery } from "@/lib/projects/old-addresses";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { allTimelinesUrl, timelineUrl, toAuthorizedProjectOptions } from "@/modules/timeline/lib/project-switcher-model";
import { findTimeline, linksTo, type OpenTimeline } from "@/modules/timeline/server/open-timeline";
import { readProjectTargetDate } from "@/modules/timeline/server/sync/tasks-target-date";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { bigDayCarrierId, withBigDayRow } from "@/modules/timeline/lib/big-day-rows";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { audienceTimelineEnabled, DEMO_AUDIENCE_TOKEN, getOwnerAudiencePublications } from "@/modules/timeline/server/audience-timeline";
import {
  getEffectiveNodesForWorkspace,
  type EffectiveNode,
} from "@/modules/timeline/server/db/timeline-queries";
import type { Master3ProjectSettings } from "@/modules/timeline/lib/master3-presentation";
import { loadProjectCatalogAction } from "@/server/actions/project-catalog";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { demoProjectPresentation } from "@/modules/timeline/lib/roadmap/demo-data";
import { master3Settings } from "@/modules/timeline/server/master3-settings";
import { createOwnerGuestSummaryStore } from "@/modules/timeline/server/owner-guest-summary";
import { db as timelineDb } from "@/modules/timeline/server/db/timeline-client";
import { shouldAskFirstDate } from "@/modules/timeline/components/m4/m4-first-date-model";
import { passedIsDoneFor } from "@/modules/timeline/components/m4/m4-model";
import { reviewTasksChanged } from "@/modules/timeline/components/m4/m4-date-card-model";
import { reviewShareState, reviewSharedPage } from "@/modules/timeline/components/share/share-model";
import { MARA_FINN_DEMO_SLUG, MARA_FINN_DEMO_TOKEN, maraFinnDemoOwnerPhotos, reviewDayOf, type ReviewDay } from "@/modules/timeline/lib/mara-finn-demo";
import { reviewFollowers, reviewNewsOffers } from "@/modules/timeline/components/m4/m4-news-model";
import { drawnPhoto, type M4OwnerPhoto } from "@/modules/timeline/components/m4/m4-photo-model";
import { datePhotosAvailable, photosForPlan, photosPerDate } from "@/modules/timeline/server/date-photos";
import { readGuestNews } from "@/modules/timeline/server/guest-news";
import { readSharedPage } from "@/modules/timeline/server/shared-page-request";
import { defaultAudienceKind, projectTypeOf } from "@/modules/timeline/lib/default-audience-kind";
import { ConnectProjectForm } from "@/modules/timeline/app/_components/connect-project-form";
import { M4OwnerView } from "./_components/m4-owner-view";

/**
 * Owner-entered presentation (place, times). Review reads its fixture, never
 * the table. `available` is false when the settings cannot be read, so the
 * card never offers a field it cannot save.
 */
async function presentationFor(workspaceSlug: string, projectSlug: string) {
  if (isDemoMode()) return { settings: demoProjectPresentation(projectSlug), updatedAt: undefined, available: true };
  try {
    const [available, settings, updatedAt] = await Promise.all([
      master3Settings.available(),
      master3Settings.project(workspaceSlug, projectSlug),
      master3Settings.projectUpdatedAt(workspaceSlug, projectSlug),
    ]);
    return { settings, updatedAt, available };
  } catch {
    return { settings: undefined, updatedAt: undefined, available: false };
  }
}

/**
 * The dates as the card opens them: the plan's rows with its big day among
 * them, everything kept beside each one by its id, and how the plan counts.
 */
function datesFor(
  workspace: Parameters<typeof bigDaySettings>[1] & { slug: string },
  projectSlug: string,
  savedNodes: readonly EffectiveNode[],
  /** The Project's target date, on its own plan only. */
  targetDate: string | null,
  { settings, available }: { settings: Master3ProjectSettings | undefined; available: boolean },
) {
  const items = settings?.items ?? {};
  // The big day as the plan draws it: there from the first paint, saved or not.
  const bigDay = targetDate ? bigDaySettings(projectSlug, workspace, settings?.presentation) : null;
  const nodes = bigDay && targetDate
    ? withBigDayRow(savedNodes, { ...bigDay, targetDate, workspaceSlug: workspace.slug, planSlug: projectSlug })
    : [...savedNodes];
  const rowId = bigDay && targetDate ? bigDayCarrierId(nodes, bigDay.nodeId, targetDate) : null;
  // How the plan counts, by the one rule its own page uses.
  const audienceKind = defaultAudienceKind(projectTypeOf(workspace));
  return {
    nodes,
    items,
    details: available
      ? Object.fromEntries(nodes.map((node) => [node.id, { time: items[node.id]?.time ?? null, place: items[node.id]?.place ?? null, note: items[node.id]?.note ?? null, forYou: items[node.id]?.forYou === true }]))
      : null,
    bigDay: targetDate ? { rowId, targetDate } : null,
    bigDayKind: bigDay?.kind ?? null,
    passedIsDone: passedIsDoneFor({ audienceKind, presentation: settings?.presentation }),
  };
}

type PlanPhotos = { byDate: Record<string, readonly M4OwnerPhoto[]>; available: boolean; perDate: number };
const NO_PLAN_PHOTOS: PlanPhotos = { byDate: {}, available: false, perDate: 1 };

/**
 * The plan's photos, each date's in order, whether one can be added, and how
 * many a date may hold. None, and no button, before the photo tables or their
 * storage exist; one a date before the database knows sets.
 */
async function photosFor(workspaceSlug: string, projectSlug: string, review: ReviewDay | null, say: string | undefined): Promise<PlanPhotos> {
  if (isDemoMode()) {
    // Review's are files that come with the app. Any other plan starts without.
    const sets = projectSlug === MARA_FINN_DEMO_SLUG ? Object.entries(maraFinnDemoOwnerPhotos(review)) : [];
    return {
      byDate: Object.fromEntries(sets.map(([id, set]) => [id, set.map((photo, index) => ({ ...photo, id: `${id}:${index}` }))])),
      available: true,
      // `?say=photo-one`: the page as it is before the database knows sets.
      perDate: say?.split(",").includes("photo-one") ? 1 : 3,
    };
  }
  try {
    const [available, photos, perDate] = await Promise.all([datePhotosAvailable(), photosForPlan(workspaceSlug, projectSlug), photosPerDate()]);
    return { byDate: Object.fromEntries([...photos].map(([id, set]) => [id, set.map(drawnPhoto)])), available, perDate };
  } catch {
    return NO_PLAN_PHOTOS;
  }
}

/** Invented, so review can show what followers change. */
const DEMO_FOLLOWERS = 42;

/** Confirmed followers of the live link; null when unknown (review, no link, or a failed read). */
async function followersFor(userId: string, workspaceSlug: string, publicationId: string | null): Promise<number | null> {
  if (isDemoMode() || !publicationId) return null;
  try {
    return (await createOwnerGuestSummaryStore(timelineDb).read(userId, workspaceSlug, publicationId)).followerCount ?? null;
  } catch {
    return null;
  }
}

/** Other Projects for the plan menu. The catalog is authorized; a failure leaves the menu to this Project's plans. */
async function otherProjectsFor(currentProjectId: string | null): Promise<SwitcherOption[]> {
  try {
    const result = await loadProjectCatalogAction();
    if (!result.ok) return [];
    return result.catalog.rows
      .filter((row) => !row.archived && row.selectable && row.id !== currentProjectId)
      .slice(0, 12)
      .map((row) => ({
        key: `project:${row.id}`,
        name: row.name,
        href: timelineUrl(row),
        tile: { id: row.id, monogram: row.monogram },
      }));
  } catch {
    return [];
  }
}

/** Another plan of the wedding's timeline, or a timeline that belongs to no wedding yet, by its own name in the address. */
export default async function TimelineProjectPage({ wedding, projectSlug, query }: {
  wedding: WeddingRef;
  projectSlug: string;
  query: AddressQuery;
}) {
  const opened = await findTimeline(wedding.id, ({ plans }) => plans.find((plan) => plan.slug === projectSlug));
  if (!opened) notFound();
  return <TimelinePlan wedding={wedding} timeline={opened.timeline} planSlug={opened.found.slug} query={query} />;
}

/**
 * One plan: one page to read it, change it and share it. Every date opens
 * where it stands, so there is no separate editor; an old `?mode=edit` link
 * opens this page like any other.
 *
 * The server reads are the authorized timeline, the effective nodes, the
 * owner's publications and the one publication the whole page means, which
 * dates guests can see, and one clock.
 */
export async function TimelinePlan({ wedding, timeline, planSlug, query }: {
  wedding: WeddingRef;
  timeline: OpenTimeline;
  planSlug: string;
  /**
   * `view=guest`: the guest preview, in the app shell. `share=open`: with the
   * share sheet open. `say`, review only: which state to open in (see
   * `reviewWriteFor` and `REVIEW_SHARE_STATES`).
   */
  query: AddressQuery;
}) {
  const { userId, workspace, plans: projects } = timeline;
  const say = typeof query.say === "string" ? query.say : undefined;

  // ── F6 · AN ARCHIVED PROJECT'S TIMELINE IS READ-ONLY (ADR 0001 §5) ───────
  // The refusal that matters lives in the actions, because a Server Action is
  // addressable whatever this page renders. Review has no real owner and
  // stores nothing, so everything can be tried there.
  const archived = timeline.archived || (isDemoMode() && /^(share-)?archived/.test(say ?? ""));
  const owns = isDemoMode() ? say !== "share-member" : workspace.ownerUserId === userId;

  const project = projects.find((candidate) => candidate.slug === planSlug);
  if (!project) notFound();

  const projectOptions = toAuthorizedProjectOptions(projects, workspace.slug);
  const hrefFor = linksTo(wedding, timeline);
  const suiteProjectId = workspace.suiteWorkspaceId ?? null;

  // One clock: review reads the pinned suite calendar frame, or the day
  // `?say=` asks for; production reads the request clock at this boundary only.
  const reviewDay = isDemoMode() ? reviewDayOf(say) : null;
  const now = isDemoMode()
    ? new Date(reviewDay ? `${reviewDay.today}${PINNED_REVIEW_CALENDAR_FRAME.nowIso.slice(10)}` : PINNED_REVIEW_CALENDAR_FRAME.nowIso)
    : new Date();
  // The Project's target date is the big day. Only the Project's own plan
  // counts to it; unset or unreadable leaves the last dated row, as before.
  const bigDayProjectId =
    !isDemoMode() && primaryPlanSlug(projects, suiteProjectId) === project.slug ? suiteProjectId : null;
  const [timeZone, targetDate, effectiveNodes, publications, otherProjects] = await Promise.all([
    // Review keeps its pinned frame; a real reader gets today in their own zone, as on the Project page.
    isDemoMode() ? null : readerTimeZone(),
    bigDayProjectId ? readProjectTargetDate(userId, bigDayProjectId) : null,
    getEffectiveNodesForWorkspace(workspace.slug),
    getOwnerAudiencePublications(workspace.slug),
    otherProjectsFor(suiteProjectId),
  ]);
  const projectNodes = effectiveNodes.filter((node) => node.projectSlug === project.slug);
  // One selection rule for the whole surface: the header, Preview and Share
  // all mean the same publication.
  const latestPublication = latestPublicationForProject(
    publications,
    project.slug,
    new Set(projectNodes.map((node) => node.id)),
  );

  const viewSwitch = (
    <TimelineTabs
      key="view-switch"
      current="project"
      allHref={allTimelinesUrl(wedding)}
      project={{
        id: suiteProjectId ?? workspace.slug,
        name: workspace.name,
        monogram: monogramOf(workspace.name),
        href: hrefFor(project.slug),
      }}
      sections={[
        {
          title: `Timelines in ${workspace.name}`,
          options: projectOptions.map((option) => ({
            key: `plan:${option.slug}`,
            name: option.name,
            href: hrefFor(option.slug),
            current: option.slug === project.slug,
          })),
        },
        { title: "Other projects", options: otherProjects },
      ]}
    />
  );

  const [presentation, followerCount, storedPage, photos] = await Promise.all([
    presentationFor(workspace.slug, project.slug),
    followersFor(userId, workspace.slug, latestPublication?.state === "published" ? latestPublication.id : null),
    readSharedPage(workspace.slug, project.slug, targetDate),
    // Another member's page shows the dates alone: photos are served to the owner only.
    owns ? photosFor(workspace.slug, project.slug, reviewDay, say) : NO_PLAN_PHOTOS,
  ]);
  const dto = ownerProjectToTimelineDto({
    project,
    workspace,
    nodes: projectNodes,
    now,
    settings: {
      ownerDisplayLabel: null,
      ...(timeZone ? { readerTimeZone: timeZone } : {}),
      ...(targetDate ? { primaryDate: targetDate, bigDay: bigDaySettings(project.slug, workspace, presentation.settings?.presentation) } : {}),
    },
    presentationSettings: presentation.settings,
    settingsUpdatedAt: presentation.updatedAt,
  });
  const { bigDayKind, passedIsDone, ...dates } = datesFor(workspace, project.slug, projectNodes, targetDate ?? null, presentation);
  // A review plan without a page of its own is not shared, and sharing starts with its last day, as it does for a real one.
  const demoFirst = isDemoMode() && !storedPage?.publicationId
    ? dates.nodes.filter((node) => !node.hidden && node.audienceState !== "cancelled" && node.targetDate).sort((a, b) => a.targetDate!.localeCompare(b.targetDate!)).slice(-1).map((node) => node.id)
    : null;
  const sharedPage = isDemoMode()
    ? reviewSharedPage(say, {
        shared: Boolean(storedPage?.hasWorkingLink),
        visibleNodeIds: demoFirst ?? storedPage?.visibleNodeIds ?? [],
        nodes: dates.nodes,
        today: dto.today,
        publicationId: storedPage?.publicationId ?? null,
      })
    : storedPage;
  const shared = Boolean(sharedPage?.hasWorkingLink);
  const followers = isDemoMode() ? reviewFollowers(say, DEMO_FOLLOWERS) : followerCount;
  // Dates guests saw move that followers have not been told about. Only an owner who may email them is asked.
  const newsOffers = isDemoMode()
    ? reviewNewsOffers(say, { planName: project.name, today: dto.today, followers: followers ?? 0, nodes: dates.nodes, visibleIds: sharedPage?.visibleNodeIds ?? [] })
    : owns && !archived && shared ? await readGuestNews(workspace.slug, sharedPage?.publicationId) : [];
  return (
    <div data-timeline-module className="flex min-h-0 w-full flex-1 flex-col">
      <M4OwnerView
        dto={dto}
        dates={{
          ...dates,
          ...(isDemoMode() && say === "tasks-changed" ? { nodes: reviewTasksChanged(dates.nodes, dto.today) } : {}),
          healBigDay: !archived && owns && !isDemoMode() ? bigDayKind : null,
          visibleIds: sharedPage?.visibleNodeIds ?? [],
          shared,
          passedIsDone,
          canEdit: !archived && owns,
          canHide: owns,
          archived,
          photos: { byDate: photos.byDate, canAdd: photos.available && !archived && owns, canRemove: owns, perDate: photos.perDate },
          // Archived Projects do not refresh from Tasks, and review is a
          // read-only fixture boundary with no Tasks source behind it.
          autoSync: !archived && !isDemoMode(),
        }}
        options={{ viewer: "owner", followers, shared }}
        viewSwitch={viewSwitch}
        planSlug={project.slug}
        // Ask only on the Project's own plan, and only when its target date is
        // known to be unset: an unreadable date (undefined) must never ask.
        // Review passes nothing and asks on its fixtures.
        askFirstDate={isDemoMode() ? undefined : shouldAskFirstDate({ ownPlan: bigDayProjectId !== null, targetDate })}
        // A timeline that belongs to no project has no day to ask for; it can be connected, with dates or without.
        connect={owns && !archived && !suiteProjectId && !isDemoMode() ? <ConnectProjectForm workspaceSlug={workspace.slug} /> : undefined}
        startInPreview={query.view === "guest"}
        share={{
          workspaceSlug: workspace.slug,
          planName: project.name,
          page: sharedPage,
          followers,
          canManage: owns,
          // ADR 0001 §5, exactly: existing links stay manageable and revocable;
          // new publishing is disabled. Revoke is the security control.
          canPublish: !archived,
          paused: isDemoMode() ? say === "share-paused" : !audienceTimelineEnabled(),
          detailsHref: sharedPage?.publicationId
            ? weddingUrl(wedding, `/timeline/audience/${encodeURIComponent(sharedPage.publicationId)}`)
            : null,
          reviewUrl: isDemoMode() ? `/s/${project.slug === MARA_FINN_DEMO_SLUG ? MARA_FINN_DEMO_TOKEN : DEMO_AUDIENCE_TOKEN}` : null,
          startOpen: query.share === "open" || (isDemoMode() && reviewShareState(say) !== null),
        }}
        news={{ offers: newsOffers, followers: followers ?? 0 }}
      />
    </div>
  );
}
