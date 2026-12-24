import { test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { freshMemoryDb } from "@/server/db/memory-test-db";
import { tasks } from "@/server/db/schema";
import { listProjectCatalogRows } from "@/server/projects/catalog";
import { resolveActiveProjectForRouteWith } from "@/server/projects/resolve";
import type { ProjectSummary } from "@/lib/projects/project-ref";
import { projectOfTaskWith, type TaskProjectDeps } from "./task-project";

/**
 * An old link to a task opens the task's own Project, not the last one chosen.
 *
 * Proved against a real schema-baseline database rather than a stub, so the
 * membership join that does the authorizing is the one that ships. The reader
 * belongs to two active Projects and an archived one, and not to a fourth.
 */
async function fixture() {
  const harness = await freshMemoryDb();
  await harness.client.executeMultiple(`
    INSERT INTO users (id, clerk_id, color, initials) VALUES
      ('me', 'clerk-me', 'black', 'ME'),
      ('stranger', 'clerk-stranger', 'blue', 'ST');

    INSERT INTO workspaces
      (id, slug, name, owner_user_id, planning_period_id, context_type, position, archived_at, revision, created_at)
    VALUES
      ('ws-a', 'a', 'Project A', 'me', NULL, 'project', 1000, NULL, 1, 1700000000),
      ('ws-b', 'b', 'Project B', 'me', NULL, 'project', 2000, NULL, 1, 1700000000),
      ('ws-old', 'old', 'Archived project', 'me', NULL, 'project', 3000, 1699000000, 1, 1690000000),
      ('ws-x', 'x', 'Someone else', 'stranger', NULL, 'project', 1000, NULL, 1, 1700000000);

    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES
      ('ws-a', 'me', 'owner'),
      ('ws-b', 'me', 'owner'),
      ('ws-old', 'me', 'owner'),
      ('ws-x', 'stranger', 'owner');

    INSERT INTO tasks (id, workspace_id, title, lane, priority, archived_at) VALUES
      ('t-in-a', 'ws-a', 'Task in A', 'todo', 'medium', NULL),
      ('t-in-b', 'ws-b', 'Task in B', 'todo', 'medium', NULL),
      ('t-archived', 'ws-b', 'Archived task in B', 'todo', 'medium', 1699000000),
      ('t-in-old', 'ws-old', 'Task in an archived project', 'todo', 'medium', NULL),
      ('t-in-x', 'ws-x', 'Task nobody may see', 'todo', 'medium', NULL);
  `);
  return harness;
}

type Harness = Awaited<ReturnType<typeof fixture>>;

/** Production-shaped: `authorize` runs the real resolver over the real database. */
function deps(harness: Harness, actorUserId: string): TaskProjectDeps<ProjectSummary> {
  return {
    loadTaskProject: async (id) => {
      const [row] = await harness.db
        .select({ workspaceId: tasks.workspaceId, archivedAt: tasks.archivedAt })
        .from(tasks)
        // isolation-ok: this read exists to LEARN the tenant, which is the
        // value a predicate would have to guess. Nothing from the row reaches
        // a caller before `authorize` proves membership of it.
        .where(eq(tasks.id, id));
      return row?.workspaceId ? { workspaceId: row.workspaceId, archived: row.archivedAt !== null } : null;
    },
    authorize: async (storedWorkspaceId) => {
      const { state } = await resolveActiveProjectForRouteWith(
        harness.db,
        { actorUserId, requestedWorkspaceId: storedWorkspaceId },
        listProjectCatalogRows,
      );
      return state.kind === "ready" || state.kind === "archived" ? { kind: state.kind, project: state.project } : { kind: state.kind };
    },
  };
}

test("REGRESSION: a task in another Project the reader belongs to opens that Project", async () => {
  const harness = await fixture();
  const found = await projectOfTaskWith("t-in-b", deps(harness, "me"));
  assert.equal(found?.project.id, "ws-b");
  assert.equal(found?.project.name, "Project B");
  assert.equal(found?.archived, false);
});

test("archived tasks and archived Projects still open", async () => {
  const harness = await fixture();
  const archived = await projectOfTaskWith("t-archived", deps(harness, "me"));
  assert.deepEqual([archived?.project.id, archived?.archived], ["ws-b", true]);
  assert.equal((await projectOfTaskWith("t-in-old", deps(harness, "me")))?.project.id, "ws-old");
});

test("EXISTENCE LEAK: a task the reader may not see and one that isn't there are the same answer", async () => {
  const harness = await fixture();
  for (const id of ["t-in-x", "t-does-not-exist", ""]) {
    assert.equal(await projectOfTaskWith(id, deps(harness, "me")), null, id);
  }
});
