import { addDays, daysBetween, formatConsoleDate } from "@/lib/projects/project-console";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { WEDDING_DATE_PAGE, WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";
import type { Some, WeddingFigures } from "./figures";

/**
 * The one small wedding card on Home: a countdown, and at most three things to
 * do next, each with the way to where it is done. Home stays Home; this is a
 * card on it, never a wedding-first page.
 *
 * Every figure is the tools' own (`figures.ts`) and stands in the tools' own
 * words, so what they read here is what they find when they press it.
 */

export type HomeWeddingStep = Readonly<{
  /** "€450 for Photography" */
  text: string;
  /** "by 24 Jul", or "" when there is nothing to add. */
  when: string;
  /** Its day has gone. */
  late: boolean;
  href: string;
}>;
export type HomeWedding = Readonly<{
  projectId: string;
  projectName: string;
  /** "79 days to go" */
  countdown: string;
  steps: readonly HomeWeddingStep[];
  /** What the card says when there is nothing to do. */
  calm: string;
}>;

/** `by`: when it has to be done, which puts them in order. Nobody sees it. */
type Step = HomeWeddingStep & Readonly<{ by: string }>;

const MOST = 3;
/** Later than every day there is. */
const SOME_DAY = "9999";
/** How long people take to answer an invitation, and how long before the day the couple want to know. */
const FOUR_WEEKS = 28;

const capital = (text: string) => `${text[0]!.toUpperCase()}${text.slice(1)}`;
const people = (n: number, kind = "guest") => `${n} ${kind}${n === 1 ? "" : "s"}`;
const any = ({ dinner, evening }: Some) => dinner + evening > 0;
/** One person has a name. More are counted the way Guests counts them, so the numbers there are the numbers here. */
const who = ({ dinner, evening, only }: Some) => only ?? (!dinner ? people(evening, "evening guest") : `${people(dinner)}${evening ? `, ${evening} more for the evening` : ""}`);

export function countdownOf({ today, day }: Pick<WeddingFigures, "today" | "day">): string {
  if (!day) return "No date yet";
  const days = daysBetween(today, day);
  return days < 0 ? "Married" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days to go`;
}

/** What whoever reads the card is able to do. A step they can't do is not on it. */
export type HomeMay = Readonly<{ setDate: boolean }>;

/** What to do next, with what has to happen first on top. */
export function stepsOf(f: WeddingFigures, wedding: WeddingRef, may: HomeMay): HomeWeddingStep[] {
  const { today, day, guests, venue, seating, money } = f;
  const guestsPage = weddingUrl(wedding, WEDDING_GUESTS_APP_PATH);
  const moneyPage = weddingUrl(wedding, WEDDING_MONEY_APP_PATH);
  const days = day === null ? null : daysBetween(today, day);
  const before = days === null || days > 0;

  const steps: Step[] = [];
  const put = (by: string, text: string, href: string, when = "", late = false) => { steps.push({ by, text, when, late, href }); };
  /** With its own day beside it. */
  const on = (due: string, text: string, href: string) => {
    const left = daysBetween(today, due);
    const short = formatConsoleDate(due, today).replaceAll(" ", "\u00a0");
    put(due, text, href, left < 0 ? `was due ${short}` : left === 0 ? "due today" : left === 1 ? "due tomorrow" : `by ${short}`, left < 0);
  };

  /* The next payment. What is late is one line, however much of it there is. On the day itself nobody wants to hear of a later one. */
  const [next] = money.toPay;
  if (money.late.count > 1) put(next!.due!, `${money.late.count} payments are late`, moneyPage, `${money.late.amount} together`, true);
  else if (next?.due && (days !== 0 || next.due <= today)) on(next.due, capital(`${next.amount} for ${next.cost}`), costPage(wedding, next.costId));
  // Until the wedding Money asks for the day. After it, that they are still open is what counts.
  else if (next && days !== null && days < 0) put(SOME_DAY, money.undated.count > 1 ? `${money.undated.count} payments are still open` : capital(`${next.amount} for ${next.cost}`), money.undated.count > 1 ? moneyPage : costPage(wedding, next.costId), money.undated.count > 1 ? `${money.undated.amount} together` : "no date yet");

  if (before) {
    /* The people, and what the venue has to hear about them. */
    const replies = guests.replyBy ?? (day ? addDays(day, -FOUR_WEEKS) : null);
    const invite = replies ? addDays(replies, -FOUR_WEEKS) : SOME_DAY;
    if (guests.making) put(invite, "Finish your guest list", guestsPage, `${guests.most} for dinner so far`);
    else if (any(guests.notInvited)) put(invite, `Invitation not sent yet to ${who(guests.notInvited)}`, guestsPage);
    if (any(guests.waiting)) {
      const text = `No reply yet from ${who(guests.waiting)}`;
      if (guests.replyBy) on(guests.replyBy, text, guestsPage);
      else put(replies ?? SOME_DAY, text, guestsPage);
    }
    const place = f.place || "your venue";
    if (venue.needs === "changes") put(today, `Tell ${place} what has changed`, guestsPage);
    if (venue.needs === "number") on(venue.by!, `Give ${place} your final number`, guestsPage);

    /* Where a wedding begins. */
    if (day === null && may.setDate) put("", "Set the date", weddingUrl(wedding, WEDDING_DATE_PAGE));
    if (!guests.listed) put(SOME_DAY, "Add your guests", guestsPage);
    if (!money.begun) put(SOME_DAY, "Set your budget", moneyPage);
  }

  /* A chair for everybody: once they have begun with it, once everybody has answered, and when the day is near. */
  const { standing, begun } = seating;
  if (any(standing) && (before || days === 0) && (begun || guests.allIn || (days !== null && days <= FOUR_WEEKS)))
    put(day ? addDays(day, -7) : SOME_DAY, `${who(standing)} still ${standing.only ? "needs" : "need"} a chair`, weddingUrl(wedding, WEDDING_SEATING_APP_PATH));

  return steps
    .sort((a, b) => (a.by < b.by ? -1 : a.by > b.by ? 1 : 0))
    .slice(0, MOST)
    .map(({ text, when, late, href }) => ({ text, when, late, href }));
}
const costPage = (wedding: WeddingRef, id: string) => weddingUrl(wedding, `${WEDDING_MONEY_APP_PATH}?cost=${encodeURIComponent(id)}`);

/** What stands there instead of steps. It never says more than the tools do. */
export function calmOf({ today, day, guests, seating, money }: WeddingFigures): string {
  const days = day === null ? null : daysBetween(today, day);
  if (days !== null && days < 0) return "Nothing left to do but enjoy it.";
  if (days === 0) return "Enjoy the day.";
  const answered = guests.listed > 0 && !any(guests.waiting) && !any(guests.notInvited);
  const done = [answered && "everybody has replied", answered && seating.begun && !any(seating.standing) && "everybody has a chair", money.allPaid && "everything is paid"].filter((x) => x !== false);
  return done.length ? `${capital([done.slice(0, -1).join(", "), done.at(-1)].filter(Boolean).join(" and "))}.` : "Nothing to do right now.";
}

export const homeWedding = (f: WeddingFigures, { id, name }: Readonly<{ id: string; name: string }>, may: HomeMay): HomeWedding => ({
  projectId: id, projectName: name, countdown: countdownOf(f), steps: stepsOf(f, { id, name }, may), calm: calmOf(f),
});
