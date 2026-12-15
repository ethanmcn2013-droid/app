import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";

/**
 * What the landing-page walkthrough mounts the wedding tools with: the same
 * sample wedding the review build shows, on the same review "today", so the
 * numbers a visitor sees are the numbers the tools were designed around.
 *
 * Static on purpose. `guests-demo` lives under `server/` but is plain data with
 * no server-only import, so this file is safe in a client bundle.
 */
export const SUITE_TOUR_FIXTURE = {
  projectName: REVIEW_SUITE_FIXTURE.projects[0].name,
  weddingDate: REVIEW_SUITE_FIXTURE.primaryDate.date,
  today: REVIEW_SUITE_FIXTURE.reviewToday,
  households: DEMO_GUEST_LIST.households,
} as const;
