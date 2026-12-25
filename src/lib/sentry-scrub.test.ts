import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { DrizzleQueryError } from "drizzle-orm";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import type { ErrorEvent, Event, EventHint } from "@sentry/nextjs";
import {
  carriesSecretAddress,
  isAnalyticsExcludedPath,
  keepsErrorReports,
  SECRET_ADDRESS_ROOTS,
} from "./public-analytics-boundary";
import {
  redactSensitiveText,
  redactSensitiveUrl,
  scrubEvent,
} from "./sentry-scrub";

type BeforeSend = (event: ErrorEvent, hint: EventHint) => Promise<ErrorEvent | null>;

// Execute the real entry with an isolated environment and a fake SDK. The
// CommonJS transform turns import() into a deferred require, so no telemetry
// dependency is imported and no provider call can escape these tests.
const clientEntry = transpileModule(
  readFileSync(new URL("../instrumentation-client.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2020 } },
).outputText;

function runClientEntry({ dsn, address = "/settings/plan", referrer = "", failImport = false }: {
  dsn?: string;
  address?: string;
  referrer?: string;
  failImport?: boolean;
}) {
  const loaded: string[] = [];
  const initialized: Array<Record<string, unknown>> = [];
  const location = new URL(address, "https://app.example.test");
  const context = {
    window: { location },
    document: { referrer },
    process: { env: { NEXT_PUBLIC_SENTRY_DSN: dsn, NEXT_PUBLIC_SENTRY_ENVIRONMENT: "test" } },
    require: (name: string) => {
      if (name === "@/lib/public-analytics-boundary") return { carriesSecretAddress, isAnalyticsExcludedPath, keepsErrorReports };
      if (name === "@sentry/nextjs") return { init: (options: Record<string, unknown>) => initialized.push(options) };
      loaded.push(name);
      if (failImport) throw new Error("Synthetic unavailable chunk");
      if (name === "@/lib/sentry-scrub") return { scrubEvent };
      throw new Error(`Unexpected client entry import: ${name}`);
    },
  };
  runInNewContext(clientEntry, { ...context, exports: {} });
  return { loaded, initialized, location };
}

test("client reporting stays disabled with no DSN or on any protected public surface", () => {
  const disabled = runClientEntry({});
  const excluded = ["/p", "/p/example", "/s/token", "/share/token", "/embed/example", "/reply/token", "/day/token", "/invite/token", "/redeem/CODE"]
    .map((address) => runClientEntry({ dsn: "synthetic", address }));
  for (const result of [disabled, ...excluded]) {
    assert.deepEqual(result.loaded, []);
    assert.deepEqual(result.initialized, []);
  }
});

test("client reporting stays disabled on a sign-in that carries a secret, and starts on an ordinary one", () => {
  const started = (address: string, referrer = "") =>
    runClientEntry({ dsn: "synthetic", address, referrer }).initialized.length > 0;
  assert.equal(started("/sign-in?redirect_url=%2Finvite%2Ftoken"), false);
  assert.equal(started("/sign-up?redirect_url=%2Fredeem%2FCODE"), false);
  assert.equal(started("/sign-up#/?redirect_url=%2Finvite%2Ftoken"), false);
  assert.equal(started("/", "https://app.example.test/invite/token"), false, "the page before is reported too");
  assert.equal(started("/sign-in?redirect_url=%2Fapp%2Ftasks"), true);
});

test("an invoice still reports its errors, without timings or its address", async () => {
  for (const address of ["/i/raw-secret", "/i/raw-secret/pdf"]) {
    const { initialized } = runClientEntry({ dsn: "synthetic", address });
    assert.equal(initialized.length, 1);
    assert.equal(initialized[0].tracesSampleRate, undefined);
    const beforeSend = initialized[0].beforeSend as BeforeSend;
    const sent = await beforeSend({
      type: undefined,
      message: "Failed to fetch",
      transaction: address,
      request: { url: `https://app.example.test${address}` },
      breadcrumbs: [{ category: "fetch", data: { url: address } }],
    }, {} as EventHint);
    assert.equal(sent?.message, "Failed to fetch");
    assert.equal(JSON.stringify(sent).includes("raw-secret"), false);
  }
});

test("client error capture starts immediately but loads the scrubber only before sending", async () => {
  const result = runClientEntry({ dsn: "synthetic" });
  assert.deepEqual(result.loaded, [], "the scrubber must not be a synchronous root import");
  assert.equal(result.initialized.length, 1);
  const options = result.initialized[0];
  assert.equal(options.dsn, "synthetic");
  assert.equal(options.environment, "test");
  assert.equal(options.tracesSampleRate, 0.1);
  assert.equal(options.sendDefaultPii, false);
  const beforeSend = options.beforeSend as BeforeSend;
  const event: ErrorEvent = { type: undefined, message: "token=synthetic-secret", extra: { safe: "keep" } };
  const pending = beforeSend(event, {} as EventHint);
  assert.deepEqual(result.loaded, [], "sending must await the deferred scrubber");
  assert.deepEqual(await pending, scrubEvent(event, {} as EventHint));
  assert.deepEqual(result.loaded, ["@/lib/sentry-scrub"]);
  assert.equal(JSON.stringify(await pending).includes("synthetic-secret"), false);
});

test("an unavailable scrubber drops the event without an unhandled rejection or unsafe send", async () => {
  const result = runClientEntry({ dsn: "synthetic", failImport: true });
  const beforeSend = result.initialized[0].beforeSend as BeforeSend;
  assert.equal(await beforeSend({ type: undefined, message: "token=must-not-send" }, {} as EventHint), null);
});

test("bearer routes and OAuth query values are redacted", () => {
  assert.equal(
    redactSensitiveUrl(
      "https://tasks.test/share/raw-secret?code=oauth-code&state=state-secret",
    ),
    "https://tasks.test/share/[redacted]?code=[redacted]&state=[redacted]",
  );
  assert.equal(
    redactSensitiveUrl("https://tasks.test/redeem/GIFT-SECRET"),
    "https://tasks.test/redeem/[redacted]",
  );
  assert.equal(
    redactSensitiveUrl(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=opaque-session",
    ),
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=[redacted]",
  );
});

test("every secret address is redacted, on its own and inside sign-in's return path", () => {
  for (const root of SECRET_ADDRESS_ROOTS) {
    const encoded = encodeURIComponent(root);
    for (const [raw, clean] of [
      [`https://tasks.test${root}/raw-secret`, `https://tasks.test${root}/[redacted]`],
      [`/sign-in?redirect_url=${encoded}%2Fraw-secret&use=wedding`, `/sign-in?redirect_url=${encoded}%2F[redacted]&use=wedding`],
      [`/sign-in?next=https%3A%2F%2Ftasks.test${encoded}%2Fraw-secret`, `/sign-in?next=https%3A%2F%2Ftasks.test${encoded}%2F[redacted]`],
    ]) assert.equal(redactSensitiveUrl(raw), clean);
  }
  assert.equal(
    redactSensitiveUrl("/sign-in?redirect_url=%2Fapp%2Ftasks"),
    "/sign-in?redirect_url=%2Fapp%2Ftasks",
  );
});

// Built with the database library's own error, so a change to its wording fails here.
test("a failed query is reported without the values it was given", () => {
  const { message } = new DrizzleQueryError(
    'select "id" from "invoices" where "number" = ? and "name" = ?',
    ["raw-secret", "Mara\nand Finn"],
    new Error("no such table"),
  );
  assert.ok(message.includes("raw-secret"));
  assert.equal(
    redactSensitiveText(message),
    'Failed query: select "id" from "invoices" where "number" = ? and "name" = ?\nparams: [redacted]',
  );
});

/** The couple's names are in the address of every page on their wedding. */
test("neither an error nor a timing carries the names in a wedding's address", async () => {
  const { initialized } = runClientEntry({ dsn: "synthetic", address: "/aoife-and-conor-3f2b8c/tasks" });
  assert.equal(initialized.length, 1, "a wedding's pages still report their faults");
  const options = initialized[0] as { beforeSend: BeforeSend; beforeSendTransaction: BeforeSend };
  const address = "https://app.example.test/aoife-and-conor-3f2b8c/timeline/aoife-conor-june";
  const event = {
    message: `Failed to fetch ${address}`,
    transaction: "/aoife-and-conor-3f2b8c/timeline/aoife-conor-june",
    request: { url: address, headers: { Referer: address, "next-router-state-tree": encodeURIComponent(JSON.stringify(["", { children: ["wedding", "aoife-and-conor-3f2b8c", "d"] }])) } },
    breadcrumbs: [
      { category: "navigation", data: { from: "/sign-in?redirect_url=%2Faoife-and-conor-3f2b8c", to: "/aoife-and-conor-3f2b8c?_rsc=1" } },
      { category: "ui.click", message: 'aside > button.name[aria-label="Aoife & Conor, switch project"]' },
    ],
    spans: [{ description: "GET /aoife-and-conor-3f2b8c/guests", data: { url: "/aoife-and-conor-3f2b8c/guests" } }],
  } as unknown as ErrorEvent;
  for (const send of [options.beforeSend, options.beforeSendTransaction]) {
    const sent = await send(event, {} as EventHint);
    assert.doesNotMatch(JSON.stringify(sent), /aoife|conor|3f2b8c/i);
    assert.equal(sent?.transaction, "/[wedding]/timeline/[id]");
    assert.equal(sent?.breadcrumbs?.[1]?.message, "aside > button.name[aria-label]");
  }
});

test("a traced request keeps its timings and loses a secret in its address", () => {
  const traced = {
    type: "transaction",
    transaction: "GET /reply/[token]",
    start_timestamp: 1,
    timestamp: 2,
    contexts: { trace: { trace_id: "trace-1", span_id: "span-1", data: { "http.target": "/reply/raw-secret" } } },
    spans: [{ trace_id: "trace-1", span_id: "span-2", start_timestamp: 1, timestamp: 2, description: "GET /invite/raw-secret", data: {} }],
    request: { url: "https://tasks.test/sign-in?redirect_url=%2Finvite%2Fraw-secret", query_string: "redirect_url=%2Finvite%2Fraw-secret" },
  } as unknown as Event;
  const scrubbed = scrubEvent(traced, {} as EventHint)!;
  assert.equal(JSON.stringify(scrubbed).includes("raw-secret"), false);
  assert.deepEqual(
    [scrubbed.type, scrubbed.start_timestamp, scrubbed.timestamp, scrubbed.contexts?.trace?.trace_id, scrubbed.spans?.[0].span_id],
    ["transaction", 1, 2, "trace-1", "span-2"],
  );
});

test("a secret in the page's address is removed wherever else it travels", () => {
  const secret = "Raw-Secret_2468";
  const page = ["", { children: ["reply", { children: [["token", secret, "d", null], {}] }] }];
  const scrubbed = scrubEvent({
    message: `No reply for ${secret.toUpperCase()}`,
    request: {
      url: `https://tasks.test/reply/${secret}`,
      headers: {
        "next-router-state-tree": encodeURIComponent(JSON.stringify(page)),
        "x-now-route-matches": `1=${secret}&nxtPtoken=${secret}`,
      },
    },
    contexts: { trace: { trace_id: "trace-1", span_id: "span-1", data: { "http.target": `/reply/${secret}?nxtPtoken=${secret}` } } },
    extra: { [secret]: "a field named after it", safe: "keep" },
  } as unknown as ErrorEvent, {} as EventHint)!;
  assert.doesNotMatch(JSON.stringify(scrubbed), new RegExp(secret, "i"));
  assert.match(scrubbed.message ?? "", /^No reply for /);
  assert.deepEqual(scrubbed.extra, { safe: "keep" });
});

test("Drive resumable capabilities are removed from fields, text, and breadcrumbs", () => {
  const uploadId = "opaque-upload-capability-123";
  const sessionUrl =
    `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${uploadId}`;
  const event = {
    message: `retry failed at ${sessionUrl}`,
    extra: {
      sessionUrl,
      nested: [{ uploadUrl: sessionUrl }, { safeStatus: 308 }],
    },
    breadcrumbs: [{ data: { url: sessionUrl } }],
  } as unknown as ErrorEvent;

  const scrubbed = scrubEvent(event, {} as EventHint)!;
  const serialized = JSON.stringify(scrubbed);
  assert.equal(serialized.includes(uploadId), false);
  assert.equal(serialized.includes(sessionUrl), false);
  assert.equal(scrubbed.breadcrumbs?.length, 0);
  assert.equal(
    (scrubbed.extra?.nested as Array<Record<string, unknown>>)[1].safeStatus,
    308,
  );
});

test("Sentry scrub removes token/code keys and bearer values across payload surfaces", () => {
  const event = {
    request: { url: "https://tasks.test/invite/invite-secret?token=query-secret" },
    tags: { action: "redeem", code: "GIFT-SECRET", shareToken: "share-secret" },
    extra: { safe: "keep", nested: { token: "drop", url: "/share/path-secret" } },
    contexts: { activation: { code: "drop", status: "active" } },
    message: "token=message-secret",
    breadcrumbs: [
      { data: { url: "https://tasks.test/share/crumb-secret", token: "drop" } },
    ],
  } as unknown as ErrorEvent;
  const scrubbed = scrubEvent(event, {} as EventHint)!;
  const serialized = JSON.stringify(scrubbed);
  for (const secret of [
    "invite-secret",
    "query-secret",
    "GIFT-SECRET",
    "share-secret",
    "path-secret",
    "message-secret",
    "crumb-secret",
  ]) {
    assert.equal(serialized.includes(secret), false);
  }
  assert.equal(scrubbed.tags?.action, "redeem");
  assert.equal(scrubbed.extra?.safe, "keep");
});

test("sensitive text catches provider JSON and authorization header strings", () => {
  const value = redactSensitiveText(
    `request failed: {"refresh_token":"opaque-refresh",` +
      `"client_secret":"opaque-client"}; authorization: Bearer opaque-bearer`,
  );
  for (const secret of ["opaque-refresh", "opaque-client", "opaque-bearer"]) {
    assert.equal(value.includes(secret), false, secret);
  }
  assert.match(value, /\[redacted\]/);
  assert.equal(
    redactSensitiveText("provider statusCode: 401; decode: failed"),
    "provider statusCode: 401; decode: failed",
  );
});

test("Sentry scrub recursively handles arrays, deep provider errors, and cycles", () => {
  const refresh = "1//0gABCDEFGHIJKLMNOPqrstuvwxyz0123456789";
  const access = "ya29.a0AfB_byABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const clientSecret = "GOCSPX-abcdefghijklmnopqrstuvwxyz";
  const opaqueJsonToken = "opaque-json-refresh";
  const bearer = "opaque-bearer-value";
  const breadcrumbSecret = "opaque-breadcrumb-token";
  const depthSecret = "1//0gDEEPSECRET0123456789abcdefghijklmnopqrstuvwxyz";

  const providerError = Object.assign(
    new Error(`Google request failed for ${refresh}`),
    {
      config: {
        url: `https://oauth2.googleapis.com/token?access_token=${access}`,
        headers: { Authorization: `Bearer ${bearer}` },
        rawHeaders: [["authorization", `Bearer ${bearer}`]],
      },
      response: {
        statusCode: 401,
        data: [
          { refresh_token: opaqueJsonToken },
          `{"client_secret":"${clientSecret}"}`,
        ],
      },
    },
  );
  providerError.cause = new Error(`authorization: Bearer ${bearer}`);

  const cyclic: Record<string, unknown> = { safe: "still useful" };
  cyclic.self = cyclic;

  let deep: Record<string, unknown> = { message: depthSecret };
  for (let index = 0; index < 20; index += 1) {
    deep = { children: [deep] };
  }

  const event = {
    request: {
      url: `https://tasks.test/callback?code=${refresh}`,
      headers: { "x-provider-debug": access },
    },
    tags: { provider: "google", diagnostic: clientSecret },
    fingerprint: ["project-drive", refresh],
    extra: {
      providerError,
      cyclic,
      opaqueProviderContainer: new Map([["payload", refresh]]),
    },
    contexts: { provider: { attempts: [{ payload: deep }] } },
    breadcrumbs: [
      {
        message: "retrying provider request",
        data: {
          url: "https://tasks.test/api/drive/retry",
          attempts: [
            {
              message: `authorization: Bearer ${breadcrumbSecret}`,
              refreshToken: opaqueJsonToken,
            },
          ],
        },
      },
      {
        message: "drop this whole breadcrumb",
        data: { url: "https://api.stripe.com/v1/customers" },
      },
    ],
  } as unknown as ErrorEvent;

  const scrubbed = scrubEvent(event, {} as EventHint)!;
  const serialized = JSON.stringify(scrubbed);
  for (const secret of [
    refresh,
    access,
    clientSecret,
    opaqueJsonToken,
    bearer,
    breadcrumbSecret,
    depthSecret,
  ]) {
    assert.equal(serialized.includes(secret), false, `${secret.slice(0, 12)}… survived`);
  }

  assert.equal(scrubbed.breadcrumbs?.length, 1);
  assert.match(serialized, /\[circular\]/);
  assert.match(serialized, /\[truncated\]/);
  assert.match(serialized, /\[unsupported\]/);
  assert.equal(
    (
      scrubbed.extra?.providerError as {
        response?: { statusCode?: number };
      }
    ).response?.statusCode,
    401,
    "provider statusCode remains useful diagnostics rather than being mistaken for OAuth code",
  );
});
