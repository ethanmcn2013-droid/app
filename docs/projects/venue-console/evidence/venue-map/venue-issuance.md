# Venue issuance: protocol, store, route and tests

Map of one subsystem of the Signal Studio App, written for the venue console build (ADR-009, Option 1).

- **Checkout read:** the App's `feat-venue-console` checkout, branch `feat/venue-console`, HEAD `86971d49` (one commit on top of `origin/main` `9b14aa34`, the revision ADR-009 was verified against). Nothing in it was edited or run. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)
- **Studio side read for comparison:** the Studio `feat-january-venue-fulfilment` checkout (branch `feat/january-venue-fulfilment`, HEAD `1f77d0e0`). Its `src/lib/venue-fulfilment/{protocol,service-auth,store,secure-code,canonical,transport}.ts` are unchanged against `4ed9be64`, the Studio revision App CI pins (`.github/workflows/verify.yml:55`), checked with `git diff --quiet`.
- All paths below are relative to the App checkout unless they start with `studio:`.
- Installed versions that facts depend on: `next` 16.3.8, `drizzle-orm` 0.45.2, `@libsql/client` 0.17.3.

Contents

1. File inventory
2. Protocol (`src/lib/venue-issuance/protocol.ts`)
3. HMAC and replay (`src/lib/venue-issuance/service-auth.ts`)
4. Store (`src/server/venue-issuance/store.ts`)
5. Canonical readers (`src/server/venue-issuance/canonical.ts`)
6. Erasure (`src/server/venue-issuance/erasure.ts`)
7. Handler and route
8. Flags and environment
9. Who generates codes today
10. Term and duration
11. Tests, stages and structural pins
12. THE CENTRAL QUESTION: what in-process issuance must construct
13. The transaction problem (read this before designing the console service)
14. Step lists for the console
15. Conventions as practised
16. Risks
17. Not answered from the code

---

## 1. File inventory

| File | Lines | Role |
|---|---|---|
| `src/lib/venue-issuance/protocol.ts` | 114 | Types, constants, strict parsers, fingerprint and manifest hash. Byte-identical to `studio:src/lib/venue-fulfilment/protocol.ts` (verified with `diff`). |
| `src/lib/venue-issuance/service-auth.ts` | 30 | HMAC sign and verify. Byte-identical to Studio's copy. |
| `src/server/venue-issuance/store.ts` | 67 | `executeVenueIssuance`: the only writer of venue capacity. |
| `src/server/venue-issuance/canonical.ts` | 131 | Readers: manifest, code row, readback, erased-consumption receipt, canonical claim provenance. Also `canonicalVenueCodeNotes`. |
| `src/server/venue-issuance/erasure.ts` | 47 | `eraseEntitlementsInTransaction`: grant deletion that preserves consumed capacity. |
| `src/server/venue-issuance/handler.ts` | 36 | `handleVenueIssuance`: HTTP shell (flag, size, content type, HMAC, parse, execute, error mapping). |
| `src/app/api/internal/venue-issuance/route.ts` | 18 | `POST`: reads env, calls the handler with `db`. |
| `src/server/venue-issuance/store.test.ts` | 163 | 8 tests. |
| `src/server/venue-issuance/canonical.test.ts` | 60 | 4 tests. |
| `src/server/venue-issuance/erasure.test.ts` | 197 | 10 tests (2 parameterised pairs). |
| `src/server/venue-issuance/composition.test.cjs` | 272 | Paired App + Studio rehearsal, 3 plans. Not in `test:venue-issuance`. |
| `src/server/venue-issuance/fixture-worker.cjs` | 63 | Child-process fixture a Studio rehearsal drives over stdin/stdout. |

Outside the two directories but part of the subsystem:

| File | Why it matters |
|---|---|
| `src/lib/comp-code.ts` | `generateCompCode(prefix)`: the App's code generator. |
| `src/server/db/comp-redemption.ts` | `claimCompEntitlement`: the only grant writer; what `claimed` means. |
| `src/lib/venue-access-term.ts`, `src/server/db/couple-access-term.ts` | Term rule; where `durationDays` is honoured at redemption. |
| `src/server/sponsored-use/provenance.ts:82-83` | Existing example of calling `readManifest` + `readback` directly on a reader, outside `executeVenueIssuance`. |
| `src/server/account-erasure.ts:937, :987`, `src/server/projects/project-deletion-rows.ts:112` | The three call sites of `eraseEntitlementsInTransaction`. |
| `src/lib/venue-console/flags.ts`, `flags.test.ts` | Console switch and the two structural tests that constrain the issuance sources. |

Storage used (no dedicated tables; migration `0048` is free, the last file in `drizzle/` is `0047_conversation_chat_attachments.sql`):

- `comp_codes` (`src/server/db/schema.ts:950-961`): `code` PK, `tier`, `duration_days`, `quantity`, `redeemed` default 0, `notes`, `created_at`, `expires_at`. **No index on `notes`.**
- `meta` (`schema.ts:899-905`): `key` PK, `value`, `updated_at`. Holds three kinds of receipt, by key prefix.
- `entitlements` (`schema.ts:973-995`): the grant. Linked to a code only by `notes = "comp:" + code` and `source = "comp"`. The index on `entitlements.notes` was dropped on purpose (`schema.ts:989-993`, `drizzle/0009_tasks_milestone_index.sql:24`).

`meta` keys:

| Key | Builder | Value (exact JSON) |
|---|---|---|
| `venue-issuance:v1:<issuanceId>` | `issuanceReceiptKey` `protocol.ts:31` | `{"manifest":{...},"manifestHash":"<64 hex>"}`, exactly 2 keys (`canonical.ts:45`) |
| `venue-withdrawal:v1:<issuanceId>:<licenseCodeId>` | `withdrawalReceiptKey` `protocol.ts:32` | `{"version":1,"manifestHash":"...","withdrawnAt":<ms>}`, exactly 3 keys (`canonical.ts:71`) |
| `venue-consumed-erased:v1:<issuanceId>:<licenseCodeId>` | `erasedConsumptionKey` `canonical.ts:14-15` | `{"version":1,"manifestHash":"...","codeFingerprint":"...","reason":"grant_erasure"}`, exactly 4 keys (`canonical.ts:27`) |

---

## 2. Protocol (`src/lib/venue-issuance/protocol.ts`)

### Exports, exact

```ts
export const VENUE_ISSUANCE_PATH = "/api/internal/venue-issuance";      // :5
export const MAX_VENUE_CODES = 25;                                       // :6
export const MAX_ISSUANCE_BODY_BYTES = 24_576;                           // :7
export type IssuanceEnvironment = "internal_test" | "production";        // :8
export type IssuanceManifest = {                                         // :9-21
  version: 1;
  issuanceId: string;
  sponsorId: string;
  sponsorSlug: string;
  sponsorName: string;
  environment: IssuanceEnvironment;
  issuedAt: number;
  eligibility: { kind: "standard" | "founding" | "pilot"; reference: string; startsAt: number; endsAt: number };
  tier: "wedding";
  durationDays: 548;
  codes: Array<{ licenseCodeId: string; codeFingerprint: string }>;
};
export type IssuanceCommand =                                            // :22-25
  | { operation: "issue"; manifest: IssuanceManifest; codes: Array<{ licenseCodeId: string; code: string }> }
  | { operation: "read"; issuanceId: string; manifestHash: string }
  | { operation: "withdraw"; issuanceId: string; manifestHash: string; licenseCodeId: string };
export type CodeReadback = { licenseCodeId: string; codeFingerprint: string; state: "available" | "claimed" | "withdrawn" }; // :26
export type IssuanceReadback = { version: 1; issuanceId: string; manifestHash: string; checkedAt: number; codes: CodeReadback[] }; // :27
export class VenueIssuanceError extends Error {                          // :28-30
  constructor(public readonly code: "invalid" | "conflict" | "not_found" | "already_claimed" | "unavailable") { super(code); }
}
export const issuanceReceiptKey = (id: string) => "venue-issuance:v1:" + id;                                   // :31
export const withdrawalReceiptKey = (id: string, codeId: string) => "venue-withdrawal:v1:" + id + ":" + codeId; // :32
export const venueCodeFingerprint = (code: string) => createHash("sha256").update("venue-code:v1:" + code).digest("hex"); // :33
export const manifestHash = (manifest: IssuanceManifest) => createHash("sha256").update(JSON.stringify(parseManifest(manifest))).digest("hex"); // :34
export function parseManifest(value: unknown): IssuanceManifest          // :54-79
export function parseIssuanceCommand(value: unknown): IssuanceCommand    // :80-101
export function parseReadback(value: unknown, manifest: IssuanceManifest): IssuanceReadback // :102-114
```

`VenueIssuanceError.message` equals its `code`, which is why tests match with `/conflict/` and `/already_claimed/`.

### Field rules enforced by `parseManifest` (`:54-79`)

Every object is checked for an **exact key set**: no missing key and no extra key (`object()` at `:37-42`). An extra property anywhere makes the whole value `invalid`.

| Field | Rule | Line |
|---|---|---|
| `version` | `=== 1` | 56 |
| `tier` | `=== "wedding"` | 56 |
| `durationDays` | `=== 548` (literal, also in the type) | 19, 56, 77 |
| `environment` | `"internal_test"` or `"production"` | 57 |
| `issuanceId` | `/^vi-[a-f0-9]{32}$/` | 51, 70 |
| `sponsorId` | `/^[A-Za-z0-9_-]{1,96}$/` | 71 |
| `sponsorSlug` | `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, max 48 chars | 72 |
| `sponsorName` | 1 to 160 chars, no control characters (`/^[^\u0000-\u001f\u007f]{1,160}$/`) | 73 |
| `issuedAt`, `eligibility.startsAt`, `eligibility.endsAt` | safe integer, `> 0`, `<= 8_000_000_000_000_000` (epoch milliseconds in practice) | 47-50, 60 |
| window | `startsAt <= issuedAt < endsAt`, otherwise `invalid` | 61 |
| `eligibility.kind` | `standard`, `founding` or `pilot` | 59 |
| `eligibility.reference` | `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/` (3 to 160 chars) | 76 |
| `codes` | array, length 1 to 25 | 62 |
| `codes[i].licenseCodeId` | `/^vlc-[a-f0-9]{32}$/`, unique within the manifest | 52, 65, 67 |
| `codes[i].codeFingerprint` | `/^[a-f0-9]{64}$/`, unique within the manifest | 53, 65, 68 |

`parseManifest` returns a freshly built object with a **fixed key order** (`:69-78`), and `manifestHash` hashes `JSON.stringify` of that. So the hash does not depend on the key order of the input, only on values and the order of `codes`.

### `parseIssuanceCommand` (`:80-101`)

- `issue`: exact keys `operation, manifest, codes`. `codes.length` must equal `manifest.codes.length`. For each index `i`: `codes[i]` has exact keys `licenseCodeId, code`; `code` must match

  ```
  /^VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/
  ```

  and **positionally** `codes[i].licenseCodeId === manifest.codes[i].licenseCodeId` and `venueCodeFingerprint(codes[i].code) === manifest.codes[i].codeFingerprint` (`:90`). The prefix is fixed: only `VENUE-` codes can be issued through this protocol.
- `read`: exact keys `operation, issuanceId, manifestHash`.
- `withdraw`: exact keys `operation, issuanceId, manifestHash, licenseCodeId`.
- Anything else: `invalid`.

### Where the bearer code may appear

The header comment (`:3-4`): "No bearer codes in manifests, readbacks or usage provenance. Only the issue envelope carries them." The manifest and every readback carry `licenseCodeId` and `codeFingerprint` only. The fingerprint is `sha256("venue-code:v1:" + code)`. ADR-009 additionally forbids the fingerprint in `organisation_plans` and `organisation_events`.

### Manifest term and duration fields (asked explicitly)

A manifest carries exactly four time or term fields and nothing else:

1. `issuedAt` (ms): when the batch was allocated.
2. `eligibility.startsAt` and `eligibility.endsAt` (ms): the sponsor's commercial window. Its only enforcement in the App is `startsAt <= issuedAt < endsAt` at parse time. It is **not** checked at redemption and does not expire codes. `canonical.test.ts:24` is titled "canonical read returns exact actor/project/access interval, independent of later venue lapse".
3. `durationDays: 548`: the couple's access floor, fixed by literal type and by validation.

There is no expiry-of-code field. A code issued by this path has `comp_codes.expires_at = NULL` (`store.ts:31`) until it is withdrawn, when it becomes epoch 0 (`store.ts:49`). `readback` treats any other `expires_at` as `conflict` (`canonical.ts:75-77`).

---

## 3. HMAC and replay (`src/lib/venue-issuance/service-auth.ts`)

```ts
export type IssuanceAuth = { secret: string; keyEpoch: string; usageSecret?: string };          // :4
export function validIssuanceAuth(config: IssuanceAuth): boolean                                // :5-8
export function signIssuanceRequest(body: string, config: IssuanceAuth, now = Date.now()): Record<string, string> // :13-19
export function verifyIssuanceRequest(request: Request, body: string, config: IssuanceAuth, now = Date.now()): boolean // :20-30
```

- `validIssuanceAuth`: `secret.length >= 32`, `keyEpoch` matches `/^[A-Za-z0-9_-]{1,32}$/`, and if `usageSecret` is set it must differ from `secret` (purpose separation from the sponsored-use service).
- Signed bytes (`:9-12`), joined with `\n`:

  ```
  venue-issuance.v1
  POST
  /api/internal/venue-issuance
  <timestamp>
  <keyEpoch>
  <sha256 hex of the exact body string>
  ```

- Headers: `content-type: application/json`, `x-venue-issuance-timestamp`, `x-venue-issuance-epoch`, `x-venue-issuance-signature` (HMAC-SHA256 hex).
- Verify (`:20-30`) rejects unless: auth config valid; method `POST`; `url.pathname === VENUE_ISSUANCE_PATH`; **no query string** (`url.search` empty); timestamp is exactly 13 digits; `|now - timestamp| <= 300_000` ms; `epoch === config.keyEpoch`; signature is 64 hex; `timingSafeEqual` of the recomputed HMAC.

**Replay protection is a five-minute timestamp window plus idempotent operations. There is no nonce or seen-request store.** A captured request can be replayed within the window, and the store makes that harmless: an identical `issue` returns the same readback and writes nothing (`store.test.ts:45-59`), `withdraw` is idempotent through its receipt, `read` is a read.

`signIssuanceRequest` lives in the App too. It is imported only by tests (`store.test.ts:12`, `erasure.test.ts:10`, `composition.test.cjs:45`). ADR-009 section 2 says a structural test pins that the console never imports it. **That test does not exist yet** (see section 11).

---

## 4. Store (`src/server/venue-issuance/store.ts`)

One exported function, plus a re-exported type:

```ts
export type { VenueIssuanceDb } from "./canonical";                                               // :8
export async function executeVenueIssuance(
  database: VenueIssuanceDb,          // LibSQLDatabase<typeof schema>  (canonical.ts:11)
  raw: IssuanceCommand,
  environment: IssuanceEnvironment,
  now = Date.now(),
): Promise<IssuanceReadback>                                                                      // :13
```

There is no separate `issue`, `read` or `withdraw` export. All three operations go through `executeVenueIssuance`, selected by `raw.operation`.

### Common shape

1. `parseIssuanceCommand(raw)` again (`:14`). The handler has already parsed; the store does not trust its caller. An in-process caller gets the same validation for free and must pass an exact-shape command.
2. `retryBusy(() => database.transaction(async tx => { ... }, { behavior: "immediate" }))` (`:15`, `:57`).
3. Ends with `return readback(tx, manifest, now)` (`:56`): **every operation, including `issue` and `withdraw`, returns the whole issuance's readback computed inside the same transaction.**

`retryBusy` (`:59-67`): up to 5 retries on `SQLITE_BUSY` (on the error or its `cause`), backing off `25 * 2^attempt` ms. Anything else is rethrown raw (a libSQL error, not a `VenueIssuanceError`).

Transaction mode, verified in the installed packages rather than assumed: drizzle 0.45.2's libSQL session ignores the config argument (`node_modules/drizzle-orm/libsql/session.js:60-61`: `async transaction(transaction, _config) { const libsqlTx = await this.client.transaction(); ...`). The write lock comes from `@libsql/client`, whose default mode is `"write"` (`node_modules/@libsql/client/lib-esm/sqlite3.js:154`), which maps to `BEGIN IMMEDIATE` (`@libsql/core` `util.js`, `transactionModeToBegin`). So the transaction is immediate, but because of the client default, not because of `{ behavior: "immediate" }`. I read the local-file client only; the remote (Turso) client's default was not read.

### `issue` (`:17-34`)

```ts
manifest = command.manifest;
if (manifest.environment !== environment || manifest.issuedAt > now) return fail("invalid");   // :19
const key = issuanceReceiptKey(manifest.issuanceId);
const [existing] = await tx.select().from(meta).where(eq(meta.key, key));
if (existing) {
  const prior = await readManifest(tx, manifest.issuanceId);
  if (manifestHash(prior) !== manifestHash(manifest)) return fail("conflict");                 // :24
} else {
  for (...) {
    const [collision] = await tx.select({ code: compCodes.code }).from(compCodes).where(eq(compCodes.code, code.code));
    if (collision) return fail("conflict"); // Never adopt a historical code by hashing it.      // :29
    await tx.insert(compCodes).values({ code: code.code, tier: "wedding", durationDays: 548,
      quantity: 1, redeemed: 0, notes: canonicalVenueCodeNotes(manifest, manifest.codes[i]), expiresAt: null });
  }
  await tx.insert(meta).values({ key, value: JSON.stringify({ manifest, manifestHash: manifestHash(manifest) }) }); // :33
}
```

Behaviour:

- **Idempotency key is `manifest.issuanceId`.** There is no separate request key in this subsystem. A second `issue` with the same id and an identical manifest writes nothing and returns the current readback. Same id with any difference in the manifest (including different codes, since fingerprints are in the manifest) is `conflict`. It never mints a second set.
- Environment mismatch or an `issuedAt` in the future is `invalid`.
- Any code value that already exists in `comp_codes` aborts the whole batch with `conflict` (`store.test.ts:89-96`).
- All codes and the manifest receipt commit together or not at all (`store.test.ts:75-88` injects a failure after the first code and asserts zero rows, then an identical retry completes).
- Each code row: one use (`quantity: 1`), `tier: "wedding"`, `durationDays: 548`, `expiresAt: null`, and `notes` set to the canonical JSON (section 5).

### `read` (`:35-37`, then `:56`)

`readManifest(tx, issuanceId)`; `conflict` if `manifest.environment !== environment` or `manifestHash(manifest) !== command.manifestHash`; then readback. `not_found` if no receipt.

A `read` through `executeVenueIssuance` still opens a write (`BEGIN IMMEDIATE`) transaction. For list pages prefer `readManifest` + `readback` on a plain reader (section 5, and `sponsored-use/provenance.ts:82-83` does exactly that).

### `withdraw` (`:38-54`)

```ts
const expected = manifest.codes.find(code => code.licenseCodeId === command.licenseCodeId);
if (!expected) return fail("not_found");
const row = await readCode(tx, manifest, expected);
const grants = await tx.select({ id: entitlements.id }).from(entitlements)
  .where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + row.code)));
if (row.redeemed !== 0 || grants.length) return fail("already_claimed");                        // :44
const key = withdrawalReceiptKey(manifest.issuanceId, expected.licenseCodeId);
const [prior] = await tx.select().from(meta).where(eq(meta.key, key));
if (!prior) {
  if (row.expiresAt !== null) return fail("conflict");                                          // :48
  const changed = await tx.update(compCodes).set({ expiresAt: new Date(0) })
    .where(and(eq(compCodes.code, row.code), eq(compCodes.redeemed, 0))).returning({ code: compCodes.code });
  if (changed.length !== 1) return fail("already_claimed");
  await tx.insert(meta).values({ key, value: JSON.stringify({ version: 1, manifestHash: command.manifestHash, withdrawnAt: now }) });
}
```

- A claimed code can never be withdrawn: `already_claimed`. This includes a code whose grant was later erased (`redeemed` stays 1; `erasure.test.ts:88-90`).
- Withdrawal is `comp_codes.expires_at = epoch 0` plus a receipt. Redemption then answers `expired` (`comp-redemption.ts:49`; `store.test.ts:138-146`).
- Idempotent: a second withdraw finds the receipt, changes nothing, returns the readback with `withdrawn`.
- Withdrawal and a concurrent claim serialise; exactly one wins (`store.test.ts:115-137`, two real connections on a file database).
- There is no un-withdraw.
- A replay of the original `issue` after a withdrawal returns `withdrawn` for that code and does not resurrect it (`store.test.ts:143`).

### Error codes a caller sees

| `VenueIssuanceError.code` | Raised when |
|---|---|
| `invalid` | Shape or pattern failure; environment mismatch on issue; `issuedAt > now`; window violation; more than 25 or zero codes. |
| `conflict` | Same issuance id, different manifest; code value already exists; manifest hash or environment mismatch on read/withdraw; any integrity disagreement found by `readManifest`, `readCode` or `readback` (malformed receipt, counter and grant count disagree, unexpected `expires_at`). |
| `not_found` | No manifest receipt for the issuance id; `licenseCodeId` not in the manifest. |
| `already_claimed` | Withdraw of a redeemed code. |
| `unavailable` | Thrown by `readCanonicalVenueClaim` on store failure; never by `executeVenueIssuance` itself. |

Non-`VenueIssuanceError` exceptions (libSQL errors) can also escape `executeVenueIssuance`. The handler maps those to 503 `unavailable` and deliberately never logs them: "Never return/log raw libSQL errors, request bodies, codes or their hashes." (`handler.ts:29`). An in-process caller must do the same, because a libSQL error can carry the bearer code in its SQL parameters (the same warning is at `src/server/actions/comp.ts:181-182`).

---

## 5. Canonical readers (`src/server/venue-issuance/canonical.ts`)

```ts
export type VenueIssuanceDb = LibSQLDatabase<typeof schema>;                                      // :11
type Reader = Pick<VenueIssuanceDb, "select">;                                                    // :12 (not exported)
export const erasedConsumptionKey = (issuanceId: string, codeId: string) => string                // :14-15
export function erasedConsumptionReceipt(manifest, code)                                          // :16-18
export async function readErasedConsumption(reader: Reader, manifest, code): Promise<boolean>     // :21-32
export function canonicalVenueCodeNotes(manifest: IssuanceManifest, code: IssuanceManifest["codes"][number]): string // :33-38
export async function readManifest(reader: Reader, issuanceId: string): Promise<IssuanceManifest> // :39-48
export async function readCode(reader: Reader, manifest, expected)                                // :49-55  returns the full comp_codes row
export async function readback(reader: Reader, manifest: IssuanceManifest, now: number): Promise<IssuanceReadback> // :56-83
export type CanonicalVenueClaim = { ... }                                                         // :84-89
export async function readCanonicalVenueClaim(reader: Reader, input: { entitlementId: string }): Promise<CanonicalVenueClaim | null> // :93-131
```

All readers take `Pick<db, "select">`, so they accept the top-level `db` **or** a transaction.

### `canonicalVenueCodeNotes` (`:33-38`): the join between a manifest and a code row

```ts
JSON.stringify({ sponsor_slug: manifest.sponsorSlug, sponsor_name: manifest.sponsorName,
  source_type: "venue_edition", studio_tier: "wedding", studio_duration_days: 548,
  venue_issuance: { version: 1, issuanceId: manifest.issuanceId, sponsorId: manifest.sponsorId,
    licenseCodeId: code.licenseCodeId, codeFingerprint: code.codeFingerprint } })
```

This string is written to `comp_codes.notes` at issue. Three other parts of the App read it:

- `readCode` finds the code row by **exact string equality on `notes`** (`:50`). There is no column for issuance id or licence code id.
- Redemption treats the code as a Venue Edition code when `source_type === "venue_edition"` and both `sponsor_slug` and `sponsor_name` are non-empty (`comp-redemption.ts:24-31`, `couple-access-term.ts:40-55`). That switches on the wedding-date term rule, the `manageProject` requirement (`comp-redemption.ts:62`) and the wedding template (`:76-80`).
- The couple's welcome card shows `sponsor_name` from this JSON (`src/server/db/venue-welcome.ts:88-99`, `:157-185`).

Consequence: `sponsorSlug` and `sponsorName` in a manifest are what the couple sees and are frozen at issue.

### `readManifest` (`:39-48`)

Reads `meta[venue-issuance:v1:<id>]`. `not_found` if absent. `conflict` if the JSON does not parse, does not have exactly 2 keys, the stored hash differs from the recomputed hash, or the embedded id differs.

### `readCode` (`:49-55`)

`select * from comp_codes where notes = canonicalVenueCodeNotes(manifest, expected)`. `conflict` unless exactly one row with `tier "wedding"`, `durationDays 548`, `quantity 1`, `redeemed` 0 or 1, and `venueCodeFingerprint(row.code) === expected.codeFingerprint`. **Returns the row, including `row.code`.** This is the existing way to get from `(issuanceId, licenseCodeId)` to the bearer code, which the console's "copy or print" action needs.

### `readback` (`:56-83`): the per-code states

For each code in manifest order, 4 queries: `readCode`; grants (`entitlements` where `source = "comp"` and `notes = "comp:" + code`); erased-consumption receipt; withdrawal receipt. Then:

```ts
codes.push({ ...expected, state: withdrawal ? "withdrawn" : row.redeemed === 1 ? "claimed" : "available" }); // :80
```

| State | Meaning | Conditions that must hold, else `conflict` |
|---|---|---|
| `available` | Not redeemed, not withdrawn. | `redeemed = 0`, no grant rows, `expires_at IS NULL`. |
| `claimed` | Capacity consumed. "including a subsequently erased claim" (`:78`). | `redeemed = 1`, and either exactly one grant row, or zero grant rows plus a valid erased-consumption receipt. `expires_at IS NULL`. |
| `withdrawn` | Withdrawn before use. | Valid withdrawal receipt (`manifestHash` matches, `manifest.issuedAt <= withdrawnAt <= now`), `redeemed = 0`, `expires_at` is epoch 0. |

Notes for a consumer:

- Readback is **per issuance, all or nothing**. One inconsistent code row makes the whole issuance throw `conflict`.
- `withdrawnAt > now` is `conflict` (`:72`), so pass a real current `now`.
- A readback contains **no timestamps other than `checkedAt`**. It does not say when a code was claimed or withdrawn. `withdrawnAt` exists in the withdrawal receipt in `meta` but is not surfaced. The claim time exists only on the grant row (`entitlements.started_at`) and disappears on erasure.
- `claimed` does not prove a current grant. The comment at `:78-79`: "Only readCanonicalVenueClaim can establish a current grant's provenance."
- The grants query carries an `isolation-ok:` waiver (`:60-62`) because `entitlements` is a tenant-governed table read without a tenant predicate.

### `readCanonicalVenueClaim` (`:93-131`)

Input: an entitlement id. Returns `null` for anything that is not a live, unique, unwithdrawn, unerased venue grant; throws `VenueIssuanceError("unavailable")` only when the store itself fails ("Absence is permanent rejection; a failed store must remain retryable." `:128`). The result contains `userId` and `workspaceId`, so it is **not** something a venue-facing read may return. Used by `src/server/sponsored-use/capture.ts:9`, `src/server/sponsored-use/erasure.ts:6` and `src/app/api/internal/sponsored-use/provenance/route.ts:2`.

It also carries `eligibilityKind`, `eligibilityStartsAt`, `eligibilityEndsAt` from the manifest (`:121-123`). That is the only place in the App that reads the eligibility window after issue.

---

## 6. Erasure (`src/server/venue-issuance/erasure.ts`)

```ts
type Transaction = Pick<VenueIssuanceDb, "select" | "insert" | "delete">;                         // :9
export async function eraseEntitlementsInTransaction(transaction: Transaction, scope: SQL): Promise<void> // :14-47
```

What it does: it is the function account erasure and project deletion use to **delete entitlement rows** while keeping the venue capacity ledger truthful. "Must run inside the caller's writer transaction. Preserve only canonical consumed capacity while removing the exact grants; never reconstruct a receipt for a previously missing grant or adopt historical weak codes." (`:11-13`)

Steps:

1. Select the entitlements matching `scope` (the caller's exact `userId` or `workspaceId` predicate).
2. For each grant with `source = "comp"` and `notes` starting `comp:`: load the `comp_codes` row. If its notes are not JSON or have no `venue_issuance` binding, skip (legacy codes: "Legacy codes have no canonical issuance authority." `:25`).
3. For a bound code: `readManifest`, find the manifest entry, `readCode`, count all grants for this code across all tenants, read the withdrawal receipt. Throw `conflict` unless the code is redeemed exactly once, by exactly this grant, not withdrawn, tier `wedding`, and has no erased receipt yet (`:38-40`).
4. Insert `meta[venue-consumed-erased:v1:<issuanceId>:<licenseCodeId>] = {"version":1,"manifestHash":...,"codeFingerprint":...,"reason":"grant_erasure"}`.
5. `delete from entitlements where <scope>` (`:46`).

Result: after a couple erases their account or deletes their project, the code still reads `claimed`, cannot be claimed again, cannot be withdrawn (`already_claimed`), and the receipt holds no user, project, grant id or code (`erasure.test.ts:72-76`). Receipt and deletion roll back together (`erasure.test.ts:123-136`, `:138-149`).

Callers (all three):

- `src/server/account-erasure.ts:937`: `database.transaction((tx) => eraseEntitlementsInTransaction(tx, eq(entitlements.workspaceId, wsId)))`
- `src/server/account-erasure.ts:987`: `database.transaction((tx) => eraseEntitlementsInTransaction(tx, eq(entitlements.userId, userId)))`
- `src/server/projects/project-deletion-rows.ts:112`: `await eraseEntitlementsInTransaction(transaction, eq(entitlements.workspaceId, workspaceId));`

It does **not** touch manifests, code rows, or anything about a venue. It knows nothing about organisations. ADR-009's "an erased staff member's entries stay and read 'a former member'" is new work in `account-erasure.ts`, separate from this function. The one console consequence here: once a couple's grant is erased, the only remaining fact is `claimed`; the day they started can no longer be derived from `entitlements`.

---

## 7. Handler and route

### `src/server/venue-issuance/handler.ts`

```ts
export type VenueIssuanceService = { database: VenueIssuanceDb; auth: IssuanceAuth; environment: IssuanceEnvironment; enabled: boolean; now?: () => number }; // :5
export async function handleVenueIssuance(request: Request, service: VenueIssuanceService): Promise<Response> // :7-36
```

Order of checks, each before any write:

1. `!service.enabled || !validIssuanceAuth(service.auth)` gives `503 {"error":"unavailable"}` (`:8`).
2. `content-length` over 24,576 gives `413 {"error":"invalid"}` (`:10-11`).
3. Content type must be `application/json` (parameters allowed), else 400 (`:12`).
4. Body is streamed and capped at 24,576 bytes even without `content-length` (`:13-22`), decoded as fatal UTF-8.
5. `verifyIssuanceRequest` over the exact body string, else `401 {"error":"unauthorized"}` (`:25`). **HMAC is verified before JSON is parsed.**
6. `parseIssuanceCommand(JSON.parse(body))`, then `executeVenueIssuance(service.database, command, service.environment, now)` with the same `now` used for verification (`:24-27`).

Response: `Response.json(body, { status, headers: { "cache-control": "no-store" } })` (`:6`).

Error mapping (`:30-34`): `invalid` 400; `not_found` 404; `unavailable` 503; `conflict` and `already_claimed` 409; `SyntaxError` or `TypeError` 400; anything else 503 `unavailable`.

### `src/app/api/internal/venue-issuance/route.ts`

```ts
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

Framework notes, read from the installed docs:

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/02-route-segment-config/index.md`: in v16 `dynamic` is removed only "when Cache Components is enabled". `next.config.ts` in this checkout has no `cacheComponents` key, so `export const dynamic = "force-dynamic"` is still honoured here. `runtime` defaults to `'nodejs'`.
- `src/proxy.ts:180` lists `"/api/internal/(.*)"` as a public route (no Clerk protection), with the comment "Not Clerk-protected because the calling service has no Clerk session." The route's only guard is the HMAC. Any new signed service placed under `/api/internal/` (for example `venue-directory`) inherits that: it is reachable without a session and must authenticate itself.

---

## 8. Flags and environment

| Variable | Read at | Effect |
|---|---|---|
| `VENUE_ISSUANCE_ENABLED` | `route.ts:12`, `src/lib/venue-console/flags.ts:64` | Must be exactly the string `"true"`. Not `1`, not `on`. |
| `VENUE_ISSUANCE_ENVIRONMENT` | `route.ts:9, :13-14`, `flags.ts:61, :65` | Must be `internal_test` or `production`, else the service is disabled. Also selects the `environment` argument. |
| `VENUE_ISSUANCE_SECRET` | `route.ts:15` | HMAC key, at least 32 chars. Also read by sponsored-use to enforce key separation (`src/app/api/cron/sponsored-use/route.ts:16`, `src/app/api/internal/sponsored-use/provenance/route.ts:17`, `src/server/sponsor-report/proxy.ts:19`). |
| `VENUE_ISSUANCE_KEY_EPOCH` | `route.ts:15` | Must equal the request's epoch header. |
| `SPONSOR_USAGE_SERVICE_SECRET` | `route.ts:16` | Passed as `usageSecret`; equal to the issuance secret disables the service (`store.test.ts:71`). |

`environment` is checked against `manifest.environment` on every operation (`store.ts:19, :37`). A manifest issued as `internal_test` cannot be read or withdrawn by a `production` deployment and vice versa.

The store itself reads **no** flag. `executeVenueIssuance` will issue whenever it is called. The flag lives only in the route (and, for the console, in `canVenueConsoleIssue`). An in-process caller is responsible for the gate.

Console-side, already written:

```ts
// src/lib/venue-console/flags.ts
export const VENUE_CONSOLE_ENV_KEY = "VENUE_CONSOLE_ENABLED";                                    // :21
export function isVenueConsoleEnabled(env = process.env): boolean                                // :35-39  default: env.NODE_ENV !== "production"
export function resolveVenueConsoleGate(env = process.env): VenueConsoleGate                     // :46-51  { entryVisible, writesAllowed }
export function canVenueConsoleIssue(env = process.env): boolean                                 // :58-67
```

`canVenueConsoleIssue` is true only when the console gate allows writes **and** `VENUE_ISSUANCE_ENABLED === "true"` **and** the environment is one of the two values. It mirrors the route's `enabled` expression. It returns a boolean only: **there is no shared helper that returns the `IssuanceEnvironment`**; `route.ts:14` computes it inline.

---

## 9. Who generates codes today

**Both exist. In production flow the code values arrive from Studio; the App also has a generator that the issuance tests already use for exactly this shape.**

- Studio allocates. `studio:src/lib/venue-fulfilment/store.ts:90-92`:

  ```ts
  const codes = Array.from({ length: input.count }, () => ({
    licenseCodeId: "vlc-" + randomUUID().replaceAll("-", ""), code: generateCompCode("VENUE"),
  }));
  ```

  using `studio:src/lib/venue-fulfilment/secure-code.ts:42`, which opens with "Paired implementation of App src/lib/comp-code.ts". The issuance id is made by the operator script: `studio:scripts/venue-fulfilment.ts:13` `issuanceId:"vi-"+randomUUID().replaceAll("-","")`. Studio stores the codes in `signal-entitlements.license_codes`, then sends them once in the signed `issue` envelope. The App validates shape and fingerprint and inserts them (`store.ts:26-32`). The App route never generates a code.

- The App generator: `src/lib/comp-code.ts:55` `export function generateCompCode(prefix: string): string`. Alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 symbols, `:22`), body 10 characters (`:25`), CSPRNG with rejection sampling, throws if no `crypto.getRandomValues` (`:56-61`), output `<PREFIX>-XXXXX-XXXXX`. `generateCompCode("VENUE")` matches the protocol's code pattern exactly. Entropy about 49.5 bits; floor of 48 asserted by `src/server/invitation-code-security.test.ts`. Its body from line 17 down is identical to Studio's `secure-code.ts` from line 4 down (verified with `diff`).
- Existing uses of the App generator for venue issuance: `store.test.ts:25` and `erasure.test.ts:41` (`code: generateCompCode("VENUE")`). Production use today is only gift codes in `src/server/actions/comp.ts:41, :62`.

So in-process issuance needs no new generator. It needs `generateCompCode("VENUE")`, `venueCodeFingerprint`, and two id strings of the right pattern.

---

## 10. Term and duration

- The manifest fixes `durationDays: 548` (type and validation). The store writes `durationDays: 548` on every code (`store.ts:30`), the canonical notes write `studio_duration_days: 548` (`canonical.ts:35`), and `readCode` rejects any other value as `conflict` (`canonical.ts:52`).
- Redemption does honour a longer minted term. `comp-redemption.ts:64-67` passes `code.durationDays` to `compRedemptionExpiresAtMs` (`couple-access-term.ts:70-84`), which for a Venue Edition code calls `coupleAccessExpiryMs({ redeemedAtMs, weddingDateMs, mintedDurationDays })` (`venue-access-term.ts:92-113`): `max(redeemedAt + max(548, minted) days, weddingDate + 90 days)`.
- The mint-time form exists and is unused by issuance: `coupleAccessDurationDays({ issuedAtMs, weddingDateMs })` (`venue-access-term.ts:121-133`), always at least 548.
- Today the wedding date that extends a plan is the **couple's** `workspaces.primary_date` (`couple-access-term.ts:95-114`), read at redemption and on later date changes (`src/server/db/sponsored-wedding-date.ts:78`).

To let a venue-entered wedding date protect the couple (ADR-009 section 5, founder question 4, **not approved**), every one of these would have to change together, in both repositories:

| Place | Today |
|---|---|
| `protocol.ts:19` | type `durationDays: 548` |
| `protocol.ts:56` | `row.durationDays !== 548` is `invalid` |
| `protocol.ts:77` | parser returns literal `548` |
| `store.ts:30` | inserts `durationDays: 548` |
| `canonical.ts:35` | notes `studio_duration_days: 548` |
| `canonical.ts:52` | `row.durationDays !== 548` is `conflict` |
| `studio:src/lib/venue-fulfilment/protocol.ts` | identical to the App file |
| `studio:src/lib/venue-fulfilment/store.ts:94, :100, :117, :129` and `canonical.ts:46` | literal 548 |

Two further constraints: a manifest has **one** `durationDays` for all its codes, so plans with different wedding dates cannot share a manifest once the term varies; and App CI runs the paired rehearsal against Studio pinned at `4ed9be64` (`verify.yml:55`), so a protocol change needs a new compatible Studio revision and a pin update. Until approved, the console must issue at 548 and must not promise the venue-date protection.

---

## 11. Tests, stages and structural pins

### The `test:venue-issuance` stage

`package.json:79`:

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-issuance/canonical.test.ts src/server/venue-issuance/store.test.ts src/server/venue-issuance/erasure.test.ts
```

- Registered as a stage of `pnpm test` at `scripts/app-test-stages.json:336-339` (`["pnpm","test:venue-issuance"]`), immediately followed by `["pnpm","test:venue-console"]` (`:340-343`) and `["pnpm","test:sponsored-use"]` (`:344-347`). `scripts/run-app-tests.mjs` runs the stages in order and stops at the first failure. A stage must be `["node"|"pnpm", ...non-empty strings]`.
- `--test-concurrency=1`: files run one at a time (they use real file databases and real transactions).
- `--import ./src/test/register-server-only.mjs` stubs `server-only` so modules like `comp-redemption.ts` load under `node --test`.
- Database: `freshFileDb()` from `src/server/db/memory-test-db.ts:75`, a temp-file libSQL database built from `drizzle/0014_*` onwards, foreign keys off, returning `{ client, db, cleanup }`. A file is used, not `:memory:`, because "libSQL reconnects after an interactive transaction against `:memory:`, which destroys that isolated database". **A new migration `0048_*.sql` in `drizzle/` is picked up by this helper automatically.**
- `store.test.ts:18-19` and `erasure.test.ts:17-18` set `NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "review"` and `NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV = "preview"` before dynamically importing `comp-redemption`.

What each file proves (titles quoted):

`store.test.ts`
1. `:45` "signed issue/readback is atomic, replay-stable and returns no bearer"
2. `:60` "purpose, key separation, exact path, timestamp, body and deployment flag precede writes" (usage key 401; query string 401; other path 401; timestamp 300,001 ms old 401; body differing from the signed body 401; disabled 503; equal secrets 503; zero rows written)
3. `:75` "failure after first code rolls back receipt and full set; identical retry completes"
4. `:89` "an existing legacy code cannot acquire canonical provenance by matching its fingerprint"
5. `:97` "same-code App claim/replay keeps project and term; canonical provenance verifies exact grant"
6. `:115` "withdrawal and actual concurrent claim serialize; neither can revoke a committed grant"
7. `:138` "withdrawn-unused code stays withdrawn on issue replay and grants nothing"
8. `:148` "readback refuses counter/grant disagreement and malformed withdrawal authority"

`canonical.test.ts`: exact actor/project/interval returned without code or sponsor name (`:24`); changed or missing receipt gives null (`:35`); epoch revocation, duplicate grants, wrong source give null (`:43`); closed store throws `unavailable` (`:55`).

`erasure.test.ts`: account erasure (owner and member variants) keeps `["claimed","available"]`, allows sibling withdrawal, refuses withdrawal of the consumed code with 409 `already_claimed` (`:63-96`); project deletion (`:98`); revoked or expired grant erasure never restores capacity (`:112`); rollback pairs (`:123`, `:138`); legacy codes get no fabricated receipt (`:151`); a grant missing without proof stays `conflict` (`:167`); receipt tampering gives 409 (`:177`).

### Not in the stage: the paired rehearsal

`src/server/venue-issuance/composition.test.cjs` runs only through `pnpm test:venue-rehearsal --studio-root <path>` (`package.json:82`, `scripts/sponsored-use/run-venue-rehearsal.mjs`). It throws at load without an absolute `STUDIO_REPO_PATH` (`:8-9`). CI runs it at `.github/workflows/verify.yml:70-73` against the Studio checkout pinned at `:55`. It drives the real Studio `allocateVenueIssuance`, `prepareVenuePacket`, `withdrawVenueCode` through the real App `POST` for plans `paid`, `founding`, `pilot`, with `fetch` replaced by an in-process call (`:47-50`) and all outside network forbidden (`:23`).

### Structural pins on the issuance sources (`src/lib/venue-console/flags.test.ts`)

Both run in the `test:venue-console` stage (`package.json:80`), not `test:venue-issuance`.

1. `:47-66` "redemption and issuance never read the console switch". Reads these sources as text: `server/actions/comp.ts`, `server/db/comp-redemption.ts`, `server/db/couple-access-term.ts`, `lib/venue-issuance/protocol.ts`, `lib/venue-issuance/service-auth.ts`, `app/api/internal/venue-issuance/route.ts`, and **every non-test `.ts` file in `src/server/venue-issuance/`**. Fails if any contains the string `VENUE_CONSOLE_ENABLED` or matches `/venue-console/`:

   ```ts
   assert.equal(source.includes(VENUE_CONSOLE_ENV_KEY), false, `${name} reads ${VENUE_CONSOLE_ENV_KEY}`);
   assert.doesNotMatch(source, /venue-console/, `${name} imports from the venue console`);
   ```

   This is a plain text match. **A comment that says "venue-console" in `store.ts` fails the test.** Any new `.ts` file added to `src/server/venue-issuance/` is scanned automatically.

2. `:69-78` "the issuance route and handler import nothing from authentication". Reads `route.ts`, `handler.ts`, `store.ts` and fails on

   ```ts
   /@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/
   ```

   Also a text match, comments included. `canonical.ts` and `erasure.ts` are not in this list.

**What is not pinned yet.** ADR-009 section 2 says a structural test pins "that the console never imports the request signer, so the App cannot sign a request to itself". No test in the checkout asserts that. `flags.test.ts` reads `service-auth.ts` only to check it does not mention the console. That test must be written with the console.

Other gates a console service will meet:

- `src/server/tenant-scope.test.mjs` with `src/server/tenant-scope-rules.mjs`: every Drizzle `select ... .from(t)` on a governed table under `src/server`, `src/app` or `src/lib/entitlements-shared` (`rules:147-151`) needs a tenant predicate or an `isolation-ok:` comment in the same statement. `entitlements` is governed (`rules:161`); `meta` and `compCodes` are declared global (`rules:212-213`). The drift check is keyed on a `workspace_id` column (`rules:152`), so new organisation tables without that column are **not** governed automatically.
- `src/server/cross-tenant-isolation.test.mjs:113-135`: files under `src/server/actions/` that mutate certain tables must contain `getActiveWorkspace` or `getCurrentUser`. Those strings are exactly what test 2 above forbids in `store.ts`, which is one more reason the session code must sit in the console layer and never in the store.
- `model.test.ts:79`: `assert.equal(MAX_PLANS_PER_REQUEST, MAX_VENUE_CODES);` pins the console's 25 to the protocol's 25.

---

## 12. THE CENTRAL QUESTION: what in-process issuance from a signed-in session must construct and pass

The call:

```ts
executeVenueIssuance(database, { operation: "issue", manifest, codes }, environment, now)
```

| Piece | Required form | Where it comes from **today** | Exists in the App? |
|---|---|---|---|
| `database` | `LibSQLDatabase<typeof schema>` | `db` from `@/server/db` (`route.ts:1, :11`) | Yes. See section 13 for the transaction problem. |
| `environment` | `"internal_test" \| "production"`, must equal `manifest.environment` | `process.env.VENUE_ISSUANCE_ENVIRONMENT`, computed inline at `route.ts:9-14` | The value, yes. A shared helper, no. |
| `now` | epoch ms, `>= manifest.issuedAt` | `Date.now()` | Yes. |
| `manifest.version` | `1` | constant | Yes. |
| `manifest.issuanceId` | `vi-` + 32 lowercase hex | Studio operator script, `studio:scripts/venue-fulfilment.ts:13`, `randomUUID()` without dashes | **Studio only.** Trivial to generate; no App code does it outside tests. |
| `manifest.sponsorId` | `[A-Za-z0-9_-]{1,96}` | `signal-entitlements.sponsors.id` (`studio:store.ts:93`) | **Studio only.** ADR-009 puts it on `organisations` ("HQ sponsor id (unique)"), delivered by the new `venue-directory` service. |
| `manifest.sponsorSlug` | lowercase slug, max 48 | `sponsors.slug` (`studio:store.ts:94`) | **Studio only** today; `organisations.slug` after provisioning. |
| `manifest.sponsorName` | 1 to 160 chars | `sponsors.name` (`studio:store.ts:94`) | **Studio only** today; `organisations.name` after provisioning. Shown to the couple. |
| `manifest.environment` | as above | Studio's own `VENUE_ISSUANCE_ENVIRONMENT` (`studio:runtime-config.ts:4`) | App env var exists. |
| `manifest.issuedAt` | epoch ms, `<= now`, inside the window | `Date.now()` at allocation (`studio:store.ts:52, :94`) | Yes. |
| `manifest.eligibility.kind` | `standard`, `founding`, `pilot` | `sponsors.venuePlan` (`studio:store.ts:67, :77`) | **Studio only.** |
| `manifest.eligibility.reference` | 3 to 160 chars of `[A-Za-z0-9._:/-]` | Paid plans: the id of the single matching `venue_payment` entitlement event (`studio:store.ts:72-78`). Pilot: an operator-supplied `pilotReference` (`:68-69`). | **Studio only.** The App has no payment evidence and cannot verify it; it only checks the pattern. |
| `manifest.eligibility.startsAt`, `.endsAt` | epoch ms, `startsAt <= issuedAt < endsAt` | `sponsors.termStartsAt`, `termEndsAt` (`studio:store.ts:65, :69, :78`) | **Studio only.** ADR-009: "the eligibility window HQ supplies", stored on `organisations`. |
| `manifest.tier` | `"wedding"` | constant | Yes. |
| `manifest.durationDays` | `548` | constant | Yes (section 10). |
| `manifest.codes[i].licenseCodeId` | `vlc-` + 32 lowercase hex, unique | `studio:store.ts:91`, also the primary key of `signal-entitlements.license_codes` | **Studio only.** Trivial to generate. HQ later reads console plans "by licence code id" (ADR section 3), so the id is the cross-system handle. |
| `manifest.codes[i].codeFingerprint` | `venueCodeFingerprint(code)` | computed | Yes: `protocol.ts:33`. |
| `codes[i].licenseCodeId` | same value, same index | as above | as above |
| `codes[i].code` | `VENUE-XXXXX-XXXXX` in the 31-symbol alphabet | `studio:store.ts:91` `generateCompCode("VENUE")` | Yes: `src/lib/comp-code.ts:55`. |
| manifest hash | `manifestHash(manifest)` | computed | Yes: `protocol.ts:34`. Not passed on `issue`; required on every later `read` and `withdraw`. Returned in the readback (`IssuanceReadback.manifestHash`), and recoverable any time via `manifestHash(await readManifest(db, issuanceId))`. |
| code hashes | none beyond the fingerprint | | |

What Studio does around the call that an in-process caller would **not** get, because it lives only in `studio:src/lib/venue-fulfilment/store.ts`:

| Studio-side step | Where | Console equivalent in ADR-009 |
|---|---|---|
| Authorise a named operator against `SIGNAL_HQ_OPERATORS` | `:19-25` | Active owner or coordinator resolved from the session. |
| Verify commercial eligibility (term window current; exactly one matching payment event, or pilot with limited allotment and a reference) | `:64-79` | "A standing that permits it", plus the HQ-supplied window. The rule for `payment_due` and `cancelled` is founder question 3. |
| Allotment accounting: atomically add to `sponsors.codesIssued`, refuse over `codeAllotment` when limited; fair-use warning when unlimited | `:80-89` | Allowance (80 a year) and the 81st-plan rule are founder questions 7 to 9. Nothing in the App counts issued plans today. |
| Durable allocation record before any network call: `venue_fulfilment_requests` (request JSON, manifest JSON, hash, operator, revision, `withdrawalsJson`, `readbackJson`, delivery state) and `license_codes` rows holding the code values | `:96-100` | `organisation_plans` (issuance id, licence code id, request key). In process there is no network gap, so no pending or revision state is needed, provided the plan rows commit with the issuance (section 13). |
| Idempotent allocation by `issuanceId`, with the retained request file as the retry token | `:59-63`, `studio:scripts/venue-fulfilment.ts:10-16` | "A request key, so a retry never mints a second plan." |
| Audit events `mint` and `revoke` | `:101-103`, `:193-195` | `organisation_events` in the same transaction. |
| HMAC transport, 10 s timeout, bounded response | `studio:transport.ts:17-43` | Not used. The console must never import `signIssuanceRequest`. |
| Mirror of code status into Studio tables after readback | `:122-140`, `:164-173` | "HQ reads console-issued plans by licence code id and state through the signed read." Console-issued issuances do not exist in `venue_fulfilment_requests`. |
| Build the hand-over packet and redeem URL: `new URL("/redeem/" + encodeURIComponent(row.code), appOrigin)` | `:205-216` | The App owns `/redeem/[code]` (`src/app/redeem/[code]/page.tsx`); the console builds the same path. |

Short answer: **the App already has the generator, the fingerprint, the hash, the store and the readers. What exists only on the Studio side is the sponsor identity (id, slug, name), the eligibility block (kind, reference, window), the allotment count, and the two id generators (one line each).** The store validates none of the commercial facts: `executeVenueIssuance` will accept any well-formed manifest for any `sponsorId`. All authority has to be established by the console before the call.

---

## 13. The transaction problem

ADR-009 section "Option 1" point 2: "One transaction writes the manifest and code, the plan row and the event. A retry with the same request key finds the same manifest and mints nothing." And section 2: "an audit event in the same transaction".

`executeVenueIssuance` does not accept a transaction and does not expose its inner work. It opens its own top-level transaction on whatever `database` it is given (`store.ts:15`). Called as `executeVenueIssuance(db, ...)`, the manifest and codes commit **before** the console can write a plan row. A crash between the two leaves live, unlisted codes.

The code offers three ways through. None is chosen here; each has a cost the build must weigh.

**A. Pass the outer transaction as `database`.**
In drizzle 0.45.2 a libSQL transaction object has its own `transaction()` that runs a **savepoint** inside the open transaction (`node_modules/drizzle-orm/libsql/session.js:91-101`: `savepoint sp<n>` / `release savepoint` / `rollback to savepoint`). So `db.transaction(async tx => { await executeVenueIssuance(tx as unknown as VenueIssuanceDb, cmd, env, now); /* insert plan rows, event */ })` would commit or roll back as one unit, with `store.ts` untouched.
Costs: expected to need a type cast, because `LibSQLDatabase` declares `batch` (`node_modules/drizzle-orm/libsql/driver-core.d.ts:5-7`) and a `LibSQLTransaction` (`session.d.ts:39`) does not; this was read from the declarations and not compiled. No existing test exercises the store through a savepoint. `retryBusy` would sit inside a transaction that already holds the write lock, so its retry is dead code there and the outer transaction needs its own busy retry. Must be proved with a test of the same kind as `store.test.ts:75-88` (inject a failure on the plan insert, assert zero `comp_codes` rows and no manifest receipt).

**B. Extract an in-transaction function in `store.ts`** and have `executeVenueIssuance` wrap it.
Costs: edits the store. ADR-009 says "The route and its handler do not change" and that the console calls "the same store function the route calls, `executeVenueIssuance`", so this needs a recorded delegated decision. The edit must keep `store.ts` free of the strings in section 11 (no "venue-console", no auth names, even in comments). `experience/critical-fixtures.json` records a hash for `src/server/venue-issuance/store.ts` under `renderedSourceInputs`; whether a changed hash fails `pnpm experience:fixtures` was not traced.

**C. Two transactions with a deterministic issuance id.**
Derive `issuanceId` from the organisation and the request key (for example `"vi-" + sha256(...).slice(0, 32)`), call `executeVenueIssuance(db, ...)`, then write plan rows and the event in a second transaction. On retry, `readManifest(db, issuanceId)` first: if it exists, do not mint, read the manifest's `licenseCodeId`s and repair the plan rows.
Costs: contradicts "the plan, the capacity and the audit entry commit together". Needs a reconciliation path and a test for the gap. Its one real advantage is that the store itself then refuses a duplicate: a retry that regenerated codes under the same id gets `conflict` (`store.ts:24`), never a second mint.

Whichever is chosen, two things hold from the code:

- **The request key is not part of this subsystem.** The store's only idempotency key is `issuanceId`. The mapping from request key to issuance id is the console's to keep (`organisation_plans.request_key` in the ADR).
- **A retry must not regenerate codes under an existing issuance id.** Different codes give a different manifest hash and `conflict`. Look up by request key first; only generate when nothing is found.

One request maps naturally to one issuance: 1 to 25 plans, one `issuanceId`, one manifest, one plan row per `licenseCodeId`.

---

## 14. Step lists for the console

### Issue plans

1. Gate. `canVenueConsoleIssue()` (`src/lib/venue-console/flags.ts:58`). Then compute the environment exactly as `route.ts:9-14` does: `const e = process.env.VENUE_ISSUANCE_ENVIRONMENT; const environment: IssuanceEnvironment = e === "production" ? "production" : "internal_test";` and refuse if `e` is neither value.
2. Authorise (other map areas): session to organisation member; `venueRoleCan(role, "plans.issue")` (`model.ts:50`); standing; per-venue rate limit. None of this may live in `src/server/venue-issuance/`.
3. Validate count: `1 <= n <= MAX_PLANS_PER_REQUEST` (`model.ts:130`, equal to `MAX_VENUE_CODES`).
4. Idempotency: look up existing plan rows by `(organisationId, requestKey)`. If found, return them and stop.
5. Read from the organisation row: `sponsorId`, `slug`, `name`, eligibility `kind`, `reference`, `startsAt`, `endsAt`. Pre-check `startsAt <= now < endsAt` so a lapsed window is reported as a standing problem and not as `invalid`.
6. Build:

   ```ts
   import { randomUUID } from "node:crypto";
   import { generateCompCode } from "@/lib/comp-code";
   import { manifestHash, venueCodeFingerprint, type IssuanceCommand, type IssuanceManifest } from "@/lib/venue-issuance/protocol";

   const hex = () => randomUUID().replaceAll("-", "");
   const codes = Array.from({ length: n }, () => ({ licenseCodeId: "vlc-" + hex(), code: generateCompCode("VENUE") }));
   const manifest: IssuanceManifest = {
     version: 1, issuanceId: "vi-" + hex(), sponsorId, sponsorSlug, sponsorName, environment, issuedAt: now,
     eligibility: { kind, reference, startsAt, endsAt }, tier: "wedding", durationDays: 548,
     codes: codes.map(c => ({ licenseCodeId: c.licenseCodeId, codeFingerprint: venueCodeFingerprint(c.code) })),
   };
   const command: Extract<IssuanceCommand, { operation: "issue" }> = { operation: "issue", manifest, codes };
   ```

   This is the same construction as the test fixture at `store.test.ts:24-30`.
7. Execute with the plan rows and the event in one unit (section 13): `const result = await executeVenueIssuance(database, command, environment, now);`
8. Persist per plan: `issuanceId`, `licenseCodeId`, `requestKey`, label, optional wedding date, delivery, address. Optionally `result.manifestHash`. **Never** the code or its fingerprint (ADR table, `organisation_plans` "Never holds").
9. Event `plan_issued` with `safeVenueEventPayload("plan_issued", { delivery, batchSize: n })` (`model.ts:309`).
10. Errors: catch `VenueIssuanceError` and map `error.code`; for anything else return a fixed message and log nothing from the error object.

### Read plan state (list and detail)

1. Group plan rows by `issuanceId`.
2. Per issuance: `const manifest = await readManifest(db, issuanceId); const rb = await readback(db, manifest, Date.now());` (`canonical.ts:39, :56`), the pattern at `sponsored-use/provenance.ts:82-83`. Do not use `executeVenueIssuance({ operation: "read" })` for page reads: it needs the hash and takes the write lock.
3. Guard `manifest.sponsorId === organisation.sponsorId` before trusting anything (tenant isolation; the store does not check ownership).
4. Match each plan by `licenseCodeId` to `rb.codes[].state` and feed `deriveVenuePlanState({ capacity, send })` (`model.ts:100`). `PlanCapacity` (`model.ts:90`) is exactly the readback's three states.
5. Handle a per-issuance `conflict` without failing the page.
6. Build responses with `toVenuePlanView` (`model.ts:194`); never pass `rb` or `manifest` through (they carry `codeFingerprint`, and `VENUE_FORBIDDEN_KEY_PATTERN` at `model.ts:218` rejects `fingerprint` and `code` keys).

### Withdraw a plan

1. Gate and authorise (`plans.withdraw`), resolve the plan row inside the member's organisation.
2. `const manifest = await readManifest(db, plan.issuanceId);` check `manifest.sponsorId`.
3. `await executeVenueIssuance(database, { operation: "withdraw", issuanceId: plan.issuanceId, manifestHash: manifestHash(manifest), licenseCodeId: plan.licenseCodeId }, environment, now);`
4. `already_claimed`: the couple has started; show that, change nothing. `canWithdrawPlan` (`model.ts:109`) is the UI rule; the store is the authority.
5. Record `plan_withdrawn` in the same unit as the withdrawal.
6. Safe to retry: the store is idempotent.

### Hand over the code (copy or print)

1. Gate and authorise (`plans.handover`).
2. `readManifest(db, issuanceId)`, check `sponsorId`, find `expected = manifest.codes.find(c => c.licenseCodeId === plan.licenseCodeId)`.
3. `const row = await readCode(db, manifest, expected);` then `row.code` (`canonical.ts:49-55`).
4. Refuse unless the state is `available` (Studio's packet does the same, `studio:store.ts:211`).
5. Link: `/redeem/<encodeURIComponent(code)>`.
6. Never log, never store, never put it in an event.

### Tests to add (in a new or the `test:venue-console` stage, not inside `src/server/venue-issuance/` unless they are about the store)

- Structural: no console source imports `@/lib/venue-issuance/service-auth` or names `signIssuanceRequest`.
- Atomicity: failure on the plan insert leaves zero `comp_codes` rows and no `venue-issuance:v1:` receipt; identical retry completes with one set.
- Request key: two calls with one key give one manifest and `n` codes.
- Flag: `VENUE_ISSUANCE_ENABLED` unset means no rows written by the console path.
- Isolation: a member of venue A cannot read, withdraw or hand over a plan whose manifest belongs to sponsor B.
- Register any new stage in `scripts/app-test-stages.json` as `["pnpm", "<script>"]`.

---

## 15. Conventions as practised

- **Explicit database handle.** Every function here takes its `database`, `reader` or `transaction` as the first argument; nothing imports the ambient `db` except `route.ts`. This is what makes the tests run on `freshFileDb()`.
- **Narrow handle types:** `Pick<VenueIssuanceDb, "select">`, `Pick<VenueIssuanceDb, "select" | "insert" | "delete">`.
- **Fail closed with a tiny error vocabulary:** `const fail = (code): never => { throw new VenueIssuanceError(code); };` then `return fail("conflict");`.
- **Parse at every boundary, exact keys:** `object(value, [...keys])`; receipts are re-parsed and re-hashed on every read.
- **Receipts in `meta`** with versioned key prefixes (`...:v1:`) and exact-key JSON values, in place of new tables.
- **Idempotency by natural key** (issuance id; `(issuance id, licence code id)` for withdrawal), never by a "seen" flag.
- **Clock injected:** `now = Date.now()` default parameter; tests pin it.
- **No bearer in outputs or logs.** Tests assert it: `assert.equal(JSON.stringify(first).includes(input.codes[0].code), false);` (`store.test.ts:51`). Composition failures are redacted (`composition.test.cjs:269`).
- **`isolation-ok:` comments** on every deliberate cross-tenant read, placed inside the statement, explaining why.
- **Structural tests read source text** (`readFileSync` + regex) to pin boundaries that have no runtime entry point.
- **Purpose separation between services:** distinct secret per service, a purpose string in the signed bytes (`venue-issuance.v1`), exact pathname, and equal secrets refused. A new `venue-directory` service would follow the same three-file shape (`lib/<svc>/service-auth.ts`, `server/<svc>/handler.ts`, `app/api/internal/<svc>/route.ts`) with its own purpose string, secret and epoch.
- **Test style:** `node:test` + `node:assert/strict`, real libSQL file database, synthetic secrets like `"fixture-issuance-key-".repeat(3)`, failure injection by SQLite trigger (`CREATE TRIGGER ... RAISE(ABORT, ...)`), `try { ... } finally { f.cleanup(); }`.

---

## 16. Risks

1. **Atomicity gap** (section 13). Calling `executeVenueIssuance(db, ...)` as written cannot commit plan rows and the event with the codes.
2. **The store authorises nothing.** No flag, no sponsor ownership, no rate limit, no count beyond 25. Any module that can import it can mint for any sponsor id. The structural tests constrain what the issuance files import, not who imports them.
3. **Text-match structural tests.** A comment containing "venue-console", `VENUE_CONSOLE_ENABLED`, `getCurrentUser`, `@clerk/` and so on in the scanned files fails `test:venue-console`.
4. **The "console never imports the signer" pin is missing** although ADR-009 states it as existing.
5. **Readback cost and blast radius.** Per code: one scan of `comp_codes` by `notes` (no index), one filter of `entitlements` by `source` and `notes` (index dropped in `0009`), two `meta` primary-key reads; plus one manifest read per issuance. A console list of 80 single-plan issuances is about 400 statements, two of every four unindexed. One bad row fails its whole issuance.
6. **No claim time in a readback.** "The day the couple started" and the `plan_redeemed` event have no source in this subsystem. Redemption may not import console code (`flags.test.ts:47-66`), so it cannot write the plan row. After grant erasure the timestamp is gone for good.
7. **`durationDays` is 548 in the type, the parser, the store, the notes and the reader, in both repositories.** The venue-date promise cannot be made (ADR section 5).
8. **Eligibility window is a hard gate at issue.** `issuedAt >= endsAt` is `invalid`. With monthly billing the window HQ supplies must be kept current or issuing stops with an unhelpful error unless the console pre-checks.
9. **Sponsor name and slug are frozen** into the manifest and into `comp_codes.notes`, and the couple's welcome reads them from there. A later venue rename does not reach already issued plans. A manifest also cannot be re-created with a new name under the same id (`conflict`, `store.test.ts:56-57`).
10. **Console-issued issuances are invisible to Studio's verified readers.** `studio:src/lib/venue-fulfilment/canonical.ts:38-39` returns `null` when the issuance is not in `venue_fulfilment_requests`, and `studio:src/lib/venue-fulfilment/runtime-state.ts:11` turns that into `unavailable`; `studio:src/lib/redeem/lookup.ts:4, :71` calls it. The rest of Studio's redeem lookup, and its usage ingest, were not traced for a console-issued code.
11. **Raw errors can carry the bearer code.** A caller that logs or reports an exception from the issue path can leak a code.
12. **`internal_test` codes are real rows.** In a database running with `VENUE_ISSUANCE_ENVIRONMENT=internal_test`, issued codes are redeemable there. The environment tag stops cross-environment reads, not redemption.
13. **Organisation tables are outside the static tenant gate** unless added to `TENANT_SURFACES` by hand; the drift test only notices `workspace_id`.
14. **Savepoint path is untested** (option A) and the transaction-mode guarantee rests on a client default, read for the local client only.
15. **Withdrawal is permanent** and there is no un-withdraw; whether a withdrawn plan returns to the allowance is founder question 8, and nothing here counts allowance.

---

## 17. Not answered from the code

1. Which of options A, B, C (section 13) is intended. ADR-009 names the function and the one-transaction outcome but not the mechanism.
2. What `eligibility.kind` and `eligibility.reference` a console-issued manifest should carry, and whether HQ supplies a new reference per billing period. The App can only check the pattern.
3. Where `startedOn` and `plan_redeemed` come from, given redemption must not know about the console and a readback has no timestamps.
4. Whether one request is one manifest of up to 25, or one manifest per plan (matters for readback cost now and for per-plan `durationDays` if section 5 is approved).
5. Whether console issuance should also require `VENUE_ISSUANCE_SECRET` and `VENUE_ISSUANCE_KEY_EPOCH` to be configured. `canVenueConsoleIssue` does not check them; the route does (`handler.ts:8`).
6. Whether `experience/critical-fixtures.json` `renderedSourceInputs` hashes fail a gate when `store.ts` or `protocol.ts` changes, and whether new files must be registered there. The file holds no entry for `src/lib/venue-console/*`.
7. What Studio's public redeem lookup and sponsored-use ingest do for an issuance absent from `venue_fulfilment_requests`.
8. The default transaction mode of the remote libSQL client used in production (only `sqlite3.js` was read).
9. The existing rate-limit helper `checkAttemptLimit(name, identifier, limit, window)` (`src/lib/ratelimit.ts:19`) returns `{ allowed: true }` outside production when Redis is not configured; whether that is acceptable for the per-venue limit in rehearsal was not examined further.
10. No test was run for this map. Every statement about test behaviour is from reading the test source.
