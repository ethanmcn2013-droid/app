/**
 * The v3 sidebar's destinations and the top bar's breadcrumb, in one place.
 * Pure: no React, so the order and the path ownership can be tested directly.
 */
import type { ShellIconName } from "./shell-icons";
import { toolBySlug } from "./launcher/launcher-catalog";
import { TOOLS_ON } from "@/components/app/wedding/tools/which";
import {
  ANALYTICS_APP_PATH,
  ARCHIVED_APP_PATH,
  FILES_APP_PATH,
  HOME_APP_PATH,
  IMPORT_APP_PATH,
  MY_WORK_APP_PATH,
  PRODUCT_APP_PATHS,
  PROJECT_APP_PATH,
  PROJECT_PAGE_PATH,
  PROJECT_SUMMARY_PATH,
  SETTINGS_APP_PATH,
  TASKS_VIEW_PATHS,
  WEDDING_GUESTS_APP_PATH,
  WEDDING_HUB_APP_PATH,
  WEDDING_MONEY_APP_PATH,
  WEDDING_RUN_APP_PATH,
  WEDDING_SEATING_APP_PATH,
} from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

export type ShellDestination = Readonly<{
  id: string;
  label: string;
  /** The page it opens. The component drawing it puts the wedding in front. */
  page: string;
  icon: ShellIconName;
  /** Pages this destination owns for the active state and the breadcrumb. */
  owns: readonly string[];
  /** Only shown when the viewer can use Messages. */
  requiresMessages?: boolean;
}>;

export const PROJECTS_TAB: ShellDestination = {
  id: "projects",
  label: "Projects",
  page: PROJECT_APP_PATH,
  icon: "projects",
  owns: [PROJECT_APP_PATH, PROJECT_PAGE_PATH, PROJECT_SUMMARY_PATH, ARCHIVED_APP_PATH],
};

/**
 * Home's four tabs (23 Dec 2026). Each is a page with an address of its own,
 * so a reload, Back and a pasted link land on the same tab. Overview is what
 * Home was before it had tabs.
 */
export const HOME_TABS: readonly ShellDestination[] = [
  { id: "overview", label: "Overview", page: HOME_APP_PATH, icon: "home", owns: [HOME_APP_PATH] },
  PROJECTS_TAB,
  { id: "files", label: "Files", page: FILES_APP_PATH, icon: "files", owns: [FILES_APP_PATH] },
  { id: "analytics", label: "Analytics", page: ANALYTICS_APP_PATH, icon: "analytics", owns: [ANALYTICS_APP_PATH] },
];

/**
 * The sidebar, top to bottom: Home, Tasks and Timeline as plain rows, then the
 * Wedding hub group, with Settings and help at the foot. Projects, Files and
 * Analytics are tabs of Home, so Home owns their pages and lights for them.
 * The open project's name above the rows is the switcher (app-sidebar.tsx).
 */
export const HOME_DESTINATION: ShellDestination = {
  id: "home",
  label: "Home",
  page: HOME_APP_PATH,
  icon: "home",
  owns: HOME_TABS.flatMap((tab) => tab.owns),
};

export const PRIMARY_DESTINATIONS: readonly ShellDestination[] = [
  HOME_DESTINATION,
  { id: "tasks", label: "Tasks", page: PRODUCT_APP_PATHS.tasks, icon: "tasks", owns: [PRODUCT_APP_PATHS.tasks] },
  { id: "timeline", label: "Timeline", page: PRODUCT_APP_PATHS.timeline, icon: "timeline", owns: [PRODUCT_APP_PATHS.timeline] },
];

export const WEDDING_HUB_DESTINATION: ShellDestination = {
  id: "wedding-hub",
  label: toolBySlug("wedding-planner")!.name,
  page: WEDDING_HUB_APP_PATH,
  icon: "projects",
  owns: [WEDDING_HUB_APP_PATH],
};

/**
 * The Wedding hub group with no wedding to open: one row to the hub, which
 * lists the wedding Projects or says there are none yet. It uses the tool
 * name the wedding rows use, so demo and real read the same.
 */
export const WEDDING_HUB_ROWS: readonly ShellDestination[] = [
  { ...WEDDING_HUB_DESTINATION, label: "Guests", icon: "guests" },
];

/**
 * The Wedding hub group's rows. Demo lists the three tools on the sample
 * wedding. Real data lists the same three, with the same names, on the open
 * wedding Project (or the first wedding the reader can open). Seating is there
 * before the first guest: it has a first screen for that, and Guests and Money
 * lead to it (24 Dec 2026 decision). With no wedding, the group is the one hub
 * row. The rows are pages: the sidebar puts that wedding in front of them,
 * which may not be the open project.
 */
export function weddingHubRows({ demo, hasWedding }: Readonly<{ demo: boolean; hasWedding: boolean }>): readonly ShellDestination[] {
  return demo || hasWedding ? WEDDING_DESTINATIONS : WEDDING_HUB_ROWS;
}

/** The named groups, in order. Every group can be folded from its heading. */
export const SIDEBAR_GROUPS = [
  { id: "wedding-hub", label: "Wedding hub", folds: true },
] as const;

/**
 * Places with no sidebar row of their own. They still own their pages, so the
 * breadcrumb resolves. My tasks is in Search or jump to.
 *
 * Automations and Apps and tools are not here on purpose (23 Dec 2026): both
 * pages still open from a direct link, and nothing in the app names them.
 */
export const UTILITY_DESTINATIONS: readonly ShellDestination[] = [
  { id: "my-tasks", label: "My tasks", page: MY_WORK_APP_PATH, icon: "myTasks", owns: [MY_WORK_APP_PATH] },
];

/**
 * Guests, Money and Seating, all live (19 Dec 2026), and Run sheet, which
 * only the new tools have: with those off (which.ts) there is no such page.
 * They are listed once, in the Wedding hub group (no longer nested under the
 * Project row, which showed them twice), and in the search as that group lists
 * them (hub-pages.ts).
 */
export const WEDDING_DESTINATIONS: readonly ShellDestination[] = [
  { id: "wedding-guests", label: "Guests", page: WEDDING_GUESTS_APP_PATH, icon: "guests", owns: [WEDDING_GUESTS_APP_PATH] },
  { id: "wedding-money", label: "Money", page: WEDDING_MONEY_APP_PATH, icon: "budget", owns: [WEDDING_MONEY_APP_PATH] },
  { id: "wedding-seating", label: "Seating", page: WEDDING_SEATING_APP_PATH, icon: "seating", owns: [WEDDING_SEATING_APP_PATH] },
  ...(TOOLS_ON ? [{ id: "wedding-run", label: "Run sheet", page: WEDDING_RUN_APP_PATH, icon: "run", owns: [WEDDING_RUN_APP_PATH] } as const] : []),
];

export const FOOTER_DESTINATIONS: readonly ShellDestination[] = [
  { id: "settings", label: "Settings", page: SETTINGS_APP_PATH, icon: "settings", owns: [SETTINGS_APP_PATH, IMPORT_APP_PATH] },
];

const ALL = [...PRIMARY_DESTINATIONS, WEDDING_HUB_DESTINATION, ...UTILITY_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];

/** Home's page is `/`, so it owns itself and nothing under it. */
function ownsPage(page: string, prefix: string): boolean {
  return page === prefix || page.startsWith(`${prefix}/`);
}

/** The one entry of a list a path belongs to; the most specific prefix wins. */
function ownerOf(entries: readonly ShellDestination[], pathname: string): ShellDestination | null {
  const { page } = splitWeddingPath(pathname);
  let best: { entry: ShellDestination; length: number } | null = null;
  for (const entry of entries) {
    for (const prefix of entry.owns) {
      if (ownsPage(page, prefix) && (!best || prefix.length > best.length)) {
        best = { entry, length: prefix.length };
      }
    }
  }
  return best?.entry ?? null;
}

/** The Home tab a path belongs to, or null away from Home. */
export function homeTabForPath(pathname: string): ShellDestination | null {
  return ownerOf(HOME_TABS, pathname);
}

/** The sidebar row that lights up for a path: Home for all four of its tabs. */
export function activeDestinationId(pathname: string): string | null {
  return ownerOf(ALL, pathname)?.id ?? null;
}

/* ── Fold memory ────────────────────────────────────────────────────
   The sidebar keeps one list per browser: a group is listed by its id once
   someone folds it, so an empty list means "as designed" (everything open).
   Ids that no longer name a group (the old "open:initial-setup") are
   ignored. */

/** The entry a group writes to the list when it is folded. */
export function sectionStoreKey(id: string): string {
  return id;
}

/** Whether a group is open, given the stored list. */
export function sectionIsOpen(stored: ReadonlySet<string>, id: string): boolean {
  return !stored.has(id);
}

/** `page` is where it goes, on the open wedding. */
export type Crumb = Readonly<{ label: string; page?: string }>;

export function crumbsForPath(pathname: string): Crumb[] {
  const { page } = splitWeddingPath(pathname);
  const destination = ownerOf(ALL, pathname);
  const crumbs: Crumb[] = [{ label: "Signal Studio", page: HOME_APP_PATH }];
  if (!destination) return crumbs;
  if (WEDDING_DESTINATIONS.includes(destination)) crumbs.push({ label: WEDDING_HUB_DESTINATION.label });
  crumbs.push({ label: destination.label, page: destination.page });
  // Home's own page is its Overview tab, so only the other three add a step.
  const tab = destination === HOME_DESTINATION ? homeTabForPath(pathname) : null;
  if (tab && tab.page !== HOME_APP_PATH) crumbs.push({ label: tab.label, page: tab.page });
  if (page === ARCHIVED_APP_PATH) crumbs.push({ label: "Archive" });
  if (page === IMPORT_APP_PATH) crumbs.push({ label: "Import" });
  if (isTaskPage(page)) crumbs.push({ label: "Task" });
  if (page === PROJECT_SUMMARY_PATH) crumbs.push({ label: "Summary" });
  // A plan's own page names it in its H1; a generic "Plan" crumb was a third
  // name for one thing (founder QA, Dec 2026).
  if (page.startsWith(`${PRODUCT_APP_PATHS.timeline}/audience/`)) crumbs.push({ label: "Page details" });
  return crumbs;
}

/** One task's own address: under Tasks, and not one of its views. */
function isTaskPage(page: string): boolean {
  return page.startsWith(`${PRODUCT_APP_PATHS.tasks}/`) && !Object.values(TASKS_VIEW_PATHS).includes(page);
}
