import "server-only";

import type { Metadata } from "next";
import { requireUser } from "@/modules/timeline/server/auth";
import { getProject, getProjectsForWorkspace } from "@/modules/timeline/server/db/timeline-queries";
import { storedTimelinesUnder } from "@/modules/timeline/server/open-timeline";

const PLAIN: Metadata = { title: "Timeline · Signal Studio" };

/**
 * The tab says the timeline's name: the plan in the address, or the wedding's
 * own when there is none. Only the reader's own are looked at, as they are
 * stored, because a title must never set one up. Anything else is just
 * "Timeline".
 */
export async function timelineTitle(weddingId: string, planSlug: string | null): Promise<Metadata> {
  try {
    for (const workspace of await storedTimelinesUnder(await requireUser(), weddingId)) {
      if (planSlug === null && workspace.suiteWorkspaceId === null) break;
      const plan = planSlug === null
        ? (await getProjectsForWorkspace(workspace.slug))[0]
        : await getProject(workspace.slug, planSlug);
      if (plan) return { title: `${plan.name} · Timeline · Signal Studio` };
    }
  } catch {
    // A tab title is never worth an error page.
  }
  return PLAIN;
}
