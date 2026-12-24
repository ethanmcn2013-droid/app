"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { isDemoMode } from "@/lib/access-mode";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { requireUser, resolveTimelineContext } from "@/modules/timeline/server/auth";
import { ensureBigDayRow } from "@/modules/timeline/server/big-day";
import {
  getProjectsForWorkspace,
  getWorkspace,
} from "@/modules/timeline/server/db/timeline-queries";
import { checkRateLimit, getClientIp } from "@/modules/timeline/lib/rate-limit";
import { ensurePrimaryPlan } from "@/modules/timeline/server/provision-workspace";
import {
  isCalendarDate,
  sayTheDay,
  SAY_THE_DAY_COPY,
  type SayTheDayOptions,
  type SayTheDayResult,
} from "@/modules/timeline/server/say-the-day";
import { getCurrentUser } from "@/server/auth";
import { setProjectTargetDateAction } from "@/server/actions/project-overview";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";

/** Today in the reader's saved time zone; UTC when it is unset or unreadable. */
async function readerToday(): Promise<string> {
  let timeZone = "UTC";
  try {
    timeZone = validTimeZone((await getUserPreferences(await getCurrentUser())).timeZone);
  } catch {
    // UTC is at most a day out, and only decides whether to ask "use it anyway?".
  }
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}

/**
 * Set the Project's big day from the Timeline and make sure the countdown has
 * a plan and a row to land on. Every step is safe to run again.
 */
export async function sayTheDayAction(
  workspaceSlug: string,
  isoDate: string,
  options?: SayTheDayOptions,
): Promise<SayTheDayResult> {
  // Review mode runs on fixtures: answer as a success and store nothing.
  if (isDemoMode()) {
    if (!isCalendarDate(isoDate)) {
      return { error: SAY_THE_DAY_COPY["invalid-date"], reason: "invalid-date" };
    }
    const [plan] = await getProjectsForWorkspace(workspaceSlug);
    return { ok: true, planSlug: plan?.slug ?? "plan" };
  }

  return sayTheDay(
    {
      requireUser,
      clientIp: getClientIp,
      allow: async (bucket, key, limit, seconds) =>
        (await checkRateLimit(bucket, key, limit, seconds)).allowed,
      getWorkspace,
      resolveContext: resolveTimelineContext,
      today: readerToday,
      setTargetDate: setProjectTargetDateAction,
      // The Timeline is already bound to this Project (checked before this
      // runs), so its plan inherits that binding instead of claiming a new one.
      ensurePrimaryPlan: (slug, tasksWorkspaceId) =>
        ensurePrimaryPlan(slug, tasksWorkspaceId, { kind: "inherits-workspace-binding" }),
      ensureBigDayRow,
      revalidate: () => {
        revalidatePath(WEDDING_PAGES, "layout");
      },
    },
    workspaceSlug,
    isoDate,
    options ?? {},
  );
}
