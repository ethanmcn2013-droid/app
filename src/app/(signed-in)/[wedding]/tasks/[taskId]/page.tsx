import Link from "next/link";
import { redirect } from "next/navigation";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { ARCHIVED_APP_PATH, PRODUCT_APP_PATHS, taskFocusPath, taskLinkPath } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { getTaskDetail } from "@/server/db/queries";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
export const dynamic = "force-dynamic";
export const metadata = { title: "Task · Tasks · Signal Studio" };

const QUIET_LINK = "text-ink-quiet underline underline-offset-2 transition-colors hover:text-ink-soft";

/**
 * The link to one task. It opens the board with that task over it, which has
 * its own address, so the board needn't load again when the task is closed.
 *
 * The read is scoped to the wedding in the address, so a task in any other one
 * is the same "not found" as a task that was deleted. An old link that named
 * no wedding is sent to the task's own by the forwarder (`src/app/app`).
 */
export default async function TaskPage(props: WeddingPageProps<{ taskId: string }>) {
  const { taskId } = await props.params;
  const wedding = await openWedding({ page: taskLinkPath(taskId), ...props });
  if (!wedding) return <ProjectUnavailable />;

  const found = await getTaskDetail(taskId, wedding.workspaceId);
  if (found && !found.archived) redirect(weddingUrl(wedding.project, taskFocusPath(taskId)));

  const board = weddingUrl(wedding.project, PRODUCT_APP_PATHS.tasks);
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        {/* The board lists no archived tasks, so an archived one is read here. */}
        <div className="text-[16px] font-semibold text-ink">{found ? found.task.title : "Task not found"}</div>
        <div className="max-w-[32ch] text-[13px] text-ink-soft">
          {found ? "This task is archived." : "It may have been deleted, or the link is stale."}
        </div>
        <div className="mt-2 flex items-center gap-4 text-[12.5px]">
          {found ? <Link href={weddingUrl(wedding.project, ARCHIVED_APP_PATH)} className={QUIET_LINK}>Open archive</Link> : null}
          <Link href={board} className={QUIET_LINK}>Back to board</Link>
        </div>
      </div>
    </TasksRuntimePageMount>
  );
}
