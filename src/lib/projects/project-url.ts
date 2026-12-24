/**
 * The places a wedding can be opened at.
 *
 * `weddingUrl` puts a wedding in front of any page. This adds what a page
 * address alone can't say: where a switch of wedding may land, and the pages
 * that several others link to.
 *
 * Pure module. No I/O, no environment, client-safe.
 */

import {
  HOME_APP_PATH,
  PRODUCT_APP_PATHS,
  PROJECT_APP_PATH,
  PROJECT_PAGE_PATH,
  PROJECT_SUMMARY_PATH,
  SETTINGS_APP_PATH,
  TASKS_VIEW_PATHS,
  type TasksViewId,
} from "@/lib/product-urls";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";

/**
 * The destination allowlist for `switchActiveProjectAction` (plan §3.5 step 5).
 * An enum, never an arbitrary return URL: an attacker-supplied `returnTo` is
 * an open redirect, and a caller-supplied path is an unauthorized surface.
 *
 * `project` is one Project's own page; `projects` is the list of every one.
 */
export type ProjectDestination =
  | Readonly<{ surface: "tasks"; view?: TasksViewId }>
  | Readonly<{ surface: "timeline" }>
  | Readonly<{ surface: "project" }>
  | Readonly<{ surface: "projects" }>
  | Readonly<{ surface: "settings" }>
  | Readonly<{ surface: "home" }>;

export const PROJECT_DESTINATION_SURFACES = [
  "tasks",
  "timeline",
  "project",
  "projects",
  "settings",
  "home",
] as const;

const TASKS_VIEWS: readonly TasksViewId[] = [
  "board",
  "list",
  "calendar",
];

/**
 * Validate an untrusted destination against the allowlist. Returns `null`
 * rather than a default: silently substituting a destination is the same class
 * of defect as silently substituting a Project.
 */
export function parseProjectDestination(value: unknown): ProjectDestination | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  switch (input.surface) {
    case "tasks": {
      if (input.view === undefined) return { surface: "tasks" };
      if (!TASKS_VIEWS.includes(input.view as TasksViewId)) return null;
      return { surface: "tasks", view: input.view as TasksViewId };
    }
    case "timeline":
    case "project":
    case "projects":
    case "settings":
    case "home":
      return { surface: input.surface };
    default:
      return null;
  }
}

function destinationPath(destination: ProjectDestination): string {
  switch (destination.surface) {
    case "tasks":
      return TASKS_VIEW_PATHS[destination.view ?? "board"];
    case "timeline":
      return PRODUCT_APP_PATHS.timeline;
    case "project":
      return PROJECT_PAGE_PATH;
    case "projects":
      return PROJECT_APP_PATH;
    case "settings":
      return SETTINGS_APP_PATH;
    case "home":
      return HOME_APP_PATH;
  }
}

/** Relative by design: every surface lives on the one signed-in origin. */
export function buildProjectUrl(destination: ProjectDestination, project: WeddingRef): string {
  return weddingUrl(project, destinationPath(destination));
}

/** One Project's own page. `after` is a query or an anchor on it. */
export function projectPageUrl(project: WeddingRef, after = ""): string {
  return weddingUrl(project, `${PROJECT_PAGE_PATH}${after}`);
}

/** Project Finale: the permanent summary of a Project's completions. */
export function projectSummaryUrl(project: WeddingRef): string {
  return weddingUrl(project, PROJECT_SUMMARY_PATH);
}
