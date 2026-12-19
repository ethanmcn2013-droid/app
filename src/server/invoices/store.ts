import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { invoices } from "@/server/db/schema";
import { isDemoMode } from "@/lib/access-mode";
import { APP_ORIGIN } from "@/lib/product-urls";
import { DEMO_TOKENS, demoInvoices, type DemoCase } from "@/lib/invoices/fixtures";
import { formatNumber, SERIES_FOR, statusOf, totals, type Invoice, type InvoiceKind, type InvoiceLine, type Party, type Payment, type Seller, type Series, type VatTreatment } from "@/lib/invoices/model";
import { currentSeller } from "@/lib/invoices/seller";

/**
 * Invoice records. Demo and review never touch the database: they serve the
 * prototype's six fixtures. Production writes are behind
 * SIGNAL_INVOICES_ENABLED, default off, until migration 0050 is applied.
 */
export const invoicesEnabled = () => process.env.SIGNAL_INVOICES_ENABLED === "1";

type Row = typeof invoices.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** 120 random bits, in an unambiguous alphabet, grouped for reading aloud. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function newToken(): string {
  const bytes = randomBytes(15);
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  return out.match(/.{4}/g)!.join("-");
}
const TOKEN_SHAPE = /^(?:[0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/;

export const invoiceLink = (token: string) => `${APP_ORIGIN}/i/${token}`;

export function rowToInvoice(r: Row): Invoice {
  const words = JSON.parse(r.wordsJson) as { lead: string; intro: string; forWhat: string; ref?: Invoice["ref"] };
  return {
    kind: r.kind,
    number: r.number,
    token: r.token,
    issued: r.issuedOn,
    from: r.periodStart,
    to: r.periodEnd,
    due: r.dueOn,
    buyer: JSON.parse(r.buyerJson) as Party,
    lines: JSON.parse(r.linesJson) as InvoiceLine[],
    vat: r.vatTreatment,
    lead: words.lead,
    intro: words.intro,
    forWhat: words.forWhat,
    paid: r.paidOn && r.paidBy && r.paidHow ? { on: r.paidOn, by: r.paidBy, how: r.paidHow } : null,
    receipt: r.receiptNumber,
    transfer: r.status === "transfer_on_its_way" && r.transferToldOn && r.transferExpectedOn ? { told: r.transferToldOn, expected: r.transferExpectedOn } : null,
    ref: words.ref ?? null,
    reason: r.reason,
    test: r.test === 1,
    seller: JSON.parse(r.sellerJson) as Seller,
    link: invoiceLink(r.token),
  };
}

function demoCase(token: string): DemoCase | null {
  return DEMO_TOKENS[token] ?? null;
}

export async function getInvoiceByToken(token: string): Promise<Invoice | null> {
  if (isDemoMode()) {
    const c = demoCase(token);
    return c ? demoInvoices(APP_ORIGIN, currentSeller())[c] : null;
  }
  if (!invoicesEnabled() || !TOKEN_SHAPE.test(token)) return null;
  // isolation-ok: the hosted invoice link is a capability URL. The unguessable
  // token (shape-checked above) is the grant, as with share links; no session.
  const [row] = await db.select().from(invoices).where(eq(invoices.token, token)).limit(1);
  return row ? rowToInvoice(row) : null;
}

export type { InvoiceListItem } from "@/lib/invoices/model";
import type { InvoiceListItem } from "@/lib/invoices/model";

export async function listInvoicesForWorkspace(workspaceId: string, today: string): Promise<InvoiceListItem[]> {
  const toItem = (inv: Invoice): InvoiceListItem => {
    const status = statusOf(inv);
    return { number: inv.number, kind: inv.kind, issued: inv.issued, totalCents: totals(inv).total, status, overdue: status === "due" && !!inv.due && inv.due < today, test: inv.test, link: inv.link, token: inv.token };
  };
  if (isDemoMode()) {
    const all = demoInvoices(APP_ORIGIN, currentSeller());
    return [all.group, all.extra, all.credit, all.pro, all.reverse, all.venues].map(toItem);
  }
  if (!invoicesEnabled()) return [];
  const rows = await db.select().from(invoices).where(eq(invoices.workspaceId, workspaceId)).orderBy(desc(invoices.issuedOn), desc(invoices.createdAt)).limit(100);
  return rows.map((r) => toItem(rowToInvoice(r)));
}

/** Gapless: the next value is allocated in the same transaction as the document. */
async function allocate(tx: Tx, series: Series, test: boolean): Promise<string> {
  const key = test ? `${series}:test` : series;
  const res = await tx.run(sql`INSERT INTO invoice_sequences (series, last_value) VALUES (${key}, 1)
    ON CONFLICT(series) DO UPDATE SET last_value = last_value + 1 RETURNING last_value`);
  const n = Number((res.rows[0] as unknown as { last_value: number }).last_value);
  return formatNumber(series, n);
}

export type IssueInput = {
  kind: InvoiceKind;
  workspaceId: string | null;
  userId: string | null;
  stripeInvoiceId?: string | null;
  stripeCreditNoteId?: string | null;
  creditsInvoiceId?: string | null;
  ref?: Invoice["ref"];
  reason?: string | null;
  issued: string;
  from: string;
  to: string;
  due: string | null;
  buyer: Party;
  lines: InvoiceLine[];
  vat: VatTreatment;
  words: { lead: string; intro: string; forWhat: string };
  paid?: Payment | null;
};

/** Issue a document: number it, snapshot the seller, store the totals as issued. */
export async function issueInvoice(input: IssueInput): Promise<Invoice> {
  const seller = currentSeller();
  const test = seller.placeholder;
  const t = totals({ lines: input.lines, from: input.from, to: input.to, vat: input.vat, paid: input.paid ?? null });
  const token = newToken();
  const row = await db.transaction(async (tx) => {
    const number = await allocate(tx, SERIES_FOR[input.kind], test);
    const receipt = input.paid && input.kind === "invoice" ? await allocate(tx, "RC", test) : null;
    const values: typeof invoices.$inferInsert = {
      id: randomUUID(), kind: input.kind, number, test: test ? 1 : 0, token,
      workspaceId: input.workspaceId, userId: input.userId,
      stripeInvoiceId: input.stripeInvoiceId ?? null, stripeCreditNoteId: input.stripeCreditNoteId ?? null,
      creditsInvoiceId: input.creditsInvoiceId ?? null, reason: input.reason ?? null,
      issuedOn: input.issued, periodStart: input.from, periodEnd: input.to, dueOn: input.due,
      vatTreatment: input.vat, vatRatePercent: t.rate, subtotalCents: t.sub, vatCents: t.vat, totalCents: t.total,
      status: input.kind === "credit_note" ? "refunded" : input.paid ? "paid" : "due",
      buyerJson: JSON.stringify(input.buyer), linesJson: JSON.stringify(input.lines), sellerJson: JSON.stringify(seller),
      wordsJson: JSON.stringify({ ...input.words, ref: input.ref ?? null }),
      paidOn: input.paid?.on ?? null, paidBy: input.paid?.by ?? null, paidHow: input.paid?.how ?? null, receiptNumber: receipt,
      createdAt: Date.now(),
    };
    await tx.insert(invoices).values(values);
    return values;
  });
  return rowToInvoice(row as Row);
}

export async function findByStripeInvoice(stripeInvoiceId: string): Promise<{ id: string; invoice: Invoice } | null> {
  // isolation-ok: Stripe webhook path only (from-stripe.ts). The provider id
  // arrives in a signature-verified event and keys exactly one document.
  const [row] = await db.select().from(invoices).where(eq(invoices.stripeInvoiceId, stripeInvoiceId)).limit(1);
  return row ? { id: row.id, invoice: rowToInvoice(row) } : null;
}
export async function findByStripeCreditNote(id: string): Promise<boolean> {
  // isolation-ok: Stripe webhook idempotency check on a provider-keyed id;
  // returns a boolean and projects no document content.
  const [row] = await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.stripeCreditNoteId, id)).limit(1);
  return Boolean(row);
}

/** Settle an invoice once; a second call is a no-op. Returns the paid copy, or null if it was already settled. */
export async function markPaid(id: string, payment: Payment): Promise<Invoice | null> {
  return db.transaction(async (tx) => {
    // isolation-ok: settles the row findByStripeInvoice resolved from a
    // verified webhook in the same flow; no user-supplied id reaches here.
    const [row] = await tx.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    if (!row || row.status === "paid" || row.kind !== "invoice") return null;
    const receipt = await allocate(tx, "RC", row.test === 1);
    await tx.update(invoices).set({ status: "paid", paidOn: payment.on, paidBy: payment.by, paidHow: payment.how, receiptNumber: receipt }).where(eq(invoices.id, id));
    return rowToInvoice({ ...row, status: "paid", paidOn: payment.on, paidBy: payment.by, paidHow: payment.how, receiptNumber: receipt });
  });
}

/** The buyer says a bank transfer is on its way. Reminders stop until it lands. */
export async function markTransferTold(token: string, told: string, expected: string): Promise<Invoice | null> {
  if (isDemoMode() || !invoicesEnabled() || !TOKEN_SHAPE.test(token)) return null;
  // isolation-ok: capability-token read for the buyer on the hosted invoice
  // link; the shape-checked token is the grant.
  const [row] = await db.select().from(invoices).where(and(eq(invoices.token, token), eq(invoices.status, "due"))).limit(1);
  if (!row) return null;
  await db.update(invoices).set({ status: "transfer_on_its_way", transferToldOn: told, transferExpectedOn: expected }).where(eq(invoices.id, row.id));
  return rowToInvoice({ ...row, status: "transfer_on_its_way", transferToldOn: told, transferExpectedOn: expected });
}

/** "Not sent yet": the transfer note is withdrawn and the invoice is due again. */
export async function clearTransferTold(token: string): Promise<boolean> {
  if (isDemoMode() || !invoicesEnabled() || !TOKEN_SHAPE.test(token)) return false;
  await db.update(invoices).set({ status: "due", transferToldOn: null, transferExpectedOn: null }).where(and(eq(invoices.token, token), eq(invoices.status, "transfer_on_its_way")));
  return true;
}

/** The provider invoice behind a hosted link, for the pay redirect. */
export async function stripeInvoiceIdForToken(token: string): Promise<string | null> {
  if (isDemoMode() || !invoicesEnabled() || !TOKEN_SHAPE.test(token)) return null;
  // isolation-ok: capability-token read for the hosted pay redirect; projects
  // only the provider invoice id.
  const [row] = await db.select({ id: invoices.stripeInvoiceId }).from(invoices).where(and(eq(invoices.token, token), eq(invoices.status, "due"))).limit(1);
  return row?.id ?? null;
}

export async function dueInvoices(): Promise<Array<{ id: string; remindersSent: number; personalFlagged: boolean; invoice: Invoice }>> {
  // isolation-ok: reminder cron (api/cron/invoice-reminders) scans every due
  // document by design; results go to the billing mailer, never to a user.
  const rows = await db.select().from(invoices).where(eq(invoices.status, "due")).limit(500);
  return rows.map((r) => ({ id: r.id, remindersSent: r.remindersSent, personalFlagged: r.personalFlaggedAt !== null, invoice: rowToInvoice(r) }));
}
export async function recordReminder(id: string, step: "first" | "second" | "personal"): Promise<void> {
  if (step === "personal") await db.update(invoices).set({ personalFlaggedAt: Date.now() }).where(eq(invoices.id, id));
  else await db.update(invoices).set({ remindersSent: sql`${invoices.remindersSent} + 1` }).where(eq(invoices.id, id));
}
