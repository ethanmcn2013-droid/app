import { notFound, redirect } from "next/navigation";
import { currentPublication } from "@/modules/timeline/app/audience/project-publications";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import { getOwnerAudiencePublications } from "@/modules/timeline/server/audience-timeline";
import { getCurrentWorkspace, requireUser, resolveTimelineContext } from "@/modules/timeline/server/auth";
import { getProjectsForWorkspace } from "@/modules/timeline/server/db/timeline-queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Timeline · Signal Studio", robots: { index: false, follow: false } };

/**
 * The old "Shared pages" address. Sharing lives on the timeline itself, so
 * this opens that page with Share open: the plan asked for (`?project=`),
 * else the one that is shared, else the first. The page there decides what
 * the reader may do.
 */
export default async function AudienceTimelineManagerPage({
  searchParams,
}: {
  searchParams: Promise<{
    workspaceId?: string;
    planningPeriodId?: string;
    project?: string;
  }>;
}): Promise<never> {
  const userId = await requireUser();
  const requested = await searchParams;
  const requestedWorkspaceId = requested.workspaceId?.trim();
  const context = requestedWorkspaceId
    ? await resolveTimelineContext(userId, requestedWorkspaceId, requested.planningPeriodId?.trim())
    : null;
  if (requestedWorkspaceId && !context) notFound();
  const workspace = context?.workspace ?? (await getCurrentWorkspace(userId));
  if (!workspace) notFound();
  const queryContext = { workspaceId: context?.workspaceId, planningPeriodId: context?.planningPeriodId };

  const plans = await getProjectsForWorkspace(workspace.slug);
  const isPlan = (slug: string | null | undefined) => plans.some((plan) => plan.slug === slug);
  const requestedPlan = requested.project?.trim();
  if (requestedPlan && !isPlan(requestedPlan)) notFound();
  const [first] = plans;
  // No plan yet: the timeline asks for the day first.
  if (!first) redirect(buildTimelineProjectHref(null, { ...queryContext, open: true }));

  const live = requestedPlan || plans.length === 1 || workspace.ownerUserId !== userId
    ? []
    : (await getOwnerAudiencePublications(workspace.slug)).filter((page) => page.state === "published" && isPlan(page.projectSlug));
  redirect(
    buildTimelineProjectHref(requestedPlan ?? currentPublication(live)?.projectSlug ?? first.slug, { ...queryContext, share: true }),
  );
}
