/**
 * Old and bare addresses, each to the one page it opens now. This is the table
 * in docs/SUITE_URL_AND_NAMING_CONTRACT.md. Nothing here is ever written.
 *
 * It reads an address and no more. `src/server/projects/wedding-route.ts`
 * finds the wedding and `src/app/app/[[...path]]/page.tsx` forwards.
 */
import { parseProjectId, type ProjectId } from "@/lib/projects/project-ref";

/** The part after `/app/`, or a bare address without its first slash. */
const PAGES: Readonly<Record<string, string>> = {
  "": "/",
  home: "/",
  project: "/projects",
  projects: "/projects",
  "project/overview": "/overview",
  overview: "/overview",
  summary: "/summary",
  files: "/files",
  analytics: "/analytics",
  tasks: "/tasks",
  "tasks/list": "/tasks/list",
  "tasks/calendar": "/tasks/calendar",
  "my-tasks": "/my-tasks",
  "your-work": "/my-tasks",
  archived: "/archived",
  import: "/import",
  timeline: "/timeline",
  "timeline/audience": "/timeline",
  wedding: "/guests",
  "wedding/guests": "/guests",
  "wedding/money": "/money",
  "wedding/seating": "/seating",
  guests: "/guests",
  money: "/money",
  seating: "/seating",
  "run-sheet": "/run-sheet",
  settings: "/settings",
  tools: "/tools",
  "tools/wedding-planner": "/tools/wedding-planner",
  automations: "/automations",
  "review-states/broke": "/review-states/broke",
  "print/board": "/print/board",
  "print/list": "/print/list",
  "print/calendar": "/print/calendar",
  "print/summary": "/print/summary",
  "print/timeline": "/print/board",
  board: "/tasks",
  "tasks/board": "/tasks",
  "tasks/timeline": "/tasks",
  list: "/tasks/list",
  calendar: "/tasks/calendar",
  plan: "/timeline",
};

/** Retired pages. What came after their question mark meant something only to them. */
const RETIRED_TO_HOME = /^(?:signal|home\/briefing|brief|notes|inbox|messages)(?:\/|$)/;

/** Said who or which wedding, or belonged to the older links. `_rsc` is Next's own. */
const DROPPED: ReadonlySet<string> = new Set([
  "workspaceId", "project", "projectId", "projectSlug",
  "planningPeriodId", "sourceProduct", "contextVersion", "_rsc",
]);

/** IDs and short names, as they are stored. An encoded separator can't match. */
const PART = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

export type OldAddress = Readonly<{
  /** The wedding it named, if it named one in the right shape. */
  id: ProjectId | null;
  /** The page, without a wedding in front. */
  page: string;
  /** The view state that stays: "" or "?task=t-1". */
  query: string;
  /** A task it named. With no wedding named, the task's own wedding is the one. */
  task?: string;
  /** A timeline it named, or may have. */
  plan?: string;
}>;

export type AddressQuery = Readonly<Record<string, string | readonly string[] | undefined>>;

/** Everything after the question mark, in order, with `drop` left out. */
export function queryString(query: AddressQuery, drop: ReadonlySet<string> = new Set()): string {
  const kept = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (drop.has(key) || value === undefined) continue;
    for (const item of typeof value === "string" ? [value] : value) kept.append(key, item);
  }
  const text = kept.toString();
  return text ? `?${text}` : "";
}

const one = (value: string | readonly string[] | undefined): string | null => (typeof value === "string" ? value : null);
const part = (value: string | null | undefined): string | undefined => (value && PART.test(value) ? value : undefined);

/** Read an address, or null when it was never one of ours. */
export function readOldAddress(path: readonly string[], query: AddressQuery): OldAddress | null {
  const old = path.join("/");
  // Repeated or misshapen, it named no wedding.
  const id = parseProjectId(one(query.workspaceId));
  if (RETIRED_TO_HOME.test(old)) return { id, page: "/", query: "" };
  // The older context links, which went to My tasks.
  if (old === "" && id && query.contextVersion === "2") return { id, page: "/my-tasks", query: "" };

  const timeline = path[0] === "timeline" || path[0] === "plan";
  const kept = queryString(query, timeline ? new Set([...DROPPED, "open"]) : DROPPED);
  const page = PAGES[old];
  if (page === "/timeline") {
    const plan = part(one(query.projectSlug) ?? one(query.project));
    return { id, page, query: old === "timeline/audience" ? "?share=open" : kept, ...(plan ? { plan } : {}) };
  }
  if (page) {
    const task = page.startsWith("/tasks") ? part(one(query.task)) : undefined;
    return { id, page, query: kept, ...(task ? { task } : {}) };
  }

  const [first, second, third, ...more] = path;
  if (!second || !PART.test(second) || more.length > 0) return null;
  if ((first === "task" || first === "tasks") && !third) return { id, page: `/tasks/${second}`, query: kept, task: second };
  if (first === "automations" && !third) return { id, page: `/automations/${second}`, query: kept };
  if (first === "projects" && third === "summary") {
    const named = parseProjectId(second);
    return named ? { id: named, page: "/summary", query: kept } : null;
  }
  if (!timeline) return null;
  if (second === "audience") return part(third) ? { id, page: `/timeline/audience/${third}`, query: kept } : null;
  if (!third) return { id, page: `/timeline/${second}`, query: kept, plan: second };
  if (third === "preview") return { id, page: `/timeline/${second}`, query: "?view=guest", plan: second };
  if (third === "current-preview") return { id, page: `/timeline/${second}/current-preview`, query: kept, plan: second };
  return null;
}

/**
 * First words that work without a wedding in front. The sign-in gate protects
 * them and sends them to the forwarder. `/settings` is not one: it is the
 * person's own account settings.
 */
export const BARE_PAGE_WORDS = [
  "tasks", "timeline", "guests", "money", "seating", "run-sheet", "projects", "files", "analytics", "overview",
  "summary", "my-tasks", "archived", "import", "tools", "automations", "print",
] as const;

const BARE: ReadonlySet<string> = new Set(BARE_PAGE_WORDS);

export function isBarePage(pathname: string): boolean {
  return BARE.has(pathname.split("/")[1] ?? "");
}
