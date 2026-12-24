import { samplePlan, type GuestDiet, type GuestPerson, type GuestPlan } from "@wedding-tools/made/reply";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { DAY_SAMPLE, GUESTS_SAMPLE, HOUSEHOLD_EXTRAS } from "@/lib/wedding/suite-demo";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { weighed, type GuestResult } from "@/server/wedding/tools/reply";

/**
 * In demo and review, a link of the sample wedding opens that family's page,
 * on the sample's own day: Mara and Finn's, as the tools have it, or as the
 * screens before them do while they are still there.
 */
export const sampleGuestPlan = (code: string): GuestPlan | null => samplePlan(code) ?? before(code);

/** Checked and answered as the real one is, and kept nowhere: a sample page sends all that it has said each time. */
export function saySample(code: string, input: unknown): GuestResult {
  const plan = sampleGuestPlan(code);
  if (!plan) return { ok: false, why: "gone" };
  const { say, w, kept, not } = weighed(plan, input);
  return not ? { ok: false, why: not, plan } : { ok: true, plan: w, kept, changed: say !== null };
}

/** The list of the screens before the new tools. It goes when they do. */
function before(code: string): GuestPlan | null {
  const id = Object.entries(HOUSEHOLD_EXTRAS).find(([, extra]) => extra.linkCode === code)?.[0];
  const household = DEMO_GUEST_LIST.households.find((h) => h.id === id);
  if (!household) return null;
  const DIETS: Readonly<Record<string, GuestDiet>> = { vegetarian: "vegetarian", vegan: "vegan", pescatarian: "pescatarian" };
  return {
    couple: ["Mara", "Finn"], called: null, host: null, day: REVIEW_SUITE_FIXTURE.primaryDate.date, today: REVIEW_SUITE_FIXTURE.reviewToday, replyBy: GUESTS_SAMPLE.replyBy, late: false,
    place: DAY_SAMPLE.venue, where: DAY_SAMPLE.place, at: DAY_SAMPLE.ceremony, eveningAt: DAY_SAMPLE.evening, invited: household.invitedTo, note: null, sample: true,
    people: household.guests.map((g): GuestPerson => ({
      id: g.id, first: g.firstName ?? "", last: g.lastName ?? "", child: g.isChild, plusOf: g.plusOneOf, reply: g.rsvp === "attending" ? "yes" : g.rsvp === "not_attending" ? "no" : null,
      diet: DIETS[g.meal] ?? null, allergy: g.dietary, ate: g.meal !== "not_provided" || g.dietary !== null, needs: null,
    })),
  };
}
