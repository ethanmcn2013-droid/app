import "server-only";
import { createClient } from "@libsql/client";
import { isAuthError } from "./tasks-milestone-source";
import type { ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";
import { isUnnamedWedding } from "@/server/projects/wedding-name";

/** What a Project is called, and what kind it is. `unnamed` is a wedding nobody has named yet. */
export type TasksProjectIdentity = ProjectTypeFacts & Readonly<{ name: string; unnamed: boolean }>;

/**
 * The current name and type of Tasks Projects, for a member of each (read-only
 * Turso token). Membership is decided in the SQL, so a Project the reader is
 * not in is absent. Null when it cannot be read: this only picks wording, so
 * it must never fail a page.
 */
export async function readTasksProjectIdentities(
  clerkId: string,
  workspaceIds: readonly string[],
): Promise<Map<string, TasksProjectIdentity> | null> {
  const url = process.env.TASKS_DATABASE_URL;
  const authToken = process.env.TASKS_AUTH_TOKEN;
  const ids = [...new Set(workspaceIds.map((id) => id.trim()).filter(Boolean))];
  if (!url || !authToken || !clerkId.trim() || ids.length === 0) return null;

  const client = createClient({ url, authToken });
  try {
    const result = await client.execute({
      sql: `
        SELECT w.id, w.name, w.primary_use_case, w.active_domain, w.template_id, w.context_type,
          o.clerk_id AS owner_clerk_id, o.name AS owner_name
        FROM users u
        INNER JOIN workspace_members wm ON wm.user_id = u.id
        INNER JOIN workspaces w ON w.id = wm.workspace_id
        LEFT JOIN users o ON o.id = w.owner_user_id
        WHERE u.clerk_id = ? AND w.id IN (${ids.map(() => "?").join(", ")})
      `,
      args: [clerkId, ...ids],
    });
    const text = (value: unknown) => (value == null ? null : String(value));
    return new Map(result.rows.map((row) => {
      const project = { id: String(row.id), name: text(row.name) ?? "" };
      const kind = { activeDomain: text(row.active_domain), templateId: text(row.template_id) };
      const facts = {
        ...kind,
        contextType: text(row.context_type),
        ownerClerkId: text(row.owner_clerk_id),
        ownerName: text(row.owner_name),
      };
      return [project.id, {
        ...kind,
        name: project.name,
        unnamed: isUnnamedWedding(project, facts),
        primaryUseCase: text(row.primary_use_case),
      }];
    }));
  } catch (error) {
    if (!isAuthError(error)) console.error("[tasks-workspace-prefs] project type lookup failed");
    return null;
  } finally {
    client.close();
  }
}

/** The current type of one exact Tasks Project, or null when it cannot be read. */
export async function getTasksProjectType(
  clerkId: string,
  workspaceId: string,
): Promise<ProjectTypeFacts | null> {
  const found = (await readTasksProjectIdentities(clerkId, [workspaceId]))?.get(workspaceId.trim());
  if (!found) return null;
  return { primaryUseCase: found.primaryUseCase, activeDomain: found.activeDomain, templateId: found.templateId };
}
