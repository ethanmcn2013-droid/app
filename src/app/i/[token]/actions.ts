"use server";

import { isDemoMode } from "@/lib/access-mode";
import { addWorkingDays, todayInDublin } from "@/lib/invoices/model";
import { clearTransferTold, markTransferTold } from "@/server/invoices/store";
import { sendInvoiceEmail } from "@/server/invoices/send";

/** "I have sent a bank transfer": reminders stop and the transfer email goes out. */
export async function sentTransferAction(token: string): Promise<{ ok: boolean; demo?: boolean }> {
  if (isDemoMode()) return { ok: true, demo: true };
  const today = todayInDublin();
  const inv = await markTransferTold(token, today, addWorkingDays(today, 2));
  if (!inv) return { ok: false };
  await sendInvoiceEmail(inv);
  return { ok: true };
}

/** "Not sent yet? See ways to pay": back to due. */
export async function notSentAction(token: string): Promise<{ ok: boolean; demo?: boolean }> {
  if (isDemoMode()) return { ok: true, demo: true };
  return { ok: await clearTransferTold(token) };
}
