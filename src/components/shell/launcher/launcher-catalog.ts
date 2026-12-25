/**
 * The apps and tools catalogue, listed by the `/tools` page. Nothing in the
 * app links there any more (23 Dec 2026): the top bar's button for it is gone,
 * and Automations is on no list. Both pages still open from a direct link.
 * Pure data and pure functions, no React, so the order, the copy and the
 * search ranking are tested directly.
 *
 * Honesty rules (docs/design/v3/launcher.md §9):
 * - Google Drive reflects the build flag only, and is listed only when the
 *   flag is on. Nothing here ever says "Connected", because navigation
 *   cannot know a Project's Drive state without a server round trip and
 *   manage authority.
 * - Only built things are listed. Every "Coming soon" entry (Google Sheets,
 *   Whiteboard, Process map, Docs, Forms) was removed on 11 Dec 2026.
 * - The only external address is the feedback mailbox.
 */
import {
  ANALYTICS_APP_PATH,
  ARCHIVED_APP_PATH,
  FILES_APP_PATH,
  PRODUCT_APP_PATHS,
  PROJECT_APP_PATH,
  PROJECT_PAGE_PATH,
  PROJECT_SUMMARY_PATH,
  SETTINGS_APP_PATH,
} from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";
import type { ShellIconName } from "../shell-icons";

/** Glyphs drawn in launcher-icons.tsx. */
export type ToolGlyph = "rings" | "drive";

export type AppId = "tasks" | "timeline" | "files" | "analytics" | "projects";

export type AppEntry = Readonly<{
  kind: "app";
  id: AppId;
  label: string;
  /** The page it opens, on the open wedding. */
  page: string;
  icon: ShellIconName;
  description: string;
  /** Pages that make this the current app (aria-current). */
  owns: readonly string[];
  /** Only listed when the viewer can use Messages. */
  requiresMessages?: boolean;
  /** Search synonyms. Never displayed. */
  keywords: readonly string[];
  /**
   * Identity hue, 1 to 8 (--v3-project-n): one fixed colour per app, used
   * as a filled tile everywhere the app is offered, so the apps you can use
   * are the most prominent thing in the launcher.
   */
  identity: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}>;

export type ConnectedEntry = Readonly<{
  kind: "connected";
  /** Drive follows NEXT_PUBLIC_PROJECT_DRIVE_UI: listed only when it is on. */
  id: "google-drive";
  label: string;
  description: string;
  icon: ToolGlyph;
  keywords: readonly string[];
}>;

export type ToolEntry = Readonly<{
  kind: "tool";
  slug: string;
  name: string;
  oneLiner: string;
  /** Popover line, 26 characters or fewer so it never truncates. */
  shortLine?: string;
  /** Identity hue, 1 to 8 (--v3-project-n). */
  identity: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  icon: ToolGlyph;
  keywords: readonly string[];
}>;

export type LauncherEntry = AppEntry | ConnectedEntry | ToolEntry;

export const FEEDBACK_EMAIL = "hello@signalstudio.ie";

/** The launcher's one name: trigger, sidebar row, crumb, page title, dialog. */
export const LAUNCHER_NAME = "Apps and tools";

export const APP_ENTRIES: readonly AppEntry[] = [
  {
    kind: "app",
    id: "tasks",
    identity: 1,
    label: "Tasks",
    page: PRODUCT_APP_PATHS.tasks,
    icon: "tasks",
    description: "Plan and track work together",
    owns: [PRODUCT_APP_PATHS.tasks],
    keywords: ["to do", "todo", "checklist", "board", "list", "jobs"],
  },
  {
    kind: "app",
    id: "timeline",
    identity: 3,
    label: "Timeline",
    page: PRODUCT_APP_PATHS.timeline,
    icon: "timeline",
    description: "Dates and the run of the day",
    owns: [PRODUCT_APP_PATHS.timeline],
    keywords: ["schedule", "roadmap", "calendar", "dates", "run sheet", "milestones"],
  },
  {
    kind: "app",
    id: "files",
    identity: 2,
    label: "Files",
    page: FILES_APP_PATH,
    icon: "files",
    description: "Every file in one place",
    owns: [FILES_APP_PATH],
    keywords: ["attachments", "uploads", "photos", "pdf", "contracts"],
  },
  {
    kind: "app",
    id: "analytics",
    identity: 4,
    label: "Analytics",
    page: ANALYTICS_APP_PATH,
    icon: "analytics",
    description: "See how the work is going",
    owns: [ANALYTICS_APP_PATH],
    keywords: ["reports", "charts", "stats", "insights", "numbers", "progress"],
  },
  {
    kind: "app",
    id: "projects",
    identity: 6,
    label: "Projects",
    page: PROJECT_APP_PATH,
    icon: "projects",
    description: "Every project you are part of",
    owns: [PROJECT_APP_PATH, PROJECT_PAGE_PATH, PROJECT_SUMMARY_PATH, ARCHIVED_APP_PATH],
    keywords: ["project", "events", "clients", "archive"],
  },
];

export const CONNECTED_ENTRIES: readonly ConnectedEntry[] = [
  {
    kind: "connected",
    id: "google-drive",
    label: "Google Drive",
    description: "Keep Project files in your Drive",
    icon: "drive",
    keywords: ["drive", "google", "storage", "folder", "cloud"],
  },
];

export const TOOL_ENTRIES: readonly ToolEntry[] = [
  {
    kind: "tool",
    slug: "wedding-planner",
    name: "Wedding hub",
    oneLiner: "Guests, Money, Seating and Run sheet for your weddings.",
    shortLine: "Guests, money, seating and the day",
    identity: 8,
    icon: "rings",
    keywords: ["wedding", "wedding planner", "guest list", "guests", "rsvp", "replies", "money", "budget", "payments", "seating", "tables", "run sheet", "order of the day", "marriage"],
  },
];

export function toolBySlug(slug: string): ToolEntry | null {
  return TOOL_ENTRIES.find((tool) => tool.slug === slug) ?? null;
}

export function appById(id: AppId): AppEntry {
  return APP_ENTRIES.find((app) => app.id === id)!;
}

/**
 * The apps of the approved navigation (2 Oct 2026), in the sidebar's order.
 * The launcher lists these first, as "Your apps".
 */
export const FEATURED_APP_IDS: readonly AppId[] = ["projects", "tasks", "timeline", "files", "analytics"];

/** "Your apps": the approved navigation's apps, in the sidebar's order. */
export function featuredApps(): AppEntry[] {
  return FEATURED_APP_IDS.map(appById);
}

/** The apps a viewer can open, in catalogue order. */
export function visibleApps(messagesEnabled: boolean): AppEntry[] {
  return APP_ENTRIES.filter((app) => !app.requiresMessages || messagesEnabled);
}

export type DriveRowState = Readonly<{ label: string; page: string }>;

/** What the Drive row says. Reads the build flag only; never "Connected".
 *  Null when the flag is off: the row is not listed at all. */
export function driveRowState(flagOn: boolean): DriveRowState | null {
  return flagOn ? { label: "Set up in Settings", page: SETTINGS_APP_PATH } : null;
}

/** The connections a viewer is offered: Drive only when its flag is on. */
export function connectedEntries(driveFlag: boolean): ConnectedEntry[] {
  return driveFlag ? [...CONNECTED_ENTRIES] : [];
}

/** The app that owns an address, for the current-app marker. */
export function currentAppId(pathname: string): AppId | null {
  const { page } = splitWeddingPath(pathname);
  let best: { id: AppId; length: number } | null = null;
  for (const app of APP_ENTRIES) {
    for (const prefix of app.owns) {
      const owns = page === prefix || page.startsWith(`${prefix}/`);
      if (owns && (!best || prefix.length > best.length)) best = { id: app.id, length: prefix.length };
    }
  }
  return best?.id ?? null;
}

// ── Search ─────────────────────────────────────────────────────────────

/** Lower case, accents folded, whitespace collapsed (same as task search). */
export function normalizeLauncherText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLocaleLowerCase("en-IE")
    .replace(/\s+/g, " ")
    .trim();
}

export function entryLabel(entry: LauncherEntry): string {
  return entry.kind === "tool" ? entry.name : entry.label;
}

export function entryDescription(entry: LauncherEntry): string {
  return entry.kind === "tool" ? entry.oneLiner : entry.description;
}

export function entryKey(entry: LauncherEntry): string {
  return entry.kind === "tool" ? `tool:${entry.slug}` : `${entry.kind}:${entry.id}`;
}

/**
 * Rank entries for a query. Lower is better:
 * 0 label starts with the query, 1 a word in the label starts with it,
 * 2 a keyword or synonym matches, 3 the description contains it.
 * Ties keep catalogue order. No match, no entry.
 */
export function rankLauncher<T extends LauncherEntry>(query: string, entries: readonly T[]): T[] {
  const needle = normalizeLauncherText(query);
  if (!needle) return [...entries];
  const scored: Array<{ entry: T; score: number; index: number }> = [];
  entries.forEach((entry, index) => {
    const label = normalizeLauncherText(entryLabel(entry));
    let score: number | null = null;
    if (label.startsWith(needle)) score = 0;
    else if (label.split(" ").some((word) => word.startsWith(needle))) score = 1;
    else if (
      entry.keywords.some((keyword) => {
        const normal = normalizeLauncherText(keyword);
        return normal.startsWith(needle) || normal.split(" ").some((word) => word.startsWith(needle));
      })
    ) {
      score = 2;
    } else if (needle.length >= 3 && normalizeLauncherText(entryDescription(entry)).includes(needle)) {
      score = 3;
    }
    if (score !== null) scored.push({ entry, score, index });
  });
  return scored
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((item) => item.entry);
}

// ── Feedback mail ──────────────────────────────────────────────────────

const MAX_QUERY_IN_SUBJECT = 60;

/** Zero-result link: the typed query, and nothing about the viewer. */
export function toolRequestHref(query: string): string {
  const trimmed = query.trim().slice(0, MAX_QUERY_IN_SUBJECT);
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`Tool request: ${trimmed}`)}`;
}

/** The general "Missing something?" link. */
export function feedbackHref(): string {
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent("Tool request")}&body=${encodeURIComponent("What would you use it for?")}`;
}
