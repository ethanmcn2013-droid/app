import "server-only";
import { sendEmail } from "@/server/email";
import { APP_ORIGIN } from "@/lib/product-urls";
import { mailCopy, mailDoc, mailText } from "@/lib/invoices/email";
import type { Invoice } from "@/lib/invoices/model";
import { opLog, redactEmail } from "@/server/operational-log";

/**
 * Sends one invoice email (invoice, reminder, transfer, receipt or credit
 * note) through the app's existing Resend sender, HTML and plain text.
 * Without RESEND_API_KEY the shared sender skips the send, as it does for
 * every other email.
 */
export async function sendInvoiceEmail(inv: Invoice): Promise<boolean> {
  const m = mailCopy(inv);
  const res = await sendEmail({
    to: inv.buyer.email,
    subject: m.subject.replace(/\u00a0/g, " "),
    html: mailDoc(inv, { img: `${APP_ORIGIN}/email/` }),
    text: mailText(inv),
  });
  if (!res.ok) opLog("warn", "billing", "Invoice email not sent", { kind: m.kind, recipient: redactEmail(inv.buyer.email) });
  return res.ok;
}
