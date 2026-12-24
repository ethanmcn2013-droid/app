/**
 * One create button per screen (founder, 6 Oct 2026): the top bar's New owns
 * creation, and what it starts follows the page you are on. Pure, so the
 * rule can be tested directly.
 */
import { ARCHIVED_APP_PATH, AUTOMATIONS_APP_PATH, PRODUCT_APP_PATHS, PROJECT_APP_PATH, PROJECT_PAGE_PATH } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

export type CreateKind = "task" | "project" | "automation";

export const CREATE_LABEL: Readonly<Record<CreateKind, string>> = {
  task: "New task",
  project: "New project",
  automation: "New automation",
};

const PROJECT_PAGES: readonly string[] = [PROJECT_APP_PATH, PROJECT_PAGE_PATH, ARCHIVED_APP_PATH];

/** On Automations an automation, on Projects a project, otherwise a task. */
export function createKindForPath(pathname: string): CreateKind {
  const { page } = splitWeddingPath(pathname);
  if (page === AUTOMATIONS_APP_PATH || page.startsWith(`${AUTOMATIONS_APP_PATH}/`)) return "automation";
  return PROJECT_PAGES.includes(page) ? "project" : "task";
}

/* The pages below go through `useWeddingUrl` like any other. */

/** The Projects page opens its new-project form when it hears this. */
export const SHELL_CREATE_PROJECT_EVENT = "signal:create-project";
/** Set on <html> while the Projects page is listening. */
export const CREATE_PROJECT_READY_ATTRIBUTE = "data-create-project-ready";
/** Where to go when it is not: the page opens the form on arrival. */
export const CREATE_PROJECT_PAGE = `${PROJECT_APP_PATH}?create=project`;
/** The Automations list starts a blank draft when it hears this. */
export const SHELL_CREATE_AUTOMATION_EVENT = "signal:create-automation";
export const CREATE_AUTOMATION_READY_ATTRIBUTE = "data-create-automation-ready";
export const CREATE_AUTOMATION_PAGE = `${AUTOMATIONS_APP_PATH}?create=automation`;
/** The board opens its add-task dialog on arrival. */
export const CREATE_TASK_PAGE = `${PRODUCT_APP_PATHS.tasks}?create=task`;
/** The top bar's create button, so a closed form can hand focus back to it. */
export const SHELL_CREATE_ATTRIBUTE = "data-shell-create";

export function focusShellCreate(): void {
  document.querySelector<HTMLElement>(`[${SHELL_CREATE_ATTRIBUTE}]`)?.focus({ preventScroll: true });
}
