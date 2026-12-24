/**
 * The shared page, against a real libSQL file built from the committed
 * Timeline migrations. Guests are read through the real resolver, so every
 * "guests see" below is what `/s/[token]` would be given.
 *
 * Invented people and dates only.
 */

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, beforeEach, test } from "node:test";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";

const temporaryDatabase = () =>
  pathToFileURL(join(mkdtempSync(join(tmpdir(), "timeline-shared-page-")), "timeline.db")).href;
const url = temporaryDatabase();
process.env.SIGNAL_ACCESS_MODE = "development";
process.env.TIMELINE_DATABASE_URL = url;
for (const name of [
  "TIMELINE_AUTH_TOKEN", "NEXT_PUBLIC_DEMO_MODE", "DEMO_MODE", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN",
]) delete process.env[name];
const newKey = () => randomBytes(32).toString("base64");
const KEY = newKey();

const PLAN = { workspaceSlug: "mara-and-finn", projectSlug: "plan" } as const;
const DAY = "2027-06-19";
const BIG_DAY = "manual:plan:big-day";
const CAKE = "manual:plan:cake";
const BAND = "manual:plan:band";
const authority = { kind: "tasks", sourceWorkspaceId: "tasks-1" } as const;
const defaults = { audienceKind: "couple", timezone: "Europe/Dublin" } as const;
const common = { ...PLAN, authority, defaults, targetDate: DAY } as const;

let client: Client;
let page: typeof import("./shared-page");
let audience: typeof import("./audience-timeline");
let queries: typeof import("./db/timeline-queries");
let hashAudienceToken: (raw: string) => string;

const migrationFile = (name: string) =>
  readFileSync(new URL(`../../../../drizzle-timeline/${name}`, import.meta.url), "utf8").replace(/^﻿/, "");
const statements = (tag: string) =>
  migrationFile(`${tag}.sql`).split("--> statement-breakpoint").map((part) => part.trim()).filter(Boolean);
const rows = async (sql: string) => (await client.execute(sql)).rows.map((row) => ({ ...row }));
const count = async (table: string) => Number((await rows(`SELECT count(*) n FROM ${table}`))[0].n);

async function addDate(nodeId: string, title: string, date: string) {
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, {
    nodeId, source: "manual", manualTitle: title, manualStatus: "next", manualTargetDate: date, dateOverrideMode: "inherit",
  });
}

before(async () => {
  client = createClient({ url });
  const journal = JSON.parse(migrationFile("meta/_journal.json")) as { entries: { tag: string }[] };
  for (const { tag } of journal.entries) for (const statement of statements(tag)) await client.executeMultiple(statement);
  page = await import("./shared-page");
  audience = await import("./audience-timeline");
  // These pages name a Tasks Project, so the guest resolver would ask Tasks
  // about a venue gift. Answer "none" here and open no Tasks database; the
  // gift line has its own cases in couple-artifact-boundary.test.ts.
  (await import("./gifted-by")).setGiftNameReaderForTests(async () => null);
  queries = await import("./db/timeline-queries");
  ({ hashAudienceToken } = await import("../lib/audience-timeline"));
});

beforeEach(async () => {
  process.env.PROVIDER_TOKEN_KEY = KEY;
  for (const table of [
    "timeline_share_links", "timeline_guest_deliveries", "timeline_guest_subscriptions", "audience_shares",
    "timeline_publication_presentation", "timeline_publication_items", "timeline_publications",
    "timeline_project_presentation", "node_overlays", "tasks", "projects", "workspaces",
  ]) await client.execute(`DELETE FROM ${table}`);
  await client.batch([
    "INSERT INTO workspaces(slug,name,owner_user_id,suite_workspace_id) VALUES ('mara-and-finn','Mara and Finn','owner','tasks-1')",
    "INSERT INTO projects(workspace_slug,slug,name,one_liner,accent,source_tasks_workspace_id,sort_order) VALUES ('mara-and-finn','plan','Mara and Finn','','default','tasks-1',0),('mara-and-finn','other','Another plan','','default',NULL,1)",
  ], "write");
  await addDate(BIG_DAY, "The wedding day", DAY);
  await addDate(CAKE, "Cake tasting", "2027-02-14");
  await addDate(BAND, "Call the band about money", "2027-03-01");
});

async function guests(token: string) {
  const result = await audience.resolveAudienceTimeline(token);
  if (result.kind !== "ok") return { kind: result.kind, titles: [] as string[], items: [], json: "", primary: null };
  // By day, so no test rests on the order two dates were switched on.
  const items = result.dto.sections.flatMap((section) => section.items)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return {
    kind: result.kind,
    items,
    titles: items.map((item) => item.title),
    json: JSON.stringify(result.dto),
    primary: result.dto.primaryDate ?? null,
  };
}

async function share() {
  const result = await page.sharePlan(common);
  assert.ok(result.rawToken);
  return { ...result, rawToken: result.rawToken };
}
const show = (nodeId: string) => page.setDateVisibility({ ...common, nodeId, visible: true });
const hide = (nodeId: string) => page.setDateVisibility({ ...PLAN, defaults, targetDate: DAY, nodeId, visible: false });
const view = async () => (await page.getSharedPageView({ ...PLAN, targetDate: DAY }))!;
const visible = async () => [...(await view()).visibleNodeIds].sort();

async function follow(token: string, email: string, state = "confirmed") {
  const [row] = await rows(`SELECT publication_id FROM audience_shares WHERE token_hash='${hashAudienceToken(token)}'`);
  await client.execute({
    sql: "INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,delivery_state,confirmed_at) VALUES (?,?,?,?,?,?,'sent',1)",
    args: [`${email}:${token.slice(0, 6)}`, String(row.publication_id), hashAudienceToken(token), email, `hash-of-${email}`, state],
  });
}
const followersOf = async (token: string) =>
  (await rows(`SELECT email, state FROM timeline_guest_subscriptions WHERE share_token_hash='${hashAudienceToken(token)}' ORDER BY email`))
    .map((row) => `${row.email} ${row.state}`);

test("sharing shows the big day and nothing else", async () => {
  assert.deepEqual(await visible(), [BIG_DAY], "the owner is told before they share");
  const { rawToken, dateCount, canCopyAgain } = await share();
  assert.equal(dateCount, 1);
  assert.equal(canCopyAgain, true);
  const seen = await guests(rawToken);
  assert.deepEqual(seen.titles, ["The wedding day"]);
  assert.deepEqual(seen.primary, { label: "Wedding day", date: DAY });
  assert.ok(!/Cake|band|money/i.test(seen.json));
  assert.deepEqual(await rows("SELECT source_object_id, label, owner_display_label, state FROM timeline_publications"), [
    { source_object_id: "plan:plan", label: "Mara and Finn", owner_display_label: null, state: "published" },
  ]);
});

test("a plan with no dates refuses in plain words and leaves nothing behind", async () => {
  await client.execute("DELETE FROM node_overlays");
  await assert.rejects(page.sharePlan(common), /Add a date first, then share\./);
  assert.equal(await count("timeline_publications"), 0);
});

test("without a big day the last date is shared, and nothing is counted to", async () => {
  await client.execute(`DELETE FROM node_overlays WHERE node_id='${BIG_DAY}'`);
  const { rawToken } = await page.sharePlan({ ...common, targetDate: null });
  const seen = await guests(rawToken!);
  assert.deepEqual(seen.titles, ["Call the band about money"]);
  assert.equal(seen.primary, null);
});

test("private, visible, private: guests see a date only while it is switched on", async () => {
  const { rawToken } = await share();
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, manualTitle: "Cake tasting in town" });
  assert.equal((await page.projectToSharedPage({ ...PLAN, nodeIds: [CAKE] })).status, "none", "saving a private date shares nothing");
  assert.deepEqual((await guests(rawToken)).titles, ["The wedding day"]);

  assert.equal((await show(CAKE)).status, "updated");
  const first = (await guests(rawToken)).items.find((item) => item.title === "Cake tasting in town");
  assert.ok(first);
  assert.equal((await show(CAKE)).status, "unchanged", "a second press changes nothing");

  assert.deepEqual((await hide(CAKE)).removed, [CAKE]);
  const hidden = await guests(rawToken);
  assert.deepEqual(hidden.titles, ["The wedding day"]);
  assert.ok(!hidden.json.includes("Cake"));
  assert.deepEqual(await rows(`SELECT public_id FROM timeline_publication_items WHERE source_relation='${CAKE}'`), []);

  // Undo is the same write the other way, and it is the same date to a guest's calendar.
  await show(CAKE);
  assert.deepEqual((await guests(rawToken)).items.find((item) => item.publicId === first.publicId), first);
});

test("the link never changes when dates do", async () => {
  const { rawToken } = await share();
  const shares = await rows("SELECT id, token_hash, state, version, expires_at FROM audience_shares");
  await show(CAKE);
  await hide(BIG_DAY);
  await hide(CAKE);
  await show(BIG_DAY);
  assert.deepEqual(await rows("SELECT id, token_hash, state, version, expires_at FROM audience_shares"), shares);
  assert.equal((await guests(rawToken)).kind, "ok");
});

test("a choice made before sharing is kept on a draft nobody can open", async () => {
  assert.equal((await show(CAKE)).state, "draft");
  assert.equal(await count("audience_shares"), 0);
  assert.deepEqual(await visible(), [BIG_DAY, CAKE]);
  const { rawToken } = await share();
  assert.deepEqual((await guests(rawToken)).titles, ["Cake tasting", "The wedding day"]);
  assert.equal(await count("timeline_publications"), 1);
});

test("hiding the big day before sharing is kept too, and an empty page is refused", async () => {
  assert.equal((await hide(CAKE)).status, "none", "a date that would not be shown needs no record");
  assert.equal(await count("timeline_publications"), 0);
  await hide(BIG_DAY);
  assert.deepEqual(await visible(), []);
  await assert.rejects(page.sharePlan(common), /Choose at least one date guests can see, then share\./);
  await show(CAKE);
  const { rawToken } = await share();
  const seen = await guests(rawToken);
  assert.deepEqual(seen.titles, ["Cake tasting"]);
  assert.equal(seen.primary, null);
  assert.ok(!seen.json.includes(DAY), "a hidden big day is not given away by the countdown");
});

test("the countdown goes when the big day is hidden, returns with it, and moves with it", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  await hide(BIG_DAY);
  const hidden = await guests(rawToken);
  assert.equal(hidden.primary, null);
  assert.ok(!hidden.json.includes(DAY));
  await show(BIG_DAY);
  assert.deepEqual((await guests(rawToken)).primary, { label: "Wedding day", date: DAY });

  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: BIG_DAY, dateOverrideMode: "date", dateOverride: "2027-06-26" });
  const moved = await page.projectToSharedPage({ ...PLAN, nodeIds: [BIG_DAY] });
  assert.deepEqual(moved.moves, [{ nodeId: BIG_DAY, title: "The wedding day", fromDate: DAY, toDate: "2027-06-26" }]);
  const seen = await guests(rawToken);
  assert.deepEqual(seen.primary, { label: "Wedding day", date: "2027-06-26" });
  assert.ok(!seen.json.includes(DAY));
});

test("a countdown the owner hid stays hidden through a save", async () => {
  const { rawToken, publicationId } = await share();
  await audience.setAudiencePrimaryDate({ publicationId, workspaceSlug: PLAN.workspaceSlug, primaryDateLabel: null, primaryDate: null });
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: BIG_DAY, manualTitle: "Our day" });
  await page.projectToSharedPage({ ...PLAN, nodeIds: [BIG_DAY] });
  const seen = await guests(rawToken);
  assert.deepEqual(seen.titles, ["Our day"]);
  assert.equal(seen.primary, null);
});

test("time, place and note follow a shared date, and nothing else's do", async () => {
  const { master3Settings } = await import("./master3-settings");
  const { rawToken } = await share();
  await show(CAKE);
  const save = async (nodeId: string, details: { time?: string | null; place?: string | null; note?: string | null }) => {
    await master3Settings.setProjectItemDetails("owner", PLAN.workspaceSlug, PLAN.projectSlug, nodeId, details);
    return (await page.projectToSharedPage({ ...PLAN, nodeIds: [nodeId], details: "exact" })).status;
  };
  const seen = async () => (await guests(rawToken)).json;

  assert.equal(await save(BAND, { place: "The private bakery", note: "Ask about a discount" }), "none");
  assert.ok(!/bakery|discount/.test(await seen()), "a private date's details stay private");

  assert.equal(await save(CAKE, { place: "Mill Lane", note: "Bring a friend" }), "updated");
  assert.match(await seen(), /Mill Lane/);
  assert.match(await seen(), /Bring a friend/);
  assert.equal(await save(CAKE, { note: null }), "updated");
  assert.ok(!(await seen()).includes("Bring a friend"));
  await hide(CAKE);
  assert.ok(
    !JSON.stringify(await rows("SELECT settings_json FROM timeline_publication_presentation")).includes("Mill Lane"),
    "nothing of a hidden date is left on the page's record",
  );
});

test("a date taken off the Timeline comes off the page; one that has gone waits for the owner", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  await show(BAND);
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, hidden: true });
  assert.deepEqual((await page.projectToSharedPage({ ...PLAN, nodeIds: [CAKE] })).removed, [CAKE]);
  await client.execute(`DELETE FROM node_overlays WHERE node_id='${BAND}'`);
  await page.projectToSharedPage({ ...PLAN, nodeIds: [BAND] });
  assert.deepEqual((await guests(rawToken)).titles, ["Call the band about money", "The wedding day"]);
  assert.deepEqual((await view()).differences.map(({ nodeId, kind }) => [nodeId, kind]), [[BAND, "gone"]]);
});

test("the page is updated only from the list the owner saw", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  // As an older page is: the plan moved on and the page did not.
  await client.execute(`UPDATE timeline_publication_items SET title='Old name', calendar_date='2027-01-01' WHERE source_relation='${CAKE}'`);
  const seen = await view();
  assert.deepEqual(seen.differences, [{
    nodeId: CAKE, kind: "changed", pageTitle: "Old name", pageDate: "2027-01-01", planTitle: "Cake tasting", planDate: "2027-02-14",
  }]);
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, manualTitle: "Cake tasting, moved" });
  const late = await page.updateSharedPage({ ...PLAN, authority, seenKey: seen.differencesKey });
  assert.equal(late.status, "list-changed");
  assert.ok((await guests(rawToken)).titles.includes("Old name"), "nothing is written from a list that is out of date");
  assert.equal((await page.updateSharedPage({ ...PLAN, authority, seenKey: (await view()).differencesKey })).status, "updated");
  assert.ok((await guests(rawToken)).titles.includes("Cake tasting, moved"));
  assert.deepEqual((await view()).differences, []);
});

test("a date from another project is never shown", async () => {
  await client.execute("INSERT INTO tasks(id,workspace_slug,project_slug,title,description,kind,target_date) VALUES ('ms-1','mara-and-finn','plan','Synced date','','milestone','2027-04-01')");
  const { rawToken } = await share();
  await assert.rejects(
    page.setDateVisibility({ ...common, authority: { kind: "tasks", sourceWorkspaceId: "tasks-2" }, nodeId: "ms-1", visible: true }),
    /belongs to a different project/,
  );
  await client.execute("UPDATE projects SET source_tasks_workspace_id=NULL WHERE slug='plan'");
  await assert.rejects(show("ms-1"), /refreshes from Tasks/);
  await assert.rejects(show("manual:other:cake"), /no longer part of this project/);
  assert.deepEqual((await guests(rawToken)).titles, ["The wedding day"]);
});

test("a save whose page write fails answers stale and leaves the page whole", async () => {
  const { rawToken } = await share();
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: BIG_DAY, manualTitle: "Renamed" });
  await client.execute("CREATE TRIGGER reject_page BEFORE UPDATE ON timeline_publications BEGIN SELECT RAISE(ABORT,'synthetic'); END");
  try {
    assert.deepEqual(await page.sharedPageAfterSave({ ...PLAN, nodeIds: [BIG_DAY] }), { status: "stale" });
  } finally {
    await client.execute("DROP TRIGGER reject_page");
  }
  assert.deepEqual((await guests(rawToken)).titles, ["The wedding day"]);
  assert.equal((await page.sharedPageAfterSave({ ...PLAN, nodeIds: [BIG_DAY] })).status, "updated");
  assert.deepEqual((await guests(rawToken)).titles, ["Renamed"]);
});

test("new words reach a live page only with fresh proof, and taking a date off never asks", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  let asked = 0;
  const save = (nodeId: string, proveSource: () => Promise<typeof authority>) =>
    page.sharedPageAfterSave({ ...PLAN, nodeIds: [nodeId], details: "exact", proveSource });
  const removed = async () => { asked += 1; throw new TypeError("not a member"); };
  const member = async () => { asked += 1; return authority; };

  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, manualTitle: "Cake tasting, moved" });
  assert.deepEqual(await save(CAKE, removed), { status: "stale" });
  assert.equal(asked, 1);
  assert.ok(!(await guests(rawToken)).json.includes("moved"));
  assert.equal((await save(BAND, removed)).status, "none");
  assert.equal(asked, 1, "a private date asks nothing");
  assert.equal((await save(CAKE, member)).status, "updated");
  assert.ok((await guests(rawToken)).titles.includes("Cake tasting, moved"));

  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, hidden: true });
  assert.equal((await save(CAKE, removed)).status, "updated");
  assert.equal(asked, 2, "only the save that changed words asked");
  assert.deepEqual((await guests(rawToken)).titles, ["The wedding day"]);

  // Both saves that can carry words to guests go through one helper, which always asks.
  const actions = readFileSync(new URL("./actions/workspaces.ts", import.meta.url), "utf8");
  assert.match(actions, /proveSource: \(\) => requireFreshAudienceMutationAuthority\(userId, workspace\)/);
  assert.equal(actions.match(/await updateSharedPage\(userId, workspace, /g)?.length, 2);
});

test("a retry after an undo puts the date back in front of guests, and an ordinary one never does", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, hidden: true });
  await page.projectToSharedPage({ ...PLAN, nodeIds: [CAKE] });
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, hidden: false });
  const retry = (show: Parameters<typeof page.retrySharedPage>[0]["show"]) =>
    page.retrySharedPage({ ...PLAN, nodeId: CAKE, authority, show });
  assert.equal((await retry(null)).status, "none");
  assert.deepEqual((await guests(rawToken)).titles, ["The wedding day"]);
  assert.equal((await retry({ defaults, targetDate: DAY })).status, "updated");
  assert.deepEqual((await guests(rawToken)).titles, ["Cake tasting", "The wedding day"]);
  // Already there, as after an answer that was lost: it is brought up to the plan.
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: CAKE, manualTitle: "Cake, again" });
  assert.equal((await retry({ defaults, targetDate: DAY })).status, "updated");
  assert.ok((await guests(rawToken)).titles.includes("Cake, again"));
});

/** A page from before pages followed the plan: it counts to a day, and no date on it is that day. */
async function olderPageCountingTo(day: string) {
  const { rawToken, publicationId } = await share();
  await show(CAKE);
  await client.execute(`DELETE FROM timeline_publication_items WHERE source_relation='${BIG_DAY}'`);
  await client.execute(`UPDATE timeline_publications SET primary_date='${day}', primary_date_label='Wedding day' WHERE id='${publicationId}'`);
  return rawToken;
}

test("a countdown to a day that no date on the page is on is shown to the owner, and an update ends it", async () => {
  const rawToken = await olderPageCountingTo("2027-06-01");
  assert.deepEqual((await guests(rawToken)).primary, { label: "Wedding day", date: "2027-06-01" }, "nothing changes by itself");
  const seen = await view();
  assert.deepEqual(seen.differences, [
    { nodeId: "", kind: "countdown", pageTitle: "Wedding day", pageDate: "2027-06-01", planTitle: null, planDate: null },
  ]);
  assert.equal((await page.updateSharedPage({ ...PLAN, authority, seenKey: seen.differencesKey })).status, "updated");
  const after = await guests(rawToken);
  assert.equal(after.primary, null);
  assert.deepEqual(after.titles, ["Cake tasting"]);
  assert.deepEqual((await view()).differences, []);
});

test("'Just for you' on the big day ends an older countdown, even once the plan's day has moved", async () => {
  const rawToken = await olderPageCountingTo("2027-06-01");
  await hide(CAKE);
  assert.deepEqual((await guests(rawToken)).primary?.date, "2027-06-01", "hiding another date is not about the countdown");
  await hide(BIG_DAY);
  assert.equal((await guests(rawToken)).primary, null);
  assert.ok(!(await guests(rawToken)).json.includes("2027-06"));
});

test("a new target date reaches guests, but a big day made later stays private on a live page", async () => {
  const { ensureBigDayRow } = await import("./big-day");
  const { rawToken } = await share();
  await ensureBigDayRow(PLAN.workspaceSlug, PLAN.projectSlug, "2027-07-03", "The wedding day");
  assert.deepEqual((await guests(rawToken)).primary, { label: "Wedding day", date: "2027-07-03" });

  await show(CAKE);
  await hide(BIG_DAY);
  await client.execute(`DELETE FROM node_overlays WHERE node_id='${BIG_DAY}'`);
  await ensureBigDayRow(PLAN.workspaceSlug, PLAN.projectSlug, "2027-07-10", "The wedding day");
  assert.deepEqual((await guests(rawToken)).titles, ["Cake tasting"]);
});

test("a new target date never undoes 'Just for you' on a page not yet shared", async () => {
  const { ensureBigDayRow } = await import("./big-day");
  await show(CAKE);
  await hide(BIG_DAY);
  await ensureBigDayRow(PLAN.workspaceSlug, PLAN.projectSlug, "2027-07-03", "The wedding day");
  assert.deepEqual(await visible(), [CAKE]);
});

test("the link can be copied again, and is stored only sealed", async () => {
  const { rawToken } = await share();
  assert.deepEqual(await page.revealShareLink(PLAN), { status: "link", rawToken });
  assert.equal((await page.sharePlan(common)).rawToken, rawToken, "a second press keeps the link");
  assert.equal(await count("audience_shares"), 1);
  for (const { name } of await rows("SELECT name FROM sqlite_master WHERE type='table'")) {
    assert.ok(!JSON.stringify(await rows(`SELECT * FROM "${name}"`)).includes(rawToken), `${name} holds an unsealed link`);
  }
  assert.ok(!JSON.stringify(await view()).includes(rawToken), "the owner's page data never carries the link");
  assert.equal((await view()).canCopyLink, true);

  const { open } = await import("@/server/crypto/secret-box");
  const { shareLinkContext } = await import("./share-link-box");
  const [copy] = await rows("SELECT share_id, sealed_token FROM timeline_share_links");
  assert.equal(open(String(copy.sealed_token), shareLinkContext(String(copy.share_id))), rawToken);
  assert.throws(() => open(String(copy.sealed_token), shareLinkContext("another-share")), "a copy opens only as its own share");
});

test("without a key sharing still works, and the link is shown once", async () => {
  delete process.env.PROVIDER_TOKEN_KEY;
  const { rawToken, canCopyAgain } = await share();
  assert.equal(canCopyAgain, false);
  assert.equal((await guests(rawToken)).kind, "ok");
  assert.deepEqual(await page.revealShareLink(PLAN), { status: "unavailable" });
  assert.equal((await view()).canCopyLink, false);
  assert.equal((await page.sharePlan(common)).rawToken, null);
});

test("a lost key never breaks a guest's link; the owner gets one more beside it", async () => {
  const { rawToken } = await share();
  process.env.PROVIDER_TOKEN_KEY = newKey();
  assert.deepEqual(await page.revealShareLink(PLAN), { status: "no-copy" });
  const extra = await page.addShareLink({ ...PLAN, authority });
  assert.notEqual(extra.rawToken, rawToken);
  assert.equal((await page.addShareLink({ ...PLAN, authority })).rawToken, extra.rawToken, "a double press makes one");
  assert.equal((await guests(rawToken)).kind, "ok");
  assert.equal((await guests(extra.rawToken)).kind, "ok");
  assert.deepEqual(await page.revealShareLink(PLAN), { status: "link", rawToken: extra.rawToken });
});

test("a new link stops the old one, keeps its end date, and everyone following stays", async () => {
  const { rawToken } = await share();
  await client.execute("UPDATE audience_shares SET expires_at=unixepoch('2090-01-01')");
  await follow(rawToken, "ana@example.test");
  await follow(rawToken, "ben@example.test", "unsubscribed");
  const next = await page.replaceShareLink({ ...PLAN, authority });
  assert.notEqual((await guests(rawToken)).kind, "ok");
  assert.equal((await guests(next.rawToken)).kind, "ok");
  assert.deepEqual(await followersOf(next.rawToken), ["ana@example.test confirmed", "ben@example.test unsubscribed"]);
  assert.equal(await count("audience_shares WHERE state='active' AND expires_at=unixepoch('2090-01-01')"), 1);
  assert.equal(await count("timeline_share_links"), 1, "a stopped link's copy is gone");
});

test("an end date belongs to the link that works, and can be taken off again", async () => {
  const { rawToken, publicationId } = await share();
  assert.equal((await view()).linkEndsOn, null);
  await audience.setShareLinkEnd(publicationId, PLAN.workspaceSlug, "2090-01-01");
  assert.equal((await view()).linkEndsOn, "2090-01-01", "the day chosen, not the midnight after it");
  assert.deepEqual(await audience.shareLinkEnd(publicationId, "Europe/Dublin"), { hasWorkingLink: true, endsOn: "2090-01-01" });
  assert.equal((await guests(rawToken)).kind, "ok");
  await assert.rejects(audience.setShareLinkEnd(publicationId, PLAN.workspaceSlug, "2020-01-01"), /today or a later day/);
  await assert.rejects(audience.setShareLinkEnd(publicationId, "someone-else", null), /not found/);
  await audience.setShareLinkEnd(publicationId, PLAN.workspaceSlug, null);
  assert.equal((await view()).linkEndsOn, null);
  await client.execute("UPDATE audience_shares SET expires_at=1");
  await assert.rejects(audience.setShareLinkEnd(publicationId, PLAN.workspaceSlug, null), /no working link/, "a link that has stopped is never brought back");
  assert.notEqual((await guests(rawToken)).kind, "ok");
});

test("someone following through two links keeps one confirmed place", async () => {
  const { rawToken } = await share();
  process.env.PROVIDER_TOKEN_KEY = newKey();
  const extra = await page.addShareLink({ ...PLAN, authority });
  await follow(rawToken, "ana@example.test", "pending");
  await follow(extra.rawToken, "ana@example.test");
  const next = await page.replaceShareLink({ ...PLAN, authority });
  assert.deepEqual(await followersOf(next.rawToken), ["ana@example.test confirmed"]);
});

test("turning sharing off stops every link and keeps the choices for next time", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  await follow(rawToken, "ana@example.test");
  assert.equal(await page.turnOffSharing(PLAN), true);
  assert.equal(await page.turnOffSharing(PLAN), false);
  assert.notEqual((await guests(rawToken)).kind, "ok");
  assert.deepEqual(await page.revealShareLink(PLAN), { status: "no-link" });
  assert.equal(await count("timeline_share_links"), 0);
  await assert.rejects(page.replaceShareLink({ ...PLAN, authority }), /Share this timeline first/);
  assert.deepEqual(await visible(), [BIG_DAY, CAKE]);

  const again = await share();
  assert.notEqual(again.rawToken, rawToken);
  assert.notEqual((await guests(rawToken)).kind, "ok", "the old link does not come back");
  assert.deepEqual((await guests(again.rawToken)).titles, ["Cake tasting", "The wedding day"]);
  assert.deepEqual(await followersOf(again.rawToken), ["ana@example.test confirmed"]);
});

test("older pages keep their links and are claimed by the plan their dates came from", async () => {
  await client.batch([
    "INSERT INTO timeline_publications(id,workspace_slug,source_workspace_id,source_object_id,source_digest,label,audience_kind,timezone,state,published_at,created_at) VALUES ('older','mara-and-finn','tasks-1','selection:older','d','Save the date','couple','Europe/Dublin','published',100,100),('old','mara-and-finn','tasks-1','selection:old','d','Our plans','couple','Europe/Dublin','published',200,200)",
    `INSERT INTO timeline_publication_items(public_id,publication_id,title,calendar_date,state,source_relation,source_digest) VALUES ('i1','older','The day','${DAY}','next','${BIG_DAY}','d'),('i2','old','The day','${DAY}','next','${BIG_DAY}','d')`,
    "INSERT INTO audience_shares(id,publication_id,token_hash,state) VALUES ('s1','older','h1','active'),('s2','old','h2','active')",
  ], "write");
  const seen = await view();
  assert.equal(seen.publicationId, "old", "the newest page is the plan's page");
  assert.deepEqual(seen.olderLinks.map(({ publicationId, label, dateCount }) => ({ publicationId, label, dateCount })), [
    { publicationId: "older", label: "Save the date", dateCount: 1 },
  ]);
  assert.equal((await page.getSharedPageView({ ...PLAN, projectSlug: "other" }))?.publicationId, null);
  assert.deepEqual(
    (await audience.getOwnerAudiencePublications(PLAN.workspaceSlug)).map(({ id, projectSlug }) => `${id} ${projectSlug}`).sort(),
    ["old plan", "older plan"],
  );
  // A switch writes to the plan's page alone, and touches no date but its own.
  await show(CAKE);
  assert.deepEqual(await rows("SELECT publication_id, title FROM timeline_publication_items ORDER BY publication_id DESC, title"), [
    { publication_id: "older", title: "The day" },
    { publication_id: "old", title: "Cake tasting" },
    { publication_id: "old", title: "The day" },
  ]);
  assert.deepEqual(await rows("SELECT id, token_hash, state FROM audience_shares ORDER BY id"), [
    { id: "s1", token_hash: "h1", state: "active" },
    { id: "s2", token_hash: "h2", state: "active" },
  ]);
});

test("a live page that belongs to no plan any more can still be turned off, from the first one only", async () => {
  await client.batch([
    "INSERT INTO timeline_publications(id,workspace_slug,source_workspace_id,source_object_id,source_digest,label,audience_kind,timezone,state,published_at,created_at) VALUES ('gone-dates','mara-and-finn','tasks-1','selection:gone','d','Our first plan','couple','Europe/Dublin','published',100,100),('gone-plan','mara-and-finn','tasks-1','plan:deleted','d','A deleted plan','couple','Europe/Dublin','published',200,200)",
    "INSERT INTO timeline_publication_items(public_id,publication_id,title,state,source_relation,source_digest) VALUES ('g1','gone-dates','Engagement drinks','next','task-that-left','d')",
    "INSERT INTO audience_shares(id,publication_id,token_hash,state) VALUES ('g1','gone-dates','g1','active'),('g2','gone-plan','g2','active')",
  ], "write");
  const strays = async (projectSlug: string) =>
    (await page.getSharedPageView({ ...PLAN, projectSlug }))!.olderLinks.map((link) => link.publicationId).sort();
  assert.deepEqual(await strays("plan"), ["gone-dates", "gone-plan"]);
  assert.deepEqual(await strays("other"), []);
  // It is only listed. The plan's own page is still its own, and a switch there leaves it alone.
  assert.equal((await view()).publicationId, null);
  await share();
  assert.deepEqual(await strays("plan"), ["gone-dates", "gone-plan"]);
  assert.deepEqual(await rows("SELECT title FROM timeline_publication_items WHERE publication_id='gone-dates'"), [{ title: "Engagement drinks" }]);
  await audience.unpublishAudiencePublication("gone-dates", PLAN.workspaceSlug);
  assert.deepEqual(await strays("plan"), ["gone-plan"]);
});

test("nothing internal, private or sealed is in what guests are given", async () => {
  const { rawToken } = await share();
  await show(CAKE);
  await follow(rawToken, "ana@example.test");
  const { json, items } = await guests(rawToken);
  const [copy] = await rows("SELECT share_id, sealed_token FROM timeline_share_links");
  for (const secret of [
    rawToken, String(copy.share_id), String(copy.sealed_token), "manual:", "plan:", "tasks-1",
    PLAN.workspaceSlug, "ana@example.test", "Call the band", "source", "sealed", "digest",
  ]) assert.ok(!json.toLowerCase().includes(secret.toLowerCase()), `the guest page carried "${secret}"`);
  for (const item of items) assert.match(item.publicId, /^[0-9a-f-]{36}$/);
});

test("no write to the shared page queues an email", async () => {
  const { rawToken, publicationId } = await share();
  await follow(rawToken, "ana@example.test");
  await show(CAKE);
  await queries.upsertNodeOverlay(PLAN.workspaceSlug, { nodeId: BIG_DAY, dateOverrideMode: "date", dateOverride: "2027-06-26" });
  assert.equal((await page.projectToSharedPage({ ...PLAN, nodeIds: [BIG_DAY] })).status, "updated");
  const [item] = await rows("SELECT public_id FROM timeline_publication_items LIMIT 1");
  const owned = { publicationId, workspaceSlug: PLAN.workspaceSlug };
  await audience.updateAudiencePublicationItem({
    ...owned, publicId: String(item.public_id), title: "Edited", calendarDate: "2027-06-27", state: "next",
  });
  await audience.setAudiencePrimaryDate({ ...owned, primaryDateLabel: "The day", primaryDate: "2027-06-27" });
  await audience.rotateAudienceShare(publicationId, PLAN.workspaceSlug, null);
  await page.turnOffSharing(PLAN);
  await audience.publishAudiencePublication(publicationId, PLAN.workspaceSlug, null);
  assert.equal(await count("timeline_guest_subscriptions"), 1);
  assert.equal(await count("timeline_guest_deliveries"), 0);
});

test("a draft may start empty, but never goes out empty", async () => {
  const create = (projectSlug: string | null) => audience.createAudiencePublication({
    workspaceSlug: PLAN.workspaceSlug, projectSlug, sourceAuthority: authority, label: "Plan", audienceKind: "couple",
    ownerDisplayLabel: null, primaryDateLabel: null, primaryDate: null, timezone: "Europe/Dublin", selectedSourceIds: [],
  });
  await assert.rejects(create(null), /Select at least one date/);
  const id = await create(PLAN.projectSlug);
  await assert.rejects(audience.publishAudiencePublication(id, PLAN.workspaceSlug, null), /Choose at least one date/);
  assert.equal(await count("audience_shares"), 0);
});

test("before the later migrations, sharing works and the link is shown once", async () => {
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("./db/timeline-schema");
  const early = createClient({ url: temporaryDatabase() });
  try {
    for (const statement of statements("0000_timeline_baseline")) await early.executeMultiple(statement);
    await early.batch([
      "INSERT INTO workspaces(slug,name,owner_user_id,suite_workspace_id) VALUES ('mara-and-finn','Mara and Finn','owner','tasks-1')",
      "INSERT INTO projects(workspace_slug,slug,name,one_liner,accent) VALUES ('mara-and-finn','plan','Mara and Finn','','default')",
      `INSERT INTO node_overlays(workspace_slug,node_id,source,manual_title,manual_target_date) VALUES ('mara-and-finn','${BIG_DAY}','manual','The wedding day','${DAY}'),('mara-and-finn','${CAKE}','manual','Cake tasting','2027-02-14')`,
    ], "write");
    const database = drizzle(early, { schema }) as NonNullable<Parameters<typeof page.sharePlan>[1]>;
    const shared = await page.sharePlan(common, database);
    assert.ok(shared.rawToken);
    assert.equal(shared.canCopyAgain, false);
    await page.setDateVisibility({ ...common, nodeId: CAKE, visible: true }, database);
    assert.deepEqual(await page.revealShareLink(PLAN, database), { status: "unavailable" });
    const seen = (await page.getSharedPageView({ ...PLAN, targetDate: DAY }, database))!;
    assert.equal(seen.canCopyLink, false);
    assert.deepEqual([...seen.visibleNodeIds].sort(), [BIG_DAY, CAKE]);
    assert.equal((await page.replaceShareLink({ ...PLAN, authority }, database)).canCopyAgain, false);
    assert.equal(await page.turnOffSharing(PLAN, database), true);
  } finally {
    early.close();
  }
});

test("a guest is sent a page note only once it is due", async () => {
  const { rawToken } = await share();
  const settings = { presentation: { market: "wedding", place: "Beech Avenue House", locationConsent: true, onDayNote: "Wrap up warmly", venueNote: "Park on the left", afterNote: "Thank you for coming" } };
  await client.execute({
    sql: "INSERT INTO timeline_publication_presentation(publication_id,settings_json) SELECT id, ? FROM timeline_publications WHERE true ON CONFLICT(publication_id) DO UPDATE SET settings_json=excluded.settings_json",
    args: [JSON.stringify(settings)],
  });
  const sentWhenDayIs = async (daysAway: number) => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin" }).format(new Date());
    const day = new Date(Date.parse(today) + daysAway * 86_400_000).toISOString().slice(0, 10);
    await client.execute({ sql: "UPDATE timeline_publications SET primary_date=?", args: [day] });
    await client.execute({ sql: "UPDATE timeline_publication_items SET calendar_date=?", args: [day] });
    const { kind, json } = await guests(rawToken);
    assert.equal(kind, "ok");
    return ["Wrap up", "Park on", "Thank you for"].filter((words) => json.includes(words));
  };
  assert.deepEqual(await sentWhenDayIs(30), []);
  assert.deepEqual(await sentWhenDayIs(1), ["Wrap up", "Park on"]);
  assert.deepEqual(await sentWhenDayIs(-1), ["Thank you for"]);
  // What the owner wrote is still all there.
  assert.deepEqual(JSON.parse(String((await rows("SELECT settings_json FROM timeline_publication_presentation"))[0].settings_json)), settings);
});
