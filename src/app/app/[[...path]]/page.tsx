import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import { readOldAddress, type AddressQuery } from "@/lib/projects/old-addresses";
import { taskFocusPath, taskLinkPath } from "@/lib/product-urls";
import { parseProjectId, type ProjectSummary } from "@/lib/projects/project-ref";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { findStoredTimeline } from "@/modules/timeline";
import { requireAppAccessTasks } from "@/server/app-access";
import { db } from "@/server/db";
import { tasks } from "@/server/db/schema";
import { authorizeObjectProject, demoProjectSummary, resolveProjectForRoute } from "@/server/projects/route-authz";
import { namedAddress } from "@/server/projects/wedding-route";
import { projectOfTaskWith } from "../task-project";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Signal Studio", robots: { index: false, follow: false } };

/**
 * Every address from before the wedding was in the path, and every one without
 * a wedding: `/app/tasks`, `/tasks`, `/app`. The sign-in gate sends the bare
 * ones here. Each goes to its page in one step (`old-addresses.ts` has the
 * table), and nothing in the app writes one.
 *
 * An address that says which wedding it means, by its ID, its task or its
 * timeline, forwards for good. One that doesn't opens the last wedding chosen,
 * for now. An ID the reader can't open keeps its place and gets the neutral
 * "unavailable" there, the same as for an ID nobody has.
 */
export default async function OldAddressPage({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<AddressQuery>;
}) {
  await requireAppAccessTasks();
  const old = readOldAddress((await params).path ?? [], await searchParams);
  if (!old) notFound();

  // The link to one task. It says which wedding by itself. A live one opens on
  // the board; the task's own page says when it is archived or gone.
  const task = old.task ? await projectOfTask(old.task) : null;
  if (task && old.task && old.page === taskLinkPath(old.task)) {
    permanentRedirect(weddingUrl(task.project, task.archived ? old.page : taskFocusPath(old.task)));
  }

  const plan = old.plan ? await findStoredTimeline(old.plan, old.id) : null;
  // `?project=` held a timeline's short name in some links and the project's
  // name in others. Only the first is a page.
  const page = `${plan && old.page === "/timeline" ? `/timeline/${old.plan}` : old.page}${old.query}`;

  if (old.id) permanentRedirect(await namedAddress(old.id, page));
  if (task) permanentRedirect(weddingUrl(task.project, page));
  const itsTimeline = parseProjectId(plan?.weddingId);
  if (itsTimeline) permanentRedirect(await namedAddress(itsTimeline, page));

  const last = await resolveProjectForRoute(undefined);
  // Nothing to open: a new account whose first project isn't there yet, or
  // someone who has only archived ones. Setup deals with both.
  if (last.kind !== "ready" && last.kind !== "archived") redirect("/welcome");
  redirect(weddingUrl(last.project, page));
}

function projectOfTask(id: string): Promise<{ project: ProjectSummary; archived: boolean } | null> {
  if (isDemoMode()) return Promise.resolve({ project: demoProjectSummary(), archived: false });
  return projectOfTaskWith(id, {
    loadTaskProject: async (taskId) => {
      const [row] = await db.select({ workspaceId: tasks.workspaceId, archivedAt: tasks.archivedAt })
        .from(tasks)
        // isolation-ok: reads only which project owns the task and whether it
        // is archived. projectOfTaskWith proves membership before either shows.
        .where(eq(tasks.id, taskId)).limit(1);
      return row?.workspaceId ? { workspaceId: row.workspaceId, archived: row.archivedAt !== null } : null;
    },
    authorize: authorizeObjectProject,
  });
}
