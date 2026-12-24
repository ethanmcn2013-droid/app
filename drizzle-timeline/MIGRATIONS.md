# Timeline database migrations

New adoption receipts require `schemaFingerprintVersion: "sqlite-schema/2"`
and the complete current schema fingerprint. Existing unversioned receipts stay
immutable and may only replay an exactly recorded adoption. The no-op result
labels any historical fallback and reports the complete current fingerprint
separately. See [compatibility and operator limits](../drizzle/receipts/local-schema-enumeration-2026-09-05/REPLAY.md).

`drizzle-timeline/migration-ledger.json` is the migration authority for the
Timeline database. It binds every SQL file to an order, a canonical LF
SHA-256, an execution policy, a Drizzle journal entry, a content-addressed
review receipt and snapshot, a rollback plan, and machine-verifiable
postconditions — the same discipline `drizzle/migration-ledger.json` carries
for Tasks, with one difference that changes the whole procedure.

## The two-history seam

Production's Timeline schema was migrated from a different repository
(`timeline.git`) as a standalone `0000–0007` chain. This repository carries a
single consolidated `0000_timeline_baseline.sql`. The two describe the same
schema and share not one hash (`drizzle.timeline.config.ts:5-10`).

**The consolidated baseline is therefore never replayed.** Every statement in
it is a `CREATE`, so running it against production would attempt to create
tables over live couple data. The runner refuses it on any database that
already has application objects and says so:

```
existing database has no Timeline migration ledger; run receipt-backed adopt
instead of executing the consolidated baseline
```

The foreign chain's own high-water table, `__drizzle_migrations`, is **read and
fingerprinted, never written**. Adopting somebody else's history is honest;
rewriting it is not. This repository's runner keeps its own namespaced ledger
table, `signal_timeline_schema_migrations`.

## Commands

| Command | What it does |
|---|---|
| `pnpm timeline:db:status` | Read-only. Reports `fresh`, `adoption-required`, `pending` or `current`, plus the observed legacy chain. |
| `pnpm timeline:db:dry-run` | Writes nothing to the target. Reports the plan and, for a local file, rehearses the whole apply on a `VACUUM INTO` copy — twice, to prove the second run is a no-op. |
| `pnpm timeline:db:migrate` | Applies pending forward migrations, each in one atomic batch with its receipt's proofs as in-transaction guards. |
| `pnpm timeline:db:adopt` | Registers an existing database's exact fingerprint as `adopted_legacy`. One metadata row; no schema change. |

`timeline:db:push:unsafe` remains available for disposable local schema
forensics and must never reach a remote database. Remote targets additionally
require `--environment` and `--confirm-production=timeline`, and pending
migrations require a `timeline-migration-execution/1` receipt.

## Production order (plan §12)

Nothing below may run without founder authorization.

1. Back up the Timeline database and **verify the restore**. Both receipts
   become the adoption receipt's `operatorEvidence` (two entries minimum).
2. Fingerprint the target: `pnpm timeline:db:status` records the legacy chain's
   row count and hash digest; `timelineSchemaFingerprintSha256` records the
   schema.
3. Run the **read-only inventory** (`pnpm timeline:db:inventory`) against Tasks
   and Timeline. It cannot write.
4. Restore the verified backup into an **isolated copy** and point
   `--database-url` at it. Run `adopt`, then `migrate`, then `migrate` again to
   prove the no-op, then the backfill in dry-run and apply modes.
5. Only then, against production: `adopt` with the receipt, `migrate` with a
   `timeline-migration-execution/1` receipt, the exact-only backfill, and a
   post-migration inventory.
6. Record backup id, adopted-ledger fingerprint, migration hashes, start/end
   times, row counts, postconditions, and the operator manifest's location.

## Forward migrations

`0001_suite_project_bindings.sql` is additive: two new tables
(`suite_project_bindings`, `timeline_source_sync_state`) and one index on the
legacy `projects.source_tasks_workspace_id`. No existing table is altered and
no row is read or written. Both legacy mirrors — `workspaces.suite_workspace_id`
and `projects.source_tasks_workspace_id` — are kept and still dual-written, so
a rollback dual-read resolves the same exact rows.

The new tables start **empty**. Populating them is the separately-authorized
exact-only backfill (`scripts/db/timeline-backfill-bindings.mjs`), which is
dry-run by default and writes only for exact, non-ambiguous evidence.

`0003_live_share_photos.sql` is additive: three new tables
(`timeline_share_links`, `timeline_guest_news`, `timeline_date_photos`) and
their indexes. No existing table is altered and no row is read or written. The
application ships before it runs and checks for the tables through
`src/modules/timeline/server/live-share-schema.ts`, so deploy order does not
matter. **It is not yet authorized for production.** Do not drop
`timeline_date_photos` while it has rows: it is the only record of which stored
photo files exist.

`meta/0003_snapshot.json` follows `0001_snapshot.json`, because `0002` was
registered without a snapshot. It describes the whole schema, 0002 included.

`0004_date_photo_sets.sql` lets a date hold up to three photos. It adds two
columns to `timeline_date_photos`: `slot` (0, 1 or 2, checked) and
`sort_order`, both defaulting to 0, and swaps the one-ready-photo-per-date
index for one ready photo per date and slot, plus an index to read a date's
photos in order. Where a photo is stored (`slot`) is kept apart from where it
is shown (`sort_order`), so putting photos in a new order never swaps two
constrained values. Every existing photo becomes slot 0, sort order 0: the
cover of a set of one. The old index allowed one ready photo per date, so the
new one cannot fail on existing rows. The founder authorized it for production
on 24 December 2026, to run once the release that knows sets is live. Its
receipt is content-addressed by the ledger, so it still reads as written on
14 December.

Order matters here, unlike 0003. The release that knows sets checks for the
columns through `datePhotoSetsAvailable` in
`src/modules/timeline/server/live-share-schema.ts`, allows one photo a date
until they exist, and writes new rows with their columns named so the same
insert works before and after. It must be serving **before** 0004 runs, and no
older release may serve after it: an older release replaces a date's photo by
marking every ready photo on the date for removal, and reads an arbitrary one
of several.

0004 drops `uq_timeline_date_photos_ready`, so `date-photos-one-ready-photo`
is no longer one of 0003's continuous proofs. It stays in 0003's receipt and
is still checked when 0003 is applied, as `0024_retire_waiting_lane` did for
the Tasks ledger. 0003's SQL and receipt are unchanged.

`meta/0004_snapshot.json` was written by hand from `0003_snapshot.json`.
`drizzle-kit generate` would rebuild the table to add a column with a CHECK,
so do not run `timeline:db:generate` over it.

Rollback, while no date has more than one ready photo: drop
`uq_timeline_date_photos_slot` and `idx_timeline_date_photos_date`, recreate
`uq_timeline_date_photos_ready`, and leave both columns, which older releases
never name. Once sets are in use, first mark every photo that is not its
date's cover as `removing` and let the daily cleanup delete its files and
rows; only then recreate the old index.
