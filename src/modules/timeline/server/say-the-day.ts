import { bigDayTitle, type BigDayKind } from "@/modules/timeline/server/big-day";
import { opLog, safeError } from "@/server/operational-log";
import { ARCHIVED_PROJECT_REFUSAL } from "@/modules/timeline/server/archived-project-policy";

/**
 * "Say the day": the steps behind the first question on the Timeline.
 *
 * Kept apart from the Server Action so the order of the checks, and the fact
 * that a retry writes nothing twice, can be tested without Next or Clerk.
 */

export type SayTheDayReason =
  | "rate-limited"
  | "unavailable"
  | "archived"
  | "invalid-date"
  | "failed"
  | "no-plan";

export type SayTheDayResult =
  | { ok: true; planSlug: string }
  | { needsConfirm: true }
  | { error: string; reason: SayTheDayReason };

export type SayTheDayOptions = Readonly<{
  /** The owner has already been told the day has passed and chose it anyway. */
  confirmPast?: boolean;
  /** Picks the big day's name. Anything else falls back to the Project name. */
  variant?: BigDayKind;
}>;

export const SAY_THE_DAY_COPY: Record<SayTheDayReason, string> = {
  "rate-limited": "Too many tries. Wait a minute and try again.",
  unavailable: "That didn’t save. Reload the page and try again.",
  archived: ARCHIVED_PROJECT_REFUSAL,
  "invalid-date": "Choose a real calendar date.",
  failed: "That didn’t save. Your date is still here. Try again.",
  "no-plan": "Your date is saved, but the countdown couldn’t start. Reload the page and try again.",
};

/** The hourly limit does not clear in a minute, so it must not say it does. */
export const SAY_THE_DAY_HOURLY_LIMIT_COPY = "Too many tries. Try again a little later.";

const KINDS: readonly BigDayKind[] = ["wedding", "launch", "school", "plain"];

export type SayTheDayDeps = Readonly<{
  requireUser(): Promise<string>;
  clientIp(): Promise<string>;
  /** True when the call is within its limit. */
  allow(bucket: string, key: string, limit: number, seconds: number): Promise<boolean>;
  getWorkspace(slug: string): Promise<{
    slug: string;
    name: string;
    ownerUserId: string;
    suiteWorkspaceId: string | null;
  } | null>;
  /** Proves current Tasks membership of the Project behind this Timeline. */
  resolveContext(
    userId: string,
    tasksWorkspaceId: string,
  ): Promise<{ workspace: { slug: string }; workspaceId: string; archived: boolean } | null>;
  /** Today as YYYY-MM-DD in the reader's time zone. */
  today(): Promise<string>;
  setTargetDate(isoDate: string, tasksWorkspaceId: string): Promise<unknown>;
  ensurePrimaryPlan(workspaceSlug: string, tasksWorkspaceId: string): Promise<string | null>;
  ensureBigDayRow(
    workspaceSlug: string,
    planSlug: string,
    targetDate: string,
    title: string,
  ): Promise<unknown>;
  revalidate(planSlug: string): void;
}>;

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function refuse(reason: SayTheDayReason): SayTheDayResult {
  return { error: SAY_THE_DAY_COPY[reason], reason };
}

export async function sayTheDay(
  deps: SayTheDayDeps,
  workspaceSlug: string,
  isoDate: string,
  options: SayTheDayOptions = {},
): Promise<SayTheDayResult> {
  const userId = await deps.requireUser();

  // Limits come before any read, so a flood costs nothing but the counter.
  const ip = await deps.clientIp();
  if (!(await deps.allow("say-the-day", ip, 20, 3600))) {
    return { error: SAY_THE_DAY_HOURLY_LIMIT_COPY, reason: "rate-limited" };
  }
  if (!(await deps.allow("say-the-day-user", userId, 10, 60))) return refuse("rate-limited");

  // One answer for "not yours" and "not there", so neither can be told apart.
  const workspace =
    typeof workspaceSlug === "string" ? await deps.getWorkspace(workspaceSlug) : null;
  if (!workspace || workspace.ownerUserId !== userId) return refuse("unavailable");
  // The target date belongs to a Project. A Timeline bound to none has no day to say.
  if (!workspace.suiteWorkspaceId) return refuse("unavailable");

  const context = await deps.resolveContext(userId, workspace.suiteWorkspaceId);
  if (!context || context.workspace.slug !== workspace.slug) return refuse("unavailable");
  if (context.archived) return refuse("archived");

  if (!isCalendarDate(isoDate)) return refuse("invalid-date");
  if (isoDate < (await deps.today()) && options?.confirmPast !== true) {
    return { needsConfirm: true };
  }

  try {
    await deps.setTargetDate(isoDate, context.workspaceId);
  } catch {
    return refuse("failed");
  }

  let planSlug: string | null;
  try {
    planSlug = await deps.ensurePrimaryPlan(workspace.slug, context.workspaceId);
  } catch {
    return refuse("failed");
  }
  if (!planSlug) return refuse("no-plan");

  const kind = KINDS.includes(options?.variant as BigDayKind) ? options.variant : undefined;
  try {
    await deps.ensureBigDayRow(workspace.slug, planSlug, isoDate, bigDayTitle(kind, workspace.name));
  } catch (error) {
    // The countdown reads the target date, which is saved. The row is put
    // right the next time the plan opens, so this is not the owner's problem.
    opLog("error", "say-the-day", "big-day row not written", { error: safeError(error) });
  }

  deps.revalidate(planSlug);
  return { ok: true, planSlug };
}
