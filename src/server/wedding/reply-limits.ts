import "server-only";

import { headers } from "next/headers";
import { allow } from "@/lib/ratelimit";
import type { ReplyLimiter } from "@/server/wedding/reply";

/**
 * The reply page's limits: generous for opening the page, tighter for sending.
 * Every answer goes out by itself, so a family of six is a dozen sends or more.
 *
 * They guard against load, not guessing: a link carries 256 bits. So only a
 * spent quota refuses a guest. When the counter is missing, slow or down,
 * `allow` lets them through and the counter logs it. Gift codes are short
 * enough to guess and stay on `checkAttemptLimit`, which refuses then.
 */
const LIMITS = { view: { limit: 120, window: "10 m" }, send: { limit: 60, window: "10 m" } } as const;

export const replyLimiter: ReplyLimiter = async (bucket, key) => {
  const rule = LIMITS[bucket];
  return allow(`wedding-reply-${bucket}`, key, rule.limit, rule.window);
};

export async function replyClient(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

