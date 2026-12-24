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

export const PRODUCT_APP_PATHS: Readonly<Record<ProductId, string>> =
  Object.freeze({
    tasks: "/app/tasks",
    timeline: "/app/timeline",
    signal: "/app/signal",
  });

/**
 * Canonical Tasks view destinations.
 *
 * Keep this map explicit: `/app/timeline` belongs to the Timeline product.
 * Tasks has three views. The retired Schedule view's old address,
 * `/app/tasks/timeline`, redirects to the board and is never emitted.
 */
export const TASKS_VIEW_PATHS: Readonly<Record<TasksViewId, string>> =
  Object.freeze({
    board: PRODUCT_APP_PATHS.tasks,
    list: `${PRODUCT_APP_PATHS.tasks}/list`,
    calendar: `${PRODUCT_APP_PATHS.tasks}/calendar`,
  });

/**
 * One task, opened on its own. The approved focus experience that both the
 * Tasks drawer and other surfaces hand off to, so none invents a path of its own.
 */
export function taskFocusPath(taskId: string): string {
  return `/app/task/${encodeURIComponent(taskId)}`;
}

export const PRODUCT_APP_URLS: Readonly<Record<ProductId, string>> =
  Object.freeze({
    tasks: `${APP_ORIGIN}${PRODUCT_APP_PATHS.tasks}`,
    timeline: `${APP_ORIGIN}${PRODUCT_APP_PATHS.timeline}`,
    signal: `${APP_ORIGIN}${PRODUCT_APP_PATHS.signal}`,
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

/**
 * Home — the authenticated front door. Not a product: Tasks and Timeline
 * are the products. The Full Briefing was retired on 20 October
 * 2026; /app/home/briefing and the legacy /app/signal routes redirect here.
 */
export const HOME_APP_PATH = "/app/home";
export const HOME_APP_URL = `${APP_ORIGIN}${HOME_APP_PATH}`;

/**
 * Project Overview and Your Work. Both routes already exist
 * (`src/app/app/(home)/project`, `src/app/app/your-work`); neither had a typed
 * constant, so callers wrote the literal. Named here because the Active
 * Project destination allowlist must be built from typed constants — an enum
 * of hand-written paths is an enum that can drift from the router.
 */
export const PROJECT_APP_PATH = "/app/project";
/**
 * One Project's own page (11 Dec 2026). `PROJECT_APP_PATH` stays the list of
 * every Project; this page is where opening one lands. It names its Project
 * the way every other surface does: `?workspaceId=` for identity, plus the
 * readable `?project=` hint when a name is known.
 */
export const PROJECT_PAGE_PATH = `${PROJECT_APP_PATH}/overview`;
/** The list's archived section. The sidebar and the archive toast link here. */
export const PROJECTS_ARCHIVED_ANCHOR = "archived-projects";
/** The plural address people type; it redirects to the list. */
export const PROJECTS_ALIAS_PATH = "/app/projects";
/** Settings. Its Project-scoped half acts on the Project in the address, or the Active Project without one. */
export const SETTINGS_APP_PATH = "/app/settings";
/** The currency field in Settings. Money links straight to it. */
export const SETTINGS_CURRENCY_ANCHOR = "project-currency";
export const YOUR_WORK_APP_PATH = "/app/your-work";
/** Assigned work within the selected Project (the existing My work page). */
export const MY_WORK_APP_PATH = "/app/my-tasks";

/** The authenticated suite surfaces the shell can mark as current. */
export type SuiteSurfaceId = "home" | ProductId;

function ownsPath(pathname: string, productPath: string): boolean {
  return pathname === productPath || pathname.startsWith(`${productPath}/`);
}

/**
 * Resolve the active product from a signed-in app pathname.
 *
 * Tasks owns shared operational routes such as `/app/import` and
 * `/app/settings`; sibling modules own only their explicit namespaces.
 */
export function productIdFromAppPath(pathname: string): ProductId {
  for (const productId of ["timeline", "signal"] as const) {
    if (ownsPath(pathname, PRODUCT_APP_PATHS[productId])) return productId;
  }
  return "tasks";
}

/**
 * Resolve the active suite surface (Home included) from a signed-in app
 * pathname. Shell chrome (pills, mobile nav) should prefer this over
 * productIdFromAppPath so Home and the briefing mark Home as current.
 */
export function suiteSurfaceFromAppPath(pathname: string): SuiteSurfaceId {
  if (ownsPath(pathname, HOME_APP_PATH)) return "home";
  return productIdFromAppPath(pathname);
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
export const AUTOMATIONS_APP_PATH = "/app/automations";
export const AUTOMATIONS_LABEL = "Automations";

/** One automation, open on the canvas. */
export function automationPath(automationId: string): string {
  return `${AUTOMATIONS_APP_PATH}/${encodeURIComponent(automationId)}`;
}

/**
 * Wedding tools (design pass, 14 Dec 2026): in-app tools under one wedding
 * Project, never a product of their own. Guests is built; Money and Seating
 * render in review and demo mode only until each gets its own go.
 */
export const WEDDING_GUESTS_APP_PATH = "/app/wedding/guests";
export const WEDDING_MONEY_APP_PATH = "/app/wedding/money";
export const WEDDING_SEATING_APP_PATH = "/app/wedding/seating";
