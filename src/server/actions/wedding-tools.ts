"use server";

import { isDemoMode } from "@/lib/access-mode";
import type { PullResult, SaveResult, Step } from "@/lib/wedding/tools/door";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { pullWith, saveWith } from "@/server/wedding/tools/save";

/**
 * Guests, Money and Seating: what their page sends, and what it asks for
 * (24 Dec 2026). Everything that comes in here is proved and checked in
 * `src/server/wedding/tools/save.ts`, inside the transaction.
 *
 * Neither of them refreshes a page. The page they are on has the change
 * already, and drawing it again would send the whole wedding after every
 * press. Any other page is read anew when somebody goes there, and one they
 * go back to is refreshed by the tools as they are left (`tools-host.tsx`).
 */

export async function saveWeddingToolsAction(projectId: string, steps: readonly Step[], rev: number): Promise<SaveResult> {
  if (isDemoMode()) return { ok: false, why: "denied", message: "This is a sample wedding, so changes aren’t saved." };
  const actor = await signedIn();
  // Signed out in another tab, perhaps. What they did stays in their browser until they are back.
  if (actor === null) return { ok: false, why: "away", message: "Not saved yet. Sign in again to save it." };
  return saveWith(db, actor, projectId, steps, rev);
}

export async function pullWeddingToolsAction(projectId: string, rev: number): Promise<PullResult> {
  const actor = isDemoMode() ? null : await signedIn();
  return actor === null ? null : pullWith(db, actor, projectId, rev);
}

async function signedIn(): Promise<string | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}
