import "server-only";

import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";

/**
 * Whose the copies in a browser are (`components/app/wedding/tools/kept-here.ts`).
 * The names under which the tools keep things begin with this mark, so a browser
 * that several people use can tell theirs from the others'. It is short, and
 * nobody can read an account from it.
 */
export const markOf = (account: string): string => createHash("sha256").update(`kept ${account}`).digest("hex").slice(0, 12);

/** The mark of whoever is signed in. Null when nobody is, or it can't be found out. */
export async function keptMark(): Promise<string | null> {
  try {
    const { userId } = await auth();
    return userId ? markOf(userId) : null;
  } catch {
    // Without Clerk there is one person, and nothing to tell apart.
    return null;
  }
}
