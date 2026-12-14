/**
 * Deleting a Project takes its Timeline with it, and the leftovers of Projects
 * deleted before that can be cleared. Both real services, two real local
 * databases and real files on disk; only Google Drive is stood in for.
 *
 * Runs before 0003 first, then migrates, so the tests are in order.
 */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { after, before, beforeEach, test } from "node:test";
import { createClient, type Client } from "@libsql/client";
import { sql } from "drizzle-orm";

const DIRECTORY = mkdtempSync(join(tmpdir(), "timeline-project-erasure-"));
const REPOSITORY = process.cwd();
for (const name of [
  "BLOB_READ_WRITE_TOKEN", "VERCEL", "TIMELINE_AUTH_TOKEN", "TASKS_AUTH_TOKEN",
  "NEXT_PUBLIC_DEMO_MODE", "DEMO_MODE", "NEXT_PUBLIC_SIGNAL_ACCESS_MODE",
]) delete process.env[name];
process.env.SIGNAL_ACCESS_MODE = "development";
process.env.CRON_SECRET = "synthetic-cron-secret";
const TASKS_URL = pathToFileURL(join(DIRECTORY, "tasks.db")).href;
const TIMELINE_URL = pathToFileURL(join(DIRECTORY, "timeline.db")).href;
process.env.TASKS_DATABASE_URL = TASKS_URL;
process.env.TIMELINE_DATABASE_URL = TIMELINE_URL;

const OWNER = "clerk-owner";
const OTHER = "clerk-other";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

let tasksClient: Client;
let timelineClient: Client;
let tasksDb: typeof import("@/server/db")["db"];
let deletion: typeof import("@/server/connections/project-drive-project-deletion");
let erasure: typeof import("@/server/projects/project-timeline-erasure");
let existence: typeof import("@/server/projects/project-existence");
let orphans: typeof import("./orphan-timelines");
let audience: typeof import("./audience-timeline");
let guest: typeof import("./guest-http");
let migrated = false;

async function migrateTimeline(id: string) {
  const text = readFileSync(join(REPOSITORY, "drizzle-timeline", `${id}.sql`), "utf8").replace(/^﻿/, "");
  for (const statement of text.split("--> statement-breakpoint")) if (statement.trim()) await timelineClient.execute(statement);
}

before(async () => {
  process.chdir(DIRECTORY); // Photos land in this folder's .data/uploads, not the repository's.
  tasksClient = createClient({ url: TASKS_URL });
  timelineClient = createClient({ url: TIMELINE_URL });
  const migrations = join(REPOSITORY, "drizzle");
  for (const file of readdirSync(migrations).filter((name) => /^\d{4}_.+\.sql$/.test(name) && name >= "0014_").sort()) {
    await tasksClient.executeMultiple(readFileSync(join(migrations, file), "utf8"));
  }
  for (const id of ["0000_timeline_baseline", "0001_suite_project_bindings", "0002_master3_presentation"]) await migrateTimeline(id);
  await tasksClient.executeMultiple(`
    INSERT INTO users (id, clerk_id, email, color, initials) VALUES
      ('owner', '${OWNER}', 'owner@example.invalid', '#111', 'OW'),
      ('other', '${OTHER}', 'other@example.invalid', '#222', 'OT');
  `);
  tasksDb = (await import("@/server/db")).db;
  deletion = await import("@/server/connections/project-drive-project-deletion");
  erasure = await import("@/server/projects/project-timeline-erasure");
  existence = await import("@/server/projects/project-existence");
  orphans = await import("./orphan-timelines");
  audience = await import("./audience-timeline");
  guest = await import("./guest-http");
});

after(() => {
  tasksClient.close();
  timelineClient.close();
  process.chdir(REPOSITORY);
  try { rmSync(DIRECTORY, { recursive: true, force: true }); } catch { /* Windows may still hold the handles. */ }
});

const TIMELINE_TABLES = [
  "timeline_share_links", "timeline_guest_news", "timeline_date_photos",
  "timeline_guest_deliveries", "timeline_guest_subscriptions", "timeline_publication_presentation", "timeline_project_presentation",
  "audience_view_receipts", "audience_shares", "timeline_publication_items", "timeline_publications",
  "timeline_source_sync_state", "suite_project_bindings", "comments", "subtasks", "tasks", "node_overlays", "activity",
  "project_sources", "projects", "workspaces",
];
const tables = () => TIMELINE_TABLES.slice(migrated ? 0 : 3);

beforeEach(async () => {
  await timelineClient.execute("PRAGMA foreign_keys = OFF");
  for (const table of tables()) await timelineClient.execute(`DELETE FROM ${table}`);
  await tasksClient.execute("DROP TRIGGER IF EXISTS refuse_delete");
  for (const table of ["meta", "project_drive_operations", "workspace_members", "workspaces"]) await tasksClient.execute(`DELETE FROM ${table}`);
});

/** A Project in Tasks. */
async function project(id: string, options: { archived?: boolean; owner?: string } = {}) {
  const owner = options.owner ?? "owner";
  await tasksClient.batch([
    { sql: "INSERT INTO workspaces (id, slug, name, owner_user_id, archived_at) VALUES (?,?,?,?,?)", args: [id, id, id, owner, options.archived ? 1_700_000_000 : null] },
    { sql: "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (?,?,'owner')", args: [id, owner] },
  ], "write");
}

const token = (slug: string) => hash(`share:${slug}`);

/** A Timeline with one row in every table, a working link, a follower and (after 0003) a photo with both files. */
async function timeline(slug: string, projectId: string | null, options: { owner?: string; planProject?: string | null } = {}) {
  const plan = options.planProject === undefined ? projectId : options.planProject;
  const photo = randomUUID();
  await timelineClient.batch([
    { sql: "INSERT INTO workspaces(slug,name,owner_user_id,suite_workspace_id) VALUES (?,?,?,?)", args: [slug, `Name of ${slug}`, options.owner ?? OWNER, projectId] },
    { sql: "INSERT INTO projects(workspace_slug,slug,name,one_liner,accent,source_tasks_workspace_id) VALUES (?,'plan','Plan','','default',?)", args: [slug, plan] },
    { sql: "INSERT INTO tasks(id,workspace_slug,project_slug,title,description,kind) VALUES (?,?,'plan','Synthetic date','','milestone')", args: [`task-${slug}`, slug] },
    { sql: "INSERT INTO subtasks(id,task_id,workspace_slug,title) VALUES (?,?,?,'Child')", args: [`sub-${slug}`, `task-${slug}`, slug] },
    { sql: "INSERT INTO comments(id,task_id,workspace_slug,body) VALUES (?,?,?,'Comment')", args: [`comment-${slug}`, `task-${slug}`, slug] },
    { sql: "INSERT INTO activity(id,workspace_slug,entity_kind,entity_id,action) VALUES (?,?,'task',?,'created')", args: [`activity-${slug}`, slug, `task-${slug}`] },
    { sql: "INSERT INTO node_overlays(workspace_slug,node_id,label_override) VALUES (?,?,'Override')", args: [slug, `task-${slug}`] },
    { sql: "INSERT INTO project_sources(workspace_slug,project_slug,raw_markdown) VALUES (?,'plan','Source')", args: [slug] },
    { sql: "INSERT INTO timeline_publications(id,workspace_slug,source_workspace_id,source_digest,label,audience_kind,timezone,state) VALUES (?,?,?,'digest','Shared page','couple','Europe/Dublin','published')", args: [`pub-${slug}`, slug, projectId ?? `timeline:${slug}`] },
    { sql: "INSERT INTO timeline_publication_items(public_id,publication_id,title,calendar_date,state,source_relation,source_digest) VALUES (?,?,'Synthetic date','2030-06-01','later',?,'digest')", args: [`item-${slug}`, `pub-${slug}`, `task-${slug}`] },
    { sql: "INSERT INTO audience_shares(id,publication_id,token_hash) VALUES (?,?,?)", args: [`share-${slug}`, `pub-${slug}`, token(slug)] },
    { sql: "INSERT INTO audience_view_receipts(publication_id,session_hash,expires_at) VALUES (?,?,2000000000)", args: [`pub-${slug}`, hash(`session:${slug}`)] },
    { sql: "INSERT INTO timeline_project_presentation(workspace_slug,project_slug,settings_json) VALUES (?,'plan','{}')", args: [slug] },
    { sql: "INSERT INTO timeline_publication_presentation(publication_id,settings_json) VALUES (?,'{}')", args: [`pub-${slug}`] },
    { sql: "INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state) VALUES (?,?,?,'guest@example.invalid',?,'confirmed')", args: [`guest-${slug}`, `pub-${slug}`, token(slug), hash(`email:${slug}`)] },
    { sql: "INSERT INTO timeline_guest_deliveries(id,subscription_id,publication_id,kind,dedupe_key,due_at) VALUES (?,?,?,'update',?,2000000000)", args: [`delivery-${slug}`, `guest-${slug}`, `pub-${slug}`, `dedupe-${slug}`] },
    ...(projectId ? [
      { sql: "INSERT INTO suite_project_bindings(tasks_workspace_id,timeline_workspace_slug,primary_timeline_slug,provenance) VALUES (?,?,'plan','provisioned')", args: [projectId, slug] },
      { sql: "INSERT INTO timeline_source_sync_state(tasks_workspace_id,timeline_workspace_slug,timeline_slug,status) VALUES (?,?,'plan','complete')", args: [projectId, slug] },
    ] : []),
    ...(migrated ? [
      { sql: "INSERT INTO timeline_share_links(share_id,sealed_token) VALUES (?,'sealed')", args: [`share-${slug}`] },
      { sql: "INSERT INTO timeline_guest_news(id,publication_id,node_id,kind,title) VALUES (?,?,?,'date','News')", args: [`news-${slug}`, `pub-${slug}`, `task-${slug}`] },
      { sql: "INSERT INTO timeline_date_photos(id,workspace_slug,project_slug,node_id,state,width,height,bytes_large,bytes_small) VALUES (?,?,'plan',?,'ready',10,10,10,10)", args: [photo, slug, `task-${slug}`] },
    ] : []),
  ], "write");
  const files = (["large", "small"] as const).map((size) => join(DIRECTORY, ".data", "uploads", "timeline-photos", photo, `${size}.webp`));
  if (migrated) for (const file of files) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, slug);
  }
  return { files, bytesLeft: () => files.filter((file) => existsSync(file)).length };
}

async function snapshot() {
  const out: Record<string, string[]> = {};
  for (const table of tables()) {
    out[table] = (await timelineClient.execute(`SELECT * FROM ${table}`)).rows.map((row) => JSON.stringify(row)).sort();
  }
  return out;
}
const linkOf = async (slug: string) => (await audience.resolveAudienceTimelineDigest(token(slug), `pub-${slug}`)).kind;
const projectExists = async (id: string) =>
  (await tasksClient.execute({ sql: "SELECT 1 FROM workspaces WHERE id = ?", args: [id] })).rows.length === 1;
const receipts = async () =>
  (await tasksClient.execute("SELECT key FROM meta WHERE key LIKE 'project-deletion:timeline-erasure:%'")).rows.length;

type Port = import("@/server/projects/project-timeline-erasure").ProjectTimelinePort;
function remove(projectId: string, options: { actor?: string; timeline?: Partial<Port>; later?: boolean; drive?: () => Promise<void> } = {}) {
  return deletion.createProjectDriveProjectDeletionService({
    database: tasksDb,
    revokeExactGrant: options.drive ?? (async () => {}),
    timeline: { ...erasure.projectTimeline, ...options.timeline },
    ...(options.later ? { databaseNowSeconds: () => sql<Date>`unixepoch() + 3600` } : {}),
  }).delete({ workspaceId: projectId, actorUserId: options.actor ?? "owner" });
}

/** A folder where a file should be cannot be unlinked: a real storage failure. */
function jam(file: string) {
  rmSync(file);
  mkdirSync(file);
  return () => rmSync(file, { recursive: true });
}

test("before 0003 has run, deleting a project still erases its timeline", async () => {
  await project("p-a");
  await project("p-b");
  await timeline("b", "p-b");
  const bystander = await snapshot();
  await timeline("a", "p-a");
  assert.equal(await linkOf("a"), "ok");
  await remove("p-a");
  assert.equal(await linkOf("a"), "invalid");
  assert.deepEqual(await snapshot(), bystander);
  assert.equal(await receipts(), 0);
  await migrateTimeline("0003_live_share_photos");
  migrated = true;
});

test("deleting a project erases its whole timeline and nothing of another project's", async () => {
  await project("p-a");
  await project("p-b");
  const kept = await timeline("b", "p-b");
  const bystander = await snapshot();
  const gone = await timeline("a", "p-a");
  assert.equal(await linkOf("a"), "ok");
  assert.equal(gone.bytesLeft(), 2);

  await remove("p-a");

  assert.equal(await projectExists("p-a"), false);
  assert.equal(await linkOf("a"), "invalid", "the link is dead");
  assert.equal(gone.bytesLeft(), 0, "both stored sizes are gone");
  assert.deepEqual(await snapshot(), bystander, "every table holds exactly the other project's rows");
  assert.equal(await linkOf("b"), "ok");
  assert.equal(kept.bytesLeft(), 2);
  assert.equal(await receipts(), 0);
});

test("a project with no timeline deletes as before", async () => {
  await project("p-a");
  await remove("p-a");
  assert.equal(await projectExists("p-a"), false);
  assert.equal(await receipts(), 0);
});

test("the link is already off when the project's rows go", async () => {
  await project("p-a");
  await timeline("a", "p-a");
  let seen: unknown;
  await remove("p-a", {
    timeline: {
      erase: async (id) => {
        seen = { link: await linkOf("a"), project: await projectExists("p-a"), receipts: await receipts() };
        await erasure.projectTimeline.erase(id);
      },
    },
  });
  assert.deepEqual(seen, { link: "revoked", project: false, receipts: 1 });
});

test("a failure after the project has gone leaves a dead link, and the daily job finishes the rest", async () => {
  await project("p-a");
  const photo = await timeline("a", "p-a");
  const unjam = jam(photo.files[0]!);
  await remove("p-a");
  assert.equal(await projectExists("p-a"), false, "the delete itself succeeded");
  assert.notEqual(await linkOf("a"), "ok");
  assert.equal((await timelineClient.execute("SELECT 1 FROM workspaces")).rows.length, 1);
  assert.equal(await receipts(), 1);

  const request = () => guest.handleGuestReminders(new Request("https://timeline.example.invalid/api/timeline/reminders", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  }));
  assert.deepEqual((await (await request()).json()).erasures, { erased: 0, waiting: 1 });
  assert.equal(await receipts(), 1, "still waiting while storage is down");

  unjam();
  assert.deepEqual((await (await request()).json()).erasures, { erased: 1, waiting: 0 });
  assert.equal(photo.bytesLeft(), 0);
  assert.ok(Object.values(await snapshot()).every((rows) => rows.length === 0));
  assert.equal(await receipts(), 0);
});

test("if the links cannot be switched off, the project is kept and can be deleted later", async () => {
  await project("p-a");
  await timeline("a", "p-a");
  const before = await snapshot();
  await assert.rejects(
    remove("p-a", { timeline: { withdraw: async () => { throw new Error("timeline database is down"); } } }),
    (error: unknown) => error instanceof deletion.ProjectDriveProjectDeletionError && error.code === "timeline-unavailable",
  );
  assert.equal(await projectExists("p-a"), true);
  assert.equal(await receipts(), 0);
  assert.deepEqual(await snapshot(), before);

  await remove("p-a", { later: true });
  assert.equal(await projectExists("p-a"), false);
  assert.ok(Object.values(await snapshot()).every((rows) => rows.length === 0));
});

test("if the project's own delete fails at the end, nothing on the timeline is erased", async () => {
  await project("p-a");
  const photo = await timeline("a", "p-a");
  await tasksClient.execute("CREATE TRIGGER refuse_delete BEFORE DELETE ON workspaces BEGIN SELECT RAISE(ABORT, 'refused'); END");
  await assert.rejects(remove("p-a"));
  assert.equal(await projectExists("p-a"), true);
  assert.equal(await receipts(), 0, "no receipt, so nothing may erase it later either");
  assert.deepEqual(await erasure.finishPendingTimelineErasures(), { erased: 0, waiting: 0 });
  assert.equal(photo.bytesLeft(), 2);
  for (const table of ["workspaces", "projects", "tasks", "node_overlays", "timeline_publications", "timeline_guest_subscriptions", "timeline_guest_news", "timeline_date_photos"]) {
    assert.equal((await timelineClient.execute(`SELECT 1 FROM ${table}`)).rows.length, 1, table);
  }
});

test("nobody but the primary owner can set it off", async () => {
  await project("p-a");
  await tasksClient.execute("INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('p-a','other','owner')");
  const photo = await timeline("a", "p-a");
  const before = await snapshot();
  for (const actor of ["other", "nobody"]) {
    await assert.rejects(remove("p-a", { actor }), /not found/i);
  }
  assert.deepEqual(await snapshot(), before);
  assert.equal(await linkOf("a"), "ok");
  assert.equal(photo.bytesLeft(), 2);
  assert.equal(await projectExists("p-a"), true);
});

test("a receipt never erases the timeline of a project that still exists", async () => {
  await project("p-a");
  await timeline("a", "p-a");
  const before = await snapshot();
  await tasksDb.transaction((tx) => erasure.stageTimelineErasure(tx, "p-a"));
  assert.deepEqual(await erasure.finishPendingTimelineErasures(), { erased: 0, waiting: 1 });
  assert.deepEqual(await snapshot(), before);
});

test("an old timeline that also holds another project's plan is kept, with its links off", async () => {
  await project("p-a");
  await project("p-b");
  const photo = await timeline("mixed", "p-a", { planProject: "p-b" });
  await remove("p-a");
  assert.notEqual(await linkOf("mixed"), "ok");
  assert.equal(photo.bytesLeft(), 2);
  assert.equal((await timelineClient.execute("SELECT 1 FROM projects")).rows.length, 1);
  assert.deepEqual(await orphans.findOrphanTimelines(OWNER), [], "project B still exists, so it is no leftover");
});

test("a leftover is found only when its project is proved gone", async () => {
  await project("p-live");
  await project("p-archived", { archived: true });
  await project("p-elsewhere", { owner: "other" });
  await timeline("live", "p-live");
  await timeline("archived", "p-archived");
  await timeline("not-a-member", "p-elsewhere");
  await timeline("standalone", null);
  await timeline("leftover", "p-gone");
  await timeline("somebody-elses", "p-gone-too", { owner: OTHER });

  assert.deepEqual(await orphans.findOrphanTimelines(OWNER), [{ slug: "leftover", name: "Name of leftover" }]);
  assert.deepEqual(
    (await orphans.listedTimelineWorkspaces(OWNER)).map((workspace) => workspace.slug).sort(),
    ["archived", "live", "not-a-member", "standalone"],
  );
  assert.deepEqual(await orphans.findOrphanTimelines("clerk-unknown"), []);
});

test("clearing leftovers erases those, and refuses everything else it is asked for", async () => {
  await project("p-live");
  await project("p-archived", { archived: true });
  await timeline("live", "p-live");
  await timeline("archived", "p-archived");
  await timeline("standalone", null);
  await timeline("somebody-elses", "p-gone-too", { owner: OTHER });
  const everythingElse = await snapshot();
  const photo = await timeline("leftover", "p-gone");
  assert.equal(await linkOf("leftover"), "ok");

  const all = ["live", "archived", "standalone", "somebody-elses", "leftover"];
  assert.deepEqual(await orphans.eraseOrphanTimelines(OWNER, all), { ok: true });
  assert.equal(await linkOf("leftover"), "invalid");
  assert.equal(photo.bytesLeft(), 0);
  assert.deepEqual(await snapshot(), everythingElse);
});

test("a leftover whose photos cannot be deleted loses its link, stays listed, and goes on the next press", async () => {
  const photo = await timeline("leftover", "p-gone");
  const unjam = jam(photo.files[1]!);
  assert.deepEqual(await orphans.eraseOrphanTimelines(OWNER, ["leftover"]), { ok: false });
  assert.notEqual(await linkOf("leftover"), "ok");
  assert.equal((await orphans.findOrphanTimelines(OWNER)).length, 1);
  unjam();
  assert.deepEqual(await orphans.eraseOrphanTimelines(OWNER, ["leftover"]), { ok: true });
  assert.ok(Object.values(await snapshot()).every((rows) => rows.length === 0));
});

test("a failed, partial or wrong Tasks read proves nothing, hides nothing and erases nothing", async () => {
  await timeline("leftover", "p-gone");
  const before = await snapshot();
  const empty = createClient({ url: pathToFileURL(join(DIRECTORY, "empty.db")).href });
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("@/server/db/schema");
  const read = (database: Parameters<typeof existence.provenMissingProjects>[0], clerkId = OWNER) =>
    existence.provenMissingProjects(database, clerkId, ["p-gone"]);
  // No tables at all: the read throws.
  assert.equal(await read(drizzle(empty, { schema })), null);
  // Half a database: the reader is there but the Projects table is not.
  await empty.executeMultiple("CREATE TABLE users (id TEXT PRIMARY KEY, clerk_id TEXT);" + `INSERT INTO users VALUES ('owner','${OWNER}');`);
  assert.equal(await read(drizzle(empty, { schema })), null);
  // A healthy but different database: no Project is there, and neither is the reader.
  await empty.executeMultiple("CREATE TABLE workspaces (id TEXT PRIMARY KEY); DELETE FROM users;");
  assert.equal(await read(drizzle(empty, { schema })), null);
  empty.close();
  // The real one answers.
  assert.deepEqual(await read(tasksDb), new Set(["p-gone"]));

  for (const missingOf of [async () => null, async () => { throw new Error("Tasks is down"); }]) {
    assert.deepEqual(await orphans.findOrphanTimelines(OWNER, missingOf), []);
    assert.deepEqual(await orphans.eraseOrphanTimelines(OWNER, ["leftover"], missingOf), { ok: false });
  }
  assert.deepEqual(await snapshot(), before);
  assert.equal(await linkOf("leftover"), "ok");
});
