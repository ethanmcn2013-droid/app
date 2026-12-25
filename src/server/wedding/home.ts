import { addDays, daysBetween } from "@/lib/projects/project-console";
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
  /** "€450 for Photography". It ends with a comma where one belongs before what is added. */
  text: string;
  /** "by 24 July", or "" when there is nothing to add. */
  when: string;
  /** Its day has gone. */
  late: boolean;
  href: string;
}>;
export type HomeWedding = Readonly<{
  projectId: string;
  projectName: string;
  /** "2027-03-13", or null without one. */
  day: string | null;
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
const any = ({ dinner, evening }: Some) => dinner + evening > 0;
/** As the headings in Guests count: "10 for dinner, 2 more for the evening". */
const counted = ({ dinner, evening }: Some) => !dinner ? `${evening} for the evening` : `${dinner} for dinner${evening ? `, ${evening} more for the evening` : ""}`;
/** "No reply yet: 10 for dinner". One person has a name. */
const said = (heading: string, of: Some, one: string) => of.only ? `${heading} ${one} ${of.only}` : `${heading}: ${counted(of)}`;

/** About eleven months. A day that is nearer is this one's and needs no year. */
const ELEVEN_MONTHS = 335;
const LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
/** "22 January" as the tools write it, and with its year once that isn't plain. Never broken in two. */
const dayText = (iso: string, today: string) => `${LONG.format(new Date(`${iso}T00:00:00Z`))}${Math.abs(daysBetween(today, iso)) > ELEVEN_MONTHS ? ` ${iso.slice(0, 4)}` : ""}`.replaceAll(" ", "\u00a0");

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
    const day = dayText(due, today);
    put(due, text, href, left < 0 ? `was due ${day}` : left === 0 ? "due today" : left === 1 ? "due tomorrow" : `by ${day}`, left < 0);
  };

  /* The next payment. What is late is one line, however much of it there is. On the day itself nobody wants to hear of a later one. */
  const [next] = money.toPay;
  if (money.late.count > 1) put(next!.due!, `${money.late.count} payments are late,`, moneyPage, `${money.late.amount} together`, true);
  else if (next?.due && (days !== 0 || next.due <= today)) on(next.due, capital(`${next.amount} for ${next.cost}`), costPage(wedding, next.costId));
  // Until the wedding Money asks for the day. After it, that they are still open is what counts.
  else if (next && days !== null && days < 0) put(SOME_DAY, money.undated.count > 1 ? `${money.undated.count} payments are still open,` : capital(`${next.amount} for ${next.cost},`), money.undated.count > 1 ? moneyPage : costPage(wedding, next.costId), money.undated.count > 1 ? `${money.undated.amount} together` : "no date yet");

  if (before) {
    /* The people, and what the venue has to hear about them. */
    const replies = guests.replyBy ?? (day ? addDays(day, -FOUR_WEEKS) : null);
    const invite = replies ? addDays(replies, -FOUR_WEEKS) : SOME_DAY;
    if (guests.making) put(invite, "Finish your guest list,", guestsPage, `${guests.most} for dinner so far`);
    else if (any(guests.notInvited)) put(invite, said("Invitation not sent yet", guests.notInvited, "to"), guestsPage);
    if (any(guests.waiting)) {
      const text = said("No reply yet", guests.waiting, "from");
      if (guests.replyBy) on(guests.replyBy, `${text},`, guestsPage);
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
    put(day ? addDays(day, -7) : SOME_DAY, standing.only ? `${standing.only} still to seat` : `${standing.dinner + standing.evening} to seat`, weddingUrl(wedding, WEDDING_SEATING_APP_PATH));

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
  const done = [answered && "everybody has replied", answered && seating.begun && !any(seating.standing) && "everybody has a seat", money.allPaid && "everything is paid"].filter((x) => x !== false);
  return done.length ? `${capital([done.slice(0, -1).join(", "), done.at(-1)].filter(Boolean).join(" and "))}.` : "Nothing to do right now.";
}

export const homeWedding = (f: WeddingFigures, { id, name }: Readonly<{ id: string; name: string }>, may: HomeMay): HomeWedding => ({
  projectId: id, projectName: name, day: f.day, countdown: countdownOf(f), steps: stepsOf(f, { id, name }, may), calm: calmOf(f),
});
