import "server-only";
import { isFounderEmail } from "@/lib/access-allowlist";
import { callerIsAdmin } from "@/server/admin";
import { isClerkConfigured } from "@/server/auth";
import { verifiedEmails } from "./session";

/** Who may set up a venue: an operator, or the founder's own proved address. Locally, whoever is running it. */
export async function maySetUpVenues(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  if (!isClerkConfigured()) return process.env.NODE_ENV !== "production";
  return callerIsAdmin(userId) || (await verifiedEmails(userId)).some(isFounderEmail);
}
