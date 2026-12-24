import "server-only";

import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { getActiveWorkspaceOrNull } from "@/server/auth";

/**
 * Where a Project that still needs setup is sent.
 *
 * Bare `/welcome` sets up the Project the caller has open. Sending a different
 * Project there lost it: the open one was already set up, so `/welcome` passed
 * the caller on to Home. That Project is named in the address instead. The open
 * one keeps the bare path, because the page treats a named Project as an
 * explicit setup link and skips the contextual sign-up flow.
 */
export async function firstRunSetupPath(project: WeddingRef): Promise<string> {
  const open = await getActiveWorkspaceOrNull();
  return open === project.id ? "/welcome" : weddingUrl(project, "/welcome");
}
