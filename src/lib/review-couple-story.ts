import { reviewDayReached, type ReviewDay } from "@/lib/review-story";

/**
 * The couple review story: Mara & Finn's own wedding plan, sample data only.
 *
 * Selected by `NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple` (src/lib/review-story.ts).
 * Everything here is made up for review: the people, the dates and the
 * amounts. It is pure and client-safe, with no auth, database or framework
 * import, exactly like the default story in review-suite-fixture.ts.
 *
 * The story is told in dates, never in states. A milestone has the day work
 * on it starts and the day it is finished; what it is "now" is always derived
 * from the sample's today, so moving the day moves every surface together.
 */

/** The wedding day. Every other date in the story is placed against it. */
export const COUPLE_WEDDING_DAY: ReviewDay = "2026-10-03";

/**
 * The day the couple redeemed The Orchard's code and their plan was set up:
 * the day the venue was reserved. The wedding template was applied that day,
 * so its two already-done tasks are finished on it.
 */
export const COUPLE_PLAN_STARTED: ReviewDay = "2026-04-18";

export const COUPLE_STORY_IDENTITY = {
  /**
   * The signed-in person. A redeemed plan is not renamed for the couple: the
   * Project keeps the name account provisioning gave it, which is the account
   * holder's own name (src/server/db/clerk-user-provision.ts), and redemption
   * applies the wedding template to that same Project without touching its
   * name (src/server/db/comp-redemption.ts).
   */
  userName: "Mara Doyle",
  workspaceName: "Mara Doyle",
  ownerName: "Mara Doyle",
  /** The venue that gave them the plan. A sponsor, never a member. */
  sponsorName: "The Orchard",
} as const;

/**
 * When each Timeline milestone is started and finished in the story, keyed by
 * the milestone's `sourceId` in REVIEW_TIMELINE_MILESTONES. Milestones that
 * are also tasks read the same two dates in the task seed
 * (src/server/demo/couple-tasks-demo.ts), so Tasks and Timeline cannot tell
 * two different stories about one piece of work.
 *
 * `finished: null` means it is not finished inside the story: the wedding day
 * itself, which is happening on the last day the sample can be set to.
 */
export type CoupleMilestoneDates = Readonly<{ started: ReviewDay | null; finished: ReviewDay | null }>;

export const COUPLE_MILESTONE_DATES: Readonly<Record<string, CoupleMilestoneDates>> = {
  "demo-milestone-we-said-yes": { started: null, finished: "2026-01-02" },
  "demo-milestone-orchard-reserved": { started: null, finished: "2026-04-18" },
  // The tasting is on 1 August and ticked off the day after.
  "demo-task-menu-tasting": { started: "2026-07-06", finished: "2026-08-02" },
  // The invitations go out on the day, which is when the guest list shows them sent.
  "demo-milestone-invitations": { started: "2026-07-27", finished: "2026-08-08" },
  "demo-milestone-fitting": { started: "2026-08-17", finished: "2026-08-23" },
  "demo-milestone-music": { started: "2026-08-10", finished: "2026-08-20" },
  // Replies start arriving on 10 August; the number is confirmed the day after it is due.
  "demo-milestone-guests": { started: "2026-08-10", finished: "2026-09-06" },
  "demo-milestone-walkthrough": { started: "2026-09-14", finished: "2026-09-20" },
  "demo-milestone-wedding-day": { started: COUPLE_WEDDING_DAY, finished: null },
};

/** "Coming up" holds this many not-yet-started milestones; the rest read "Later". */
const COMING_UP_LIMIT = 3;

export type CoupleMilestoneState = "covered" | "now" | "next" | "later" | "cancelled";

/**
 * A milestone's state on a given day, the way the product itself assigns it.
 *
 * The product derives a milestone's state from its task
 * (src/modules/timeline/server/sync/tasks-milestone-source.ts): done reads
 * "Complete", in progress reads "Happening now", and a dated milestone not
 * yet started reads "Coming up". "Later" is the owner's own choice for what
 * sits further out, and "Not going ahead" is never undone by a date. Here the
 * couple keeps the next three in "Coming up" and everything beyond in "Later",
 * which is exactly how the approved plan reads on 16 July.
 */
export function coupleMilestoneStates<T extends Readonly<{ sourceId: string; date: string | null; state: CoupleMilestoneState }>>(
  milestones: readonly T[],
  today: string,
): CoupleMilestoneState[] {
  let comingUp = 0;
  const byDate = milestones
    .map((milestone, index) => ({ milestone, index }))
    .sort((a, b) => (a.milestone.date ?? "9999").localeCompare(b.milestone.date ?? "9999") || a.index - b.index);
  const states = new Array<CoupleMilestoneState>(milestones.length);
  for (const { milestone, index } of byDate) {
    const dates = COUPLE_MILESTONE_DATES[milestone.sourceId];
    if (milestone.state === "cancelled" || !dates) states[index] = milestone.state;
    else if (reviewDayReached(today, dates.finished)) states[index] = "covered";
    else if (reviewDayReached(today, dates.started)) states[index] = "now";
    else states[index] = milestone.date !== null && comingUp++ < COMING_UP_LIMIT ? "next" : "later";
  }
  return states;
}

/**
 * The moment the couple made their shared page live: the evening before the
 * story opens. It went live once, so it is the same on every day of the
 * story, while the page's "last updated" moves with the sample's today.
 */
export const COUPLE_SHARED_PAGE_PUBLISHED_AT = "2026-07-15T18:30:00.000Z";

/**
 * What the couple entered for their shared page (sample). The venue's credit
 * uses the page's default lead, so it reads "Gifted by The Orchard", and it
 * carries no link. The address is plainly fictional, in keeping with the
 * sample guest list's "Orchard Lane, Kilkenny".
 */
export const COUPLE_SHARED_PAGE_PRESENTATION = {
  giftName: COUPLE_STORY_IDENTITY.sponsorName,
  place: "The Orchard",
  address: "Orchard Lane, Kilkenny",
  // Required by the page's own validator before a place or address is shown.
  locationConsent: true,
  onDayNote: "Ceremony at 2pm in the orchard. Come as you are.",
  venueNote: "Parking is in the lower field. Step-free access is by the side gate.",
} as const;
