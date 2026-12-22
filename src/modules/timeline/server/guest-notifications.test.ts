import assert from "node:assert/strict";
import test, { before } from "node:test";
import { readFileSync, mkdirSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq, ne } from "drizzle-orm";
import * as schema from "./db/timeline-schema";
import type { GuestNotificationTransport } from "./guest-notifications";

process.env.TIMELINE_DATABASE_URL = "file::memory:";
type Engine = typeof import("./guest-notifications");
let createGuestNotificationTransport: Engine["createGuestNotificationTransport"], drainGuestNotifications: Engine["drainGuestNotifications"],
  dispatchDueGuestNotifications: Engine["dispatchDueGuestNotifications"], scheduleGuestReminders: Engine["scheduleGuestReminders"];
let guestNews: typeof import("./guest-news");
before(async () => {
  ({ createGuestNotificationTransport, dispatchDueGuestNotifications, drainGuestNotifications, scheduleGuestReminders } = await import("./guest-notifications"));
  guestNews = await import("./guest-news");
});

const now = new Date("2026-11-01T12:00:00Z");
const links = { deliveryLink: ({ subscriptionId, purpose }: { subscriptionId: string; purpose: string }) =>
  `https://example.invalid/s/follow/${purpose}?proof=synthetic-${subscriptionId}` };
async function fixture() {
  const root = path.join(tmpdir(), "timeline-guest-notification-tests");
  mkdirSync(root, { recursive: true });
  const directory = mkdtempSync(path.join(root, "case-"));
  const client = createClient({ url: `file:${path.join(directory, "timeline.sqlite").replaceAll("\\", "/")}` });
  for (const file of ["0000_timeline_baseline.sql", "0001_suite_project_bindings.sql", "0002_master3_presentation.sql", "0003_live_share_photos.sql"])
    await client.executeMultiple(readFileSync(`drizzle-timeline/${file}`, "utf8").replace(/^\uFEFF/, ""));
  const db = drizzle(client, { schema });
  await db.insert(schema.timelinePublications).values({ id: "publication", workspaceSlug: "synthetic", sourceWorkspaceId: "tasks-synthetic",
    sourceDigest: "a".repeat(64), label: "Invented event", audienceKind: "couple", timezone: "Europe/Dublin", state: "published", primaryDate: "2026-12-01" });
  await db.insert(schema.audienceShares).values({ id: "share", publicationId: "publication", tokenHash: "b".repeat(64) });
  await db.insert(schema.timelineGuestSubscriptions).values({ id: "subscriber", publicationId: "publication", shareTokenHash: "b".repeat(64),
    email: "invented@example.invalid", emailHash: "c".repeat(64), state: "confirmed", confirmedAt: new Date("2026-10-01Z"), deliveryState: "sent" });
  /** The owner's press: an open offer, the email they are shown, then send. Returns how many emails it queued. */
  const press = async (id = "revision1", kind: "date" | "photos" = "date") => {
    if (kind === "date") await db.insert(schema.timelinePublicationItems).values({ publicId: "public-day", publicationId: "publication",
      title: "The wedding day", calendarDate: "2026-12-01", state: "next", sourceRelation: "node-day", sourceDigest: "d".repeat(64) }).onConflictDoNothing();
    await db.insert(schema.timelineGuestNews).values({ id, publicationId: "publication", nodeId: kind === "date" ? "node-day" : "",
      kind, title: "stored title", fromDate: kind === "date" ? "2026-11-24" : null, toDate: kind === "date" ? "2026-12-01" : null });
    const offer = await guestNews.previewNews({ workspaceSlug: "synthetic", newsId: id }, db, now);
    if (!offer) { await db.delete(schema.timelineGuestNews).where(eq(schema.timelineGuestNews.id, id)); return 0; }
    const result = await guestNews.sendNews({ workspaceSlug: "synthetic", newsId: id, seenKey: offer.key }, db, now);
    assert.equal(result.status, "sent");
    return result.status === "sent" ? result.recipientCount : 0;
  };
  return { client, db, press,
    /** A row from when a save queued email by itself. */
    legacy: (id: string, kind: "update" | "date_change" | "photos", status: "pending" | "unknown" = "pending") =>
      db.insert(schema.timelineGuestDeliveries).values({ id, publicationId: "publication", subscriptionId: "subscriber",
        kind, dedupeKey: `${id}:subscriber`, dueAt: now, createdAt: now, status }),
    rows: () => db.select().from(schema.timelineGuestDeliveries),
    dispatch: (transport: GuestNotificationTransport, time = now, authorize = async () => true) =>
      dispatchDueGuestNotifications({ database: db, transport, links, authorize, now: time }) };
}
const transport = (send: GuestNotificationTransport["send"]): GuestNotificationTransport => ({ configured: true, send });

test("the existing email adapter requires actual configuration and never accepts its development shim", async () => {
  let calls = 0;
  const payload = { to: "invented@example.invalid", subject: "Synthetic", text: "Synthetic", html: "Synthetic" };
  const missing = await createGuestNotificationTransport({ emailConfigured: false, resend: null,
    sendEmail: async () => { calls++; return { ok: true, id: "dev-no-resend" }; } });
  assert.equal(missing.configured, false); assert.equal((await missing.send(payload)).state, "failed"); assert.equal(calls, 0);
  const shim = await createGuestNotificationTransport({ emailConfigured: true, resend: {},
    sendEmail: async () => { calls++; return { ok: true, id: "dev-no-resend" }; } });
  assert.equal((await shim.send(payload)).state, "unknown");
  const accepted = await createGuestNotificationTransport({ emailConfigured: true, resend: {},
    sendEmail: async () => { calls++; return { ok: true, id: "synthetic-provider-id" }; } });
  assert.deepEqual(await accepted.send(payload), { state: "sent", providerMessageId: "synthetic-provider-id" });
  assert.equal(calls, 2);
});

test("real SQLite future reminders and public ForYou snapshots are durable, exact and idempotent", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationItems).values({ publicId: "public-item", publicationId: "publication", title: "Public For you item",
      calendarDate: "2026-11-08", state: "next", sourceRelation: "private-source-never-emailed", sourceDigest: "d".repeat(64) });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication", settingsJson: { items: { "public-item": { forYou: true } } } });
    assert.deepEqual(await scheduleGuestReminders(f.db, now), { inserted: 4, unavailablePublications: 0 });
    assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 0);
    let calls = 0;
    const first = await f.dispatch(transport(async message => {
      calls++; assert.equal(message.to, "invented@example.invalid"); assert.match(message.text, /Unsubscribe: https:/);
      assert.doesNotMatch(message.text, /private-source|tasks-synthetic|bbbbbbbb/);
      return { state: "sent", providerMessageId: `provider-${calls}` };
    }));
    assert.equal(first.sent, 2); assert.equal(calls, 2);
    assert.equal((await f.dispatch(transport(async () => { throw Error("duplicate"); }))).sent, 0);
    assert.equal((await f.rows()).filter(row => row.status === "pending").length, 2);
  } finally { f.client.close(); }
});

test("a press reaches every confirmed follower once, and nobody else", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelineGuestSubscriptions).values({ id: "pending", publicationId: "publication", shareTokenHash: "b".repeat(64), email: "pending@example.invalid", emailHash: "e".repeat(64) });
    // The same person through a second link is one person, and gets one email.
    await f.db.insert(schema.audienceShares).values({ id: "share-2", publicationId: "publication", tokenHash: "2".repeat(64), version: 2 });
    await f.db.insert(schema.timelineGuestSubscriptions).values({ id: "subscriber-again", publicationId: "publication", shareTokenHash: "2".repeat(64),
      email: "invented@example.invalid", emailHash: "c".repeat(64), state: "confirmed", confirmedAt: new Date("2026-10-02Z"), deliveryState: "sent" });
    await f.client.execute(`WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1001)
      INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,confirmed_at,delivery_state)
      SELECT 'extra-'||i,'publication','${"b".repeat(64)}','invented'||i||'@example.invalid','hash-'||i,'confirmed',1,'sent' FROM n`);
    assert.equal(await f.press(), 1002);
    const again = await guestNews.sendNews({ workspaceSlug: "synthetic", newsId: "revision1", seenKey: "anything" }, f.db, now);
    assert.deepEqual(again, { status: "sent", recipientCount: 1002, queued: false });
    await f.db.update(schema.timelinePublications).set({ state: "draft" });
    assert.equal(await f.press("preview-must-not-notify"), 0);
    assert.equal((await f.rows()).length, 1002);
  } finally { f.client.close(); }
});

test("nothing that was queued without a press is ever sent, before or after the migration", async () => {
  for (const migrated of [true, false]) {
    const f = await fixture(); try {
      // Each of these is otherwise sendable: a wedding that has passed, with its album up.
      await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
      await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
        settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
      await f.legacy("old-photos", "photos");
      await f.legacy("old-update", "update"); await f.legacy("old-date", "date_change");
      if (!migrated) await f.client.executeMultiple("DROP TABLE timeline_guest_news; DROP TABLE timeline_share_links; DROP TABLE timeline_date_photos;");
      let calls = 0;
      const result = await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }));
      assert.equal(result.suppressed, 3); assert.equal(calls, 0);
      assert.ok((await f.rows()).every(row => row.status === "suppressed" && row.lastErrorCode === "not_pressed"));
    } finally { f.client.close(); }
  }
});

test("reminders still go out before the migration", async () => {
  const f = await fixture(); try {
    await f.client.executeMultiple("DROP TABLE timeline_guest_news; DROP TABLE timeline_share_links; DROP TABLE timeline_date_photos;");
    await scheduleGuestReminders(f.db, now);
    assert.equal((await f.dispatch(transport(async () => ({ state: "sent", providerMessageId: "reminder" })))).sent, 1);
  } finally { f.client.close(); }
});

test("the daily run keeps going until nothing is due, and stops at its deadline", async () => {
  const f = await fixture(); try {
    await f.client.execute(`WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<54)
      INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,confirmed_at,delivery_state)
      SELECT 'extra-'||i,'publication','${"b".repeat(64)}','invented'||i||'@example.invalid','hash-'||i,'confirmed',1,'sent' FROM n`);
    await scheduleGuestReminders(f.db, now);
    let instant = now; const sent: string[] = [];
    const run = (deadline: Date, secondsEach = 0) => drainGuestNotifications({ database: f.db, links, authorize: async () => true, clock: () => instant, deadline,
      transport: transport(async message => { sent.push(message.to); instant = new Date(instant.getTime() + secondsEach * 1000); return { state: "sent", providerMessageId: `p-${sent.length}` }; }) });
    const first = await run(new Date(now.getTime() + 30_000), 2);
    assert.deepEqual([first.sent, first.drained], [20, false], "a batch that passes the deadline is the last");
    const rest = await run(new Date(instant.getTime() + 30_000));
    assert.deepEqual([rest.sent, rest.drained], [35, true]);
    assert.equal(new Set(sent).size, 55);
    assert.equal((await run(new Date(instant.getTime() + 30_000))).sent, 0);
  } finally { f.client.close(); }
});

test("unsubscribe, original share rotation/expiry, unpublication and source authorization suppress dispatch", async () => {
  const f = await fixture(); try {
    const checks = [
      async () => f.db.update(schema.timelineGuestSubscriptions).set({ state: "unsubscribed" }),
      async () => { await f.db.update(schema.timelineGuestSubscriptions).set({ state: "confirmed" }); await f.db.update(schema.audienceShares).set({ state: "rotated" }); },
      async () => f.db.update(schema.audienceShares).set({ state: "active", expiresAt: now }),
      async () => { await f.db.update(schema.audienceShares).set({ expiresAt: null }); await f.db.update(schema.timelinePublications).set({ state: "unpublished" }); },
    ];
    let calls = 0;
    for (let index = 0; index < checks.length; index++) {
      await f.db.update(schema.timelineGuestSubscriptions).set({ state: "confirmed" });
      await f.db.update(schema.audienceShares).set({ state: "active", expiresAt: null });
      await f.db.update(schema.timelinePublications).set({ state: "published" });
      assert.equal(await f.press(`check-${index}`), 1); await checks[index]();
      assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }))).suppressed, 1);
    }
    await f.db.update(schema.timelinePublications).set({ state: "published" }); assert.equal(await f.press("source-denied"), 1);
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }), now, async () => false)).suppressed, 1);
    assert.equal(await f.press("unsubscribe-after-source-check"), 1);
    const staleAuthority = async () => { await f.db.update(schema.timelineGuestSubscriptions).set({ state: "unsubscribed" }); return true; };
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }), now, staleAuthority)).suppressed, 1);
    assert.equal(calls, 0);
  } finally { f.client.close(); }
});

test("unconfigured transport is inert; lost replies, dev shim and absent provider IDs stay unknown without replay", async () => {
  const f = await fixture(); try {
    // Exercise generic delivery outcomes independently of wedding photo phase gates.
    await f.db.update(schema.timelinePublications).set({ audienceKind: "module" });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    assert.deepEqual([await f.press("one"), await f.press("two"), await f.press("three", "photos")], [1, 1, 1]);
    const unavailable = await f.dispatch({ configured: false, send: async () => { throw Error("not configured"); } });
    assert.equal(unavailable.configured, false); assert.ok((await f.rows()).every(row => row.status === "pending"));
    let calls = 0;
    const result = await f.dispatch(transport(async () => { calls++; if (calls === 1) throw Error("response lost");
      return { state: "sent", providerMessageId: calls === 2 ? undefined : "dev-no-resend" }; }));
    assert.equal(result.unknown, 3); assert.equal(calls, 3);
    await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "duplicate" }; }));
    assert.equal(calls, 3); assert.ok((await f.rows()).every(row => row.status === "unknown" && row.sentAt === null));
    await f.press("definite-rejection"); assert.equal((await f.dispatch(transport(async () => ({ state: "failed" })))).failed, 1);
  } finally { f.client.close(); }
});

test("a receipt transaction failure after physical acceptance retains unknown claim and cannot resend", async () => {
  const f = await fixture(); try {
    assert.equal(await f.press(), 1);
    await f.client.execute("CREATE TRIGGER receipt_failure BEFORE UPDATE ON timeline_guest_deliveries WHEN NEW.status='sent' BEGIN SELECT RAISE(ABORT,'synthetic receipt failure'); END");
    let calls = 0;
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "accepted-original" }; }))).unknown, 1);
    assert.equal((await f.rows())[0].status, "unknown");
    await f.client.execute("DROP TRIGGER receipt_failure");
    await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "duplicate" }; }));
    assert.equal(calls, 1);
  } finally { f.client.close(); }
});

test("date changes and removal of public ForYou flags suppress stale queued reminders", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationItems).values({ publicId: "for-you", publicationId: "publication", title: "Public For you item",
      calendarDate: "2026-11-08", state: "next", sourceRelation: "source-for-you", sourceDigest: "d".repeat(64) });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication", settingsJson: { items: { "for-you": { forYou: true } } } });
    assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 4);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-12-15" });
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: {} });
    let calls = 0;
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "wrong-date" }; }))).suppressed, 2);
    assert.equal(calls, 0); assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 3);
    const later = new Date("2026-11-25T12:00:00Z");
    // Old 7-day window has passed. It is never misrepresented as still seven days away.
    await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "late" }; }), later);
    assert.equal(calls, 0);
  } finally { f.client.close(); }
});

test("a wedding or an opening with its own day hidden sends no countdown to another date", async () => {
  for (const [audienceKind, market, queued] of [["couple", undefined, 0], ["module", "launch", 0], ["class", "school", 3]] as const) {
    const f = await fixture(); try {
      // Hidden or taken off, the day is no longer the page's main date. Only the tasting is left on it.
      await f.db.update(schema.timelinePublications).set({ audienceKind, primaryDate: null });
      await f.db.insert(schema.timelinePublicationItems).values({ publicId: "tasting", publicationId: "publication", title: "Cake tasting",
        calendarDate: "2026-12-20", state: "next", sourceRelation: "source-tasting", sourceDigest: "f".repeat(64) });
      if (market) await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication", settingsJson: { presentation: { market } } });
      await scheduleGuestReminders(f.db, now);
      assert.equal((await f.rows()).filter(row => row.kind.startsWith("final")).length, queued, market ?? audienceKind);
    } finally { f.client.close(); }
  }
});

test("explicit undated final does not borrow primary date; Dublin DST schedules local calendar midnight", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationItems).values({ publicId: "final", publicationId: "publication", title: "Explicit undated final",
      state: "next", sourceRelation: "source-final", sourceDigest: "f".repeat(64) });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication", settingsJson: { items: { final: { final: true } } } });
    assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 0);
    await f.db.delete(schema.timelinePublicationPresentation);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-11-24" });
    await scheduleGuestReminders(f.db, new Date("2026-10-24T12:00:00Z"));
    assert.equal((await f.rows()).find(row => row.kind === "final30")?.dueAt.toISOString(), "2026-10-24T23:00:00.000Z");
  } finally { f.client.close(); }
});

test("expired durable sending claims become unknown and are never replacements; caller bounds are enforced", async () => {
  const f = await fixture(); try {
    assert.equal(await f.press(), 1);
    await f.db.update(schema.timelineGuestDeliveries).set({ status: "sending", claimedAt: new Date(now.getTime() - 11 * 60_000), attemptId: "original-attempt" });
    let calls = 0; await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "duplicate" }; }));
    assert.equal(calls, 0); assert.equal((await f.rows())[0].status, "unknown");
    await assert.rejects(dispatchDueGuestNotifications({ database: f.db, transport: transport(async () => ({ state: "unknown" })),
      links, authorize: async () => true, limit: 51 }), /Invalid dispatch bound/);
    assert.equal((await f.db.select().from(schema.timelineGuestSubscriptions).where(eq(schema.timelineGuestSubscriptions.id, "subscriber")))[0].state, "confirmed");
  } finally { f.client.close(); }
});

test("a share expiring during source authorization is rechecked at physical dispatch", async () => {
  const f = await fixture(); try {
    assert.equal(await f.press(), 1);
    await f.db.update(schema.audienceShares).set({ expiresAt: new Date(now.getTime() + 1000) });
    let instant = now, calls = 0;
    const result = await dispatchDueGuestNotifications({ database: f.db, links, clock: () => instant,
      authorize: async () => { instant = new Date(now.getTime() + 2000); return true; },
      transport: transport(async () => { calls++; return { state: "sent", providerMessageId: "expired" }; }) });
    assert.equal(result.suppressed, 1); assert.equal(calls, 0);
  } finally { f.client.close(); }
});

for (const audienceSize of [21, 1002]) {
  test(`${audienceSize} reminder recipients make bounded progress across same-day wakes without replay or bystander changes`, async () => {
    const f = await fixture(); try {
      await f.client.execute({ sql: `WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO timeline_guest_subscriptions(id,publication_id,share_token_hash,email,email_hash,state,confirmed_at,delivery_state)
        SELECT 'scale-'||i,'publication',?,'scale'||i||'@example.invalid','scale-hash-'||i,'confirmed',1,'sent' FROM n`,
        args: [audienceSize - 1, 'b'.repeat(64)] });
      await f.db.insert(schema.timelineGuestSubscriptions).values({ id: 'bystander', publicationId: 'publication',
        shareTokenHash: 'b'.repeat(64), email: 'unconfirmed@example.invalid', emailHash: 'untouched', state: 'pending' });
      const beforeSubscriptions = await f.db.select().from(schema.timelineGuestSubscriptions);
      assert.equal((await scheduleGuestReminders(f.db, now)).inserted, audienceSize * 3);
      const calls = new Map<string, number>(); let wakes = 0, totalSent = 0, totalUnknown = 0;
      const sender = transport(async message => {
        assert.notEqual(message.to, 'unconfirmed@example.invalid');
        calls.set(message.to, (calls.get(message.to) ?? 0) + 1);
        if (message.to === 'invented@example.invalid') return { state: 'unknown' };
        return { state: 'sent', providerMessageId: `scale-provider-${calls.size}` };
      });
      for (; wakes < Math.ceil(audienceSize / 20); wakes++) {
        const wake = new Date(now.getTime() + wakes * 5 * 60_000);
        assert.equal((await scheduleGuestReminders(f.db, wake)).inserted, 0);
        const result = await f.dispatch(sender, wake);
        assert.equal(result.suppressed, 0); assert.equal(result.failed, 0);
        assert.equal(result.sent + result.unknown, Math.min(20, audienceSize - wakes * 20));
        totalSent += result.sent; totalUnknown += result.unknown;
        const rows = await f.rows();
        assert.equal(rows.filter(row => row.kind === 'final30' && row.status === 'pending').length,
          Math.max(0, audienceSize - (wakes + 1) * 20));
        assert.equal(rows.filter(row => row.kind !== 'final30' && row.status === 'pending').length, audienceSize * 2);
      }
      assert.equal(totalSent, audienceSize - 1); assert.equal(totalUnknown, 1);
      assert.equal(calls.size, audienceSize); assert.ok([...calls.values()].every(count => count === 1));
      const extra = await f.dispatch(sender, new Date(now.getTime() + wakes * 5 * 60_000));
      assert.equal(extra.sent + extra.unknown + extra.suppressed + extra.failed, 0);
      assert.equal(calls.size, audienceSize);
      assert.deepEqual(await f.db.select().from(schema.timelineGuestSubscriptions), beforeSubscriptions);
      const rows = await f.rows();
      assert.equal(rows.filter(row => row.status === 'unknown').length, 1);
      assert.equal(rows.filter(row => row.status === 'sent').length, audienceSize - 1);
      assert.ok(rows.filter(row => row.status === 'sent').every(row => row.attemptId && row.providerMessageId && row.sentAt));
    } finally { f.client.close(); }
  });
}

test('a backlog that crosses midnight still goes out, with the day count true at the moment it is sent', async () => {
  const f = await fixture(); try {
    const beforeCutoff = new Date('2026-11-01T23:59:59Z');
    await scheduleGuestReminders(f.db, beforeCutoff);
    let instant = beforeCutoff, calls = 0;
    const result = await dispatchDueGuestNotifications({ database: f.db, links, clock: () => instant,
      authorize: async () => { instant = new Date('2026-11-02T00:00:00Z'); return true; },
      transport: transport(async message => { calls++; assert.match(message.text, /The final date is 29 days away/); return { state: 'sent', providerMessageId: 'next-day' }; }) });
    assert.equal(result.sent, 1); assert.equal(calls, 1);
    const rows = await f.rows();
    assert.equal(rows.find(row => row.kind === 'final30')?.status, 'sent');
    assert.equal(rows.filter(row => row.status === 'pending').length, 2);
  } finally { f.client.close(); }
});

test("a reminder that missed its day goes out once within three days, with the true count, and then not at all", async () => {
  // The wedding is on 1 December, so its reminders fall on 1, 24 and 30 November.
  for (const [at, kind, words] of [
    ["2026-11-04T09:00:00Z", "final30", "27 days away"], ["2026-11-27T09:00:00Z", "final7", "4 days away"],
    ["2026-12-01T09:00:00Z", "final1", "today"], ["2026-11-05T09:00:00Z", "final30", null], ["2026-11-28T09:00:00Z", "final7", null],
  ] as const) for (const queuedInTime of [true, false]) {
    const f = await fixture(); try {
      const late = new Date(at), sent: string[] = [];
      if (queuedInTime) await scheduleGuestReminders(f.db, now);
      // Earlier reminders are not what is being asked about.
      await f.db.update(schema.timelineGuestDeliveries).set({ status: "sent" }).where(ne(schema.timelineGuestDeliveries.kind, kind));
      const sender = transport(async message => { sent.push(message.text); return { state: "sent", providerMessageId: `late-${sent.length}` }; });
      for (let run = 0; run < 2; run++) { await scheduleGuestReminders(f.db, late); await f.dispatch(sender, late); }
      assert.equal(sent.length, words ? 1 : 0, `${kind} at ${at}`);
      if (words) assert.ok(sent[0].includes(`The final date is ${words}.`), sent[0]);
    } finally { f.client.close(); }
  }
});

test("someone who followed after a reminder's day is not sent it late", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelineGuestSubscriptions).set({ confirmedAt: new Date("2026-11-24T12:00:00Z") });
    const late = new Date("2026-11-25T09:00:00Z");
    await scheduleGuestReminders(f.db, late);
    assert.deepEqual((await f.rows()).map(row => row.kind), ["final1"]);
  } finally { f.client.close(); }
});

async function postFinalFixture(market: "launch" | "school" | "event" = "launch") {
  const f = await fixture();
  await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-01", audienceKind: "module" });
  await f.db.insert(schema.timelinePublicationItems).values([
    { publicId: "future", calendarDate: "2026-11-08", state: "later" as const },
    { publicId: "past", calendarDate: "2026-10-20", state: "later" as const },
    { publicId: "cancelled", calendarDate: "2026-11-09", state: "cancelled" as const },
    { publicId: "covered", calendarDate: "2026-11-10", state: "covered" as const },
    { publicId: "unpublished", calendarDate: "2026-11-11", state: "later" as const, unpublishedAt: now },
    { publicId: "undated", calendarDate: null, state: "later" as const },
  ].map(item => ({ ...item, publicationId: "publication", title: item.publicId,
    sourceRelation: `source-${item.publicId}`, sourceDigest: "d".repeat(64) })));
  await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
    settingsJson: { presentation: { market }, items: { future: { forYou: true } } } });
  return f;
}

test("post-final launch and school events schedule exactly one week-before reminder with no ForYou duplicate", async () => {
  for (const market of ["launch", "school"] as const) {
    const f = await postFinalFixture(market); try {
      assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 1);
      assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 0);
      const rows = await f.rows();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].kind, "postfinal7");
      assert.equal(rows[0].dueAt.toISOString(), "2026-11-01T00:00:00.000Z");
      let calls = 0;
      assert.equal((await f.dispatch(transport(async message => {
        calls++; assert.match(message.text, /upcoming timeline event is seven days away/);
        return { state: "sent", providerMessageId: "synthetic-postfinal" };
      }))).sent, 1);
      await f.dispatch(transport(async () => { calls++; return { state: "unknown" }; }));
      assert.equal(calls, 1);
    } finally { f.client.close(); }
  }
});

test("post-final reminders require an explicit eligible market and real resolved final date", async () => {
  const f = await postFinalFixture("event"); try {
    assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 1);
    assert.equal((await f.rows())[0].kind, "foryou7");
    await f.db.delete(schema.timelineGuestDeliveries);
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: { presentation: { market: "school" }, items: { undated: { final: true } } } });
    assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 0);
    assert.equal((await f.rows()).length, 0);
  } finally { f.client.close(); }
});

test("post-final stale dates, market removal and four late days suppress queued delivery", async () => {
  for (const change of ["date", "market", "cutoff"] as const) {
    const f = await postFinalFixture(); try {
      await scheduleGuestReminders(f.db, now);
      if (change === "date") await f.db.update(schema.timelinePublicationItems).set({ calendarDate: "2026-11-15" }).where(eq(schema.timelinePublicationItems.publicId, "future"));
      if (change === "market") await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: { presentation: { market: "event" } } });
      let calls = 0;
      const result = await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }), change === "cutoff" ? new Date("2026-11-05T00:00:00Z") : now);
      assert.equal(result.suppressed, 1); assert.equal(calls, 0);
    } finally { f.client.close(); }
  }
});


test("after a wedding, date news stops and its photos can be told once, whatever the album address", async () => {
  const f = await fixture(); try {
    // Pressed before the final day, then dispatched after it.
    assert.equal(await f.press("before-final"), 1);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
    assert.equal(await f.press("after-final"), 0);
    assert.equal(await f.press("missing-photos", "photos"), 0);
    let calls = 0;
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }))).suppressed, 1);
    assert.equal(calls, 0);
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/album1" } } });
    assert.equal(await f.press("photos-1", "photos"), 1);
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "unknown" }; }))).unknown, 1);
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: { presentation: { photosUrl: "https://example.invalid/album2" } } });
    assert.equal(await f.press("photos-2", "photos"), 0);
    await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "repeat" }; }));
    assert.equal(calls, 1);
    assert.equal((await f.rows()).filter(row => row.kind === "photos").length, 1);
  } finally { f.client.close(); }
});

test("post-final wedding policy uses explicit final and actual timezone, not future post-final items", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelinePublications).set({ audienceKind: "module", primaryDate: "2026-12-01", timezone: "Pacific/Kiritimati" });
    await f.db.insert(schema.timelinePublicationItems).values([
      { publicId: "final", calendarDate: "2026-11-01", state: "covered" as const },
      { publicId: "later", calendarDate: "2026-12-20", state: "later" as const },
    ].map(item => ({ ...item, publicationId: "publication", title: item.publicId, sourceRelation: item.publicId, sourceDigest: "e".repeat(64) })));
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { market: "wedding" }, items: { final: { final: true } } } });
    // At noon UTC Kiritimati is already November2: actual final day has ended.
    assert.equal(await f.press("after-explicit-final"), 0);
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: { presentation: { market: "launch" }, items: { final: { final: true } } } });
    assert.equal(await f.press("launch-still-open"), 1);
  } finally { f.client.close(); }
});

test("post-final wedding photo removal suppresses pending mail rather than downgrading to chatter", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    assert.equal(await f.press("photos", "photos"), 1);
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: {} });
    let calls = 0;
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "no" }; }))).suppressed, 1);
    assert.equal(calls, 0);
  } finally { f.client.close(); }
});


test("post-final future window waits, share revocation blocks, and unknown acceptance cannot replay", async () => {
  for (const revoked of [false, true]) {
    const f = await postFinalFixture(); try {
      await f.db.update(schema.timelinePublicationItems).set({ calendarDate: "2026-11-15" }).where(eq(schema.timelinePublicationItems.publicId, "future"));
      assert.equal((await scheduleGuestReminders(f.db, now)).inserted, 1);
      let calls = 0;
      const sender = transport(async () => { calls++; return { state: "unknown" }; });
      assert.equal((await f.dispatch(sender)).unknown, 0);
      assert.equal(calls, 0);
      if (revoked) await f.db.update(schema.audienceShares).set({ state: "revoked" });
      const due = new Date("2026-11-08T12:00:00Z");
      const result = await f.dispatch(sender, due);
      assert.equal(result.unknown, revoked ? 0 : 1);
      assert.equal(result.suppressed, revoked ? 1 : 0);
      await f.dispatch(sender, due);
      assert.equal(calls, revoked ? 0 : 1);
    } finally { f.client.close(); }
  }
});


test("wedding photos wait until after the real final day without consuming the one-time slot", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/early-album" } } });
    assert.equal(await f.press("early-album", "photos"), 0);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-11-01" });
    assert.equal(await f.press("on-day-album", "photos"), 0);
    assert.equal((await f.rows()).length, 0);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
    assert.equal(await f.press("real-after-day", "photos"), 1);
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: { presentation: { photosUrl: "https://example.invalid/final-album" } } });
    assert.equal(await f.press("changed-url", "photos"), 0);
    let calls = 0;
    assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "actual-after-day" }; }))).sent, 1);
    assert.equal(await f.press("changed-url-after-send", "photos"), 0);
    assert.equal(calls, 1);
  } finally { f.client.close(); }
});

test("wedding photos never invent a final day for missing or explicitly undated final", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelinePublications).set({ primaryDate: null });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    assert.equal(await f.press("no-final", "photos"), 0);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-01" });
    await f.db.insert(schema.timelinePublicationItems).values({ publicId: "undated-final", publicationId: "publication",
      title: "Undated final", state: "later", sourceRelation: "undated-final", sourceDigest: "f".repeat(64) });
    await f.db.update(schema.timelinePublicationPresentation).set({ settingsJson: {
      presentation: { photosUrl: "https://example.invalid/photos" }, items: { "undated-final": { final: true } } } });
    assert.equal(await f.press("explicit-undated", "photos"), 0);
  } finally { f.client.close(); }
});

test("with the wedding day hidden, an earlier date passing does not open the photos news", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelinePublications).set({ primaryDate: null });
    await f.db.insert(schema.timelinePublicationItems).values({ publicId: "rehearsal", publicationId: "publication",
      title: "Rehearsal dinner", state: "later", calendarDate: "2026-10-01", sourceRelation: "rehearsal", sourceDigest: "e".repeat(64) });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    assert.equal(await f.press("photos-too-early", "photos"), 0);
  } finally { f.client.close(); }
});

test("legacy early wedding photo rows cannot dispatch or occupy the new post-event slot", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    await f.db.insert(schema.timelineGuestDeliveries).values({ id: "legacy-early", publicationId: "publication", subscriptionId: "subscriber",
      kind: "photos", dedupeKey: "legacy-wedding-photos-once:subscriber", dueAt: now, createdAt: now });
    let calls = 0;
    const send = transport(async () => { calls++; return { state: "sent", providerMessageId: "post-event-only" }; });
    assert.equal((await f.dispatch(send)).suppressed, 1); assert.equal(calls, 0);
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
    assert.equal(await f.press("after-day", "photos"), 1);
    assert.equal((await f.dispatch(send)).sent, 1); assert.equal(calls, 1);
    assert.equal((await f.rows()).find(row => row.id === "legacy-early")?.status, "suppressed");
  } finally { f.client.close(); }
});

test("legacy unknown wedding photo acceptance permanently prevents a replacement send", async () => {
  const f = await fixture(); try {
    await f.db.update(schema.timelinePublications).set({ primaryDate: "2026-10-31" });
    await f.db.insert(schema.timelinePublicationPresentation).values({ publicationId: "publication",
      settingsJson: { presentation: { photosUrl: "https://example.invalid/photos" } } });
    await f.db.insert(schema.timelineGuestDeliveries).values({ id: "legacy-unknown", publicationId: "publication", subscriptionId: "subscriber",
      kind: "photos", dedupeKey: "legacy-key", dueAt: now, createdAt: now, status: "unknown" });
    assert.equal(await f.press("replacement-must-not-send", "photos"), 0);
    let calls = 0;
    await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "no" }; }));
    assert.equal(calls, 0);
    assert.equal((await f.rows())[0].status, "unknown");
  } finally { f.client.close(); }
});


test("news is only ever about a date guests can see", async () => {
  const f = await fixture(); try {
    await f.db.insert(schema.timelinePublicationItems).values([
      { publicId: "cancelled-date", calendarDate: "2026-12-10", state: "cancelled" as const },
      { publicId: "hidden-date", calendarDate: "2026-12-11", state: "later" as const, unpublishedAt: now },
      { publicId: "undated", calendarDate: null, state: "later" as const },
      { publicId: "real-date", calendarDate: "2026-12-12", state: "later" as const },
    ].map(item => ({ ...item, publicationId: "publication", title: item.publicId, sourceRelation: `node-${item.publicId}`, sourceDigest: "f".repeat(64) })));
    for (const node of ["cancelled-date", "hidden-date", "undated", "real-date", "never-on-the-page"])
      await f.db.insert(schema.timelineGuestNews).values({ id: node, publicationId: "publication", nodeId: `node-${node}`,
        kind: "date", title: `Private name of ${node}`, fromDate: "2026-12-01", toDate: "2026-12-12" });
    const offers = await guestNews.listNews({ workspaceSlug: "synthetic", publicationId: "publication" }, f.db, now);
    assert.deepEqual(offers.map(offer => [offer.nodeId, offer.title]), [["node-real-date", "real-date"]], "and it uses the name on the page");
    assert.deepEqual(await guestNews.sendNews({ workspaceSlug: "synthetic", newsId: "never-on-the-page", seenKey: "" }, f.db, now), { status: "gone" });
    assert.equal((await f.rows()).length, 0);
  } finally { f.client.close(); }
});

test("a date that moves again or goes private between the press and the send is not told", async () => {
  for (const change of ["moved", "private", "undated"] as const) {
    const f = await fixture(); try {
      assert.equal(await f.press(), 1);
      if (change === "private") await f.db.delete(schema.timelinePublicationItems);
      else await f.db.update(schema.timelinePublicationItems).set({ calendarDate: change === "moved" ? "2026-12-02" : null });
      let calls = 0;
      assert.equal((await f.dispatch(transport(async () => { calls++; return { state: "sent", providerMessageId: "must-not" }; }))).suppressed, 1);
      assert.equal(calls, 0);
      assert.equal((await f.rows())[0].lastErrorCode, "news_out_of_date");
    } finally { f.client.close(); }
  }
});
