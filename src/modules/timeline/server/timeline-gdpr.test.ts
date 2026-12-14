import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql } from "drizzle-orm";
import ts from "typescript";
import * as schema from "./db/timeline-schema";

// Photo files go to this checkout's git-ignored uploads folder, never a store.
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.VERCEL;

const require = createRequire(import.meta.url);
const { runTimelineMigrations } = require("../../../../scripts/db/timeline-migrate.mjs") as {
  runTimelineMigrations: (options: { client: ReturnType<typeof createClient>; environment: string; databaseUrl: string; releaseSha: string }) => Promise<unknown>;
};
type Database = ReturnType<typeof drizzle<typeof schema>>;
function load<T>(relative: string, database: Database): T {
  const file = new URL(relative, import.meta.url);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const sourceRequire = createRequire(file);
  const loaded = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (name: string) => name.endsWith("/timeline-client") ? { db: database } : sourceRequire(name),
    loaded, loaded.exports,
  );
  return loaded.exports as T;
}
const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function cleanupTimelineFixture(
  directory: string,
  close: () => void,
  remove: (path: string) => void = path => rmSync(path, { recursive: true, force: true }),
  platform: NodeJS.Platform = process.platform,
) {
  // Called by finally only after the awaited test body settles. A close failure
  // is not a cleanup lock and must propagate, just like an assertion failure.
  close();
  try { remove(directory); }
  catch (error) {
    const failure = error as NodeJS.ErrnoException & { path?: unknown };
    const knownPath = typeof failure?.path === "string" && win32.isAbsolute(failure.path)
      && [directory, win32.join(directory, "timeline.db")].some(path =>
        win32.toNamespacedPath(path).toLowerCase() === win32.toNamespacedPath(failure.path as string).toLowerCase());
    // libSQL may retain the disposable handle after close on Windows: Node22
    // reports EBUSY on the file, while Node24 may report EPERM on its directory.
    // Keep those files for OS/process cleanup; never retry deletion externally.
    if (platform !== "win32" || !knownPath || !["EBUSY", "EPERM"].includes(failure?.code ?? "")) throw error;
  }
}

async function fixture(foreignKeys: boolean, legacy = false) {
  const directory = mkdtempSync(join(tmpdir(), "timeline-erasure-"));
  const databaseUrl = pathToFileURL(join(directory, "timeline.db")).href;
  const client = createClient({ url: databaseUrl });
  if (legacy) {
    await client.executeMultiple(readFileSync(new URL("../../../../drizzle-timeline/0000_timeline_baseline.sql", import.meta.url), "utf8"));
  } else {
    await runTimelineMigrations({ client, environment: "test", databaseUrl, releaseSha: "synthetic-module-lifecycle" });
  }
  await client.execute(`PRAGMA foreign_keys=${foreignKeys ? "ON" : "OFF"}`);
  for (const [slug, owner, state] of [["a-active", "clerk-a", "active"], ["a-orphaned", "clerk-a", "orphaned"], ["a-retired", "clerk-a", "retired"], ["b", "clerk-b", "active"]]) {
    // Synthetic custody material is hashed in snapshots, never emitted as rows.
    await client.batch([
      { sql: "INSERT INTO workspaces(slug,name,owner_user_id,suite_workspace_id) VALUES (?,?,?,?)", args: [slug, slug, owner, `tasks-${slug}`] },
      { sql: "INSERT INTO projects(workspace_slug,slug,name,one_liner,accent,source_tasks_workspace_id) VALUES (?,'plan','Plan','','default',?)", args: [slug, `tasks-${slug}`] },
      { sql: "INSERT INTO tasks(id,workspace_slug,project_slug,title,description) VALUES (?,?,'plan','Synthetic task','')", args: [`task-${slug}`, slug] },
      { sql: "INSERT INTO subtasks(id,task_id,workspace_slug,title) VALUES (?,?,?,'Synthetic child')", args: [`sub-${slug}`, `task-${slug}`, slug] },
      { sql: "INSERT INTO comments(id,task_id,workspace_slug,body) VALUES (?,?,?,'Synthetic comment')", args: [`comment-${slug}`, `task-${slug}`, slug] },
      { sql: "INSERT INTO activity(id,workspace_slug,entity_kind,entity_id,action) VALUES (?,?,'task',?,'created')", args: [`activity-${slug}`, slug, `task-${slug}`] },
      { sql: "INSERT INTO node_overlays(workspace_slug,node_id,label_override) VALUES (?,?,'Synthetic override')", args: [slug, `task-${slug}`] },
      { sql: "INSERT INTO project_sources(workspace_slug,project_slug,raw_markdown) VALUES (?,'plan','Synthetic source')", args: [slug] },
      { sql: "INSERT INTO timeline_publications(id,workspace_slug,source_workspace_id,source_digest,label,audience_kind,timezone) VALUES (?,?,?,'digest','Synthetic publication','guests','UTC')", args: [`pub-${slug}`, slug, `tasks-${slug}`] },
      { sql: "INSERT INTO timeline_publication_items(public_id,publication_id,title,state,source_relation,source_digest) VALUES (?,?,'Synthetic item','published','relation','digest')", args: [`item-${slug}`, `pub-${slug}`] },
      { sql: "INSERT INTO audience_shares(id,publication_id,token_hash) VALUES (?,?,?)", args: [`share-${slug}`, `pub-${slug}`, sha(["synthetic-share", slug])] },
      { sql: "INSERT INTO audience_view_receipts(publication_id,session_hash,expires_at) VALUES (?,?,2000000000)", args: [`pub-${slug}`, sha(["synthetic-session", slug])] },
      ...(!legacy ? [
        { sql: "INSERT INTO timeline_project_presentation(workspace_slug,project_slug,settings_json) VALUES (?,'plan','{}')", args: [slug] },
        { sql: "INSERT INTO timeline_publication_presentation(publication_id,settings_json) VALUES (?,'{}')", args: [`pub-${slug}`] },
        { sql: "INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state) VALUES (?,?,?,'synthetic@example.invalid',?,'confirmed')", args: [`guest-${slug}`, `pub-${slug}`, sha(["synthetic-share", slug]), sha(["synthetic-email", slug])] },
        { sql: "INSERT INTO timeline_guest_deliveries(id,subscription_id,publication_id,kind,dedupe_key,due_at) VALUES (?,?,?,'update',?,2000000000)", args: [`delivery-${slug}`, `guest-${slug}`, `pub-${slug}`, `dedupe-${slug}`] },
        { sql: "INSERT INTO timeline_share_links(share_id,sealed_token) VALUES (?,'synthetic-sealed-copy')", args: [`share-${slug}`] },
        { sql: "INSERT INTO timeline_guest_news(id,publication_id,node_id,kind,title) VALUES (?,?,?,'date','Synthetic news')", args: [`news-${slug}`, `pub-${slug}`, `task-${slug}`] },
        { sql: "INSERT INTO suite_project_bindings(tasks_workspace_id,timeline_workspace_slug,primary_timeline_slug,state,provenance) VALUES (?,?,'plan',?,'legacy_exact')", args: [`tasks-${slug}`, slug, state] },
        { sql: "INSERT INTO timeline_source_sync_state(tasks_workspace_id,timeline_workspace_slug,timeline_slug,status) VALUES (?,?,'plan','complete')", args: [`tasks-${slug}`, slug] },
      ] : []),
    ], "write");
  }
  const db = new Proxy(drizzle(client, { schema }), {
    get(target, property) {
      if (property === "transaction") return async (operation: Parameters<Database["transaction"]>[0]) => {
        // libSQL hands off its connection to each transaction, then reconnects.
        // Set and prove the intended pragma on EVERY owning transaction.
        await client.execute(`PRAGMA foreign_keys=${foreignKeys ? "ON" : "OFF"}`);
        return target.transaction(async tx => {
          const [mode] = await tx.all<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`);
          assert.equal(mode.foreign_keys, foreignKeys ? 1 : 0);
          return operation(tx);
        });
      };
      const value = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  const gdpr = load<typeof import("./timeline-gdpr")>("./timeline-gdpr.ts", db);
  const tables = (await client.execute("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).rows.map(r => String(r.name));
  async function snapshot(bystanderOnly = false) {
    const result: Record<string, { count: number; sha256: string }> = {};
    for (const table of tables) {
      const column = table === "workspaces" ? "slug"
        : ["suite_project_bindings", "timeline_source_sync_state"].includes(table) ? "timeline_workspace_slug"
        : ["timeline_publication_items", "audience_shares", "audience_view_receipts", "timeline_publication_presentation", "timeline_guest_subscriptions", "timeline_guest_deliveries", "timeline_guest_news"].includes(table) ? "publication_id"
        : table === "timeline_share_links" ? "share_id"
        : "workspace_slug";
      const metadata = table === "signal_timeline_schema_migrations";
      const where = bystanderOnly && !metadata ? ` WHERE ${column}='${column === "publication_id" ? "pub-b" : column === "share_id" ? "share-b" : "b"}'` : "";
      const rows = (await client.execute(`SELECT * FROM "${table}"${where}`)).rows;
      result[table] = { count: rows.length, sha256: sha(rows.map(r => JSON.stringify(r)).sort()) };
    }
    return result;
  }
  return { client, db, gdpr, tables, snapshot, cleanup() {
    cleanupTimelineFixture(directory, () => client.close());
  } };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;
/** One ready photo for each workspace, with both of its files really on disk. */
async function photoFiles(f: Fixture) {
  const ids = new Map<string, string>();
  const folder = (id: string) => join(process.cwd(), ".data", "uploads", "timeline-photos", id);
  const path = (id: string, size: "large" | "small") => join(folder(id), `${size}.webp`);
  for (const slug of ["a-active", "a-orphaned", "a-retired", "b"]) {
    const id = randomUUID();
    ids.set(slug, id);
    mkdirSync(folder(id), { recursive: true });
    for (const size of ["large", "small"] as const) writeFileSync(path(id, size), `${size} ${slug}`);
    await f.client.execute({
      sql: "INSERT INTO timeline_date_photos(id,workspace_slug,project_slug,node_id,state,width,height,bytes_large,bytes_small) VALUES (?,?,'plan',?,'ready',10,10,10,10)",
      args: [id, slug, `task-${slug}`],
    });
  }
  return {
    id: (slug: string) => ids.get(slug)!,
    path,
    cleanup() { for (const id of ids.values()) rmSync(folder(id), { recursive: true, force: true }); },
  };
}

for (const foreignKeys of [true, false]) {
  test(`Timeline erasure removes all owned children and binding states; bystander/idempotence/Clerk identity (FK ${foreignKeys})`, async () => {
    const f = await fixture(foreignKeys);
    const stored = await photoFiles(f);
    try {
      assert.equal((await f.client.execute("PRAGMA foreign_key_check")).rows.length, 0);
      const before = await f.snapshot();
      const bystander = await f.snapshot(true);
      assert.equal(Object.keys(before).length, 22, "normalized baseline, Master3 contact custody, live share and owning ledger");
      assert.ok(Object.values(before).every(t => t.count > 0));
      assert.deepEqual(await f.gdpr.eraseForUser("tasks-a-active"), { ok: true });
      assert.deepEqual(await f.snapshot(), before, "a Tasks project id is not Timeline owner identity");
      if (!foreignKeys) {
        // FK-off legacy orphan still has an exact owning workspace.
        await f.client.execute("PRAGMA foreign_keys=OFF");
        await f.client.execute("INSERT INTO subtasks(id,task_id,workspace_slug,title) VALUES ('orphan','missing','a-active','Synthetic orphan')");
      }
      const exportedB = await f.gdpr.exportForUser("clerk-b");
      assert.equal(exportedB.available, true);
      if (exportedB.available) {
        assert.equal(exportedB.projectPresentation.length, 1);
        assert.equal(exportedB.publicationPresentation.length, 1);
        assert.equal(exportedB.datePhotos.length, 1);
      }
      const exportHash = sha(exportedB);
      assert.doesNotMatch(JSON.stringify(exportedB), /tokenHash|sessionHash|leaseToken|sealedToken|synthetic-sealed-copy|synthetic@example.invalid/);
      assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
      assert.deepEqual(await f.snapshot(), bystander, "every table retains exactly the bystander's rows and migration ledger");
      assert.equal(sha(await f.gdpr.exportForUser("clerk-b")), exportHash);
      assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
      assert.deepEqual(await f.gdpr.eraseForUser("absent-clerk"), { ok: true });
      assert.deepEqual(await f.snapshot(), bystander);
      assert.equal((await f.client.execute("PRAGMA foreign_key_check")).rows.length, 0);
      assert.equal((await f.client.execute("PRAGMA integrity_check")).rows[0].integrity_check, "ok");
    } finally { stored.cleanup(); f.cleanup(); }
  });

  test(`late Timeline delete failure rolls back all prior child sweeps and permits retry (FK ${foreignKeys})`, async () => {
    const f = await fixture(foreignKeys);
    try {
      const before = await f.snapshot();
      const bystander = await f.snapshot(true);
      await f.client.execute("CREATE TRIGGER synthetic_late_failure BEFORE DELETE ON projects WHEN OLD.workspace_slug='a-retired' BEGIN SELECT RAISE(ABORT,'synthetic-late-delete-failure'); END");
      const result = await f.gdpr.eraseForUser("clerk-a");
      assert.equal(result.ok, false);
      assert.deepEqual(await f.snapshot(), before, "failed erasure must retain all rows, including token/session custody");
      await f.client.execute("DROP TRIGGER synthetic_late_failure");
      assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
      assert.deepEqual(await f.snapshot(), bystander);
    } finally { f.cleanup(); }
  });

  test(`verified pre-0001 tables remain erasable with explicit child cleanup (FK ${foreignKeys})`, async () => {
    const f = await fixture(foreignKeys, true);
    try {
      assert.equal(f.tables.length, 12);
      const bystander = await f.snapshot(true);
      assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
      assert.deepEqual(await f.snapshot(), bystander);
      assert.equal((await f.client.execute("PRAGMA foreign_key_check")).rows.length, 0);
    } finally { f.cleanup(); }
  });
}

test("Timeline ownership selection and metadata failure occur inside the owning transaction; operational failure never means legacy absence", async () => {
  const f = await fixture(true);
  try {
    const before = await f.snapshot();
    let metadataRead = false;
    const guarded = new Proxy(f.db, {
      get(target, property) {
        if (property === "select") throw Error("Owner/ID selection escaped the erasure transaction");
        if (property === "transaction") return (operation: Parameters<Database["transaction"]>[0]) => target.transaction(tx => operation(new Proxy(tx, {
          get(inner, key) {
            if (key === "all") return async () => { metadataRead = true; throw Error("synthetic metadata read unavailable"); };
            const value = Reflect.get(inner, key);
            return typeof value === "function" ? value.bind(inner) : value;
          },
        })));
        const value = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const gdpr = load<typeof import("./timeline-gdpr")>("./timeline-gdpr.ts", guarded);
    assert.equal((await gdpr.eraseForUser("clerk-a")).ok, false);
    assert.equal(metadataRead, true);
    assert.deepEqual(await f.snapshot(), before);
  } finally { f.cleanup(); }
});

test("partial normalized schema is not accepted as the pre-0001 compatibility mode", async () => {
  const f = await fixture(false);
  try {
    await f.client.execute("DROP TABLE timeline_source_sync_state");
    const before = sha((await f.client.execute("SELECT * FROM workspaces")).rows);
    assert.equal((await f.gdpr.eraseForUser("clerk-a")).ok, false);
    assert.equal(sha((await f.client.execute("SELECT * FROM workspaces")).rows), before);
    assert.equal(Number((await f.client.execute("SELECT count(*) n FROM subtasks")).rows[0].n), 4);
  } finally { f.cleanup(); }
});

test("partial live share schema fails closed without deleting any owner data", async () => {
  const f = await fixture(false);
  try {
    await f.client.execute("DROP TABLE timeline_date_photos");
    const before = sha((await f.client.execute("SELECT * FROM workspaces")).rows);
    const result = await f.gdpr.eraseForUser("clerk-a");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /live share erasure schema is incomplete/);
    assert.equal(sha((await f.client.execute("SELECT * FROM workspaces")).rows), before);
    assert.equal(Number((await f.client.execute("SELECT count(*) n FROM timeline_share_links")).rows[0].n), 4);
  } finally { f.cleanup(); }
});

test("erasure deletes stored photo files before anything else, keeps another owner's, and can be retried", async () => {
  const f = await fixture(true);
  const stored = await photoFiles(f);
  try {
    const [active, orphaned] = [stored.id("a-active"), stored.id("a-orphaned")];
    const before = await f.snapshot();
    const bystander = await f.snapshot(true);
    // A folder where a file should be cannot be unlinked: a real storage failure.
    rmSync(stored.path(orphaned, "large"));
    mkdirSync(stored.path(orphaned, "large"));
    const failed = await f.gdpr.eraseForUser("clerk-a");
    assert.equal(failed.ok, false);
    const { timeline_date_photos: photosAfter, ...restAfter } = await f.snapshot();
    const { timeline_date_photos: photosBefore, ...restBefore } = before;
    assert.deepEqual(restAfter, restBefore, "nothing else is erased while a file remains");
    assert.equal(photosAfter.count, photosBefore.count, "every row is kept, so every file can still be found");
    const states = (await f.client.execute("SELECT DISTINCT state FROM timeline_date_photos WHERE workspace_slug<>'b'")).rows;
    assert.deepEqual(states.map(row => row.state), ["removing"], "none of them can be served any more");

    rmSync(stored.path(orphaned, "large"), { recursive: true });
    assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
    for (const id of [active, orphaned, stored.id("a-retired")]) {
      for (const size of ["large", "small"] as const) assert.equal(existsSync(stored.path(id, size)), false);
    }
    assert.deepEqual(await f.snapshot(), bystander);
    for (const size of ["large", "small"] as const) assert.equal(existsSync(stored.path(stored.id("b"), size)), true);
  } finally { stored.cleanup(); f.cleanup(); }
});

test("a photo added while its owner is being erased stops the erasure instead of losing its files", async () => {
  const f = await fixture(true);
  const stored = await photoFiles(f);
  try {
    const before = await f.snapshot();
    let transactions = 0;
    const racing = new Proxy(f.db, {
      get(target, property) {
        if (property === "transaction") return async (operation: Parameters<Database["transaction"]>[0]) => {
          // The second transaction is the sweep. Its files have just been deleted.
          if (++transactions === 2) await f.client.execute({
            sql: "INSERT INTO timeline_date_photos(id,workspace_slug,project_slug,node_id) VALUES (?,'a-active','plan','late')",
            args: [randomUUID()],
          });
          return target.transaction(operation);
        };
        const value = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const result = await load<typeof import("./timeline-gdpr")>("./timeline-gdpr.ts", racing).eraseForUser("clerk-a");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /photo files must be erased/);
    assert.equal((await f.snapshot()).workspaces.sha256, before.workspaces.sha256);
    const bystander = await f.snapshot(true);
    assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true }, "the retry covers the late photo too");
    assert.deepEqual(await f.snapshot(), bystander);
  } finally { stored.cleanup(); f.cleanup(); }
});

test("an export carries the owner's photos, news and link dates, never a link or another owner's data", async () => {
  const f = await fixture(true);
  const stored = await photoFiles(f);
  try {
    const exported = await f.gdpr.exportForUser("clerk-a");
    assert.ok(exported.available);
    assert.deepEqual(exported.shareLinks.map(link => Object.keys(link).sort()), Array(3).fill(["createdAt", "shareId"]));
    assert.deepEqual(exported.guestNews.map(news => news.id).sort(), ["news-a-active", "news-a-orphaned", "news-a-retired"]);
    assert.equal(exported.datePhotos.length, 3);
    for (const photo of exported.datePhotos) {
      assert.equal(photo.id, stored.id(photo.workspaceSlug));
      assert.equal(photo.file?.contentType, "image/webp");
      assert.equal(Buffer.from(photo.file!.base64, "base64").toString(), `large ${photo.workspaceSlug}`);
    }
    assert.doesNotMatch(JSON.stringify(exported), /sealedToken|synthetic-sealed-copy/);
    assert.equal("incomplete" in exported, false);
    assert.ok(exported.datePhotos.every(photo => !("fileMissing" in photo)));
    // One missing file must not cost the owner the rest of their export.
    rmSync(stored.path(stored.id("a-active"), "large"));
    const partial = await f.gdpr.exportForUser("clerk-a");
    assert.ok(partial.available);
    assert.deepEqual(partial.datePhotos.filter(photo => photo.file === null).map(photo => photo.workspaceSlug), ["a-active"]);
    // Nor may the gap pass for a complete export.
    assert.match(partial.incomplete ?? "", /^1 photo could not be read/);
    assert.deepEqual(partial.datePhotos.filter(photo => photo.fileMissing).map(photo => photo.workspaceSlug), ["a-active"]);

    await f.client.execute("DROP TABLE timeline_date_photos");
    assert.deepEqual(await f.gdpr.exportForUser("clerk-a"), { available: false, reason: "Timeline live share export schema is incomplete" });
    await f.client.executeMultiple("DROP TABLE timeline_share_links; DROP TABLE timeline_guest_news;");
    const early = await f.gdpr.exportForUser("clerk-a");
    assert.ok(early.available, "an export still works before the migration");
    assert.deepEqual([early.shareLinks, early.guestNews, early.datePhotos], [[], [], []]);
  } finally { stored.cleanup(); f.cleanup(); }
});

test("partial Master3 schema fails closed without deleting any owner data", async () => {
  const f = await fixture(false);
  try {
    await f.client.execute("DROP TABLE timeline_guest_deliveries");
    const before = sha((await f.client.execute("SELECT * FROM timeline_guest_subscriptions")).rows);
    assert.equal((await f.gdpr.eraseForUser("clerk-a")).ok, false);
    assert.equal(sha((await f.client.execute("SELECT * FROM timeline_guest_subscriptions")).rows), before);
    assert.equal(Number((await f.client.execute("SELECT count(*) n FROM workspaces")).rows[0].n), 4);
  } finally { f.cleanup(); }
});

test("held sync lease loses its compare-and-set after erasure without recreating state", async () => {
  const f = await fixture(true);
  try {
    const sync = load<typeof import("./sync/sync-state")>("./sync/sync-state.ts", f.db);
    const lease = await sync.acquireSyncLease({ tasksWorkspaceId: "tasks-a-active", timelineWorkspaceSlug: "a-active", timelineSlug: "plan" });
    assert.ok(lease);
    assert.deepEqual(await f.gdpr.eraseForUser("clerk-a"), { ok: true });
    const after = await f.snapshot();
    assert.equal(await f.db.transaction(tx => sync.commitSyncGeneration(tx, lease, { status: "complete", sourceCount: 1, importedCount: 1 })), false);
    assert.deepEqual(await f.snapshot(), after);
  } finally { f.cleanup(); }
});

test("normalized names occupied by views are not exact legacy absence", async () => {
  const f = await fixture(true, true);
  try {
    await f.client.executeMultiple("CREATE VIEW suite_project_bindings AS SELECT 1; CREATE VIEW timeline_source_sync_state AS SELECT 1;");
    const before = await f.snapshot();
    assert.equal((await f.gdpr.eraseForUser("clerk-a")).ok, false);
    assert.deepEqual(await f.snapshot(), before);
  } finally { f.cleanup(); }
});

test("fixture cleanup retains only known Windows post-close locked paths", () => {
  const directory = "C:\\synthetic-temp\\timeline-erasure-fixture";
  for (const code of ["EBUSY", "EPERM"]) {
    for (const path of [directory, win32.join(directory, "timeline.db"), win32.toNamespacedPath(directory)]) {
      const calls: string[] = [];
      cleanupTimelineFixture(directory, () => { calls.push("close"); }, removed => {
        assert.equal(removed, directory);
        calls.push("remove");
        throw Object.assign(new Error("synthetic locked handle"), { code, path });
      }, "win32");
      assert.deepEqual(calls, ["close", "remove"]);
    }
  }
});

test("fixture cleanup propagates other codes, unknown paths and non-Windows failures", () => {
  const directory = "C:\\synthetic-temp\\timeline-erasure-fixture";
  for (const [platform, code, path] of [
    ["linux", "EBUSY", directory], ["darwin", "EPERM", directory],
    ["win32", "EIO", directory], ["win32", "EACCES", directory],
    ["win32", "EBUSY", undefined], ["win32", "EPERM", "timeline.db"],
    ["win32", "EBUSY", `${directory}-bystander\\timeline.db`],
    ["win32", "EPERM", win32.join(directory, "unrelated.db")],
  ] as const) {
    const failure = Object.assign(new Error("synthetic unexpected cleanup failure"), { code, path });
    assert.throws(() => cleanupTimelineFixture(directory, () => {}, () => { throw failure; }, platform), error => error === failure);
  }
});

test("fixture cleanup never treats client-close errors as retained-file success", () => {
  const directory = "C:\\synthetic-temp\\timeline-erasure-fixture";
  const failure = Object.assign(new Error("synthetic close failure"), { code: "EBUSY", path: directory });
  let removed = false;
  assert.throws(() => cleanupTimelineFixture(directory, () => { throw failure; }, () => { removed = true; }, "win32"), error => error === failure);
  assert.equal(removed, false);
});

test("a retained Windows file cannot turn a rejected awaited assertion into a pass", async () => {
  const directory = "C:\\synthetic-temp\\timeline-erasure-fixture";
  const failure = new assert.AssertionError({ message: "synthetic assertion must survive cleanup" });
  const calls: string[] = [];
  await assert.rejects(async () => {
    try {
      await Promise.resolve();
      calls.push("assertion");
      throw failure;
    } finally {
      cleanupTimelineFixture(directory, () => { calls.push("close"); }, () => {
        calls.push("remove");
        throw Object.assign(new Error("synthetic retained file"), { code: "EBUSY", path: win32.join(directory, "timeline.db") });
      }, "win32");
    }
  }, error => error === failure);
  assert.deepEqual(calls, ["assertion", "close", "remove"]);
});
