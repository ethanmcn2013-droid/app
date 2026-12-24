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
 * The Mara & Finn demo plan: eight dates, each with a photo, and some with
 * three.
 *
 * Invented people, places and dates, reachable only in demo and review mode.
 * It is separate from the suite-wide Mara & Finn story in
 * `review-suite-fixture.ts` (slug `mara-finn`, wedding on 3 October 2026),
 * which other products pin. This plan lives in the second demo workspace.
 *
 * Read against the pinned review day, 16 July 2026: three dates are behind us
 * and five are ahead. Review can read it on other days, and with fewer
 * photos, through `?say=` (see `reviewDayOf`).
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
  /** Pixel size of the large one. The small one is 960 wide, same shape. */
  width: number;
  height: number;
  /** What the photo shows, for anyone who cannot see it. */
  alt: string;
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
  /** In order, the cover first. */
  photos: readonly MaraFinnDemoPhoto[];
}>;

/**
 * Files are checked by `scripts/build-mara-finn-photos.mjs`. A cover is
 * `${name}-${width}.webp`; a date's other photos add their letter from the V2
 * archive, `${name}-a-${width}.webp`.
 */
function photo(name: string, alt: string, letter?: string): MaraFinnDemoPhoto {
  const file = letter ? `${name}-${letter}` : name;
  return {
    large: `/demo/mara-finn/${file}-1536.webp`,
    small: `/demo/mara-finn/${file}-960.webp`,
    width: 1536,
    height: 1024,
    alt,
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
    photos: [
      photo("engaged", "Mara laughs over the pub table"),
      photo("engaged", "Mara studies the emerald", "a"),
      photo("engaged", "Mara looks up at Finn", "c"),
    ],
  },
  {
    nodeId: "mara-finn-demo-date-2",
    publicId: "guest-venue-booked",
    title: "Venue booked",
    description: "Deposit paid on Beech Avenue House.",
    date: "2026-03-14",
    done: true,
    guestsCanSee: true,
    photos: [photo("venue", "Mara and Finn walk up the avenue to the house")],
  },
  {
    nodeId: "mara-finn-demo-date-3",
    publicId: "guest-save-the-dates-posted",
    title: "Save the dates posted",
    description: "All in the post box on the main street.",
    date: "2026-07-04",
    done: true,
    guestsCanSee: true,
    photos: [photo("save-the-dates", "Mara posts the save the dates while Finn looks on")],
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
    photos: [photo("dress", "Mara laughs in the dress as her mother wipes a tear")],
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
    photos: [
      photo("invitations", "He presses it into place"),
      photo("invitations", "Finn separates a stamp", "a"),
      photo("invitations", "He catches Mara watching", "c"),
    ],
  },
  {
    nodeId: "mara-finn-demo-date-6",
    publicId: "guest-cake-tasting",
    title: "Cake tasting",
    description: "Four to choose from. Finn wants the carrot one.",
    date: "2027-06-12",
    done: false,
    guestsCanSee: true,
    photos: [photo("cake", "Finn savours the cake")],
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
    photos: [photo("toast", "Mara and Finn laugh through the toast")],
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
    photos: [
      photo("wedding-day", "Petals in the air"),
      photo("wedding-day", "Emerging from the doorway", "a"),
      photo("wedding-day", "Through the confetti", "c"),
    ],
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

/** All eight covers, by node id. For the owner's view only, on screens that draw one photo per date. */
export const MARA_FINN_DEMO_OWNER_PHOTOS: Readonly<Record<string, MaraFinnDemoPhoto>> = Object.fromEntries(
  MARA_FINN_DEMO_DATES.map((date) => [date.nodeId, date.photos[0]]),
);

/** Covers for the guest page, by public id. Only dates guests can see are here. */
export const MARA_FINN_DEMO_GUEST_PHOTOS: Readonly<Record<string, MaraFinnDemoPhoto>> = Object.fromEntries(
  guestDates.map((date) => [date.publicId, date.photos[0]]),
);

// ── Review: another day, fewer photos ───────────────────────────────────────

/** Which day review reads the plan on, and whether with the sparse photos. */
export type ReviewDay = Readonly<{
  today: string;
  sparse: boolean;
  /** No date has photos, or only those behind us, which is how most couples' pages look. */
  photos?: "none" | "past";
  /** The guest link only: the wedding day alone, or 30 dates. */
  dates?: "one" | "many";
}>;

const REVIEW_DAYS: Readonly<Record<string, string>> = {
  "day-planning": REVIEW_SUITE_FIXTURE.reviewToday,
  "day-wedding": "2027-09-18",
  "day-after": "2027-09-19",
  "day-year-later": "2028-09-18",
};

/** `photos-sparse`: how many photos each date keeps, in date order. Every count from none to three. */
export const MARA_FINN_SPARSE_LENGTHS: readonly number[] = [3, 1, 0, 3, 2, 1, 2, 3];

/**
 * `?say=` tokens, comma separated: `day-planning` (16 July 2026),
 * `day-wedding`, `day-after`, `day-year-later`, `photos-sparse`, `photos-none`,
 * `photos-past`, and on the guest link `dates-one` and `dates-many`. Null when
 * none is asked. Callers honour it only when `isDemoMode()`.
 */
export function reviewDayOf(say: string | null | undefined): ReviewDay | null {
  const tokens = (say ?? "").split(",").map((token) => token.trim());
  const day = tokens.map((token) => REVIEW_DAYS[token]).find(Boolean);
  const sparse = tokens.includes("photos-sparse");
  const photos = tokens.includes("photos-none") ? "none" : tokens.includes("photos-past") ? "past" : null;
  const dates = tokens.includes("dates-one") ? "one" : tokens.includes("dates-many") ? "many" : null;
  if (!day && !sparse && !photos && !dates) return null;
  return { today: day ?? REVIEW_SUITE_FIXTURE.reviewToday, sparse, ...(photos ? { photos } : {}), ...(dates ? { dates } : {}) };
}

/** A date's photos as review shows them: all of them, or the sparse count where it has that many. */
function photosOf(date: MaraFinnDemoDate, review: ReviewDay | null | undefined): readonly MaraFinnDemoPhoto[] {
  if (review?.photos === "none" || (review?.photos === "past" && date.date > review.today)) return [];
  if (!review?.sparse) return date.photos;
  return date.photos.slice(0, MARA_FINN_SPARSE_LENGTHS[MARA_FINN_DEMO_DATES.indexOf(date)] ?? date.photos.length);
}

/** Every date's photos, in order, by node id. For the owner's view only. A date with none is left out. */
export function maraFinnDemoOwnerPhotos(review?: ReviewDay | null): Readonly<Record<string, readonly MaraFinnDemoPhoto[]>> {
  return Object.fromEntries(
    MARA_FINN_DEMO_DATES.map((date) => [date.nodeId, photosOf(date, review)] as const).filter(([, set]) => set.length > 0),
  );
}

/** Photos for the guest page, in order, by public id. Only dates guests can see are here. */
export function maraFinnDemoGuestPhotos(review?: ReviewDay | null): Readonly<Record<string, readonly MaraFinnDemoPhoto[]>> {
  return Object.fromEntries(
    guestDates.map((date) => [date.publicId, photosOf(date, review)] as const).filter(([, set]) => set.length > 0),
  );
}

/** On another review day, a date is behind us once its day has passed. */
const stateOf = (date: MaraFinnDemoDate, review: ReviewDay | null | undefined): AudienceItemState =>
  (review ? date.date < review.today : date.done) ? "covered" : "next";

/**
 * What the guest link shows, on the pinned review day or another. Built
 * through the production validator, so it can hold no field a real guest page
 * could not.
 */
export function maraFinnDemoDto(review?: ReviewDay | null): AudienceTimelineDto {
  return validateAudienceTimelineDto({
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "couple",
    publicationId: "demo-mara-and-finn-page",
    label: MARA_FINN_DEMO_NAME,
    ownerDisplayLabel: `Shared by ${MARA_FINN_DEMO_NAME}`,
    primaryDate: { label: "The wedding day", date: "2027-09-18" },
    lastUpdatedAt: REVIEW_SUITE_FIXTURE.lastUpdatedAt,
    today: review?.today ?? REVIEW_SUITE_FIXTURE.reviewToday,
    presentation: { ...MARA_FINN_DEMO_SETTINGS.presentation, timezone: "Europe/Dublin" },
    sections: AUDIENCE_ITEM_STATES.map((state) => ({
      state,
      label: MILESTONE_STATE_LABELS[state],
      items: [
        ...guestDates
          .filter((date) => stateOf(date, review) === state && (review?.dates !== "one" || date.date === "2027-09-18"))
          .map((date) => ({
            publicId: date.publicId,
            title: date.title,
            date: date.date,
            state,
            ...(date.details ? { presentation: date.details } : {}),
          })),
        ...(review?.dates === "many" ? MANY_DATES.filter((date) => (date.date < review.today ? "covered" : "next") === state).map((date) => ({ ...date, state })) : []),
      ],
    })).filter((section) => section.items.length > 0),
  });
}

const MANY_TITLES = ["Rings chosen", "Flowers chosen", "Band booked", "Menu tasting at the house with both families", "Suits measured", "Readings picked", "Bus booked", "Seating plan done", "First dance lesson", "Hair and make-up trial", "Vows written"];
/** Invented dates between the real ones, two a month, so review can show a long plan. */
const MANY_DATES = Array.from({ length: 23 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 0, 9 + i * 26)).toISOString().slice(0, 10);
  return { publicId: `many-${i + 1}`, title: MANY_TITLES[i % MANY_TITLES.length], date: day };
});

export const MARA_FINN_DEMO_DTO: AudienceTimelineDto = maraFinnDemoDto();
