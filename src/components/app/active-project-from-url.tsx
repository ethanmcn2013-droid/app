import "server-only";

import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { isActiveProjectV3Enabled } from "@/lib/projects/flags";
import { resolveProjectForRoute } from "@/server/projects/route-authz";

/**
 * Tells the shell which Project this address opens, for a page that reads its
 * own content another way (Timeline). The Project is proved by the same route
 * boundary every other page uses; one the reader cannot open publishes
 * nothing, so the sidebar never names it.
 */
export async function ActiveProjectFromUrl({ requested }: { requested: string | null }) {
  if (!isActiveProjectV3Enabled()) return null;
  const decision = await resolveProjectForRoute(requested);
  return (
    <ActiveProjectRouteSync
      project={decision.kind === "ready" || decision.kind === "archived" ? decision.project : null}
      requestedProjectId={requested}
    />
  );
}
