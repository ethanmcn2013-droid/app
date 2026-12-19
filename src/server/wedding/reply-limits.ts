import "server-only";

import { headers } from "next/headers";
import { checkAttemptLimit } from "@/lib/ratelimit";
import type { ReplyLimiter } from "@/server/wedding/reply";

/** The reply page's limits: generous for opening the page, tight for sending. */
const LIMITS = { view: { limit: 120, window: "10 m" }, send: { limit: 20, window: "10 m" } } as const;

export const replyLimiter: ReplyLimiter = async (bucket, key) => {
  const rule = LIMITS[bucket];
  const result = await checkAttemptLimit(`wedding-reply-${bucket}`, key, rule.limit, rule.window);
  return result.allowed;
};

export async function replyClient(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

