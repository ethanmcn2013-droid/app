/**
 * The v3 sidebar's destinations and the top bar's breadcrumb, in one place.
 * Pure: no React, so the order and the path ownership can be tested directly.
 */
import type { ShellIconName } from "./shell-icons";
import { toolBySlug } from "./launcher/launcher-catalog";
import { HOME_APP_PATH, PROJECT_APP_PATH, WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";

export type ShellDestination = Readonly<{
  id: string;
  label: string;
  href: string;
  icon: ShellIconName;
  /** Paths this destination owns for the active state and the breadcrumb. */
  owns: readonly string[];
  /** Only shown when the viewer can use Messages. */
  requiresMessages?: boolean;
}>;

export const PROJECTS_TAB: ShellDestination = {
  id: "projects",
  label: "Projects",
  href: PROJECT_APP_PATH,
  icon: "projects",
  owns: [PROJECT_APP_PATH, "/app/projects", "/app/archived"],
};

/**
 * Home's four tabs (23 Dec 2026). Each is a page with an address of its own,
 * so a reload, Back and a pasted link land on the same tab. Overview is what
 * Home was before it had tabs.
 */
export const HOME_TABS: readonly ShellDestination[] = [
  { id: "overview", label: "Overview", href: HOME_APP_PATH, icon: "home", owns: [HOME_APP_PATH, "/app/signal"] },
  PROJECTS_TAB,
  { id: "files", label: "Files", href: "/app/files", icon: "files", owns: ["/app/files"] },
  { id: "analytics", label: "Analytics", href: "/app/analytics", icon: "analytics", owns: ["/app/analytics"] },
];

/**
 * The sidebar, top to bottom: Home, Tasks and Timeline as plain rows, then the
 * Wedding hub group, with Settings and help at the foot. Projects, Files and
 * Analytics are tabs of Home, so Home owns their paths and lights for them.
 * The open project's name above the rows is the switcher (app-sidebar.tsx).
 */
export const HOME_DESTINATION: ShellDestination = {
  id: "home",
  label: "Home",
  href: HOME_APP_PATH,
  icon: "home",
  owns: HOME_TABS.flatMap((tab) => tab.owns),
};

export const PRIMARY_DESTINATIONS: readonly ShellDestination[] = [
  HOME_DESTINATION,
  { id: "tasks", label: "Tasks", href: "/app/tasks", icon: "tasks", owns: ["/app/tasks", "/app/task"] },
  { id: "timeline", label: "Timeline", href: "/app/timeline", icon: "timeline", owns: ["/app/timeline"] },
];

const WEDDING_HUB_DESTINATION: ShellDestination = {
  id: "wedding-hub",
  label: toolBySlug("wedding-planner")!.name,
  href: "/app/tools/wedding-planner",
  icon: "projects",
  owns: ["/app/tools/wedding-planner"],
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
 * wedding Project (or the first wedding the reader can open). Seating stays
 * hidden until that wedding has a guest (14 Dec 2026 decision). With no
 * wedding, the group is the one hub row.
 */
export function weddingHubRows({
  demo,
  weddingId,
  hasGuests,
}: Readonly<{ demo: boolean; weddingId: string | null; hasGuests: boolean }>): readonly ShellDestination[] {
  if (demo) return WEDDING_DESTINATIONS;
  if (!weddingId) return WEDDING_HUB_ROWS;
  return WEDDING_DESTINATIONS
    .filter((destination) => destination.id !== "wedding-seating" || hasGuests)
    .map((destination) => ({ ...destination, href: `${destination.href}?workspaceId=${encodeURIComponent(weddingId)}` }));
}

/** The named groups, in order. Every group can be folded from its heading. */
export const SIDEBAR_GROUPS = [
  { id: "wedding-hub", label: "Wedding hub", folds: true },
] as const;

/**
 * Places with no sidebar row of their own. They still own their paths, so the
 * breadcrumb resolves. My tasks is in Search or jump to.
 *
 * Automations and Apps and tools are not here on purpose (23 Dec 2026): both
 * pages still open from a direct link, and nothing in the app names them.
 */
export const UTILITY_DESTINATIONS: readonly ShellDestination[] = [
  { id: "my-tasks", label: "My tasks", href: "/app/my-tasks", icon: "myTasks", owns: ["/app/my-tasks", "/app/your-work"] },
];

/**
 * Wedding tools: Guests, Money and Seating, all live (19 Dec 2026). They are
 * listed once, in the Wedding hub group (no longer nested under the Project
 * row, which showed them twice); Seating shows once the wedding has a guest.
 */
export const WEDDING_DESTINATIONS: readonly ShellDestination[] = [
  { id: "wedding-guests", label: "Guests", href: WEDDING_GUESTS_APP_PATH, icon: "guests", owns: [WEDDING_GUESTS_APP_PATH] },
  { id: "wedding-money", label: "Money", href: WEDDING_MONEY_APP_PATH, icon: "budget", owns: [WEDDING_MONEY_APP_PATH] },
  { id: "wedding-seating", label: "Seating", href: WEDDING_SEATING_APP_PATH, icon: "seating", owns: [WEDDING_SEATING_APP_PATH] },
];

export const FOOTER_DESTINATIONS: readonly ShellDestination[] = [
  { id: "settings", label: "Settings", href: "/app/settings", icon: "settings", owns: ["/app/settings", "/app/import"] },
];

const ALL = [...PRIMARY_DESTINATIONS, WEDDING_HUB_DESTINATION, ...UTILITY_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];

function ownsPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** The one entry of a list a path belongs to; the most specific prefix wins. */
function ownerOf(entries: readonly ShellDestination[], pathname: string): ShellDestination | null {
  let best: { entry: ShellDestination; length: number } | null = null;
  for (const entry of entries) {
    for (const prefix of entry.owns) {
      if (ownsPath(pathname, prefix) && (!best || prefix.length > best.length)) {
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

export type Crumb = Readonly<{ label: string; href?: string }>;

export function crumbsForPath(pathname: string): Crumb[] {
  const destination = ownerOf(ALL, pathname);
  const crumbs: Crumb[] = [{ label: "Signal Studio", href: HOME_APP_PATH }];
  if (!destination) return crumbs;
  if (WEDDING_DESTINATIONS.includes(destination)) crumbs.push({ label: "Wedding tools" });
  crumbs.push({ label: destination.label, href: destination.href });
  // Home's own page is its Overview tab, so only the other three add a step.
  const tab = destination === HOME_DESTINATION ? homeTabForPath(pathname) : null;
  if (tab && tab.href !== HOME_APP_PATH) crumbs.push({ label: tab.label, href: tab.href });
  if (pathname === "/app/archived") crumbs.push({ label: "Archive" });
  if (pathname === "/app/import") crumbs.push({ label: "Import" });
  if (pathname.startsWith("/app/task/")) crumbs.push({ label: "Task" });
  if (/^\/app\/projects\/[^/]+\/summary$/.test(pathname)) crumbs.push({ label: "Summary" });
  if (pathname.startsWith("/app/timeline/") && pathname !== "/app/timeline") {
    // A plan's own page names it in its H1; a generic "Plan" crumb was a
    // third name for one thing (founder QA, Dec 2026).
    const rest = pathname.slice("/app/timeline/".length).split("/")[0] ?? "";
    if (rest === "audience") crumbs.push({ label: "Page details" });
  }
  return crumbs;
}
