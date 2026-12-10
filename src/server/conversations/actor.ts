import "server-only";
import type { ConversationDatabaseAdapter } from "./database";

/*
 * Clerk id to app user id, for the task comment runtime. Lifted unchanged
 * from the chat service when chat was removed on 9 December 2026.
 */
function isTransientDatabaseError(error: unknown): boolean {
  const candidate = error as { code?: unknown; message?: unknown };
  return /SQLITE_BUSY|DATABASE_BUSY|database is locked|conversation_database_unavailable/i.test(
    `${candidate?.code ?? ""} ${candidate?.message ?? ""}`,
  );
}

const ACTOR_SQL = "SELECT id FROM users WHERE clerk_id = ? LIMIT 1";

export function createConversationActorResolver(adapter: ConversationDatabaseAdapter) {
  return async function resolveActor(clerkId: string): Promise<string | null> {
    if (typeof clerkId !== "string" || clerkId.length < 3 || clerkId.length > 256) return null;
    if (!adapter.available) return null;
    try {
      if (adapter.readStatement) {
        const user = await adapter.readStatement({ sql: ACTOR_SQL, args: [clerkId] });
        return user.rows[0] ? String(user.rows[0].id) : null;
      }
      const result = await adapter.transaction("read", async (executor) => {
        const user = await executor.execute({ sql: ACTOR_SQL, args: [clerkId] });
        return { ok: true as const, value: user.rows[0] ? String(user.rows[0].id) : null };
      });
      return result.ok ? result.value : null;
    } catch (error) {
      if (isTransientDatabaseError(error)) return null;
      throw error;
    }
  };
}
