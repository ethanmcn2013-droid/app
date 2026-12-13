/**
 * "Tell everyone", from a date moving on the plan to the emails, against a
 * real libSQL file built from the committed Timeline migrations. Only the
 * email provider is replaced. Invented people and dates only.
 */

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, beforeEach, test } from "node:test";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import type { GuestNotificationMessage, GuestNotificationTransport } from "./guest-notifications";

process.env.SIGNAL_ACCESS_MODE = "development";
process.env.TIMELINE_DATABASE_URL = pathToFileURL(join(mkdtempSync(join(tmpdir(), "timeline-guest-news-")), "timeline.db")).href;
process.env.PROVIDER_TOKEN_KEY = randomBytes(32).toString("base64");
for (const name of [
  "TIMELINE_AUTH_TOKEN", "NEXT_PUBLIC_DEMO_MODE", "DEMO_MODE", "NEXT_PUBLIC_SIGNAL_ACCESS_MODE", "RESEND_API_KEY",
  "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN",
]) delete process.env[name];

const PLAN = { workspaceSlug: "mara-and-finn", projectSlug: "plan" } as const;
const { workspaceSlug } = PLAN;
const DAY = "2027-06-19";
const BIG_DAY = "manual:plan:big-day";
const REPLY = "manual:plan:reply";
const BAND = "manual:plan:band";
const authority = { kind: "tasks", sourceWorkspaceId: "tasks-1" } as const;
const defaults = { audienceKind: "couple", timezone: "Europe/Dublin" } as const;
const common = { ...PLAN, authority, defaults, targetDate: DAY } as const;
/** Every date here is in 2027, so a run on any later day would read as after the wedding. */
const now = new Date("2027-05-01T12:00:00Z");

let client: Client;
let db: typeof import("./db/timeline-client")["db"];
let page: typeof import("./shared-page");
let news: typeof import("./guest-news");
let engine: typeof import("./guest-notifications");
let audience: typeof import("./audience-timeline");
let queries: typeof import("./db/timeline-queries");
let hashAudienceToken: (raw: string) => string;

const rows = async (sql: string) => (await client.execute(sql)).rows.map((row) => ({ ...row }));
const migrate = (tag: string) =>
  client.executeMultiple(readFileSync(`drizzle-timeline/${tag}.sql`, "utf8").replace(/^\uFEFF/, ""));

before(async () => {
  client = createClient({ url: process.env.TIMELINE_DATABASE_URL! });
  const journal = JSON.parse(readFileSync("drizzle-timeline/meta/_journal.json", "utf8")) as { entries: { tag: string }[] };
  for (const { tag } of journal.entries) await migrate(tag);
  ({ db } = await import("./db/timeline-client"));
  page = await import("./shared-page");
  news = await import("./guest-news");
  engine = await import("./guest-notifications");
  audience = await import("./audience-timeline");
  queries = await import("./db/timeline-queries");
  ({ hashAudienceToken } = await import("../lib/audience-timeline"));
});

let publicationId: string, token: string;
beforeEach(async (t) => {
  for (const table of [
    "timeline_guest_news", "timeline_share_links", "timeline_guest_deliveries", "timeline_guest_subscriptions", "audience_shares",
    "timeline_publication_presentation", "timeline_publication_items", "timeline_publications",
    "timeline_project_presentation", "node_overlays", "tasks", "projects", "workspaces",
  ]) await client.execute(`DELETE FROM ${table}`);
  await client.batch([
    "INSERT INTO workspaces(slug,name,owner_user_id,suite_workspace_id) VALUES ('mara-and-finn','Mara and Finn','owner','tasks-1'),('neighbours','Neighbours','someone','tasks-2')",
    "INSERT INTO projects(workspace_slug,slug,name,one_liner,accent,source_tasks_workspace_id,sort_order) VALUES ('mara-and-finn','plan','Mara and Finn','','default','tasks-1',0)",
  ], "write");
  // The shared page reads the clock itself.
  (t as import("node:test").TestContext).mock.timers.enable({ apis: ["Date"], now });
  await addDate(BIG_DAY, "The wedding day", DAY);
  await addDate(REPLY, "Reply by", "2027-08-06");
  await addDate(BAND, "Call the band about money", "2027-03-01");
  const shared = await page.sharePlan(common);
  [publicationId, token] = [shared.publicationId, shared.rawToken!];
  await page.setDateVisibility({ ...common, nodeId: REPLY, visible: true });
});

async function addDate(nodeId: string, title: string, date: string) {
  await queries.upsertNodeOverlay(workspaceSlug, {
    nodeId, source: "manual", manualTitle: title, manualStatus: "next", manualTargetDate: date, dateOverrideMode: "inherit",
  });
}
/** A save on the Timeline, and what follows every save. */
async function move(nodeId: string, date: string) {
  await queries.upsertNodeOverlay(workspaceSlug, { nodeId, manualTargetDate: date });
  return page.sharedPageAfterSave({ ...PLAN, nodeIds: [nodeId] });
}
async function follow(name: string, link = token) {
  await client.execute({
    sql: "INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,delivery_state,confirmed_at) VALUES (?,?,?,?,?,'confirmed','sent',1)",
    args: [name, publicationId, hashAudienceToken(link), `${name}@example.test`, `hash-of-${name}`],
  });
}
const unfollow = (name: string) => client.execute(`UPDATE timeline_guest_subscriptions SET state='unsubscribed' WHERE id='${name}'`);
const offers = () => news.listNews({ workspaceSlug, publicationId }, db);
const deliveries = async () => Number((await rows("SELECT count(*) n FROM timeline_guest_deliveries"))[0].n);
const send = (offer: { id: string; key: string }) => news.sendNews({ workspaceSlug, newsId: offer.id, seenKey: offer.key }, db);
const progress = (newsId: string) => news.readNewsProgress({ workspaceSlug, newsId }, db);

function mailbox(answer: (to: string) => "sent" | "unknown" = () => "sent", beforeSend: () => Promise<void> = async () => {}) {
  const inbox: GuestNotificationMessage[] = [];
  const transport: GuestNotificationTransport = {
    configured: true,
    send: async (message) => { inbox.push(message); return { state: answer(message.to), providerMessageId: `p-${inbox.length}` }; },
  };
  const dispatch = (only?: string): ReturnType<typeof engine.drainGuestNotifications> => engine.drainGuestNotifications({
    database: db, transport, deadline: new Date(Date.now() + 60_000),
    links: { deliveryLink: ({ subscriptionId, purpose }) => `https://example.invalid/s/follow/${purpose}?proof=${subscriptionId}` },
    authorize: async ({ shareTokenHash, publicationId: id }) => {
      await beforeSend();
      return (await audience.resolveAudienceTimelineDigest(shareTokenHash, id)).kind === "ok";
    },
    ...(only ? { news: { id: only, publicationId, kind: "date" as const } } : {}),
  });
  return { inbox, dispatch };
}

test("a date moving on the page offers the owner exactly the email that is then sent", async () => {
  await follow("ana"); await follow("ben");
  await move(REPLY, "2027-08-13");
  const [offer, ...others] = await offers();
  assert.deepEqual(others, []);
  assert.deepEqual(
    [offer.nodeId, offer.title, offer.fromDate, offer.toDate, offer.toDay, offer.recipientCount],
    [REPLY, "Reply by", "2027-08-06", "2027-08-13", "13 August", 2],
  );
  assert.equal(offer.subject, "Reply by is now 13 August");
  assert.equal(offer.body, "Mara and Finn has a new date. Reply by moved from 6 August to 13 August.");
  assert.equal(offer.linkLabel, "See the timeline");
  assert.deepEqual(await news.previewNews({ workspaceSlug, newsId: offer.id }, db), offer);

  const { inbox, dispatch } = mailbox();
  await dispatch();
  assert.equal(await deliveries(), 0, "an offer is not an email");
  assert.equal(inbox.length, 0);
  assert.equal(await progress(offer.id), null);

  assert.deepEqual(await send(offer), { status: "sent", recipientCount: 2, queued: true });
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await progress(offer.id), { recipientCount: 2, sent: 0, notSent: 0, skipped: 0, waiting: 2 });
  await dispatch(offer.id);
  assert.deepEqual(inbox.map((message) => message.to).sort(), ["ana@example.test", "ben@example.test"]);
  const mine = inbox.find((message) => message.to === "ana@example.test")!;
  assert.equal(mine.subject, offer.subject);
  assert.equal(mine.text, `${offer.body}\n\nSee the timeline: https://example.invalid/s/follow/view?proof=ana\nUnsubscribe: https://example.invalid/s/follow/unsubscribe?proof=ana`);
  assert.ok(mine.html.startsWith(`<p>${offer.body}</p>`));
  for (const secret of [REPLY, offer.id, publicationId, token, "tasks-1", workspaceSlug, "ben", "band"]) {
    assert.ok(!JSON.stringify(mine).includes(secret), secret);
  }
  assert.deepEqual(await progress(offer.id), { recipientCount: 2, sent: 2, notSent: 0, skipped: 0, waiting: 0 });
});

test("a second press, and two runs that overlap, still send one email each", async () => {
  await follow("ana"); await follow("ben");
  await move(REPLY, "2027-08-13");
  const [offer] = await offers();
  assert.deepEqual(await send(offer), { status: "sent", recipientCount: 2, queued: true });
  assert.deepEqual(await send(offer), { status: "sent", recipientCount: 2, queued: false });
  assert.equal(await deliveries(), 2);
  // The daily run starts while the first person's email is between its claim and its send.
  // Interleaved rather than parallel: a local file cannot hold two writers in one process.
  let overlapped = false;
  const { inbox, dispatch } = mailbox(undefined, async () => {
    if (overlapped) return;
    overlapped = true;
    await dispatch();
  });
  await dispatch(offer.id);
  assert.equal(overlapped, true);
  assert.deepEqual(inbox.map((message) => message.to).sort(), ["ana@example.test", "ben@example.test"]);
  assert.deepEqual(await send(offer), { status: "sent", recipientCount: 2, queued: false });
  await dispatch();
  assert.equal(inbox.length, 2);
});

test("the owner is asked again when the number of people or the email has changed", async () => {
  await follow("ana"); await follow("ben");
  await move(REPLY, "2027-08-13");
  const [seen] = await offers();
  await unfollow("ben");
  const fewer = await send(seen);
  assert.equal(fewer.status, "changed");
  assert.equal(fewer.status === "changed" && fewer.offer.recipientCount, 1);
  assert.equal(await deliveries(), 0);

  // Another tab moves the date while the email is open.
  await move(REPLY, "2027-08-20");
  assert.ok(fewer.status === "changed");
  const moved = await send(fewer.offer);
  assert.ok(moved.status === "changed");
  assert.equal(moved.offer.body, "Mara and Finn has a new date. Reply by moved from 6 August to 20 August.");
  assert.equal(await deliveries(), 0);

  assert.equal((await send(moved.offer)).status, "sent");
  // And someone who stops between the press and their email is left alone.
  await unfollow("ana");
  const { inbox, dispatch } = mailbox();
  await dispatch();
  assert.equal(inbox.length, 0);
  assert.deepEqual(await progress(seen.id), { recipientCount: 1, sent: 0, notSent: 0, skipped: 1, waiting: 0 });
});

test("an email the provider did not confirm is counted, and never sent twice", async () => {
  for (const name of ["ana", "ben", "cleo"]) await follow(name);
  await move(REPLY, "2027-08-13");
  const [offer] = await offers();
  await send(offer);
  const { inbox, dispatch } = mailbox((to) => (to.startsWith("ben") ? "unknown" : "sent"));
  await dispatch(); await dispatch();
  assert.equal(inbox.length, 3);
  assert.deepEqual(await progress(offer.id), { recipientCount: 3, sent: 2, notSent: 1, skipped: 0, waiting: 0 });
});

test("several moves are one offer, and undoing them leaves none", async () => {
  await follow("ana");
  await move(REPLY, "2027-08-13");
  const [first] = await offers();
  await move(REPLY, "2027-08-20");
  const [second, ...rest] = await offers();
  assert.deepEqual([second.id, second.fromDate, second.toDate, rest.length], [first.id, "2027-08-06", "2027-08-20", 0]);
  await move(REPLY, "2027-08-06");
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await rows("SELECT * FROM timeline_guest_news"), []);
});

test("not now is final for that move, its undo is not news, and the next move is", async () => {
  await follow("ana");
  await move(REPLY, "2027-08-13");
  const [offer] = await offers();
  await news.dismissNews({ workspaceSlug, newsId: offer.id }, db);
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await send(offer), { status: "gone" });
  await move(REPLY, "2027-08-06");
  assert.deepEqual(await offers(), [], "nobody was told, so there is nothing to take back");
  await move(REPLY, "2027-08-27");
  assert.equal((await offers())[0].toDate, "2027-08-27");
  // Once told, going back is news.
  await send((await offers())[0]);
  await move(REPLY, "2027-08-06");
  assert.equal((await offers())[0].subject, "Reply by is now 6 August");
  assert.equal(await deliveries(), 1);
});

test("private dates, unshared pages and pages nobody follows offer nothing", async () => {
  await move(REPLY, "2027-08-13");
  assert.deepEqual(await rows("SELECT * FROM timeline_guest_news"), [], "nobody is following");
  await follow("ana");
  await move(BAND, "2027-03-02");
  assert.deepEqual(await rows("SELECT * FROM timeline_guest_news"), [], "guests cannot see this one");

  // An offer for a date that then goes private is withdrawn, name and all, and cannot be sent.
  await move(REPLY, "2027-08-20");
  const [offer] = await offers();
  await page.setDateVisibility({ ...PLAN, defaults, targetDate: DAY, nodeId: REPLY, visible: false });
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await send(offer), { status: "gone" });
  await page.setDateVisibility({ ...common, nodeId: REPLY, visible: true });
  assert.equal((await offers())[0].id, offer.id, "undoing the hide brings it back");

  await page.turnOffSharing(PLAN);
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await send(offer), { status: "gone" });
  await move(BIG_DAY, "2027-06-26");
  assert.equal((await rows("SELECT id FROM timeline_guest_news")).length, 1, "a page that is off opens nothing");
  assert.equal(await deliveries(), 0);
});

test("another owner's news cannot be read, sent, dismissed or followed", async () => {
  await follow("ana");
  await move(REPLY, "2027-08-13");
  const [offer] = await offers();
  const theirs = { workspaceSlug: "neighbours", newsId: offer.id };
  assert.equal(await news.previewNews(theirs, db), null);
  assert.deepEqual(await news.listNews({ workspaceSlug: "neighbours", publicationId }, db), []);
  assert.deepEqual(await news.sendNews({ ...theirs, seenKey: offer.key }, db), { status: "gone" });
  await news.dismissNews(theirs, db);
  assert.deepEqual((await offers()).map(({ id }) => id), [offer.id]);
  await send(offer);
  assert.equal(await news.readNewsProgress(theirs, db), null);
});

test("people stay on the list for the news when the link changes", async () => {
  await follow("ana");
  await move(REPLY, "2027-08-13");
  const [offer] = await offers();
  await send(offer);
  await page.replaceShareLink({ ...PLAN, authority });
  const { inbox, dispatch } = mailbox();
  await dispatch();
  assert.equal(inbox.length, 1);
});

test("a correction made on the page itself is offered too", async () => {
  await follow("ana");
  const [item] = await rows(`SELECT public_id FROM timeline_publication_items WHERE source_relation='${REPLY}'`);
  const edit = (calendarDate: string) => audience.updateAudiencePublicationItem({
    workspaceSlug, publicationId, publicId: String(item.public_id), title: "Reply by", calendarDate, state: "next",
  });
  await edit("2027-08-06");
  assert.deepEqual(await offers(), []);
  await edit("2027-08-13");
  assert.equal((await offers())[0].subject, "Reply by is now 13 August");
});

test("a photo album waits for the wedding to pass, then is offered once", async (t) => {
  const { createMaster3SettingsStore } = await import("./master3-settings");
  const store = createMaster3SettingsStore(db);
  const album = (photosUrl: string) => store.savePublication("owner", workspaceSlug, publicationId, { presentation: { photosUrl } });
  await follow("ana");
  await album("https://example.invalid/early");
  assert.deepEqual(await offers(), []);
  t.mock.timers.setTime(new Date("2027-06-20T12:00:00Z").getTime());
  const [offer] = await offers();
  assert.deepEqual([offer.kind, offer.nodeId, offer.toDay], ["photos", null, null]);
  assert.equal(offer.subject, "Mara and Finn: the photos are here");
  assert.equal(offer.body, "The photos from Mara and Finn are ready to see.");
  assert.equal(await deliveries(), 0);
  await send(offer);
  const { inbox, dispatch } = mailbox();
  await dispatch();
  assert.equal(inbox.length, 1);
  await album("https://example.invalid/later");
  assert.deepEqual(await offers(), [], "each person hears about the photos once");
});

test("a year is named only when it helps", () => {
  const say = (fromDate: string | null, toDate: string, today: string) =>
    news.newsMessage({ kind: "date", planName: "Spring\nlaunch", title: "Doors  open", fromDate, toDate, today }).body;
  assert.equal(say("2027-08-06", "2027-08-13", "2027-01-01"), "Spring launch has a new date. Doors open moved from 6 August to 13 August.");
  assert.equal(say("2027-08-06", "2027-08-13", "2026-12-12"), "Spring launch has a new date. Doors open moved from 6 August to 13 August 2027.");
  assert.equal(say("2026-12-28", "2027-01-04", "2026-12-12"), "Spring launch has a new date. Doors open moved from 28 December 2026 to 4 January 2027.");
  assert.equal(say(null, "2027-08-13", "2027-01-01"), "Spring launch has a new date. Doors open is now 13 August.");
});

test("before the migration, or without email set up, saving works and nothing is offered", async () => {
  await follow("ana");
  await move(REPLY, "2027-08-13");
  assert.equal((await offers()).length, 1);
  assert.deepEqual(await news.readGuestNews(workspaceSlug, publicationId), [], "this server has no email provider");
  await news.dispatchNews(workspaceSlug, "missing");

  await client.executeMultiple("DROP TABLE timeline_guest_news; DROP TABLE timeline_share_links; DROP TABLE timeline_date_photos;");
  try {
    const saved = await move(REPLY, "2027-08-20");
    assert.equal(saved.status, "updated");
    assert.deepEqual(await offers(), []);
    assert.equal(await news.previewNews({ workspaceSlug, newsId: "any" }, db), null);
    assert.equal(await progress("any"), null);
    assert.deepEqual(await news.sendNews({ workspaceSlug, newsId: "any", seenKey: "" }, db), { status: "gone" });
    await news.dismissNews({ workspaceSlug, newsId: "any" }, db);
  } finally {
    await migrate("0003_live_share_photos");
  }
});

test("only the owner's press reaches the sender, behind the archive check", () => {
  const source = readFileSync("src/modules/timeline/server/actions/guest-news.ts", "utf8");
  assert.ok(source.startsWith('"use server";'));
  const bodies = source.split("\nexport async function ").slice(1);
  assert.equal(bodies.length, 5);
  for (const body of bodies) {
    const name = body.slice(0, body.indexOf("("));
    assert.ok(body.includes("isDemoMode()"), `${name} does nothing in demo mode`);
    assert.ok(body.includes("await ownedWorkspace("), `${name} proves the owner`);
    assert.equal(body.includes("sendNews("), name === "sendGuestNewsAction", name);
    assert.equal(body.includes("dispatchNews("), name === "sendGuestNewsAction", name);
  }
  assert.match(source, /withFreshAudienceMutationAuthority\(userId, workspace, \(\) =>\s*sendNews\(/);
});
