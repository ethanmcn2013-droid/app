import {
  AUDIENCE_ITEM_STATES,
  AUDIENCE_TIMELINE_DTO_VERSION,
  validateAudienceTimelineDto,
} from "@/modules/timeline/lib/audience-timeline";
import type { Master3Presentation } from "@/modules/timeline/lib/master3-presentation";
import { MILESTONE_STATE_LABELS } from "@/modules/timeline/lib/vocabulary";
import { COUPLE_SHARED_PAGE_PRESENTATION, COUPLE_SHARED_PAGE_PUBLISHED_AT } from "@/lib/review-couple-story";
import { REVIEW_STORY } from "@/lib/review-story";
import {
  coupleReviewSuiteFixture,
  coupleTimelineMilestonesAt,
  REVIEW_SUITE_FIXTURE,
  REVIEW_TIMELINE_MILESTONES,
  type ReviewSuiteFixture,
  type ReviewTimelineMilestone,
} from "@/lib/review-suite-fixture";

/**
 * The public projection of a review timeline. This is deliberately built
 * through the production DTO validator: the review fixture cannot acquire
 * private workspace, source, user, or note fields. `presentation` is what an
 * owner entered for the shared page, and passes through the same validator.
 */
function reviewAudienceTimelineDto(input: Readonly<{
  fixture: ReviewSuiteFixture;
  milestones: readonly ReviewTimelineMilestone[];
  presentation?: Master3Presentation;
}>) {
  const project = input.fixture.projects[0];
  return validateAudienceTimelineDto({
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "couple",
    publicationId: input.fixture.journey.audiencePublicationId,
    label: project.name,
    ownerDisplayLabel: `Shared by ${project.name}`,
    primaryDate: input.fixture.primaryDate,
    lastUpdatedAt: input.fixture.lastUpdatedAt,
    today: input.fixture.reviewToday,
    sections: AUDIENCE_ITEM_STATES.map((state) => ({
      state,
      label: MILESTONE_STATE_LABELS[state],
      items: input.milestones.filter(
        (milestone) => milestone.state === state,
      ).map((milestone) => ({
        publicId: milestone.publicId,
        title: milestone.title,
        ...(milestone.date ? { date: milestone.date } : {}),
        state: milestone.state,
      })),
    })).filter((section) => section.items.length > 0),
    ...(input.presentation ? { presentation: input.presentation } : {}),
  });
}

/**
 * The couple review story's shared page on a given day: the same ten
 * milestones with their states derived from that day, plus the place, notes
 * and venue credit the couple entered (sample).
 */
export function coupleReviewAudienceTimelineDto(today: string) {
  return reviewAudienceTimelineDto({
    fixture: coupleReviewSuiteFixture(today),
    milestones: coupleTimelineMilestonesAt(today),
    presentation: COUPLE_SHARED_PAGE_PRESENTATION,
  });
}

/**
 * Frozen public projection of the deterministic Mara & Finn review timeline.
 * The default story carries no presentation settings.
 */
export const REVIEW_AUDIENCE_TIMELINE_DTO =
  REVIEW_STORY.story === "couple"
    ? coupleReviewAudienceTimelineDto(REVIEW_STORY.today)
    : reviewAudienceTimelineDto({ fixture: REVIEW_SUITE_FIXTURE, milestones: REVIEW_TIMELINE_MILESTONES });

/**
 * When the review shared page went live, for the owner's "Live since" line.
 * The default story's page went live when it was last updated. The couple's
 * went live once, before the story opens, and stays live since then on
 * whichever day the sample is set to.
 */
export const REVIEW_AUDIENCE_PUBLISHED_AT: string =
  REVIEW_STORY.story === "couple" ? COUPLE_SHARED_PAGE_PUBLISHED_AT : REVIEW_AUDIENCE_TIMELINE_DTO.lastUpdatedAt;
