import "server-only";
import { createClient } from "@libsql/client";
import { isAuthError } from "./tasks-milestone-source";
import type { ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";

/**
 * The current type of one exact Tasks Project, for a member of it (read-only
 * Turso token). A Timeline row never learns that its Project's type changed,
 * so the type is read from the Project itself. Null when it cannot be read:
 * this only picks a starting value, so it must never fail a page.
 */
export async function getTasksProjectType(
  clerkId: string,
  workspaceId: string,
): Promise<ProjectTypeFacts | null> {
  const url = process.env.TASKS_DATABASE_URL;
  const authToken = process.env.TASKS_AUTH_TOKEN;
  if (!url || !authToken || !clerkId.trim() || !workspaceId.trim()) return null;

  const client = createClient({ url, authToken });
  try {
    const result = await client.execute({
      sql: `
        SELECT w.primary_use_case, w.active_domain, w.template_id
        FROM users u
        INNER JOIN workspace_members wm ON wm.user_id = u.id
        INNER JOIN workspaces w ON w.id = wm.workspace_id
        WHERE u.clerk_id = ? AND w.id = ?
        LIMIT 1
      `,
      args: [clerkId, workspaceId],
    });
    const row = result.rows[0];
    if (!row) return null;
    const text = (value: unknown) => (value == null ? null : String(value));
    return {
      primaryUseCase: text(row.primary_use_case),
      activeDomain: text(row.active_domain),
      templateId: text(row.template_id),
    };
  } catch (error) {
    if (!isAuthError(error)) console.error("[tasks-workspace-prefs] project type lookup failed");
    return null;
  } finally {
    client.close();
  }
}
