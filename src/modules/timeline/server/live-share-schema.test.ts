import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./db/timeline-schema";

process.env.TIMELINE_DATABASE_URL = "file::memory:";

const BEFORE = ["0000_timeline_baseline", "0001_suite_project_bindings", "0002_master3_presentation"];
const LIVE_SHARE = "0003_live_share_photos";
const SETS = "0004_date_photo_sets";

async function apply(client: Client, ids: readonly string[]) {
  for (const id of ids) {
    await client.executeMultiple(fs.readFileSync(`drizzle-timeline/${id}.sql`, "utf8").replace(/^\uFEFF/, ""));
  }
}

async function withDatabase(
  operation: (client: Client, database: ReturnType<typeof open>) => Promise<void>,
) {
  // A file, not :memory:, because libSQL gives each transaction its own connection.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "timeline-live-share-"));
  const client = createClient({ url: pathToFileURL(path.join(directory, "fixture.db")).href });
  try {
    await apply(client, BEFORE);
    await client.executeMultiple(`
      INSERT INTO timeline_publications (id, workspace_slug, source_workspace_id, source_digest, label, audience_kind, timezone, state)
        VALUES ('page', 'glenmara-house', 'tasks', 'digest', 'The plan', 'couple', 'Europe/Dublin', 'published');
      INSERT INTO audience_shares (id, publication_id, token_hash) VALUES ('share', 'page', 'hash');
    `);
    await operation(client, open(client));
  } finally {
    client.close();
    try {
      fs.rmSync(directory, { recursive: true, force: true });
    } catch { /* libSQL may keep the file open after close on Windows. */ }
  }
}
function open(client: Client) {
  return drizzle(client, { schema });
}

test("every new table reads as unavailable before the migration, and as data after it", async () => withDatabase(async (client, database) => {
  const { datePhotoSetsAvailable, liveShareSchemaAvailable, withLiveShareSchema } = await import("./live-share-schema");
  const readers = {
    links: () => database.select().from(schema.timelineShareLinks),
    news: () => database.select().from(schema.timelineGuestNews),
    photos: () => database.select().from(schema.timelineDatePhotos),
  };

  assert.equal(await liveShareSchemaAvailable(database), false);
  assert.equal(await datePhotoSetsAvailable(database), false);
  for (const [name, read] of Object.entries(readers)) {
    let ran = false;
    const result = await withLiveShareSchema<unknown>(() => { ran = true; return read(); }, database);
    assert.deepEqual(result, { status: "unavailable" }, name);
    assert.equal(ran, false, `${name} must not be queried`);
  }
  // What a shared page reads today is unaffected by the new definitions.
  assert.equal((await database.select().from(schema.timelinePublications)).length, 1);
  assert.equal((await database.select().from(schema.audienceShares)).length, 1);

  // No restart: the same process sees the tables as soon as they exist.
  await apply(client, [LIVE_SHARE]);
  assert.equal(await liveShareSchemaAvailable(database), true);
  // A date's photos come as a set only once 0004 has run, asked the same way.
  assert.equal(await datePhotoSetsAvailable(database), false);
  await apply(client, [SETS]);
  assert.equal(await datePhotoSetsAvailable(database), true);
  for (const [name, read] of Object.entries(readers)) {
    assert.deepEqual(await withLiveShareSchema<unknown>(read, database), { status: "available", value: [] }, name);
  }
}));

test("a partial schema or a view in a table's place is unavailable", async () => withDatabase(async (client, database) => {
  const { liveShareSchemaAvailable } = await import("./live-share-schema");
  await apply(client, [LIVE_SHARE]);
  await client.execute("DROP TABLE timeline_date_photos");
  assert.equal(await liveShareSchemaAvailable(database), false);
  await client.execute("CREATE VIEW timeline_date_photos AS SELECT 1 AS id");
  assert.equal(await liveShareSchemaAvailable(database), false);
}));

test("a failing query is an error, not a missing migration", async () => withDatabase(async (client, database) => {
  const { withLiveShareSchema } = await import("./live-share-schema");
  await apply(client, [LIVE_SHARE]);
  await assert.rejects(
    withLiveShareSchema(async () => { throw new Error("database offline"); }, database),
    /database offline/,
  );
}));

test("the check works inside the transaction that will use the tables", async () => withDatabase(async (client, database) => {
  const { liveShareSchemaAvailable } = await import("./live-share-schema");
  await apply(client, [LIVE_SHARE]);
  await database.transaction(async (tx) => {
    assert.equal(await liveShareSchemaAvailable(tx), true);
    await tx.insert(schema.timelineShareLinks).values({ shareId: "share", sealedToken: "sealed" });
  });
  const [row] = await database.select().from(schema.timelineShareLinks);
  assert.equal(row.sealedToken, "sealed");
  assert.ok(row.createdAt instanceof Date);
}));

/** The driver wraps the SQLite message, so look down the cause chain. */
async function refused(write: () => PromiseLike<unknown>, pattern: RegExp) {
  await assert.rejects(async () => { await write(); }, (error: unknown) => {
    const messages: string[] = [];
    for (let current = error; current instanceof Error; current = current.cause) messages.push(current.message);
    assert.match(messages.join("\n"), pattern);
    return true;
  });
}

test("one sealed copy per link, and it goes when the link goes", async () => withDatabase(async (client, database) => {
  await apply(client, [LIVE_SHARE]);
  await client.execute("PRAGMA foreign_keys = ON");
  const links = schema.timelineShareLinks;
  await database.insert(links).values({ shareId: "share", sealedToken: "sealed" });
  await refused(() => database.insert(links).values({ shareId: "share", sealedToken: "again" }), /UNIQUE/i);
  await refused(() => database.insert(links).values({ shareId: "missing", sealedToken: "sealed" }), /FOREIGN KEY/i);
  await database.delete(schema.audienceShares).where(eq(schema.audienceShares.id, "share"));
  assert.deepEqual(await database.select().from(links), []);
}));

test("one open offer per page, date and kind; sent and dismissed ones do not block the next", async () => withDatabase(async (client, database) => {
  await apply(client, [LIVE_SHARE]);
  await client.execute("PRAGMA foreign_keys = ON");
  const news = schema.timelineGuestNews;
  const offer = (id: string, over: Partial<typeof news.$inferInsert> = {}): typeof news.$inferInsert =>
    ({ id, publicationId: "page", nodeId: "node", kind: "date", title: "Reply by", fromDate: "2030-08-06", toDate: "2030-08-13", ...over });

  await database.insert(news).values(offer("first"));
  assert.equal((await database.select().from(news))[0].state, "open");
  await refused(() => database.insert(news).values(offer("second")), /UNIQUE/i);
  await database.insert(news).values([offer("other-date", { nodeId: "other" }), offer("page-photos", { nodeId: "", kind: "photos" })]);
  await refused(() => database.insert(news).values(offer("page-photos-again", { nodeId: "", kind: "photos" })), /UNIQUE/i);

  // Sent means sent at a time, and nothing else has one.
  await refused(() => database.update(news).set({ state: "sent" }).where(eq(news.id, "first")), /CHECK/i);
  await refused(() => database.update(news).set({ sentAt: new Date() }).where(eq(news.id, "first")), /CHECK/i);
  await refused(() => database.update(news).set({ recipientCount: -1 }).where(eq(news.id, "first")), /CHECK/i);
  await database.update(news).set({ state: "sent", sentAt: new Date(), recipientCount: 42 }).where(eq(news.id, "first"));
  await database.insert(news).values(offer("second"));
  await database.update(news).set({ state: "dismissed" }).where(eq(news.id, "second"));
  await database.insert(news).values(offer("third"));

  await refused(() => client.execute("INSERT INTO timeline_guest_news (id, publication_id, node_id, kind, title) VALUES ('x', 'page', 'x', 'countdown', 'x')"), /CHECK/i);
  await refused(() => client.execute("UPDATE timeline_guest_news SET state = 'queued' WHERE id = 'third'"), /CHECK/i);
  await database.delete(schema.timelinePublications).where(eq(schema.timelinePublications.id, "page"));
  assert.deepEqual(await database.select().from(news), []);
}));

test("one ready photo per date and slot, three slots, always with its sizes", async () => withDatabase(async (client, database) => {
  await apply(client, [LIVE_SHARE, SETS]);
  const photos = schema.timelineDatePhotos;
  const sizes = { width: 1600, height: 1067, bytesLarge: 180_000, bytesSmall: 35_000 };
  const photo = (id: string, over: Partial<typeof photos.$inferInsert> = {}): typeof photos.$inferInsert =>
    ({ id, workspaceSlug: "glenmara-house", projectSlug: "plan", nodeId: "node", ...over });

  await database.insert(photos).values([photo("old"), photo("new")]);
  for (const key of Object.keys(sizes)) {
    await refused(() => database.update(photos).set({ state: "ready", ...sizes, [key]: null }).where(eq(photos.id, "old")), /CHECK/i);
  }
  await database.update(photos).set({ state: "ready", ...sizes }).where(eq(photos.id, "old"));
  // The same slot twice is refused; the next slot is not.
  await refused(() => database.update(photos).set({ state: "ready", ...sizes }).where(eq(photos.id, "new")), /UNIQUE/i);
  await database.update(photos).set({ state: "ready", slot: 1, sortOrder: 1, ...sizes }).where(eq(photos.id, "new"));
  await database.insert(photos).values(photo("third", { state: "ready", slot: 2, sortOrder: 2, ...sizes }));
  // There is no fourth slot, and a fourth photo cannot share one.
  await refused(() => database.insert(photos).values(photo("fourth", { state: "ready", slot: 3, ...sizes })), /CHECK/i);
  await refused(() => database.insert(photos).values(photo("fourth", { state: "ready", slot: 2, ...sizes })), /UNIQUE/i);
  await refused(() => database.insert(photos).values(photo("fourth", { slot: -1 })), /CHECK/i);
  // A new order changes only the sort order, so two photos may share one on the way.
  await database.update(photos).set({ sortOrder: 0 }).where(eq(photos.id, "third"));
  const ready = await database.select({ id: photos.id }).from(photos).where(eq(photos.state, "ready")).orderBy(photos.slot);
  assert.deepEqual(ready, [{ id: "old" }, { id: "new" }, { id: "third" }]);
  // The same node id in another workspace is another date.
  await database.insert(photos).values(photo("elsewhere", { workspaceSlug: "harbour-hall", state: "ready", ...sizes }));
  await refused(() => client.execute("UPDATE timeline_date_photos SET state = 'public' WHERE id = 'new'"), /CHECK/i);
}));

test("deleting a plan keeps its photo rows, so the stored files can still be removed", async () => withDatabase(async (client, database) => {
  await apply(client, [LIVE_SHARE, SETS]);
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(`
    INSERT INTO workspaces (slug, name, owner_user_id) VALUES ('glenmara-house', 'Glenmara House', 'user_owner');
    INSERT INTO projects (workspace_slug, slug, name, one_liner, accent) VALUES ('glenmara-house', 'plan', 'The plan', '', 'default');
    INSERT INTO timeline_date_photos (id, workspace_slug, project_slug, node_id) VALUES ('photo', 'glenmara-house', 'plan', 'node');
  `);
  await client.execute("DELETE FROM projects WHERE slug = 'plan'");
  assert.equal((await database.select().from(schema.timelineDatePhotos)).length, 1);
}));
