"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/access-mode";
import { checkRateLimit } from "@/modules/timeline/lib/rate-limit";
import {
  ARCHIVED_PROJECT_REFUSAL,
  readBoundProjectArchiveState,
} from "@/modules/timeline/server/archived-project-policy";
import { requireUser } from "@/modules/timeline/server/auth";
import {
  ensureBigDayRow,
  healBigDay,
  type BigDayKind,
  type HealBigDayResult,
} from "@/modules/timeline/server/big-day";
import { finishBigDayMove } from "@/modules/timeline/server/big-day-target";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
  getWorkspace,
  upsertNodeOverlay,
} from "@/modules/timeline/server/db/timeline-queries";
import { readProjectTargetDate } from "@/modules/timeline/server/sync/tasks-target-date";
import { setProjectTargetDateAction } from "@/server/actions/project-overview";
import { syncRevalidationPaths } from "./timeline-revalidation-contracts";

/**
 * Make sure the Project's target date has its row on the plan. Called once on
 * mount by the owner view. Kept apart from the Tasks sync on purpose: that
 * action's text is pinned by tests, and this one is safe to run on its own.
 */
export async function healBigDayAction(
  workspaceSlug: string,
  planSlug: string,
  variant?: BigDayKind,
): Promise<HealBigDayResult> {
  // Review mode runs on fixtures: there is nothing to put right.
  if (isDemoMode()) return { ok: true, changed: false };

  return healBigDay(
    {
      requireUser,
      allow: async (bucket, key, limit, seconds) =>
        (await checkRateLimit(bucket, key, limit, seconds)).allowed,
      getWorkspace,
      getPlans: getProjectsForWorkspace,
      archiveState: readBoundProjectArchiveState,
      readTargetDate: readProjectTargetDate,
      ensureBigDayRow,
      finishMove: (input) =>
        finishBigDayMove(
          {
            getNodes: getEffectiveNodesForWorkspace,
            setTargetDate: setProjectTargetDateAction,
            stampRow: (slug, nodeId, targetDate) =>
              upsertNodeOverlay(slug, { nodeId, source: "manual", manualTargetDate: targetDate }),
          },
          input,
        ),
      archivedRefusal: ARCHIVED_PROJECT_REFUSAL,
      revalidate: () => {
        for (const path of syncRevalidationPaths()) revalidatePath(path, "layout");
      },
    },
    workspaceSlug,
    planSlug,
    variant,
  );
}
