import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/access-mode";
import { daysBetween, nextReminder, todayInDublin } from "@/lib/invoices/model";
import { dueInvoices, invoicesEnabled, recordReminder } from "@/server/invoices/store";
import { sendInvoiceEmail } from "@/server/invoices/send";
import { opLog } from "@/server/operational-log";

/**
 * The overdue policy, once a day (DECISIONS.md, 3). Three days after the due
 * date one reminder; ten days after the second and last automatic one;
 * thirty days after, billing is told so a person writes. No fees, no locks,
 * and nothing while a transfer is marked as on its way.
 *
 *   curl -X POST $APP/api/cron/invoice-reminders -H "Authorization: Bearer $CRON_SECRET"
 *
 * Not yet scheduled in vercel.json: that is a deploy decision.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (isDemoMode() || !invoicesEnabled()) return NextResponse.json({ ok: true, skipped: true });
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ ok: false, error: "cron-secret-not-configured" }, { status: 500 });
  const a = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const today = todayInDublin();
  let reminders = 0, personal = 0;
  for (const row of await dueInvoices()) {
    const step = nextReminder({ status: "due", due: row.invoice.due, remindersSent: row.remindersSent, personalFlagged: row.personalFlagged, today });
    if (!step) continue;
    if (step === "personal") {
      opLog("warn", "billing", "Invoice 30 days overdue: a person from billing writes", { invoice: row.invoice.number, test: row.invoice.test });
      await recordReminder(row.id, step);
      personal++;
      continue;
    }
    const overdue = { ...row.invoice, overdue: { on: today, days: daysBetween(row.invoice.due!, today) } };
    if (await sendInvoiceEmail(overdue)) {
      await recordReminder(row.id, step);
      reminders++;
    }
  }
  return NextResponse.json({ ok: true, reminders, personal });
}
