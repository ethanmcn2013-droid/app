import type { Metadata } from "next";
import { db } from "@/server/db";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { DAY_SAMPLE, GUESTS_SAMPLE, HOUSEHOLD_EXTRAS, PARTNERS } from "@/lib/wedding/suite-demo";
import { replyDataFromHousehold, type ReplyPageData } from "@/lib/wedding/reply";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { readReplyPageWith, replyViewAllowed } from "@/server/wedding/reply";
import { replyClient, replyLimiter } from "@/server/wedding/reply-limits";
import { ReplyFrame, ReplyGone } from "@/components/app/wedding/suite/reply-page";
import { ReplyClient } from "./reply-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/** A bearer link: never indexed, never unfurled with a guest's details. */
export const metadata: Metadata = {
  title: "Reply",
  description: "A private reply link.",
  alternates: { canonical: null },
  manifest: null,
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
  openGraph: { title: "Reply", description: "A private reply link.", images: [] },
  twitter: { card: "summary", title: "Reply", description: "A private reply link.", images: [] },
  referrer: "no-referrer",
};

/** In demo and review, a sample household's invented link code opens its sample page. */
function demoPage(code: string): ReplyPageData | null {
  const id = Object.entries(HOUSEHOLD_EXTRAS).find(([, extra]) => extra.linkCode === code)?.[0];
  const household = DEMO_GUEST_LIST.households.find((h) => h.id === id);
  if (!household) return null;
  return replyDataFromHousehold(household, {
    couple: [PARTNERS.mara.name, PARTNERS.finn.name], date: REVIEW_SUITE_FIXTURE.primaryDate.date,
    venue: DAY_SAMPLE.venue, place: DAY_SAMPLE.place, ceremonyTime: DAY_SAMPLE.ceremony, eveningTime: DAY_SAMPLE.evening,
    replyBy: GUESTS_SAMPLE.replyBy, mealsOn: true,
  });
}

export default async function ReplyRoute({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (isDemoMode()) {
    const data = demoPage(token);
    return <ReplyFrame>{data ? <ReplyClient token={token} data={data} /> : <ReplyGone />}</ReplyFrame>;
  }
  if (!(await replyViewAllowed(replyLimiter, await replyClient()))) return <ReplyFrame><ReplyGone limited /></ReplyFrame>;
  const data = await readReplyPageWith(db, token).catch(() => null);
  return <ReplyFrame>{data ? <ReplyClient token={token} data={data} /> : <ReplyGone />}</ReplyFrame>;
}
