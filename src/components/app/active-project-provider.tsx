"use client";

/**
 * Shared Active Project provider — plan §3.4 and §3.5.
 *
 * ── Why this shape, and not the obvious one ────────────────────────────────
 *
 * A Next.js layout persists across navigation and, by design, never receives
 * updated search parameters: it is not re-rendered on a client-side transition,
 * so a `searchParams` prop on it would go stale silently (Next.js
 * `useSearchParams` reference, "Layouts").  The provider therefore cannot learn
 * the Active Project from the layout's props.
 *
 * The tempting fix — calling the search-params hook in the provider itself —
 * is the trap. That hook client-side-renders the whole Client Component tree
 * up to the nearest Suspense boundary; called from a provider that wraps the
 * entire `/app` shell, that is a full-route client-render bailout of every
 * signed-in surface.
 *
 * So the hook is quarantined in `ActiveProjectUrlBridge`: a component that
 * renders nothing, sits under its own explicit `<Suspense>`, and exists only
 * to publish the live route into provider state. The bailout it can cause is
 * bounded to a component with no output.
 *
 * ── What may be painted, and when ──────────────────────────────────────────
 *
 * Authority is the server's. The provider holds three things and no more:
 *
 *   - the live route (from the bridge) — a *neutral pending hint* only. Raw
 *     client `workspaceId` never supplies a Project name, capability or data
 *     scope;
 *   - the committed snapshot (from `ActiveProjectRouteSync`) — the only source
 *     that may be painted, because it is the Project the server verified for
 *     this exact route;
 *   - a bootstrap Project id from the validated cookie — used for a pending
 *     destination hint and nothing else. On a cold direct URL for B it is
 *     never painted: showing cookie-fallback A there is precisely the
 *     wrong-Project substitution this wave exists to remove.
 *
 * Beside those it hosts the unsaved-work registry (WP6): surfaces register
 * dirty-state claims through `unsaved-work-context`, and `selectProject`
 * consults them before a switch may start. The registry is a plain store, not
 * provider state — the guard reads it synchronously in the event handler.
 *
 * State lives in one reducer rather than several `useState` pairs plus mirror
 * refs. That is not tidiness: the commit rule has to see the live transition
 * and the committed snapshot *together and atomically*, and reading a mirror
 * ref during render is exactly the pattern this repo's `react-hooks/refs` rule
 * refuses.
 */

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useTransition,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ProjectId, ProjectSummary } from "@/lib/projects/project-ref";
import { parseProjectId } from "@/lib/projects/project-ref";
import { buildProjectUrl, PROJECT_URL_PARAM, type ProjectDestination } from "@/lib/projects/project-url";
import { isExpectedProjectSwitchRedirect } from "@/lib/projects/project-switch-redirect";
import {
  chromeFor,
  initialActiveProjectState,
  reduceActiveProject,
  routeKey,
  selectionVerified,
  type ActiveProjectPending,
  type ChromeProjection,
  type LiveTransition,
  type RouteSnapshot,
} from "@/lib/projects/route-snapshot";
import {
  createUnsavedWorkStore,
  refuseForUnsavedWork,
  type SelectProjectRefusal,
  type SelectProjectResult,
} from "@/lib/projects/unsaved-work";
import { UnsavedWorkProvider } from "@/components/app/unsaved-work-context";
import { switchActiveProjectAction } from "@/server/actions/active-project";
import { attemptProjectSwitch } from "@/lib/projects/project-switch-attempt";
import { ClerkSessionRefresher } from "@/components/app/clerk-session-refresher";

export type { ActiveProjectPending };
export type { SelectProjectRefusal, SelectProjectResult };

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

const ActiveProjectContext = createContext<ActiveProjectContextValue | null>(null);

export function useActiveProject(): ActiveProjectContextValue | null {
  return useContext(ActiveProjectContext);
}

/**
 * The quarantined hook. Renders nothing; publishes the live route.
 *
 * The Suspense fallback around it is deliberately `null`: this component
 * paints no pixels, so a fallback with geometry would introduce the very
 * layout shift a "stable chrome fallback" is meant to prevent. Stability comes
 * from the other end — while no verified snapshot matches the live route,
 * `chrome` reports `skeleton` and the Project trigger renders at a fixed width
 * (`ACTIVE_PROJECT_TRIGGER_SKELETON_WIDTH`). The chrome never collapses, and
 * it never guesses.
 */
function ActiveProjectUrlBridge({
  onRoute,
}: {
  onRoute: (pathname: string, workspaceId: ProjectId | null) => void;
}) {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const workspaceId = parseProjectId(searchParams?.get(PROJECT_URL_PARAM));

  useEffect(() => {
    onRoute(pathname, workspaceId);
  }, [onRoute, pathname, workspaceId]);

  return null;
}

/** Fixed width so the Project trigger holds its place while unverified. */
export const ACTIVE_PROJECT_TRIGGER_SKELETON_WIDTH = 168;

export function ActiveProjectProvider({
  enabled,
  bootstrapProjectId,
  clerkSession = false,
  children,
}: {
  enabled: boolean;
  /**
   * True when this tree sits under a ClerkProvider (every non-demo `/app`
   * document). Must mirror the layout's own condition exactly: Clerk's hooks
   * throw outside their provider.
   */
  clerkSession?: boolean;
  /**
   * Shape-validated cookie value from the server. Cheap by contract: the
   * `/app` shell must not run a membership query to render chrome. Because the
   * projection never paints it, an unauthorized or stale value is inert.
   */
  bootstrapProjectId: string | null;
  children: React.ReactNode;
}) {
  const bootstrap = useMemo(
    () => parseProjectId(bootstrapProjectId),
    [bootstrapProjectId],
  );

  const [state, dispatch] = useReducer(
    reduceActiveProject,
    undefined,
    initialActiveProjectState,
  );

  /**
   * The unsaved-work registry (WP6). A plain store, not reducer state, because
   * `selectProject` must read it synchronously in the event handler — the same
   * reasoning as `pendingRef`. Created here and provided below, so the signal
   * exists exactly when the guarded transition does.
   */
  const [unsavedWork] = useState(createUnsavedWorkStore);

  const [, startTransition] = useTransition();

  /**
   * The synchronous half of the one-selection guard (plan §3.5 step 1).
   *
   * State is not sufficient here. Two clicks inside one React batch both read
   * the pre-batch `pending`, both dispatch, and two `Set-Cookie` responses race
   * — which is the multi-click race this action was written to remove. A ref
   * mutated in the event handler, before any `await`, is the only thing that
   * serializes them. It is never read or written during render.
   */
  const pendingRef = useRef<{
    token: number;
    routeKey: string;
    projectId: ProjectId;
    projectName: string;
    timeout?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const selectionTokenRef = useRef(0);

  /**
   * Refreshes the browser's Clerk session token before a switch is retried.
   * Registered by `ClerkSessionRefresher`, which is mounted only where a
   * ClerkProvider exists (`clerkSession`); demo mode has none, and the
   * retry then simply asks again.
   */
  const refreshSessionRef = useRef<(() => Promise<unknown>) | null>(null);
  const registerSessionRefresh = useCallback((refresh: (() => Promise<unknown>) | null) => {
    refreshSessionRef.current = refresh;
  }, []);

  // A switch is complete only when this exact destination has published a
  // server-verified snapshot. Releasing the synchronous guard on a mere URL
  // change would let an unverified Project become the next selection source.
  useEffect(() => {
    const selection = pendingRef.current;
    if (selection && selectionVerified(state, selection)) {
      if (selection.timeout) clearTimeout(selection.timeout);
      pendingRef.current = null;
    } else if (
      selection &&
      state.live.routeKey === selection.routeKey &&
      state.pending === null &&
      state.committed === null
    ) {
      // The target page explicitly published an unavailable result after
      // redirect (for example, membership changed in flight). Do not leave
      // the selector locked or claim the URL change was a verified success.
      if (selection.timeout) clearTimeout(selection.timeout);
      pendingRef.current = null;
      dispatch({ type: "select-failed", message: `Couldn't open ${selection.projectName}. You're still in the current project.` });
    }
  }, [state]);

  useEffect(() => () => {
    if (pendingRef.current?.timeout) clearTimeout(pendingRef.current.timeout);
  }, []);

  const onRoute = useCallback(
    (pathname: string, workspaceId: ProjectId | null) => {
      dispatch({ type: "route", routeKey: routeKey(pathname, workspaceId) });
    },
    [],
  );

  const publishSnapshot = useCallback((snapshot: RouteSnapshot) => {
    dispatch({ type: "snapshot", snapshot });
  }, []);

  const publishUnavailableSnapshot = useCallback((key: string, epoch: number) => {
    dispatch({ type: "snapshot-unavailable", routeKey: key, epoch });
  }, []);

  const selectProject = useCallback(
    (
      project: Pick<ProjectSummary, "id" | "name">,
      destination: ProjectDestination,
    ): SelectProjectResult => {
      // Synchronous. Everything below this line may be batched; this may not.
      if (pendingRef.current) return { kind: "switch-pending" };

      // The unsaved-work hold (WP6), consulted before the ref is claimed: a
      // held switch never starts, so it must leave nothing pending. Read
      // synchronously from the store — hook-carried claims would be one
      // render stale, which is exactly the window a second click lives in.
      // Only this refusal is dispatched into shared state: `switch-pending`
      // stays a silent outright rejection, per the lab machine.
      const refusal = refuseForUnsavedWork(unsavedWork.claims());
      if (refusal) {
        dispatch({ type: "select-refused", refusal });
        return refusal;
      }

      const target = new URL(buildProjectUrl(destination, project.id), "https://signalstudio.invalid");
      const token = ++selectionTokenRef.current;
      pendingRef.current = {
        token,
        routeKey: routeKey(target.pathname, project.id),
        projectId: project.id,
        projectName: project.name,
      };

      // Step 2: the trigger reads `Opening <B>…` while committed A stays
      // visibly A. The provider never relabels A's data as B.
      dispatch({
        type: "select-started",
        pending: { projectId: project.id, label: `Opening ${project.name}…`, destinationRouteKey: pendingRef.current.routeKey },
      });

      const fail = (message: string) => {
        // An old action result cannot fail a newer, already-verified switch.
        if (pendingRef.current?.token !== token) return;
        if (pendingRef.current.timeout) clearTimeout(pendingRef.current.timeout);
        pendingRef.current = null;
        dispatch({ type: "select-failed", message });
      };

      const awaitVerifiedSnapshot = () => {
        // Redirect has started, but only the destination's server snapshot
        // proves the switch. Bound a missing snapshot without claiming A or B.
        if (pendingRef.current?.token === token) {
          pendingRef.current.timeout = setTimeout(() => {
            fail(`Couldn't open ${project.name}. You're still in the current project.`);
          }, 30_000);
        }
      };

      startTransition(() => {
        void (async () => {
          // One retry, after a session refresh, on the two outcomes an
          // expired Clerk token produces (`project-switch-attempt.ts`). The
          // guard above stays claimed throughout, so no second selection can
          // start between the attempts.
          const outcome = await attemptProjectSwitch({
            run: () => switchActiveProjectAction({ workspaceId: project.id, destination }),
            // A redirect may resolve without a value in some runtimes. Next
            // 16 instead rejects with NEXT_REDIRECT; both paths wait for the
            // exact destination's server-verified route snapshot.
            isExpectedRedirect: (error) =>
              isExpectedProjectSwitchRedirect(error, `${target.pathname}${target.search}`),
            refreshSession: refreshSessionRef.current ?? undefined,
            isCurrent: () => pendingRef.current?.token === token,
          });
          if (outcome.kind === "superseded") return;
          if (outcome.kind === "redirected") {
            awaitVerifiedSnapshot();
            return;
          }
          fail(
            outcome.reason === "archived"
              ? `${project.name} is archived. Open it read-only from Archived.`
              : `Couldn't open ${project.name}. You're still in the current project.`,
          );
        })();
      });

      return { kind: "started" };
    },
    [unsavedWork],
  );

  const dismissRefusal = useCallback(() => {
    dispatch({ type: "refusal-dismissed" });
  }, []);

  const chrome = useMemo(
    () => chromeFor(state, bootstrap),
    [state, bootstrap],
  );

  const value = useMemo<ActiveProjectContextValue>(
    () => ({
      enabled,
      live: state.live,
      chrome,
      pending: state.pending,
      lastError: state.lastError,
      refusal: state.refusal,
      dismissRefusal,
      publishSnapshot,
      publishUnavailableSnapshot,
      selectProject,
    }),
    [
      enabled,
      state.live,
      state.pending,
      state.lastError,
      state.refusal,
      chrome,
      dismissRefusal,
      publishSnapshot,
      publishUnavailableSnapshot,
      selectProject,
    ],
  );

  return (
    <ActiveProjectContext.Provider value={value}>
      <UnsavedWorkProvider store={unsavedWork}>
        <Suspense fallback={null}>
          <ActiveProjectUrlBridge onRoute={onRoute} />
        </Suspense>
        {clerkSession ? <ClerkSessionRefresher register={registerSessionRefresh} /> : null}
        {children}
      </UnsavedWorkProvider>
    </ActiveProjectContext.Provider>
  );
}
