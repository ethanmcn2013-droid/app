import "server-only";
import { isDemoMode } from "@/lib/access-mode";
import { withMoment, type Moment } from "@/lib/invoices/fixtures";
import type { Invoice } from "@/lib/invoices/model";
import { getInvoiceByToken } from "@/server/invoices/store";

const MOMENTS = new Set<Moment>(["due", "transfer", "overdue", "paid"]);
const METHODS = new Set(["card", "apple", "google"]);

/**
 * The invoice behind a hosted link. In demo and review only, `?moment=` shows
 * the prototype's due, transfer, overdue and paid moments on the unpaid
 * fixture; production ignores it and serves the stored state.
 */
export async function loadInvoice(token: string, search: Record<string, string | string[] | undefined>): Promise<{ invoice: Invoice; moment: Moment; demo: boolean } | null> {
  const inv = await getInvoiceByToken(token);
  if (!inv) return null;
  const demo = isDemoMode();
  const m = typeof search.moment === "string" && MOMENTS.has(search.moment as Moment) ? (search.moment as Moment) : "due";
  const method = typeof search.method === "string" && METHODS.has(search.method) ? (search.method as "card" | "apple" | "google") : "card";
  if (!demo || inv.paid) return { invoice: inv, moment: inv.paid ? "paid" : inv.transfer ? "transfer" : "due", demo };
  return { invoice: withMoment(inv, m, method), moment: m, demo };
}
