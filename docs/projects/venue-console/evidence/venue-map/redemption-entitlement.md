# Venue console map: redemption, entitlements, the couple term and erasure

Scope: how a venue code is claimed, what the grant records, how the canonical readback derives a plan's capacity, how the couple's access term is computed, what `workspace_sponsorships` is, what "shared timeline" means in code today, how account erasure sweeps, and what the venue-never-a-collaborator test pins.

Source checkout (read only): the App's `feat-venue-console` checkout at `86971d49` (branch `feat/venue-console`). All App paths below are relative to that root unless absolute. Latest migration is `drizzle/0047_conversation_chat_attachments.sql`, so the console's additive migration is `0048`. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)

Decision record: `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout (Option 1 accepted: the App owns organisations, members and plans; the console issues in process through `executeVenueIssuance`).

Everything here was read from source. Nothing was run. Items not read are listed in section 14.

---

## 1. The tables this area touches

### 1.1 `comp_codes` (`src/server/db/schema.ts:950-961`)

| Column | Type | Notes |
|---|---|---|
| `code` | text, primary key | The bearer code itself, in plaintext. |
| `tier` | text, not null | `EntitlementTier = "free" \| "event" \| "wedding" \| "workspace" \| "studio"` (`src/lib/data.ts:759`). |
| `duration_days` | integer, not null | 548 for every canonical venue code. |
| `quantity` | integer, not null | 1 for every canonical venue code. |
| `redeemed` | integer, not null, default 0 | The capacity counter. The only column the claim ever writes. |
| `notes` | text, nullable | For venue codes: a JSON string, see 4.2. |
| `created_at` | integer timestamp (seconds), default `unixepoch()` | |
| `expires_at` | integer timestamp, nullable | `null` for a live venue code. Epoch 0 is the withdrawal sentinel. |

No foreign keys, no index beyond the primary key. It is a `globalTables` entry in `src/server/tenant-scope-rules.mjs` (not tenant-governed).

The table comment at `schema.ts:945-949` says a redemption "decrements `quantity`". That is stale: the code increments `redeemed` (`src/server/db/comp-redemption.ts:68`).

### 1.2 `entitlements` (`src/server/db/schema.ts:973-995`)

| Column | Type | Notes |
|---|---|---|
| `id` | text, primary key | For a comp claim: `"e-" + sha256(JSON.stringify(["comp-claim-v1", userId, code])).slice(0, 32)`. |
| `workspace_id` | text, nullable, no foreign key | The couple's project. |
| `user_id` | text, not null, no foreign key | The redeeming account. |
| `tier` | text, not null | Copied from the code. |
| `source` | text, not null | `"default" \| "purchase" \| "comp" \| "edu"`. A redemption writes `"comp"`. |
| `started_at` | integer timestamp (seconds), not null, default `unixepoch()` | Set to the claim's `now`. **The only record of when a couple started.** |
| `expires_at` | integer timestamp, nullable | The access term's end. Epoch 0 is the local revocation sentinel. |
| `notes` | text, nullable | `"comp:" + code`. This string is the only link from a grant back to its code. |
| `reached_board_at` | integer timestamp, nullable | Set once by `markVenueEntitlementReached` (`src/server/db/venue-welcome.ts`). |

One index: `idx_entitlements_user_workspace (user_id, workspace_id)`. No unique constraint on `notes`; uniqueness of a one-use code is enforced by the counter and checked by the readback. It is a tenant-governed table.

### 1.3 `meta` (`src/server/db/schema.ts:899-905`)

`key` (primary key), `value` (not null), `updated_at`. A key/value store. Venue issuance keeps four kinds of row here:

| Key | Value | Written by |
|---|---|---|
| `venue-issuance:v1:<issuanceId>` | `{ manifest, manifestHash }` | `executeVenueIssuance` issue (`store.ts:33`) |
| `venue-withdrawal:v1:<issuanceId>:<licenseCodeId>` | `{ version: 1, manifestHash, withdrawnAt }` | `executeVenueIssuance` withdraw (`store.ts:52`) |
| `venue-consumed-erased:v1:<issuanceId>:<licenseCodeId>` | `{ version: 1, manifestHash, codeFingerprint, reason: "grant_erasure" }` | `eraseEntitlementsInTransaction` (`erasure.ts:41-44`) |
| `account-deletion:tombstone:sha256:v1:<sha256(clerkId)>` | `"erasure-requested:v1"` | `beginAccountDeletionWith` |

### 1.4 `workspace_sponsorships` (`src/server/db/schema.ts:415-452`)

See section 6. It is not written by redemption.

---

## 2. How a code is claimed

### 2.1 Entry points

- Page: `src/app/redeem/[code]/page.tsx` (66 lines). The redemption runs during the Server Component render of `/redeem/<CODE>`. A signed-out visitor is redirected to `/sign-up?redirect_url=/redeem/<code>`. The handover link shape is `https://app.signalstudio.ie/redeem/<CODE>`.
- Action: `src/server/actions/comp.ts` (`"use server"`).
  - `redeemCompCodeAction(rawCode: string): Promise<RedeemResult>` (line 154). Trims and uppercases. Replaces any thrown error with a safe one before Sentry, because database errors can carry the bearer code in SQL parameters.
  - `redeemCompCodeImpl` (line 224): `getCurrentUser()`, then rate limits **before** the code is looked up (10 attempts per user per 10 minutes, 40 per IP per hour, buckets `redeem-user` and `redeem-ip`), then `ensureUserProvisioned(userId)`, then:

    ```ts
    claimCompEntitlement(db, { code, actorUserId: userId, candidateProjectId: await getActiveWorkspaceOrNull() })
    ```
  - `RedeemResult` success: `{ ok: true; tier; expiresAt: string; notes: string | null; sponsorSlug?: string; projectId?: string }`. Failure reasons are the claim's reasons plus `"rate-limited"` and `"unavailable"`.

### 2.2 The only grant writer

`src/server/db/comp-redemption.ts:35`

```ts
export async function claimCompEntitlement(database: Database, input: {
  code: string; actorUserId: string; candidateProjectId: string | null; now?: Date;
}): Promise<CompClaim>
```

```ts
type Failure = { ok: false; reason: "not-found" | "exhausted" | "expired" | "already-redeemed" | "still-provisioning" };
export type CompClaim = Failure | {
  ok: true; entitlement: typeof entitlements.$inferSelect; codeNotes: string | null;
  sponsorSlug?: string; templateRequestId: string;
};
```

One `database.transaction(..., { behavior: "immediate" })`, wrapped in `withClaimRetry` (retries only `SQLITE_BUSY`, up to five times, backoff `25 * 2 ** attempt` ms; lines 87-96). In order:

| Step | Line | What happens | Failure |
|---|---|---|---|
| 1 | 39-41 | `now = input.now ?? new Date()`. Select the code row by exact `code`. | `not-found` |
| 2 | 42-46 | Look for this user's prior grant: `user_id = actor AND source = 'comp' AND notes = 'comp:<code>'`. More than one row. | `already-redeemed` |
| 3 | 48 | Prior grant exists and has expired. | `expired` |
| 4 | 49 | No prior grant and the code's `expires_at <= now`. A withdrawn code (epoch 0) lands here. | `expired` |
| 5 | 50-51 | `projectId = prior ? prior.workspaceId : input.candidateProjectId`. None. | `still-provisioning` |
| 6 | 52-56 | `authorizeStoredProject({ storedProjectId, actorUserId, capability: "createOrEditTasks", archivePolicy: "enforce", executor: tx })`; also `hasAccountDeletionStartedWith(tx, actorUserId)`. | `still-provisioning` |
| 7 | 57 | `assertProjectNotDeleting(tx, grant.projectId)`. | throws |
| 8 | 58 | `slug` is the sponsor slug only when the tier is `wedding` and the code's notes JSON has `source_type === "venue_edition"`, a `sponsor_slug` and a `sponsor_name`. | |
| 9 | 59 | `requestId = "comp-template-" + sha256(JSON.stringify([actorUserId, code, projectId]))`. | |
| 10 | 60 | Prior grant exists: return it unchanged. A replay keeps the original project and expiry. | |
| 11 | 62 | A venue claim needs `grant.capabilities.manageProject`. | `still-provisioning` |
| 12 | 63 | `code.redeemed >= code.quantity`. | `exhausted` |
| 13 | 64-67 | Compute `expiresAt` with `compRedemptionExpiresAtMs` (section 5). | |
| 14 | 68-70 | `UPDATE comp_codes SET redeemed = redeemed + 1 WHERE code = ? AND redeemed < quantity RETURNING code`. Not exactly one row. | `exhausted` |
| 15 | 71-75 | Insert the `entitlements` row: `workspaceId: grant.projectId, userId: actorUserId, tier: code.tier, source: "comp", startedAt: now, expiresAt, notes: "comp:<code>"`. | |
| 16 | 76-80 | Venue claim: `applyTemplateInTransaction(tx, "wedding-planning-workspace", projectId, actorUserId, { requestId })` and set `workspaces.templateId` and `activeDomain = "wedding"`. | |

Properties worth relying on:

- **Idempotent per user.** The grant id is a hash of user and code, and a prior grant short-circuits at step 10.
- **One use.** A venue code has `quantity: 1`; the conditional update at step 14 is the capacity lock.
- **Project-bound.** The grant stores the couple's project id at claim time and a retry never moves it.
- **No venue write.** Nothing in this transaction touches a venue, organisation or plan table, and nothing is written back to `comp_codes` except the counter.
- `actorUserId` is the internal user id, which `src/server/auth.ts:20-21` documents as equal to the Clerk id. That is why it can be passed to `hasAccountDeletionStartedWith`, whose key is derived from a Clerk id.

---

## 3. What is recorded when, and the day a couple started

| Moment | Rows written |
|---|---|
| Venue issues | One `comp_codes` row per code (`redeemed: 0, expires_at: null`), one `meta` manifest receipt. |
| Couple redeems | `comp_codes.redeemed` goes 0 to 1; one `entitlements` row with `started_at = now`; template rows and `workspaces.templateId/activeDomain`. |
| Couple reaches their board | `entitlements.reached_board_at` set once. |
| Couple sets or changes their wedding date | `workspaces.primary_date`, `workspaces.revision`; `entitlements.expires_at` may move later (5.4). |
| Venue withdraws an unclaimed code | `comp_codes.expires_at = epoch 0`; one `meta` withdrawal receipt. |
| Couple's account or project is erased | The `entitlements` row is deleted; one `meta` erased-consumption receipt is inserted. `comp_codes.redeemed` stays 1. |

**The day a couple started is `entitlements.started_at`** (`comp-redemption.ts:74`). There is no other copy:

- `comp_codes` has no redeemed-at column.
- The erased-consumption receipt carries no timestamp (`canonical.ts:16-18`).
- `readback` returns state only, never a time (`canonical.ts:80-82`).

`started_at` is stored at second precision (`integer(..., { mode: "timestamp" })`, `schema.ts:982`).

Consequence: once the couple's grant is erased, the readback still says `claimed` but the day cannot be derived. If `organisation_plans` is to show "started on" after that, the day has to be persisted on the plan row while the grant still exists (ADR section 1 lists "the calendar day the couple started" as a plan column). Whether a persisted day may outlive the couple's erasure is not decided in anything read (section 14).

How to read it from the console side without touching the claim path (the claim path cannot import venue-console code, see section 10):

```
plan (issuance_id, license_code_id)
  -> readManifest(reader, issuanceId)                      canonical.ts:39
  -> manifest.codes.find(c => c.licenseCodeId === ...)     the expected code entry
  -> readCode(reader, manifest, expected)                  canonical.ts:49   -> row.code (stays server-side)
  -> select({ startedAt: entitlements.startedAt })
       .from(entitlements)
       .where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + row.code)))
```

That last read crosses tenants, so it needs an `isolation-ok:` comment in the same statement (section 10.2) and must project the timestamp only: never `id`, `userId` or `workspaceId`. The precedent for exactly this shape is `src/app/api/internal/partner-stats/route.ts`, which selects only `startedAt` and `reachedBoardAt` by `notes IN (...)`.

Calendar-day timezone is not specified anywhere. The existing helpers use the UTC day (`weddingDateLabel`, `venue-access-term.ts:74`). The review fixture uses Irish time. Pick one and state it; see section 14.

---

## 4. Canonical issuance and the readback

### 4.1 Protocol (`src/lib/venue-issuance/protocol.ts`)

```ts
export type IssuanceManifest = {
  version: 1; issuanceId: string; sponsorId: string; sponsorSlug: string; sponsorName: string;
  environment: "internal_test" | "production"; issuedAt: number;
  eligibility: { kind: "standard" | "founding" | "pilot"; reference: string; startsAt: number; endsAt: number };
  tier: "wedding"; durationDays: 548;
  codes: Array<{ licenseCodeId: string; codeFingerprint: string }>;
};
export type CodeReadback = { licenseCodeId: string; codeFingerprint: string; state: "available" | "claimed" | "withdrawn" };
export type IssuanceReadback = { version: 1; issuanceId: string; manifestHash: string; checkedAt: number; codes: CodeReadback[] };
```

- `MAX_VENUE_CODES = 25` (line 6). `IssuanceCommand` is issue `{ manifest, codes: [{ licenseCodeId, code }] }`, read `{ issuanceId, manifestHash }` or withdraw `{ issuanceId, manifestHash, licenseCodeId }`.
- `VenueIssuanceError` codes: `"invalid" | "conflict" | "not_found" | "already_claimed" | "unavailable"`.
- `venueCodeFingerprint(code) = sha256("venue-code:v1:" + code)` (line 33). `manifestHash(manifest)` (line 34).
- `parseManifest` (line 54) rejects any manifest where `row.durationDays !== 548` (line 56). Id shapes: `vi-` plus 32 hex, `vlc-` plus 32 hex. Code shape: `VENUE-XXXXX-XXXXX` over the alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. It requires `startsAt <= issuedAt < endsAt`.

### 4.2 Store (`src/server/venue-issuance/store.ts:13`)

```ts
export async function executeVenueIssuance(
  database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now(),
): Promise<IssuanceReadback>
```

- Issue: rejects `manifest.environment !== environment || manifest.issuedAt > now` as `invalid`. An existing receipt with a different manifest hash is `conflict`; the same manifest replays cleanly. Otherwise it inserts, per code, `{ code, tier: "wedding", durationDays: 548, quantity: 1, redeemed: 0, notes: canonicalVenueCodeNotes(...), expiresAt: null }` (lines 30-31) and one manifest receipt. A code that already exists is `conflict` ("Never adopt a historical code by hashing it.").
- Withdraw: `row.redeemed !== 0 || grants.length` is `already_claimed` (line 44). Otherwise `UPDATE comp_codes SET expires_at = new Date(0) WHERE code = ? AND redeemed = 0` and a withdrawal receipt. Withdrawing twice is a no-op.
- Every operation returns `readback(tx, manifest, now)`.
- Canonical notes (`canonical.ts:33-38`):

  ```json
  { "sponsor_slug": "...", "sponsor_name": "...", "source_type": "venue_edition",
    "studio_tier": "wedding", "studio_duration_days": 548,
    "venue_issuance": { "version": 1, "issuanceId": "...", "sponsorId": "...", "licenseCodeId": "...", "codeFingerprint": "..." } }
  ```

  `readCode` finds the row by an exact match on this whole string (`canonical.ts:50`), so nothing may rewrite a venue code's notes.

### 4.3 How the readback derives a state (`src/server/venue-issuance/canonical.ts:56-83`)

For each code in the manifest:

1. `readCode`: exactly one row with these notes, `tier === "wedding"`, `durationDays === 548`, `quantity === 1`, `redeemed` in `{0, 1}`, fingerprint matches. Otherwise `conflict`.
2. Count live grants: `entitlements` where `source = 'comp'` and `notes = 'comp:' + code` (lines 63-64, with an `isolation-ok:` justification).
3. Read the erased-consumption receipt.
4. Consistency (line 66): with an erased receipt, `redeemed` must be 1 and there must be no grant; without one, the grant count must equal `redeemed`. Otherwise `conflict`.
5. Read and validate the withdrawal receipt: `withdrawnAt` between `issuedAt` and `now`, same manifest hash.
6. A withdrawal requires `redeemed === 0` and `expires_at` at exactly epoch 0 (line 75). No withdrawal requires `expires_at === null` (line 77). Otherwise `conflict`.
7. State (line 80):

   ```ts
   state: withdrawal ? "withdrawn" : row.redeemed === 1 ? "claimed" : "available"
   ```

| State | Means |
|---|---|
| `available` | `redeemed = 0`, no withdrawal receipt, `expires_at` null. |
| `claimed` | `redeemed = 1`, and either exactly one live grant or an erased-consumption receipt. "Consumed capacity, including a subsequently erased claim." |
| `withdrawn` | Withdrawal receipt present, `redeemed = 0`, `expires_at = epoch 0`. |

Any inconsistency throws `VenueIssuanceError("conflict")` for the **whole issuance**, not just the bad code. A console list that reads back several plans from one issuance must handle one throw taking the batch down.

The console maps these with `deriveVenuePlanState({ capacity, send })` (`src/lib/venue-console/model.ts:100`): capacity wins, so `claimed` is `redeemed` and `withdrawn` is `withdrawn`; only an `available` plan consults the plan row's send state.

### 4.4 The provenance seam (do not surface)

`readCanonicalVenueClaim(reader, { entitlementId }): Promise<CanonicalVenueClaim | null>` (`canonical.ts:93`) returns `userId`, `workspaceId`, `entitlementId`, `grantStartsAt`, `grantEndsAt`. It is an internal seam for sponsored-use capture. Every one of those fields is forbidden in a venue response by `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218`). It also returns `null` once a claim is erased, so it cannot serve "started on" for an erased couple either.

---

## 5. The couple's access term

### 5.1 The rule

`src/lib/venue-access-term.ts` (pure, client-safe; a port of Studio's `src/lib/venue-edition.ts`).

```ts
export const VENUE_EDITION_COUPLE_ACCESS_DAYS = 548;   // line 40
export const VENUE_EDITION_WEDDING_GRACE_DAYS = 90;    // line 43
```

`coupleAccessExpiryMs` (line 92):

```ts
export function coupleAccessExpiryMs(input: {
  redeemedAtMs: number; weddingDateMs?: number | null; mintedDurationDays?: number | null;
}): number
```

```ts
const floorDays = Math.max(VENUE_EDITION_COUPLE_ACCESS_DAYS,
  input.mintedDurationDays != null && Number.isFinite(input.mintedDurationDays) ? input.mintedDurationDays : 0);
const floor = input.redeemedAtMs + floorDays * DAY_MS;
const wedding = normaliseWeddingDateMs(input.weddingDateMs ?? null);
if (wedding == null) return floor;
return Math.max(floor, wedding + VENUE_EDITION_WEDDING_GRACE_DAYS * DAY_MS);
```

In words: **the later of (redemption instant + 548 days) and (wedding day at UTC midnight + 90 days)**. No upper cap. A code minted with more than 548 days raises the floor; fewer never lowers it.

Other exports:

| Symbol | Line | Signature and behaviour |
|---|---|---|
| `normaliseWeddingDateMs` | 56 | `(input: string \| number \| null \| undefined): number \| null`. Accepts only `YYYY-MM-DD` (as UTC midnight) or an epoch floored to its UTC day. Rejects rolled dates. Never defaults to today. |
| `weddingDateLabel` | 74 | `(ms: number \| null \| undefined): string \| null`. The UTC calendar day as `YYYY-MM-DD`. |
| `coupleAccessDurationDays` | 121 | `(input: { issuedAtMs: number; weddingDateMs?: number \| null }): number`. `Math.max(548, Math.ceil((expiry - issuedAtMs) / DAY_MS))`. The mint-time form of the same rule. |
| `extendedCoupleAccessExpiryMs` | 148 | `(input: { currentExpiresAtMs: number \| null; redeemedAtMs: number; weddingDateMs?: number \| null; mintedDurationDays?: number \| null }): number \| null`. `Math.max(current, recomputed)`. Null stays null. Never shortens. |
| `COUPLE_ACCESS_TERM_SENTENCE` | 168 | "Eighteen months from the day you redeem, or three months past your wedding, whichever is later." |

Parity: `src/lib/venue-access-term.test.ts` and golden vectors `src/lib/venue-edition-term.vectors.json`, duplicated verbatim in both repositories and checked by `scripts/check-venue-term-parity.mjs`. Sample vectors: redeemed `2027-03-01T10:00:00Z` with wedding `2028-09-16` expires `2028-12-15T00:00:00.000Z`; with no date expires `2028-08-30T10:00:00.000Z`.

### 5.2 The database half (`src/server/db/couple-access-term.ts`)

| Symbol | Line | Signature and behaviour |
|---|---|---|
| `CoupleAccessDb` | 23 | `LibSQLDatabase<typeof schema>` |
| `isVenueEditionCompNotes` | 40 | `(notes: string \| null): boolean` |
| `compRedemptionExpiresAtMs` | 70 | `(input: { venueEdition: boolean; durationDays: number; redeemedAtMs: number; weddingDateMs: number \| null }): number`. A venue edition delegates to `coupleAccessExpiryMs` with `mintedDurationDays: input.durationDays`. Any other code is flat `redeemedAtMs + durationDays * DAY_MS`. |
| `weddingDateMsForWorkspace` | 95 | `(database: Pick<CoupleAccessDb, "select">, workspaceId: string): Promise<number \| null>`. Reads `workspaces.primary_date`, and only when `contextType === "wedding" \|\| activeDomain === "wedding"`. |

`couple-access-term.test.ts` holds source contracts: `comp.ts` must match `/await claimCompEntitlement\(db/`; `comp-redemption.ts` must contain `compRedemptionExpiresAtMs(`, `weddingDateMsForWorkspace(` and `from "./couple-access-term"`; and there must be no flat `durationDays * DAY_MS` on the redeem path.

### 5.3 Which wedding date is an input

At claim time the only date used is **the couple's own project date**, `workspaces.primary_date` of the project they redeem into (`comp-redemption.ts:66`). The date the venue types when making a plan is not an input to anything today:

- `executeVenueIssuance` hard-codes `durationDays: 548` (`store.ts:30`).
- `parseManifest` rejects any other value (`protocol.ts:56`).
- `readCode` rejects any other value (`canonical.ts:52`).

So a venue-entered wedding date cannot lengthen a grant. ADR-009 section 5 names the paired protocol change that would allow it (a manifest term of 548 or more, computed by `coupleAccessDurationDays`) and says it is not approved, and that until it is "the interface must not make the promise."

What the console can truthfully say about a started plan today: **at least started day + 548 days**. The true end may be later, because the couple's own date can push it, and the venue must not be told that date (ADR section 4: "the couple's own date is never an input").

`src/lib/venue-console/model.ts` has no function that computes how long a started plan runs. It would be new.

If you compute a display figure from a calendar day rather than the stored instant, use the UTC day. A local-midnight instant used as `redeemedAtMs` shifts the result by the offset.

### 5.4 The only later writer of `expires_at`

`src/server/db/sponsored-wedding-date.ts:53`

```ts
export async function updateSponsoredWeddingDate(
  database: CoupleAccessDb, input: WeddingDateUpdate & { actorUserId: string }, now = new Date(),
): Promise<WeddingDateResult>
```

One immediate transaction: requires `manageProject` and a revision match, updates `workspaces.primaryDate` and `revision` (line 69), then for each sponsored grant on that project extends with `extendedCoupleAccessExpiryMs({ currentExpiresAtMs, redeemedAtMs: row.startedAt.getTime(), weddingDateMs, mintedDurationDays: row.durationDays })` (line 78). It skips revoked grants (`currentMs <= 0`), grants that start in the future, and recipients who lost membership or began deletion. The term only ever moves later.

`readSponsoredWeddingDate(database, { projectId, actorUserId }, now?)` is at line 38.

---

## 6. `workspace_sponsorships`

Definition: `src/server/db/schema.ts:415-452` (migration `drizzle/0014_current_schema_baseline.sql:310-330`).

| Column | Notes |
|---|---|
| `id` | primary key |
| `workspace_id` | not null, references `workspaces.id` with `onDelete: "cascade"` |
| `sponsor_id` | not null. In practice the sponsor **slug**, not an HQ sponsor id (see writer below). |
| `sponsor_ref` | nullable; the writer sets null |
| `entitlement_ref` | nullable; the writer sets `"sha256:" + sha256(code)` |
| `status` | `"active" \| "revoked" \| "expired"`, default `active`, SQL check |
| `consented_metadata` | JSON `{ activationLabel?: string; primaryDate?: string }`, default `'{}'`, `json_valid` check |
| `metadata_version` | default 1 |
| `consent_receipt_id` | not null; `"consent-" + uuid` |
| `consented_at` | not null |
| `revoked_at`, `created_at`, `updated_at` | |

Indexes: `(workspace_id, status)` and `(sponsor_id, status)`.

What it holds: a couple's recorded consent to tell a sponsor that an activation happened, plus at most a label and a date the couple agreed to share.

What it confers: **nothing.** The schema comment (lines 410-414): "Commercial sponsorship is deliberately orthogonal to content access. Nothing in this row grants membership, and private content must never be copied into `consentedMetadata`." No membership, no entitlement, no authorisation.

- Only writer: `src/server/actions/planning.ts:832-846`, inside `completeContextualOnboardingAction`, gated by `requirePlanningFeature("contextualOnboarding")`. `normalizeSponsor` (lines 964-989) requires `wedding_season`, `consentGranted === true`, and verifies through `detectVenueWelcomeForLegacyPlanning(actorUserId)`.
- Only reader: `listSponsorActivationDTOs(sponsorId: string): Promise<readonly SponsorActivationDTO[]>` at `src/server/planning/queries.ts:225-245` ("Trusted partner-service query... Sponsorship is not auth."). The DTO (`src/lib/planning/sponsorship.ts`) is `{ activationId, sponsorReference, status, activationLabel, primaryDate, consentedAt, revokedAt }`; label and date are returned only while `status === "active" && metadataVersion === 1` and the consent receipt id is non-empty.
- `claimCompEntitlement` does not write it. A canonical venue redemption leaves no row here.

For the console: this table is not a source for plan state, started day or anything a plan row needs. It is a legacy consent record on a flagged onboarding path. Do not join it to plans, and do not treat `sponsor_id` as an organisation id.

---

## 7. The shared timeline

`VenuePlanView.sharedTimeline` (`src/lib/venue-console/model.ts:190-191`) is "True only while the couple chooses to share their timeline with the venue." **No data model backs that today.**

What exists is the Timeline module's audience publication, in a separate Timeline libSQL database:

- Flag: `SIGNAL_AUDIENCE_TIMELINE_ENABLED`, read by `audienceTimelineEnabled()` (`src/modules/timeline/server/audience-timeline.ts:62-66`); also `audienceTimeline` in `src/lib/planning/flags.ts:15`. It gates creating new publications.
- Tables (`src/modules/timeline/server/db/timeline-schema.ts`):
  - `timelinePublications` (489-529): `id`, `workspaceSlug`, `sourceWorkspaceId` (the Tasks project id), `label`, `primaryDate`, `audienceKind: "class" | "module" | "couple"`, `timezone`, `state: "draft" | "published" | "unpublished"`, `publishedAt`, `unpublishedAt`, `qualifiedViewCount`.
  - `timelinePublicationItems` (531-561).
  - `audienceShares` (563-588): `publicationId`, `tokenHash` (sha256 only), `state: "active" | "revoked" | "expired" | "rotated"`, `version`, `expiresAt`, `revokedAt`, `visitCount`.
  - `audienceViewReceipts` (597-613).
- Share: `publishAudiencePublication(publicationId, workspaceSlug, expiresOn): Promise<string>` (line 506) sets `state: "published"` and mints a share, returning the raw token once (URL `/s/<token>`). `rotateAudienceShare` (line 568).
- Revoke: `revokeAudienceShares` (line 610) and `unpublishAudiencePublication` (line 617).
- Owner actions (`src/modules/timeline/server/actions/audience-timeline.ts`): `publishAudiencePublicationAction` (270), `rotateAudienceShareAction` (301), `revokeAudienceShareAction` (332), `unpublishAudiencePublicationAction` (349). All require `workspace.ownerUserId === userId`.
- Read: `resolveAudienceTimeline(rawToken)` (769), `resolveAudienceTimelineDigest(tokenHash, publicationId)` (800).

This is a **bearer link**: anyone holding the link reads it. It is not addressed to a venue, and publishing it is not consent to the venue.

The code says so directly. `src/modules/timeline/server/provision-workspace.ts:85-88`: "No publication. No share token. No venue-visible anything: the venue has no read path to any Timeline table". `unpublished-timeline-boundary.test.ts:219-248` pins that `src/app/api/internal/partner-stats/route.ts` mentions no Timeline table and that the audience DTO never contains `"sponsor"`, workspace ids or slugs.

What a venue-side read would have to do if it were built on this: plan to code to grant to `workspace_id`, then across to the Timeline database by `timeline_publications.source_workspace_id`. That walks through the couple's project id and a second database, and a published link would then be reinterpreted as consent it was never given as. Do not build it that way without a founder decision on the consent model. Until then `sharedTimeline` should be `false` for every real plan.

Timeline erasure: `eraseForUser(clerkId)` in `src/modules/timeline/server/timeline-gdpr.ts` deletes `audienceShares` and `timelinePublications` for the user's workspaces.

---

## 8. Account and data erasure

### 8.1 The pipeline

1. `POST src/app/api/account/delete/route.ts`: `auth()`, then `beginAccountDeletion(userId)`, `deleteAccountForUser(userId)`, `client.users.deleteUser(userId)`. The order is pinned by `src/server/account-deletion-lifecycle-contract.test.mjs`. `src/app/api/webhooks/clerk/route.ts:206-207` does the same for a Clerk-driven deletion.
2. `beginAccountDeletionWith(database, clerkId)` (`src/server/account-deletion-lifecycle.ts`) upserts the tombstone in `meta` then calls `queueUsageErasure`. The tombstone outlives the account. `hasAccountDeletionStartedWith(database, clerkId): Promise<boolean>` reads it.
3. `deleteUnifiedAccountDataWith(database, clerkId, opts)` (`src/server/account-unified-erasure.ts`) erases Notes, Timeline and Signal in parallel (`Promise.allSettled`), then Tasks via `eraseAccountData`, revokes tokens, and throws `UnifiedAccountErasureError` naming failed modules so the Clerk delete cannot run.
4. `eraseAccountData` (`src/server/account-erasure.ts:164`):

   ```ts
   export async function eraseAccountData(
     database: ErasureDb, clerkId: string, options: AccountErasureOptions = {},
   ): Promise<AccountErasureReceipt>
   ```

### 8.2 The rule that matters most

The file header: erasure "does NOT lean on FK cascade". libSQL over Turso's stateless HTTP protocol does not reliably keep `PRAGMA foreign_keys = ON` per request, so **every child row is deleted explicitly**. The test suite builds its database with `PRAGMA foreign_keys = OFF` on purpose (`src/server/db/memory-test-db.ts:27-39, 75-87`; `account-erasure.test.ts`), and a second test (line 446) runs with foreign keys on.

A new table that relies on `ON DELETE CASCADE` alone will leak rows in production and will be caught by nothing unless it is added to the test's lists (8.5).

### 8.3 Order inside `eraseAccountData`

1. Resolve `users.id` by `clerkId`. No user row: return without writing (idempotent).
2. Fail if a DM exists; open provider tokens; collect owned workspaces.
3. Install the account-erasure fence in `meta` (yields to a live Project deletion). Drive custody and revocation.
4. **Per owned workspace** (lines 877-954): conversations, share links and visits, activities, comment tables, resources, wedding guests and households, drive grants, storage, notifications, tasks, then
   `eraseEntitlementsInTransaction(tx, eq(entitlements.workspaceId, wsId))` (line 937), pending invites (939), `board:<ws>:%` and project meta keys, workspace members (951), the workspace.
5. **The user's footprint elsewhere** (lines 963-993): conversation footprint, assistant runs sanitised (`actorId: null`, payloads nulled, `status: "erased"`), comment outbox, attention and receipts, activities, resources added, notifications, notification preferences, user preferences,
   `eraseEntitlementsInTransaction(tx, eq(entitlements.userId, userId))` (line 987), `pendingInvites` where `invitedByUserId` or `acceptedByUserId` is the user (989, 992).
6. **Final atomic `database.batch([...])`** (lines 1031-1076): hand back surviving project-delete operations, delete drive grants to the user, account storage, provider connections, `workspaceMembers` where `userId` (1072), the fence row, and `users` last (1075).

### 8.4 What happens to a redeemed venue plan on erasure

`src/server/venue-issuance/erasure.ts:14`

```ts
export async function eraseEntitlementsInTransaction(
  transaction: Pick<VenueIssuanceDb, "select" | "insert" | "delete">, scope: SQL,
): Promise<void>
```

For each grant in scope that is bound to a canonical issuance (its code's notes carry `venue_issuance`):

- validates (`redeemed === 1`, `expires_at` null, tier wedding, exactly one claim and it is this grant, no withdrawal, no prior erased receipt), otherwise throws `VenueIssuanceError("conflict")` (lines 38-40);
- inserts the erased-consumption receipt (lines 41-44): "Capacity history only: contains no recipient, project, grant or bearer.";
- then `DELETE FROM entitlements WHERE scope` (line 46).

Legacy codes with no `venue_issuance` binding are skipped. `src/server/venue-issuance/erasure.test.ts` proves: after `eraseAccountData` the user and grant are gone, `readCanonicalVenueClaim` is null, the receipt contains none of the clerk id, project ids, entitlement id or code, and the readback still says `claimed`. Sibling codes can still be withdrawn. The receipt and the grant deletion roll back together.

So from the venue's side, **an erased couple's plan stays `redeemed`**, with its capacity spent. The function returns `void`: it does not report which issuance or licence code it touched.

The same function is also called from project deletion: `src/server/projects/project-deletion-rows.ts:112` (`deleteProjectRowsInTransaction`). A couple deleting only their project has the same effect on the plan as deleting their account.

### 8.5 What the five new tables must do

ADR-009 section 1: "Two invariants are enforced in the member service rather than by a trigger, because account erasure must never be blocked: a venue keeps at least one owner, and the event record is never updated. An erased staff member's entries stay and read \"a former member\"."

Rules, each from something read:

1. **No trigger and no constraint may block a delete or update that erasure needs.** No "at least one owner" trigger on `organisation_members`. No "never update" trigger on `organisation_events`. The service enforces both (`wouldLeaveNoOwner`, `model.ts:60`).
2. **No foreign key that blocks `DELETE FROM users`.** The existing precedent for actor columns is no foreign key at all: `entitlements.user_id`, `pending_invites.invited_by_user_id`, `workspace_events.user_id`. `workspaces.owner_user_id` references users with no `onDelete`, which works only because the workspace is deleted first. For staff actor columns on plans and events, use a nullable column with no foreign key (or `ON DELETE SET NULL`) **and** an explicit update in erasure. For `organisation_members.user_id`, an explicit delete.
3. **Add explicit statements to `eraseAccountData`.** Cascades are not relied on. Minimum:
   - `organisation_members`: delete where `user_id = userId`. Best placed in the final atomic batch beside `workspaceMembers` (line 1072), so membership and the user row go together.
   - `organisation_events`: set the actor column to null where it is the user. The row stays.
   - `organisation_plans`: set any "made by" or "last sent by" staff column to null where it is the user.
   - `organisation_invitations`: delete or null rows the user sent or accepted (the precedent at lines 989-992 deletes `pendingInvites` by inviter and by accepter).
4. **Read erased actors as a former member.** The constant exists: `export const FORMER_MEMBER = "A former member";` at `src/lib/projects/project-files.ts:55`. Read-time fallbacks elsewhere use `names.get(id) ?? "Former member"` (`src/lib/projects/project-analytics.ts:369, 404, 427`; `src/server/conversations/service.ts:139`). Resolve names at read time from a nullable actor id; never store a display name on an event row. The identity-free tombstone convention is in `src/server/conversations/account-lifecycle.ts` (for example `tx.update(comments).set({ userId: null, ... body: null, deletedAt: ... })`).
5. **Refuse console writes once deletion has begun.** Call `hasAccountDeletionStartedWith(tx, userId)` inside each member-service and plan-service writer transaction, as the claim does (`comp-redemption.ts:56`). Otherwise a write can land between the tombstone and the sweep.
6. **Add every new table to the erasure test.** `src/server/account-erasure.test.ts` has a `residual` list (lines 299-329, zero rows for the target) and a `survivors` list (lines 341-371, exact bystander counts). A table in neither list is unverified. `workspace_events` and `workspace_sponsorships` are in neither today.
7. **Consider the Art. 20 export.** `exportAccountData(database, clerkId)` in `src/server/account-export.ts` includes memberships, entitlements and pending invites. A staff member's organisation memberships are the same kind of data.
8. **The venue-typed address is personal data about the couple, not the staff member.** It sits on `organisation_plans` and is not reachable from the couple's user id by any column. Erasing the couple's account does not find it. The only moment the link exists is inside `eraseEntitlementsInTransaction`, which reads `venue_issuance.issuanceId` and `licenseCodeId` (lines 23-28) but returns `void` and may not import venue-console code (section 10.1). Clearing the address at that moment needs either a changed return value consumed by the caller in `account-erasure.ts`, or a console-side sweep keyed on the erased-consumption receipt. How long the address is kept is founder question 5 in ADR-009 and is open.

### 8.6 Existing gaps, observed and not to be copied

- `eraseAccountData` has no statement for `workspace_events` or `workspace_sponsorships` on owned workspaces (a grep of the file for `sponsor` and `workspaceEvents` returns nothing). The project-deletion path does delete both (`project-deletion-rows.ts:117-121`). `workspace_sponsorships` has a cascade foreign key, which is not relied on; `workspace_events` has no foreign key.
- `pending_invites` stores a plaintext token and is erased by inviter, accepter or workspace, never by the invited address.
- `src/server/db/reconcile-entitlements.ts` mirrors live grants to the shared `signal-entitlements` store with `sourceRef: row.notes` (that is, `comp:<CODE>`) and `userClerkId`. Whether that mirror is cleaned on erasure was not read.

---

## 9. The venue-never-a-collaborator test

`src/server/venue-never-a-collaborator.test.ts` (292 lines). It pins behaviour and source text.

Behaviour, against an in-memory database built from the migration ledger:

- A `workspace_sponsorships` row grants no membership (`SELECT COUNT(*) FROM workspace_members WHERE user_id LIKE 'sponsor%'` is 0).
- An invited spouse becomes a member and the sponsorship row is untouched.
- A `pending_invites` row with role `"venue"`, `"sponsor"`, `"coordinator"`, `"planner"`, `"admin"` or `""` clamps to `member` (`row.role === "owner" ? "owner" : "member"`).
- Sponsor references (`"sponsor-glenmara"`, `"glenmara-house"`, `"spon-1"`) are not invite tokens.

Source text:

| File | Must | Must not |
|---|---|---|
| `src/server/db/schema.ts` | match `/role: text\("role"\)\.\$type<"member" \| "owner">\(\)/` and `/role: text\("role"\)\.\$type<"owner" \| "member">\(\)/` | |
| `src/server/actions/settings.ts` | contain `inviteRole === "owner" ? "owner" : "member"` (527) and `invite.role === "owner" ? "owner" : "member"` (827) | contain `role = "venue"`, `role: "venue"`, or the same for `"sponsor"`, `"coordinator"`, `"supplier"` |
| `src/server/planning/queries.ts` | | in the 1400 characters after `export async function listSponsorActivationDTOs`: `workspaceMembers`, `workspace_members`, `pendingInvites`, `pending_invites`, `tasks`, `notes`, `comments`, `attachments`, `shareLinks` |
| `src/lib/planning/sponsorship.ts` | | contain `workspaceMembers` or `role` |
| `src/server/db/membership.ts` | keep `const isUnlimited = ... tier === "wedding"` and `max: isUnlimited ? null : FREE_WORKSPACE_MEMBER_CAP` | |
| `src/app/invite/[token]/page.tsx` (comments stripped) | | contain `"editing guests"`, `"on Free"`, `"on Team"`, `"seats"`, `"seat"`, `"pricing"`, `"Upgrade"`, `"€"`, `"No card"`, `"trial"` |

How a new organisation membership table stays clear:

1. Put organisation roles in **`organisation_members`**, its own table, defined so the two `role` regexes above still match exactly two existing lines. A new `role` column typed `"owner" | "coordinator" | "viewer"` does not match either regex and does not break them, but do not edit the two existing role columns.
2. Put the service in its own module (for example `src/server/venue-console/`). **Never** write `"coordinator"` or `"venue"` as a role literal in `src/server/actions/settings.ts`: `role: "coordinator"` there fails the test.
3. Never insert a venue person into `workspace_members` or `pending_invites`. Organisation invitations get their own table (`organisation_invitations`) and their own route, not `/invite/[token]`.
4. Do not add code within 1400 characters after `listSponsorActivationDTOs` in `planning/queries.ts`, and do not add organisation logic to `src/lib/planning/sponsorship.ts`.
5. Keep venue capability separate from project capability: `VENUE_ACTIONS` (`model.ts:20-30`) contains nothing that reads inside a plan, and `model.test.ts:21-27` rejects any action name matching `/task|note|guest|budget|file|chat|collaborator|project|workspace/i`.

---

## 10. Structural tests that decide where console code may live

### 10.1 Redemption and issuance never read the console

`src/lib/venue-console/flags.test.ts:47-66`. These files must not contain `VENUE_CONSOLE_ENABLED` and must not match `/venue-console/`:

- `src/server/actions/comp.ts`
- `src/server/db/comp-redemption.ts`
- `src/server/db/couple-access-term.ts`
- `src/lib/venue-issuance/protocol.ts`
- `src/lib/venue-issuance/service-auth.ts`
- `src/app/api/internal/venue-issuance/route.ts`
- every non-test `.ts` in `src/server/venue-issuance/` (so `store.ts`, `canonical.ts`, `handler.ts`, `erasure.ts`)

Consequences:

- The claim transaction cannot write `started_on` or a `plan_redeemed` event through any import whose path contains `venue-console`.
- `eraseEntitlementsInTransaction` cannot call console code to clear a plan's address.
- The direction of dependency is one way: console code may import `executeVenueIssuance`, `readManifest`, `readCode`, `readback`; they may not import it.

Lines 69-78: `route.ts`, `handler.ts` and `store.ts` must not match `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`. The console resolves the session and the organisation **before** calling `executeVenueIssuance`, in its own module.

Flags (`src/lib/venue-console/flags.ts`): `VENUE_CONSOLE_ENV_KEY = "VENUE_CONSOLE_ENABLED"`; `isVenueConsoleEnabled(env)`; `resolveVenueConsoleGate(env): { entryVisible, writesAllowed }`; `canVenueConsoleIssue(env)` also needs `VENUE_ISSUANCE_ENABLED === "true"` and `VENUE_ISSUANCE_ENVIRONMENT` of `internal_test` or `production`. Off in production by default, on in test and development.

### 10.2 Tenant scope

`src/server/tenant-scope-rules.mjs` and `src/server/tenant-scope.test.mjs`. There is no database row-level security; scope is a hand-written predicate plus this static gate.

- Governed tables include `entitlements`, `workspaceSponsorships`, `workspaceMembers`, `pendingInvites`. `compCodes`, `users`, `meta` are `globalTables`.
- Every `.select(...).from(<governed>)` must show a strong token (`workspaceId`, `userId`, `sponsorId`, and others) after `.from(`, or a weak token (`.id`, `.token`, `.slug`, `.code`, `.email`) inside `.where(`, or carry an `isolation-ok:` comment in the same statement.
- Drift test: any table in `schema.ts` that declares `"workspace_id"` must be in the governed list. The five new tables should not have a `workspace_id` column at all (ADR: a plan never holds the project), which also keeps them out of this drift rule.
- The cross-tenant grant read for "started on" (section 3) needs its `isolation-ok:` justification. Copy the form at `canonical.ts:60-62`.

### 10.3 The venue view allowlist

`src/lib/venue-console/model.ts`: `VENUE_PLAN_VIEW_KEYS` (158-171), `toVenuePlanView` (194), `VENUE_FORBIDDEN_KEY_PATTERN` (218), `collectKeys` (222). Anything sent to a venue goes through `toVenuePlanView`; `model.test.ts:93-109` fails if a response carries another key. `startedOn` is "A calendar day, not an instant" (line 186).

### 10.4 Suppression

`behaviourTotal(count)` withholds under 3 (`model.ts:253`); `venueRate(numerator, denominator)` withholds under 5 (`model.ts:259`). The existing `src/app/api/internal/partner-stats/route.ts` applies **no** floor (its header cites risk R-027) and is pinned by `partner-stats-boundary.test.mjs`; do not reuse its response for a venue screen.

---

## 11. Step lists

### 11.1 Derive a plan's state and started day for the list

1. Load the organisation's `organisation_plans` rows (own-row predicate: organisation id).
2. Group by `issuance_id`. For each: `manifest = await readManifest(db, issuanceId)`, then `rb = await readback(db, manifest, Date.now())`. Catch `VenueIssuanceError`; a `conflict` covers the whole issuance.
3. For each plan find `rb.codes` by `licenseCodeId`; `capacity = code.state`.
4. `state = deriveVenuePlanState({ capacity, send })` with `send` from the plan row.
5. If `capacity === "claimed"` and the plan row has no stored started day: run the scoped grant read in section 3, convert `startedAt` to a calendar day in the chosen timezone, persist it on the plan row and append a `plan_redeemed` event, in one transaction and idempotently (only where the stored day is null).
6. If the grant is gone (erased) and no day was stored, `startedOn` is null while `state` is `redeemed`. The screen must tolerate that.
7. Build the response with `toVenuePlanView`. Never include `code`, `codeFingerprint`, `userId` or `workspaceId`.

### 11.2 Show how long a started plan runs

1. Take the stored started day.
2. Compute `started + VENUE_EDITION_COUPLE_ACCESS_DAYS` days (import the constant from `src/lib/venue-access-term.ts`; do not restate 548).
3. Present it as "at least", per ADR section 4.
4. Do not feed the venue-entered wedding date into `coupleAccessExpiryMs` and present the result as the plan's end: the grant was not computed from that date (5.3). Only do so if ADR section 5 is approved and the manifest term changes with it.
5. Never read `entitlements.expires_at` or `workspaces.primary_date` for a venue response; both are the couple's.

### 11.3 Withdraw a plan

1. Check `canWithdrawPlan(state)` (`model.ts:109`).
2. Call `executeVenueIssuance(db, { operation: "withdraw", issuanceId, manifestHash, licenseCodeId }, environment)`.
3. `already_claimed` means the couple got there first: show the plan as started, not as an error.
4. Take `withdrawnAt` for the row from the console's own clock at the successful call; the readback returns state only.

### 11.4 Add the new tables without breaking erasure

1. Migration `0048`, additive only. No triggers. No foreign key from an actor column to `users`. No `workspace_id` column.
2. In `eraseAccountData`: add the explicit delete of `organisation_members` and the null-outs in section 8.5 rule 3.
3. In each console writer: check `hasAccountDeletionStartedWith` inside the transaction.
4. In the last-owner path: enforce with `wouldLeaveNoOwner` in the service for user actions only. Erasure bypasses it by design.
5. Extend `account-erasure.test.ts` `residual` and `survivors` with the new tables, and add a case where the erased user is a venue's only owner.
6. Add the read-time `FORMER_MEMBER` fallback where an event's actor is null.

---

## 12. Reuse

| Symbol | File | Use |
|---|---|---|
| `executeVenueIssuance` | `src/server/venue-issuance/store.ts:13` | Issue, read back and withdraw, in process. |
| `readManifest`, `readCode`, `readback` | `src/server/venue-issuance/canonical.ts:39, 49, 56` | Read-only capacity state inside a console read. |
| `VenueIssuanceError`, `manifestHash`, `venueCodeFingerprint`, `MAX_VENUE_CODES`, `parseManifest` | `src/lib/venue-issuance/protocol.ts` | Build and validate manifests; map error codes. |
| `VENUE_EDITION_COUPLE_ACCESS_DAYS`, `VENUE_EDITION_WEDDING_GRACE_DAYS`, `coupleAccessExpiryMs`, `coupleAccessDurationDays`, `normaliseWeddingDateMs`, `weddingDateLabel`, `COUPLE_ACCESS_TERM_SENTENCE` | `src/lib/venue-access-term.ts` | The term rule and date validation. Client-safe. |
| `deriveVenuePlanState`, `canWithdrawPlan`, `toVenuePlanView`, `VENUE_FORBIDDEN_KEY_PATTERN`, `collectKeys`, `behaviourTotal`, `venueRate`, `wouldLeaveNoOwner`, `safeVenueEventPayload` | `src/lib/venue-console/model.ts` | The console's pure rules. |
| `hasAccountDeletionStartedWith` | `src/server/account-deletion-lifecycle.ts` | Refuse writes for an account being erased. |
| `eraseAccountData` | `src/server/account-erasure.ts:164` | Where the new explicit deletes and null-outs go. |
| `FORMER_MEMBER` | `src/lib/projects/project-files.ts:55` | The label for an erased staff member. |
| `freshMemoryDb`, `freshFileDb` | `src/server/db/memory-test-db.ts` | Test databases built from the migration ledger. |
| `claimCompEntitlement` | `src/server/db/comp-redemption.ts:35` | In tests only, to drive a plan to `claimed`. Never call it from console code. |

---

## 13. Risks

1. **Started day lost on erasure.** It lives only on the grant. If the console has not persisted it before the couple erases, the plan reads `redeemed` with no day.
2. **Promise of a term the grant does not have.** The manifest term is fixed at 548. Showing wedding date plus 90 days as the plan's end, from the venue-entered date, states something the code does not do.
3. **Leaking the couple's date.** The real `expires_at` reflects the couple's own project date. Showing it, or a figure derived from it, tells the venue a date the couple did not give them.
4. **Erasure blocked or leaking.** A trigger, a restricting foreign key, or a cascade-only cleanup on any new table either blocks a deletion or leaves rows behind in production, where foreign keys are not reliably enforced.
5. **Venue-typed address outlives the couple.** No column links it to the couple's account, so the sweep cannot find it.
6. **Flag coupling.** Any import of venue-console code into the claim, the term or the issuance store fails `flags.test.ts` and, worse, would let a switched-off console break redemption.
7. **Whole-issuance conflict.** One inconsistent code makes `readback` throw for every plan in that issuance.
8. **Cross-tenant grant read.** The "started on" read must project the timestamp only and carry an `isolation-ok:` justification; a wider projection puts `userId` or `workspaceId` one spread away from a venue response.
9. **Shared timeline with no consent model.** Wiring `sharedTimeline` to the audience publication treats a public-by-link share as consent to the venue and crosses into the Timeline database through the couple's project id.
10. **Role literals in the wrong file.** `role: "coordinator"` in `settings.ts`, or a venue person in `workspace_members` or `pending_invites`, fails the collaborator test and breaks the boundary it exists for.
11. **Reusing partner-stats.** It has no suppression floor.

---

## 14. Not established from the code

Open decisions:

- Where and when `started_on` and the `plan_redeemed` event are written, given the claim path cannot import console code: lazily on console read, or by a scheduled reconcile. Not decided in anything read.
- Which timezone defines "the calendar day the couple started" (UTC, as the existing helpers do, or Irish time, as the review fixture shows).
- Whether a persisted started day, the label and the venue-typed address may remain after the couple is erased, and for how long (ADR-009 founder question 5).
- What happens to a venue whose only owner is erased. The ADR says erasure is never blocked; it does not say what state the venue is left in.
- Whether ADR-009 section 5 (a manifest term of 548 or more) is approved (founder question 4). Not approved as of the ADR read.
- What data model and consent step back "the couple shares their timeline with the venue".
- The sources for the `addedDate` and `activeThisMonth` totals in `src/lib/venue-console/review-fixture.ts`. No venue-safe source was found; `workspaces.primary_date` and activity are the couple's.

Not read, or not read in full:

- `src/server/db/ensure-user.ts`; the capability internals of `src/server/actions/project-authz.ts`; `src/lib/venue-issuance/service-auth.ts`; `src/app/api/internal/venue-issuance/route.ts`; the body of `src/server/db/apply-template.ts`; `src/server/partner-stats-boundary.test.mjs`.
- Whether the shared `signal-entitlements` mirror written by `reconcile-entitlements.ts` is cleaned on erasure.
- Studio's side of the term rule (`src/lib/venue-edition.ts`) beyond what the App's header and vectors say about it.
- No Next.js documentation page was consulted: no finding here depends on framework behaviour beyond the observation that `/redeem/[code]` redeems during a Server Component render.
