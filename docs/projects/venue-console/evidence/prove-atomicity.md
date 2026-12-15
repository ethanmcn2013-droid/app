# Proof: one transaction for the issuance, the plan rows and the event row

Key: `atomicity`. Written 2 December 2026.

- Checkout: the App's `feat-venue-console` checkout, branch `feat/venue-console`, HEAD `86971d494d2eac46d8ba2acd4b09cb8dd3840418`.
- Runtime used: Node v22.23.2, drizzle-orm 0.45.2, @libsql/client 0.17.3, libsql 0.5.29.
- Everything that was run used a throwaway local file database made by `freshFileDb()` (`src/server/db/memory-test-db.ts:75-101`). No remote database, no network call, no install, no commit, no dev server, no drizzle-kit.
- `src/server/venue-issuance/store.ts` was read and never edited. The spike lived only in `src/server/venue-console/__spike__/` and has been deleted (section 8).
- Invented data only: one synthetic venue, generated codes that are never printed. No code or fingerprint appears in this report.
- "ADR-009" below means `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout, cited by line number.
- Proof-folder copy: only local absolute paths were rewritten; `<App checkout>` in the type-check output stands for the checkout's absolute path.
- File paths without a drive are relative to the checkout root.

Short names used below:

- **A**: the console hands its outer transaction to the real `executeVenueIssuance`. The store's own transaction becomes a savepoint. `store.ts` is not touched.
- **B1**: option B as framed: an in-transaction function in `store.ts` that takes the caller's transaction. No savepoint, no lock retry inside.
- **B2**: a smaller form of option B: `store.ts` exports "one attempt, no lock retry", which still calls `.transaction()`. On a database that begins a transaction. On a transaction that opens a savepoint.
- **C**: two transactions, a deterministic issuance id, and repair.

## 1. Answer

Yes. One `database.transaction(...)` owned by the console service can hold the issuance (the manifest receipt in `meta` and the `comp_codes` rows), the plan rows and the event row, and a failure anywhere leaves nothing behind. This was proved by running the real store inside an outer transaction on the local file client: 36 of 36 spike tests passed (12 checks, each run as A, B1 and B2).

How it works under A and B2: the store calls `database.transaction(...)` (`src/server/venue-issuance/store.ts:15`). When `database` is already a transaction, that call lands on Drizzle's nested path (`node_modules/drizzle-orm/libsql/session.js:91-103`), which sends `savepoint sp0`, runs the body, then `release savepoint sp0`, or `rollback to savepoint sp0` on a throw. Nothing is committed until the caller's own COMMIT (`session.js:72`). The spike saw exactly those statements, and a second connection saw zero `comp_codes` rows until the outer commit.

Four things the question's framing did not have right, or did not ask. Each one changes the design.

1. **The store never returns a non-ok result.** Every refusal is a thrown `VenueIssuanceError` (`store.ts:9`, thrown at `:19`, `:24`, `:29`, `:37`, `:40`, `:44`, `:48`, `:51`). So check (c) is really "the store throws a refusal inside the outer transaction". The outer transaction stays usable after it.
2. **Under A the store's `retryBusy` is not dead code.** On the local client it ran inside the outer transaction, retried the savepoint six times and held the write lock for about 0.8 seconds before giving up (section 7). By reading the remote client, it can also turn a busy BEGIN into a `TRANSACTION_CLOSED` error if the store call is the first statement of the outer transaction (section 5.4). That second point was read, not run.
3. **The savepoint is what keeps a refused batch all-or-nothing when the caller catches the refusal.** Without it (B1), a conflict caught by the caller followed by a commit left one live code in `comp_codes` with no manifest receipt, and that code could be redeemed. Proved in the spike. A and B2 do not have this hole.
4. **A raw database error from the issue path carries the bearer code.** Drizzle's error message is the SQL plus its parameters (`node_modules/drizzle-orm/errors.js:10-20`, wrapped at `node_modules/drizzle-orm/sqlite-core/session.js:38-45`). Proved in the spike for all three shapes. The console must map such errors to a plain outcome and never log them or send them to Sentry. The readback itself carries `codeFingerprint` values (keys asserted in the spike, check (d)), so the readback must not be logged either.

## 2. Recommendation

**Recommend B, in the B2 form.** A is proved and is the fallback if `store.ts` must stay byte-identical. Not B1. Not C. This is a delegated decision for the build design. It is not a founder approval.

### 2.1 What B2 is

A small split inside `store.ts`. The 41-line transaction body (`store.ts:16-56`) does not change.

```ts
// Sketch only. Not applied to store.ts. The spike copy with this shape compiled and passed.
export async function executeVenueIssuance(database: VenueIssuanceDb, raw, environment, now = Date.now()) {
  const command = parseIssuanceCommand(raw);
  return retryBusy(() => attempt(database, command, environment, now));     // the route keeps this, unchanged in behaviour
}
/** One attempt, no lock retry, for a caller that owns the outer transaction and its retry.
 * On a database this begins a transaction. On a transaction it opens a savepoint. */
export async function executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, raw, environment, now = Date.now()) {
  return attempt(database, parseIssuanceCommand(raw), environment, now);
}
function attempt(database: Pick<VenueIssuanceDb, "transaction">, command, environment, now) {
  return database.transaction(async tx => { /* lines 16 to 56, unchanged */ }, { behavior: "immediate" });
}
```

The console service then runs, inside one lock-retry wrapper:

```ts
// Sketch only.
withLockRetry(() => database.transaction(async tx => {
  // 1. the console's own first statement: the request-key lookup
  // 2. const readback = await executeVenueIssuanceOnce(tx, command, environment, now);   // savepoint sp0
  // 3. insert the organisation_plans rows
  // 4. insert the organisation_events row
}));
```

### 2.2 The options side by side

| | A | B1 | B2 | C |
|---|---|---|---|---|
| One transaction, nothing left behind on failure | yes, proved | yes, proved | yes, proved | no, by design |
| Refused batch stays all-or-nothing if the caller catches and commits | yes (savepoint), proved | **no**, stray live code proved | yes (savepoint), proved | not applicable |
| Edit to `store.ts` | none | body extracted | small split, body unchanged | none |
| Cast needed | `as unknown as VenueIssuanceDb`, or a typed adapter with no assertion | none | none | none |
| Store's lock retry runs inside the caller's write lock | yes, about 0.8 s stall measured locally | no | no | no |
| Time for a contended unit to commit, local WAL, one run | 1053 ms | 213 ms | 224 ms | not run |
| Trips the fixture hash gate | no | yes, one hash line | yes, one hash line | no |
| Console calls `executeVenueIssuance` itself (ADR-009 line 74, read strictly) | yes | no | no | yes |
| Matches ADR-009 line 39 ("One transaction writes the manifest and code, the plan row and the event.") | yes | yes | yes | **no** |

### 2.3 Why B2

1. **Same statements on the wire as A, without A's two side effects.** A and B2 both send `savepoint sp0` then `release savepoint sp0` inside the caller's transaction (statement logs asserted in the spike). The only runtime difference is that A also runs the store's private lock retry inside the caller's open write transaction. That retry cannot help there: a busy error at that point cannot be cured without a new transaction, which only the outer caller can start. It only adds a stall while holding the write lock (measured), and on a remote client it can hide the real error (read, section 5.4).
2. **No cast and no adapter.** The outer transaction passes to `Pick<VenueIssuanceDb, "transaction">` with no assertion (type probe 6, section 4). Under A the compiler has to be told to look away, or be given a `batch` member that throws.
3. **The contract becomes explicit.** The store's own comment says "A batch and its immutable manifest commit in one immediate transaction." (`store.ts:11-12`). Under A that sentence is quietly false on the console path, and a later store edit that relies on it (for example work placed after the transaction returns) would be wrong only for the console. Under B2 the store states that it can be composed.
4. **The savepoint guarantee is kept.** This is why B2 and not B1. B1 moves "a refused batch leaves nothing" from the store to every future caller. The spike proved what happens when a caller gets that wrong.
5. **The gate cost is already being paid.** Editing `store.ts` fails `pnpm experience:fixtures` until one hash line is updated (section 6). But the console's new tables must be declared in `src/server/db/schema.ts` (`drizzle.config.ts:4`), and that file is in the same hash inventory (`experience/critical-fixtures.json:3492`). So the build already has to update that inventory and re-issue the receipts bound to it. B2 adds one more line to the same change.
6. **There is precedent in the same folder.** `src/server/venue-issuance/erasure.ts:9` and `:14` already export an in-transaction function that takes a narrow `Pick`, called at `src/server/account-erasure.ts:937` and `:987`. Nested `transaction.transaction(...)` is already used in product code at `src/server/account-erasure.ts:358`.

### 2.4 What B2 costs, plainly

- An edit to a file with three structural pins (section 6.3). A neutral name and comment pass them. The string `venue-console` must not appear anywhere in `store.ts`, comments included.
- One hash line at `experience/critical-fixtures.json:3680`, updated by hand.
- `src/server/venue-issuance/store.test.ts` must be re-run against the edited store. I did not edit the store, so I did not run that.
- A wording gap against ADR-009 line 74: "The console calls the same store function the route calls, `executeVenueIssuance`, in process". Under B2 the console calls a sibling export that runs the same body. Line 72 ("The route and its handler do not change") still holds. Record this as a delegated decision and correct the sentence in the ADR.

### 2.5 If the store must stay byte-identical: A, with four rules

A is fully proved with the real store. If ADR-009 line 74 is read strictly, use A with these rules.

1. Use the typed adapter (section 4.3) in one place in the console service, not a cast scattered at call sites.
2. Put one lock-retry wrapper around the console's outermost `database.transaction(...)` (section 7).
3. The console's own statement (the request-key lookup) must run before the store call, so the store call is never the first statement of the outer transaction (section 5.4).
4. Never log or report a raw error from this unit (answer point 4).

A variant sits between A and B2: change only the parameter type of `executeVenueIssuance` to `Pick<VenueIssuanceDb, "transaction">`. The console could then pass its transaction with no cast and still call `executeVenueIssuance` itself. It keeps the inner retry and still edits `store.ts`, so it has A's stall and B's hash line. Probes 6 and 7 suggest it compiles. Not verified against an edited store.

### 2.6 Why not B1, why not C

- **B1**: proved atomic for the whole unit, and the fastest under contention. But a caught conflict followed by a commit left a redeemable code with no manifest receipt (check (c), B1 branch). It would be safe only with a standing rule that any store refusal aborts the whole unit. B2 gives the same result with no such rule.
- **C**: not needed, because one transaction works. It also contradicts ADR-009 line 39, and it creates the exact state the question wants to rule out: capacity that exists with no plan row and no event until a repair runs.

## 3. Step 1 and step 2: the spike and its real output

### 3.1 Layout

Five files, all in `src/server/venue-console/__spike__/`, all deleted after the run. Full source is in the appendix. Byte-identical copies were kept in an `atomicity-spike-src/` folder beside this report. They are not committed to the proof folder (`.ts` files there would be picked up by the App's typecheck); the appendix below holds the same source.

| File | Purpose |
|---|---|
| `atomicity.spike.test.ts` | The 12 checks, each run as A, B1 and B2. 36 tests. |
| `store-variants.spike.ts` | Rehearsal copies of what B1 and B2 would add to `store.ts`. The body is `store.ts:16-56` copied without change. |
| `busy.spike.test.ts` | Where lock retry belongs: the bare client, then the whole unit under an outer retry, then today's top-level call. |
| `types-probe.ts` | Type probes only, never executed. Two of them are expected to fail. |
| `adapter.spike.test.ts` | Option A through the typed adapter with no assertion, run for real. |

`organisation_plans` and `organisation_events` do not exist at HEAD (no match in `src/server/db/schema.ts`). The spike used two ordinary stand-in tables, `spike_plans` and `spike_events`, in the throwaway database. A TEMP table would not work: the local client gives its connection to each transaction and opens a new one afterwards (`node_modules/.pnpm/@libsql+client@0.17.3/node_modules/@libsql/client/lib-esm/sqlite3.js:154-159`), and a TEMP table lives on one connection.

### 3.2 Results against the five questions

**(a) Commit together.** Passed as A, B1 and B2. Inside the outer transaction the two codes were visible. A second connection saw 0 `comp_codes` rows before the outer commit. After it: 2 `comp_codes` rows, 1 manifest receipt, 2 plan rows, 1 event row. The readback carried no bearer code. Statements seen through Drizzle's logger: `savepoint sp0`, `release savepoint sp0` for A and B2, none for B1. BEGIN and COMMIT are sent by the client itself and do not pass through that logger, so the proof that nothing committed early is the second connection's count, not the log.

**(b) A thrown error after the issuance leaves nothing.** Passed as A, B1 and B2. Inside the transaction the issuance had really happened (2 codes visible). After the throw: 0 `comp_codes` rows, 0 `meta` rows, no manifest receipt, 0 plan rows, 0 event rows. An identical retry then completed. A second form passed too: a trigger made the event insert fail with a database error, and the codes, the receipt and the plan rows all rolled back.

**(c) A refusal from the store inside the outer transaction.** The store throws, it does not return (answer point 1). Four forms, all passed:

- Conflict after a partial write, caught by the caller, who then commits. The store inserts the first code of a two-code batch, then meets a collision on the second and throws `conflict` (`store.ts:29`). A and B2: the first code's insert was rolled back to the savepoint, the outer transaction stayed usable, and the caller's two event rows committed. Log: `savepoint sp0`, `rollback to savepoint sp0`. **B1: the first code stayed and was committed, with no manifest receipt, and `claimCompEntitlement` on it returned `ok: true`.**
- Conflict left to propagate: the caller's own earlier row rolled back with it. All three shapes.
- `invalid` twice (once from the parser before any SQL, `store.ts:14`, once from the environment check, `store.ts:19`), then a good issuance in the same outer transaction. The good one committed with its plan and event rows. Log for A and B2: `savepoint sp0`, `rollback to savepoint sp0`, `savepoint sp0`, `release savepoint sp0`. Drizzle rolls back to a savepoint without releasing it (`session.js:100`), and a second savepoint of the same name still worked.
- A failure that kills the whole transaction underneath the store (a trigger with `RAISE(ROLLBACK)`). Nothing was left behind and the client was usable afterwards. The caller sees error code `TRANSACTION_CLOSED`, not the original error, because the rollback Drizzle attempts next fails on the closed transaction (`sqlite3.js:260-266`, `:276-283`) and replaces it. So the console cannot rely on seeing the first error.

**(d) The same call again in a new outer transaction.** Passed as A, B1 and B2. It returns a readback that is deep-equal to the first one and writes nothing. With a later `now`, only `checkedAt` moves. Readback keys: `checkedAt`, `codes`, `issuanceId`, `manifestHash`, `version`. Each code has `codeFingerprint`, `licenseCodeId`, `state`. Twice inside one outer transaction is just as quiet. A retry that regenerated its codes under the same issuance id is refused with `conflict` (`store.ts:24`) and mints nothing. One design consequence: replaying the whole unit is not idempotent by itself, because the caller's plan rows collide (in the stand-in table, on its keys). It rolled back as one unit and changed nothing. The request-key lookup therefore has to come first in the unit, which also satisfies rule 3 for option A.

**(e) Withdraw inside an outer transaction.** Passed as A, B1 and B2. An error after the withdrawal undid it: the code's `expiresAt` was still null and there was no withdrawal receipt. A clean run committed the withdrawal (expiry at epoch 0, `store.ts:49`), its receipt (`store.ts:52`) and the caller's event row together. A repeat in a new outer transaction returned the same code states and wrote nothing. `claimCompEntitlement` on the withdrawn code returned `{ ok: false, reason: "expired" }`. Withdrawing a plan that had already started was refused with `already_claimed` (`store.ts:44`), the grant was untouched, and the outer transaction still committed its own event row.

**Two extra checks.**

- (f) While another connection held the write lock, the outer BEGIN was refused at once with `SQLITE_BUSY` and the callback, and so the store, never ran. All three shapes. The local client has no busy timeout (`node_modules/.pnpm/libsql@0.5.29/node_modules/libsql/index.js:93`).
- (g) A raw database error from the issue path contained the bearer code in its message. All three shapes.

### 3.3 Command and real output: atomicity spike

Run from the checkout root:

```
node --import tsx --import ./src/test/register-server-only.mjs --test src/server/venue-console/__spike__/atomicity.spike.test.ts
```

Result: tests 36, pass 36, fail 0, duration 92.6 s. Full output:

~~~~text
TAP version 13
# Subtest: [A] (a) issuance, plan rows and the event row commit together
ok 1 - [A] (a) issuance, plan rows and the event row commit together
  ---
  duration_ms: 3405.1559
  type: 'test'
  ...
# Subtest: [A] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
ok 2 - [A] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
  ---
  duration_ms: 2013.5223
  type: 'test'
  ...
# Subtest: [A] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
ok 3 - [A] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
  ---
  duration_ms: 1963.3729
  type: 'test'
  ...
# Subtest: [A] (c) conflict after a partial write, CAUGHT by the caller, who then commits
ok 4 - [A] (c) conflict after a partial write, CAUGHT by the caller, who then commits
  ---
  duration_ms: 2000.1007
  type: 'test'
  ...
# Subtest: [A] (c) conflict left to propagate: the caller's own rows roll back with it
ok 5 - [A] (c) conflict left to propagate: the caller's own rows roll back with it
  ---
  duration_ms: 1941.7865
  type: 'test'
  ...
# Subtest: [A] (c) invalid, twice, then a good issuance in the SAME outer transaction
ok 6 - [A] (c) invalid, twice, then a good issuance in the SAME outer transaction
  ---
  duration_ms: 2298.7576
  type: 'test'
  ...
# Subtest: [A] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
ok 7 - [A] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
  ---
  duration_ms: 2428.6634
  type: 'test'
  ...
# error code the caller sees: TRANSACTION_CLOSED
# Subtest: [A] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
ok 8 - [A] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
  ---
  duration_ms: 2150.7948
  type: 'test'
  ...
# Subtest: [A] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
ok 9 - [A] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
  ---
  duration_ms: 2163.4303
  type: 'test'
  ...
# Subtest: [A] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
ok 10 - [A] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
  ---
  duration_ms: 2357.189
  type: 'test'
  ...
# Subtest: [A] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
ok 11 - [A] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
  ---
  duration_ms: 2553.5752
  type: 'test'
  ...
# Subtest: [A] (g) a raw database error from the issue path carries the bearer code in its message
ok 12 - [A] (g) a raw database error from the issue path carries the bearer code in its message
  ---
  duration_ms: 2636.9729
  type: 'test'
  ...
# Subtest: [B1] (a) issuance, plan rows and the event row commit together
ok 13 - [B1] (a) issuance, plan rows and the event row commit together
  ---
  duration_ms: 2398.7378
  type: 'test'
  ...
# Subtest: [B1] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
ok 14 - [B1] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
  ---
  duration_ms: 2818.9827
  type: 'test'
  ...
# Subtest: [B1] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
ok 15 - [B1] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
  ---
  duration_ms: 2946.2512
  type: 'test'
  ...
# Subtest: [B1] (c) conflict after a partial write, CAUGHT by the caller, who then commits
ok 16 - [B1] (c) conflict after a partial write, CAUGHT by the caller, who then commits
  ---
  duration_ms: 2646.8461
  type: 'test'
  ...
# Subtest: [B1] (c) conflict left to propagate: the caller's own rows roll back with it
ok 17 - [B1] (c) conflict left to propagate: the caller's own rows roll back with it
  ---
  duration_ms: 2296.3967
  type: 'test'
  ...
# Subtest: [B1] (c) invalid, twice, then a good issuance in the SAME outer transaction
ok 18 - [B1] (c) invalid, twice, then a good issuance in the SAME outer transaction
  ---
  duration_ms: 2975.7696
  type: 'test'
  ...
# Subtest: [B1] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
ok 19 - [B1] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
  ---
  duration_ms: 2848.3819
  type: 'test'
  ...
# error code the caller sees: TRANSACTION_CLOSED
# Subtest: [B1] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
ok 20 - [B1] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
  ---
  duration_ms: 2938.1374
  type: 'test'
  ...
# Subtest: [B1] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
ok 21 - [B1] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
  ---
  duration_ms: 2909.214
  type: 'test'
  ...
# Subtest: [B1] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
ok 22 - [B1] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
  ---
  duration_ms: 2816.7671
  type: 'test'
  ...
# Subtest: [B1] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
ok 23 - [B1] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
  ---
  duration_ms: 2928.6069
  type: 'test'
  ...
# Subtest: [B1] (g) a raw database error from the issue path carries the bearer code in its message
ok 24 - [B1] (g) a raw database error from the issue path carries the bearer code in its message
  ---
  duration_ms: 3310.6901
  type: 'test'
  ...
# Subtest: [B2] (a) issuance, plan rows and the event row commit together
ok 25 - [B2] (a) issuance, plan rows and the event row commit together
  ---
  duration_ms: 2525.4813
  type: 'test'
  ...
# Subtest: [B2] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
ok 26 - [B2] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes
  ---
  duration_ms: 2313.6256
  type: 'test'
  ...
# Subtest: [B2] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
ok 27 - [B2] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows
  ---
  duration_ms: 2048.9868
  type: 'test'
  ...
# Subtest: [B2] (c) conflict after a partial write, CAUGHT by the caller, who then commits
ok 28 - [B2] (c) conflict after a partial write, CAUGHT by the caller, who then commits
  ---
  duration_ms: 2288.3777
  type: 'test'
  ...
# Subtest: [B2] (c) conflict left to propagate: the caller's own rows roll back with it
ok 29 - [B2] (c) conflict left to propagate: the caller's own rows roll back with it
  ---
  duration_ms: 1904.048
  type: 'test'
  ...
# Subtest: [B2] (c) invalid, twice, then a good issuance in the SAME outer transaction
ok 30 - [B2] (c) invalid, twice, then a good issuance in the SAME outer transaction
  ---
  duration_ms: 1920.7144
  type: 'test'
  ...
# Subtest: [B2] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
ok 31 - [B2] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind
  ---
  duration_ms: 2165.3586
  type: 'test'
  ...
# error code the caller sees: TRANSACTION_CLOSED
# Subtest: [B2] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
ok 32 - [B2] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused
  ---
  duration_ms: 1896.3104
  type: 'test'
  ...
# Subtest: [B2] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
ok 33 - [B2] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent
  ---
  duration_ms: 1978.8348
  type: 'test'
  ...
# Subtest: [B2] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
ok 34 - [B2] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits
  ---
  duration_ms: 2100.7079
  type: 'test'
  ...
# Subtest: [B2] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
ok 35 - [B2] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs
  ---
  duration_ms: 2590.5228
  type: 'test'
  ...
# Subtest: [B2] (g) a raw database error from the issue path carries the bearer code in its message
ok 36 - [B2] (g) a raw database error from the issue path carries the bearer code in its message
  ---
  duration_ms: 2808.044
  type: 'test'
  ...
1..36
# tests 36
# suites 0
# pass 36
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 92595.1029
~~~~

History of this file, for honesty: on the first run 11 of 12 A checks passed. Check (f) then also asserted that a retried unit runs its callback exactly once, and it ran twice. I did not loosen the assertion to make it pass. I traced the cause (section 7), kept the deterministic part of (f) as a hard assertion, and moved the timing-dependent part into `busy.spike.test.ts` as printed diagnostics.

### 3.4 Command and real output: lock-retry spike

```
node --import tsx --import ./src/test/register-server-only.mjs --test src/server/venue-console/__spike__/busy.spike.test.ts
```

Result: tests 9, pass 8, skipped 1 (test 1b needs `--expose-gc`). The traces are diagnostics, read in section 7. Full output:

~~~~text
TAP version 13
# Subtest: 1. bare client, WAL: a BEGIN refused with SQLITE_BUSY spoils that connection for SAVEPOINT and COMMIT
ok 1 - 1. bare client, WAL: a BEGIN refused with SQLITE_BUSY spoils that connection for SAVEPOINT and COMMIT
  ---
  duration_ms: 1805.3848
  type: 'test'
  ...
# control, no refused BEGIN on this connection: SAVEPOINT -> ok
# control, no refused BEGIN on this connection: COMMIT -> ok
# BEGIN while another connection holds the write lock -> SQLITE_BUSY "SQLITE_BUSY: database is locked"
# lock released; BEGIN on the same connection -> ok
# plain INSERT -> ok
# SAVEPOINT -> SQLITE_BUSY "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"
# COMMIT -> SQLITE_BUSY "SQLITE_BUSY: cannot commit transaction - SQL statements in progress"
# next transaction, new connection: SAVEPOINT -> ok; COMMIT -> ok
# Subtest: 1b. bare client, WAL: a forced garbage collection clears it (needs --expose-gc)
ok 2 - 1b. bare client, WAL: a forced garbage collection clears it (needs --expose-gc) # SKIP
  ---
  duration_ms: 0.1185
  type: 'test'
  ...
# Subtest: 2. WAL, A (real store through the cast: savepoint and the store's own retry loop): the whole unit under an outer retry, after a contended BEGIN
ok 3 - 2. WAL, A (real store through the cast: savepoint and the store's own retry loop): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 3072.9561
  type: 'test'
  ...
# attempt 0, 0ms to 0ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 40ms to 40ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 102ms to 921ms: SQLITE_BUSY thrown by "savepoint sp0": "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"; callback ran=true; statements=7, of which savepoint=6
# attempt 3, 1032ms to 1053ms: committed; statements=12
# journal=wal; other writer released at 71ms; callback ran 2 time(s); committed=true; total 1053ms
# Subtest: 2. WAL, B1 (transaction body only: no savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
ok 4 - 2. WAL, B1 (transaction body only: no savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 2275.1237
  type: 'test'
  ...
# attempt 0, 0ms to 0ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 24ms to 25ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 88ms to 93ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: cannot commit transaction - SQL statements in progress"; callback ran=true; statements=10, of which savepoint=0
# attempt 3, 198ms to 213ms: committed; statements=10
# journal=wal; other writer released at 73ms; callback ran 2 time(s); committed=true; total 213ms
# Subtest: 2. WAL, B2 (store minus its retry loop: savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
ok 5 - 2. WAL, B2 (store minus its retry loop: savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 2263.0163
  type: 'test'
  ...
# attempt 0, 1ms to 1ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 35ms to 36ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 100ms to 102ms: SQLITE_BUSY thrown by "savepoint sp0": "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"; callback ran=true; statements=2, of which savepoint=1
# attempt 3, 211ms to 224ms: committed; statements=12
# journal=wal; other writer released at 69ms; callback ran 2 time(s); committed=true; total 224ms
# Subtest: 2. DELETE, A (real store through the cast: savepoint and the store's own retry loop): the whole unit under an outer retry, after a contended BEGIN
ok 6 - 2. DELETE, A (real store through the cast: savepoint and the store's own retry loop): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 4274.8464
  type: 'test'
  ...
# attempt 0, 0ms to 0ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 31ms to 31ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 93ms to 917ms: SQLITE_BUSY thrown by "savepoint sp0": "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"; callback ran=true; statements=7, of which savepoint=6
# attempt 3, 1024ms to 1039ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# attempt 4, 1243ms to 1258ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# attempt 5, 1665ms to 1680ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# journal=delete; other writer released at 61ms; callback ran 4 time(s); committed=false; total 2484ms
# Subtest: 2. DELETE, B1 (transaction body only: no savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
ok 7 - 2. DELETE, B1 (transaction body only: no savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 3764.2013
  type: 'test'
  ...
# attempt 0, 0ms to 0ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 40ms to 40ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 102ms to 108ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: cannot commit transaction - SQL statements in progress"; callback ran=true; statements=10, of which savepoint=0
# attempt 3, 212ms to 225ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=10, of which savepoint=0
# attempt 4, 432ms to 445ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=10, of which savepoint=0
# attempt 5, 855ms to 869ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=10, of which savepoint=0
# journal=delete; other writer released at 72ms; callback ran 4 time(s); committed=false; total 1677ms
# Subtest: 2. DELETE, B2 (store minus its retry loop: savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
ok 8 - 2. DELETE, B2 (store minus its retry loop: savepoint, no inner retry): the whole unit under an outer retry, after a contended BEGIN
  ---
  duration_ms: 3561.1778
  type: 'test'
  ...
# attempt 0, 0ms to 1ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 1, 41ms to 42ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=false; statements=0, of which savepoint=0
# attempt 2, 104ms to 107ms: SQLITE_BUSY thrown by "savepoint sp0": "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"; callback ran=true; statements=2, of which savepoint=1
# attempt 3, 215ms to 229ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# attempt 4, 435ms to 450ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# attempt 5, 857ms to 887ms: SQLITE_BUSY thrown by BEGIN or COMMIT: "SQLITE_BUSY: database is locked"; callback ran=true; statements=12, of which savepoint=1
# journal=delete; other writer released at 73ms; callback ran 4 time(s); committed=false; total 1687ms
# Subtest: 3. today's top-level store call under the same contention, WAL: time to complete
ok 9 - 3. today's top-level store call under the same contention, WAL: time to complete
  ---
  duration_ms: 2519.3418
  type: 'test'
  ...
# executeVenueIssuance(db, ...) completed after 216ms
1..9
# tests 9
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 33763.2779
~~~~

Tests 1 and 1b again with a forced collection available:

```
node --expose-gc --import tsx --import ./src/test/register-server-only.mjs --test --test-name-pattern="^1" src/server/venue-console/__spike__/busy.spike.test.ts
```

~~~~text
TAP version 13
# Subtest: 1. bare client, WAL: a BEGIN refused with SQLITE_BUSY spoils that connection for SAVEPOINT and COMMIT
ok 1 - 1. bare client, WAL: a BEGIN refused with SQLITE_BUSY spoils that connection for SAVEPOINT and COMMIT
  ---
  duration_ms: 1977.8999
  type: 'test'
  ...
# control, no refused BEGIN on this connection: SAVEPOINT -> ok
# control, no refused BEGIN on this connection: COMMIT -> ok
# BEGIN while another connection holds the write lock -> SQLITE_BUSY "SQLITE_BUSY: database is locked"
# lock released; BEGIN on the same connection -> ok
# plain INSERT -> ok
# SAVEPOINT -> SQLITE_BUSY "SQLITE_BUSY: cannot open savepoint - SQL statements in progress"
# COMMIT -> SQLITE_BUSY "SQLITE_BUSY: cannot commit transaction - SQL statements in progress"
# next transaction, new connection: SAVEPOINT -> ok; COMMIT -> ok
# Subtest: 1b. bare client, WAL: a forced garbage collection clears it (needs --expose-gc)
ok 2 - 1b. bare client, WAL: a forced garbage collection clears it (needs --expose-gc)
  ---
  duration_ms: 2502.0403
  type: 'test'
  ...
# after a forced collection: SAVEPOINT -> ok; COMMIT -> ok
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 10760.9001
~~~~

### 3.5 Command and real output: option A through the typed adapter

```
node --import tsx --import ./src/test/register-server-only.mjs --test src/server/venue-console/__spike__/adapter.spike.test.ts
```

~~~~text
TAP version 13
# Subtest: option A through the typed adapter: commits together, rolls back together
ok 1 - option A through the typed adapter: commits together, rolls back together
  ---
  duration_ms: 2828.5108
  type: 'test'
  ...
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 16680.7921
~~~~

## 4. Step 3: type check

### 4.1 Command and the `__spike__` lines

Run once, from the checkout root:

```
corepack pnpm exec tsc --noEmit --pretty false --incremental false
```

I added `--incremental false` to the command the task gave. `tsconfig.json:15` sets `incremental: true`, which would have written a build-info file into the checkout, outside my write area. The repository's own `typecheck` script uses the same flag (`package.json:12`). The run took 2 minutes, exited 2, and printed exactly two errors in the whole project. Both are in the spike, and both were expected:

~~~~text
src/server/venue-console/__spike__/types-probe.ts(17,50): error TS2345: Argument of type 'SQLiteTransaction<"async", ResultSet, typeof import("<App checkout>/src/server/db/schema"), ExtractTablesWithRelations<typeof import("<App checkout>/src/server/db/schema")>>' is not assignable to parameter of type 'VenueIssuanceDb'.
  Property 'batch' is missing in type 'SQLiteTransaction<"async", ResultSet, typeof import("<App checkout>/src/server/db/schema"), ExtractTablesWithRelations<typeof import("<App checkout>/src/server/db/schema")>>' but required in type 'LibSQLDatabase<typeof import("<App checkout>/src/server/db/schema")>'.
src/server/venue-console/__spike__/types-probe.ts(20,50): error TS2352: Conversion of type 'SQLiteTransaction<"async", ResultSet, typeof import("<App checkout>/src/server/db/schema"), ExtractTablesWithRelations<typeof import("<App checkout>/src/server/db/schema")>>' to type 'VenueIssuanceDb' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
  Property 'batch' is missing in type 'SQLiteTransaction<"async", ResultSet, typeof import("<App checkout>/src/server/db/schema"), ExtractTablesWithRelations<typeof import("<App checkout>/src/server/db/schema")>>' but required in type 'LibSQLDatabase<typeof import("<App checkout>/src/server/db/schema")>'.

real	1m59.999s
user	0m0.045s
sys	0m0.215s
~~~~

No line mentions `atomicity.spike.test.ts`, `busy.spike.test.ts` or `store-variants.spike.ts`. `adapter.spike.test.ts` was written after this run. It was checked only with a scoped config that extends the project's `tsconfig.json` and includes just the spike directory (`tsconfig.spike-dryrun.json` beside this report, not committed). That scoped run again showed only the same two errors.

### 4.2 Exactly what cast option A needs

The store's first parameter is `VenueIssuanceDb`, which is `LibSQLDatabase<typeof schema>` (`src/server/venue-issuance/canonical.ts:11`). The object handed to a transaction callback is typed as `SQLiteTransaction<"async", ResultSet, ...>`.

| Probe | Code | Result |
|---|---|---|
| 1, no cast | `executeVenueIssuance(tx, ...)` | fails, TS2345: `Property 'batch' is missing` |
| 2, single assertion | `tx as VenueIssuanceDb` | fails, TS2352: "neither type sufficiently overlaps" |
| 3, double assertion | `tx as unknown as VenueIssuanceDb` | compiles |
| 4a, 4b | which members the database type has that the transaction type lacks | exactly one: `batch` |
| 5, typed adapter | `Object.assign(tx, { batch: (): never => { throw ... } })` returned as `VenueIssuanceDb` | compiles, no assertion |
| 6 (B2) | `const x: Pick<VenueIssuanceDb, "transaction"> = tx` | compiles, no assertion |
| 7 | `tx.transaction(cb, { behavior: "immediate" })` | compiles |
| 8 (B1) | `const x: Pick<VenueIssuanceDb, "select" \| "insert" \| "update"> = tx` | compiles, no assertion |

So the cast A needs is the double assertion `tx as unknown as VenueIssuanceDb`. A single `as` is rejected. The only member the transaction lacks is `batch`, declared on `LibSQLDatabase` at `node_modules/drizzle-orm/libsql/driver-core.d.ts:7`. The store never calls `batch`: it uses its `database` argument once, at `store.ts:15`, to call `.transaction`.

### 4.3 A small typed adapter avoids the cast

Yes. This compiles with no assertion (probe 5) and ran green (section 3.5):

```ts
type OuterTx = Parameters<Parameters<VenueIssuanceDb["transaction"]>[0]>[0];

function issuanceDatabaseInside(tx: OuterTx): VenueIssuanceDb {
  return Object.assign(tx, {
    batch: (): never => { throw new Error("batch is not available inside a transaction"); },
  });
}
```

It adds a `batch` property to the transaction object. Drizzle makes a new transaction object for each top-level transaction (`session.js:69`), so the added property does not outlive the transaction. If a later store edit ever called `database.batch(...)`, the cast would fail somewhere inside the client at run time, while the adapter fails with a clear message.

Under B1 and B2 no cast and no adapter is needed (probes 8 and 6).

## 5. Step 4: what the driver does, by reading

Read, not run, except where section 3 says otherwise. The runtime under tsx loads the `.cjs` builds. I read the `.js` builds cited below. For Drizzle I compared the transaction code in `session.cjs` and found it equivalent. For @libsql/client I read `lib-esm` only.

Paths: `D` is `node_modules/drizzle-orm`. `L` is `node_modules/.pnpm/@libsql+client@0.17.3/node_modules/@libsql/client/lib-esm`. `C` is `node_modules/.pnpm/@libsql+core@0.17.3/node_modules/@libsql/core/lib-esm`.

### 5.1 Top-level `db.transaction(...)`

- `D/sqlite-core/db.js:300-302` passes the call to the session.
- `D/libsql/session.js:60-78`:

  ```js
  async transaction(transaction, _config) {
    const libsqlTx = await this.client.transaction();
    ...
    try { const result = await transaction(tx); await libsqlTx.commit(); return result; }
    catch (err) { await libsqlTx.rollback(); throw err; }
  }
  ```

  The config argument is named `_config` and is never used. `this.client.transaction()` is called with no argument. So the `{ behavior: "immediate" }` at `store.ts:57` is ignored by Drizzle on libSQL.
- The transaction is immediate anyway. All three clients default the mode to `"write"`: `L/sqlite3.js:154`, `L/http.js:155`, `L/ws.js:157`. `"write"` means `BEGIN IMMEDIATE` (`C/util.js:3-6`). `"deferred"` is `BEGIN DEFERRED` and `"read"` is `BEGIN TRANSACTION READONLY` (`C/util.js:7-12`).

**The mode `db.transaction` uses is `"write"`, which is `BEGIN IMMEDIATE`, on the local client and on both remote clients.**

### 5.2 Nested `tx.transaction(...)`

`D/libsql/session.js:91-103`:

```js
async transaction(transaction) {
  const savepointName = `sp${this.nestedIndex}`;
  const tx = new LibSQLTransaction("async", this.dialect, this.session, this.schema, this.nestedIndex + 1);
  await this.session.run(sql.raw(`savepoint ${savepointName}`));
  try {
    const result = await transaction(tx);
    await this.session.run(sql.raw(`release savepoint ${savepointName}`));
    return result;
  } catch (err) {
    await this.session.run(sql.raw(`rollback to savepoint ${savepointName}`));
    throw err;
  }
}
```

- It takes one parameter, so a config passed to it is dropped. The types still allow a config, because the callback's parameter is typed as the base `SQLiteTransaction` (`D/sqlite-core/session.d.ts:75`; the libSQL class declares one parameter at `D/libsql/session.d.ts:41`).
- The `savepoint` statement at line 94 is outside the `try` at line 95. If the savepoint itself fails, no `rollback to savepoint` is sent and the error goes straight to the caller.
- On a throw it sends `rollback to savepoint` and does not release it (line 100). The spike showed this is harmless: a second `savepoint sp0` worked and the outer COMMIT succeeded.
- Every statement of a transaction, the savepoint statements included, goes through the transaction object's `execute` (`D/libsql/session.js:123`). Drizzle does not know or care which client is underneath.

### 5.3 The local file client

- `L/sqlite3.js:154-159`: `transaction(mode = "write")` runs the BEGIN statement at once on the current connection, then hands that connection to the transaction and sets `this.#db = null`, so the next call opens a new connection. If the BEGIN throws, line 157 is not reached and the same connection is used again next time. That detail matters in section 7.
- Commit and rollback: `L/sqlite3.js:260-270`. A closed transaction is one where the connection is no longer in a transaction (`:276-278`), and using it throws `TRANSACTION_CLOSED` (`:279-283`).
- No busy timeout: `node_modules/.pnpm/libsql@0.5.29/node_modules/libsql/index.js:93` (`const timeout = opts?.timeout ?? 0.0`). The client passes none. So a held write lock is reported at once as `SQLITE_BUSY`.

### 5.4 The remote clients (HTTP and WebSocket)

- Which client: `L/node.js:10-23`. `createClient` calls `expandConfig(config, true)`, and with that flag a `libsql:` URL becomes `https` (`C/config.js:69-79`). `https` and `http` give the HTTP client, `wss` and `ws` give the WebSocket client, anything else the local one. The App builds its client from `TASKS_DATABASE_URL` and falls back to `file:tasks.db` (`src/server/db/index.ts:43-48`). I did not read any environment value, so which scheme production uses is not verified.
- `L/http.js:155-165` opens a stream and returns a transaction object. `L/ws.js:157-171` does the same. Neither sends BEGIN yet. The comment at `L/ws.js:162-163` says the BEGIN is batched with the first statement.
- Both share `L/hrana.js`. On the first statement, BEGIN and that statement go in one batch (`:27-33`). Each statement runs only if the one before it succeeded, and on protocol version 3 only if the connection is still inside a transaction (`:38-44`, and `:85-87` for later batches). If the BEGIN fails, the transaction closes its stream and rethrows (`:59-64`).
- After that, any statement on the closed stream throws `TRANSACTION_CLOSED` (`:21-23`). A statement that was skipped because the transaction had been rolled back also reports `TRANSACTION_CLOSED` (`:99-101`). Commit on a closed stream throws `TRANSACTION_CLOSED` (`:190-192`). Rollback on a closed stream returns quietly (`:157-159`).

**Does the savepoint path behave the same on a remote client?**

On the client side, yes, by reading: the same Drizzle code sends the same three plain statements through the transaction's `execute`, and nothing in `L/hrana.js` treats a savepoint statement specially. After `rollback to savepoint` the connection is still inside the transaction, so the version 3 "still in a transaction" condition keeps letting statements through. Two real differences remain, and one open question.

1. **BEGIN is lazy on remote.** If the nested call were the first statement of the outer transaction, the batch would be BEGIN plus `savepoint sp0`. Under A, if that BEGIN failed for lock contention, the store's `retryBusy` (`store.ts:59-67`) would try the savepoint again on a stream that is now closed, get `TRANSACTION_CLOSED`, and throw that instead. The console's outer retry would then see `TRANSACTION_CLOSED`, not a busy code, and would not retry. Nothing would be left behind, but a request that should have been retried would fail. This is avoided if the console runs its own statement first (the request-key lookup), or by B2, which has no inner retry. Derived by reading. Not run.
2. **The local "spoiled connection" behaviour of section 7 belongs to the local client.** Nothing in the remote client code suggests the same thing. Not run.
3. **Open: whether the remote server accepts SAVEPOINT, RELEASE and ROLLBACK TO inside an interactive stream.** I read client code only and made no network call. The nearest evidence is that product code already nests a transaction at `src/server/account-erasure.ts:358` (inside the outer one at `:332`). I did not verify that this path has run against the remote database. This applies equally to A and B2. B1 uses no savepoint.

## 6. Step 5: the real cost of option B

### 6.1 Does editing `store.ts` trip a gate? Yes.

- `experience/critical-fixtures.json:1760` opens `renderedSourceInputs`, a map of 2,057 source paths to SHA-256 hashes. Line 3680 is `"src/server/venue-issuance/store.ts": "a26dc51e831f62860b7fecc7f17fdcbc0b66b022cfc8d4403c0155bcf215a7d5"`. I computed the hash of the current file with line endings normalised and it matches. With one extra byte the hash changes.
- `scripts/experience/critical-fixtures.mjs:474-479` hashes every listed file and pushes "current rendered source input does not match capture contract" on any difference. Any error exits 1 (`:580-586`). The `--write` flag rewrites only `experience/registry.json` (`:588-596`). It never rewrites the hash inventory, so the line has to be updated by hand.
- That script is `pnpm experience:fixtures` (`package.json:20`). It runs in the "Design quality" workflow (`.github/workflows/design-quality.yml:60-61`), which reports on every pull request (`:3-8`).
- At HEAD the script passed when I ran it read-only: `node scripts/experience/critical-fixtures.mjs` reported clean with 39 of 39 critical experiences mapped, exit 0.

### 6.2 The second-order cost: receipts bound to the inventory

Updating that one line changes the hash of `critical-fixtures.json` itself, and that hash is part of the evidence the receipts are bound to.

- `scripts/experience/attest-playwright.mjs:69-75` puts `fixtureManifestSha256` into the canonical evidence digest. `verifyReceipts` (`:98-141`) throws "current browser run does not reproduce the reviewed canonical evidence" (`:133-138`) when the current run does not match. See also `scripts/experience/materiality-receipt.mjs:95-98`.
- `pnpm experience:test` runs Playwright and then that verifier (`package.json:24`), in the same workflow (`.github/workflows/design-quality.yml:69-70`).
- Measured, read-only: `experience/registry.json` has 111 entries, 18 of them carry a `materialityReview`, and all 18 are bound through one evidence run record to the current inventory hash.
- Precedent: commit `9b14aa34` (PR #334, 1 December 2026) changed 7 hash lines and shipped a new evidence run record, registry changes and 18 re-issued receipts, 30 files in all.

So in absolute terms, any edit to an inventoried file means: update the hash line by hand, run the browser evidence again, and re-issue the bound receipts.

### 6.3 Why the marginal cost of B is small

The console build has to pay that cost whatever option is chosen.

- Its new tables must be declared in `src/server/db/schema.ts`: that is the only schema file Drizzle is configured with (`drizzle.config.ts:4`), and it is the module the database handle is built from (`src/server/db/index.ts:50`).
- `src/server/db/schema.ts` is in the inventory at `experience/critical-fixtures.json:3492`. So is `src/server/account-erasure.ts` at `:3247`.
- The branch so far touches no inventoried file (`git diff --stat origin/main...HEAD` lists 8 files, all under `src/lib/venue-console/` plus `package.json` and `scripts/app-test-stages.json`; `src/lib/venue-console/` is not in the inventory). That will stop being true as soon as the tables are added.

Under A the store's line stays as it is, but the inventory still changes. Under B it changes by one more line in the same commit. New files under `src/server/venue-console/` are not listed and do not fail the check, which only walks listed entries (`critical-fixtures.mjs:474`).

### 6.4 The structural tests that scan `store.ts`

Both are in `src/lib/venue-console/flags.test.ts`. Both read the source as text.

- `:47-66` reads every non-test `.ts` file in `src/server/venue-issuance/` and fails if any contains the console switch's environment key or matches `/venue-console/`. Comments count. A B edit passes as long as the new function's name and comment stay neutral. A comment such as "used by the venue-console service" would fail it.
- `:69-78` fails if `route.ts`, `handler.ts` or `store.ts` matches `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`. A B edit imports nothing new, so it passes.

Nothing else in the checkout reads `store.ts` as text. The other mentions are the hash lines for `store.test.ts` and `store.ts` (`experience/critical-fixtures.json:3679-3680`), the `test:venue-issuance` script that runs the store's tests (`package.json:79`), and a dated release record under `docs/release/runtime-20261009/` that compares two past revisions and is not a live check as far as I could see (only two JSON files under `docs/release/` mention it, no script).

Under A none of this applies to `store.ts`. The adapter or cast lives in the console service.

### 6.5 Other costs of B

- `store.ts` last changed in commit `0f78ac79` (5 September 2026). Its own suite is `src/server/venue-issuance/store.test.ts`. It must pass against the edited file. Not run here, because I did not edit the store.
- `store.test.ts` is itself in the hash inventory (`experience/critical-fixtures.json:3679`). A test for the new export added to that file costs a second hash line. A test in a new file does not.
- Whether a paired Studio check pins the store's text or behaviour: not verified.

## 7. Step 6: where lock retry belongs

### 7.1 Answer

**At the console service's outermost `database.transaction(...)` call, wrapping the whole unit.** This holds under A and under B. Under A it is required, not optional, because the store's own loop cannot do the job from inside.

Reasons:

- Lock contention shows up at BEGIN, and on the local client also at COMMIT and SAVEPOINT (7.2). Curing it needs a fresh transaction. Only the code that owns the outer transaction can start one.
- The store's loop (`store.ts:59-67`) wraps `database.transaction(...)`. Under A that is the savepoint, so it can only retry the savepoint inside the same transaction on the same connection, where it fails again for the same reason.

### 7.2 What was measured

The task assumed the store's `retryBusy` would be dead code under A. On the local client it is not.

**The cause, on the bare client with no Drizzle and no store (test 1).** A BEGIN refused with `SQLITE_BUSY` leaves that connection in an odd state. After the other writer has gone:

- BEGIN on the same connection succeeds, and a plain INSERT works.
- SAVEPOINT fails: `SQLITE_BUSY: cannot open savepoint - SQL statements in progress`.
- COMMIT fails: `SQLITE_BUSY: cannot commit transaction - SQL statements in progress`.
- The next transaction gets a new connection and is healthy.
- A forced garbage collection clears the state (test 1b, run with `--expose-gc`).

The same connection is reused after a refused BEGIN because `sqlite3.js:157` is skipped when line 156 throws. The App already knows about a relative of this: `src/lib/projects/recovery-lock-retry.ts:5-6` says "Its local non-WAL adapter can retain a lock after competing BEGIN/COMMIT calls."

**The whole unit under an outer retry, after a contended BEGIN, WAL mode (test 2).** One run each. Timings depend on when the collector runs, so treat them as an illustration.

| Shape | What the first attempt after the lock cleared did | Committed after |
|---|---|---|
| A | Reached the store. The store's loop sent `savepoint sp0` six times over about 0.8 s (102 ms to 921 ms) inside the open outer transaction, then gave up. | 1053 ms |
| B1 | Ran the whole body, failed at COMMIT in about 5 ms. | 213 ms |
| B2 | Failed at the single `savepoint sp0` in about 2 ms. | 224 ms |
| Today's top-level `executeVenueIssuance(db, ...)` (test 3) | Not traced. | 216 ms |

In every case the outer retry then succeeded on a fresh connection. In every case the unit's callback ran twice. So the callback must be safe to run again (7.3).

**Rollback-journal mode (DELETE), same test.** In this run none of A (2484 ms), B1 (1677 ms) or B2 (1687 ms) committed within six attempts. Later attempts failed with `database is locked` at COMMIT. In an earlier run with `--expose-gc`, A did commit in this mode. So this depends on collector timing, it is the same for all three shapes, and it matches the comment in `recovery-lock-retry.ts`. Today's top-level store call was not run in this mode. The only assertions in DELETE mode are that the test completes. Tests for the console's concurrency should set WAL, as `src/server/venue-issuance/store.test.ts` does.

### 7.3 What the wrapper must look like

- Same shape as the existing private copies: `store.ts:59-67`, `src/server/db/comp-redemption.ts:87-96`, `src/server/db/apply-template.ts:173`, `src/server/stripe-access.ts:235`. Each is private to its file. `src/lib/projects/recovery-lock-retry.ts:26-35` is exported but documents itself as for recovery transactions only. A private copy in the console service, with the store's schedule (up to 5 retries, 25 ms doubling), is the consistent choice.
- Retry only when `code` or `cause.code` is `SQLITE_BUSY`. Do not retry `TRANSACTION_CLOSED` or an unknown error. An unknown commit outcome should surface, and the request key reconciles it on the next request. `comp-redemption.ts:85-86` states the same rule for claims.
- The whole callback runs again on each attempt. So: build the command, the issuance id and the codes once, before the wrapper. Do nothing inside that cannot be undone by the rollback: no email, no outside call. Check (d) shows a repeat with the same command is safe, and a repeat with regenerated codes is refused.
- It must wrap BEGIN and COMMIT, which means wrapping the `database.transaction(...)` call itself.

### 7.4 What this means for each option

- **A**: the outer wrapper, plus the store's inner loop still running inside it. The inner loop adds up to 775 ms of waiting (25 + 50 + 100 + 200 + 400) while holding the write lock, and on remote it can hide a busy BEGIN if the store call goes first (5.4).
- **B2 and B1**: the outer wrapper only. One layer owns lock retry.

## 8. Step 7: cleanup

The five spike files were removed one by one, then the two empty directories with a non-recursive `rmdir` (`src/server/venue-console/__spike__/`, and its parent `src/server/venue-console/`, which did not exist before the spike and held nothing else). Then:

```
git -C <App checkout> status --short
```

Output, between the markers:

~~~~text
----- begin output -----
----- end output -----
~~~~

It printed nothing: zero bytes, exit code 0. Before the removal the same command printed one line, `?? src/server/venue-console/`. HEAD is still `86971d494d2eac46d8ba2acd4b09cb8dd3840418`, `git diff --quiet` and `git diff --cached --quiet` both pass, and no `tsconfig.tsbuildinfo` was left in the checkout.

## 9. Delegated decisions to record

These are choices for the build design. None is a founder approval.

1. The console service owns one outer transaction per issue request and per withdraw request. The store call runs inside it as a savepoint. The plan rows and the event row are written in the same transaction.
2. Shape: B2 (recommended), or A with the four rules of section 2.5. If B2, record that the console calls a sibling export of `executeVenueIssuance` that runs the same body, and correct ADR-009 line 74 to say so.
3. Lock retry is owned by the console service, around the outermost transaction, with the command built once outside it.
4. The request-key lookup is the first statement of the unit.
5. Any error from this unit that is not a `VenueIssuanceError` is mapped to a plain "unavailable" outcome. The raw error and the readback are never logged or sent to Sentry.
6. Console concurrency tests use WAL mode.

Nothing here touches the term (it stays 548 days, as the store hard-codes at `store.ts:30`), ADR-009 section 5, or founder questions 2 to 9.

## 10. Not verified

- Whether the remote server accepts SAVEPOINT, RELEASE and ROLLBACK TO inside an interactive stream. Client code was read. No network call was made.
- What error code the remote server returns under write contention, and so whether any `SQLITE_BUSY` retry ever fires in production.
- The remote "busy BEGIN becomes `TRANSACTION_CLOSED`" path under A (section 5.4). Derived by reading, not run.
- Which URL scheme production uses, and so whether it is the HTTP or the WebSocket client. No environment value was read.
- How long a batch may hold one remote write transaction. An issue of N codes is 6N + 2 store statements sent one at a time (`store.ts:21`, `:28`, `:30`, `:33`, and four reads per code in `src/server/venue-issuance/canonical.ts:59-67`), so 152 for a batch of 25, plus two for the savepoint. This is how the store already behaves for the route. Any remote time limit on a transaction was not checked.
- B1 and B2 were rehearsed as copies in the spike directory. `store.ts` was not edited, so `store.test.ts`, `flags.test.ts` and `pnpm experience:fixtures` were not run against a changed store.
- The variant in section 2.5 (widen only the parameter type) was not compiled.
- Whether a paired Studio check pins `store.ts`.
- Whether the console's new pages force other changes to `experience/critical-fixtures.json` or the registry.
- What journal mode the local development `tasks.db` uses. No runtime file under `src/` sets `journal_mode`. The only non-test match is a test fixture, `src/server/db/event-designation-test-fixture.ts:41`.
- Today's top-level store call under contention in rollback-journal mode.
- The real `organisation_plans` and `organisation_events` tables do not exist yet. The spike used stand-in tables, so nothing here proves their constraints.
- For @libsql/client I read the `lib-esm` build. The tests ran the `.cjs` build under tsx. I did not compare the two for the client.
- `adapter.spike.test.ts` was type-checked with the scoped config only, not in the full project run.
- I read the issuance map and sections 4 to 7 of the test audit map. I did not read the other maps or the locked design files. They were not needed for this question.

## Appendix: spike source

All five files, exactly as they ran. They no longer exist in the checkout.

### A.1 `src/server/venue-console/__spike__/atomicity.spike.test.ts`

~~~~ts
/**
 * SPIKE, not product code. Deleted after the run; the source is kept in the
 * design report (prove-atomicity.md).
 *
 * Question: can ONE database transaction hold the issuance (manifest receipt
 * and comp_codes rows), the plan rows and the event row, so that a failure
 * anywhere leaves nothing behind?
 *
 * Every test runs three ways:
 *   A   the real store, executeVenueIssuance, handed the outer transaction through a cast.
 *       Its own transaction becomes a savepoint. store.ts is untouched.
 *   B1  a copy of the store's transaction body run directly in the outer transaction.
 *   B2  a copy of the store minus its lock retry (still calls .transaction(), so a savepoint).
 * B1 and B2 live in ./store-variants.spike.ts and rehearse what option B would add to store.ts.
 *
 * spike_plans and spike_events stand in for organisation_plans and
 * organisation_events, which do not exist yet. They are ordinary tables in
 * the throwaway file database. A TEMP table would not work here: the local
 * libSQL client hands its connection to each transaction and opens a new one
 * for the next call, and a TEMP table lives on one connection only.
 *
 * Nothing here prints a code, a fingerprint or a raw error message.
 */
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq, sql } from "drizzle-orm";
import { freshFileDb } from "@/server/db/memory-test-db";
import * as schema from "@/server/db/schema";
import { compCodes, entitlements, meta, users, workspaces, workspaceMembers } from "@/server/db/schema";
import { generateCompCode } from "@/lib/comp-code";
import {
  issuanceReceiptKey, manifestHash, venueCodeFingerprint, withdrawalReceiptKey, VenueIssuanceError,
  type IssuanceCommand, type IssuanceEnvironment, type IssuanceManifest, type IssuanceReadback,
} from "@/lib/venue-issuance/protocol";
import { executeVenueIssuance, type VenueIssuanceDb } from "@/server/venue-issuance/store";
import { executeVenueIssuanceInB1, executeVenueIssuanceOnceB2 } from "./store-variants.spike";

let claim: typeof import("@/server/db/comp-redemption").claimCompEntitlement;
before(async () => {
  process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "review";
  process.env.NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV = "preview";
  claim = (await import("@/server/db/comp-redemption")).claimCompEntitlement;
});

const now = Date.parse("2026-09-04T16:00:00.000Z");

/** What a caller of database.transaction(...) is handed. */
type OuterTx = Parameters<Parameters<VenueIssuanceDb["transaction"]>[0]>[0];
/** THE CAST UNDER TEST: option A needs the outer transaction to pass as the store's database. */
const inside = (tx: OuterTx): VenueIssuanceDb => tx as unknown as VenueIssuanceDb;

type Way = {
  name: string;
  /** One store call made inside the caller's outer transaction. */
  run: (tx: OuterTx, command: IssuanceCommand, environment: IssuanceEnvironment, at: number) => Promise<IssuanceReadback>;
  /** Does one call open a savepoint inside the outer transaction? */
  savepoint: boolean;
};
const ways: Way[] = [
  { name: "A", savepoint: true, run: (tx, command, environment, at) => executeVenueIssuance(inside(tx), command, environment, at) },
  { name: "B1", savepoint: false, run: (tx, command, environment, at) => executeVenueIssuanceInB1(tx, command, environment, at) },
  { name: "B2", savepoint: true, run: (tx, command, environment, at) => executeVenueIssuanceOnceB2(tx, command, environment, at) },
];

type IssueCommand = Extract<IssuanceCommand, { operation: "issue" }>;
function issue(count = 1, idChar = "a"): IssueCommand {
  const codes = Array.from({ length: count }, (_, i) => ({
    licenseCodeId: "vlc-" + (idChar + String(i + 1)).padStart(32, "0"), code: generateCompCode("VENUE"),
  }));
  const manifest: IssuanceManifest = {
    version: 1, issuanceId: "vi-" + idChar.repeat(32), sponsorId: "s-test", sponsorSlug: "test-venue",
    sponsorName: "Synthetic venue", environment: "internal_test", issuedAt: now,
    eligibility: { kind: "standard", reference: "event-synthetic", startsAt: now - 86400000, endsAt: now + 86400000 },
    tier: "wedding", durationDays: 548,
    codes: codes.map(row => ({ licenseCodeId: row.licenseCodeId, codeFingerprint: venueCodeFingerprint(row.code) })),
  };
  return { operation: "issue", manifest, codes };
}

async function fixture() {
  const f = await freshFileDb();
  await f.client.execute("PRAGMA journal_mode=WAL");
  await f.client.executeMultiple(`
    CREATE TABLE spike_plans (id TEXT PRIMARY KEY NOT NULL, issuance_id TEXT NOT NULL, license_code_id TEXT NOT NULL UNIQUE);
    CREATE TABLE spike_events (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, at INTEGER NOT NULL);
  `);
  for (const id of ["owner", "other"]) await f.db.insert(users).values({ id, clerkId: id, initials: "FX", color: "fixture" });
  for (const id of ["a", "b"]) {
    await f.db.insert(workspaces).values({ id, slug: id, name: id, ownerUserId: "owner", contextType: "wedding" });
    await f.db.insert(workspaceMembers).values({ workspaceId: id, userId: "owner", role: "owner" });
  }
  return f;
}
type Fixture = Awaited<ReturnType<typeof fixture>>;

async function counts(f: Fixture) {
  const n = async (table: string) => Number((await f.client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
  return {
    compCodes: await n("comp_codes"), meta: await n("meta"), plans: await n("spike_plans"),
    events: await n("spike_events"), entitlements: await n("entitlements"),
  };
}
const nothing = { compCodes: 0, meta: 0, plans: 0, events: 0, entitlements: 0 };
const receipts = async (f: Fixture, key: string) => (await f.db.select().from(meta).where(eq(meta.key, key))).length;

/** Stand-ins for the organisation_plans rows and the organisation_events row. */
async function writeEvent(tx: OuterTx, kind: string, at = now) {
  await tx.run(sql`INSERT INTO spike_events (kind, at) VALUES (${kind}, ${at})`);
}
async function writePlansAndEvent(tx: OuterTx, readback: IssuanceReadback, kind: string) {
  for (const code of readback.codes) {
    await tx.run(sql`INSERT INTO spike_plans (id, issuance_id, license_code_id) VALUES (${"plan-" + code.licenseCodeId}, ${readback.issuanceId}, ${code.licenseCodeId})`);
  }
  await writeEvent(tx, kind);
}
/** The whole unit as the console service would run it. */
function issueWithPlansAndEvent(way: Way, database: VenueIssuanceDb, input: IssueCommand, at = now) {
  return database.transaction(async tx => {
    const readback = await way.run(tx, input, "internal_test", at);
    await writePlansAndEvent(tx, readback, "plan_issued");
    return readback;
  });
}

/** A second Drizzle handle on the same client that records statement text (never parameters). */
function recording(f: Fixture) {
  const statements: string[] = [];
  const database = drizzle(f.client, { schema, logger: { logQuery: (query: string) => { statements.push(query); } } });
  const control = () => statements.filter(text => /^(savepoint|release savepoint|rollback to savepoint|begin|commit|rollback)\b/i.test(text));
  return { database, control };
}
const codeOf = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string; cause?: { code?: string } } } | null;
  return e?.code ?? e?.cause?.code ?? e?.cause?.cause?.code ?? "(no code)";
};
const isRefusal = (code: string) => (error: unknown) => error instanceof VenueIssuanceError && error.code === code;

for (const way of ways) {
  test(`[${way.name}] (a) issuance, plan rows and the event row commit together`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      const { database, control } = recording(f);
      let seenByAnotherConnectionBeforeCommit = -1;
      let seenInsideBeforeCommit = -1;
      const result = await database.transaction(async tx => {
        const readback = await way.run(tx, input, "internal_test", now);
        await writePlansAndEvent(tx, readback, "plan_issued");
        seenInsideBeforeCommit = (await tx.select().from(compCodes)).length;
        // The client opens a fresh connection while the transaction owns the old one.
        // If the store had committed on its own, this reader would already see the codes.
        seenByAnotherConnectionBeforeCommit = Number((await f.client.execute("SELECT count(*) AS n FROM comp_codes")).rows[0].n);
        return readback;
      });
      assert.equal(seenInsideBeforeCommit, 2, "the codes are visible inside the outer transaction");
      assert.equal(seenByAnotherConnectionBeforeCommit, 0, "nothing is committed until the outer transaction commits");
      assert.deepEqual(result.codes.map(code => code.state), ["available", "available"]);
      assert.equal(JSON.stringify(result).includes(input.codes[0].code), false, "the readback carries no bearer");
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 1, plans: 2, events: 1, entitlements: 0 });
      assert.equal(await receipts(f, issuanceReceiptKey(input.manifest.issuanceId)), 1);
      assert.deepEqual(control(), way.savepoint ? ["savepoint sp0", "release savepoint sp0"] : []);
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (b) an error thrown after the issuance leaves zero comp_codes rows and no manifest receipt; identical retry completes`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      let issuedInside = -1;
      await assert.rejects(f.db.transaction(async tx => {
        const readback = await way.run(tx, input, "internal_test", now);
        issuedInside = (await tx.select().from(compCodes)).length;
        await tx.run(sql`INSERT INTO spike_plans (id, issuance_id, license_code_id) VALUES ('plan-1', ${readback.issuanceId}, ${readback.codes[0].licenseCodeId})`);
        throw new Error("synthetic failure after issuance");
      }), /synthetic failure after issuance/);
      assert.equal(issuedInside, 2, "the issuance had really happened inside the transaction");
      assert.deepEqual(await counts(f), nothing);
      assert.equal(await receipts(f, issuanceReceiptKey(input.manifest.issuanceId)), 0);

      const retry = await issueWithPlansAndEvent(way, f.db, input);
      assert.deepEqual(retry.codes.map(code => code.state), ["available", "available"]);
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 1, plans: 2, events: 1, entitlements: 0 });
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (b) a database failure on the event insert rolls back the codes, the receipt and the plan rows`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      await f.client.execute("CREATE TRIGGER spike_event_failure BEFORE INSERT ON spike_events BEGIN SELECT RAISE(ABORT,'synthetic event failure'); END");
      await assert.rejects(issueWithPlansAndEvent(way, f.db, input));
      assert.deepEqual(await counts(f), nothing);
      assert.equal(await receipts(f, issuanceReceiptKey(input.manifest.issuanceId)), 0);
      await f.client.execute("DROP TRIGGER spike_event_failure");
      await issueWithPlansAndEvent(way, f.db, input);
      // A lost response cannot tell the caller whether the prior commit happened.
      await f.db.transaction(tx => way.run(tx, input, "internal_test", now + 1000));
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 1, plans: 2, events: 1, entitlements: 0 });
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (c) conflict after a partial write, CAUGHT by the caller, who then commits`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      // A legacy row that collides with the SECOND code: the store inserts the first code, then refuses.
      await f.db.insert(compCodes).values({ code: input.codes[1].code, tier: "wedding", durationDays: 548, quantity: 1, redeemed: 0 });
      const { database, control } = recording(f);
      let refusal: unknown;
      let codeRowsInsideAfterRefusal = -1;
      await database.transaction(async tx => {
        await writeEvent(tx, "before");
        try { await way.run(tx, input, "internal_test", now); } catch (error) { refusal = error; }
        codeRowsInsideAfterRefusal = (await tx.select().from(compCodes)).length;
        await writeEvent(tx, "after"); // the outer transaction is still usable
      });
      assert.ok(refusal instanceof VenueIssuanceError, "the store's typed error reaches the caller unchanged");
      assert.equal(refusal.code, "conflict");
      assert.equal(await receipts(f, issuanceReceiptKey(input.manifest.issuanceId)), 0);
      if (way.savepoint) {
        assert.equal(codeRowsInsideAfterRefusal, 1, "only the legacy row: the first code's insert was rolled back to the savepoint");
        assert.deepEqual(await counts(f), { compCodes: 1, meta: 0, plans: 0, events: 2, entitlements: 0 });
        assert.deepEqual(control(), ["savepoint sp0", "rollback to savepoint sp0"]);
      } else {
        // No savepoint: the half-made batch stays in the caller's transaction, and the caller committed it.
        assert.equal(codeRowsInsideAfterRefusal, 2, "the legacy row AND the first code of the refused batch");
        assert.deepEqual(await counts(f), { compCodes: 2, meta: 0, plans: 0, events: 2, entitlements: 0 });
        assert.deepEqual(control(), []);
        // That stray code has no manifest receipt, belongs to no listed plan, and is live.
        const stray = await claim(f.db, { code: input.codes[0].code, actorUserId: "owner", candidateProjectId: "a", now: new Date(now + 1000) });
        assert.equal(stray.ok, true, "a stray code committed without its manifest can be redeemed");
      }
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (c) conflict left to propagate: the caller's own rows roll back with it`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      await f.db.insert(compCodes).values({ code: input.codes[1].code, tier: "wedding", durationDays: 548, quantity: 1, redeemed: 0 });
      await assert.rejects(f.db.transaction(async tx => {
        await writeEvent(tx, "before");
        await way.run(tx, input, "internal_test", now);
      }), isRefusal("conflict"));
      assert.deepEqual(await counts(f), { compCodes: 1, meta: 0, plans: 0, events: 0, entitlements: 0 });
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (c) invalid, twice, then a good issuance in the SAME outer transaction`, async () => {
    const f = await fixture();
    try {
      const good = issue(1);
      const tampered = structuredClone(good);
      tampered.codes[0].code = generateCompCode("VENUE"); // no longer matches its fingerprint
      const { database, control } = recording(f);
      const seen: string[] = [];
      const result = await database.transaction(async tx => {
        // Shape failure: thrown by parseIssuanceCommand before any SQL (store.ts:14).
        try { await way.run(tx, tampered, "internal_test", now); } catch (error) { seen.push(codeOf(error)); }
        // Environment mismatch: thrown inside the store's transaction before any write (store.ts:19).
        try { await way.run(tx, good, "production", now); } catch (error) { seen.push(codeOf(error)); }
        const readback = await way.run(tx, good, "internal_test", now);
        await writePlansAndEvent(tx, readback, "plan_issued");
        return readback;
      });
      assert.deepEqual(seen, ["invalid", "invalid"]);
      assert.deepEqual(result.codes.map(code => code.state), ["available"]);
      assert.deepEqual(await counts(f), { compCodes: 1, meta: 1, plans: 1, events: 1, entitlements: 0 });
      // The parse failure opens no savepoint. Drizzle rolls back to a savepoint without releasing it;
      // a later savepoint of the same name still works and the outer COMMIT closes both.
      assert.deepEqual(control(), way.savepoint ? ["savepoint sp0", "rollback to savepoint sp0", "savepoint sp0", "release savepoint sp0"] : []);
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (c) a failure that kills the whole transaction underneath the store still leaves nothing behind`, async (t) => {
    const f = await fixture();
    try {
      const input = issue(1);
      await f.client.execute("CREATE TRIGGER spike_kill BEFORE INSERT ON comp_codes BEGIN SELECT RAISE(ROLLBACK,'synthetic rollback'); END");
      let failure: unknown;
      try {
        await f.db.transaction(async tx => {
          await writeEvent(tx, "before");
          await way.run(tx, input, "internal_test", now);
        });
      } catch (error) { failure = error; }
      assert.ok(failure instanceof Error);
      assert.equal(failure instanceof VenueIssuanceError, false);
      assert.equal(codeOf(failure), "TRANSACTION_CLOSED", "the first error is replaced by the failed rollback");
      t.diagnostic("error code the caller sees: " + codeOf(failure));
      assert.deepEqual(await counts(f), nothing);
      await f.client.execute("DROP TRIGGER spike_kill");
      await issueWithPlansAndEvent(way, f.db, input);
      assert.deepEqual(await counts(f), { compCodes: 1, meta: 1, plans: 1, events: 1, entitlements: 0 });
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (d) the same command in a NEW outer transaction is idempotent; regenerated codes under the same id are refused`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      const first = await issueWithPlansAndEvent(way, f.db, input);
      const before = await counts(f);
      assert.deepEqual(before, { compCodes: 2, meta: 1, plans: 2, events: 1, entitlements: 0 });

      const second = await f.db.transaction(tx => way.run(tx, input, "internal_test", now));
      assert.deepEqual(second, first, "same readback, value for value");
      assert.deepEqual(await counts(f), before);

      const later = await f.db.transaction(tx => way.run(tx, input, "internal_test", now + 1000));
      assert.equal(later.checkedAt, now + 1000);
      assert.deepEqual({ ...later, checkedAt: 0 }, { ...first, checkedAt: 0 }, "only checkedAt moves");
      assert.deepEqual(Object.keys(later).sort(), ["checkedAt", "codes", "issuanceId", "manifestHash", "version"]);
      assert.deepEqual(Object.keys(later.codes[0]).sort(), ["codeFingerprint", "licenseCodeId", "state"]);

      // Twice inside ONE outer transaction is just as quiet.
      const twice = await f.db.transaction(async tx => [
        await way.run(tx, input, "internal_test", now),
        await way.run(tx, input, "internal_test", now),
      ]);
      assert.deepEqual(twice, [first, first]);
      assert.deepEqual(await counts(f), before);

      // A retry that regenerated its codes under the same issuance id never mints a second set.
      const regenerated = issue(2);
      assert.equal(regenerated.manifest.issuanceId, input.manifest.issuanceId);
      await assert.rejects(f.db.transaction(tx => way.run(tx, regenerated, "internal_test", now)), isRefusal("conflict"));
      assert.deepEqual(await counts(f), before);

      // Replaying the WHOLE unit is not idempotent by itself: the caller's plan rows collide.
      // It rolls back as one unit and changes nothing, so the request-key lookup must come first.
      await assert.rejects(issueWithPlansAndEvent(way, f.db, input));
      assert.deepEqual(await counts(f), before);
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (e) withdraw inside an outer transaction rolls back and commits with the caller's event row, and is idempotent`, async () => {
    const f = await fixture();
    try {
      const input = issue(2);
      await issueWithPlansAndEvent(way, f.db, input);
      const withdrawal = {
        operation: "withdraw" as const, issuanceId: input.manifest.issuanceId,
        manifestHash: manifestHash(input.manifest), licenseCodeId: input.codes[0].licenseCodeId,
      };
      const receiptKey = withdrawalReceiptKey(input.manifest.issuanceId, input.codes[0].licenseCodeId);
      const codeRow = async () => (await f.db.select().from(compCodes).where(eq(compCodes.code, input.codes[0].code)))[0];

      // Rolled back: an error after the withdrawal undoes it.
      let stateInside = "";
      await assert.rejects(f.db.transaction(async tx => {
        const readback = await way.run(tx, withdrawal, "internal_test", now + 1000);
        stateInside = readback.codes[0].state;
        await writeEvent(tx, "plan_withdrawn", now + 1000);
        throw new Error("synthetic failure after withdrawal");
      }), /synthetic failure after withdrawal/);
      assert.equal(stateInside, "withdrawn", "the withdrawal had really happened inside the transaction");
      assert.equal((await codeRow()).expiresAt, null, "the code is not withdrawn");
      assert.equal(await receipts(f, receiptKey), 0, "no withdrawal receipt");
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 1, plans: 2, events: 1, entitlements: 0 });

      // Committed together.
      const { database, control } = recording(f);
      const done = await database.transaction(async tx => {
        const readback = await way.run(tx, withdrawal, "internal_test", now + 2000);
        await writeEvent(tx, "plan_withdrawn", now + 2000);
        return readback;
      });
      assert.deepEqual(done.codes.map(code => code.state), ["withdrawn", "available"]);
      assert.equal((await codeRow()).expiresAt?.getTime(), 0);
      assert.equal(await receipts(f, receiptKey), 1);
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 2, plans: 2, events: 2, entitlements: 0 });
      assert.deepEqual(control(), way.savepoint ? ["savepoint sp0", "release savepoint sp0"] : []);

      // Idempotent in a new outer transaction.
      const again = await f.db.transaction(tx => way.run(tx, withdrawal, "internal_test", now + 3000));
      assert.deepEqual(again.codes, done.codes);
      assert.deepEqual(await counts(f), { compCodes: 2, meta: 2, plans: 2, events: 2, entitlements: 0 });

      // And it holds for the couple: the withdrawn code grants nothing.
      assert.deepEqual(
        await claim(f.db, { code: input.codes[0].code, actorUserId: "owner", candidateProjectId: "a", now: new Date(now + 4000) }),
        { ok: false, reason: "expired" },
      );
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (e) withdraw of a started plan: already_claimed, the grant is untouched, the outer transaction still commits`, async () => {
    const f = await fixture();
    try {
      const input = issue(1);
      await issueWithPlansAndEvent(way, f.db, input);
      const started = await claim(f.db, { code: input.codes[0].code, actorUserId: "owner", candidateProjectId: "a", now: new Date(now + 1000) });
      assert.equal(started.ok, true);
      const withdrawal = {
        operation: "withdraw" as const, issuanceId: input.manifest.issuanceId,
        manifestHash: manifestHash(input.manifest), licenseCodeId: input.codes[0].licenseCodeId,
      };
      const { database, control } = recording(f);
      let refusal: unknown;
      await database.transaction(async tx => {
        try { await way.run(tx, withdrawal, "internal_test", now + 2000); } catch (error) { refusal = error; }
        await writeEvent(tx, "withdraw_refused", now + 2000);
      });
      assert.ok(refusal instanceof VenueIssuanceError);
      assert.equal(refusal.code, "already_claimed");
      const [row] = await f.db.select().from(compCodes).where(eq(compCodes.code, input.codes[0].code));
      assert.equal(row.redeemed, 1);
      assert.equal(row.expiresAt, null);
      assert.equal((await f.db.select().from(entitlements)).length, 1);
      assert.equal(await receipts(f, withdrawalReceiptKey(input.manifest.issuanceId, input.codes[0].licenseCodeId)), 0);
      assert.equal((await counts(f)).events, 2);
      assert.deepEqual(control(), way.savepoint ? ["savepoint sp0", "rollback to savepoint sp0"] : []);
    } finally { f.cleanup(); }
  });

  test(`[${way.name}] (f) a held write lock refuses the OUTER begin; the callback, and so the store, never runs`, async () => {
    const f = await fixture();
    const filename = String((await f.client.execute("PRAGMA database_list")).rows[0].file);
    const second = createClient({ url: pathToFileURL(filename).href });
    try {
      const input = issue(1);
      const otherWriter = await second.transaction("write"); // BEGIN IMMEDIATE on another connection
      let callbackRuns = 0;
      let busy: unknown;
      try {
        await f.db.transaction(async tx => { callbackRuns++; return way.run(tx, input, "internal_test", now); });
      } catch (error) { busy = error; }
      await otherWriter.rollback();
      assert.equal(codeOf(busy), "SQLITE_BUSY");
      assert.equal(callbackRuns, 0);
      assert.deepEqual(await counts(f), nothing);
    } finally { second.close(); f.cleanup(); }
  });

  test(`[${way.name}] (g) a raw database error from the issue path carries the bearer code in its message`, async () => {
    const f = await fixture();
    try {
      const input = issue(1);
      await f.client.execute("CREATE TRIGGER spike_abort BEFORE INSERT ON comp_codes BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
      let failure: unknown;
      try { await f.db.transaction(tx => way.run(tx, input, "internal_test", now)); } catch (error) { failure = error; }
      assert.ok(failure instanceof Error);
      assert.equal(failure instanceof VenueIssuanceError, false);
      assert.equal(failure.message.includes(input.codes[0].code), true, "so the console must map it and never log it");
      assert.deepEqual(await counts(f), nothing);
    } finally { f.cleanup(); }
  });
}
~~~~

### A.2 `src/server/venue-console/__spike__/store-variants.spike.ts`

~~~~ts
/**
 * SPIKE, not product code. Deleted after the run.
 *
 * Rehearsal copies of what option B would put in src/server/venue-issuance/store.ts,
 * so option B can be run and compared with option A without editing the store.
 * The transaction body below is store.ts lines 16 to 56, copied without change.
 *
 *   B1  executeVenueIssuanceInB1(tx, ...)     the body alone, inside the caller's transaction.
 *                                             No nested transaction, no lock retry.
 *   B2  executeVenueIssuanceOnceB2(db, ...)   the store minus its lock retry. It still calls
 *                                             .transaction(), so on a database it begins a
 *                                             transaction and on a transaction it opens a savepoint.
 */
import { and, eq } from "drizzle-orm";
import { compCodes, entitlements, meta } from "@/server/db/schema";
import {
  issuanceReceiptKey, manifestHash, parseIssuanceCommand, withdrawalReceiptKey, VenueIssuanceError,
  type IssuanceCommand, type IssuanceEnvironment, type IssuanceManifest, type IssuanceReadback,
} from "@/lib/venue-issuance/protocol";
import { canonicalVenueCodeNotes, readCode, readManifest, readback, type VenueIssuanceDb } from "@/server/venue-issuance/canonical";

const fail = (code: ConstructorParameters<typeof VenueIssuanceError>[0]): never => { throw new VenueIssuanceError(code); };

/** The narrowest handle the body needs. An outer transaction satisfies it with no cast. */
export type IssuanceWriter = Pick<VenueIssuanceDb, "select" | "insert" | "update">;

async function body(tx: IssuanceWriter, command: IssuanceCommand, environment: IssuanceEnvironment, now: number): Promise<IssuanceReadback> {
    let manifest: IssuanceManifest;
    if (command.operation === "issue") {
      manifest = command.manifest;
      if (manifest.environment !== environment || manifest.issuedAt > now) return fail("invalid");
      const key = issuanceReceiptKey(manifest.issuanceId);
      const [existing] = await tx.select().from(meta).where(eq(meta.key, key));
      if (existing) {
        const prior = await readManifest(tx, manifest.issuanceId);
        if (manifestHash(prior) !== manifestHash(manifest)) return fail("conflict");
      } else {
        for (let i = 0; i < command.codes.length; i++) {
          const code = command.codes[i];
          const [collision] = await tx.select({ code: compCodes.code }).from(compCodes).where(eq(compCodes.code, code.code));
          if (collision) return fail("conflict"); // Never adopt a historical code by hashing it.
          await tx.insert(compCodes).values({ code: code.code, tier: "wedding", durationDays: 548,
            quantity: 1, redeemed: 0, notes: canonicalVenueCodeNotes(manifest, manifest.codes[i]), expiresAt: null });
        }
        await tx.insert(meta).values({ key, value: JSON.stringify({ manifest, manifestHash: manifestHash(manifest) }) });
      }
    } else {
      manifest = await readManifest(tx, command.issuanceId);
      if (manifest.environment !== environment || manifestHash(manifest) !== command.manifestHash) return fail("conflict");
      if (command.operation === "withdraw") {
        const expected = manifest.codes.find(code => code.licenseCodeId === command.licenseCodeId);
        if (!expected) return fail("not_found");
        const row = await readCode(tx, manifest, expected);
        const grants = await tx.select({ id: entitlements.id }).from(entitlements)
          .where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + row.code)));
        if (row.redeemed !== 0 || grants.length) return fail("already_claimed");
        const key = withdrawalReceiptKey(manifest.issuanceId, expected.licenseCodeId);
        const [prior] = await tx.select().from(meta).where(eq(meta.key, key));
        if (!prior) {
          if (row.expiresAt !== null) return fail("conflict");
          const changed = await tx.update(compCodes).set({ expiresAt: new Date(0) })
            .where(and(eq(compCodes.code, row.code), eq(compCodes.redeemed, 0))).returning({ code: compCodes.code });
          if (changed.length !== 1) return fail("already_claimed");
          await tx.insert(meta).values({ key, value: JSON.stringify({ version: 1, manifestHash: command.manifestHash, withdrawnAt: now }) });
        }
      }
    }
    return readback(tx, manifest, now);
}

/** B1: runs in the caller's transaction. The caller owns begin, commit, rollback and lock retry. */
export async function executeVenueIssuanceInB1(tx: IssuanceWriter, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback> {
  return body(tx, parseIssuanceCommand(raw), environment, now);
}

/** B2: one attempt, no lock retry. A transaction on a database, a savepoint on a transaction. */
export async function executeVenueIssuanceOnceB2(database: Pick<VenueIssuanceDb, "transaction">, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback> {
  const command = parseIssuanceCommand(raw);
  return database.transaction(async tx => body(tx, command, environment, now), { behavior: "immediate" });
}
~~~~

### A.3 `src/server/venue-console/__spike__/busy.spike.test.ts`

~~~~ts
/**
 * SPIKE, not product code. Deleted after the run.
 *
 * Where does lock retry belong? The first run of the atomicity spike showed
 * the unit's callback running twice after a contended BEGIN. This file finds
 * out why, at three levels:
 *   1. the bare @libsql/client, no Drizzle, no store;
 *   2. the whole unit under an outer retry, run the three ways (A, B1, B2)
 *      in WAL and in rollback-journal (DELETE) mode;
 *   3. today's top-level store call under the same contention.
 *
 * It prints statement verbs, error codes and SQLite's own lock messages only.
 * A message is printed only for a statement that has no parameters.
 * Timings and retry counts depend on when the garbage collector runs, so the
 * traces are diagnostics; the assertions cover only what is deterministic.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql } from "drizzle-orm";
import { freshFileDb } from "@/server/db/memory-test-db";
import * as schema from "@/server/db/schema";
import { generateCompCode } from "@/lib/comp-code";
import { venueCodeFingerprint, type IssuanceCommand, type IssuanceEnvironment, type IssuanceManifest, type IssuanceReadback } from "@/lib/venue-issuance/protocol";
import { executeVenueIssuance, type VenueIssuanceDb } from "@/server/venue-issuance/store";
import { executeVenueIssuanceInB1, executeVenueIssuanceOnceB2 } from "./store-variants.spike";

const now = Date.parse("2026-09-04T16:00:00.000Z");
type OuterTx = Parameters<Parameters<VenueIssuanceDb["transaction"]>[0]>[0];
const inside = (tx: OuterTx): VenueIssuanceDb => tx as unknown as VenueIssuanceDb;
type Way = { name: string; run: (tx: OuterTx, command: IssuanceCommand, environment: IssuanceEnvironment, at: number) => Promise<IssuanceReadback> };
const ways: Way[] = [
  { name: "A (real store through the cast: savepoint and the store's own retry loop)", run: (tx, c, e, at) => executeVenueIssuance(inside(tx), c, e, at) },
  { name: "B1 (transaction body only: no savepoint, no inner retry)", run: (tx, c, e, at) => executeVenueIssuanceInB1(tx, c, e, at) },
  { name: "B2 (store minus its retry loop: savepoint, no inner retry)", run: (tx, c, e, at) => executeVenueIssuanceOnceB2(tx, c, e, at) },
];
function issue(): Extract<IssuanceCommand, { operation: "issue" }> {
  const codes = [{ licenseCodeId: "vlc-" + "1".padStart(32, "0"), code: generateCompCode("VENUE") }];
  const manifest: IssuanceManifest = {
    version: 1, issuanceId: "vi-" + "a".repeat(32), sponsorId: "s-test", sponsorSlug: "test-venue",
    sponsorName: "Synthetic venue", environment: "internal_test", issuedAt: now,
    eligibility: { kind: "standard", reference: "event-synthetic", startsAt: now - 86400000, endsAt: now + 86400000 },
    tier: "wedding", durationDays: 548,
    codes: codes.map(row => ({ licenseCodeId: row.licenseCodeId, codeFingerprint: venueCodeFingerprint(row.code) })),
  };
  return { operation: "issue", manifest, codes };
}
type Coded = { code?: string; message?: string; query?: unknown; cause?: Coded } | null;
const codeOf = (error: unknown) => {
  const e = error as Coded;
  return e?.code ?? e?.cause?.code ?? e?.cause?.cause?.code ?? "(no code)";
};
const verb = (text: string) => text.trim().split(/\s+/).slice(0, 3).join(" ").toLowerCase();
/** For the bare client: every statement used below is a literal with no parameters. */
const bare = async (work: () => Promise<unknown>) => {
  try { await work(); return "ok"; } catch (error) { return `${codeOf(error)} "${String((error as Coded)?.message)}"`; }
};
/** Through Drizzle: SQLite's own text, only where the failing statement carries no parameters. */
function where(error: unknown): string {
  const e = error as Coded;
  const query = typeof e?.query === "string" ? verb(e.query) : null;
  if (query === null) return `thrown by BEGIN or COMMIT: "${String(e?.message)}"`;
  if (/^(savepoint|release|rollback)/.test(query)) return `thrown by "${query}": "${String(e?.cause?.message)}"`;
  return `thrown by "${query}" (message withheld: the statement has parameters)`;
}

async function fixture(journal: "WAL" | "DELETE") {
  const f = await freshFileDb();
  const mode = String((await f.client.execute(`PRAGMA journal_mode=${journal}`)).rows[0][0]);
  await f.client.execute("CREATE TABLE spike_events (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, at INTEGER NOT NULL)");
  const filename = String((await f.client.execute("PRAGMA database_list")).rows[0].file);
  const second = createClient({ url: pathToFileURL(filename).href });
  return { ...f, mode, second, close: () => { second.close(); f.cleanup(); } };
}

test("1. bare client, WAL: a BEGIN refused with SQLITE_BUSY spoils that connection for SAVEPOINT and COMMIT", async (t) => {
  const f = await fixture("WAL");
  try {
    const clean = await f.client.transaction("write");
    t.diagnostic("control, no refused BEGIN on this connection: SAVEPOINT -> " + await bare(() => clean.execute("SAVEPOINT s0")));
    t.diagnostic("control, no refused BEGIN on this connection: COMMIT -> " + await bare(() => clean.commit()));

    const otherWriter = await f.second.transaction("write");
    const refused = await bare(() => f.client.transaction("write"));
    t.diagnostic("BEGIN while another connection holds the write lock -> " + refused);
    await otherWriter.rollback();

    // The lock is free now. Same client, same connection as the refused BEGIN.
    const tx = await f.client.transaction("write");
    t.diagnostic("lock released; BEGIN on the same connection -> ok");
    const insert = await bare(() => tx.execute("INSERT INTO spike_events (kind, at) VALUES ('plain', 0)"));
    t.diagnostic("plain INSERT -> " + insert);
    const savepoint = await bare(() => tx.execute("SAVEPOINT s1"));
    t.diagnostic("SAVEPOINT -> " + savepoint);
    const commit = await bare(() => tx.commit());
    t.diagnostic("COMMIT -> " + commit);
    await tx.rollback();
    assert.match(refused, /^SQLITE_BUSY/);
    assert.equal(insert, "ok");
    assert.match(savepoint, /^SQLITE_BUSY .*cannot open savepoint - SQL statements in progress/);
    assert.match(commit, /^SQLITE_BUSY .*cannot commit transaction - SQL statements in progress/);

    // The client gave that connection away, so the next transaction gets a new, healthy one.
    const next = await f.client.transaction("write");
    const nextSavepoint = await bare(() => next.execute("SAVEPOINT s2"));
    const nextCommit = await bare(() => next.commit());
    t.diagnostic("next transaction, new connection: SAVEPOINT -> " + nextSavepoint + "; COMMIT -> " + nextCommit);
    assert.equal(nextSavepoint, "ok");
    assert.equal(nextCommit, "ok");
  } finally { f.close(); }
});

test("1b. bare client, WAL: a forced garbage collection clears it (needs --expose-gc)", { skip: typeof globalThis.gc !== "function" }, async (t) => {
  const f = await fixture("WAL");
  try {
    const otherWriter = await f.second.transaction("write");
    await bare(() => f.client.transaction("write"));
    await otherWriter.rollback();
    for (let i = 0; i < 5; i++) { globalThis.gc?.(); await new Promise(resolve => setTimeout(resolve, 20)); }
    const tx = await f.client.transaction("write");
    const savepoint = await bare(() => tx.execute("SAVEPOINT s1"));
    const commit = await bare(() => tx.commit());
    t.diagnostic("after a forced collection: SAVEPOINT -> " + savepoint + "; COMMIT -> " + commit);
    await tx.rollback().catch(() => undefined);
  } finally { f.close(); }
});

for (const journal of ["WAL", "DELETE"] as const) {
  for (const way of ways) {
    test(`2. ${journal}, ${way.name}: the whole unit under an outer retry, after a contended BEGIN`, async (t) => {
      const f = await fixture(journal);
      try {
        const statements: string[] = [];
        const database = drizzle(f.client, { schema, logger: { logQuery: (query: string) => { statements.push(verb(query)); } } });
        const input = issue();
        const otherWriter = await f.second.transaction("write");
        const startedAt = Date.now();
        let released = -1;
        setTimeout(() => { void otherWriter.rollback().then(() => { released = Date.now() - startedAt; }); }, 60);

        const trace: string[] = [];
        let callbackRuns = 0;
        let committed = false;
        for (let attempt = 0; attempt < 6 && !committed; attempt++) {
          statements.length = 0;
          const runsBefore = callbackRuns;
          const began = Date.now() - startedAt;
          try {
            await database.transaction(async tx => {
              callbackRuns++;
              await tx.run(sql`INSERT INTO spike_events (kind, at) VALUES ('request key lookup stand-in', ${now})`);
              await way.run(tx, input, "internal_test", now);
              await tx.run(sql`INSERT INTO spike_events (kind, at) VALUES ('plan_issued', ${now})`);
            });
            committed = true;
            trace.push(`attempt ${attempt}, ${began}ms to ${Date.now() - startedAt}ms: committed; statements=${statements.length}`);
          } catch (error) {
            const savepoints = statements.filter(text => text.startsWith("savepoint")).length;
            trace.push(
              `attempt ${attempt}, ${began}ms to ${Date.now() - startedAt}ms: ${codeOf(error)} ${where(error)}; ` +
              `callback ran=${callbackRuns > runsBefore}; statements=${statements.length}, of which savepoint=${savepoints}`,
            );
            if (codeOf(error) !== "SQLITE_BUSY") throw error;
            await new Promise(resolve => setTimeout(resolve, 25 * 2 ** attempt));
          }
        }
        for (const line of trace) t.diagnostic(line);
        t.diagnostic(`journal=${f.mode}; other writer released at ${released}ms; callback ran ${callbackRuns} time(s); committed=${committed}; total ${Date.now() - startedAt}ms`);
        if (journal === "WAL") {
          assert.equal(committed, true);
          const n = async (table: string) => Number((await f.client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
          assert.deepEqual({ compCodes: await n("comp_codes"), meta: await n("meta"), events: await n("spike_events") }, { compCodes: 1, meta: 1, events: 2 });
        }
      } finally { f.close(); }
    });
  }
}

test("3. today's top-level store call under the same contention, WAL: time to complete", async (t) => {
  const f = await fixture("WAL");
  try {
    const input = issue();
    const otherWriter = await f.second.transaction("write");
    const startedAt = Date.now();
    setTimeout(() => { void otherWriter.rollback(); }, 60);
    const readback = await executeVenueIssuance(f.db, input, "internal_test", now);
    t.diagnostic(`executeVenueIssuance(db, ...) completed after ${Date.now() - startedAt}ms`);
    assert.equal(readback.codes[0].state, "available");
  } finally { f.close(); }
});
~~~~

### A.4 `src/server/venue-console/__spike__/types-probe.ts`

~~~~ts
/**
 * SPIKE, not product code. Type probes only: never executed. Deleted after the run.
 * Each probe that tsc reports is a probe that does NOT type-check; each probe
 * it stays silent on does. Probes 1 and 2 are expected to be reported, which
 * also proves tsc really read this file.
 */
import { compCodes } from "@/server/db/schema";
import type { IssuanceCommand } from "@/lib/venue-issuance/protocol";
import { executeVenueIssuance, type VenueIssuanceDb } from "@/server/venue-issuance/store";

/** What a caller of database.transaction(...) is handed. */
type OuterTx = Parameters<Parameters<VenueIssuanceDb["transaction"]>[0]>[0];
declare const tx: OuterTx;
declare const command: IssuanceCommand;

/* PROBE 1: no cast at all. */
export const probe1 = () => executeVenueIssuance(tx, command, "internal_test");

/* PROBE 2: a single assertion. */
export const probe2 = () => executeVenueIssuance(tx as VenueIssuanceDb, command, "internal_test");

/* PROBE 3: the double assertion the spike test uses. */
export const probe3 = () => executeVenueIssuance(tx as unknown as VenueIssuanceDb, command, "internal_test");

/* PROBE 4: which members does the database type have that the transaction type lacks?
 * 4a compiles only if "batch" is one of them. 4b compiles only if there is no other. */
type Missing = Exclude<keyof VenueIssuanceDb, keyof OuterTx>;
export const probe4a: Missing = "batch";
export const probe4b: "batch" = null as unknown as Missing;

/* PROBE 5: a typed adapter with no assertion: supply the one missing member. */
export function probe5(): VenueIssuanceDb {
  return Object.assign(tx, {
    batch: (): never => { throw new Error("batch is not available inside a transaction"); },
  });
}

/* PROBE 6 (option B2): would the transaction pass, uncast, if the store asked only for what it uses? */
type StoreNeeds = Pick<VenueIssuanceDb, "transaction">;
export const probe6: StoreNeeds = tx;

/* PROBE 8 (option B1): does the transaction pass, uncast, as the handle an in-transaction store function would take? */
type IssuanceWriter = Pick<VenueIssuanceDb, "select" | "insert" | "update">;
export const probe8: IssuanceWriter = tx;

/* PROBE 7: the nested call the store makes, config argument included, on the transaction type. */
export const probe7 = () => tx.transaction(async inner => inner.select().from(compCodes), { behavior: "immediate" });
~~~~

### A.5 `src/server/venue-console/__spike__/adapter.spike.test.ts`

~~~~ts
/**
 * SPIKE, not product code. Deleted after the run.
 * Option A without a type assertion: the typed adapter from types-probe.ts
 * (probe 5), run for real. It supplies the one member the transaction type
 * lacks, batch, as a function that refuses.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { freshFileDb } from "@/server/db/memory-test-db";
import { generateCompCode } from "@/lib/comp-code";
import { venueCodeFingerprint, type IssuanceCommand, type IssuanceManifest } from "@/lib/venue-issuance/protocol";
import { executeVenueIssuance, type VenueIssuanceDb } from "@/server/venue-issuance/store";

const now = Date.parse("2026-09-04T16:00:00.000Z");
type OuterTx = Parameters<Parameters<VenueIssuanceDb["transaction"]>[0]>[0];
/** No "as": tsc accepts this as a VenueIssuanceDb (types-probe.ts, probe 5). */
function issuanceDatabaseInside(tx: OuterTx): VenueIssuanceDb {
  return Object.assign(tx, {
    batch: (): never => { throw new Error("batch is not available inside a transaction"); },
  });
}
function issue(): Extract<IssuanceCommand, { operation: "issue" }> {
  const codes = [1, 2].map(i => ({ licenseCodeId: "vlc-" + String(i).padStart(32, "0"), code: generateCompCode("VENUE") }));
  const manifest: IssuanceManifest = {
    version: 1, issuanceId: "vi-" + "a".repeat(32), sponsorId: "s-test", sponsorSlug: "test-venue",
    sponsorName: "Synthetic venue", environment: "internal_test", issuedAt: now,
    eligibility: { kind: "standard", reference: "event-synthetic", startsAt: now - 86400000, endsAt: now + 86400000 },
    tier: "wedding", durationDays: 548,
    codes: codes.map(row => ({ licenseCodeId: row.licenseCodeId, codeFingerprint: venueCodeFingerprint(row.code) })),
  };
  return { operation: "issue", manifest, codes };
}

test("option A through the typed adapter: commits together, rolls back together", async () => {
  const f = await freshFileDb();
  try {
    await f.client.execute("CREATE TABLE spike_events (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, at INTEGER NOT NULL)");
    const n = async (table: string) => Number((await f.client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
    const input = issue();

    await assert.rejects(f.db.transaction(async tx => {
      await executeVenueIssuance(issuanceDatabaseInside(tx), input, "internal_test", now);
      throw new Error("synthetic failure after issuance");
    }), /synthetic failure after issuance/);
    assert.deepEqual({ compCodes: await n("comp_codes"), meta: await n("meta"), events: await n("spike_events") }, { compCodes: 0, meta: 0, events: 0 });

    const readback = await f.db.transaction(async tx => {
      const result = await executeVenueIssuance(issuanceDatabaseInside(tx), input, "internal_test", now);
      await tx.run(sql`INSERT INTO spike_events (kind, at) VALUES ('plan_issued', ${now})`);
      return result;
    });
    assert.deepEqual(readback.codes.map(code => code.state), ["available", "available"]);
    assert.deepEqual({ compCodes: await n("comp_codes"), meta: await n("meta"), events: await n("spike_events") }, { compCodes: 2, meta: 1, events: 1 });
  } finally { f.cleanup(); }
});
~~~~
