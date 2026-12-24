import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/access-mode";
import { venueConsoleOn } from "@/lib/venue-console/flags";
import { getCurrentUserOrNull, isClerkConfigured } from "@/server/auth";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";
import { allow } from "@/lib/ratelimit";
import { seatOf, type Seat } from "./access";

/** Who is asking, and which venue they work for. The console has no other way in. */
export const consoleOpen = () => venueConsoleOn() && !isDemoMode();

export async function venueSeat(): Promise<{ userId: string | null; seat: Seat | null }> {
  const userId = await getCurrentUserOrNull();
  return { userId, seat: userId ? await seatOf(db, userId) : null };
}

/** Addresses this person has proved are theirs. Only these can take up an invitation. */
export async function verifiedEmails(userId: string): Promise<string[]> {
  if (!isClerkConfigured()) {
    // Local only: `getCurrentUser` throws in production without a sign-in provider.
    const [row] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
    return row?.email ? [row.email] : [];
  }
  const user = await currentUser();
  return (user?.emailAddresses ?? []).filter((e) => e.verification?.status === "verified").map((e) => e.emailAddress);
}

export const PRIVATE = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } as const;
export const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: PRIVATE });

/** The seat for one request to the console's API, or the answer that turns it away. */
export async function apiSeat(limit: { name: string; most: number }): Promise<{ userId: string; seat: Seat } | NextResponse> {
  if (!consoleOpen()) return answer({ ok: false, reason: "unavailable", message: "Not found." }, 404);
  const { userId, seat } = await venueSeat();
  if (!userId) return answer({ ok: false, reason: "forbidden", message: "Sign in again to carry on." }, 401);
  if (!seat) return answer({ ok: false, reason: "forbidden", message: "You no longer have access to this venue." }, 403);
  if (!(await allow(limit.name, userId, limit.most, "1 m"))) return answer({ ok: false, reason: "limit", message: "That is a lot at once. Give it a minute." }, 429);
  return { userId, seat };
}

/** A JSON body no larger than `most` bytes, or null. */
export async function readJson(request: Request, most: number): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > most) return null;
  const reader = request.body?.getReader(); if (!reader) return null;
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength; if (size > most) return null;
      chunks.push(part.value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))) as unknown;
  } catch { return null; } finally { void reader.cancel().catch(() => {}); }
}
