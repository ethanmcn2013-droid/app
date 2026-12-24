"use server";
import { eq } from "drizzle-orm";
import { getCurrentUserOrNull } from "@/server/auth";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";
import { checkAttemptLimit } from "@/lib/ratelimit";
import { joinVenue, type JoinResult } from "@/server/venue-console/join";
import { consoleOpen, verifiedEmails } from "@/server/venue-console/session";

export async function joinVenueAction(token: string): Promise<JoinResult | "signed_out" | "try_again"> {
  if (!consoleOpen()) return "gone";
  const userId = await getCurrentUserOrNull();
  if (!userId) return "signed_out";
  if (!(await checkAttemptLimit("venue-join", userId, 10, "10 m")).allowed) return "try_again";
  // A brand-new account can arrive a moment before its row does.
  const [known] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  return known ? joinVenue(db, { token, userId, verifiedEmails: await verifiedEmails(userId) }) : "try_again";
}
