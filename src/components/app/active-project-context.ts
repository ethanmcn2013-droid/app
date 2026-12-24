"use client";

/**
 * The Active Project's context and its hook, apart from the provider that
 * fills it. A link only needs to read which project is open; the provider
 * brings the switch action with it.
 */

import { createContext, useContext } from "react";
import type { ProjectSummary } from "@/lib/projects/project-ref";
import type { ProjectDestination } from "@/lib/projects/project-url";
import type {
  ActiveProjectPending,
  ChromeProjection,
  LiveTransition,
  RouteSnapshot,
} from "@/lib/projects/route-snapshot";
import type { SelectProjectRefusal, SelectProjectResult } from "@/lib/projects/unsaved-work";

export type ActiveProjectContextValue = Readonly<{
  /** False when `SIGNAL_ACTIVE_PROJECT_V3_ENABLED` is off. */
  enabled: boolean;
  live: LiveTransition;
  /** What the chrome is allowed to paint right now. */
  chrome: ChromeProjection;
  pending: ActiveProjectPending | null;
  /** Set after a failed switch: `Couldn't open B. You're still in A.` */
  lastError: string | null;
  /**
   * The last held switch (WP6): the unsaved-work signal objected, nothing
   * started. Held in shared state because the surface that tripped it is not
   * necessarily the one designed to render it — the Active Project chrome is
   * (D-025). The claims inside carry the copy; the resolution semantics
   * (save / retry / discard) stay with the surface that owns the work.
   */
  refusal: SelectProjectRefusal | null;
  /** "Stay": take the refusal off screen. The claims themselves are untouched. */
  dismissRefusal: () => void;
  /** Publish a server-verified snapshot. The reducer decides whether it commits. */
  publishSnapshot: (snapshot: RouteSnapshot) => void;
  publishUnavailableSnapshot: (key: string, epoch: number) => void;
  /**
   * Synchronous selection guard. `started` means the guarded transition is
   * running and will redirect on success; a refusal means nothing started —
   * `switch-pending` when a switch is already in flight (see the note on
   * `pendingRef` below), `unsaved-work` when a registered claim held it.
   */
  selectProject: (
    project: Pick<ProjectSummary, "id" | "name">,
    destination: ProjectDestination,
  ) => SelectProjectResult;
}>;

export const ActiveProjectContext = createContext<ActiveProjectContextValue | null>(null);

export function useActiveProject(): ActiveProjectContextValue | null {
  return useContext(ActiveProjectContext);
}
