import "server-only";

import { assertProjectId } from "@/lib/projects/project-ref";
import { withActiveProject } from "@/lib/projects/project-url";
import { getActiveWorkspaceOrNull } from "@/server/auth";

/**
 * Where a Project that still needs setup is sent.
 *
 * Bare `/welcome` sets up the Project the caller has open. Sending a different
 * Project there lost it: the open one was already set up, so `/welcome` passed
 * the caller on to Home. That Project is named in the URL instead. The open
 * one keeps the bare path, because `/welcome` treats a named Project as an
 * explicit setup link and skips the contextual sign-up flow.
 */
export async function firstRunSetupPath(workspaceId: string): Promise<string> {
  const open = await getActiveWorkspaceOrNull();
  return open === workspaceId ? "/welcome" : withActiveProject("/welcome", assertProjectId(workspaceId));
}
