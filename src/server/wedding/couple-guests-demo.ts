import type { GuestListRead, Household, Meal, Rsvp } from "@/lib/wedding/guests";
import { reviewDayReached, type ReviewDay } from "@/lib/review-story";

/**
 * The couple review story's guest list (sample data only), selected by
 * NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple.
 *
 * The people, households, groups and contact details are the default sample
 * list's own (guests-demo.ts). This file adds only time: the day each
 * invitation went out, the day each household replied, and what they said.
 * Nothing carries a state. Before the invitation day a household reads "not
 * sent"; from then until the reply day everyone in it is awaiting a reply; a
 * meal choice and any dietary note arrive with the reply and not before.
 */

type Reply = readonly [rsvp: Exclude<Rsvp, "awaiting">, meal: Meal, dietary?: string];

export type CoupleHouseholdStory = Readonly<{
  /** The day the invitation went out. */
  invited: ReviewDay;
  /** The day the household replied. */
  replied: ReviewDay;
  /** One reply per guest, in the household's own order. */
  replies: readonly Reply[];
  /** A note the couple could only write once the reply was in. */
  noteAfterReply?: string;
}>;

/** The day the invitations go out: the plan's "Send the invitations". */
export const COUPLE_INVITATIONS_DAY: ReviewDay = "2026-08-08";
/** Two households whose addresses came late; theirs went out the Tuesday after. */
const LATE_INVITATIONS_DAY: ReviewDay = "2026-08-11";

const yes = (meal: Meal = "no_preference", dietary?: string): Reply => (dietary ? ["attending", meal, dietary] : ["attending", meal]);
const no: Reply = ["not_attending", "not_provided"];

/**
 * Keyed by household id. Six households reply in the first week, seven in
 * the second and the last six by 3 September, two days before final numbers.
 */
export const COUPLE_GUEST_STORY: Readonly<Record<string, CoupleHouseholdStory>> = {
  "demo-wh-01": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-10", replies: [yes(), yes()] },
  "demo-wh-02": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-12", replies: [yes("vegetarian"), yes(), yes("child")] },
  "demo-wh-03": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-11", replies: [yes("pescatarian", "Soft food, please. No shellfish.")] },
  "demo-wh-04": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-17", replies: [yes(), yes("no_preference", "Coeliac")] },
  "demo-wh-05": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-24", replies: [yes(), yes()] },
  "demo-wh-06": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-09-03", replies: [yes(), yes(), yes("child"), yes("child")] },
  "demo-wh-07": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-12", replies: [no], noteAfterReply: "Sent a card. In Boston that week." },
  "demo-wh-08": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-17", replies: [yes("vegetarian"), yes("no_preference", "Nut allergy, severe")] },
  "demo-wh-09": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-14", replies: [yes("vegan")] },
  "demo-wh-10": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-26", replies: [yes(), yes("pescatarian")] },
  "demo-wh-11": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-20", replies: [yes(), yes("vegetarian")] },
  "demo-wh-12": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-18", replies: [no] },
  "demo-wh-13": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-13", replies: [yes(), yes()] },
  "demo-wh-14": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-31", replies: [yes(), no] },
  "demo-wh-15": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-18", replies: [yes()] },
  "demo-wh-16": { invited: LATE_INVITATIONS_DAY, replied: "2026-08-28", replies: [yes(), yes()] },
  "demo-wh-17": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-21", replies: [yes(), yes(), no] },
  "demo-wh-18": { invited: COUPLE_INVITATIONS_DAY, replied: "2026-08-19", replies: [yes(), yes()] },
  "demo-wh-19": { invited: LATE_INVITATIONS_DAY, replied: "2026-09-02", replies: [yes(), yes(), no] },
};

/**
 * The sample guest list as it stands on `today`. `base` supplies the people;
 * every reply, meal and dietary note on it is replaced by the story's.
 */
export function coupleGuestListAt(base: GuestListRead, today: string): GuestListRead {
  return {
    households: base.households.map((household): Household => {
      const story = COUPLE_GUEST_STORY[household.id];
      if (!story || story.replies.length !== household.guests.length) {
        throw new Error(`The couple guest story does not cover household ${household.id}.`);
      }
      const replied = reviewDayReached(today, story.replied);
      return {
        ...household,
        invitation: reviewDayReached(today, story.invited) ? "sent" : "not_sent",
        notes: story.noteAfterReply ? (replied ? story.noteAfterReply : null) : household.notes,
        guests: household.guests.map((guest, index) => {
          const [rsvp, meal, dietary] = story.replies[index]!;
          return replied
            ? { ...guest, rsvp, meal, dietary: dietary ?? null }
            : { ...guest, rsvp: "awaiting", meal: "not_provided", dietary: null };
        }),
      };
    }),
  };
}
