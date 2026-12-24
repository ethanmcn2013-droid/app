import { makeReply, type GuestPlan } from "@wedding-tools/made/reply";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { coupleOf } from "@/lib/wedding/couple";
import { replyDataFromHousehold } from "@/lib/wedding/reply";
import { DAY_SAMPLE, GUESTS_SAMPLE, HOUSEHOLD_EXTRAS, SAMPLE_WEDDING } from "@/lib/wedding/suite-demo";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { guestPlan, isOver, readSay, type GuestResult } from "@/server/wedding/tools/reply";

/** In demo and review, a sample household's invented link code opens its page, on the sample's own day. */
export function sampleGuestPlan(code: string): GuestPlan | null {
  const id = Object.entries(HOUSEHOLD_EXTRAS).find(([, extra]) => extra.linkCode === code)?.[0];
  const household = DEMO_GUEST_LIST.households.find((h) => h.id === id);
  if (!household) return null;
  const page = replyDataFromHousehold(household, {
    couple: coupleOf(SAMPLE_WEDDING, null), date: REVIEW_SUITE_FIXTURE.primaryDate.date,
    venue: DAY_SAMPLE.venue, place: DAY_SAMPLE.place, ceremonyTime: DAY_SAMPLE.ceremony, eveningTime: DAY_SAMPLE.evening,
    replyBy: GUESTS_SAMPLE.replyBy, mealsOn: true,
  });
  return { ...guestPlan(page, REVIEW_SUITE_FIXTURE.reviewToday), sample: true };
}

/** Checked and answered as the real one is, and kept nowhere: a sample page sends all that it has said each time. */
export function saySample(code: string, input: unknown): GuestResult {
  const plan = sampleGuestPlan(code);
  if (!plan) return { ok: false, why: "gone" };
  if (isOver(plan)) return { ok: false, why: "over", plan };
  const read = readSay(input, plan.people);
  if (!read) return { ok: false, why: "invalid", plan };
  const sent = makeReply().send(plan, read.say, read.seen);
  return { ok: true, plan: sent.w, kept: sent.kept, changed: sent.changed };
}
