/**
 * Payment reminders on the Calendar (19 Dec 2026, the Money brief's
 * "reminders are Calendar entries"). Not a reminder system and not a table:
 * each unpaid payment with a due date is drawn on its day as a read-only
 * entry, derived from the payments themselves, and opens its cost in Money.
 */
import { WEDDING_MONEY_APP_PATH } from "@/lib/product-urls";
import { formatMoney, type ProjectCurrency } from "@/lib/money";
import { paymentLabel } from "./budget";

export type CalendarPayment = Readonly<{
  id: string;
  /** `YYYY-MM-DD`, the day it is due. */
  date: string;
  /** "Venue hire, deposit" */
  title: string;
  /** "€4,000" */
  amount: string;
  /** The cost line in Money. */
  href: string;
}>;

export type CalendarPaymentInput = Readonly<{ id: string; costId: string; cost: string; label: string; amount: number; due: string | null; paid: string | null }>;

/** Unpaid, dated payments, soonest first, as Calendar entries. */
export function calendarPayments(workspaceId: string, currency: ProjectCurrency, payments: readonly CalendarPaymentInput[]): CalendarPayment[] {
  const money = formatMoney(currency);
  return payments
    .filter((p) => !p.paid && typeof p.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.due))
    .map((p) => ({
      id: p.id,
      date: p.due!,
      title: `${p.cost}, ${paymentLabel(p.label).toLowerCase()}`,
      amount: money(p.amount),
      href: `${WEDDING_MONEY_APP_PATH}?${new URLSearchParams({ workspaceId, cost: p.costId }).toString()}`,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
