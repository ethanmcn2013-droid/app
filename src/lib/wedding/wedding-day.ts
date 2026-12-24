import { isCalendarDate } from "@/lib/planning/dates";
import { isWeddingWorkspace } from "./is-wedding";

/** The label a Project's own date carries once it has been saved as the wedding date. */
export const WEDDING_DATE_LABEL = "Wedding date";

export type ProjectDateFacts = Readonly<{
  contextType: string | null;
  activeDomain: string | null;
  templateId: string | null;
  primaryDate: string | null;
  primaryDateLabel: string | null;
}>;

function realDay(value: string | null | undefined): string | null {
  const day = value?.trim().slice(0, 10);
  return isCalendarDate(day) ? day : null;
}

/**
 * A wedding has one date. It is kept in two places: on the Project, for the
 * guest list, the steps and the venue's gift, and as the Project's target, for
 * the Timeline and every list of Projects. Since 24 December 2026 every save
 * writes both (`server/db/sponsored-wedding-date.ts`), so they agree.
 *
 * Before then a page wrote only its own, so an older wedding can hold the date
 * in one place, or a different day in each. One date stands in for the other.
 * Of two, the one saved as the wedding date wins, and its label says so. A date
 * given at sign-up could not be changed afterwards, so beside that one the
 * target is the later word.
 */
export function weddingDay(
  project: Pick<ProjectDateFacts, "primaryDate" | "primaryDateLabel">,
  target: string | null | undefined,
): string | null {
  const own = realDay(project.primaryDate);
  const said = realDay(target);
  if (!own || !said) return own ?? said;
  return project.primaryDateLabel === WEDDING_DATE_LABEL ? own : said;
}

/** The Project's own date: a wedding's one date, or the date any other Project was given. */
export function projectOwnDay(project: ProjectDateFacts, target: string | null | undefined): string | null {
  return isWeddingWorkspace(project) ? weddingDay(project, target) : project.primaryDate;
}

/**
 * The Project's own date, as its guests may read it. Until 24 December 2026
 * clearing the date on the gift's form left the target behind, and nothing says
 * which came last. The couple see that target, and can clear it for good.
 * Guests are never told a day that may have been taken back.
 */
export function guestWeddingDay(project: ProjectDateFacts, target: string | null | undefined): string | null {
  const cleared = project.primaryDateLabel === WEDDING_DATE_LABEL && !realDay(project.primaryDate);
  return cleared ? null : projectOwnDay(project, target);
}

/** The day a Project counts down to: a wedding's one date, or any other Project's target. */
export function projectTargetDay(project: ProjectDateFacts, target: string | null | undefined): string | null {
  return isWeddingWorkspace(project) ? weddingDay(project, target) : target?.trim() || null;
}
