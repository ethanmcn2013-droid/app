import "server-only";

import { headers } from "next/headers";
import { allow } from "@/lib/ratelimit";

/** A limiter answers whether one more attempt for this key is allowed. */
export type ReplyLimiter = (bucket: "view" | "send", key: string) => Promise<boolean>;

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

/**
 * The same for the run sheet's page (`/day`). It asks again every 30 seconds
 * while somebody looks at it, and at the venue all of them come from one
 * address, so there is room for a good two dozen phones on one Wi-Fi. For the
 * same reason an address may press ten times as often as one link: a single
 * phone doesn't use up what the others have.
 */
const DAY_LIMITS = { view: { limit: 600, window: "10 m" }, send: { limit: 120, window: "10 m" }, sendFromAddress: { limit: 1200, window: "10 m" } } as const;

export const dayLimiter: ReplyLimiter = async (bucket, key) => {
  const rule = DAY_LIMITS[bucket === "send" && key.startsWith("ip:") ? "sendFromAddress" : bucket];
  return allow(`wedding-day-${bucket}`, key, rule.limit, rule.window);
};

/** The page's own view limit, so the link can't be used to probe quickly. */
export async function replyViewAllowed(limiter: ReplyLimiter, client: string): Promise<boolean> {
  return limiter("view", `ip:${client}`);
}

export async function replyClient(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

