"use client";

/**
 * Waits on programmatic navigation. Sidebar links mark a pending navigation
 * through `useLinkStatus`; `router.push` and `router.replace` had no such
 * signal. `useWaitingRouter` runs them inside a transition and marks a
 * visible wait for as long as the transition is pending, so the lockup draws
 * and a held wait reaches the top bar exactly as it does for a link.
 *
 * The transition belongs to the app shell when there is one
 * (`NavigationWaitProvider`), because the component that called push is
 * often a menu or dialog that closes, and unmounts, as the navigation
 * starts. Without a shell the caller's own transition is used.
 */
import { createContext, useContext, useMemo, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useVisibleWait } from "./connection";
import { waitingRouter, type Start } from "./navigation-wait-model";

const NavigationWaitContext = createContext<Start | null>(null);

export function NavigationWaitProvider({ children }: { children: ReactNode }) {
  const [pending, startTransition] = useTransition();
  useVisibleWait(pending);
  return <NavigationWaitContext.Provider value={startTransition}>{children}</NavigationWaitContext.Provider>;
}

type Router = ReturnType<typeof useRouter>;

/** `useRouter`, with push and replace marking a visible wait while they are pending. */
export function useWaitingRouter(): Router {
  const router = useRouter();
  const shell = useContext(NavigationWaitContext);
  const [pending, startLocal] = useTransition();
  useVisibleWait(!shell && pending);
  const start: Start = shell ?? startLocal;
  return useMemo(() => waitingRouter(router, start), [router, start]);
}
