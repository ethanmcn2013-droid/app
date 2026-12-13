import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import {
  AUDIENCE_ITEM_STATES,
  AUDIENCE_TIMELINE_DTO_VERSION,
  validateAudienceTimelineDto,
  type AudienceItemState,
  type AudienceTimelineDto,
} from "@/modules/timeline/lib/audience-timeline";
import type { Master3ItemPresentation, Master3ProjectSettings } from "@/modules/timeline/lib/master3-presentation";
import { MILESTONE_STATE_LABELS } from "@/modules/timeline/lib/vocabulary";

/**
 * The Mara & Finn demo plan: eight dates, each with a photo.
 *
 * Invented people, places and dates, reachable only in demo and review mode.
 * It is separate from the suite-wide Mara & Finn story in
 * `review-suite-fixture.ts` (slug `mara-finn`, wedding on 3 October 2026),
 * which other products pin. This plan lives in the second demo workspace.
 *
 * Read against the pinned review day, 16 July 2026: three dates are behind us
 * and five are ahead.
 *
 * Server only in practice: it reaches node:crypto through the DTO validator.
 * Pass photos to client components as props.
 */
export const MARA_FINN_DEMO_SLUG = "mara-and-finn";
export const MARA_FINN_DEMO_WORKSPACE_SLUG = "wedding-planning";
export const MARA_FINN_DEMO_NAME = "Mara & Finn";
export const MARA_FINN_DEMO_ONE_LINER = "From the proposal to the wedding day, one photo at a time.";

/**
 * The guest link's token. Same shape as a real one, public on purpose, and to
 * be honoured only while demo or review mode is on.
 */
export const MARA_FINN_DEMO_TOKEN = "DemoMaraAndFinnTimelineToken2027Fixed000000";

/** Two sizes of one photo, as paths under `public/`. */
export type MaraFinnDemoPhoto = Readonly<{
  large: string;
  small: string;
  /** Pixel size of the large one. The small one is 640 wide, same shape. */
  width: number;
  height: number;
}>;

export type MaraFinnDemoDate = Readonly<{
  /** The owner's id for the date. Never sent to guests. */
  nodeId: string;
  /** What a guest's page calls the same date. */
  publicId: string;
  title: string;
  /** Private to the owner. */
  description: string;
  date: string;
  done: boolean;
  /** False means "Just for you": the date is absent from the guest page. */
  guestsCanSee: boolean;
  details?: Master3ItemPresentation;
  photo: MaraFinnDemoPhoto;
}>;

/** Files are checked by `scripts/build-mara-finn-photos.mjs`. */
function photo(name: string): MaraFinnDemoPhoto {
  return {
    large: `/demo/mara-finn/${name}-1536.webp`,
    small: `/demo/mara-finn/${name}-640.webp`,
    width: 1536,
    height: 1024,
  };
}

export const MARA_FINN_DEMO_DATES: readonly MaraFinnDemoDate[] = [
  {
    nodeId: "mara-finn-demo-date-1",
    publicId: "guest-we-got-engaged",
    title: "We got engaged",
    description: "Finn asked in the snug. Mara said yes before he finished.",
    date: "2025-12-20",
    done: true,
    guestsCanSee: true,
    photo: photo("engaged"),
  },
  {
    nodeId: "mara-finn-demo-date-2",
    publicId: "guest-venue-booked",
    title: "Venue booked",
    description: "Deposit paid on Beech Avenue House.",
    date: "2026-03-14",
    done: true,
    guestsCanSee: true,
    photo: photo("venue"),
  },
  {
    nodeId: "mara-finn-demo-date-3",
    publicId: "guest-save-the-dates-posted",
    title: "Save the dates posted",
    description: "All in the post box on the main street.",
    date: "2026-07-04",
    done: true,
    guestsCanSee: true,
    photo: photo("save-the-dates"),
  },
  {
    nodeId: "mara-finn-demo-date-4",
    publicId: "guest-the-dress",
    title: "The dress",
    description: "Second fitting. Bring the shoes, and tissues for Mam.",
    date: "2026-10-24",
    done: false,
    // Finn reads the guest page too. Change this one flag to show guests all eight.
    guestsCanSee: false,
    photo: photo("dress"),
  },
  {
    nodeId: "mara-finn-demo-date-5",
    publicId: "guest-invitations-sent",
    title: "Invitations sent",
    description: "Stamps bought. Addresses still to check.",
    date: "2027-05-01",
    done: false,
    guestsCanSee: true,
    details: { note: "Keep an eye on your post." },
    photo: photo("invitations"),
  },
  {
    nodeId: "mara-finn-demo-date-6",
    publicId: "guest-cake-tasting",
    title: "Cake tasting",
    description: "Four to choose from. Finn wants the carrot one.",
    date: "2027-06-12",
    done: false,
    guestsCanSee: true,
    photo: photo("cake"),
  },
  {
    nodeId: "mara-finn-demo-date-7",
    publicId: "guest-rehearsal-dinner",
    title: "Rehearsal dinner",
    description: "Long table booked. Ask Dad to keep the toast short.",
    date: "2027-09-17",
    done: false,
    guestsCanSee: true,
    details: { time: "19:00", place: "The Long Room · Ballinvale" },
    photo: photo("toast"),
  },
  {
    nodeId: "mara-finn-demo-date-8",
    publicId: "guest-the-wedding-day",
    title: "The wedding day",
    description: "Rings with Finn's brother. Flowers arrive at nine.",
    date: "2027-09-18",
    done: false,
    guestsCanSee: true,
    details: { final: true, time: "14:00", place: "Beech Avenue House · Ballinvale" },
    photo: photo("wedding-day"),
  },
];

const guestDates = MARA_FINN_DEMO_DATES.filter((date) => date.guestsCanSee);

/** The owner's settings for the plan, keyed by node id as the real ones are. */
export const MARA_FINN_DEMO_SETTINGS: Master3ProjectSettings = {
  presentation: {
    market: "wedding",
    place: "Beech Avenue House · Ballinvale",
    address: "Beech Avenue House, Ballinvale",
    locationConsent: true,
    venueNote: "Parking is at the top of the avenue, on the left of the house.",
    onDayNote: "Wrap up warmly. The doors stay open for the confetti.",
  },
  items: Object.fromEntries(
    MARA_FINN_DEMO_DATES.flatMap((date) => (date.details ? [[date.nodeId, date.details]] : [])),
  ),
};

/** Dates guests can see, by the owner's node id. For the owner's view only. */
export const MARA_FINN_DEMO_GUEST_NODE_IDS: ReadonlySet<string> = new Set(guestDates.map((date) => date.nodeId));

/** All eight photos, by node id. For the owner's view only. */
export const MARA_FINN_DEMO_OWNER_PHOTOS: Readonly<Record<string, MaraFinnDemoPhoto>> = Object.fromEntries(
  MARA_FINN_DEMO_DATES.map((date) => [date.nodeId, date.photo]),
);

/** Photos for the guest page, by public id. Only dates guests can see are here. */
export const MARA_FINN_DEMO_GUEST_PHOTOS: Readonly<Record<string, MaraFinnDemoPhoto>> = Object.fromEntries(
  guestDates.map((date) => [date.publicId, date.photo]),
);

const stateOf = (date: MaraFinnDemoDate): AudienceItemState => (date.done ? "covered" : "next");

/**
 * What the guest link shows. Built through the production validator, so it can
 * hold no field a real guest page could not.
 */
export const MARA_FINN_DEMO_DTO: AudienceTimelineDto = validateAudienceTimelineDto({
  version: AUDIENCE_TIMELINE_DTO_VERSION,
  audienceKind: "couple",
  publicationId: "demo-mara-and-finn-page",
  label: MARA_FINN_DEMO_NAME,
  ownerDisplayLabel: `Shared by ${MARA_FINN_DEMO_NAME}`,
  primaryDate: { label: "The wedding day", date: "2027-09-18" },
  lastUpdatedAt: REVIEW_SUITE_FIXTURE.lastUpdatedAt,
  today: REVIEW_SUITE_FIXTURE.reviewToday,
  presentation: { ...MARA_FINN_DEMO_SETTINGS.presentation, timezone: "Europe/Dublin" },
  sections: AUDIENCE_ITEM_STATES.map((state) => ({
    state,
    label: MILESTONE_STATE_LABELS[state],
    items: guestDates
      .filter((date) => stateOf(date) === state)
      .map((date) => ({
        publicId: date.publicId,
        title: date.title,
        date: date.date,
        state,
        ...(date.details ? { presentation: date.details } : {}),
      })),
  })).filter((section) => section.items.length > 0),
});
