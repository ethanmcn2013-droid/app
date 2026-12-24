# Signal Studio app · deploy notes

Current as of the 2026-08-09 Wave 0 deployment rebaseline. The GitHub
repo is `signal-app` (it was `app` until 24 December 2026, and its local folder
still is). It deploys through Vercel's existing `app` project and serves
`app.signalstudio.ie`. A merge is not a deployment receipt: wait for the new
production deployment to become READY and for the canonical alias to resolve
to its deployment ID. The canonical
infrastructure map (every service, account, env var, and rotation step)
lives in `studio/docs/INFRASTRUCTURE.md`; this file is the app-side
summary.

## 0. Mandatory deployment preflight

Before any production source upload or promotion, run `node scripts/deploy-preflight.mjs <expected-production-deployment-id> <receipt.json>`. It reads GitHub origin, local and remote main revisions, tracked status, `.vercel/project.json`, exact-commit GitHub checks, current Vercel production deployment and the `app.signalstudio.ie` alias. It requires the fixed App Vercel project and green `verify` and `prod migrations current` checks for HEAD, and refuses if the production deployment or alias differs from the expected deployment ID supplied from the last custody readback. It writes a JSON receipt and exits nonzero on missing, failed or mismatched evidence. This preflight does not deploy. Test with `node --test scripts/deploy-preflight.test.mjs`.

**Same-code rule (21 December 2026).** `verify` may come from the pull request head that main just merged, when main's HEAD is a merge commit whose tree is exactly that head's tree and that head already contained main. The code is identical, so the pull request run already tested it, and the deploy does not wait for the second run on main. A run on HEAD that finished without success still refuses the deploy, and `prod migrations current` must always be green on HEAD itself. The receipt records which evidence was used in `checkEvidence`.

**The one command.** `pnpm ship <pr>` waits for a pull request to be green and up to date, merges it, runs this preflight and deploys, and reports live only when `app.signalstudio.ie` serves the new commit. `pnpm ship <pr> <pr> ...` builds a train: the pull requests are merged onto one branch, checked once together and deployed once. A pull request that carries a migration is refused from a train and ships on its own. `pnpm ship --deploy-only` deploys main as it is. Test with `node --test scripts/ship.test.mjs`.

Release the entire accepted main revision together. Never overlay a few new UI files onto an older export or upload an old build to deliver one feature. Use a clean export with resolved Git LFS assets, explicit App/main/commit metadata, and compare the provider-uploaded source hashes with that export. Recheck canonical deployment custody immediately before promotion. Finish by checking Home, Projects, Tasks and Files while signed in; READY alone does not prove the intended experience is live. The guard is mandatory for agents using this release path; it does not prevent an administrator bypassing the procedure with a separate manual upload.

## 1. Environment variables

One convention everywhere: `<MODULE>_DATABASE_URL` + `<MODULE>_AUTH_TOKEN`.
No vendor names in variables, no aliases.

```
# Required in production (boot fails without them — src/env.ts)
TASKS_DATABASE_URL=libsql://tasks-prod-....turso.io
TASKS_AUTH_TOKEN=...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...

# Module databases (features degrade without them)
# Notes was removed; its database is kept for account erasure and export
NOTES_DATABASE_URL=libsql://notes-prod-....turso.io
NOTES_AUTH_TOKEN=...
TIMELINE_DATABASE_URL=libsql://timeline-prod-....turso.io
TIMELINE_AUTH_TOKEN=...
SIGNAL_DATABASE_URL=libsql://signal-prod-....turso.io
SIGNAL_AUTH_TOKEN=...
ENTITLEMENTS_DATABASE_URL=libsql://entitlements-prod-....turso.io
ENTITLEMENTS_AUTH_TOKEN=...

# Clerk webhook
CLERK_WEBHOOK_SIGNING_SECRET=whsec_...

# Stripe (runtime variable names; visible commercial terms live in Studio)
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_WORKSPACE_MONTHLY=price_...
STRIPE_PRICE_WORKSPACE_ANNUAL=price_...
STRIPE_PRICE_STUDIO_MONTHLY=price_...
STRIPE_PRICE_WEDDING_ONETIME=price_...
STRIPE_PRICE_EVENT_ONETIME=price_...

# Venue console (src/lib/venue-console/flags.ts). Unset means off in production.
VENUE_CONSOLE_ENABLED=true
# Optional: lets a venue ask for a drawn seal. Its own key, so it has its own spend limit.
VENUE_SEAL_ANTHROPIC_API_KEY=...
# Leave unset until what couples are told about use totals is settled.
# VENUE_USE_COUNTS_ENABLED=true

# Resend
RESEND_API_KEY=re_...
RESEND_FROM=Signal Tasks <hello@signalstudio.ie>

# Cron + cross-app secrets
CRON_SECRET=<random 32-byte hex>
STUDIO_CRON_PING_URL=https://signalstudio.ie/api/internal/cron-ping
STUDIO_CRON_PING_SECRET=<shared with studio's CRON_PING_SECRET>
PARTNER_STATS_SECRET=<shared with studio>

# Public URLs
NEXT_PUBLIC_APP_URL=https://app.signalstudio.ie
NEXT_PUBLIC_SITE_URL=https://app.signalstudio.ie
NEXT_PUBLIC_STUDIO_URL=https://signalstudio.ie

# Project Drive (optional capability; all are required before enabling it)
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REDIRECT_URI=https://app.signalstudio.ie/api/connections/google/callback
OAUTH_STATE_SECRET=<independent random value, at least 32 bytes>
PROVIDER_TOKEN_KEY=<base64-encoded 32-byte key>
PROVIDER_TOKEN_KEY_VERSION=1

# Project Drive repair workers. Absence means disabled. Keep every value false
# until the founder gates and launch checks below are complete; then activate
# each independently so one recovery path never silently enables another.
SIGNAL_PROJECT_DRIVE_REVOKE_REPAIR_ENABLED=false
SIGNAL_PROJECT_DRIVE_GRANT_CREATE_REPAIR_ENABLED=false
SIGNAL_PROJECT_DRIVE_FOLDER_REPAIR_ENABLED=false
SIGNAL_PROJECT_DRIVE_NATIVE_BYTE_REPAIR_ENABLED=false
```

Project Drive has five separate founder gates. Do not collapse them into a
merge or a single "launch" instruction:

1. select and lock A, B, or C (plus any numbered zones) before production UI;
2. approve the privacy-policy wording;
3. explicitly authorize migrations 0028 and 0029 after a verified backup and
   isolated-copy rehearsal;
4. explicitly authorize the production deployment after UI/live acceptance;
5. activate each repair worker individually only after the deployed route and
   production migration state have been verified.

### Google Drive connection contract

Register this production callback **exactly** on the dedicated Google OAuth
client, then set the identical value in Production:

```
https://app.signalstudio.ie/api/connections/google/callback
```

Preview must use its own stable HTTPS Preview origin in
`GOOGLE_OAUTH_REDIRECT_URI`, and that exact callback must also be registered on
the client. The server refuses a different path, query, fragment, credentials,
plain HTTP outside `localhost`, or a callback synthesized from another public
URL variable. Successful and failed callbacks return to the origin encoded by
this validated variable; an incoming `Host` header cannot steer the redirect.
For local development, `http://localhost:<port>/api/connections/google/callback`
is allowed and must likewise match the Google client registration.

The client requests exactly
`https://www.googleapis.com/auth/drive.file` — never add identity, full-Drive,
readonly, or incremental scopes. `GOOGLE_OAUTH_CLIENT_SECRET`,
`OAUTH_STATE_SECRET`, and `PROVIDER_TOKEN_KEY` are sensitive server values and
must not use the `NEXT_PUBLIC_` prefix. Generate the state secret separately
from the token-encryption key so compromise or rotation of one cannot silently
become compromise of both:

```bash
node -p "require('crypto').randomBytes(32).toString('base64url')" # OAUTH_STATE_SECRET
node -p "require('crypto').randomBytes(32).toString('base64')"    # PROVIDER_TOKEN_KEY
```

The callback creates or reuses only an app-marked, unshared `Signal Studio`
root. Enabling connected storage for a Project is a separate lifecycle action:
it provisions that Project's immutable folder generation and its exact
named-user grants. Never create permissions on the root as an operator
workaround.

**`PROVIDER_TOKEN_KEY` encrypts stored provider refresh tokens.** Project
Drive holds a long-lived Google credential per connected account, and this
is the key that seals it before it touches the database (`secret-box.ts`,
AES-256-GCM). Generate it once:

```bash
node -p "require('crypto').randomBytes(32).toString('base64')"
```

Set it in all three Vercel environments and mark it sensitive. **Then leave
it alone.** Everything sealed with this key can only be read with this key,
so changing it forces every customer who has connected their Drive to
reconnect. That is survivable but visible, and not something to do by
accident.

Rotating it deliberately, when the time comes, is a three-step move rather
than a swap — the envelope carries its key version precisely so there is no
flag day:

1. Add the new key as `PROVIDER_TOKEN_KEY`, bump
   `PROVIDER_TOKEN_KEY_VERSION`, and move the old one into
   `PROVIDER_TOKEN_KEY_RETIRED` as `{"1":"<old base64>"}`. New rows seal
   with the new key; old rows still open.
2. Re-seal the existing rows. `versionOf()` finds the ones still on the old
   version without decrypting everything to look.
3. Only once none remain, drop `PROVIDER_TOKEN_KEY_RETIRED`. Dropping it
   early produces rows that fail with `unknown-key-version` — recoverable
   only by putting the old key back.

**`BLOB_READ_WRITE_TOKEN` is required for attachments** and is listed in
`RECOMMENDED_IN_PRODUCTION` in `src/env.ts`, so its absence warns at boot.
Without it, `chooseBackend()` returns `vercel-no-token` and every upload throws
at the moment a customer tries one — serverless disk is ephemeral, so there is
no fallback on Vercel. To confirm the store actually works, rather than merely
that a variable is set:

```bash
vercel env pull .env.production --environment=production
node scripts/verify-blob-store.mjs .env.production
rm .env.production        # it holds live credentials
```

It writes one clearly-named scratch object, reads it back through the download
route's own call, confirms an anonymous request is refused, and deletes it. No
database row is created.

Optional, provision deliberately (see INFRASTRUCTURE.md before adding):
`ANTHROPIC_API_KEY` (+ `TASKS_AI_*` tuning for legacy Tasks AI),
`SENTRY_DSN` /
`NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_ENVIRONMENT`, `POSTHOG_API_KEY` /
`NEXT_PUBLIC_POSTHOG_HOST`, `UPSTASH_REDIS_REST_URL` /
`UPSTASH_REDIS_REST_TOKEN`,
`RESEND_BCC_DEV`, `OUTBOX_DELIVERY_SECRET` / `SUITE_OUTBOX_CONSUMERS_JSON`,
`ADMIN_USER_IDS`, `SIGNAL_ALLOWLIST`, access-mode and feature flags.

## 2. Webhook endpoints

- **Clerk** — Dashboard → Webhooks:
  `https://app.signalstudio.ie/api/webhooks/clerk`
  Events: `user.created`, `user.updated`, `user.deleted`.
  Signing secret → `CLERK_WEBHOOK_SIGNING_SECRET`.
- **Stripe** — Dashboard → Developers → Webhooks:
  `https://app.signalstudio.ie/api/webhooks/stripe`
  Events: `checkout.session.completed`, `customer.subscription.updated`,
  `customer.subscription.deleted`.
  Signing secret → `STRIPE_WEBHOOK_SECRET`.

## 3. Stripe products

The environment names above mirror the current checkout implementation in
`src/server/stripe.ts`; they are not permission to invent or restate public
prices. Visible plan names, amounts, cadence, eligibility, duration, renewal,
and editor limits come from Studio's canonical commercial-terms source. If
code, Stripe, and that source disagree, stop the release and reconcile them.
`docs/STRIPE_SETUP.md` is the provider runbook.

## 4. Database release gate

Never paste an individual `drizzle/*.sql` file into production and never run
`drizzle-kit migrate` directly. The historical 0000–0013 chain contains
already-applied, non-idempotent SQL.

Before application deploy, verify the source contract and target status:

```bash
pnpm db:contract
pnpm db:status -- \
  --environment=production \
  --confirm-production=tasks
```

For a normal forward migration, first take a verified backup and pass an
isolated-copy dry run. Put those hashes and the exact pending migration hashes
in a `tasks-migration-execution/1` receipt together with the target database
identity, environment, and current ledger hash, then run:

```bash
pnpm db:migrate -- \
  --environment=production \
  --confirm-production=tasks \
  --receipt=<execution-receipt.json>
```

### Applying an exact reviewed candidate before receiving its ledger

The required production-drift check compares a PR's ledger with live production.
When a new migration is pending, the main-only encrypted workflow may import its
reviewed migration data before that PR can merge. All scripts, dependencies and
workflow steps still execute from the actual main `GITHUB_SHA`; the candidate is
never checked out or executed. Branch protection and the drift check stay intact.

Create a migration-only candidate commit whose sole parent is its recorded base.
Reconcile competing migration ordinals first and preserve every main entry,
SQL file, journal item, snapshot and review receipt unchanged. Pass ordinary
source/fixture checks and obtain an independent review at the exact candidate SHA.
Record actual production authority and review in the private Delivery Project.
Do not substitute a producer's receipt or a manifest field for that review.

Then receive a separate main PR adding the reviewed manifest under
`docs/ops/migration-candidates/NAME.json`, without changing the main ledger.
Schema version is `tasks-reviewed-migration-candidate/1`. Required fields are:
`id`, `repository` (`ethanmcn2013-droid/signal-app`), `pullRequestNumber`,
`candidateSourceRevision`, `candidateBaseRevision`, `baseLedgerSha256`,
`candidateLedgerSha256`, `expectedLastMigrationId`, `targetUrlSha256`,
`databaseIdentitySha256`, `notBefore`, `expiresAt`,
`authorization: {source, authorizedBy}`, and
`review: {verdict: "approved", sourceRevision, reviewedBy, reference, reviewedAt}`.
The validity window must be no more than 24 hours. Record the independently
observed target URL hash and normalized database-identity hash; never a raw URL,
token, private key or invented approval. `migrations` contains the exact ordered
`{id, sha256, receiptSha256}` appended forwards. `files` contains canonical
LF `{path, sha256}` for the ledger, journal, each new SQL file and its new review
receipt. No historical changes, snapshots, executable files, symlinks, submodules
or additional migration-data files are permitted.

The normal main-only `status` step first prints a
`tasks-production-target-metadata/1` record: trusted operator revision, target
URL hash, normalized database identity hash, current source ledger hash and last
registered migration ID. This metadata command validates the existing exact
production binding and computes hashes without making a provider request; the
ordinary live migration status query still runs afterward. Use this fresh trusted
record to supply the manifest's actual target identity. It contains no URL,
credential or database rows, and does not by itself attest live schema state.

After the manifest is received on main **A**, merge that trusted main into the
receiving migration PR to create head **D**, retaining the reviewed data commit
**B** as an ancestor. Both A and B must be ancestors of D. The exhaustive diff
from A to D must contain exactly the manifest's data paths and hashes, with no
additional test, executable, policy or documentation changes. This resolves
strict up-to-date branch protection without changing the immutable data approval.
Do not rebase away B, regenerate SQL, or include unrelated changes. Pass all
non-production required checks and independently review receiving D before apply.

Candidate mode supports only `execute`. Dispatch the main workflow with the
manifest **basename**, for example:

```text
gh workflow run db-migrate-encrypted.yml --repo ethanmcn2013-droid/signal-app --ref main -f command=execute -f candidate_manifest=NAME.json
```

The importer uses only regular immutable Git blobs from the same repository and
captures the verified receiving head D of the open same-repository PR. Historical data comes
from main. The fresh private data root stays under `RUNNER_TEMP`. Prepare,
acknowledgment and apply recheck the manifest, expiry, exact captured receiving
head, actual current main, both ancestries, exhaustive diff and all hashes.
Prepare requires live production to match main's complete current prefix, then
uses the trusted runner and candidate context for its restored-copy rehearsal.
Immediately before mutation, apply repeats candidate verification and the existing
target/schema/ledger/upload checks. Final production schema must match the dry run.
`sourceRevision` remains the trusted operator main revision. Separate `candidate`
receipt fields bind candidate/base/receiving/manifest/expiry/review-receipt hashes; the
database ledger's `release_sha` records the candidate SQL revision. No new
credential, decryption identity or provider permission is introduced.

Freeze unrelated merges during apply-to-receive. Have the migration-only PR
merge-ready before mutation, require a verified target-bound final result, rerun
its production check, and merge it normally with exact head binding. Read back
main's exact ledger and fresh status before integrating dependent runtime code.
Applying multiple migrations but receiving a source with only a subset fails
closed. Each migration is atomic; the whole list is not. A failed later migration
can leave a verified earlier migration applied and main ahead-of-source checks
failing. Preserve the partial result, stop dependent release, and prepare a new
reviewed forward resolution with a fresh observed baseline and backup. Never
edit applied hashes/IDs/receipts or invent ledger rows to make a check pass.

The old `db-migrate` GitHub workflow is retired and must remain disabled: it
uploaded raw database JSONL and a local dry-run database from `.db-evidence/`.
Use the separate `db-migrate-encrypted` workflow on `main` only. Its `status`
and `measure` commands remain read-only. `backup` and `execute` require the
public `DB_BACKUP_AGE_RECIPIENT` Actions variable and checksum-pinned age binary
before connecting to Tasks. The supplied database URL must match the
independently observed production Tasks URL fingerprint; a wrong-store binding
fails before provider access. They capture a read transaction, verify a fresh
local restore, and upload only `backup.age` with a sanitized receipt. The
encrypted bundle contains both the exact JSONL body and its full per-table/DDL
manifest. `execute` also dry-runs migrations locally, requires the encrypted
upload acknowledgment,
then rechecks the target URL, source revision, schema and migration-ledger
baseline before invoking the existing atomic migration runner. Missing
encryption or upload blocks apply. A separate allowlisted result artifact
records a verified apply or a failed/possibly partial state. The matching
private age identity is never supplied to this App migration workflow. It is also
held in the separate private workspace repository’s `recovery-key-custody`
Actions environment, restricted to `main`; it is not committed in either
repository. Hosted run `35838321983` at workspace source `fd6d10e` restored
all five stores and cleaned up plaintext, proving recovery after loss of this
Windows machine/account for the historical 04:02 snapshots. GitHub account
and service access remain a shared trust boundary. This is not separate-custodian
escrow, live-provider restoration, cross-store atomicity, or a fresh quiescent
cutover backup. Each production apply still requires its own fresh verified
backup and exact source/target evidence.

For an offline rehearsal, download the exact run's
`tasks-encrypted-backup-RUN_ID` artifact. Record the trusted
`cipherSha256` and `backupSha256` from that run's **Prepare verified encrypted
backup** log or independently retained release record, not from the downloaded
artifact alone. With a separately held identity materialized to a private path,
run these commands from the pinned App source, substituting the named paths and
hashes:

```text
gh run download RUN_ID --repo ethanmcn2013-droid/signal-app --name tasks-encrypted-backup-RUN_ID --dir CIPHER_DIR
node scripts/db/production-backup-custody.mjs recover --cipher=CIPHER_DIR/backup.age --identity=PRIVATE_IDENTITY_PATH --age-binary=VERIFIED_AGE_BINARY --expected-cipher-sha256=TRUSTED_CIPHER_SHA256 --expected-backup-sha256=TRUSTED_BACKUP_SHA256 --output-dir=PRIVATE_FRESH_DIR
node scripts/db/restore-verify.mjs --backup=PRIVATE_FRESH_DIR/backup.jsonl --manifest=PRIVATE_FRESH_DIR/backup.manifest.json --keep
```

This refuses a wrong ciphertext hash before decryption, checks the decrypted
body against its manifest and trusted backup hash, then restores and verifies
every row hash, DDL object, SQLite integrity, and foreign key on a new local
database. The private output contains `backup.jsonl` and
`backup.manifest.json`; the final command independently reruns the shipped
per-table verifier. Keep the identity and plaintext outside Git and
artifact uploads; the verifier's `--keep` local temp database also contains
plaintext and must be removed from its reported path after rehearsal. The
result artifact `tasks-encrypted-migration-result-RUN_ID`
is sanitized evidence, not a substitute for post-apply production checks.

Each source snapshot is consistent within its read transaction. App writes
between snapshot and apply can occur and are absent from that backup; schema
and ledger drift fail before apply, while the migration runner retains its
transactional guards. GitHub artifact retention is 90 days, not permanent
archival. Never re-enable the old workflow ID, including for an older ref.

A fresh database (created from the 0014 baseline + forwards) takes the same
`db:migrate` path with a fresh execution receipt for the new database
identity. The module databases (notes / timeline / signal) are created from
their tracked baselines in `drizzle-notes/`, `drizzle-timeline/`,
`drizzle-signal/`. See `drizzle/MIGRATIONS.md` for the full contract.

### Module-database boundary

`pnpm db:migrate` and the continuous `db-migration-drift` workflow cover the
Tasks database only. Notes, Timeline, and the legacy-named Signal database
(Home briefing capability and preferences) retain their tracked baselines in
`drizzle-notes/`, `drizzle-timeline/`, and `drizzle-signal/`. A SQL file in the
repository is not proof that a module database was changed in production.
Any module write requires a fresh backup, isolated-copy dry run, applied-file
hash, postcondition evidence, and second-run/no-op evidence in the release
receipt. Never carry a dated "pending migration" claim in this runbook after
its production state can change independently.

## 5. Cron

`vercel.json` declares the daily digest cron (`0 9 * * *` against
`/api/cron/digest?send=1`), the shared Project Drive repair cron
(`15 3 * * *` against `/api/cron/project-drive-grant-repair`) and the Timeline
guest reminder dispatch (`0 9 * * *` against `/api/timeline/reminders`).
Confirm all three appear in Vercel → Settings → Cron Jobs after the first
deploy. The Hobby plan allows only daily jobs, so reminders run once a day and
each run delivers at most 20; return them to `*/5 * * * *` only after moving
the team to a plan that allows it (founder decision, 21 October 2026). The analytics
snapshot cron was retired with the Full Briefing on 20 October 2026.

The Project Drive route is count-only in its response and logs: it never emits
member emails, provider ids, operation ids, byte locators, or stored error
detail. It serves four independent bounded workers behind the four flags above:
revocation, grant creation, folder provision/rename, and exact Signal-native
byte cleanup. The byte worker consumes only durable per-object receipts left by
Project or upload cleanup; it never derives a prefix or touches provider-owned
Drive files. Storage handover is deliberately excluded because its actor
authority is not durable journal state. Leave every flag off until migrations
0028 and 0029 are current and the corresponding feature code is deployed. At
launch, enable each repair path deliberately; any flag may be disabled alone as
an operational circuit breaker. On the Vercel Hobby daily cadence, interrupted
work can wait up to one day for automatic recovery, so the interactive path
still dispatches immediately and the cron is the safety net.

## 6. Smoke test (production, from a phone in incognito)

- [ ] `/` renders
- [ ] Sign-in works → Home renders at `/{wedding}`, then the board at `/{wedding}/tasks`
- [ ] Timeline, Guests, Money and Seating render under the same `/{wedding}`
- [ ] Home renders its countdown, Done this week, Activity and the four start cards
- [ ] Old addresses forward in one step: `/app/tasks`, `/app/notes`, `/app/home/briefing`, and one with `?workspaceId=`
- [ ] A made-up wedding, `/nobody-and-no-one-zzzzzz`, says "Project unavailable"
- [ ] Check off a task → completion animation fires
- [ ] Share link → another tab/incognito visits → renders read-only
- [ ] A safe test-environment pricing CTA preserves its selected plan through
  checkout and the expected entitlement is granted; never use test-card data
  against the live production account
- [ ] Daily digest cron fires (`curl -H "Authorization: Bearer $CRON_SECRET"
  $URL/api/cron/digest?send=1`) → email lands
- [ ] Clerk + Stripe webhooks show recent deliveries in their dashboards
- [ ] Connections requests exactly `drive.file`; the `Signal Studio` root is
  not shared and no broader OAuth scope is present
- [ ] Enabling one test Project creates only its board folder and exact
  named-user grants; a member opens the folder/file but not the parent
- [ ] A 50 MB attachment completes browser-direct upload and verification
- [ ] Removing a member revokes the exact Google permission; incomplete current-
  email writer coverage keeps new files in Signal-native storage
- [ ] Disconnect makes new uploads fall back to Signal-native storage while
  existing Drive files remain in the owner's Drive
- [ ] With all four repair flags absent/false, every worker reports `flag-off`;
  enabling one worker does not enable any other worker

