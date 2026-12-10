import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import { isDemoMode } from "@/lib/access-mode";
import { resolveConversationControls } from "@/lib/conversations/flags";
import { authenticateConversationActor } from "@/server/conversations/runtime";
import { AuthenticatedTaskDiscussionSession } from "./detail-panel/task-discussion-session";

/**
 * Task discussion session for the signed-in app. Chat (and its floating
 * window) was removed on 9 December 2026; task comments keep their session
 * caches so an unsent comment survives client navigation.
 */
export async function ConversationSessionRuntime({ children }: { children: ReactNode }) {
  if (isDemoMode()) return children;
  const controls = resolveConversationControls(process.env);
  if (!controls.internalEnabled) return children;
  const session = await (async () => { try {
    const actorId = await authenticateConversationActor();
    if (!actorId) return null;
    const { userId } = await auth();
    return userId ? { actorId, userId } : null;
  } catch {
    // An optional session bootstrap must never blank Home or Tasks.
    return null;
  } })();
  if (!session) return children;
  return <AuthenticatedTaskDiscussionSession actorId={session.actorId} clerkId={session.userId}>{children}</AuthenticatedTaskDiscussionSession>;
}
