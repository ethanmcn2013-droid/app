/**
 * Photos from upload to removal, through the real request handlers, a real
 * local database and real files on disk. Nothing is stubbed: the signed-in
 * owner is the keyless development identity.
 */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { after, before, test } from "node:test";
import sharp from "sharp";

const DIRECTORY = mkdtempSync(join(tmpdir(), "timeline-date-photos-"));
const REPOSITORY = process.cwd();
for (const name of [
  "BLOB_READ_WRITE_TOKEN", "VERCEL", "TIMELINE_AUTH_TOKEN", "NEXT_PUBLIC_DEMO_MODE", "DEMO_MODE", "NEXT_PUBLIC_SIGNAL_ACCESS_MODE",
  "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY",
  "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN",
]) delete process.env[name];
process.env.SIGNAL_ACCESS_MODE = "development";
process.env.TIMELINE_DATABASE_URL = pathToFileURL(join(DIRECTORY, "timeline.db")).href;
process.env.TIMELINE_FOLLOW_SIGNING_SECRET = "synthetic-signing-secret-".repeat(2);
process.env.CRON_SECRET = "synthetic-cron-secret";

const ORIGIN = "https://timeline.example.invalid";
const OWNER = "david"; // DEV_FALLBACK_USER in ./auth.ts
const HOME = { workspaceSlug: "mara-and-finn", projectSlug: "our-wedding" };
const CEREMONY = "manual:our-wedding:ceremony";
const DRESS = "manual:our-wedding:dress";
const TOKEN = "A".repeat(43);
const OTHER_TOKEN = "B".repeat(43);
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

let client: typeof import("./db/timeline-client");
let owner: typeof import("./photo-http");
let guest: typeof import("./guest-http");
let photos: typeof import("./date-photos");
let lib: typeof import("../lib/date-photo");
let run: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
let jpeg: Buffer;

async function migrate(id: string) {
  const text = readFileSync(join(REPOSITORY, "drizzle-timeline", `${id}.sql`), "utf8").replace(/^\uFEFF/, "");
  for (const statement of text.split("--> statement-breakpoint")) if (statement.trim()) await run(statement);
}

before(async () => {
  process.chdir(DIRECTORY); // Files land in this folder's .data/uploads, not the repository's.
  client = await import("./db/timeline-client");
  const { sql } = await import("drizzle-orm");
  run = async (text) => await client.db.run(sql.raw(text)) as never;
  for (const id of ["0000_timeline_baseline", "0001_suite_project_bindings", "0002_master3_presentation"]) await migrate(id);
  owner = await import("./photo-http");
  guest = await import("./guest-http");
  photos = await import("./date-photos");
  lib = await import("../lib/date-photo");
  jpeg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#336699" } }).jpeg().toBuffer();

  for (const [slug, project, who] of [["mara-and-finn", "our-wedding", OWNER], ["neighbours", "our-wedding", "someone-else"]]) {
    await run(`INSERT INTO workspaces(slug,name,owner_user_id) VALUES ('${slug}','Synthetic','${who}')`);
    await run(`INSERT INTO projects(workspace_slug,slug,name,one_liner,accent) VALUES ('${slug}','${project}','Our wedding','','default')`);
    for (const [node, title, date] of [[CEREMONY, "The ceremony", "2027-06-19"], [DRESS, "The dress", "2026-12-01"]]) {
      await run(`INSERT INTO node_overlays(workspace_slug,node_id,source,manual_title,manual_status,manual_target_date) VALUES ('${slug}','${node}','manual','${title}','next','${date}')`);
    }
  }
  for (const [id, slug, token] of [["page", "mara-and-finn", TOKEN], ["other-page", "neighbours", OTHER_TOKEN]]) {
    await run(`INSERT INTO timeline_publications(id,workspace_slug,source_workspace_id,source_digest,label,audience_kind,timezone,state) VALUES ('${id}','${slug}','timeline:${slug}','digest','Our wedding','couple','Europe/Dublin','published')`);
    await run(`INSERT INTO timeline_publication_items(public_id,publication_id,title,calendar_date,state,source_relation,source_digest) VALUES ('${id}-ceremony','${id}','The ceremony','2027-06-19','next','${CEREMONY}','digest')`);
    await run(`INSERT INTO audience_shares(id,publication_id,token_hash) VALUES ('${id}-share','${id}','${hash(token)}')`);
  }
  await run(`INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,delivery_state) VALUES ('follower','page','${hash(TOKEN)}','guest@example.invalid','${hash("guest")}','confirmed','sent')`);
});

after(() => {
  process.chdir(REPOSITORY);
  try { rmSync(DIRECTORY, { recursive: true, force: true }); } catch { /* libSQL may hold the file on Windows. */ }
});

type Fields = { workspaceSlug: string; projectSlug: string; nodeId: string; replaces?: string };
function upload(bytes: Uint8Array | null, fields: Partial<Fields> = {}, headers: Record<string, string> = {}) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...HOME, nodeId: CEREMONY, ...fields })) form.set(name, value);
  if (bytes) form.set("photo", new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }), "IMG_0001.jpg");
  return owner.handleOwnerPhotoUpload(new Request(`${ORIGIN}/api/timeline/photos`, { method: "POST", body: form, headers }));
}
async function saved(fields: Partial<Fields> = {}, bytes = jpeg) {
  const response = await upload(bytes, fields);
  const body = await response.json() as import("../lib/date-photo").PhotoUploadResponse;
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.ok(body.ok);
  return body.photo;
}
const remove = (photoId: unknown, headers: Record<string, string> = {}) => owner.handleOwnerPhotoRemove(
  new Request(`${ORIGIN}/api/timeline/photos`, { method: "DELETE", body: JSON.stringify({ photoId }), headers }));
const get = (path: string, headers: Record<string, string> = {}) => new Request(`${ORIGIN}${path}`, { headers });
const asGuest = (publicId = "page-ceremony", token = TOKEN, size = "large", headers = {}) =>
  guest.handleTimelineGuestPhoto(get("/photo", headers), token, publicId, size);
const folder = (id: string) => join(DIRECTORY, ".data", "uploads", "timeline-photos", id);
const files = (id: string) => existsSync(folder(id)) ? readdirSync(folder(id)).sort() : [];
/** How many photos have files on disk. */
const storedPhotos = () => existsSync(join(DIRECTORY, ".data", "uploads", "timeline-photos"))
  ? readdirSync(join(DIRECTORY, ".data", "uploads", "timeline-photos")).filter((id) => files(id).length).length : 0;
const rows = async () => (await run("SELECT id, state, workspace_slug, node_id, delete_after FROM timeline_date_photos ORDER BY created_at, id")).rows;
const clear = async () => { await run("DELETE FROM timeline_date_photos"); };

test("before the migration nothing is offered, nothing breaks and a guest gets the ordinary 404", async () => {
  assert.equal(await photos.datePhotosAvailable(), false);
  assert.equal((await photos.photosForPlan(HOME.workspaceSlug, HOME.projectSlug)).size, 0);
  assert.equal((await photos.guestPhotosForPublication("page")).size, 0);
  assert.deepEqual(await photos.cleanupDatePhotos(), { deleted: 0, waiting: 0 });
  assert.equal((await upload(jpeg)).status, 503);
  assert.equal((await remove(randomUUID())).status, 404);
  assert.equal((await asGuest()).status, 404);
  assert.equal(existsSync(join(DIRECTORY, ".data")), false, "no file was written");
  await migrate("0003_live_share_photos");
  assert.equal(await photos.datePhotosAvailable(), true, "available as soon as the tables exist");
});

test("an owner adds a photo, sees both sizes, and the same date reaches its guests", async () => {
  const photo = await saved();
  assert.deepEqual(Object.keys(photo).sort(), ["height", "id", "version", "width"]);
  assert.deepEqual([photo.width, photo.height], [2560, 1707]);
  assert.deepEqual(files(photo.id), ["large.webp", "small.webp"], "only the two made versions are stored");
  assert.deepEqual(await photos.photosForPlan(HOME.workspaceSlug, HOME.projectSlug), new Map([[CEREMONY, [photo]]]));

  const mine = await owner.handleOwnerPhotoRead(get("/p"), photo.id, "small");
  assert.equal(mine.status, 200);
  assert.equal((await sharp(Buffer.from(await mine.arrayBuffer())).metadata()).width, 960);

  const shown = await asGuest();
  assert.equal(shown.status, 200);
  assert.equal(shown.headers.get("content-type"), "image/webp");
  assert.equal(shown.headers.get("cache-control"), "private, no-cache");
  assert.equal(shown.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await sharp(Buffer.from(await shown.arrayBuffer())).metadata()).width, 2560);
  const etag = shown.headers.get("etag")!;
  const again = await asGuest("page-ceremony", TOKEN, "large", { "if-none-match": etag });
  assert.equal(again.status, 304);
  assert.equal((await again.arrayBuffer()).byteLength, 0);

  // What the page gets, and everything a guest receives with the file.
  const onPage = await photos.guestPhotosForPublication("page");
  assert.deepEqual(onPage, new Map([["page-ceremony", [{ width: 2560, height: 1707, version: photo.version }]]]));
  const visible = JSON.stringify([[...onPage], [...shown.headers]]);
  for (const secret of [photo.id, CEREMONY, HOME.workspaceSlug, OWNER]) assert.equal(visible.includes(secret), false, secret);
  await clear();
});

test("the page itself carries a photo for a date guests can see, and never one for a private date", async () => {
  const { resolveAudienceTimeline } = await import("./audience-timeline");
  const pageItems = async () => {
    const resolved = await resolveAudienceTimeline(TOKEN);
    assert.ok(resolved.kind === "ok");
    return { json: JSON.stringify(resolved.dto), items: resolved.dto.sections.flatMap((section) => section.items) };
  };
  const hidden = await saved({ nodeId: DRESS });
  const before = await pageItems();
  assert.deepEqual(before.items.map((item) => [item.title, item.photo]), [["The ceremony", undefined]], "a private date's photo is nowhere on the page");

  const photo = await saved();
  const { items, json } = await pageItems();
  assert.deepEqual(items.map((item) => [item.title, item.photo]), [["The ceremony", { width: photo.width, height: photo.height, version: photo.version }]]);
  for (const secret of [photo.id, hidden.id, hidden.version, CEREMONY, DRESS, "dress"]) assert.equal(json.includes(secret), false, secret);

  // Made private, the date goes and takes its photo with it.
  await run("DELETE FROM timeline_publication_items WHERE public_id='page-ceremony'");
  const after = await pageItems();
  assert.deepEqual(after.items, []);
  assert.equal(after.json.includes(photo.version), false);
  await run(`INSERT INTO timeline_publication_items(public_id,publication_id,title,calendar_date,state,source_relation,source_digest) VALUES ('page-ceremony','page','The ceremony','2027-06-19','next','${CEREMONY}','digest')`);
  await clear();
});

test("a private date, a revoked or wrong link, and a photo on someone else's page are one identical 404", async () => {
  const onPage = await saved();
  const privateDate = await saved({ nodeId: DRESS });
  assert.ok(privateDate.id);
  assert.equal((await photos.guestPhotosForPublication("page")).size, 1, "the private date's photo is not offered");

  const etag = `"${onPage.version}-large"`;
  const answer = async (response: Response) => [response.status, [...response.headers].sort(), await response.text()];
  const refused = {
    "a wrong token": await answer(await asGuest("page-ceremony", "C".repeat(43))),
    "a malformed token": await answer(await asGuest("page-ceremony", "nonsense")),
    "a private date by its internal id": await answer(await asGuest(DRESS)),
    "a photo id": await answer(await asGuest(privateDate.id)),
    "an item on another page": await answer(await asGuest("page-ceremony", OTHER_TOKEN)),
    "a date on the page with no photo": await answer(await asGuest("other-page-ceremony", OTHER_TOKEN)),
    "a size that does not exist": await answer(await asGuest("page-ceremony", TOKEN, "original")),
  };
  for (const [state, name] of [["revoked", "a revoked link"], ["rotated", "a replaced link"]]) {
    await run(`UPDATE audience_shares SET state='${state}' WHERE id='page-share'`);
    Object.assign(refused, { [name]: await answer(await asGuest()), [`${name}, already cached`]: await answer(await asGuest("page-ceremony", TOKEN, "large", { "if-none-match": etag })) });
  }
  await run("UPDATE audience_shares SET state='active', expires_at=1 WHERE id='page-share'");
  Object.assign(refused, { "an expired link": await answer(await asGuest()) });
  await run("UPDATE audience_shares SET expires_at=NULL WHERE id='page-share'");
  await run("UPDATE timeline_publications SET state='unpublished' WHERE id='page'");
  Object.assign(refused, { "a page that is switched off": await answer(await asGuest()) });
  await run("UPDATE timeline_publications SET state='published' WHERE id='page'");

  const [first, ...others] = Object.entries(refused);
  assert.equal(first[1][0], 404);
  for (const [name, value] of others) assert.deepEqual(value, first[1], name);
  assert.equal((await asGuest()).status, 200, "and the real one still opens");

  // "Just for you" deletes the item. The photo goes with it, at once.
  await run("UPDATE timeline_publication_items SET source_relation='manual:our-wedding:gone' WHERE public_id='page-ceremony'");
  assert.deepEqual(await answer(await asGuest()), first[1]);
  await run(`UPDATE timeline_publication_items SET source_relation='${CEREMONY}' WHERE public_id='page-ceremony'`);
  await clear();
});

test("a follower opens photos from an email with a signed proof, until they stop following", async () => {
  await saved();
  const { createGuestSubscriberLinks } = await import("./guest-services");
  const links = createGuestSubscriberLinks({ secret: process.env.TIMELINE_FOLLOW_SIGNING_SECRET, origin: ORIGIN });
  const proofFor = (purpose: "view" | "unsubscribe") => new URL(links.deliveryLink({
    subscriptionId: "follower", purpose, expiresAt: new Date(Date.now() + 60_000),
  })).searchParams.get("proof")!;
  const [photo] = (await photos.guestPhotosForPublication("page")).get("page-ceremony")!;
  const open = (proof: string, publicId = "page-ceremony") =>
    guest.handleSignedGuestPhoto(get(lib.followerPhotoUrl(proof, publicId, photo, "small")), publicId, "small");
  assert.equal((await open(proofFor("view"))).status, 200);
  assert.equal((await open(proofFor("view"), "other-page-ceremony")).status, 404);
  assert.equal((await open(proofFor("unsubscribe"))).status, 404);
  assert.equal((await open(proofFor("view") + "x")).status, 404);
  assert.equal((await guest.handleSignedGuestPhoto(get("/photo"), "page-ceremony", "small")).status, 404);
  await run("UPDATE timeline_guest_subscriptions SET state='unsubscribed' WHERE id='follower'");
  assert.equal((await open(proofFor("view"))).status, 404);
  await run("UPDATE timeline_guest_subscriptions SET state='confirmed' WHERE id='follower'");
  await clear();
});

test("only the owner may add, see or remove, and refusals say what to do", async () => {
  const theirs = await photos.storeDatePhoto(
    { workspaceSlug: "neighbours", projectSlug: "our-wedding", nodeId: CEREMONY },
    { width: 10, height: 10, large: Buffer.from("large"), small: Buffer.from("small") },
  );
  assert.equal(theirs.status, "saved");
  const id = theirs.status === "saved" ? theirs.photo.id : "";
  assert.equal((await owner.handleOwnerPhotoRead(get("/p"), id, "large")).status, 404);
  assert.equal((await remove(id)).status, 404);
  assert.equal(files(id).length, 2, "their files are untouched");

  const refusal = async (response: Response) => { const body = await response.json(); assert.equal(body.ok, false); return [response.status, body.code, body.message]; };
  const gone = [404, "date_unavailable", "That date is no longer part of this project."];
  assert.deepEqual(await refusal(await upload(jpeg, { workspaceSlug: "neighbours" })), gone);
  assert.deepEqual(await refusal(await upload(jpeg, { projectSlug: "another-plan" })), gone);
  assert.deepEqual(await refusal(await upload(jpeg, { nodeId: "manual:our-wedding:missing" })), gone);
  assert.deepEqual(await refusal(await upload(Buffer.from("GIF89a not a photo"))), [415, "wrong_type", "Use a JPEG, PNG or WebP photo."]);
  const tooLarge = [413, "too_large", "That photo is too large. Try one under 4 MB."];
  assert.deepEqual(await refusal(await upload(Buffer.alloc(lib.MAX_PHOTO_BYTES + 1, 1))), tooLarge);
  assert.deepEqual(await refusal(await upload(Buffer.alloc(lib.MAX_PHOTO_BYTES * 2, 1))), tooLarge);
  assert.equal((await upload(null)).status, 400);
  assert.equal((await upload(jpeg, {}, { origin: "https://other.invalid" })).status, 403);
  assert.equal((await remove(id, { origin: "https://other.invalid" })).status, 403);
  assert.equal((await remove(["not", "text"])).status, 400);
  assert.equal((await rows()).length, 1, "no refusal left a row behind");
  await clear();
});

test("a photo on a date guests can see needs fresh proof of the Project; on a private one it does not", async () => {
  // Tasks is not configured here, so membership of a Project cannot be proved.
  const bind = (id: string) => run(`UPDATE workspaces SET suite_workspace_id=${id} WHERE slug='mara-and-finn'`);
  await bind("'tasks-1'");
  try {
    const response = await upload(jpeg);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).message, lib.PHOTO_NOT_PROVED);
    assert.deepEqual(await rows(), []);
    const kept = await saved({ nodeId: DRESS });
    assert.equal((await remove(kept.id)).status, 200, "taking one down never asks");
    await run("UPDATE timeline_publications SET state='unpublished' WHERE id='page'");
    await saved();
  } finally {
    await bind("NULL");
    await run("UPDATE timeline_publications SET state='published' WHERE id='page'");
    await clear();
  }
});

test("a timeline holds only so many photos, and taking one down makes room", async () => {
  const photo = await saved();
  const fill = (many: number, bytes: number) => run(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<${many})
    INSERT INTO timeline_date_photos(id,workspace_slug,project_slug,node_id,state,width,height,bytes_large,bytes_small)
    SELECT 'filler-'||i,'mara-and-finn','our-wedding','filler-'||i,'ready',1,1,${bytes},1 FROM n`);
  for (const [many, bytes] of [[photos.MAX_PHOTOS, 1], [1, photos.MAX_STORED_PHOTO_BYTES]] as const) {
    await run("DELETE FROM timeline_date_photos WHERE id LIKE 'filler-%'");
    await fill(many, bytes);
    const refused = await upload(jpeg, { nodeId: DRESS });
    assert.equal(refused.status, 409);
    assert.equal((await refused.json()).message, lib.PHOTO_NO_ROOM);
  }
  await run("DELETE FROM timeline_date_photos WHERE id LIKE 'filler-%'");
  await fill(photos.MAX_PHOTOS - 1, 1);
  assert.equal((await upload(jpeg, { nodeId: DRESS })).status, 409, "the date's own photo counts too");
  assert.equal((await remove(photo.id)).status, 200);
  await saved({ nodeId: DRESS });
  await clear();
});

test("too many uploads at once are refused before they are read, and their places come back", async () => {
  const answers = await Promise.all(Array.from({ length: 6 }, () => upload(jpeg, { nodeId: DRESS })));
  assert.ok(answers.some((answer) => answer.status === 429));
  assert.ok(answers.some((answer) => answer.status === 200));
  const busy = answers.find((answer) => answer.status === 429)!;
  assert.equal((await busy.json()).message, lib.PHOTO_BUSY);
  await clear();
  await saved({ nodeId: DRESS });
  await clear();
});

test("the daily job sends reminders first, and stuck storage costs them nothing", async () => {
  const order: string[] = [];
  const never = () => new Promise<never>(() => undefined);
  const soon = () => new Date(Date.now() + 60);
  const done = await guest.remindersThenHousekeeping(soon(), {
    remind: async () => { order.push("reminders"); return "sent"; },
    erasures: () => { order.push("erasures"); return never(); },
    photos: () => { order.push("photos"); return never(); },
  });
  assert.deepEqual(order, ["reminders", "erasures", "photos"]);
  assert.deepEqual(done, { reminded: "sent", erasures: null, photos: null });
  // Reminders that fail are still reported, after the housekeeping has run.
  let tidied = false;
  await assert.rejects(guest.remindersThenHousekeeping(soon(), {
    remind: async () => { throw new Error("synthetic"); },
    erasures: async () => { throw new Error("storage"); },
    photos: async () => { tidied = true; },
  }), /synthetic/);
  assert.equal(tidied, true);

  const photo = await saved();
  await run("UPDATE timeline_date_photos SET state='removing'");
  assert.deepEqual(await photos.cleanupDatePhotos(new Date(), new Date(0)), { deleted: 0, waiting: 1 }, "out of time: it waits");
  assert.deepEqual(await photos.cleanupDatePhotos(), { deleted: 1, waiting: 0 });
  assert.deepEqual(files(photo.id), []);
});

test("demo mode never stores, shows or removes a photo", async () => {
  const photo = await saved();
  process.env.SIGNAL_ACCESS_MODE = "demo";
  const demo = [await upload(jpeg), await remove(photo.id), await owner.handleOwnerPhotoRead(get("/p"), photo.id, "large"), await asGuest()];
  process.env.SIGNAL_ACCESS_MODE = "development";
  assert.deepEqual(demo.map((response) => response.status), [403, 403, 404, 404]);
  assert.equal(files(photo.id).length, 2);
  await clear();
});

test("before 0004 a date holds one photo: another is refused, never swapped in", async () => {
  assert.equal(await photos.photosPerDate(), 1);
  const first = await saved();
  const refused = await upload(jpeg);
  assert.equal(refused.status, 409);
  assert.deepEqual(await refused.json(), { ok: false, code: "date_full", message: lib.PHOTO_DATE_HAS_ONE });
  assert.deepEqual((await rows()).map((row) => [row.id, row.state]), [[first.id, "ready"]]);
  assert.deepEqual(files(first.id), ["large.webp", "small.webp"]);
  assert.equal((await asGuest()).headers.get("etag"), `"${first.version}-large"`);

  // Two at once on an empty date: one lands, the other is told the date is full and leaves nothing.
  await remove(first.id);
  const before = storedPhotos();
  const image = { width: 10, height: 10, large: Buffer.from("large"), small: Buffer.from("small") };
  const both = await Promise.all([1, 2].map(() => photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, image)));
  assert.deepEqual(both.map((result) => result.status).sort(), ["full", "saved"]);
  assert.equal((await rows()).length, 1);
  assert.equal(storedPhotos(), before + 1, "the refused one's files are gone");
  await clear();
});

const REPLACEMENT = { width: 20, height: 10, large: Buffer.from("new large"), small: Buffer.from("new small") };
const replace = (id: string, image: Parameters<typeof photos.storeDatePhoto>[1] = REPLACEMENT, nodeId = CEREMONY) =>
  photos.storeDatePhoto({ ...HOME, nodeId }, image, id);
const failing = () => Object.defineProperty({ ...REPLACEMENT }, "small", { get() { throw new Error("synthetic storage failure"); } });

test("before 0004 an owner replaces a date's one photo in one step, and a failure keeps the old one", async () => {
  const first = await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, REPLACEMENT);
  assert.ok(first.status === "saved");
  const old = first.photo;
  assert.deepEqual(await replace(old.id, failing()), { status: "failed" });
  assert.deepEqual((await rows()).map((row) => [row.id, row.state]), [[old.id, "ready"]]);
  assert.equal((await asGuest()).headers.get("etag"), `"${old.version}-large"`);

  // Through the request the page really sends.
  const answer = await upload(jpeg, { replaces: old.id });
  assert.equal(answer.status, 200);
  const { photo } = await answer.json();
  assert.notEqual(photo.id, old.id);
  assert.deepEqual((await rows()).map((row) => [row.id, row.state]), [[photo.id, "ready"]], "one photo, the new one");
  assert.deepEqual(files(old.id), [], "the old files are gone");
  assert.equal((await asGuest()).headers.get("etag"), `"${photo.version}-large"`);

  assert.deepEqual(await replace(old.id), { status: "gone" }, "a photo that has gone is not replaced by an extra one");
  assert.deepEqual((await rows()).map((row) => row.id), [photo.id]);
  await clear();
});

test("a failed upload keeps the photo that was there and leaves nothing behind", async () => {
  const kept = await saved();
  const image = { width: 10, height: 10, large: Buffer.from("large"), small: "unwritable" as unknown as Buffer };
  Object.defineProperty(image, "small", { get() { throw new Error("synthetic storage failure"); } });
  const before = readdirSync(join(DIRECTORY, ".data", "uploads", "timeline-photos")).filter((id) => files(id).length).length;
  assert.deepEqual(await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, image), { status: "failed" });
  assert.deepEqual((await rows()).map((row) => [row.id, row.state]), [[kept.id, "ready"]]);
  assert.equal(readdirSync(join(DIRECTORY, ".data", "uploads", "timeline-photos")).filter((id) => files(id).length).length, before);
  assert.equal((await asGuest()).status, 200);
  await clear();
});

/** A folder where the file should be cannot be unlinked, so storage reports a real failure. */
function jamStorage(id: string) {
  unlinkSync(join(folder(id), "large.webp"));
  mkdirSync(join(folder(id), "large.webp"));
  writeFileSync(join(folder(id), "large.webp", "jam"), "");
  return () => rmSync(join(folder(id), "large.webp"), { recursive: true });
}

test("removing a photo deletes its files, and stops access even when storage fails", async () => {
  const photo = await saved();
  assert.equal((await remove(photo.id)).status, 200);
  assert.deepEqual(files(photo.id), [], "the files are gone");
  assert.deepEqual(await rows(), []);
  assert.equal((await asGuest()).status, 404);
  assert.equal((await remove(photo.id)).status, 404);

  const stuck = await saved();
  const unjam = jamStorage(stuck.id);
  assert.equal((await remove(stuck.id)).status, 200, "for the owner it is gone");
  assert.deepEqual((await rows()).map((row) => row.state), ["removing"], "the row stays so the files can still be found");
  assert.equal((await asGuest()).status, 404);
  assert.equal((await owner.handleOwnerPhotoRead(get("/p"), stuck.id, "small")).status, 404);
  assert.equal((await photos.photosForPlan(HOME.workspaceSlug, HOME.projectSlug)).size, 0);
  assert.deepEqual(await photos.cleanupDatePhotos(), { deleted: 0, waiting: 1 });
  unjam();

  // The daily job finishes it, whether or not email is set up.
  const cron = (secret: string) => guest.handleGuestReminders(get("/api/timeline/reminders", { authorization: `Bearer ${secret}` }));
  assert.equal((await cron("wrong")).status, 401);
  assert.equal((await rows()).length, 1);
  const done = await cron(process.env.CRON_SECRET!);
  assert.equal(done.status, 200);
  assert.deepEqual((await done.json()).photos, { deleted: 1, waiting: 0 });
  assert.deepEqual(files(stuck.id), []);
  assert.deepEqual(await rows(), []);
});

test("the daily job clears abandoned uploads, and photos of dates removed over seven days ago", async () => {
  const day = 86_400_000;
  const now = new Date("2027-01-10T09:00:00Z");
  const at = (days: number) => new Date(now.getTime() + days * day);
  const photo = await saved();
  const other = await saved({ nodeId: DRESS });
  const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
  const abandoned = randomUUID(), uploading = randomUUID();
  for (const [id, age] of [[abandoned, 2], [uploading, 0.5]] as const) {
    await run(`INSERT INTO timeline_date_photos(id,workspace_slug,project_slug,node_id,created_at) VALUES ('${id}','mara-and-finn','our-wedding','${CEREMONY}',${seconds(now) - age * 3600})`);
  }
  const hide = (hidden: 0 | 1) => run(`UPDATE node_overlays SET hidden=${hidden} WHERE workspace_slug='mara-and-finn' AND node_id='${CEREMONY}'`);
  const ids = async () => new Set((await rows()).map((row) => row.id));

  assert.deepEqual(await photos.cleanupDatePhotos(now), { deleted: 1, waiting: 0 });
  assert.deepEqual(await ids(), new Set([photo.id, other.id, uploading]));
  await run(`DELETE FROM timeline_date_photos WHERE id='${uploading}'`);

  await hide(1);
  assert.deepEqual(await photos.cleanupDatePhotos(now), { deleted: 0, waiting: 0 });
  assert.deepEqual(await photos.cleanupDatePhotos(at(6)), { deleted: 0, waiting: 0 });
  // Put back within the week: the clock is cleared, and the photo stays.
  await hide(0);
  await photos.cleanupDatePhotos(at(6.5));
  assert.ok((await rows()).every((row) => row.delete_after === null));
  // Put back after the week was up, but before the job ran, also keeps it.
  await hide(1); await photos.cleanupDatePhotos(at(7)); await hide(0);
  assert.deepEqual(await photos.cleanupDatePhotos(at(20)), { deleted: 0, waiting: 0 });
  await hide(1);
  await photos.cleanupDatePhotos(at(21));
  assert.deepEqual(await photos.cleanupDatePhotos(at(27.9)), { deleted: 0, waiting: 0 });
  assert.deepEqual(await photos.cleanupDatePhotos(at(28)), { deleted: 1, waiting: 0 });
  assert.deepEqual(files(photo.id), []);
  assert.deepEqual(await ids(), new Set([other.id]), "a date still on the plan keeps its photo");
  await hide(0);

  // A date that came from Tasks counts as there while its milestone is.
  await run(`INSERT INTO tasks(id,workspace_slug,project_slug,title,description,kind) VALUES ('synced','mara-and-finn','our-wedding','Cake tasting','','milestone')`);
  const synced = await saved({ nodeId: "synced" });
  await photos.cleanupDatePhotos(at(28));
  await photos.cleanupDatePhotos(at(60));
  assert.ok((await ids()).has(synced.id));
  await run("DELETE FROM tasks WHERE id='synced'");
  await photos.cleanupDatePhotos(at(61));
  assert.deepEqual(await photos.cleanupDatePhotos(at(69)), { deleted: 1, waiting: 0 });
  await clear();
});

// ── Up to three photos a date, from 0004 on ─────────────────────────────────

const order = (body: unknown, headers: Record<string, string> = {}) => owner.handleOwnerPhotoOrder(
  new Request(`${ORIGIN}/api/timeline/photos`, { method: "PATCH", body: JSON.stringify(body), headers }));
const planSet = async (nodeId = CEREMONY) => (await photos.photosForPlan(HOME.workspaceSlug, HOME.projectSlug)).get(nodeId) ?? [];
const ids = (list: readonly { id: string }[]) => list.map((photo) => photo.id);
const guestOf = ({ width, height, version }: import("../lib/date-photo").OwnerDatePhoto) => ({ width, height, version });
const slots = async () => (await run("SELECT id, slot, sort_order FROM timeline_date_photos WHERE state = 'ready' ORDER BY slot"))
  .rows.map((row) => [row.id, row.slot, row.sort_order]);
/** A guest's photo request, with whatever `frame` the page asked for. */
const framed = (query: string, publicId = "page-ceremony", headers: Record<string, string> = {}) =>
  guest.handleTimelineGuestPhoto(get(`/photo?v=0000000000000000${query}`, headers), TOKEN, publicId, "large");
const answerOf = async (response: Response) => [response.status, [...response.headers].sort(), await response.text()];

test("after 0004 the photo a date had is the cover of a set of one, two more join it, and a fourth is refused", async () => {
  const old = await saved();
  await migrate("0004_date_photo_sets");
  assert.equal(await photos.photosPerDate(), 3);
  assert.deepEqual(await slots(), [[old.id, 0, 0]], "the old photo is slot 0, first in order");
  assert.deepEqual(await planSet(), [old]);
  const { resolveAudienceTimeline } = await import("./audience-timeline");
  const page = await resolveAudienceTimeline(TOKEN);
  assert.ok(page.kind === "ok");
  const [item] = page.dto.sections.flatMap((section) => section.items);
  assert.deepEqual([item.photo, item.photos], [guestOf(old), [guestOf(old)]], "old readers and new see the same cover");
  assert.equal((await asGuest()).headers.get("etag"), `"${old.version}-large"`, "an old link with no frame still opens it");

  const second = await saved();
  const third = await saved();
  assert.deepEqual(ids(await planSet()), [old.id, second.id, third.id]);
  assert.deepEqual(await slots(), [[old.id, 0, 0], [second.id, 1, 1], [third.id, 2, 2]]);
  const before = storedPhotos();
  const fourth = await upload(jpeg);
  assert.equal(fourth.status, 409);
  assert.deepEqual(await fourth.json(), { ok: false, code: "date_full", message: lib.PHOTO_DATE_FULL });
  assert.equal((await rows()).length, 3);
  assert.equal(storedPhotos(), before);
  // Past the early check, saving itself still refuses, and keeps the three.
  const image = { width: 10, height: 10, large: Buffer.from("large"), small: Buffer.from("small") };
  assert.deepEqual(await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, image), { status: "full" });
  assert.deepEqual(ids(await planSet()), [old.id, second.id, third.id]);
  assert.equal(storedPhotos(), before);
  await clear();
});

test("two photos saving at once onto the last place cannot make four", async () => {
  for (let made = 0; made < 2; made += 1) await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, REPLACEMENT);
  const image = { width: 10, height: 10, large: Buffer.from("large"), small: Buffer.from("small") };
  const both = await Promise.all([1, 2].map(() => photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, image)));
  assert.deepEqual(both.map((result) => result.status).sort(), ["full", "saved"]);
  assert.equal((await planSet()).length, 3);
  assert.deepEqual((await slots()).map(([, slot]) => slot), [0, 1, 2]);
  await clear();
});

test("after 0004 a new picture takes the place of the one it replaces, and only on its own date", async () => {
  // Stored directly: this file is close to the hourly limit on uploads.
  const stored = async () => { const one = await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, REPLACEMENT); assert.ok(one.status === "saved"); return one.photo; };
  const [first, second, third] = [await stored(), await stored(), await stored()];
  const result = await replace(second.id);
  assert.ok(result.status === "saved");
  assert.deepEqual(ids(await planSet()), [first.id, result.photo.id, third.id], "same place in the order");
  assert.deepEqual(await slots(), [[first.id, 0, 0], [result.photo.id, 1, 1], [third.id, 2, 2]]);
  assert.deepEqual(files(second.id), []);
  assert.equal((await framed(`&frame=${second.version}`)).status, 404, "guests cannot open the old one");
  assert.deepEqual(await replace(first.id, failing()), { status: "failed" });
  assert.deepEqual(ids(await planSet()), [first.id, result.photo.id, third.id]);
  assert.deepEqual(await replace(first.id, REPLACEMENT, "another-date"), { status: "gone" });
  assert.deepEqual(ids(await planSet()), [first.id, result.photo.id, third.id], "a photo of this date stays when another date names it");
  // Two at once: one lands, the other is told, and there are still three.
  const both = await Promise.all([replace(first.id), replace(first.id)]);
  assert.deepEqual(both.map((one) => one.status).sort(), ["gone", "saved"]);
  assert.equal((await planSet()).length, 3);
  await clear();
});

test("removing one photo keeps the others, the next becomes the cover, and its place is used again", async () => {
  const [first, second, third] = [await saved(), await saved(), await saved()];
  assert.equal((await remove(first.id)).status, 200);
  assert.deepEqual(ids(await planSet()), [second.id, third.id]);
  assert.deepEqual(files(first.id), []);
  for (const kept of [second, third]) assert.deepEqual(files(kept.id), ["large.webp", "small.webp"]);
  assert.equal((await asGuest()).headers.get("etag"), `"${second.version}-large"`, "the cover is now the next one");
  assert.equal((await framed(`&frame=${first.version}`)).status, 404, "a page still showing the removed photo gets the 404");
  const fourth = await saved();
  assert.deepEqual(ids(await planSet()), [second.id, third.id, fourth.id], "a new photo goes on the end");
  assert.deepEqual((await slots()).map(([id, slot]) => [id, slot]), [[fourth.id, 0], [second.id, 1], [third.id, 2]]);
  await clear();
});

test("the owner puts a date's photos in a new order; only that order changes, and a stale one is refused", async () => {
  const [a, b, c] = [await saved(), await saved(), await saved()];
  const other = await saved({ nodeId: DRESS });
  const date = { ...HOME, nodeId: CEREMONY };
  const places = await slots();
  const moved = await order({ ...date, order: [c.id, a.id, b.id] });
  assert.equal(moved.status, 200);
  assert.deepEqual(await moved.json(), { ok: true, photos: [c, a, b] });
  assert.deepEqual(ids(await planSet()), [c.id, a.id, b.id]);
  for (const photo of [a, b, c]) assert.deepEqual(files(photo.id), ["large.webp", "small.webp"], "no file is touched");
  assert.deepEqual((await slots()).map(([id, slot]) => [id, slot]).sort(), places.map(([id, slot]) => [id, slot]).sort(), "no photo changes place");
  assert.equal((await asGuest()).headers.get("etag"), `"${c.version}-large"`, "guests see the new cover");

  const refusal = async (response: Response) => [response.status, (await response.json()).code];
  for (const [name, list] of [
    ["one left out", [c.id, a.id]],
    ["one twice", [c.id, a.id, a.id]],
    ["another date's photo", [c.id, a.id, other.id]],
    ["a photo that does not exist", [c.id, a.id, randomUUID()]],
  ] as const) assert.deepEqual(await refusal(await order({ ...date, order: list })), [409, "stale"], name);
  for (const [name, body] of [
    ["no order", { ...date }],
    ["an empty order", { ...date, order: [] }],
    ["four", { ...date, order: [a.id, b.id, c.id, other.id] }],
    ["not a list", { ...date, order: a.id }],
    ["not text", { ...date, order: [1, 2, 3] }],
    ["an extra key", { ...date, order: [a.id, b.id, c.id], cover: a.id }],
  ] as const) assert.deepEqual(await refusal(await order(body)), [400, "request_invalid"], name);
  assert.deepEqual(await refusal(await order({ ...date, workspaceSlug: "neighbours", order: [a.id, b.id, c.id] })), [404, "date_unavailable"]);
  assert.equal((await order({ ...date, order: [a.id, b.id, c.id] }, { origin: "https://other.invalid" })).status, 403);
  assert.deepEqual(ids(await planSet()), [c.id, a.id, b.id], "nothing refused moved anything");
  await clear();
});

test("a failed upload never takes the date's other photos with it", async () => {
  const [a, b] = [await saved(), await saved()];
  const image = { width: 10, height: 10, large: Buffer.from("large"), small: "unwritable" as unknown as Buffer };
  Object.defineProperty(image, "small", { get() { throw new Error("synthetic storage failure"); } });
  assert.deepEqual(await photos.storeDatePhoto({ ...HOME, nodeId: CEREMONY }, image), { status: "failed" });
  assert.deepEqual(await planSet(), [a, b]);
  for (const kept of [a, b]) assert.deepEqual(files(kept.id), ["large.webp", "small.webp"]);
  await clear();
});

test("guests never get a private date's photos, titles or count, and a frame opens only its own date's photo", async () => {
  const CAKE = "manual:our-wedding:cake";
  await run(`INSERT INTO node_overlays(workspace_slug,node_id,source,manual_title,manual_status,manual_target_date) VALUES ('mara-and-finn','${CAKE}','manual','Cake tasting','next','2027-03-01')`);
  await run(`INSERT INTO timeline_publication_items(public_id,publication_id,title,calendar_date,state,source_relation,source_digest,sort_order) VALUES ('page-cake','page','Cake tasting','2027-03-01','next','${CAKE}','digest',1)`);
  try {
    const dress = [await saved({ nodeId: DRESS }), await saved({ nodeId: DRESS }), await saved({ nodeId: DRESS })];
    const ceremony = [await saved(), await saved()];
    const [cake] = [await saved({ nodeId: CAKE })];

    const { resolveAudienceTimeline } = await import("./audience-timeline");
    const page = await resolveAudienceTimeline(TOKEN);
    assert.ok(page.kind === "ok");
    const json = JSON.stringify(page.dto);
    for (const secret of ["The dress", "dress", DRESS, ...dress.flatMap((photo) => [photo.id, photo.version]), ...ceremony.map((photo) => photo.id), cake.id]) {
      assert.equal(json.includes(secret), false, secret);
    }
    const items = page.dto.sections.flatMap((section) => section.items);
    assert.deepEqual(items.map((item) => item.title).sort(), ["Cake tasting", "The ceremony"], "the private date is not counted");
    assert.equal(items.reduce((sum, item) => sum + (item.photos?.length ?? 0), 0), 3, "only the photos guests may see");
    const shown = items.find((item) => item.publicId === "page-ceremony")!;
    assert.deepEqual([shown.photo, shown.photos], [guestOf(ceremony[0]), ceremony.map(guestOf)]);
    for (const item of items) assert.deepEqual(Object.keys(item).filter((key) => key.startsWith("photo")).sort(), ["photo", "photos"]);
    assert.deepEqual([...(await photos.guestPhotosForPublication("page")).keys()].sort(), ["page-cake", "page-ceremony"]);

    // Each frame, in its own date only.
    const second = await framed(`&frame=${ceremony[1].version}`);
    assert.equal(second.status, 200);
    assert.equal(second.headers.get("etag"), `"${ceremony[1].version}-large"`);
    assert.equal((await framed("")).headers.get("etag"), `"${ceremony[0].version}-large"`, "no frame is the cover, as old pages ask");
    assert.equal((await framed(`&frame=${cake.version}`, "page-cake")).status, 200);

    const refused = await answerOf(await asGuest("page-ceremony", "C".repeat(43)));
    assert.equal(refused[0], 404);
    const none: Record<string, Response> = {
      "the cake's photo under the ceremony": await framed(`&frame=${cake.version}`),
      "the ceremony's photo under the cake": await framed(`&frame=${ceremony[1].version}`, "page-cake"),
      "an empty frame": await framed("&frame="),
      "a malformed frame": await framed("&frame=nonsense"),
      "a frame in capitals": await framed(`&frame=${ceremony[1].version.toUpperCase()}`),
      "two frames": await framed(`&frame=${ceremony[0].version}&frame=${ceremony[1].version}`),
      "a private date's frame, already cached": await framed(`&frame=${dress[0].version}`, "page-ceremony", { "if-none-match": `"${dress[0].version}-large"` }),
    };
    for (const [index, photo] of dress.entries()) {
      none[`private photo ${index} under the ceremony`] = await framed(`&frame=${photo.version}`);
      none[`private photo ${index} under the cake`] = await framed(`&frame=${photo.version}`, "page-cake");
    }
    await remove(ceremony[1].id);
    none["a removed photo"] = await framed(`&frame=${ceremony[1].version}`);
    for (const [name, response] of Object.entries(none)) assert.deepEqual(await answerOf(response), refused, name);

    // A follower's email page asks the same way and gets the same answers.
    const { createGuestSubscriberLinks } = await import("./guest-services");
    const links = createGuestSubscriberLinks({ secret: process.env.TIMELINE_FOLLOW_SIGNING_SECRET, origin: ORIGIN });
    const proof = new URL(links.deliveryLink({ subscriptionId: "follower", purpose: "view", expiresAt: new Date(Date.now() + 60_000) })).searchParams.get("proof")!;
    const follow = (photo: import("../lib/date-photo").GuestDatePhoto, publicId = "page-ceremony") =>
      guest.handleSignedGuestPhoto(get(lib.followerPhotoUrl(proof, publicId, photo, "small")), publicId, "small");
    assert.equal((await follow(guestOf(ceremony[0]))).status, 200);
    assert.equal((await follow(guestOf(cake), "page-cake")).status, 200);
    for (const photo of [...dress, cake]) assert.equal((await follow(guestOf(photo))).status, 404);
    const legacy = await guest.handleSignedGuestPhoto(get(`/photo?proof=${encodeURIComponent(proof)}&v=${ceremony[0].version}`), "page-ceremony", "small");
    assert.equal(legacy.headers.get("etag"), `"${ceremony[0].version}-small"`, "an old email's link opens the cover");
  } finally {
    await run("DELETE FROM timeline_publication_items WHERE public_id='page-cake'");
    await run(`DELETE FROM node_overlays WHERE node_id='${CAKE}'`);
    await clear();
  }
});

test("an account export carries every photo of a date, and cleanup deletes all of them", async () => {
  const three = [await saved(), await saved(), await saved()];
  const { exportForUser } = await import("./timeline-gdpr");
  const exported = await exportForUser(OWNER);
  assert.ok(exported.available);
  const mine = exported.datePhotos.filter((photo) => photo.nodeId === CEREMONY);
  assert.deepEqual(mine.map((photo) => photo.id).sort(), ids(three).sort());
  assert.ok(mine.every((photo) => photo.file !== null && typeof photo.slot === "number" && typeof photo.sortOrder === "number"));
  assert.equal(exported.incomplete, undefined);

  const now = new Date("2027-01-10T09:00:00Z");
  await run(`UPDATE node_overlays SET hidden=1 WHERE workspace_slug='mara-and-finn' AND node_id='${CEREMONY}'`);
  try {
    await photos.cleanupDatePhotos(now);
    assert.deepEqual(await photos.cleanupDatePhotos(new Date(now.getTime() + 8 * 86_400_000)), { deleted: 3, waiting: 0 });
    for (const photo of three) assert.deepEqual(files(photo.id), []);
    assert.deepEqual(await rows(), []);
  } finally {
    await run(`UPDATE node_overlays SET hidden=0 WHERE workspace_slug='mara-and-finn' AND node_id='${CEREMONY}'`);
  }
});
