/**
 * Project Finale against a real SQLite file built by the receipt-backed
 * runner (baseline plus every forward migration, 0048 included). Covers the
 * brief's acceptance criteria for the server: direct calls by members and
 * strangers are refused, empty, open and concurrently changed projects are
 * refused, a retry never duplicates, reopening keeps earlier records, and a
 * completed project refuses task writes while staying readable.
 */

import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq } from "drizzle-orm";
import * as schema from "@/server/db/schema";
import { activities, projectCompletions, tasks, users, workspaceMembers, workspaces } from "@/server/db/schema";
import { completeProject, listProjectCompletions, readEligibilityTasks, reopenProject } from "./completion";
import { proveProjectCapability, type ProjectCapabilityKey } from "@/server/actions/project-authz";
import { readCompletionSummary } from "./completion-summary";
import { eligibilityFingerprint } from "@/lib/projects/completion-eligibility";
import { runMigrations } from "../../../scripts/db/migrate.mjs";

const OWNER = "user-mara";
const COOWNER = "user-finn";
const MEMBER = "user-aoife";
const STRANGER = "user-orla";
const P = "project-orchard";

async function fresh() {
  const dir = mkdtempSync(join(tmpdir(), "signal-finale-"));
  const url = `file:${join(dir, "t.db").replaceAll("\\", "/")}`;
  const client = createClient({ url });
  await runMigrations({ client, databaseUrl: url, environment: "test", executionReceiptPath: undefined });
  const database = drizzle(client, { schema }) as unknown as typeof import("@/server/db").db;
  for (const id of [OWNER, COOWNER, MEMBER, STRANGER]) await database.insert(users).values({ id, email: `${id}@example.test`, color: "#111111", initials: id.slice(5, 7).toUpperCase() } as never);
  await database.insert(workspaces).values({ id: P, slug: "the-orchard", name: "The Orchard, events", ownerUserId: OWNER } as never);
  await database.insert(workspaceMembers).values([
    { workspaceId: P, userId: OWNER, role: "owner" },
    { workspaceId: P, userId: COOWNER, role: "owner" },
    { workspaceId: P, userId: MEMBER, role: "member" },
  ] as never);
  const task = (id: string, lane: string, extra: Record<string, unknown> = {}) =>
    database.insert(tasks).values({ id, title: id, lane, priority: "medium", workspaceId: P, userId: OWNER, ...extra } as never);
  return { client, database, task };
}

async function keyFor(database: Awaited<ReturnType<typeof fresh>>["database"]) {
  return eligibilityFingerprint(await readEligibilityTasks(database, P));
}

test("only owners complete; members and strangers are refused on a direct call", async () => {
  const f = await fresh();
  try {
    await f.task("t1", "done");
    await f.task("t2", "done", { isMilestone: true });
    const fingerprint = await keyFor(f.database);
    for (const actor of [MEMBER, STRANGER]) {
      const r = await completeProject({ actorUserId: actor, projectId: P, idempotencyKey: `key-${actor}-0001`, fingerprint }, f.database);
      assert.deepEqual(r, { ok: false, reason: "refused" });
    }
    assert.equal((await f.database.select().from(projectCompletions)).length, 0);
    const done = await completeProject({ actorUserId: COOWNER, projectId: P, idempotencyKey: "key-finn-0001", fingerprint }, f.database);
    assert.equal(done.ok, true);
    if (!done.ok) return;
    assert.equal(done.record.sequence, 1);
    assert.equal(done.record.metrics.tasks, 2);
    assert.equal(done.record.metrics.milestones, 1);
    assert.equal(done.record.metrics.subtasks, undefined, "no subtasks is left out, never zero");
    assert.equal(done.record.metrics.contributors, undefined, "fewer than two contributors is left out");
  } finally { f.client.close(); }
});

test("empty, open and concurrently changed projects never complete", async () => {
  const f = await fresh();
  try {
    const empty = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-empty-001", fingerprint: "" }, f.database);
    assert.deepEqual(empty, { ok: false, reason: "empty" });
    await f.task("t1", "done");
    await f.task("t2", "todo");
    const open = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-open-0001", fingerprint: await keyFor(f.database) }, f.database);
    assert.deepEqual(open, { ok: false, reason: "open" });
    await f.database.update(tasks).set({ lane: "done" }).where(eq(tasks.id, "t2"));
    const seen = await keyFor(f.database);
    // Someone adds a finished subtask after the owner looked.
    await f.task("t1a", "done", { parentTaskId: "t1" });
    const changed = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-chg-00001", fingerprint: seen }, f.database);
    assert.deepEqual(changed, { ok: false, reason: "changed" });
    // An open subtask keeps the project open.
    await f.database.update(tasks).set({ lane: "todo" }).where(eq(tasks.id, "t1a"));
    const sub = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-sub-00001", fingerprint: await keyFor(f.database) }, f.database);
    assert.deepEqual(sub, { ok: false, reason: "open" });
    assert.equal((await f.database.select().from(projectCompletions)).length, 0);
    const [ws] = await f.database.select({ completedAt: workspaces.completedAt }).from(workspaces).where(eq(workspaces.id, P));
    assert.equal(ws.completedAt, null);
  } finally { f.client.close(); }
});

test("a retry with the same key returns the same record and writes nothing more", async () => {
  const f = await fresh();
  try {
    await f.task("t1", "done");
    const fingerprint = await keyFor(f.database);
    const input = { actorUserId: OWNER, projectId: P, idempotencyKey: "key-retry-001", fingerprint };
    const a = await completeProject(input, f.database);
    const b = await completeProject(input, f.database);
    const c = await completeProject({ ...input, idempotencyKey: "key-retry-002" }, f.database);
    assert.ok(a.ok && b.ok && c.ok);
    if (!a.ok || !b.ok || !c.ok) return;
    assert.equal(a.record.id, b.record.id);
    assert.equal(c.record.id, a.record.id, "a second key on a completed project returns the standing record");
    assert.deepEqual([a.replay, b.replay], [false, true]);
    assert.equal((await f.database.select().from(projectCompletions)).length, 1);
    // A racing writer that slipped past the read still cannot write a second row.
    await assert.rejects(() => f.database.insert(projectCompletions).values({
      id: "racer", workspaceId: P, sequence: 2, completedAt: new Date(), completedBy: OWNER, metrics: "{}", idempotencyKey: "key-retry-001",
    }));
    await assert.rejects(() => f.database.insert(projectCompletions).values({
      id: "racer2", workspaceId: P, sequence: 1, completedAt: new Date(), completedBy: OWNER, metrics: "{}", idempotencyKey: "key-retry-999",
    }));
  } finally { f.client.close(); }
});

test("a completed project is readable but refuses task writes; reopen keeps every record", async () => {
  const f = await fresh();
  try {
    await f.task("t1", "done");
    const first = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-first-001", fingerprint: await keyFor(f.database) }, f.database);
    assert.ok(first.ok);
    const write = await proveProjectCapability(OWNER, P as never, "createOrEditTasks", "defer", f.database);
    assert.equal(write.ok, false, "task writes pause while completed, even under the deferred archive policy");
    // Guests, Money and Seating go on, for everybody who is on it. Nothing else does.
    const may = async (who: string, capability: ProjectCapabilityKey) => { const r = await proveProjectCapability(who, P as never, capability, "enforce", f.database); return r.ok || r.reason; };
    for (const who of [OWNER, COOWNER, MEMBER]) {
      assert.equal(await may(who, "editWedding"), true);
      for (const other of ["createOrEditTasks", "publishTimeline", "curatePrimaryTimeline", "moveIntoPlanningPeriod"] as const) assert.equal(await may(who, other), "forbidden", `${who} ${other}`);
    }
    assert.equal(await may(STRANGER, "editWedding"), "not-a-member");
    await f.database.update(workspaces).set({ archivedAt: new Date() }).where(eq(workspaces.id, P));
    assert.equal(await may(OWNER, "editWedding"), "forbidden", "archived as well, and all of it is shut");
    await f.database.update(workspaces).set({ archivedAt: null }).where(eq(workspaces.id, P));
    const read = await proveProjectCapability(MEMBER, P as never, "open", "defer", f.database);
    assert.equal(read.ok, true);
    assert.equal((await listProjectCompletions(MEMBER, P, f.database))?.length, 1);
    assert.equal(await listProjectCompletions(STRANGER, P, f.database), null);

    assert.deepEqual(await reopenProject({ actorUserId: MEMBER, projectId: P }, f.database), { ok: false, reason: "refused" });
    assert.deepEqual(await reopenProject({ actorUserId: STRANGER, projectId: P }, f.database), { ok: false, reason: "refused" });
    assert.deepEqual(await reopenProject({ actorUserId: OWNER, projectId: P }, f.database), { ok: true, reopened: true });
    assert.deepEqual(await reopenProject({ actorUserId: OWNER, projectId: P }, f.database), { ok: true, reopened: false });
    assert.equal((await proveProjectCapability(OWNER, P as never, "createOrEditTasks", "defer", f.database)).ok, true);

    const second = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-second-01", fingerprint: await keyFor(f.database) }, f.database);
    assert.ok(second.ok);
    if (!first.ok || !second.ok) return;
    assert.equal(second.record.sequence, 2);
    const all = await listProjectCompletions(OWNER, P, f.database);
    assert.deepEqual(all?.map((r) => r.sequence), [2, 1]);
    const original = all?.find((r) => r.sequence === 1);
    assert.equal(original?.completedAt, first.record.completedAt, "reopening never rewrites the earlier snapshot");
    assert.deepEqual(original?.metrics, first.record.metrics);
    assert.ok(original?.reopenedAt);
  } finally { f.client.close(); }
});

test("a malformed key or project id is refused before any read", async () => {
  const f = await fresh();
  try {
    assert.deepEqual(await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "x", fingerprint: "" }, f.database), { ok: false, reason: "refused" });
    assert.deepEqual(await completeProject({ actorUserId: OWNER, projectId: "", idempotencyKey: "key-valid-0001", fingerprint: "" }, f.database), { ok: false, reason: "refused" });
  } finally { f.client.close(); }
});

test("the whole path, read back through the Summary: last tick, complete, member refused, reopen, complete again, two records", async () => {
  const f = await fresh();
  try {
    for (const [id, name] of [[OWNER, "Mara"], [MEMBER, "Aoife"]] as const) await f.database.update(users).set({ name } as never).where(eq(users.id, id));
    await f.task("t1", "done");
    await f.task("menu", "done", { isMilestone: true, dueAt: new Date("2026-08-01T09:00:00Z") });
    await f.task("last", "doing");
    await f.database.insert(activities).values({ id: "a1", workspaceId: P, taskId: "t1", userId: MEMBER, kind: "toggleComplete", payload: { completed: true } } as never);

    // Not yet: one task is open, so nothing completes.
    const early = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-journey-00", fingerprint: await keyFor(f.database) }, f.database);
    assert.deepEqual(early, { ok: false, reason: "open" });

    // Tick the last task. Now the owner can complete.
    await f.database.update(tasks).set({ lane: "done" } as never).where(eq(tasks.id, "last"));
    const fingerprint = await keyFor(f.database);

    // A member's direct call is refused, and writes nothing.
    const refused = await completeProject({ actorUserId: MEMBER, projectId: P, idempotencyKey: "key-journey-m1", fingerprint }, f.database);
    assert.deepEqual(refused, { ok: false, reason: "refused" });
    assert.equal((await f.database.select().from(projectCompletions)).length, 0);

    const first = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-journey-01", fingerprint }, f.database);
    assert.ok(first.ok);

    // The Summary reads the frozen record; a member may read it too.
    const summary = await readCompletionSummary(MEMBER, P, f.database);
    assert.ok(summary);
    assert.equal(summary.completed, true);
    assert.equal(summary.completions.length, 1);
    assert.equal(summary.completions[0]!.completedByName, "Mara");
    assert.equal(summary.completions[0]!.metrics.tasks, 3);
    assert.equal(summary.completions[0]!.metrics.milestones, 1);
    assert.deepEqual(summary.milestones.map((m) => [m.title, m.date?.slice(0, 10)]), [["menu", "2026-08-01"]]);
    assert.deepEqual(summary.people.map((p) => p.name), ["Aoife", "Mara"]);
    assert.equal(await readCompletionSummary(STRANGER, P, f.database), null, "a stranger gets the neutral answer");

    // A member cannot reopen; the owner can.
    assert.deepEqual(await reopenProject({ actorUserId: MEMBER, projectId: P }, f.database), { ok: false, reason: "refused" });
    assert.deepEqual(await reopenProject({ actorUserId: OWNER, projectId: P }, f.database), { ok: true, reopened: true });
    assert.equal((await readCompletionSummary(OWNER, P, f.database))?.completed, false);

    // Complete again: a second record, and the first is kept as it was.
    const second = await completeProject({ actorUserId: OWNER, projectId: P, idempotencyKey: "key-journey-02", fingerprint: await keyFor(f.database) }, f.database);
    assert.ok(second.ok);
    const after = await readCompletionSummary(OWNER, P, f.database);
    assert.deepEqual(after?.completions.map((r) => r.sequence), [2, 1]);
    assert.equal((await f.database.select().from(projectCompletions).where(eq(projectCompletions.workspaceId, P))).length, 2);
    assert.ok(after?.completions[1]!.reopenedAt);
    assert.equal(after?.completions[0]!.reopenedAt, null);
    if (first.ok) assert.deepEqual(after?.completions[1]!.metrics, first.record.metrics);
  } finally { f.client.close(); }
});
