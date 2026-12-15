# Signed internal services between HQ (Studio) and the App

Map for the venue console build (ADR-009). Area: every service-to-service route in the App, and what the new
`venue-directory` service must copy.

- App checkout read: the App's `feat-venue-console` checkout, branch `feat/venue-console`, HEAD `86971d49` (one commit on top of `9b14aa34`, the revision ADR-009 was verified against). Read-only; nothing was run there. (Proof-folder copy: local absolute paths were rewritten as checkout names, and the pinned Studio checkout is named as the Studio repository; nothing else changed.)
- Studio side read for the caller half: the Studio `feat-january-venue-fulfilment` checkout (the `src/lib/venue-fulfilment/` directory does not exist in the `docs-venue-console-records` worktree).
- All paths below are relative to the App checkout unless prefixed `studio:`.
- "Not read" is stated where it applies. Recommendations are marked **Recommend**; everything else is a fact with a line reference.

---

## 1. Inventory: every route under `/api/internal/*`

`/api/internal/(.*)` is a public class in the Clerk proxy, so no session exists on these routes and each one authenticates itself.

```ts
// src/proxy.ts:178-180
  // Internal cross-product reads (bearer-auth via PARTNER_STATS_SECRET).
  // Not Clerk-protected because the calling service has no Clerk session.
  "/api/internal/(.*)",
```

`src/proxy.ts:300-312` matcher includes `"/api/:path*"`, so the proxy does run for these paths and lets them through as public.

| Route | Method | Caller | Auth scheme | Secret env | Off by default? | File |
|---|---|---|---|---|---|---|
| `/api/internal/venue-issuance` | POST | Studio HQ (operator fulfilment) | **HMAC request signature**, purpose `venue-issuance.v1` | `VENUE_ISSUANCE_SECRET` + `VENUE_ISSUANCE_KEY_EPOCH` | Yes: `VENUE_ISSUANCE_ENABLED === "true"` and environment set | `src/app/api/internal/venue-issuance/route.ts` |
| `/api/internal/sponsored-use/provenance` | POST | Studio usage receiver | **HMAC request signature**, purpose `usage.v1` | `SPONSOR_USAGE_SERVICE_SECRET`, epoch derived from `SPONSOR_USAGE_HASH_SALT` | Yes: `SPONSOR_USAGE_EVENTS === "1"` | `src/app/api/internal/sponsored-use/provenance/route.ts` |
| `/api/internal/partner-stats` | GET `?sponsor=<slug>` | Studio `/hq/marketing` | Static bearer, constant-time compare | `PARTNER_STATS_SECRET` | 401 when secret unset | `src/app/api/internal/partner-stats/route.ts:53-63` |
| `/api/internal/reconcile-entitlements` | POST | operator curl | Static bearer | `CRON_SECRET` | 500 when unset | `src/app/api/internal/reconcile-entitlements/route.ts:27-47` |
| `/api/internal/workspaces` | GET `?contractVersion=2` | Notes module | Signed assertion bearer (`base64url(claims).base64url(hmac)`), `aud: "signal-tasks.workspace-list"`, in-memory `jti` replay map | `NOTES_TO_TASKS_SECRET` | 401 when unset | `src/app/api/internal/workspaces/route.ts:41-77` |
| `/api/internal/workspace-personalization` | GET | Notes module | Same assertion shape, `aud: "signal-tasks.workspace-personalization"` | `NOTES_TO_TASKS_SECRET` | 401 when unset | `src/app/api/internal/workspace-personalization/route.ts:23-63` |
| `/api/internal/production-binding-attestation` | POST | release operator | 43-char base64url bearer, time window, Vercel env markers; every other method returns a bodiless 404 | `SIGNAL_PRODUCTION_BINDING_ATTESTATION_TOKEN` | Yes: marker + `_UNTIL_MS` window | `src/server/release/production-binding-attestation.ts:91-121` |
| `/api/internal/reliability-target` | GET | reliability harness | Bearer + preview-only env predicates, 404 otherwise | `SIGNAL_RELIABILITY_ATTEST_TOKEN` | Yes | `src/server/release/preview-reliability-attestation.ts:25-36` |

Outbound from the App to Studio (same conventions, other direction):

- `src/server/sponsored-use/delivery.ts:50-72` posts usage and erasure intents to Studio with `signedUsageRequest` (`usage.v1`), `redirect: "error"`, 5 s timeout, and accepts only an exact `{"ok":true}` JSON 200 (`delivery.ts:14-48`).
- `src/server/sponsor-report/proxy.ts:67-103` mints a five-minute assertion (`aud: "signal-studio.sponsor-report"`, `proxy.ts:8-14`) with `SPONSOR_REPORT_ASSERTION_SECRET`.

**Only two routes use the header-signed HMAC scheme: `venue-issuance` and `sponsored-use/provenance`. `venue-issuance` is the template for `venue-directory`.**

---

## 2. The template: `POST /api/internal/venue-issuance`

Four files, each small:

| Layer | File | Lines |
|---|---|---|
| Protocol (types, constants, strict parsers) | `src/lib/venue-issuance/protocol.ts` | 114 |
| Request signing and verification | `src/lib/venue-issuance/service-auth.ts` | 30 |
| HTTP handler (pure function of `Request` + injected service) | `src/server/venue-issuance/handler.ts` | 36 |
| Store (one immediate transaction) | `src/server/venue-issuance/store.ts`, `canonical.ts` | 67, 131 |
| Route (env wiring only) | `src/app/api/internal/venue-issuance/route.ts` | 18 |

### 2.1 Route file (env wiring, nothing else)

```ts
// src/app/api/internal/venue-issuance/route.ts (whole file)
import { db } from "@/server/db";
import { handleVenueIssuance } from "@/server/venue-issuance/handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Purpose-separated internal service. No user session or usage key can issue. */
export async function POST(request: Request) {
  const environment = process.env.VENUE_ISSUANCE_ENVIRONMENT;
  return handleVenueIssuance(request, {
    database: db,
    enabled: process.env.VENUE_ISSUANCE_ENABLED === "true" &&
      (environment === "internal_test" || environment === "production"),
    environment: environment === "production" ? "production" : "internal_test",
    auth: { secret: process.env.VENUE_ISSUANCE_SECRET ?? "", keyEpoch: process.env.VENUE_ISSUANCE_KEY_EPOCH ?? "",
      usageSecret: process.env.SPONSOR_USAGE_SERVICE_SECRET },
  });
}
```

- Switch is the strict string `"true"`, not a tolerant boolean. Compare `src/lib/venue-console/flags.ts:23-26,38`, where `VENUE_CONSOLE_ENABLED` accepts `1/true/yes/on` and **defaults to on outside production**. A service switch must not copy that default.
- Only `POST` is exported. Next 16.3.8 implements `OPTIONS` automatically when it is not defined (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md:39`).
- `runtime` default is `'nodejs'`; `'edge'` is deprecated (`.../02-route-segment-config/index.md:11`). `dynamic` is "removed when Cache Components is enabled" (`index.md:19`); `next.config.ts` has no `cacheComponents` key (grep), so `export const dynamic = "force-dynamic"` is still the practised convention on every internal route.

### 2.2 Environment variables

| Var | Where read | Rule |
|---|---|---|
| `VENUE_ISSUANCE_ENABLED` | `route.ts:12`; also `src/lib/venue-console/flags.ts:64` | exactly `"true"` |
| `VENUE_ISSUANCE_ENVIRONMENT` | `route.ts:9,13-14`; `flags.ts:61` | `internal_test` or `production`; anything else disables |
| `VENUE_ISSUANCE_SECRET` | `route.ts:15` | length >= 32 (`service-auth.ts:6`); must differ from `SPONSOR_USAGE_SERVICE_SECRET` (`service-auth.ts:7`) |
| `VENUE_ISSUANCE_KEY_EPOCH` | `route.ts:15` | `/^[A-Za-z0-9_-]{1,32}$/` (`service-auth.ts:6`) |
| `SPONSOR_USAGE_SERVICE_SECRET` | `route.ts:16` | passed only so equality can be refused |

Studio reads the same four names plus `VENUE_ISSUANCE_APP_ORIGIN` (`studio:src/lib/venue-fulfilment/runtime-config.ts:3-11`).

None of the `VENUE_ISSUANCE_*` names appear in the App's `.env.example` (grep: no matches) or the `DEPLOY.md` env block (`DEPLOY.md:56-61` lists only `CRON_SECRET`, `STUDIO_CRON_PING_*`, `NOTES_TO_TASKS_SECRET`, `PARTNER_STATS_SECRET`). The only App prose is one paragraph in `docs/SPONSORED_USE_DELIVERY.md:17`.

### 2.3 How the signature is computed

```ts
// src/lib/venue-issuance/service-auth.ts:9-19
function signedBytes(body: string, timestamp: string, epoch: string): string {
  return ["venue-issuance.v1", "POST", VENUE_ISSUANCE_PATH, timestamp, epoch,
    createHash("sha256").update(body).digest("hex")].join("\n");
}
export function signIssuanceRequest(body: string, config: IssuanceAuth, now = Date.now()): Record<string, string> {
  if (!validIssuanceAuth(config)) throw new Error("Issuance service is not configured.");
  const timestamp = String(now);
  return { "content-type": "application/json", "x-venue-issuance-timestamp": timestamp,
    "x-venue-issuance-epoch": config.keyEpoch,
    "x-venue-issuance-signature": createHmac("sha256", config.secret).update(signedBytes(body, timestamp, config.keyEpoch)).digest("hex") };
}
```

Signed string, six lines joined with `\n`:

1. purpose label `venue-issuance.v1`
2. method `POST`
3. exact path `/api/internal/venue-issuance` (`protocol.ts:5`)
4. timestamp, `String(Date.now())` (13-digit milliseconds)
5. key epoch
6. lowercase hex SHA-256 of the exact body string

Signature = lowercase hex `HMAC-SHA256(secret, signedString)`.

Headers sent:

| Header | Value |
|---|---|
| `content-type` | `application/json` |
| `x-venue-issuance-timestamp` | 13-digit ms |
| `x-venue-issuance-epoch` | key epoch |
| `x-venue-issuance-signature` | 64 hex chars |

### 2.4 How it is verified

```ts
// src/lib/venue-issuance/service-auth.ts:20-30
export function verifyIssuanceRequest(request: Request, body: string, config: IssuanceAuth, now = Date.now()): boolean {
  const url = new URL(request.url);
  if (!validIssuanceAuth(config) || request.method !== "POST" || url.pathname !== VENUE_ISSUANCE_PATH || url.search) return false;
  const timestamp = request.headers.get("x-venue-issuance-timestamp") ?? "";
  const epoch = request.headers.get("x-venue-issuance-epoch") ?? "";
  const signature = request.headers.get("x-venue-issuance-signature") ?? "";
  if (!/^\d{13}$/.test(timestamp) || !Number.isSafeInteger(Number(timestamp)) ||
      Math.abs(now - Number(timestamp)) > 300_000 || epoch !== config.keyEpoch || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", config.secret).update(signedBytes(body, timestamp, epoch)).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
```

- **Exact path, no query string**: `url.pathname !== VENUE_ISSUANCE_PATH || url.search` rejects.
- **Timestamp tolerance**: plus or minus 300 000 ms (5 minutes), symmetric.
- **Epoch**: strict string equality with the one configured epoch. No "previous epoch" is accepted.
- **Constant time**: the 64-hex regex guarantees a 32-byte buffer before `timingSafeEqual`, so it cannot throw on length.
- **Body is authenticated as received**: the handler reads the raw bytes, decodes, verifies, and only then `JSON.parse`s (`handler.ts:23-26`).

### 2.5 Replay protection

There is **no nonce and no seen-request store** on the HMAC routes. A captured request is valid for up to 5 minutes either side of its timestamp. Safety comes from every command being idempotent:

- `issue` replay finds the receipt and compares manifest hashes: identical returns the same readback, different returns `conflict` (`store.ts:21-24`).
- `withdraw` replay finds the withdrawal receipt and skips the write (`store.ts:45-53`).
- `read` has no effect.

Pinned by `store.test.ts:45-59` ("signed issue/readback is atomic, replay-stable and returns no bearer").

The assertion-bearer routes do keep a `jti` map, but it is a module-level `Map` per server instance (`src/app/api/internal/workspaces/route.ts:16,71-77`), so it is not a cross-instance guarantee.

**Consequence for `venue-directory`: every command must be safe to replay inside the window, including replay of an older command after a newer one (see section 7.4).**

### 2.6 Key epochs and rotation

- Issuance epoch is an opaque label, bound into the signature and sent in a header; the receiver holds exactly one (`service-auth.ts:6,27`). Fixtures use `"fixture-1"` and `"rehearsal-1"` (`store.test.ts:23`, `composition.test.cjs:36`).
- **No rotation procedure for the issuance key was found in the App** (searched `src`, `docs`, `scripts`, `contracts` for `KEY_EPOCH`/"rotat"). The code implies a coordinated change of secret and epoch on both deployments; requests signed with the old pair return 401 from the moment the App changes.
- The usage service derives its epoch from the salt: `sha256("venue-usage-salt:" + salt).slice(0, 8)` (`src/lib/sponsored-use/service-auth.ts:13-15`), and the provenance route accepts older salts from `SPONSOR_USAGE_PREVIOUS_SALTS_JSON` by matching the epoch header (`provenance/route.ts:10-14`). That is the only multi-epoch acceptance in the repo.

### 2.7 Purpose separation between secrets

Four independent mechanisms, all present today:

1. **Purpose label inside the signed string**: `venue-issuance.v1` (`venue-issuance/service-auth.ts:10`) against `usage.v1` (`sponsored-use/service-auth.ts:24`).
2. **Distinct header names**: `x-venue-issuance-*` against `x-sponsored-use-*`.
3. **Path bound into the signature and checked exactly.**
4. **Secret inequality refused at configuration time**, in each direction:
   - issuance: `validIssuanceAuth` is false when `secret === usageSecret` (`venue-issuance/service-auth.ts:5-8`), which makes the handler return 503 before reading anything (`handler.ts:8`);
   - usage: `validSecret(secret, issuanceSecret)` (`sponsored-use/service-auth.ts:19-21`);
   - report assertions: refused when equal to either (`src/server/sponsor-report/proxy.ts:71-72`).

Tests: `store.test.ts:60-74` (usage key signs an issue request: 401; equal secrets: 503), `composition.test.cjs:95-101`, `src/lib/sponsored-use/service-auth.test.ts:12-26`.

### 2.8 Handler: order of checks, statuses, bodies

```ts
// src/server/venue-issuance/handler.ts:5-8
export type VenueIssuanceService = { database: VenueIssuanceDb; auth: IssuanceAuth; environment: IssuanceEnvironment; enabled: boolean; now?: () => number };
const response = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
export async function handleVenueIssuance(request: Request, service: VenueIssuanceService): Promise<Response> {
  if (!service.enabled || !validIssuanceAuth(service.auth)) return response({ error: "unavailable" }, 503);
```

| Step | Line | Failure response |
|---|---|---|
| 1. Enabled and auth config valid | `handler.ts:8` | 503 `{"error":"unavailable"}` (before the body is read or the signature checked) |
| 2. Declared `content-length` over `MAX_ISSUANCE_BODY_BYTES` (24 576, `protocol.ts:7`) | `:10-11` | 413 `{"error":"invalid"}` |
| 3. `content-type` (before `;`) is exactly `application/json` | `:12` | 400 `{"error":"invalid"}` |
| 4. Body stream present | `:13-14` | 400 `{"error":"invalid"}` |
| 5. Streamed byte count over the bound (does not trust `Content-Length`) | `:15-22` | 413 `{"error":"invalid"}`, reader cancelled |
| 6. UTF-8 decode with `fatal: true` | `:23` | `TypeError` caught: 400 `{"error":"invalid"}` |
| 7. Signature verify | `:25` | 401 `{"error":"unauthorized"}` |
| 8. `JSON.parse` then strict `parseIssuanceCommand` | `:26` | 400 `{"error":"invalid"}` |
| 9. `executeVenueIssuance(...)` | `:27` | see mapping below |

Error mapping (`handler.ts:30-34`):

```ts
    // Never return/log raw libSQL errors, request bodies, codes or their hashes.
    if (error instanceof VenueIssuanceError) {
      return response({ error: error.code }, error.code === "invalid" ? 400 : error.code === "not_found" ? 404 : error.code === "unavailable" ? 503 : 409);
    }
    if (error instanceof SyntaxError || error instanceof TypeError) return response({ error: "invalid" }, 400);
    return response({ error: "unavailable" }, 503);
```

| `error` | Status |
|---|---|
| `unavailable` | 503 |
| `unauthorized` | 401 |
| `invalid` | 400 (or 413 for size) |
| `not_found` | 404 |
| `conflict`, `already_claimed` | 409 |
| anything unexpected | 503 `unavailable` |

Conventions that hold on every path:

- Every response is `Response.json(...)` with `cache-control: no-store`.
- Error body is exactly `{ "error": "<code>" }`. Error vocabulary is the `VenueIssuanceError` union (`protocol.ts:28-30`) plus `unauthorized`.
- Success is always 200 with the same shape for all three operations: an `IssuanceReadback` (`handler.ts:27`, `store.ts:56`).
- Nothing is logged. The handler has no `console.*` call.
- `now` is injectable (`service.now`), which is how tests pin time.
- The handler does **not** import `server-only`, any auth module or Clerk; `src/lib/venue-console/flags.test.ts:69-78` fails if `route.ts`, `handler.ts` or `store.ts` matches `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`.

The usage service uses a terser body, `{ "ok": false }`, for every failure (`provenance-handler.ts:8,11,13,24-25`, `usageResponse` at `sponsored-use/service-auth.ts:73-75`). The issuance convention (`{error: code}`) is the richer one and the one Studio's transport already interprets (`studio:src/lib/venue-fulfilment/transport.ts:31-36`).

### 2.9 Protocol module conventions

`src/lib/venue-issuance/protocol.ts` is pure (only `node:crypto`), and it is a **byte-identical pair** with `studio:src/lib/venue-fulfilment/protocol.ts`; `service-auth.ts` likewise (compared with `diff` after normalising line endings: identical). The header comment says so: "Paired with Studio src/lib/venue-fulfilment/protocol.ts" (`protocol.ts:3`).

Strict parsing idioms to copy:

```ts
// protocol.ts:36-42  exact key set, no extras, no missing
const invalid = (): never => { throw new VenueIssuanceError("invalid"); };
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))) return invalid();
  return row;
}
```

- `string(value, pattern, max = 160)` (`:43-46`), `timestamp(value)` safe positive integer (`:47-50`).
- Id shapes: issuance `^vi-[a-f0-9]{32}$`, licence code `^vlc-[a-f0-9]{32}$`, hash `^[a-f0-9]{64}$` (`:51-53`).
- Commands are a discriminated union on `operation` (`:22-25`), each with an exact key list (`:83,96`). Because key sets are exact, **optional fields do not exist in this protocol**; use `null` for "absent".
- Parsers rebuild the object field by field and return it (`:69-78`), so `manifestHash` (`:34`) hashes a canonical key order: `sha256(JSON.stringify(parseManifest(manifest)))`.
- The store re-parses its typed input (`store.ts:14`), so the in-process caller gets the same validation as the HTTP caller.

Exact types:

```ts
// protocol.ts:8-27
export type IssuanceEnvironment = "internal_test" | "production";
export type IssuanceManifest = {
  version: 1; issuanceId: string; sponsorId: string; sponsorSlug: string; sponsorName: string;
  environment: IssuanceEnvironment; issuedAt: number;
  eligibility: { kind: "standard" | "founding" | "pilot"; reference: string; startsAt: number; endsAt: number };
  tier: "wedding"; durationDays: 548;
  codes: Array<{ licenseCodeId: string; codeFingerprint: string }>;
};
export type IssuanceCommand =
  | { operation: "issue"; manifest: IssuanceManifest; codes: Array<{ licenseCodeId: string; code: string }> }
  | { operation: "read"; issuanceId: string; manifestHash: string }
  | { operation: "withdraw"; issuanceId: string; manifestHash: string; licenseCodeId: string };
export type CodeReadback = { licenseCodeId: string; codeFingerprint: string; state: "available" | "claimed" | "withdrawn" };
export type IssuanceReadback = { version: 1; issuanceId: string; manifestHash: string; checkedAt: number; codes: CodeReadback[] };
```

Manifest field rules (`parseManifest`, `protocol.ts:54-79`):

| Field | Rule |
|---|---|
| `sponsorId` | `/^[A-Za-z0-9_-]{1,96}$/` |
| `sponsorSlug` | `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, max 48 |
| `sponsorName` | 1 to 160 chars, no control characters |
| `environment` | `internal_test` or `production` |
| `eligibility.kind` | `standard`, `founding` or `pilot` |
| `eligibility.reference` | `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/` |
| window | `startsAt <= issuedAt < endsAt` (`:61`) |
| `durationDays` | literally `548` (`:56`) |
| `codes` | 1 to 25 (`MAX_VENUE_CODES`, `:6,62`), unique ids and unique fingerprints (`:67-68`) |

Code value shape: `/^VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/` (`:89`); fingerprint `sha256("venue-code:v1:" + code)` (`:33`); each `codes[i]` must match `manifest.codes[i]` by id and fingerprint (`:90`). Generator: `generateCompCode(prefix)` in `src/lib/comp-code.ts:55`.

### 2.10 Store conventions

```ts
// src/server/venue-issuance/store.ts:13
export async function executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>
```

- `VenueIssuanceDb = LibSQLDatabase<typeof schema>` (`canonical.ts:11`).
- One transaction, `{ behavior: "immediate" }` (`store.ts:57`), wrapped in `retryBusy` (5 retries, 25 ms doubling, only on `SQLITE_BUSY`; `store.ts:59-67`).
- Environment fence: `manifest.environment !== environment || manifest.issuedAt > now` is `invalid` (`store.ts:19`); read and withdraw also check the stored manifest's environment and hash (`:37`).
- Receipts live in the existing `meta` table (`src/server/db/schema.ts:899-905`) under versioned keys: `venue-issuance:v1:<issuanceId>` (`protocol.ts:31`) with value `{manifest, manifestHash}`; `venue-withdrawal:v1:<issuanceId>:<licenseCodeId>` (`:32`); `venue-consumed-erased:v1:...` (`canonical.ts:14-15`). No issuance migration exists; it reuses `meta` and `comp_codes`.
- A code that already exists is `conflict`: "Never adopt a historical code by hashing it." (`store.ts:28-29`).
- `comp_codes.notes` for each code is the canonical JSON (`canonical.ts:33-38`):

```ts
  return JSON.stringify({ sponsor_slug: manifest.sponsorSlug, sponsor_name: manifest.sponsorName,
    source_type: "venue_edition", studio_tier: "wedding", studio_duration_days: 548,
    venue_issuance: { version: 1, issuanceId: manifest.issuanceId, sponsorId: manifest.sponsorId,
      licenseCodeId: code.licenseCodeId, codeFingerprint: code.codeFingerprint } });
```

- `readback(reader, manifest, now)` (`canonical.ts:56-83`) is integrity-checking, not a plain read: counter and grant disagreement, a malformed withdrawal receipt, or an unexpected `expires_at` all throw `conflict`. State rule: `withdrawal ? "withdrawn" : redeemed === 1 ? "claimed" : "available"` (`:80`). It returns code state only; the grant rows it reads carry an `// isolation-ok:` justification (`:60-62`), which is the waiver marker the tenant-scope gate looks for (`src/server/tenant-scope-rules.mjs:129`).

---

## 3. The second HMAC implementation: `sponsored-use` (for contrast)

`src/lib/sponsored-use/service-auth.ts`:

| Aspect | venue-issuance | sponsored-use |
|---|---|---|
| Purpose label | `venue-issuance.v1` | `usage.v1` (`:24`) |
| Paths | one constant | `USAGE_PATHS` map of three (`:4-8`); the path is a verify argument (`:43`) |
| Headers | `x-venue-issuance-*` | `x-sponsored-use-*` (`:37-39`) |
| Epoch | free label from env | 8 hex chars derived from the salt (`:13-15,31,53`) |
| Body bound | 24 576 (`protocol.ts:7`) | 16 384 `MAX_BODY_BYTES` (`:9`) |
| Skew | 300 000 literal | `MAX_SKEW_MS = 300_000` (`:10`) |
| Who reads the body | handler, then passes the string to verify | `authenticateUsageRequest` reads, bounds, verifies and parses, returning `{ok:true,payload}` (`:42-72`) |
| Signer returns | header record | a whole `Request` (`signedUsageRequest`, `:26-41`); refuses unknown paths and any query string (`:30-31`) |
| Failure body | `{error: code}` | `{ok:false}` |

Both order the signed string identically: `[purpose, "POST", path, timestamp, epoch, sha256hex(body)].join("\n")`.

The provenance route wiring (`src/app/api/internal/sponsored-use/provenance/route.ts:7-19`) is the read HQ's usage receiver uses: input is exactly `{eventId}` or `{issuanceId, cursor:"0"}` (`provenance-handler.ts:17-21`), run in one `deferred` transaction (`:16-23`).

---

## 4. The signed read HQ uses today for issuance state

**It is the `read` operation of `POST /api/internal/venue-issuance`.**

Request body: `{ "operation": "read", "issuanceId": "vi-<32 hex>", "manifestHash": "<64 hex>" }` (`protocol.ts:24,95-98`).
Response: `IssuanceReadback` (`protocol.ts:27`): per code `licenseCodeId`, `codeFingerprint`, `state`. Never a code value.

Studio calls it in two places:

- `studio:src/lib/venue-fulfilment/store.ts:162`, after issue and withdrawals, to record `readbackJson` and mirror state into `license_codes.status` (`:168-170`).
- `studio:src/lib/venue-fulfilment/runtime-state.ts:8-18`, a fresh read before a public code lookup may claim availability.

What the caller must already hold:

1. `issuanceId`.
2. `manifestHash`. The App refuses a read whose hash does not match the stored manifest (`store.ts:37`: `conflict`).
3. **The whole manifest.** Studio's transport validates every response with `parseReadback(payload, manifest)` (`studio:src/lib/venue-fulfilment/transport.ts:37`), which checks code order, ids and fingerprints against the manifest (`protocol.ts:102-114`).

Today Studio has all three because Studio authored the manifest and stored it in `venue_fulfilment_requests.manifest_json` / `manifest_hash` (`studio:src/lib/entitlements-db/schema.ts:926-943`, written at `studio:store.ts:96-98`).

Two secondary reads also expose issuance state to HQ:

- `POST /api/internal/sponsored-use/provenance` with `{issuanceId, cursor:"0"}` returns the complete claim census of one issuance (`provenance.ts:79-107`); each claim carries `sponsorId` from the manifest (`canonical.ts:121`, `provenance.ts:55-56`).
- `GET /api/internal/partner-stats?sponsor=<slug>` counts by `json_extract(comp_codes.notes, '$.sponsor_slug')` (`partner-stats/route.ts:73-76`).

### 4.1 What a console-issued plan must carry to be visible through that read

Facts:

- If the console issues through `executeVenueIssuance`, the receipt `venue-issuance:v1:<issuanceId>` and the canonical `comp_codes.notes` are written by the same code as today (`store.ts:30-33`), so the `read` operation works on a console-born issuance **with no change to the route, handler or store**.
- The manifest's `sponsorId` in Studio-born issuances is the shared `signal-entitlements` `sponsors.id` (`studio:store.ts:93`: `sponsorId: venue.id`, where `venue` is read from `stores.shared`), not Studio's local historical id. The composition test asserts usage lands on that id (`composition.test.cjs:180`: `stored.sponsorId === "shared-venue"`).
- Licence code ids in Studio are `"vlc-" + randomUUID().replaceAll("-", "")` and are the primary key of `license_codes` (`studio:store.ts:91,99`).

So each console-issued plan needs:

| Carried where | Value | Why |
|---|---|---|
| `manifest.sponsorId` | `organisations` HQ sponsor id = shared `sponsors.id` | attribution; provenance proofs return it |
| `manifest.sponsorSlug`, `sponsorName` | HQ's slug and name for that sponsor | redemption resolves the sponsor from `sponsor_slug` in notes (`src/server/db/comp-redemption.ts:24-31,58`); `partner-stats` counts by slug |
| `manifest.environment` | the App's `VENUE_ISSUANCE_ENVIRONMENT` | `store.ts:19` refuses otherwise |
| `manifest.eligibility` | `{kind, reference, startsAt, endsAt}` supplied by HQ, with `startsAt <= issuedAt < endsAt` | `parseManifest` refuses otherwise (`protocol.ts:58-61`) |
| `manifest.codes[].licenseCodeId` | `vlc-<32 hex>`, minted by the App | the id HQ reads by |
| `organisation_plans.issuance_id`, `licence_code_id` | same values | lets the App enumerate a venue's issuances for HQ |

And HQ needs to **learn** `issuanceId` and the manifest (or at least its hash) for issuances it did not author. Nothing existing provides that. That is the job of `venue-directory` `read` (section 7.3).

Gaps on the Studio side, stated as facts about the code read:

- `studio:src/lib/venue-fulfilment/canonical.ts:34-56` (`readVerifiedVenueIssuance`) returns `null` unless a `venue_fulfilment_requests` row and a `license_codes` row with `batchId === issuanceId` exist. A console-born issuance has neither.
- `studio:runtime-state.ts:11-13` throws `unavailable` in the same case.
- ADR-009 "Consequences" already says HQ "gains a second source and must read it".

---

## 5. Tests that exist, and how they run

| Test | Covers | Run by |
|---|---|---|
| `src/server/venue-issuance/store.test.ts` (8 tests) | signed handler end to end against a real file database: replay-stable issue, purpose/key/path/timestamp/body/flag all precede writes (`:60-74`), rollback, legacy-code refusal, claim, concurrent withdraw and claim, readback integrity | `pnpm test:venue-issuance` |
| `src/server/venue-issuance/canonical.test.ts` | `readCanonicalVenueClaim` | same |
| `src/server/venue-issuance/erasure.test.ts` | not read | same |
| `src/lib/sponsored-use/service-auth.test.ts` | one mutation per signed element: body, path, epoch, time, secret, shared-secret, method (`:12-26`); streamed body bound; signer refuses foreign path and query (`:28-35`) | `pnpm test:sponsored-use` |
| `src/server/sponsored-use/provenance.test.cjs` | provenance handler, including foreign purpose 401 and store failure 503 (`:78-84`) | `pnpm test:sponsored-use` |
| `src/server/venue-issuance/composition.test.cjs` | paired App + Studio rehearsal in one process; loads the real route modules and wires Studio's transport `fetcher` straight to the App's `POST` (`:42-50`) | `pnpm test:venue-rehearsal --studio-root <path>` |
| `src/lib/venue-console/flags.test.ts` | structural pins (below) | `pnpm test:venue-console` |
| `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs` | source-reading boundary test for a bearer route | stage in `scripts/app-test-stages.json:71-76` |
| `src/server/sponsor-report/proxy.test.ts` | assertion minting, disabled flags, origin and size bounds | stage at `scripts/app-test-stages.json:430-438` |
| `src/server/release/*-attestation.test.ts` | not read | stage at `scripts/app-test-stages.json:147` (production one) |

Commands (`package.json:79-83`):

```
"test:venue-issuance": "node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-issuance/canonical.test.ts src/server/venue-issuance/store.test.ts src/server/venue-issuance/erasure.test.ts",
"test:venue-console": "node --import tsx --import ./src/test/register-server-only.mjs --test src/lib/venue-console/model.test.ts src/lib/venue-console/flags.test.ts src/lib/venue-console/review-fixture.test.ts",
"test:sponsored-use": "node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/sponsored-use/service-auth.test.ts src/server/sponsored-use/action.test.cjs src/server/sponsored-use/provenance.test.cjs",
"test:venue-rehearsal": "node scripts/sponsored-use/run-venue-rehearsal.mjs",
```

- `pnpm test` is `node scripts/run-app-tests.mjs` (`package.json:57`), which runs the ordered stage list in `scripts/app-test-stages.json`; the venue stages are at `:336-347`. A new `test:venue-directory` script must be added to that list to run in CI.
- CI runs the paired rehearsal against a **pinned** Studio revision: `.github/workflows/verify.yml:50-56` checks out the Studio repository at `4ed9be64be4f351c5a3e7aa2b396e92d9be570bf`, sets `STUDIO_REPO_PATH` (`:67-68`) and runs `pnpm test:venue-rehearsal --studio-root studio-parity` (`:70-73`).
- `scripts/sponsored-use/run-venue-rehearsal.mjs:11-13` passes an explicit env allowlist (no inherited secrets).

Test idioms to copy:

```ts
// store.test.ts:23,41-44
const auth: IssuanceAuth = { secret: "fixture-issuance-key-".repeat(3), usageSecret: "fixture-usage-key-".repeat(3), keyEpoch: "fixture-1" };
function request(command: IssuanceCommand, key=auth, path=VENUE_ISSUANCE_PATH, at=now) {
  const body=JSON.stringify(command);
  return new Request("http://localhost"+path,{method:"POST",headers:signIssuanceRequest(body,key,at),body});
}
```

- Database: `freshFileDb()` from `src/server/db/memory-test-db.ts:75-101` (applies every `drizzle/NNNN_*.sql` from `0014_` up, foreign keys off, returns `{client, db, cleanup}`). So migration `0048` is picked up by tests automatically once the file exists.
- Service injected directly: `{database: f.db, auth, environment: "internal_test" as const, enabled: true, now: () => now}` (`store.test.ts:47`).
- "Refused before any write" is asserted by counting rows afterwards (`store.test.ts:72`).
- "No bearer in the response" is asserted with `JSON.stringify(first).includes(code) === false` (`:51`).
- Fault injection uses a SQLite trigger (`:78`).

Structural pins already in force (`src/lib/venue-console/flags.test.ts`):

- `:47-66`: no non-test `.ts` file in `src/server/venue-issuance/`, nor `src/lib/venue-issuance/{protocol,service-auth}.ts`, nor the issuance `route.ts`, nor the redemption sources, may contain the string `VENUE_CONSOLE_ENABLED` or match `/venue-console/`.
- `:69-78`: issuance `route.ts`, `handler.ts`, `store.ts` must not reach for a session.

**Do not put `venue-directory` files inside `src/server/venue-issuance/` or `src/lib/venue-issuance/`**: they would be swept into the first pin and fail the moment they import `@/lib/venue-console/model`.

`scripts/check-route-manifest.mjs:13-16` is removal-only ("new routes added by later phases are NOT an error"), so a new route directory needs no manifest change.

---

## 6. The Studio caller, for the paired half

```ts
// studio:src/lib/venue-fulfilment/transport.ts:17-43 (abridged)
export function createVenueRuntime(input: { origin: string; auth: IssuanceAuth; allowLocalTest?: boolean; fetcher?: typeof fetch; now?: () => number; }): VenueRuntime {
  const url = new URL(input.origin);
  const local = input.allowLocalTest && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((!local && url.protocol !== "https:") || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw new Error("Use the exact configured App origin.");
  return async (command, manifest) => {
    const body = JSON.stringify(command);
      const response = await (input.fetcher ?? fetch)(new URL(VENUE_ISSUANCE_PATH, url), {
        method: "POST", body, headers: signIssuanceRequest(body, input.auth, input.now?.() ?? Date.now()),
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
      });
      const payload = await boundedResponse(response);   // application/json only, same 24 576 bound
      if (response.status !== 200) { /* 409+already_claimed -> already_claimed; 409 -> conflict; else unavailable */ }
      return parseReadback(payload, manifest);
```

- Origin must be bare `https://host` (loopback `http` only when `allowLocalTest`, which `runtime-config.ts:7` sets only for `internal_test`).
- `redirect: "error"`, 10 s timeout, bounded JSON response.
- Response is re-validated against what the caller sent.
- The `fetcher` injection is how the paired test calls the App route in process.
- Studio's operator gate (`SIGNAL_HQ_OPERATORS` roster, `studio:store.ts:19-25`) sits in front of every call; the App never sees operator identity.

---

## 7. `venue-directory`: what to copy, what to parameterise, minimal shapes

ADR-009 section 3: "A new purpose-separated signed service in the App, `venue-directory`, with its own secret and key epoch and off by default, accepts: provision an organisation from an HQ sponsor and invite its first owner; set standing and the eligibility window; read."

### 7.1 File layout (**Recommend**)

| New file | Copy of | Notes |
|---|---|---|
| `src/lib/venue-directory/protocol.ts` | idioms from `src/lib/venue-issuance/protocol.ts` | pure; may import types and `parseManifest`/`parseReadback` from `@/lib/venue-issuance/protocol` (one direction only) |
| `src/lib/venue-directory/service-auth.ts` | `src/lib/venue-issuance/service-auth.ts` | see 7.2 |
| `src/server/venue-directory/handler.ts` | `src/server/venue-issuance/handler.ts` | see 7.5 |
| `src/server/venue-directory/store.ts` | conventions of `store.ts` | one immediate transaction per command |
| `src/app/api/internal/venue-directory/route.ts` | `src/app/api/internal/venue-issuance/route.ts` | env wiring only |
| `src/server/venue-directory/store.test.ts` | `store.test.ts` idioms | plus `test:venue-directory` in `package.json` and a stage in `scripts/app-test-stages.json` |

**Do not edit** `src/lib/venue-issuance/service-auth.ts`, `protocol.ts`, the issuance handler or route to make them generic. Reasons, all from the code: they are byte-identical pairs with Studio; ADR-009 section 2 says "The route and its handler do not change"; `flags.test.ts:47-78` pins their content.

### 7.2 `service-auth.ts`: copy, with exactly these substitutions

| In `venue-issuance/service-auth.ts` | Change to |
|---|---|
| `"venue-issuance.v1"` (`:10`) | `"venue-directory.v1"` |
| `VENUE_ISSUANCE_PATH` (`:2,10,22`) | `VENUE_DIRECTORY_PATH = "/api/internal/venue-directory"` |
| `x-venue-issuance-timestamp` / `-epoch` / `-signature` (`:16-18,23-25`) | `x-venue-directory-timestamp` / `-epoch` / `-signature` |
| `IssuanceAuth = { secret; keyEpoch; usageSecret? }` (`:4`) | `DirectoryAuth = { secret: string; keyEpoch: string; otherSecrets: ReadonlyArray<string \| undefined> }` |
| `secret !== usageSecret` (`:7`) | `!otherSecrets.some(other => other && other === secret)` |
| names `validIssuanceAuth`, `signIssuanceRequest`, `verifyIssuanceRequest` | `validDirectoryAuth`, `signDirectoryRequest`, `verifyDirectoryRequest` |
| `"Issuance service is not configured."` (`:14`) | `"Directory service is not configured."` |

Keep unchanged: SHA-256 body digest, six-line `\n` join and its order, `String(now)` timestamp, `/^\d{13}$/`, `Number.isSafeInteger`, `300_000`, single-epoch equality, `/^[a-f0-9]{64}$/`, `timingSafeEqual` on the digest buffer, `method === "POST"`, exact pathname, empty `url.search`, secret length `>= 32`, epoch `/^[A-Za-z0-9_-]{1,32}$/`.

`otherSecrets` at the route: `[VENUE_ISSUANCE_SECRET, SPONSOR_USAGE_SERVICE_SECRET, SPONSOR_REPORT_ASSERTION_SECRET]`. Equality is symmetric, so checking it here (the directory returns 503 when it shares a secret) achieves separation without touching the issuance validator.

### 7.3 Minimal request and response shapes (**Recommend**)

Environment variables, same idiom as `route.ts:9-16`:

| Var | Rule |
|---|---|
| `VENUE_DIRECTORY_ENABLED` | exactly `"true"` |
| `VENUE_DIRECTORY_SECRET` | >= 32 chars, different from the three secrets above |
| `VENUE_DIRECTORY_KEY_EPOCH` | `/^[A-Za-z0-9_-]{1,32}$/` |
| `VENUE_ISSUANCE_ENVIRONMENT` (reused) | `internal_test` or `production`; one environment truth, because the organisation's manifests are fenced by this same value at `store.ts:19` |

Constants: `VENUE_DIRECTORY_PATH = "/api/internal/venue-directory"`, `MAX_DIRECTORY_BODY_BYTES` (a new bound; provision and set-standing bodies are a few hundred bytes).

One path, one method, `operation`-discriminated, exact key sets (no optional keys; use `null`):

```ts
type Eligibility = IssuanceManifest["eligibility"];          // { kind; reference; startsAt; endsAt }  protocol.ts:17
type Standing = VenueStanding;                               // "pilot" | "active" | "payment_due" | "cancelled"  model.ts:72-73

export type DirectoryCommand =
  | { operation: "provision";
      environment: IssuanceEnvironment;
      sponsor: { sponsorId: string; sponsorSlug: string; sponsorName: string };   // same three regexes as parseManifest, protocol.ts:71-73
      revision: number;                                       // HQ-side monotonic integer, starts at 1
      standing: Standing;
      allowance: number | null;
      eligibility: Eligibility | null;
      owner: { email: string } }
  | { operation: "set_standing";
      sponsorId: string;
      revision: number;
      standing: Standing;
      allowance: number | null;
      eligibility: Eligibility | null }
  | { operation: "read";
      sponsorId: string;
      cursor: string | null };                                // null, or the last issuanceId of the previous page
```

One success shape for all three operations (as issuance returns one `IssuanceReadback` for all three, `handler.ts:27`):

```ts
export type DirectoryReadback = {
  version: 1;
  sponsorId: string;
  environment: IssuanceEnvironment;
  checkedAt: number;
  revision: number;
  standing: Standing;
  allowance: number | null;
  eligibility: Eligibility | null;
  owners: number;                                             // counts only: no address, no user id
  firstOwnerInvitation: "pending" | "accepted" | "expired";   // state only: never the token, never the address
  issuances: Array<{ manifest: IssuanceManifest; readback: IssuanceReadback }>;   // both existing types, verbatim
  nextCursor: string | null;
};
```

Why `issuances` reuses the two existing types:

- A manifest carries no bearer by protocol ("No bearer codes in manifests, readbacks or usage provenance", `protocol.ts:3-4`).
- Studio can validate with the parsers it already has: `parseManifest(x.manifest)` then `parseReadback(x.readback, manifest)`.
- With the manifest in hand HQ can also call the **unchanged** issuance `read` operation later (`manifestHash(manifest)` is computable, and `transport.ts:37` needs the manifest).
- Per-code state comes from the same `readback()` function (`canonical.ts:56`), so "the console and the service can never disagree about capacity" (ADR section 1) extends to HQ.
- Licence code id and state are exactly what ADR section 3 says HQ reads. **No label, wedding date, recipient address, redeeming user or project is in the shape.**

`provision` and `set_standing` return the same object with `issuances: []`, `nextCursor: null`.

Errors: reuse the issuance vocabulary and status mapping exactly (`unavailable` 503, `unauthorized` 401, `invalid` 400/413, `not_found` 404, `conflict` 409). `not_found` = no organisation for that `sponsorId`.

### 7.4 Idempotency rules each command needs (follows from 2.5)

| Command | Rule | Existing precedent |
|---|---|---|
| `provision` | Keyed by `sponsorId` (ADR: HQ sponsor id is unique on `organisations`). First call creates organisation, first-owner invitation and events in one transaction. A replay with the identical parsed command returns the current readback and sends nothing. A different command for an existing `sponsorId` is `conflict`. | receipt-and-hash compare, `store.ts:21-24` |
| `set_standing` | Absolute set, never a toggle. `revision` equal to stored and identical values: no-op, return readback. `revision` lower than stored, or equal with different values: `conflict`. Higher: apply and write `standing_changed`. | none for ordering; this is new, and needed because an older signed request can be replayed for 5 minutes |
| `read` | No capacity effect. | `store.ts:36-37,56` |

If a provision receipt is stored in `meta` (as issuance does), store a **hash** of the parsed command, not the command: the command contains the owner's address.

### 7.5 `handler.ts`: copy `handleVenueIssuance` and change five things

1. Service type: `{ database; auth: DirectoryAuth; environment; enabled; now? }`.
2. Bound: `MAX_DIRECTORY_BODY_BYTES`.
3. `verifyDirectoryRequest`.
4. `parseDirectoryCommand`.
5. `executeVenueDirectory(...)`, and the `catch` must map both the new error class and `VenueIssuanceError` (the `read` path calls `readManifest`/`readback`, which throw it).

Keep the check order of section 2.8, the `no-store` header, the `{error}` body, and the absence of logging. The comment at `handler.ts:29` applies with one addition: never log the owner's address.

### 7.6 Events the directory writes

From `src/lib/venue-console/model.ts`:

- `standing_changed` allows payload keys `from`, `to` (`:298`); values must match `/^[a-z_]{1,24}$/` (`:302`), which all four standings do.
- `staff_invited` allows `role` (`:294`).
- `hq_view` allows no payload keys (`:299`); `model.test.ts:148` pins that an `operator` key is dropped. The review fixture renders the actor as "Signal Studio support" (`review-fixture.ts:103`).
- Use `safeVenueEventPayload(kind, payload)` (`:309-319`).

### 7.7 Step list

1. Write `src/lib/venue-directory/protocol.ts`: path, body bound, `DirectoryCommand`, `DirectoryReadback`, error class, `parseDirectoryCommand`, `parseDirectoryReadback`, using the `object/string/timestamp` idioms and exact key lists.
2. Write `src/lib/venue-directory/service-auth.ts` per 7.2.
3. Write `src/server/venue-directory/store.ts`: `executeVenueDirectory(database, command, environment, now)`; re-parse the command first; one `{behavior:"immediate"}` transaction with a busy retry; environment fence on `provision`; resolve the organisation by `sponsorId` only.
4. For `read`: select the organisation's distinct `issuance_id`s from `organisation_plans` after the cursor, bounded page; for each, `readManifest(tx, issuanceId)` and `readback(tx, manifest, now)` from `@/server/venue-issuance/canonical`; refuse any manifest whose `sponsorId` differs from the organisation's.
5. Send the first-owner invitation email **after** the transaction commits, never inside it ("No provider runs inside a database transaction", `docs/SPONSORED_USE_DELIVERY.md:9`; `delivery.ts:49`).
6. Write `src/server/venue-directory/handler.ts` per 7.5.
7. Write `src/app/api/internal/venue-directory/route.ts`: `dynamic`, `runtime`, `POST` only, env wiring only. No proxy change is needed (`src/proxy.ts:180`).
8. Tests, in `src/server/venue-directory/store.test.ts`, mirroring `store.test.ts:60-74` and `service-auth.test.ts:12-26`: one mutation per signed element (body, path, query string, epoch, timestamp `now-300001`, method); a request signed with the issuance secret and with the usage secret: 401; directory secret equal to any other: 503; `enabled:false`: 503; row counts unchanged after every refusal; replayed provision creates one organisation and one invitation; stale-revision `set_standing` is `conflict`; another sponsor's id is `not_found`; response contains no address, token or code value.
9. Structural tests (copy the idiom at `flags.test.ts:69-78`): directory route, handler and store import nothing from authentication; no file under the console's server or UI directories imports `signDirectoryRequest` or `signIssuanceRequest` (ADR section 2: "the console never imports the request signer").
10. Add `"test:venue-directory"` to `package.json` in the shape of `:79`, and a `["pnpm","test:venue-directory"]` stage beside `scripts/app-test-stages.json:336-343`.
11. Studio half: paired `protocol.ts` and `service-auth.ts` copies, a transport like `transport.ts:17-43`, and env `VENUE_DIRECTORY_*` plus the App origin. Keep the pair byte-identical, as the existing pair is.
12. Document the three new env names (the existing ones are documented only in `docs/SPONSORED_USE_DELIVERY.md:17` and Studio's guide).

---

## 8. Risks

1. **Replay inside the 5-minute window.** No nonce exists (2.5). A recorded `set_standing: active` replayed after `cancelled` would reactivate a venue unless a monotonic `revision` is enforced.
2. **Console default versus service default.** `isVenueConsoleEnabled` is on outside production (`flags.ts:38`). If the directory's `enabled` were derived from it, the service would be on in preview and test deployments.
3. **Placing files under `venue-issuance/`** trips `flags.test.ts:47-66`.
4. **Editing the issuance `service-auth.ts` or `protocol.ts`** breaks byte-identity with Studio and the CI-pinned Studio revision (`verify.yml:55`) that the paired rehearsal loads.
5. **`readback()` is all-or-nothing.** One issuance with an integrity disagreement throws `conflict` (`canonical.ts:66,72,75,77`) and would fail a whole directory page. That matches the census rule at `provenance.ts:93-94`, but it means HQ support can be blocked by one bad row.
6. **Studio cannot yet interpret a console-born issuance.** `readVerifiedVenueIssuance` and `readVenueRuntimeState` require Studio-side rows (section 4.1). Until Studio reads the directory, HQ's issued count and code lookup do not include console plans.
7. **The owner's address is in a signed request body.** It must not reach logs, `meta` receipts, events (`organisation_events` "never holds an address", ADR section 1) or the response.
8. **`hq_view` volume.** If every signed `read` writes `hq_view`, an automated reconcile would fill a record the venue's owners can see.
9. **Venue-facing key pattern.** `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`) matches `code`, `fingerprint`, `token`. `DirectoryReadback` legitimately has `licenseCodeId` and `codeFingerprint`; it must never be reused as, or nested inside, a venue-facing response type.
10. **Paired CI.** A paired directory rehearsal added to `pnpm test` or `test:venue-rehearsal` needs a Studio revision that has the directory code; the pin at `verify.yml:55` would have to move in the same change.
11. **Licence code id collision** between an HQ-minted and an App-minted id is not checked anywhere in the App; the store checks only the code value (`store.ts:28-29`) and the issuance id (`:21`). Both sides use 128 random bits, so this is a note, not a defect.

---

## 9. Not answered by the code

1. Does the directory service also require `VENUE_CONSOLE_ENABLED`, or may HQ provision a venue while the console is off? ADR section 3 says only "off by default" with "its own secret and key epoch".
2. Does the directory get its own environment variable, or reuse `VENUE_ISSUANCE_ENVIRONMENT` (recommended in 7.3)?
3. Should `provision` return anything that lets an operator hand the invitation over manually, or is the App's email the only delivery? The ADR table says `organisation_invitations` never holds a plaintext token; the release gate holds real email separately.
4. Which signed reads count as an operator's support view (`hq_view`): every `read`, or only one flagged as support?
5. Who is the `actor` on `organisation_events` rows written by the directory (no App user exists for HQ)? Schema area, not read here.
6. Is `allowance` set by HQ through this service? The ADR lists it on `organisations` but names only "standing and the eligibility window" for the service.
7. How `eligibility.reference` is produced for a monthly-billed venue (ADR founder question; today it is the payment event id or a pilot reference, `studio:store.ts:69,77`).
8. Key rotation procedure for any HMAC epoch: none is written down in the App.
9. Whether Studio's usage ingest accepts a provenance proof for an issuance it did not allocate. The ingest route is not present in the Studio worktree that was read; `readVerifiedVenueIssuance` suggests it would not.
10. `src/server/venue-issuance/erasure.test.ts`, the two release attestation tests, `studio:src/test/venue-app-worker.ts` and Next's `proxy.md` were not read.
