# Judge: correctness against the code

Lens: is each design right about the App as it is today? Checked against the App's `feat-venue-console` checkout at `86971d49`. Paths below are relative to the App root unless they start with `evidence/`, which means this proof folder, `docs/projects/venue-console/evidence/`. (Proof-folder copy: only local paths were rewritten, the design session's scratch folder as `evidence/`; `evidence/README.md` lists which of its files are committed.)

Where a design and the code disagree, the code wins. "Not verified" means I did not read or run it.

## Ranking

1. **invariants**: 8.5
2. **operations**: 7
3. **journeys**: 5.5

## What I ran

All runs were local, used temporary files or memory only, and made no network calls.

1. **`evidence/judge-probes/apply-design-sql.mjs`, run on each design.**
   - It takes the design's `0048` SQL and its receipt proofs and applies them the way `scripts/db/migrate.mjs` `atomicWrite` does (`:287-308`). That means one `client.batch` holding every chunk plus the proof guard statements (`:264-285`), with foreign keys on. The guard runs each proof as `SELECT value FROM (<proof>) LIMIT 1`.
   - It also replays the same file the way `src/server/db/memory-test-db.ts:31-39` does: `executeMultiple`, foreign keys off.
   - Result: all three apply cleanly both ways, and every proof passes.
     - invariants: 19 chunks, 19 proofs.
     - journeys: 21 chunks, 20 proofs.
     - operations: 19 chunks, 19 proofs.
   - Every proof is a single `SELECT ... AS value` with no semicolon. That is what the validator requires (`scripts/db/migration-ledger.mjs:116-126`).
   - `pragma_foreign_key_list(...) WHERE ...` is accepted. It already appears in `drizzle/receipts/event-purchase-designations-2026-09-05.json`. Operations had marked this form unverified; it is fine.
2. **`evidence/judge-probes/json-join.mjs`.**
   - This runs journeys' reconcile join (design-journeys.md:996-1003) on libSQL 3.45.1. One comp code has free-text notes and one is a venue code.
   - The unguarded statement fails with `SQLITE_ERROR: malformed JSON`.
   - With `CASE WHEN json_valid(c.notes) THEN c.notes END` added, it returns the plan.
3. **The invariants spikes, re-run.**
   - `evidence/spike-0048-sql.mjs design-invariants.md` returned `{chunks:19, proofs:22, refused:26, accepted:14, problems:[]}`, which matches the design's own report.
   - `evidence/spike-sequential-savepoints.mjs`: sequential savepoints commit together, and an inner or outer failure rolls back everything.

## Facts every design relies on (verified once)

- **Store.** The 41-line body is `src/server/venue-issuance/store.ts:16-56`, inside `retryBusy` (`:59-67`).
  - A conflicting replay of the same issuance id throws `conflict` at `:22-24`.
  - Withdraw throws `already_claimed` at `:44` and `:51`.
  - Every path ends in `readback(tx, manifest, now)` at `:56`, which walks every code in the manifest (`canonical.ts:58-81`).
- **Nested transactions.** Drizzle turns a nested `transaction()` into a savepoint (`node_modules/.pnpm/drizzle-orm@0.45.2_.../drizzle-orm/libsql/session.cjs:116-127`).
  - Drizzle ignores the `behavior` config at the top level (`:85-86`, `_config` unused).
  - libSQL's own default mode is `"write"` (`@libsql/client/lib-cjs/sqlite3.js:176`), which maps to `BEGIN IMMEDIATE` (`@libsql/core/lib-cjs/util.js:6-8`).
  - So "the top level is IMMEDIATE and the nested store call is a savepoint" is true. B2 is sound in all three designs.
- **Protocol patterns.**
  - Issuance and code ids: `^vi-[a-f0-9]{32}$` and `^vlc-[a-f0-9]{32}$` (`src/lib/venue-issuance/protocol.ts:51-52`).
  - Sponsor id: `^[A-Za-z0-9_-]{1,96}$` (`:71`).
  - Eligibility reference: `^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$` (`:76`). There is no underscore in that character class.
- **Studio sponsor ids.** Studio mints them as `s-` plus 16 hex (the Studio `feat/january-venue-fulfilment` checkout, `src/lib/entitlements-db/venues.ts:27`). Today's real ids have no underscore, but the protocol allows one.
- **Free-text notes.** `comp_codes.notes` is free text on the operator path (`src/server/actions/comp.ts:73`).
- **Migration contract.** There is no parity check between `schema.ts` and the SQL anywhere in the contract (`scripts/check-migration-contract.mjs`, `package.json:49`). Nothing in `src` or `scripts` uses `drizzle-kit/api`.
- **Tenant gate.**
  - Strong tokens: `src/server/tenant-scope-rules.mjs:89-120`.
  - `TENANT_SURFACES`: `:143-256`.
  - Weak-token loop: `:354`.
  - Drift check: `:416-448`.
  - All three designs propose the same edit: a new surface, strong `organisationId` tokens, and a per-surface `weakTokens` override. I traced it against `classifyRead` (`:318-368`) and `driftProblems`. It would work, and no existing test pins the surface count (`src/server/tenant-scope-rules.test.mjs:43-44` only looks surfaces up by id).
- **`/app` gate.** `requireAppAccessTasks` admits allowlisted addresses or a workspace member (`src/server/app-access.ts:35-67`). `resolveProvisionedUserId` creates a personal workspace and owner membership (`src/server/db/ensure-user.ts:57-108`), so a venue-only person passes after their first `getCurrentUser()`.
- **Development email log.** `sendEmail` prints the first 120 characters of the text, or of the HTML when there is no text, in development (`src/server/email.ts:38-48`). All three keep the link and code past character 120.

## invariants (8.5)

The citations are precise and the SQL is proven. I checked more than 40 line references and found only one wrong claim.

**Claims checked and true** (a sample):

- model.ts: `:17`, `:20-30`, `:42-52`, `:60-68`, `:113-128`, `:130`, `:138-143`, `:194-211`, `:218-219`, `:253-263`, `:267-280`, `:287-300`, `:309-319`.
- flags.ts: `:35-39` and `:58-67`.
- store.ts: `:19-34`, `:38-54`, `:59-67`.
- canonical.ts: `:39-83`.
- migration-ledger.mjs: `:62-72`, `:38`, `:97`.
- tenant-scope-rules.mjs: `:89-120`, `:143-256`, `:354`.
- account-erasure.ts: `:1071-1075`. Members are deleted at `:1071-1073`, the fence delete is at `:1074`, and the users delete is at `:1075`.
- account-export.ts: `:211` and `:222`.
- settings.ts: `:646`, `:724-733`, `:785-805`, `:935`.
- wedding-guests.ts: `src/server/actions/wedding-guests.ts:44-76` and `:62-66`.
- email.ts: `:38-48`, with the preview at `:46`.
- share-token.ts: `:72-74`.
- invite-intent.ts: `:2-6`, `:4`, `:8-12`.
- Pins: `experience/critical-fixtures.json:3492`, `:3668`, `:3669`, `:3680`.
- revalidatePath.md: `:42`.
- app-gate-parity: the reading at `:99`, `:111` and `:136-157` is exactly right.

**False claim**

- design-invariants.md:44 says the reference `venue-console:v1:<sponsorId>:r<revision>` "fits the protocol's pattern" (`protocol.ts:54-79`). It does not when the sponsor id contains `_`.
  - The sponsor id may contain `_` (`protocol.ts:71`), but the reference may not (`protocol.ts:76`).
  - The design's own sponsor id CHECK allows `_` (design-invariants.md:101).
  - Its own SQL spike seeds `s_glenmara-1` (`evidence/spike-0048-sql.mjs`).
  - Any venue or fixture with such an id would get `invalid` from `parseManifest` on every give.
  - The Studio minter's `s-` ids (venues.ts:27) do not trip it today, so this is latent rather than fatal.

**Fatal flaws:** none found.

**Best ideas**

- The `CASE WHEN json_valid(c.notes)` guard on the reconcile hint, proved by a probe (design-invariants.md:1045-1046). It is the only design whose reconcile hint is correct for the current data.
- One manifest per plan. Each withdraw or readback touches one code, so one inconsistent sibling cannot block another plan.
- The composite foreign key `(organisation_id, plan_id)` with the scope unique index, so a record row cannot point at another venue's plan.
- The exact `/app` gate reading (:1470), the `json_valid` reasoning, and the fixture-with-foreign-keys-off note (:240).
- Reconcile also records HQ withdrawals made through the signed route (5.6 step 4).
- The SQL, the proofs and both spikes reproduce.

## operations (7)

The reconcile is correct, and the design catches a real bug in the other two. It is wrong about the runner, some line numbers, the model's types, and the cost of withdrawing from a batch.

**False claims**

- **"The runner applies one chunk per batch"** (design-operations.md section 2.6, and "one chunk per `client.batch`" in 2.1).
  - In the code, `atomicWrite` sends every chunk, the proof guards and the ledger rows as one `client.batch` (`scripts/db/migrate.mjs:287-299`, forward entries at `:354-370`).
  - A partial apply cannot happen. The design's concern about how the runner resumes after a partial apply is moot.
- **`STRONG_SCOPE_TOKENS` "(`:89-95`)"**: the array runs to `:120`. **"Timeline entry ends at `:254`"**: it closes at `:255`, and the array closes at `:256` (`src/server/tenant-scope-rules.mjs`). Both are small.
- **`exportAccountData` at `:207` and `userId` at `:218`**: they are at `:211` and `:222` (`src/server/account-export.ts`).
- **The suppression code in section 6.3 (design-operations.md:1010-1023)** returns `{ withheld: false, value }` for `venueRate` and `typicalDays`.
  - The real types are `VenueRate = { numerator; denominator; percent }` and `VenueTotal = { count }` (`src/lib/venue-console/model.ts:238-241`).
  - As written, it does not type-check. The design admits it did not reopen the types.
- **Decision 2: "Withdrawal is already per code ... a batch never has to be withdrawn whole."** The command is per code (`protocol.ts:25`), but the store's withdraw path ends in `readback` over every code in the manifest (`store.ts:56`, `canonical.ts:58-81`).
  - With one manifest per request, withdrawing one plan from a 25-plan batch reads about 100 rows inside the write lock.
  - It fails with `conflict` if any sibling code is inconsistent, for example `canonical.ts:66` or `:77`.
  - The design names this readback property for list reads (decision 15) but not for its own withdraw path. Its reconcile also "skips only that issuance", which is 25 plans when one code is bad.

**Fatal flaws:** none. The batch-wide coupling of withdraw and reconcile is a real robustness weakness that comes from a code fact, but it does not corrupt data.

**Best ideas**

- **The eligibility reference uses the organisation id, which the App owns.** Operations is right that `<sponsorId>` breaks on `_` (`protocol.ts:71` against `:76`). Build the reference from an id that always matches the pattern.
- **Reconcile goes through the canonical readers** (`readManifest`, `readCode` and the exact grant read), so it never calls `json_extract` on `comp_codes.notes`. It is bounded to 25 plans a load with a five-minute `start_checked_at` rotation and a partial index to serve it.
- **The Drizzle declarations match the SQL column for column.** Operations correctly states there is no parity check and tests through Drizzle inserts.
- **The `linkToCopy` fallback matches existing practice** (`src/server/actions/settings.ts:623-629`).
- **Email templates stay in the console**, so the pinned `src/server/email.ts` is not edited.
- **`store.test.ts` is left untouched**, and the new cases go in their own file.

## journeys (5.5)

The migration and the transaction mechanism are sound. The reconcile as written fails silently for every venue, and several claims about the code are wrong.

**False claims**

- **The reconcile join (design-journeys.md:996-1003) is presented as working.** It runs `json_extract(c.notes, ...)` over every `comp_codes` row with no `json_valid` guard.
  - `comp_codes.notes` is free text on the operator path (`src/server/actions/comp.ts:73`).
  - My probe got `SQLITE_ERROR: malformed JSON` for the whole statement (`evidence/judge-probes/json-join.mjs`).
- **"`VenuePlanView`, `VENUE_PLAN_VIEW_KEYS` and `toVenuePlanView` ... have no caller outside tests"** (design-journeys.md:694). `src/lib/venue-console/review-fixture.ts:21` and `:60` call `toVenuePlanView`. The design does rewrite that fixture in the same package, so the plan survives, but the claim is wrong.
- **"every `/app` page calls `requireAppAccessTasks()` and none may call `requireAppAccess()` (`src/server/app-gate-parity.test.mjs:40-45`)"** (design-journeys.md:1321). Lines 40-45 only define the regexes. The test forbids the narrow gate (`:99`, `:111`) and requires the wide gate only on four named pages (`:136-157`).
- **Migration test case 7** (design-journeys.md:594) compares `sqlite_master` with "the SQL Drizzle would create from `schema.ts`".
  - Nothing in the repo produces that SQL without drizzle-kit, which the brief forbids. No `drizzle-kit/api` use exists.
  - drizzle-kit output uses backtick-quoted identifiers (`drizzle/0000_flat_blur.sql:1-2`), while the hand-written file does not. As specified, the test cannot pass.
- **The reference `venue-console:v1:<sponsorId>:r<revision>`** (design-journeys.md:27) has the same latent underscore defect as invariants. The design's own sponsor id CHECK allows `_`.

**Fatal flaw**

- The reconcile is called inside `try`/`catch` with a fixed log line (design-journeys.md:990 and :1331). Once any operator comp code with typed notes exists in the deployment, every venue's reconcile throws and is swallowed.
- Then `started_on`, `start_observed_at` and `plan_redeemed` are never written. Every started plan keeps showing as not started, and the "started" totals stay at zero, with nothing surfaced.
- The fix is one guard, but the design as written is wrong.

**Other risk, not a false claim**

- The HQ directory store imports `@/server/venue-console/{...,staff,...}` (design-journeys.md:812). `staff.ts` imports `session.ts`, which imports `@/server/auth` and `@/server/db` (:788).
- So the signed service route loads the session module transitively. No existing test forbids it (the flags.test.ts auth check covers only the issuance route, handler and store, `src/lib/venue-console/flags.test.ts:69-78`). It still erodes the "service routes know nothing of sessions" separation.

**Best ideas**

- **The most complete migration SQL.** It has id-shape and millisecond-floor CHECKs, `organisation_plan_one_ending`, and the unique partial index on `plan_redeemed`.
- **Proofs that name every CHECK constraint** and count unique indexes separately.
- **The send-state model** with `sending` and `unknown`, and `send_attempt_id`, which is the most honest about an unconfirmed send.
- **Reconcile records a start whose grant was erased, using `erasedConsumptionKey`** (`src/server/venue-issuance/canonical.ts:14-15`). That key exists.
- **The two ADR wording corrections** (D16).

## Advice for the synthesis

**Base it on invariants.** Then:

1. **Transaction.** Keep B2 exactly as all three describe it.
   - Add `executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, ...)` holding the unchanged body of `store.ts:16-56`. `executeVenueIssuance` becomes `retryBusy(() => executeVenueIssuanceOnce(...))`.
   - The console opens the one outer transaction, and its lock retry wraps only that outer transaction.
   - Do not catch a store refusal and commit without the savepoint. That is B1, and it leaves a redeemable code with no manifest.
2. **Manifest per plan (from invariants), not per request.** The store's readback at `store.ts:56` walks the whole manifest, so per-request manifests couple every plan in a batch for withdraw and reconcile. Keep per-plan manifests, and keep invariants' random ids with the `(organisation_id, request_key, request_ordinal)` unique index.
3. **Eligibility reference (from operations).** Build it from an id the App owns and that matches `protocol.ts:76`, such as the organisation id with no underscore in its alphabet.
   - Either way, run `parseManifest` (or the same regex) on the composed reference when HQ provisions a venue, so a bad id is refused at provision and not at the first give.
   - Do not compose it from `sponsorId` as invariants and journeys do.
   - If the organisation id format keeps invariants' `org_` prefix, the reference fails just the same, because `_` is not allowed. Use `org-` or hex only.
4. **Reconcile.** Use operations' approach (canonical readers, bounded batch, `start_checked_at`) or invariants' guarded hint plus canonical confirmation.
   - Never ship journeys' unguarded `json_extract` join.
   - Any statement that touches `comp_codes.notes` must carry the `json_valid` guard, and `reconcile.test.ts` must seed a free-text note.
5. **Migration.** Start from invariants' SQL, which is proven by the runner-shaped probe.
   - Journeys' id-shape and time-floor CHECKs and its named-constraint proofs may be added.
   - Run the result through a probe like `evidence/judge-probes/apply-design-sql.mjs`. The runner wraps each proof as `SELECT value FROM (<proof>) LIMIT 1` inside one batch, so every proof must alias `AS value`.
   - Drop journeys' test case 7. Test the Drizzle declarations through inserts, as operations does.
6. **Types.** Use the real model types, `VenueRate {numerator, denominator, percent}` and `VenueTotal {count}` (model.ts:238-241). Do not copy operations' `value` field.
7. **Tenant gate.** Take the edit all three share: the new surface, strong `organisationId` and `organisation_id` tokens, and `surface.weakTokens ?? WEAK_SCOPE_TOKENS` at `:354`.
   - Waivers are needed only where no strong token appears: the token-hash lookup, the grant read on `entitlements`, and raw reconcile SQL if any. Reads by `userId` or `sponsorId` already pass on strong tokens.
8. **Service separation.** Keep the HQ directory free of session code. Do not let `src/server/venue-directory` import a module that imports `@/server/auth`. Journeys does.
9. **Correct these line numbers if carried over:**
   - operations' tenant-rules and export lines;
   - operations' "one chunk per batch" claim;
   - journeys' parity-test and "no caller" claims.
