import { BARE_HOME, HOME_PAGE, splitWeddingPath } from "@/lib/projects/wedding-address";
import suiteContracts from "./suite-contracts.v1.json";

export type ProductId = "tasks" | "timeline" | "signal";
export type TasksViewId = "board" | "list" | "calendar";

const suiteProducts = suiteContracts.products;

export const STUDIO_ORIGIN = (
  process.env.NEXT_PUBLIC_STUDIO_URL ?? suiteContracts.origins.marketing
).replace(/\/$/, "");

export const APP_ORIGIN = (
  process.env.NEXT_PUBLIC_APP_URL ??
  suiteContracts.origins.app
).replace(/\/$/, "");

export const PRODUCT_MARKETING_URLS: Readonly<Record<ProductId, string>> =
  Object.freeze({
    tasks: `${STUDIO_ORIGIN}/tasks`,
    timeline: `${STUDIO_ORIGIN}/timeline`,
    signal: `${STUDIO_ORIGIN}/signal`,
  });

/*
 * Pages. Every signed-in page sits under a wedding: `/{wedding}{page}`. The
 * constants here are the page half. `weddingUrl`, or `useWeddingUrl` and
 * `WeddingLink` in a component, puts the wedding in front. Without one a page
 * is a bare address, which forwards to the last wedding the person chose.
 */

/** Each product's own page. Signal's is Home. */
export const PRODUCT_APP_PATHS: Readonly<Record<ProductId, string>> =
  Object.freeze({
    tasks: "/tasks",
    timeline: "/timeline",
    signal: HOME_PAGE,
  });

/** The three Tasks views. The retired Schedule view's address goes to the board. */
export const TASKS_VIEW_PATHS: Readonly<Record<TasksViewId, string>> =
  Object.freeze({
    board: PRODUCT_APP_PATHS.tasks,
    list: `${PRODUCT_APP_PATHS.tasks}/list`,
    calendar: `${PRODUCT_APP_PATHS.tasks}/calendar`,
  });

/** One task, open over the board. For every link inside the app. */
export function taskFocusPath(taskId: string): string {
  return `${PRODUCT_APP_PATHS.tasks}?task=${encodeURIComponent(taskId)}`;
}

/** One task as a link to send someone. It opens the same thing. */
export function taskLinkPath(taskId: string): string {
  return `${PRODUCT_APP_PATHS.tasks}/${encodeURIComponent(taskId)}`;
}

export const PRODUCT_APP_URLS: Readonly<Record<ProductId, string>> =
  Object.freeze({
    tasks: `${APP_ORIGIN}${PRODUCT_APP_PATHS.tasks}`,
    timeline: `${APP_ORIGIN}${PRODUCT_APP_PATHS.timeline}`,
    signal: `${APP_ORIGIN}${BARE_HOME}`,
  });

export const TASKS_PUBLIC_ORIGIN =
  process.env.NEXT_PUBLIC_TASKS_PUBLIC_URL ??
  suiteProducts.tasks.publicOrigin;

export const TIMELINE_PUBLIC_ORIGIN =
  process.env.NEXT_PUBLIC_TIMELINE_SITE_URL ??
  suiteProducts.timeline.publicOrigin;

export const STUDIO_URL = STUDIO_ORIGIN;
/**
 * Pricing lives on the umbrella only. This host stopped serving `/pricing`
 * in the 2026-08-12 estate consolidation, so in-app upgrade prompts must
 * link out rather than to a local path that now 308s.
 */
export const PRICING_URL = `${STUDIO_ORIGIN}/pricing`;
/**
 * `IOS_APP_URL` was retired in the 2026-08-12 estate consolidation. The
 * umbrella stopped serving `/ios`, so every caller now links the umbrella
 * root (`STUDIO_URL`) rather than a path that 308s. Reinstate a typed
 * constant here when the iPhone app has a real destination.
 */
export const CONTACT_EMAIL = "hello@signalstudio.ie";
export const APP_DOMAIN = new URL(APP_ORIGIN).hostname;
export const TASKS_PUBLIC_DOMAIN = new URL(TASKS_PUBLIC_ORIGIN).hostname;

/** Home, the first page of a wedding. Not a product: Tasks and Timeline are. */
export const HOME_APP_PATH = HOME_PAGE;
export const HOME_APP_URL = `${APP_ORIGIN}${BARE_HOME}`;

/** Every project the reader belongs to. */
export const PROJECT_APP_PATH = "/projects";
/** The wedding's own page: its day, its people and its facts. */
export const PROJECT_PAGE_PATH = "/overview";
/** The one place a wedding's date is set, whichever page leads there. A venue's wedding has a form for it, any other a picker. */
export const WEDDING_DATE_PAGE = `${PROJECT_PAGE_PATH}?set=target#wedding-date`;
/** What was finished in this wedding, kept for good. */
export const PROJECT_SUMMARY_PATH = "/summary";
/** The list's archived section. The sidebar and the archive toast link here. */
export const PROJECTS_ARCHIVED_ANCHOR = "archived-projects";
/** Settings for the wedding. A bare `/settings` is the person's own account settings. */
export const SETTINGS_APP_PATH = "/settings";
/** The currency field in Settings. Money links straight to it. */
export const SETTINGS_CURRENCY_ANCHOR = "project-currency";
/** The reader's own tasks in this wedding. */
export const MY_WORK_APP_PATH = "/my-tasks";
export const FILES_APP_PATH = "/files";
export const ANALYTICS_APP_PATH = "/analytics";
/** Archived tasks. Archived projects are a section of `PROJECT_APP_PATH`. */
export const ARCHIVED_APP_PATH = "/archived";
export const IMPORT_APP_PATH = "/import";

/** The authenticated suite surfaces the shell can mark as current. */
export type SuiteSurfaceId = "home" | ProductId;

function ownsPath(pathname: string, productPath: string): boolean {
  return pathname === productPath || pathname.startsWith(`${productPath}/`);
}

/** Every Tasks view. Studio Floor carries its own spine, its own header and
 *  its own dock — the design's central claim is one spine, so the Studio Bar
 *  and the product rail stand down here rather than stacking a second one. */
export function isFloorPath(pathname: string): boolean {
  return ownsPath(splitWeddingPath(pathname).page, PRODUCT_APP_PATHS.tasks);
}

/**
 * Which product a signed-in address is in. Tasks owns the shared pages, such
 * as Import and Settings.
 */
export function productIdFromAppPath(pathname: string): ProductId {
  return ownsPath(splitWeddingPath(pathname).page, PRODUCT_APP_PATHS.timeline) ? "timeline" : "tasks";
}

/** Which place in the app a signed-in address is, Home included. */
export function suiteSurfaceFromAppPath(pathname: string): SuiteSurfaceId {
  return splitWeddingPath(pathname).page === HOME_APP_PATH ? "home" : productIdFromAppPath(pathname);
}

export function taskUrl(path = ""): string {
  if (!path) return APP_ORIGIN;
  return `${APP_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Marketing deep link, pre-selects onboarding segment after sign-up. */
export function tasksSignUpUrl(useCase?: string | null): string {
  if (!useCase) return `${APP_ORIGIN}/sign-up`;
  return `${APP_ORIGIN}/sign-up?use=${encodeURIComponent(useCase)}`;
}

export function tasksWelcomeUrl(useCase?: string | null): string {
  if (!useCase) return `${APP_ORIGIN}/welcome`;
  return `${APP_ORIGIN}/welcome?use=${encodeURIComponent(useCase)}`;
}

/** @deprecated Use an explicit app, public, or marketing contract. */
export const TASKS_URL = TASKS_PUBLIC_ORIGIN;
/** @deprecated Use APP_DOMAIN or TASKS_PUBLIC_DOMAIN explicitly. */
export const TASKS_DOMAIN = TASKS_PUBLIC_DOMAIN;
/** @deprecated Use TIMELINE_PUBLIC_ORIGIN for artifacts. */
export const TIMELINE_URL = TIMELINE_PUBLIC_ORIGIN;
/** @deprecated Use PRODUCT_MARKETING_URLS or PRODUCT_APP_URLS. */
export const SIGNAL_URL = PRODUCT_MARKETING_URLS.signal;

/**
 * Automations: a preview surface inside the signed-in app, not a product.
 * Drafts are kept in the browser and nothing runs yet, so there is no public
 * or marketing address. The sidebar and any link use these, never a literal.
 */
export const AUTOMATIONS_APP_PATH = "/automations";
export const AUTOMATIONS_LABEL = "Automations";

/** One automation, open on the canvas. */
export function automationPath(automationId: string): string {
  return `${AUTOMATIONS_APP_PATH}/${encodeURIComponent(automationId)}`;
}

/** The Wedding hub: Guests, Money, Seating and Run sheet. Never a product of their own. */
export const WEDDING_GUESTS_APP_PATH = "/guests";
export const WEDDING_MONEY_APP_PATH = "/money";
export const WEDDING_SEATING_APP_PATH = "/seating";
export const WEDDING_RUN_APP_PATH = "/run-sheet";
/** In front of the word in a family's own link: the page where they answer. */
export const WEDDING_REPLY_PATH = "/reply";
/** The same for the run sheet, and whoever holds it on the day. */
export const WEDDING_DAY_PATH = "/day";
/** Beside its pages: what keeps one of them on the phone for where there is no signal. */
export const WEDDING_DAY_WORKER_PATH = "/day/worker.js";
/** Every app and tool, in one list. */
export const TOOLS_APP_PATH = "/tools";
/** The list of the reader's weddings, each opening its guest list. */
export const WEDDING_HUB_APP_PATH = `${TOOLS_APP_PATH}/wedding-planner`;
