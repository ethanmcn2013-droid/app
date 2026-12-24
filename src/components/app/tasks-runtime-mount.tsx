import "server-only";

import { isActiveProjectV3Enabled } from "@/lib/projects/flags";
import type { ProjectId } from "@/lib/projects/project-ref";
import { findWedding, type WeddingParams } from "@/server/projects/wedding-route";
import { TasksRuntimeShell } from "@/components/app/tasks-runtime-shell";

/**
 * Where the Tasks runtime mounts (DECISIONS D-022).
 *
 * The runtime is the board's data and the providers around it. Exactly one of
 * these two halves renders it per request, chosen by the Active Project flag:
 *
 *   - **Flag off:** the segment's layout. A layout stays while the reader moves
 *     between Board, List and Calendar, so the board keeps its state.
 *   - **Flag on:** the page, after it has proved its wedding.
 *
 * Both take the wedding from the path, so what the runtime loads and what the
 * page shows can't be two different weddings (ADR 0001 §2).
 */

/**
 * The layout half. One the reader can't open mounts nothing: the page inside
 * says so, with no other wedding's tasks around it.
 */
export async function TasksRuntimeLayoutMount({ params, children }: { params: WeddingParams; children: React.ReactNode }) {
  if (isActiveProjectV3Enabled()) return children;
  const wedding = await findWedding((await params).wedding);
  if (!wedding) return children;
  return <TasksRuntimeShell projectId={wedding.workspaceId}>{children}</TasksRuntimeShell>;
}

/** The page half. `projectId` is the wedding the page has just proved. */
export function TasksRuntimePageMount({ projectId, children }: { projectId: ProjectId; children: React.ReactNode }) {
  if (!isActiveProjectV3Enabled()) return children;
  return <TasksRuntimeShell projectId={projectId}>{children}</TasksRuntimeShell>;
}
