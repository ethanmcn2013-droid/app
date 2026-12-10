"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import type { TaskDiscussionOutgoingCache } from "@/components/app/detail-panel/conversation-feed";

/*
 * Task discussion session caches. Chat was removed on 9 December 2026; this
 * is the part of its session layer that task comments use: unsent comments
 * survive client route navigation within one signed-in account.
 */
type SessionCaches = { actorId: string; taskDiscussions: TaskDiscussionOutgoingCache };
const SessionContext = createContext<SessionCaches | null>(null);
const newCaches = (actorId: string): SessionCaches => ({ actorId, taskDiscussions: new Map() });

function SessionOwner({ actorId, children }: { actorId: string; children: ReactNode }) {
  const [caches] = useState(() => newCaches(actorId));
  useEffect(() => () => { caches.taskDiscussions.clear(); }, [caches]);
  return <SessionContext.Provider value={caches}>{children}</SessionContext.Provider>;
}

/** Memory only; the authenticated layout owns this across client route navigation. */
export function TaskDiscussionSessionProvider({ actorId, children }: { actorId: string; children: ReactNode }) {
  return <SessionOwner key={actorId} actorId={actorId}>{children}</SessionOwner>;
}

/**
 * The server already authenticated `clerkId` before rendering this tree, so
 * the page renders at once while Clerk loads in the browser. It only steps in
 * when the loaded browser session belongs to a different account (a sign-in
 * in another tab), because the caches below are scoped to the server's actor.
 */
export function AuthenticatedTaskDiscussionSession({ actorId, clerkId, children }: { actorId: string; clerkId: string; children: ReactNode }) {
  const auth = useAuth();
  if (auth.isLoaded && auth.userId !== clerkId) return <AccountChanged />;
  return <TaskDiscussionSessionProvider actorId={actorId}>{children}</TaskDiscussionSessionProvider>;
}

function AccountChanged() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div role="status" className="max-w-[420px] rounded-[var(--v3-radius-lg)] border border-[color:var(--v3-border)] bg-[color:var(--v3-surface)] p-6 shadow-[var(--v3-shadow-1)]">
        <p className="text-[15px] font-semibold text-[color:var(--v3-text)]">Your account changed.</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[color:var(--v3-text-2)]">
          You signed in as someone else in another tab. Reload to continue with your current account.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex h-[34px] items-center rounded-[var(--v3-radius)] bg-[color:var(--v3-accent)] px-3.5 text-[13px] font-medium text-[color:var(--v3-on-accent)] hover:bg-[color:var(--v3-accent-hover)]"
        >
          Reload
        </button>
      </div>
    </div>
  );
}

export function useTaskDiscussionCaches(actorId: string) {
  const shared = useContext(SessionContext);
  const [local] = useState(() => newCaches(actorId));
  return shared?.actorId === actorId ? shared : local;
}
