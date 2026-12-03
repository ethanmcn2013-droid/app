/**
 * One deterministic story for authenticated-suite review surfaces.
 *
 * This file contains identifiers and public presentation facts only. It is
 * intentionally free of auth, database, and framework imports so each product
 * can consume the same review truth without creating a second data boundary.
 * Production access still resolves through the normal membership checks.
 */
import {
  COUPLE_STORY_IDENTITY,
  COUPLE_WEDDING_DAY,
  coupleMilestoneStates,
} from "@/lib/review-couple-story";
import { REVIEW_STORY, shiftReviewDay } from "@/lib/review-story";

export type ReviewSuiteProject = Readonly<{
  id: string;
  slug: string;
  name: string;
  oneLiner: string;
}>;

/** The shape both review stories share. Identifiers are the same in each. */
export type ReviewSuiteFixture = Readonly<{
  version: number;
  user: Readonly<{ id: string; name: string }>;
  workspace: Readonly<{
    id: string;
    slug: string;
    name: string;
    ownerName: string;
    templateId: string;
    planningPeriodId: string;
  }>;
  projects: readonly [ReviewSuiteProject, ...ReviewSuiteProject[]];
  primaryDate: Readonly<{ label: string; date: string }>;
  journey: Readonly<{
    sourceNoteId: string;
    audiencePublicationId: string;
    evidenceAssociationId: string;
  }>;
  reviewToday: string;
  lastUpdatedAt: string;
}>;

/** The default review story: The Orchard's events team. */
const DEFAULT_REVIEW_SUITE_FIXTURE = {
  version: 3,
  user: {
    id: "demo-user",
    name: "Orla",
  },
  workspace: {
    id: "demo-ws",
    slug: "the-orchard",
    name: "The Orchard, events",
    ownerName: "Orla",
    templateId: "wedding-planning-workspace",
    planningPeriodId: "demo-planning-period",
  },
  projects: [
    {
      id: "demo-project-mara-finn",
      slug: "mara-finn",
      name: "Mara & Finn",
      oneLiner: "What is settled, what comes next, and what the couple can share.",
    },
    {
      id: "demo-project-nora-cian",
      slug: "nora-cian",
      name: "Nora & Cian",
      oneLiner: "A spring wedding moving from venue decisions into suppliers.",
    },
    {
      id: "demo-project-aisling-tom",
      slug: "aisling-tom",
      name: "Aisling & Tom",
      oneLiner: "An autumn wedding at the start of its planning timeline.",
    },
  ],
  primaryDate: {
    label: "Wedding day",
    date: "2026-10-03",
  },
  journey: {
    sourceNoteId: "demo-note-menu-tasting",
    audiencePublicationId: "demo-audience-publication",
    evidenceAssociationId: "demo-task-to-timeline-menu-tasting",
  },
  /**
   * One review clock. This MUST equal PINNED_REVIEW_CALENDAR_FRAME.today
   * (src/lib/calendar-frame.ts): Tasks views read the frame, Timeline reads
   * this constant, and the suite cannot disagree about today in review mode.
   * Guarded by a drift test in
   * src/modules/timeline/lib/owner-artifact.test.ts.
   */
  reviewToday: "2026-07-16",
  lastUpdatedAt: "2026-07-15T18:30:00.000Z",
} as const;

/**
 * The couple review story (NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple): the same
 * identifiers, but the plan is Mara & Finn's own. One Project, no other
 * couples, and "today" is the story day from src/lib/review-story.ts. The
 * plan is touched the evening before whichever day that is.
 */
export function coupleReviewSuiteFixture(today: string): ReviewSuiteFixture {
  return {
    ...DEFAULT_REVIEW_SUITE_FIXTURE,
    user: { id: DEFAULT_REVIEW_SUITE_FIXTURE.user.id, name: COUPLE_STORY_IDENTITY.userName },
    workspace: {
      ...DEFAULT_REVIEW_SUITE_FIXTURE.workspace,
      name: COUPLE_STORY_IDENTITY.workspaceName,
      ownerName: COUPLE_STORY_IDENTITY.ownerName,
    },
    // Their own plan, in their own words: "we", where the venue team says "the couple".
    projects: [{ ...DEFAULT_REVIEW_SUITE_FIXTURE.projects[0], oneLiner: "What is settled, what comes next, and what we can share." }],
    primaryDate: { label: DEFAULT_REVIEW_SUITE_FIXTURE.primaryDate.label, date: COUPLE_WEDDING_DAY },
    reviewToday: today,
    lastUpdatedAt: `${shiftReviewDay(today, -1)}T18:30:00.000Z`,
  };
}

export const REVIEW_SUITE_FIXTURE: ReviewSuiteFixture =
  REVIEW_STORY.story === "couple"
    ? coupleReviewSuiteFixture(REVIEW_STORY.today)
    : DEFAULT_REVIEW_SUITE_FIXTURE;

export type ReviewTimelineState =
  | "covered"
  | "now"
  | "next"
  | "later"
  | "cancelled";

export type ReviewTimelineMilestone = Readonly<{
  sourceId: string;
  publicId: string;
  title: string;
  date: string | null;
  state: ReviewTimelineState;
}>;

/**
 * The founder-approved Mara & Finn artifact, expressed once so the owner
 * timeline and frozen public share cannot drift apart in review mode.
 */
const DEFAULT_REVIEW_TIMELINE_MILESTONES: readonly ReviewTimelineMilestone[] = [
  {
    sourceId: "demo-milestone-we-said-yes",
    publicId: "demo-audience-item-yes",
    title: "We said yes",
    date: "2026-01-02",
    state: "covered",
  },
  {
    sourceId: "demo-milestone-orchard-reserved",
    publicId: "demo-audience-item-venue",
    title: "The Orchard reserved",
    date: "2026-04-18",
    state: "covered",
  },
  {
    sourceId: "demo-task-menu-tasting",
    publicId: "demo-audience-item-menu",
    title: "Menu tasting at The Orchard",
    date: "2026-08-01",
    state: "now",
  },
  {
    sourceId: "demo-milestone-invitations",
    publicId: "demo-audience-item-invitations",
    title: "Send the invitations",
    date: "2026-08-08",
    state: "next",
  },
  {
    sourceId: "demo-milestone-fitting",
    publicId: "demo-audience-item-fitting",
    title: "Final dress fitting",
    date: "2026-08-22",
    state: "next",
  },
  {
    sourceId: "demo-milestone-music",
    publicId: "demo-audience-item-music",
    title: "Choose the evening music",
    date: "2026-08-29",
    state: "next",
  },
  {
    sourceId: "demo-milestone-guests",
    publicId: "demo-audience-item-guests",
    title: "Final guest numbers",
    date: "2026-09-05",
    state: "later",
  },
  {
    sourceId: "demo-milestone-walkthrough",
    publicId: "demo-audience-item-walkthrough",
    title: "Venue walk-through",
    date: "2026-09-19",
    state: "later",
  },
  {
    sourceId: "demo-milestone-wedding-day",
    publicId: "demo-audience-item-wedding",
    title: "Wedding day",
    date: "2026-10-03",
    state: "later",
  },
  {
    sourceId: "demo-milestone-hotel-shortlist",
    publicId: "demo-audience-item-hotel",
    title: "City hotel shortlist",
    date: null,
    state: "cancelled",
  },
] as const;

/**
 * The same ten milestones on a given day of the couple story: titles, dates
 * and ids are untouched, and each state is derived from that day
 * (`coupleMilestoneStates`). The one not going ahead stays that way.
 */
export function coupleTimelineMilestonesAt(today: string): readonly ReviewTimelineMilestone[] {
  const states = coupleMilestoneStates(DEFAULT_REVIEW_TIMELINE_MILESTONES, today);
  return DEFAULT_REVIEW_TIMELINE_MILESTONES.map((milestone, index) => ({ ...milestone, state: states[index] }));
}

export const REVIEW_TIMELINE_MILESTONES: readonly ReviewTimelineMilestone[] =
  REVIEW_STORY.story === "couple"
    ? coupleTimelineMilestonesAt(REVIEW_STORY.today)
    : DEFAULT_REVIEW_TIMELINE_MILESTONES;

export const REVIEW_PRIMARY_PROJECT = REVIEW_SUITE_FIXTURE.projects[0];
export const REVIEW_MENU_MILESTONE = REVIEW_TIMELINE_MILESTONES[2];

export function isReviewSuiteWorkspaceId(value: string): boolean {
  return value.trim() === REVIEW_SUITE_FIXTURE.workspace.id;
}
