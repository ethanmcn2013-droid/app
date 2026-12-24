import "server-only";

import { WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH } from "@/lib/product-urls";
import { authorizeStoredProject } from "@/server/actions/project-authz";
import type { db } from "@/server/db";
import { readFiguresWith, type Some, type WeddingFigures } from "./figures";

/**
 * What a wedding has on the Calendar without being a task: its own three days
 * (the wedding, the day replies are due, the day the venue needs the number),
 * and each payment that isn't paid, on the day it is due, with the sum and the
 * name it has in Money today. Never stored, so there is nothing to keep in
 * step: a payment that is paid is gone from here, and so is the day for the
 * replies once everybody has replied.
 *
 * Read-only. Membership is proved first (the `open` capability, as the Calendar
 * itself needs), and only then is anything read. A stranger, a malformed id and
 * a project that is no wedding all get an empty list, so the answer never says
 * whether a project exists.
 */
export type CalendarEntry = Readonly<{
  id: string;
  kind: "wedding" | "replies" | "numbers" | "payment";
  /** `YYYY-MM-DD`: the day itself, or the day it is due. */
  date: string;
  /** "Your wedding", "Photography, second payment" */
  title: string;
  /** What stands at the end of it: the venue, or "€450", "about €450", "€86.50". */
  aside: string;
  /** Where a press leads: a page on the wedding, for `WeddingLink`. */
  page: string;
}>;

const some = ({ dinner, evening }: Some) => dinner + evening > 0;

/** The wedding's own days. What was due before it is of no use from that day on. */
function ownDays({ today, day, place, guests, venue }: WeddingFigures): CalendarEntry[] {
  const on = (kind: "wedding" | "replies" | "numbers", date: string, title: string, aside = ""): CalendarEntry => ({ id: kind, kind, date, title, aside, page: WEDDING_GUESTS_APP_PATH });
  const before = day === null || today < day;
  const everybody = guests.listed > 0 && !some(guests.waiting) && !some(guests.notInvited);
  const who = place ? `${place[0]!.toUpperCase()}${place.slice(1)}` : "Your venue";
  return [
    ...(day ? [on("wedding", day, "Your wedding", place)] : []),
    ...(before && guests.replyBy && !everybody ? [on("replies", guests.replyBy, "Replies due")] : []),
    ...(before && venue.by && !venue.knows ? [on("numbers", venue.by, `${who} needs your numbers`)] : []),
  ];
}

const payments = ({ money }: WeddingFigures): CalendarEntry[] =>
  money.toPay.flatMap(({ id, costId, cost, label, amount, due }) =>
    due ? [{ id, kind: "payment", date: due, title: `${cost}, ${label[0]!.toLowerCase()}${label.slice(1)}`, aside: amount, page: `${WEDDING_MONEY_APP_PATH}?cost=${encodeURIComponent(costId)}` }] : []);

/** The days first, so on a day that has both they stand on top. */
export const calendarEntries = (figures: WeddingFigures): CalendarEntry[] => [...ownDays(figures), ...payments(figures)];

export async function readCalendarEntriesWith(database: typeof db, actorUserId: string, projectId: string, now?: number): Promise<CalendarEntry[]> {
  const grant = await authorizeStoredProject({ storedProjectId: projectId, capability: "open", actorUserId, archivePolicy: "defer", executor: database });
  const figures = grant.ok ? await readFiguresWith(database, grant.projectId, actorUserId, now) : null;
  return figures ? calendarEntries(figures) : [];
}
