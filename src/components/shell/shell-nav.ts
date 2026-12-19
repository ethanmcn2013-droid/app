/**
 * The v3 sidebar's destinations and the top bar's breadcrumb, in one place.
 * Pure: no React, so the order and the path ownership can be tested directly.
 */
import type { ShellIconName } from "./shell-icons";
import { LAUNCHER_NAME, toolBySlug } from "./launcher/launcher-catalog";
import { AUTOMATIONS_APP_PATH, AUTOMATIONS_LABEL, WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";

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

/**
 * The sidebar, top to bottom: Home, Analytics, Files; the Workspace trio;
 * actual Projects; then More. Overview is a tab of Home, so Home owns its
 * paths and there is no Overview row.
 */
export const HOME_DESTINATION: ShellDestination = {
  id: "home",
  label: "Home",
  href: "/app/home",
  icon: "home",
  owns: ["/app/home", "/app/signal"],
};

const ANALYTICS_DESTINATION: ShellDestination = {
  id: "analytics", label: "Analytics", href: "/app/analytics", icon: "analytics", owns: ["/app/analytics"],
};

const FILES_DESTINATION: ShellDestination = {
  id: "files", label: "Files", href: "/app/files", icon: "files", owns: ["/app/files"],
};

export const PRIMARY_DESTINATIONS: readonly ShellDestination[] = [HOME_DESTINATION, ANALYTICS_DESTINATION, FILES_DESTINATION];

export const WORKSPACE_DESTINATIONS: readonly ShellDestination[] = [
  { id: "projects", label: "Projects", href: "/app/project", icon: "projects", owns: ["/app/project", "/app/projects", "/app/archived"] },
  { id: "tasks", label: "Tasks", href: "/app/tasks", icon: "tasks", owns: ["/app/tasks", "/app/task"] },
  { id: "timeline", label: "Timeline", href: "/app/timeline", icon: "timeline", owns: ["/app/timeline"] },
];

const AUTOMATIONS_DESTINATION: ShellDestination = {
  id: "automations", label: AUTOMATIONS_LABEL, href: AUTOMATIONS_APP_PATH, icon: "automations", owns: [AUTOMATIONS_APP_PATH],
};

const WEDDING_HUB_DESTINATION: ShellDestination = {
  id: "wedding-hub",
  label: toolBySlug("wedding-planner")!.name,
  href: "/app/tools/wedding-planner",
  icon: "projects",
  owns: ["/app/tools/wedding-planner"],
};

/**
 * Archived from the sidebar (10 Dec 2026): Automations has no sidebar row. It
 * keeps its path, so a direct link still resolves its breadcrumb and active
 * state. Whiteboard, Process map, Docs and Forms were removed with every other
 * unbuilt tool on 11 Dec 2026.
 */
export const MORE_DESTINATIONS: readonly ShellDestination[] = [
  AUTOMATIONS_DESTINATION,
  WEDDING_HUB_DESTINATION,
];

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
  { id: "workspace", label: "Workspace", folds: true },
  { id: "projects", label: "Projects", folds: true },
  { id: "wedding-hub", label: "Wedding hub", folds: true },
] as const;

/**
 * Places with no sidebar row of their own. They still own their paths, so the
 * breadcrumb resolves. Inbox is the top bar's bell; My tasks is in Search or
 * jump to; Chat is the sidebar's Chat group; Apps and tools is the top bar's
 * launcher.
 */
export const UTILITY_DESTINATIONS: readonly ShellDestination[] = [
  { id: "inbox", label: "Inbox", href: "/app/inbox", icon: "inbox", owns: ["/app/inbox"] },
  { id: "my-tasks", label: "My tasks", href: "/app/my-tasks", icon: "myTasks", owns: ["/app/my-tasks", "/app/your-work"] },
  // The label is a literal so the contract can read it; launcher-catalog.test.ts
  // holds it equal to LAUNCHER_NAME.
  { id: "tools", label: "Apps and tools", href: "/app/tools", icon: "apps", owns: ["/app/tools"] },
];

/**
 * Places reached through Apps and tools, not listed in the sidebar. They still
 * own their paths, so the breadcrumb and the active state resolve.
 */
export const TOOL_DESTINATIONS: readonly ShellDestination[] = [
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

const ALL = [...PRIMARY_DESTINATIONS, ...WORKSPACE_DESTINATIONS, ...MORE_DESTINATIONS, ...UTILITY_DESTINATIONS, ...TOOL_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];
const APPS_AND_TOOLS: Crumb = { label: LAUNCHER_NAME, href: "/app/tools" };

function ownsPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** The single destination a path belongs to; the most specific prefix wins. */
function resolveDestinationId(pathname: string): string | null {
  let best: { id: string; length: number } | null = null;
  for (const destination of ALL) {
    for (const prefix of destination.owns) {
      if (ownsPath(pathname, prefix) && (!best || prefix.length > best.length)) {
        best = { id: destination.id, length: prefix.length };
      }
    }
  }
  return best?.id ?? null;
}

const TOOL_IDS = new Set(TOOL_DESTINATIONS.map((destination) => destination.id));

/**
 * The sidebar row that lights up for a path. Overview is a tab of Home, so
 * Home lights for it. A tool reached through Apps and tools (none today)
 * resolves to "tools", which has no row: the breadcrumb says where you are.
 */
export function activeDestinationId(pathname: string): string | null {
  const id = resolveDestinationId(pathname);
  return id && TOOL_IDS.has(id) ? "tools" : id;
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
  const id = resolveDestinationId(pathname);
  const destination = ALL.find((entry) => entry.id === id);
  const crumbs: Crumb[] = [{ label: "Signal Studio", href: "/app/home" }];
  if (!destination) return crumbs;
  // Tools sit one level under Apps and tools.
  if (TOOL_DESTINATIONS.includes(destination)) crumbs.push(APPS_AND_TOOLS);
  if (WEDDING_DESTINATIONS.includes(destination)) crumbs.push({ label: "Wedding tools" });
  crumbs.push({ label: destination.label, href: destination.href });
  if (destination.id === "automations" && pathname !== AUTOMATIONS_APP_PATH) crumbs.push({ label: "Draft" });
  if (destination.id === "tools" && pathname.startsWith("/app/tools/")) {
    const tool = toolBySlug(pathname.slice("/app/tools/".length).split("/")[0] ?? "");
    if (tool) crumbs.push({ label: tool.name });
  }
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
