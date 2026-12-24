import "server-only";

import { WEDDING_MONEY_APP_PATH } from "@/lib/product-urls";
import { authorizeStoredProject } from "@/server/actions/project-authz";
import type { db } from "@/server/db";
import { readFiguresWith, type WeddingFigures } from "./figures";

/**
 * A wedding's payments on the Calendar: each one that isn't paid, on the day it
 * is due, with the sum and the name it has in Money today. Never stored, so
 * there is nothing to keep in step: a payment that is paid is gone from here.
 *
 * Read-only. Membership is proved first (the `open` capability, as the Calendar
 * itself needs), and only then is anything read. A stranger, a malformed id and
 * a project that is no wedding all get an empty list, so the answer never says
 * whether a project exists.
 */
export type CalendarPayment = Readonly<{
  id: string;
  /** `YYYY-MM-DD`, the day it is due. */
  date: string;
  /** "Photography, second payment" */
  title: string;
  /** "€450", "about €450", "€86.50" */
  amount: string;
  /** Its cost in Money: a page on the wedding, for `WeddingLink`. */
  page: string;
}>;

export const calendarPayments = ({ money }: Pick<WeddingFigures, "money">): CalendarPayment[] =>
  money.toPay.flatMap(({ id, costId, cost, label, amount, due }) =>
    due ? [{ id, date: due, title: `${cost}, ${label[0]!.toLowerCase()}${label.slice(1)}`, amount, page: `${WEDDING_MONEY_APP_PATH}?cost=${encodeURIComponent(costId)}` }] : []);

export async function readCalendarPaymentsWith(database: typeof db, actorUserId: string, projectId: string, now?: number): Promise<CalendarPayment[]> {
  const grant = await authorizeStoredProject({ storedProjectId: projectId, capability: "open", actorUserId, archivePolicy: "defer", executor: database });
  const figures = grant.ok ? await readFiguresWith(database, grant.projectId, actorUserId, now) : null;
  return figures ? calendarPayments(figures) : [];
}
