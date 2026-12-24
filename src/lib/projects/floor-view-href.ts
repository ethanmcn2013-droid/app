import { TASKS_VIEW_PATHS, type TasksViewId } from "@/lib/product-urls";

/** Another view of the same board, keeping the task that is open. */
export function floorViewPage(view: TasksViewId, taskId: string | null): string {
  return `${TASKS_VIEW_PATHS[view]}${taskId ? `?${new URLSearchParams({ task: taskId })}` : ""}`;
}
