import "server-only";

/**
 * Which Project a task belongs to, for an old address that names only the task.
 *
 * The task names its own Project, so that is the one to open, never the last
 * one chosen: a link to a task in another of the reader's weddings used to say
 * "Task not found". Two steps, in this order:
 *
 *   1. Learn the Project. Read the task's own by id, whether the task is
 *      archived, and nothing else.
 *   2. Prove it. A fresh membership check on that exact Project.
 *
 * A task the reader may not see and one that isn't there are both null, so
 * nothing downstream can tell them apart (ADR 0001 §4). The task's content is
 * read by the page it forwards to, from the Project proved here.
 */
export type TaskProjectDeps<Project> = Readonly<{
  /** Step 1: the task's own Project, and whether the task is archived, by task id. */
  loadTaskProject: (taskId: string) => Promise<Readonly<{ workspaceId: string; archived: boolean }> | null | undefined>;
  /** Step 2: fresh membership proof on that exact Project. */
  authorize: (storedWorkspaceId: string) => Promise<Readonly<{ kind: string; project?: Project }>>;
}>;

export async function projectOfTaskWith<Project>(
  taskId: string,
  deps: TaskProjectDeps<Project>,
): Promise<Readonly<{ project: Project; archived: boolean }> | null> {
  const stored = taskId ? await deps.loadTaskProject(taskId) : null;
  if (!stored) return null;
  const decision = await deps.authorize(stored.workspaceId);
  // An archived Project is still readable (ADR 0001 §5).
  if (decision.kind !== "ready" && decision.kind !== "archived") return null;
  return decision.project ? { project: decision.project, archived: stored.archived } : null;
}
