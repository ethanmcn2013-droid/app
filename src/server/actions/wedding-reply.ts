"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { db } from "@/server/db";
import { isDemoMode } from "@/lib/access-mode";
import { submitReplyWith } from "@/server/wedding/reply";
import { replyClient, replyLimiter } from "@/server/wedding/reply-limits";
import type { ReplyResult, ReplySubmission } from "@/lib/wedding/reply";

/**
 * Wedding tools: a guest sends their reply (19 Dec 2026).
 *
 * Public: the link's secret is the only credential, proved inside the write
 * (`submitReplyWith`). Attempts are limited per address and per link before
 * any lookup. Only a spent limit refuses a guest; when Redis is missing or
 * down the reply still gets in (`reply-limits.ts`).
 */

export async function submitReplyAction(secret: string, submission: ReplySubmission): Promise<ReplyResult> {
  if (isDemoMode()) return { ok: true, changed: true };
  const result = await submitReplyWith(db, replyLimiter, await replyClient(), String(secret ?? ""), submission);
  if (result.ok && result.changed) {
    try {
      revalidatePath(WEDDING_PAGES, "layout");
    } catch {
      // Outside a request there is no cache to refresh.
    }
  }
  return result;
}
