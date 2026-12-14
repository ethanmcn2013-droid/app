import type { GuestNewsKind } from "@/modules/timeline/server/db/timeline-schema";

/**
 * The words of the email the owner can send to followers. Pure and safe in the
 * browser, so review mode shows the same email without a server.
 */

/** The link under the body. Each email also ends with its own "Unsubscribe" link. */
export const NEWS_VIEW_LABEL = "See the timeline";

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

function formatDay(date: string, withYear: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** The only place news is worded: the preview, the stored copy and the email are all this. */
export function newsMessage(input: Readonly<{
  kind: GuestNewsKind;
  planName: string;
  title: string;
  fromDate: string | null;
  toDate: string | null;
  /** Today on the page's calendar. A year is named only when it is not this one. */
  today: string;
}>): Readonly<{ subject: string; body: string; toDay: string | null }> {
  const plan = oneLine(input.planName);
  if (input.kind === "photos" || !input.toDate) {
    return { subject: `${plan}: the photos are here`, body: `The photos from ${plan} are ready to see.`, toDay: null };
  }
  const title = oneLine(input.title);
  const [from, to, now] = [input.fromDate, input.toDate, input.today].map((date) => date?.slice(0, 4));
  const toDay = formatDay(input.toDate, to !== now || Boolean(from && from !== to));
  const moved = input.fromDate
    ? `${title} moved from ${formatDay(input.fromDate, from !== to)} to ${toDay}.`
    : `${title} is now ${toDay}.`;
  return { subject: `${title} is now ${toDay}`, body: `${plan} has a new date. ${moved}`, toDay };
}
