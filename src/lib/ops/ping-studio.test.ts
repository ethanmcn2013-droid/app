import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { fileCleanupCounts } from "@/app/api/cron/project-drive-grant-repair/route-handler";
import { withStudioHeartbeat } from "./ping-studio";

type Sent = { url: string; body: Record<string, unknown>; auth: string | null };
let sent: Sent[] = [];
const realFetch = globalThis.fetch;

beforeEach(() => {
  sent = [];
  process.env.STUDIO_CRON_PING_URL = "https://signalstudio.ie/api/internal/cron-ping";
  process.env.STUDIO_CRON_PING_SECRET = "test-secret";
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    sent.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      auth: new Headers(init?.headers).get("authorization"),
    });
    return new Response(JSON.stringify({ ok: true }));
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.STUDIO_CRON_PING_URL;
  delete process.env.STUDIO_CRON_PING_SECRET;
});

const req = () => new Request("https://app.signalstudio.ie/api/cron/x");
const json = (body: unknown, status = 200) => async () =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("an unauthorised call never writes a heartbeat", async () => {
  const route = withStudioHeartbeat("app_analytics_snapshots", json({ ok: false, error: "unauthorized" }, 401));
  const res = await route(req());
  assert.equal(res.status, 401);
  assert.equal(sent.length, 0);
});

test("a flag-off skip is recorded as an ok run with its reason", async () => {
  const route = withStudioHeartbeat("app_drive_grant_repair", json({ ok: true, skipped: "flag-off" }));
  const res = await route(req());
  assert.deepEqual(await res.json(), { ok: true, skipped: "flag-off" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.auth, "Bearer test-secret");
  assert.equal(sent[0]!.body.source, "app_drive_grant_repair");
  assert.equal(sent[0]!.body.ok, true);
  assert.equal(sent[0]!.body.skipped, 1);
  assert.equal(sent[0]!.body.notes, "skipped: flag-off");
});

test("a run with failures is recorded as not ok", async () => {
  const route = withStudioHeartbeat("app_analytics_snapshots", json({ ok: false, completed: 2, failed: 1 }));
  await route(req());
  assert.equal(sent[0]!.body.ok, false);
  assert.equal("failed" in sent[0]!.body, false);
  assert.equal(sent[0]!.body.notes, "http 200");
});

test("a route's own counts reach the ledger, and a failed count stays not ok", async () => {
  process.env.SIGNAL_PROJECT_DRIVE_NATIVE_BYTE_REPAIR_ENABLED = "true";
  try {
    const nativeBytes = { scanned: 3, cleaned: 2, failed: 1, storedPath: "must-not-leak" };
    const route = withStudioHeartbeat(
      "app_drive_grant_repair",
      json({ ok: false, nativeBytes }),
      fileCleanupCounts,
    );
    await route(req());
    const { ranAt, ...body } = sent[0]!.body;
    assert.equal(typeof ranAt, "number");
    assert.deepEqual(body, {
      source: "app_drive_grant_repair",
      ok: false,
      considered: 3,
      sent: 2,
      skipped: 0,
      failed: 1,
      notes: "files: 3 found, 2 deleted, 1 failed",
    });
  } finally {
    delete process.env.SIGNAL_PROJECT_DRIVE_NATIVE_BYTE_REPAIR_ENABLED;
  }
});

test("the pre-auth missing-secret refusal is not recorded", async () => {
  const route = withStudioHeartbeat(
    "app_analytics_snapshots",
    json({ ok: false, error: "cron-secret-not-configured" }, 500),
  );
  const res = await route(req());
  assert.equal(res.status, 500);
  assert.equal(sent.length, 0);
});

test("a thrown handler is recorded as failed and still throws", async () => {
  const route = withStudioHeartbeat("app_analytics_snapshots", async () => {
    throw new Error("boom");
  });
  await assert.rejects(route(req()), /boom/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.body.ok, false);
  assert.equal(sent[0]!.body.notes, "handler threw");
});

test("the secret is never sent off signalstudio.ie", async () => {
  process.env.STUDIO_CRON_PING_URL = "https://example.com/cron-ping";
  const route = withStudioHeartbeat("app_analytics_snapshots", json({ ok: true }));
  const res = await route(req());
  assert.equal(res.status, 200);
  assert.equal(sent.length, 0);
});
