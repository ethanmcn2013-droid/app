import "server-only";
import { createClient } from "@libsql/client";
import { projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { projectTargetDay } from "@/lib/wedding/wedding-day";
import { opLog, safeError } from "@/server/operational-log";
import { isAuthError } from "./tasks-milestone-source";

/**
 * The target date of Tasks Projects, for a member of each (read-only Turso
 * token). This is the Project's big day: the same `meta` row the Project page
 * writes, or a wedding's one date, so the Timeline counts down to the day
 * every other screen names.
 */

type Execute = (statement: { sql: string; args: string[] }) => Promise<{
  rows: ReadonlyArray<Record<string, unknown>>;
}>;

const text = (value: unknown) => (typeof value === "string" ? value : null);

/** A stored value as `YYYY-MM-DD`, or null when it is empty or not a real day. */
export function normalizeTargetDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const day = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
    ? day
    : null;
}

/**
 * Only Projects the reader is a member of appear in the result; a Project
 * with no target date maps to null. Membership is decided in the SQL, so an
 * id from a query string can never read another Project's date.
 */
export async function readProjectTargetDatesWith(
  execute: Execute,
  clerkId: string,
  workspaceIds: readonly string[],
): Promise<Map<string, string | null>> {
  const ids = [...new Set(workspaceIds.map((id) => id.trim()).filter(Boolean))];
  const out = new Map<string, string | null>();
  if (!clerkId.trim() || ids.length === 0) return out;

  const prefix = projectTargetDateMetaKey("");
  const result = await execute({
    sql: `
      SELECT w.id AS workspace_id, m.value AS target_date,
        w.context_type, w.active_domain, w.template_id, w.primary_date, w.primary_date_label
      FROM users u
      INNER JOIN workspace_members wm ON wm.user_id = u.id
      INNER JOIN workspaces w ON w.id = wm.workspace_id
      LEFT JOIN meta m ON m.key = ? || w.id
      WHERE u.clerk_id = ? AND w.id IN (${ids.map(() => "?").join(", ")})
    `,
    args: [prefix, clerkId, ...ids],
  });
  for (const row of result.rows) {
    const day = projectTargetDay(
      {
        contextType: text(row.context_type),
        activeDomain: text(row.active_domain),
        templateId: text(row.template_id),
        primaryDate: text(row.primary_date),
        primaryDateLabel: text(row.primary_date_label),
      },
      text(row.target_date),
    );
    out.set(String(row.workspace_id), normalizeTargetDate(day));
  }
  return out;
}

/**
 * Null when the read could not be made at all. Callers must treat that as
 * "unknown", never as "no date": it only chooses where the countdown points,
 * so it must not fail a page, and it must not start a write.
 */
export async function readProjectTargetDates(
  clerkId: string,
  workspaceIds: readonly string[],
): Promise<Map<string, string | null> | null> {
  const url = process.env.TASKS_DATABASE_URL;
  const authToken = process.env.TASKS_AUTH_TOKEN;
  if (!url || !authToken) return null;
  if (!clerkId.trim() || workspaceIds.length === 0) return new Map();

  const client = createClient({ url, authToken });
  try {
    return await readProjectTargetDatesWith(
      (statement) => client.execute(statement),
      clerkId,
      workspaceIds,
    );
  } catch (error) {
    if (!isAuthError(error)) {
      opLog("error", "tasks-target-date", "target date lookup failed", { error: safeError(error) });
    }
    return null;
  } finally {
    client.close();
  }
}

/** One Project: its date, null when it has none, undefined when unknown or not a member. */
export async function readProjectTargetDate(
  clerkId: string,
  workspaceId: string,
): Promise<string | null | undefined> {
  const dates = await readProjectTargetDates(clerkId, [workspaceId]);
  return dates?.get(workspaceId);
}
