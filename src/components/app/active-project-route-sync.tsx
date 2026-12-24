"use client";

/**
 * Route sync — plan §3.4, "require each product page to render
 * `ActiveProjectRouteSync` with the verified summary and normalized route key".
 *
 * Every product page renders exactly one of these, inside its own route
 * boundary, with the Project its Server Component just resolved and
 * authorized. It renders nothing. Its whole job is to hand the persistent
 * layout a snapshot the layout could not have obtained for itself, and to let
 * the provider refuse that snapshot when it no longer describes the current
 * transition.
 *
 * This component holds **no state**. The epoch it stamps is derived on every
 * render by `stampSnapshotEpoch`, which is where the reasoning lives — read
 * the note there before changing anything here.
 *
 * A payload is keyed by the Project it carries and the page on screen, so one
 * for another Project than the address names is refused. `null` is a page the
 * reader can't open. It also takes that wedding out of every link in the shell
 * (`use-wedding-url.ts`), which has to work without the provider too.
 *
 * `epoch` stays an accepted prop: a caller that genuinely knows when its
 * transition began gets the full route-key-and-epoch guard.
 */

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { ProjectSummary } from "@/lib/projects/project-ref";
import { projectRouteKey, routeKey, stampSnapshotEpoch } from "@/lib/projects/route-snapshot";
import { splitWeddingPath } from "@/lib/projects/wedding-address";
import { useActiveProject } from "@/components/app/active-project-provider";
import { refuseWedding } from "@/components/app/use-wedding-url";

export function ActiveProjectRouteSync({
  project,
  epoch,
}: {
  /** The Project the server verified. Never an unverified client guess. */
  project: ProjectSummary | null;
  epoch?: number;
}) {
  const context = useActiveProject();
  const publishSnapshot = context?.publishSnapshot;
  const publishUnavailableSnapshot = context?.publishUnavailableSnapshot;
  const live = context?.live;
  const pathname = usePathname() ?? "";

  const key = project ? projectRouteKey(pathname, project.id) : routeKey(pathname);
  const stampedEpoch = stampSnapshotEpoch({
    suppliedEpoch: epoch,
    payloadRouteKey: key,
    live: live ?? { routeKey: "", epoch: 0 },
  });

  useEffect(() => {
    if (!publishSnapshot) return;
    // Re-runs whenever the live transition moves, which is what lets a payload
    // rendered before the provider's first publish reach it at all.
    if (project) publishSnapshot({ routeKey: key, epoch: stampedEpoch, project });
    else publishUnavailableSnapshot?.(key, stampedEpoch);
  }, [publishSnapshot, publishUnavailableSnapshot, key, stampedEpoch, project]);

  const refused = project ? null : splitWeddingPath(pathname).wedding;
  useEffect(() => (refused ? refuseWedding(refused) : undefined), [refused]);

  return null;
}
