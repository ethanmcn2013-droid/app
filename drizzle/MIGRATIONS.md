# Tasks database migrations

New adoption receipts require `schemaFingerprintVersion: "sqlite-schema/2"`
and the complete current schema fingerprint. Existing unversioned receipts stay
immutable and may only replay an exactly recorded adoption. Any historical
fallback is explicitly labelled in the no-op result; it does not certify the
previously omitted schema or backup. See [compatibility and operator limits](receipts/local-schema-enumeration-2026-09-05/REPLAY.md).

`drizzle/migration-ledger.json` is the migration authority. It binds every SQL
file to an order, canonical LF SHA-256, execution policy, Drizzle journal entry,
content-addressed review receipt, optional schema snapshot, rollback plan, and
machine-verifiable postconditions.

The database keeps an exact row per supported runtime migration in
`signal_schema_migrations`. Drizzle's `__drizzle_migrations` table is maintained
only as a compatible high-water mirror. The Tasks runner verifies every exact
row and hash; it never trusts only the greatest timestamp.

## Frozen legacy chain

`0000` through `0013` reached production through a mixture of migration SQL and
historical schema pushes. They are registered as `legacy-adopt-only` evidence.
They must never be replayed against an existing database.

`0014_current_schema_baseline.sql` is the supported fresh-database baseline. It
contains all 24 application tables, 27 named indexes, the two parent/workspace
guard triggers, and the schema constraints represented in `schema.ts`. Normal
fresh databases apply this baseline and then every registered `forward`
migration in order; they do not replay 0000-0013.

## Current forward migration

`0029_project_drive_operations.sql` adds the durable Project Drive operation
journal on top of 0028's immutable custody model. It records provider intent,
stable folder or permission receipts, bounded recovery states and retry timing
without storing access tokens, raw provider errors or resumable-session URLs.
The reserved target generation intentionally exists before its eventual
`workspace_storage` row so a committed Drive folder can always be recovered.
Failed permission deletion does not create a second queue here:
`drive_folder_grants.revoke_pending`, paired with its exact `permission_id`, is
the sole revoke-repair ledger. A `project_delete` operation is removed only in
the final transaction that deletes its workspace, after those provider/grant
repairs succeed; the workspace FK uses `RESTRICT` to make that order explicit.

The checked-in review receipt is deliberately **not authorized for
production**. Local and CI application prove the migration now. Production
requires a fresh `tasks-migration-execution/1` receipt covering the exact
ledger, backup, target identity and isolated-copy dry run, plus the founder's
explicit production authorization.

Do not run `drizzle-kit migrate` directly. Its pinned LibSQL runner checks only
the latest timestamp and does not validate historical hashes. Use the Tasks
runner:

```text
pnpm db:status
pnpm db:migrate
pnpm db:bootstrap
```

An existing unledgered database fails closed with `adoption-required`. Adopt it
only with a target-bound production receipt after backup, isolated-copy dry
run, schema fingerprint, integrity check, foreign-key check, and every declared
postcondition passes:

```text
pnpm db:adopt -- \
  --environment=production \
  --confirm-production=tasks \
  --receipt=drizzle/receipts/production-adoption-2026-07-15.json
```

Adoption never executes 0000-0013 or the full baseline SQL. It verifies the
existing schema and then atomically records `0014` as `adopted_legacy` in the
exact ledger plus the compatible Drizzle high-water row. Re-running adoption or
migration is a strict no-op.

## Retired products: tables kept on purpose (21 December 2026)

Notes and Inbox are retired. Their tables stay, and no migration drops them:
the rows are people's data, and account export and erasure still cover them.

- Tasks database: `notifications` (Inbox read it; task actions and milestones
  still write it), and the `tasks.source_note_id` column with its
  `idx_tasks_source_note_id` index.
- Notes database: `notes`, `note_task_send_outbox`, `calendar_connections`,
  `spawned_calendar_events` and `user_preferences`. The `drizzle-notes/`
  migration history and receipts are kept as history. The Notes schema
  authoring scripts (`notes:db:generate`, `notes:db:push:unsafe`) and
  `drizzle.notes.config.ts` were removed, so no new Notes migration can be
  generated.

Dropping any of these is a separate, founder-approved change with its own
backup and receipt.

## Creating the next migration

1. Change `src/server/db/schema.ts`.
2. Do not run ordinary `drizzle-kit generate` until the snapshot chain is
   deliberately repaired: the latest checked-in snapshot is 0015 while the
   receipt-backed hand-reviewed chain continues through 0029. Blind generation
   from that stale base can repeat already-applied schema. Follow the latest
   hand-reviewed forward migration and journal shape, or repair snapshot
   continuity as its own reviewed package first.
3. Review the SQL and assign it the `forward` policy in
   `drizzle/migration-ledger.json` with its canonical LF SHA-256.
4. Add a `tasks-migration-receipt/1` review receipt containing the exact hash,
   reviewer, authorization, risk, rollback plan, and read-only SQL proofs.
5. Run `pnpm db:contract`. CI rejects extra files, missing files, hash changes,
   journal gaps, missing snapshots, and missing receipts.
6. Before production, create a `tasks-migration-execution/1` receipt with a
   verified backup hash, passed isolated-copy dry run, the exact target database
   identity, environment, ledger hash, and pending migration ids/hashes. Every
   remote database uses this safety path even if an environment flag is omitted
   or misspelled; unknown environment labels fail closed.
7. Run `pnpm db:migrate -- --environment=production
   --confirm-production=tasks --receipt=<execution-receipt>`.

The runner applies each forward migration, its proof guards, and both ledger
rows in one write transaction. If any proof fails, SQL and ledger writes roll
back together.

`db:push:unsafe` remains available only for disposable local schema forensics.
It is not part of development startup, CI, preview, production, or recovery.

## Production evidence retained on 2026-07-15

- 0013 planning-period backup and dry-run receipt.
- 0008-0012 atomic chain backup, dry-run, invariant, integrity, and FK receipt.
- Stable counts after repair: 11 users, 7 workspaces, 11 memberships, 131 tasks.
- Six data invariants at zero, `PRAGMA integrity_check = ok`, foreign-key
  violations = 0.

The committed adoption receipt stores only content hashes and non-secret proof
results. Database credentials and backup bytes stay outside the repository.

The retired `db-migrate` workflow's raw `.db-evidence/` upload must stay
disabled. The new `db-migrate-encrypted` workflow uploads only an age-encrypted
bundle of the backup body and full verification manifest with a sanitized
receipt, and requires upload acknowledgment before production apply. It retains
a separate sanitized final result even if apply fails after mutation starts.
The App migration workflow does not receive the private decryption identity.
A main-reviewed candidate manifest can authorize an exact unapplied forward
package before its migration-only PR is received, resolving the required drift
check's apply-before-merge dependency. The encrypted workflow still runs only
trusted main scripts and dependencies. It imports allowlisted regular Git blobs
as data, preserves the complete main prefix, checks a same-repository immutable
data commit and short expiry, and keeps encrypted backup/upload/target gates.
The distinct receiving PR head must contain both actual current main and the
reviewed data commit as ancestors, with an exhaustive diff comprising only the
approved migration-data paths/hashes. Receiving head and main freshness are
rechecked and bound separately from immutable data approval.
See `DEPLOY.md` section 4 for the manifest contract, two-source receipts and
apply-to-receive sequence. This grants no general candidate-code execution,
historical ledger rewriting or branch-protection exception.
A separate main-only environment in the private workspace repository holds
the key for the accepted hosted five-store Windows-loss recovery drill.
See `DEPLOY.md` §4 for custody limits and the trusted-hash offline rehearsal;
App Actions never receives the workspace recovery secret.


## 4 September 2026 — resource backfill proof lifecycle

A populated January restore rehearsal reproduced a false migration-drift failure after a valid upload: the July 0017 receipt compares all upload resources with legacy attachments. That equality proves the one-time backfill, but new Resources/Drive uploads deliberately have no legacy attachment row.

The ledger now uses its existing continuousProofIds mechanism for 0017: table/index presence, integrity and foreign keys remain continuous. The original immutable SQL and signed-off receipt remain unchanged; every original proof, including the count equality, still runs when 0017 executes. No migration or production row is rewritten. This is a delegated correction to proof timing, not acceptance of an incomplete backfill.

Regression evidence: a real post-migration resource previously made migrationStatus fail; it now remains current and migration reruns are no-ops. Dropping the resource index still fails status. A deliberately failing backfill proof still aborts migration execution. The exact restored ledger, resource ownership guards and migration/source hashes remain enforced.

## 15 October 2026 — Waiting rewrite proof lifecycle

Migration 0024 rewrites historical raw Waiting lanes to a `waiting` custom-column claim over `doing`, and seeds explicit configuration for those affected Projects. Those two postconditions describe the rewrite when it executes. Later supported custom-column moves preserve a task's canonical lane (`todo`, `doing`, `review` or `done`), and a new Project can use the default Waiting column without a stored configuration row.

The 0024 ledger entry therefore uses the existing `continuousProofIds` mechanism. `zero-waiting-lane-text`, `no-stray-lane-text`, `integrity` and `foreign-keys` remain continuous. `claims-are-canonical` (whose historical SQL specifically requires `doing`) and `affected-configs-name-waiting` remain required at migration execution. Every original proof still runs atomically with initial SQL execution and ledger writes. The immutable SQL, review receipt, hashes and journal are unchanged; no task or production ledger row is rewritten, and 0024 is not replayed.

Regression coverage retains the historical rewrite and both apply-time proof rollback checks, exercises actual persisted custom moves into implicit default Waiting, and verifies status/no-op without task changes afterward. Raw Waiting or other invalid lanes, FK violations, integrity failures and existing schema/hash drift still fail. Receiving this reviewed timing metadata requires fresh source-ledger hashes for any later candidate manifest or execution receipt; it does not authorize a production migration or waive the release gates.

## 22 December 2026 — project completion proof lifecycle

The 0048 receipt proves `no-project-completed-yet`: no Project is marked complete when the migration executes. That describes the day the migration ran. The Complete project action is now live, so the first completed Project in production made the read-only `prod migrations current` check fail and the deploy guard refuse every release.

The 0048 ledger entry therefore uses the existing `continuousProofIds` mechanism. `workspaces-completed-at`, `project-completions-columns`, `project-completions-indexes`, `integrity` and `foreign-keys` remain continuous. `no-project-completed-yet` remains required at migration execution. The immutable SQL, review receipt and their hashes are unchanged; no production row is rewritten, and 0048 is not replayed. This changes proof timing only and does not authorize a production migration.
