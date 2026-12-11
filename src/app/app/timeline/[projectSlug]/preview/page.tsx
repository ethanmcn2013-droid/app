import { redirect } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preview · Timeline · Signal Studio", robots: { index: false, follow: false } };

/**
 * Preview lives on the plan itself now (`?view=guest`): the same Master 4 page
 * in the guest's view, inside the app shell, with "Back to your view". This
 * address stays for old links and the P shortcut, and keeps the Project and
 * period the owner arrived with.
 */
export default async function TimelineProjectPreviewRoute(props: {
  params: Promise<{ projectSlug: string }>;
  searchParams: Promise<{ workspaceId?: string; planningPeriodId?: string }>;
}) {
  await requireAppAccessTasks();
  const [{ projectSlug }, requested] = await Promise.all([props.params, props.searchParams]);
  const query = new URLSearchParams({ view: "guest" });
  const workspaceId = requested.workspaceId?.trim();
  if (workspaceId) {
    query.set("workspaceId", workspaceId);
    const period = requested.planningPeriodId?.trim();
    if (period) query.set("planningPeriodId", period);
  }
  redirect(`/app/timeline/${encodeURIComponent(projectSlug)}?${query}`);
}
