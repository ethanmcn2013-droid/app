import { cache } from "react";
import type { Metadata } from "next";
import { db } from "@/server/db";
import { isDemoMode } from "@/lib/access-mode";
import { replyCard } from "@/lib/link-card";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { coupleOf } from "@/lib/wedding/couple";
import { DAY_SAMPLE, GUESTS_SAMPLE, HOUSEHOLD_EXTRAS, SAMPLE_WEDDING } from "@/lib/wedding/suite-demo";
import { replyDataFromHousehold, type ReplyPageData } from "@/lib/wedding/reply";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { readReplyPageWith, replyViewAllowed } from "@/server/wedding/reply";
import { replyClient, replyLimiter } from "@/server/wedding/reply-limits";
import { ReplyFrame, ReplyGone } from "@/components/app/wedding/suite/reply-page";
import { ReplyClient } from "./reply-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/** In demo and review, a sample household's invented link code opens its sample page. */
function demoPage(code: string): ReplyPageData | null {
  const id = Object.entries(HOUSEHOLD_EXTRAS).find(([, extra]) => extra.linkCode === code)?.[0];
  const household = DEMO_GUEST_LIST.households.find((h) => h.id === id);
  if (!household) return null;
  return replyDataFromHousehold(household, {
    couple: coupleOf(SAMPLE_WEDDING, null), date: REVIEW_SUITE_FIXTURE.primaryDate.date,
    venue: DAY_SAMPLE.venue, place: DAY_SAMPLE.place, ceremonyTime: DAY_SAMPLE.ceremony, eveningTime: DAY_SAMPLE.evening,
    replyBy: GUESTS_SAMPLE.replyBy, mealsOn: true,
  });
}

type Props = { params: Promise<{ token: string }> };

/** Counted against the limit and read once, for the page and its preview card. */
const openReply = cache(async (token: string): Promise<ReplyPageData | "limited" | null> => {
  if (isDemoMode()) return demoPage(token);
  if (!(await replyViewAllowed(replyLimiter, await replyClient()))) return "limited";
  return readReplyPageWith(db, token).catch(() => null);
});

/** A bearer link: never indexed, and its card never carries a guest's details. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await openReply((await params).token);
  return {
    ...replyCard(data && data !== "limited" ? data.couple : null),
    manifest: null,
    robots: { index: false, follow: false, noarchive: true, nosnippet: true },
    referrer: "no-referrer",
  };
}

export default async function ReplyRoute({ params }: Props) {
  const { token } = await params;
  const data = await openReply(token);
  if (data === "limited") return <ReplyFrame><ReplyGone limited /></ReplyFrame>;
  return <ReplyFrame>{data ? <ReplyClient token={token} data={data} /> : <ReplyGone />}</ReplyFrame>;
}
