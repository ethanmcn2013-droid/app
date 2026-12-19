import "server-only";
import type Stripe from "stripe";
import { addDays, describe, dlong, todayInDublin, totals, vatTreatmentFor, type InvoiceLine, type Party, type Payment } from "@/lib/invoices/model";
import { opLog } from "@/server/operational-log";
import { findByStripeCreditNote, findByStripeInvoice, invoicesEnabled, issueInvoice, markPaid } from "./store";
import { sendInvoiceEmail } from "./send";

/**
 * Builds invoices from the Stripe events the app's webhook already receives.
 *
 *   invoice.finalized   issue the invoice (due, or paid if already settled)
 *   invoice.paid        issue it if missing, then settle it and send the receipt
 *   credit_note.created issue the credit note against the original invoice
 *
 * Our arithmetic is the authority: prices exclude VAT and VAT is 23% of the
 * subtotal. If Stripe's charged total disagrees with ours, nothing is issued
 * and billing is told, because a wrong tax document is worse than a late one.
 * Every write is idempotent on the Stripe id, so a redelivered event is a no-op.
 */

const DAY = (unix: number) => todayInDublin(new Date(unix * 1000));
const PAYMENT_TERMS_DAYS = 14;

/** The fields we read, typed loosely so a provider type rename cannot change behaviour silently. */
type LooseInvoice = {
  id: string;
  status?: string | null;
  created: number;
  due_date?: number | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_address?: { line1?: string | null; line2?: string | null; city?: string | null; postal_code?: string | null; state?: string | null; country?: string | null } | null;
  customer_tax_ids?: Array<{ type: string; value: string | null }> | null;
  subtotal?: number;
  total?: number;
  amount_paid?: number;
  status_transitions?: { paid_at?: number | null } | null;
  parent?: { subscription_details?: { metadata?: Record<string, string> | null } | null } | null;
  metadata?: Record<string, string> | null;
  lines?: { data: Array<{ description?: string | null; quantity?: number | null; amount: number; period?: { start: number; end: number } | null }>; has_more?: boolean };
};

const COUNTRY_NAMES: Record<string, string> = { IE: "Ireland", GB: "United Kingdom", FR: "France", DE: "Germany", ES: "Spain", IT: "Italy", NL: "Netherlands", BE: "Belgium", PT: "Portugal" };

export function buyerFromStripe(inv: LooseInvoice): Party {
  const a = inv.customer_address ?? {};
  const country = (a.country ?? "").toUpperCase() || null;
  const addr = [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(" "), country ? COUNTRY_NAMES[country] ?? country : null]
    .map((s) => (s ?? "").trim()).filter(Boolean);
  const vat = inv.customer_tax_ids?.find((t) => t.type === "eu_vat" && t.value)?.value ?? null;
  const name = (inv.customer_name ?? "").trim() || (inv.customer_email ?? "Customer");
  return { name, addr, vat, email: inv.customer_email ?? "", contact: name.split(/\s+/)[0], country };
}

/** Provider lines in, our lines out: integer cents, quantity times unit, the supply period as dates in Ireland. */
export function linesFromStripe(inv: LooseInvoice): InvoiceLine[] {
  if (!inv.lines || inv.lines.has_more) throw new Error("The full invoice is required to issue it.");
  return inv.lines.data.filter((l) => l.amount !== 0).map((l) => {
    const qty = l.quantity && l.quantity > 0 && l.amount % l.quantity === 0 ? l.quantity : 1;
    const from = l.period ? DAY(l.period.start) : DAY(inv.created);
    // Stripe's period end is the first instant of the next period.
    const to = l.period ? addDays(DAY(l.period.end), -1) : from;
    return { name: (l.description ?? "Signal Studio").replace(/^\d+ × /, "").replace(/ \(at .*\)$/, ""), qty, unitCents: l.amount / qty, from, to: to < from ? from : to };
  });
}

async function paymentOf(provider: Stripe, inv: LooseInvoice): Promise<Payment> {
  const on = DAY(inv.status_transitions?.paid_at ?? inv.created);
  try {
    const full = (await provider.invoices.retrieve(inv.id, { expand: ["payments.data.payment.charge"] })) as unknown as {
      payments?: { data?: Array<{ payment?: { charge?: { payment_method_details?: { type?: string; card?: { brand?: string; last4?: string } } } | string } }> };
    };
    const charge = full.payments?.data?.[0]?.payment?.charge;
    const pm = typeof charge === "object" ? charge?.payment_method_details : undefined;
    if (pm?.type === "card" && pm.card?.last4) {
      const brand = (pm.card.brand ?? "card").replace(/^\w/, (c) => c.toUpperCase()).replace(/^Amex$/, "American Express");
      return { on, by: `${brand} ending ${pm.card.last4}`, how: "card" };
    }
    if (pm?.type === "sepa_debit") return { on, by: "SEPA Direct Debit", how: "debit" };
  } catch {
    // The receipt still goes out; the method is described generally.
  }
  return { on, by: "Card", how: "card" };
}

function ownerOf(inv: LooseInvoice) {
  const md = inv.parent?.subscription_details?.metadata ?? inv.metadata ?? {};
  return { userId: md.userId ?? null, workspaceId: md.workspaceId && md.workspaceId !== "*" ? md.workspaceId : null };
}

async function issueFromStripeInvoice(provider: Stripe, inv: LooseInvoice, settle: boolean) {
  const existing = await findByStripeInvoice(inv.id);
  if (existing) {
    if (settle && !existing.invoice.paid) {
      const paid = await markPaid(existing.id, await paymentOf(provider, inv));
      if (paid) await sendInvoiceEmail(paid);
    }
    return;
  }
  const lines = linesFromStripe(inv);
  if (!lines.length) return; // nothing billed, nothing to issue
  const buyer = buyerFromStripe(inv);
  const vat = vatTreatmentFor(buyer);
  const from = lines.map((l) => l.from!).sort()[0], to = lines.map((l) => l.to!).sort().at(-1)!;
  const issued = DAY(inv.created);
  const t = totals({ lines, from, to, vat, paid: null });
  if (typeof inv.total === "number" && inv.total !== t.total) {
    opLog("warn", "billing", "Invoice not issued: provider total differs from ours", { provider: inv.total, ours: t.total, retryRequired: false });
    return;
  }
  const paidNow = settle || (inv.amount_paid ?? 0) >= t.total;
  const issuedInv = await issueInvoice({
    kind: "invoice", ...ownerOf(inv), stripeInvoiceId: inv.id, issued, from, to,
    due: paidNow ? null : inv.due_date ? DAY(inv.due_date) : addDays(issued, PAYMENT_TERMS_DAYS),
    buyer, lines, vat, words: describe({ kind: "invoice", buyer, from, to, lines }),
    paid: paidNow ? await paymentOf(provider, inv) : null,
  });
  await sendInvoiceEmail(issuedInv);
}

type LooseCreditNote = { id: string; created: number; invoice: string | { id: string }; reason?: string | null; memo?: string | null; total: number; lines: { data: Array<{ description?: string | null; quantity?: number | null; amount: number }> } };

async function issueCreditNote(cn: LooseCreditNote) {
  if (await findByStripeCreditNote(cn.id)) return;
  const invoiceId = typeof cn.invoice === "string" ? cn.invoice : cn.invoice.id;
  const original = await findByStripeInvoice(invoiceId);
  if (!original) throw new Error("The original invoice is not issued yet.");
  const o = original.invoice;
  const issued = DAY(cn.created);
  const lines: InvoiceLine[] = cn.lines.data.filter((l) => l.amount !== 0).map((l) => {
    const qty = l.quantity && l.quantity > 0 && l.amount % l.quantity === 0 ? l.quantity : 1;
    return { name: (l.description ?? o.lines[0]?.name ?? "Signal Studio").replace(/^\d+ × /, ""), qty: -qty, unitCents: l.amount / qty };
  });
  const reason = cn.memo?.trim() || `${o.number} of ${dlong(o.issued)} was refunded in part.`;
  const t = totals({ lines, from: o.from, to: o.to, vat: o.vat, paid: null });
  if (-t.total !== cn.total) {
    opLog("warn", "billing", "Credit note not issued: provider total differs from ours", { provider: cn.total, ours: -t.total, retryRequired: false });
    return;
  }
  const refundTo = o.paid?.by ?? "the original card";
  const credit = await issueInvoice({
    kind: "credit_note", workspaceId: null, userId: null, stripeCreditNoteId: cn.id, creditsInvoiceId: original.id,
    ref: { number: o.number, on: o.issued, totalCents: totals(o).total }, reason, issued, from: o.from, to: o.to, due: null,
    buyer: o.buyer, lines, vat: o.vat, words: describe({ kind: "credit_note", buyer: o.buyer, from: o.from, to: o.to, lines, reason, refNumber: o.number }),
    paid: { on: issued, by: refundTo, how: "card" },
  });
  await sendInvoiceEmail(credit);
}

/** Called from the Stripe webhook after the entitlement lifecycle, only when invoices are enabled. */
export async function recordInvoiceEvent(event: Stripe.Event, provider: Stripe): Promise<void> {
  if (!invoicesEnabled()) return;
  switch (event.type) {
    case "invoice.finalized":
      await issueFromStripeInvoice(provider, event.data.object as unknown as LooseInvoice, false);
      break;
    case "invoice.paid":
      await issueFromStripeInvoice(provider, event.data.object as unknown as LooseInvoice, true);
      break;
    case "credit_note.created":
      await issueCreditNote(event.data.object as unknown as LooseCreditNote);
      break;
  }
}
