# Venue console: migration 0048 and the server side (operations design)

Date: 2 December 2026. Author: one of three independent designers, working from "start from running it".
Scope: App repository only, branch `feat/venue-console` (HEAD `86971d49`). Nothing here touches production, real data, secrets, real email or billing.

How to read the citations. `path:line` means I opened that file in the App checkout `<App checkout>` in this pass. "(map)" or "(proof)" means the line numbers come from the maps in `venue-map/` in the proof folder or the proof reports in the proof folder and I did not reopen the file; treat those as "not verified by me". Where the code and a document disagree, the code wins and I say so. (Proof-folder copy: local paths were rewritten as proof-folder paths, and the second invented venue is named Second House, as in the review fixture; nothing else changed.)

Every choice below that the founder did not make is a **delegated decision**. None is a founder approval.

Words used: "the store" is `src/server/venue-issuance/store.ts`. "The console" is everything under `src/server/venue-console`, `src/lib/venue-console`, `src/server/actions/venue-*.ts` and `src/app/app/venue`. "The directory" is the new signed service `venue-directory`.

---

## 1. Decisions

Each line: the choice, the reason, the alternative rejected. All are delegated decisions unless marked "founder".

| # | Topic | Choice | Reason | Rejected |
|---|---|---|---|---|
| 1 | Transaction mechanism | One console-owned transaction per give or withdraw. Inside it the console calls a new single-attempt export of the store, `executeVenueIssuanceOnce(tx, ...)`, which runs as a savepoint. Plan rows and event rows are written in the same outer transaction. Lock retry wraps only the outermost transaction. | It is the only shape where "codes, receipt, plan rows and record commit or roll back together" is literally true (ADR-009 line 39). The store body `store.ts:16-56` moves unchanged. Drizzle nests a transaction as a savepoint and the top level is always BEGIN IMMEDIATE (proof: prove-atomicity.md). Precedent for exported in-transaction functions: `src/server/venue-issuance/erasure.ts:9,14` (proof). | Two transactions made safe by replay (a crash between them leaves live codes with no plan row until someone retries; that is a 2am page). Casting the outer transaction to the store's database type (needs a typed `batch` stub; kept only as the fallback if `store.ts` must stay byte-identical). |
| 2 | Manifest per request or per plan | One manifest per request. A batch of 25 is one issuance with 25 codes. | One receipt and one hash per act, 6N+2 statements (152 for 25; proof) against about 200 for 25 separate issuances. Withdrawal is already per code: the withdraw command takes one `licenseCodeId` (`src/lib/venue-issuance/protocol.ts:25`), so a batch never has to be withdrawn whole. Studio already issues batches as one issuance, so HQ tooling reads the same shape. | One manifest per plan (25 receipts, 25 savepoints, a loop whose partial failure needs its own reasoning, and no gain). |
| 3 | Request key to issuance id, and what a retry does | The client sends a request key (`/^[A-Za-z0-9_-]{16,128}$/`, the shape of `validRequestId` at `src/lib/conversations/contracts.ts:94-96` (proof)). The first statement of the transaction looks up plan rows by `(organisation_id, request_key)`. Found with the same request hash: return those plans, write nothing, mint nothing, `replayed: true`. Found with a different hash: refuse with `key_reused`. Not found: issue. The issuance id and licence code ids are derived from `(organisation id, request key, position)` by SHA-256; the codes are random from `generateCompCode("VENUE")` (`src/lib/comp-code.ts:55`). | Two independent guards. The lookup makes a retry cheap and exact. The derived issuance id means that even if the lookup were ever bypassed by a bug, the store sees the same issuance id with different fingerprints and returns `conflict` (`store.ts:21-24` (summary of an earlier read)), so a second mint is impossible. Codes are never derived from client input. | Random issuance ids (correct only while the lookup is correct). A separate request table (a sixth table to migrate, erase and explain for no extra safety). |
| 4 | Where `started_on` and `plan_redeemed` come from | One function, `reconcileStartedPlans`, is the only writer of `organisation_plans.started_on`, `start_observed_at`, `start_checked_at` and of the `plan_redeemed` event. It reads the manifest, the code row and the grant row and never touches redemption code. It is called from every plans page load (bounded, see 5.6) and from every plan action. No cron. | Redemption must not know the console exists (`src/lib/venue-console/flags.test.ts:47-66` forbids even the string). A lazy reconcile needs no schedule, no `vercel.json` entry and nothing to monitor. A partial unique index makes a second `plan_redeemed` for a plan impossible. | Writing the event inside the claim transaction (breaks the structural pin). A cron (one more thing to deploy, and the console is off in production anyway). |
| 5 | The calendar day and its timezone | `started_on` stores the **UTC** day of `entitlements.started_at`. "Runs until at least" is `started_on + 548` days. Days left are counted from today in `Europe/Dublin` and clamped at zero. Days the venue acts on (`given_on`, the allowance year) are Dublin days. | UTC day plus 548 never overstates the true end; an Irish cut overstates for 1.72% of instants (proof: prove-started-day.md). The console may only ever say "at least until". | Storing the Irish day for the start (can promise a day the plan does not have). |
| 6 | The manifest's eligibility block | Built on the server only. `kind` = `organisations.eligibility_kind` (HQ supplies it). `startsAt`, `endsAt` = the window HQ supplies. `reference` = `venue-console:v1:<organisation id>:r<terms revision>`, composed in `src/server/venue-console/manifest.ts`. The window is pre-checked in the policy module; a store `invalid` is treated as a fault. | The store checks only the pattern and `startsAt <= issuedAt < endsAt` (`protocol.ts:61` (summary)); authority has to exist before the call. The reference pattern is `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/` (`protocol.ts:76` (summary)) and has no underscore, while a sponsor id may contain one (`protocol.ts:71` (summary)). The organisation id is ours and always fits. | `venue-console:v1:<sponsorId>:r<revision>` as proposed in prove-studio-side.md: it fails `parseManifest` for any sponsor id containing an underscore. This is a correction to that proposal. |
| 7 | Allowance accounting and where it lives | The number is per venue, on `organisations.allowance`, set by HQ through the directory; the default 80 is `VENUE_POLICY.defaultPlansPerYear` in the pure policy module and nowhere else (no SQL default). The year starts on `organisations.joined_on` (a Dublin day) and renews on the anniversary. A plan belongs to the year of its `given_on`. Counted = plans in that year with `withdrawn_at IS NULL`. A withdrawn plan returns to the allowance (a withdrawn plan is by definition unstarted); a started plan always counts. At the limit, giving is refused with `limit_reached` and the count left; nothing already given changes. The count runs inside the write transaction. | Founder: 80 a year, more at a reduced rate, no price shown. The rest is the delegated default. Counting inside BEGIN IMMEDIATE means two coordinators cannot both take the last plan. `given_on` as a stored day makes the year window a text comparison with no timezone arithmetic in SQL. | A counter column (drifts from the rows). Counting by `created_at` instants (needs timezone conversion in SQL). A SQL default of 80 (policy in two places, and frozen in the table). |
| 8 | Standing policy | `standingAllowsGiving`: `pilot`, `active`, `payment_due` allow; `cancelled` refuses. Standing never affects a plan already given, a resend, a reveal, a withdrawal or a redemption. Non-owners are sent `active` in place of `payment_due`. | Delegated default from the founder record. Withdraw stays open under `cancelled` because it only ever reduces what the venue holds. | Pausing on `payment_due` (not decided; one line to change in `policy.ts`). |
| 9 | Per-venue rate limit | Counted in the App database inside the write transaction: at most 100 plans in any 24 hours per venue, 200 sends, 20 invitations, 120 reveals an hour. Numbers live in `VENUE_POLICY`. Refusal is `rate_limited`. It is an abuse guard, not the commercial cap (ADR-009 line 81). | `checkAttemptLimit` allows everything without Redis outside production and refuses everything in production mode without Redis (`src/lib/ratelimit.ts:19-22` (proof)). A database count has no second system to be down. | Redis limiter (fails open in rehearsal, closed in production without config). |
| 10 | Flags | `VENUE_CONSOLE_ENABLED` (`src/lib/venue-console/flags.ts:21,46-51`): off hides the entry, makes every console page `notFound()` and makes every console action return `switched_off`. `VENUE_ISSUANCE_ENABLED` with `VENUE_ISSUANCE_ENVIRONMENT`: gates only give and withdraw (the two acts that write codes), computed exactly as `src/app/api/internal/venue-issuance/route.ts:12-14`. `VENUE_DIRECTORY_ENABLED` (exactly `"true"`, off everywhere by default): gates the directory route. Email is "set up" when `emailConfigured` is true (`src/server/email.ts:12` (map)). None of these is read by redemption, the redeem page or the issuance route. | One switch per failure domain, each with one typed degraded state (table in 7.6). ADR-009 line 80 keeps `VENUE_ISSUANCE_ENABLED` as the single switch for minting. | One flag for everything (cannot provision a venue before the console is shown; cannot stop minting without hiding the list). |
| 11 | The typed address and its removal | `organisation_plans.recipient_email`, nullable, only for `delivery = 'email'`. `removeDueAddresses` sets it and `request_hash` to NULL for plans started or withdrawn more than `VENUE_POLICY.addressRetentionDays` (30) ago. The function and its test are built. **No schedule is built** and nothing calls it in production. | The retention period is not decided (founder). The hash of a request is computed over the typed address, so it must not outlive it. | A cron now (would enact an undecided retention rule). Keeping the hash (a hash of a short label plus an address is guessable). |
| 12 | Invitations | The secret is `vs_` + `generateShareSecret()` (`src/server/share-token.ts:72`), carried on the existing `/invite/<token>` path. Only its SHA-256 (`hashShareToken`, `share-token.ts:104`) is stored. It expires after 7 days. Inviting the same address again replaces the row and so rotates the secret. Accepting needs a signed-in account whose verified primary Clerk address equals the invited address (compared lower-cased and trimmed), inserts the member row, writes `staff_joined` and **deletes** the invitation, in one transaction. HQ never receives a secret: `invite_owner` only works when email is set up. | `/invite/<token>` is already redacted by Sentry and matched by `src/lib/auth/invite-intent.ts:4` (proof); a new path shape would leak the secret. Deleting on accept means there is no accepted-by column to erase (proof: prove-erasure-scope.md). The address match is the project invite's rule (`src/server/actions/settings.ts:788-805` (map)). | Plain tokens as `pending_invites` stores them (`schema.ts:1852-1878` (map)). `/invite/venue/<secret>`. Returning the link to HQ over the signed service. |
| 13 | One venue per person in v1 | A person may belong to one venue. Enforced in the accept transaction and in the resolver (two rows found means a typed refusal, never a guess). Not enforced by a unique index. | The venue is then resolved on the server from the session alone, with no slug, cookie or id from the client. Leaving it out of SQL means multi-venue later is code, not a table rebuild. | A venue slug in the URL (client input choosing the tenant). Picking the earliest membership silently (a coordinator could give a plan under the wrong venue). |
| 14 | What insights are real today | Real: given, started, waiting, the started rate, typical days to start, emailed against handed over, all from `organisation_plans` under suppression. Use across couples (days and weeks in use) is real only where `sponsored_use_intents` capture is on; otherwise the view says "not counted yet". "Added a date" is dropped. `sharedTimeline` is always `null`. | Only `sponsored_use_intents` is venue-safe (proof: prove-use-source.md), it is off unless `SPONSOR_USAGE_EVENTS=1`, and it keeps 35 days. | Reading tasks, notes or activity to infer use (outside the privacy boundary). |
| 15 | Read cost | The list reads plan rows only. State comes from `withdrawn_at`, `start_observed_at` and `send_state` on the row. `withdrawn_at` is written in the same transaction as the store withdrawal; the started mark is brought up to date by the bounded reconcile (at most 25 open plans a load, each at most once in 5 minutes; one plan always on its own page and before any action on it). | The store readback costs at least 4 statements a code with two table scans and blanks a whole issuance on one inconsistency (critic.md 2.5). A venue with hundreds of plans must cost the same as one with ten. | Calling `readback` for every issuance on every load. |
| 16 | Event kinds in SQL | `organisation_events.kind` has a shape CHECK only. The allowed kinds are `VENUE_EVENT_KINDS` (`src/lib/venue-console/model.ts:267-280`) and the single writer `appendVenueEvent` enforces them. | CHECK lists are frozen in SQL and seven new kinds are needed already. | A CHECK list (every new kind becomes a table rebuild). |
| 17 | Timestamps | All five tables store instants as integer epoch **milliseconds** (as `0047` does and as the manifest's `issuedAt` does) and calendar days as `YYYY-MM-DD` text with a GLOB check. `entitlements.started_at` is in seconds (`schema.ts:982-984` (map)); the one conversion is in `policy.startedDay`. | One unit across the console. | Drizzle `mode: "timestamp"` (seconds; mixes units with the manifest). |
| 18 | No user foreign keys | No column references `users`. Person removal is three explicit statements in account erasure. Organisation foreign keys have no cascade. | Tests run with foreign keys off (`src/server/db/memory-test-db.ts:31,82` (map)), so a cascade would never be exercised. | `ON DELETE CASCADE`. |
| 19 | The code never reaches a page render | The code and link are returned only by the `readHandover` server action (a POST), which writes `plan_handover_read`. No page, no URL, no log line and no event carries a code or fingerprint. The link is shown as text to copy, never as an anchor. | A signed-in GET of `/redeem/<code>` redeems (`src/app/redeem/[code]/page.tsx:52-54` (proof)). Server action results are not in the document a page render produces. | Rendering the code on the plan page (it would sit in the RSC payload of a GET). |
| 20 | "Sent" | `sent` means the provider accepted the message: `ok && id && id !== "dev-no-resend"` (`settings.ts:646` (map)). A stale `sending` claim (older than 2 minutes) is shown as "not delivered" and may be sent again. | `sendEmail` never throws and returns `{ ok: true, id: "dev-no-resend" }` with no key (`email.ts:35-71` (map)). A second email with the same link is harmless. | An `unknown` state (one more state for staff to understand). |
| 21 | Where the console lives until production is authorised | 0048 and the console stay on the task branch. | The "prod migrations current" check fails any pull request to `main` that carries 0048 (`.github/workflows/db-migration-drift.yml:7-14`, `scripts/db/check-prod-migrated.mjs:20-30` (proof)). | Opening a pull request to `main` now. |
| 22 | Wording correction to ADR-009 line 74 | "The console calls the same store function" becomes "the console calls the store's single-attempt function inside its own transaction; the signed route calls the retrying wrapper around the same function". | True to decision 1. | Leaving the sentence as is (it would describe code that does not exist). |

---

## 2. Migration 0048

Id `0048_venue_console`, file `drizzle/0048_venue_console.sql`, LF endings (`.gitattributes:20` (map)). Hand-written, additive, `CREATE TABLE` and `CREATE INDEX` only, one statement per chunk, parents first, unquoted identifiers and named constraints as in `drizzle/0047_conversation_chat_attachments.sql:1-39`. Never `drizzle-kit`. Before taking the number, check `origin/main` and every open branch for another 0048 (not checked by me: no network).

### 2.1 The SQL

```sql
-- Venue console: organisations, their staff, invitations, plans and an append-only record.
-- No column references users: account erasure removes people with explicit statements.
CREATE TABLE organisations (
  id text PRIMARY KEY NOT NULL,
  sponsor_id text NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  environment text NOT NULL,
  standing text NOT NULL,
  eligibility_kind text NOT NULL,
  eligibility_starts_at integer NOT NULL,
  eligibility_ends_at integer NOT NULL,
  allowance integer NOT NULL,
  terms_revision integer NOT NULL,
  provision_hash text NOT NULL,
  joined_on text NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 100000),
  CONSTRAINT organisation_terms_revision CHECK(terms_revision >= 1),
  CONSTRAINT organisation_provision_hash CHECK(length(provision_hash)=64),
  CONSTRAINT organisation_joined_on CHECK(joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisations_sponsor ON organisations(sponsor_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisations_slug ON organisations(slug);
--> statement-breakpoint
CREATE TABLE organisation_members (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  user_id text NOT NULL,
  role text NOT NULL,
  joined_at integer NOT NULL,
  CONSTRAINT organisation_member_role CHECK(role IN ('owner','coordinator','viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_members_person ON organisation_members(organisation_id,user_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_members_user ON organisation_members(user_id);
--> statement-breakpoint
CREATE TABLE organisation_invitations (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  email text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL,
  invited_by_kind text NOT NULL,
  invited_by_user_id text,
  created_at integer NOT NULL,
  expires_at integer NOT NULL,
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_inviter CHECK(invited_by_kind IN ('member','hq') AND (invited_by_kind='member' OR invited_by_user_id IS NULL)),
  CONSTRAINT organisation_invitation_expiry CHECK(expires_at > created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_invitations_token ON organisation_invitations(token_hash);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_invitations_address ON organisation_invitations(organisation_id,email);
--> statement-breakpoint
CREATE TABLE organisation_plans (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  issuance_id text NOT NULL,
  licence_code_id text NOT NULL,
  request_key text NOT NULL,
  request_hash text,
  position integer NOT NULL,
  label text NOT NULL,
  wedding_date text,
  delivery text NOT NULL,
  recipient_email text,
  given_on text NOT NULL,
  created_at integer NOT NULL,
  send_state text NOT NULL DEFAULT 'none',
  send_claimed_at integer,
  sent_at integer,
  send_failed_at integer,
  send_failure text,
  withdrawn_at integer,
  started_on text,
  start_observed_at integer,
  start_checked_at integer,
  CONSTRAINT organisation_plan_issuance_id CHECK(length(issuance_id)=35 AND issuance_id GLOB 'vi-*' AND substr(issuance_id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_licence_code_id CHECK(length(licence_code_id)=36 AND licence_code_id GLOB 'vlc-*' AND substr(licence_code_id,5) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_request_hash CHECK(request_hash IS NULL OR length(request_hash)=64),
  CONSTRAINT organisation_plan_position CHECK(position BETWEEN 0 AND 24),
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80),
  CONSTRAINT organisation_plan_wedding_date CHECK(wedding_date IS NULL OR wedding_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_delivery CHECK(delivery IN ('email','code')),
  CONSTRAINT organisation_plan_recipient CHECK(recipient_email IS NULL OR (delivery='email' AND length(recipient_email) BETWEEN 3 AND 254)),
  CONSTRAINT organisation_plan_given_on CHECK(given_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_send_state CHECK(send_state IN ('none','sending','sent','failed') AND (delivery='email' OR send_state='none')),
  CONSTRAINT organisation_plan_send_failure CHECK(send_failure IS NULL OR (send_state='failed' AND send_failure IN ('address_refused','not_sent'))),
  CONSTRAINT organisation_plan_started CHECK(started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_plan_terminal CHECK(withdrawn_at IS NULL OR start_observed_at IS NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_plans_licence ON organisation_plans(licence_code_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_plans_request ON organisation_plans(organisation_id,request_key,position);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_list ON organisation_plans(organisation_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_year ON organisation_plans(organisation_id,given_on);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_open ON organisation_plans(organisation_id,start_checked_at) WHERE withdrawn_at IS NULL AND start_observed_at IS NULL;
--> statement-breakpoint
CREATE TABLE organisation_events (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  plan_id text REFERENCES organisation_plans(id),
  kind text NOT NULL,
  actor_kind text NOT NULL,
  actor_user_id text,
  payload text NOT NULL DEFAULT '{}',
  created_at integer NOT NULL,
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 40 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_actor CHECK(actor_kind IN ('member','hq','system','couple') AND (actor_kind='member' OR actor_user_id IS NULL)),
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND length(payload) <= 512)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_record ON organisation_events(organisation_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id,created_at);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_events_plan_started ON organisation_events(plan_id) WHERE kind = 'plan_redeemed';
```

Five tables, fourteen indexes, five foreign keys (members 1, invitations 1, plans 1, events 2), none to `users`, none cascading. The file must run both through the receipt runner (one chunk per `client.batch`, foreign keys on) and through `executeMultiple` in the fixtures (`memory-test-db.ts:33-39` (map)); it does, because every reference points at a table created earlier in the file.

### 2.2 Every column: why it exists, what it must never hold

**organisations** (one row per venue; created only by the directory)

| Column | Why | Must never hold |
|---|---|---|
| `id` | `org-` + 32 hex. The tenant key on every other table and part of the manifest reference. | A sponsor id or slug. |
| `sponsor_id` | HQ's sponsor id, unique. Goes into `manifest.sponsorId` so HQ's reads attribute console plans. | The sponsor slug (`workspace_sponsorships.sponsor_id` holds a slug; never join to it (map)). |
| `slug`, `name` | HQ's slug and name. Go into the manifest; the name is shown to the couple on redeem. | A person's name, an address, a phone number. Invented venues only in fixtures. |
| `environment` | The issuance environment the venue was provisioned under. Giving is refused if it differs from the running one, so a rehearsal venue can never mint production codes. | Anything but the two values. |
| `standing` | HQ's standing, replaced whole by `set_terms`. | A payment amount, a price, an invoice reference. |
| `eligibility_kind`, `eligibility_starts_at`, `eligibility_ends_at` | The manifest's eligibility block, supplied by HQ. Milliseconds. | A payment event id (the reference is composed, see decision 6). |
| `allowance` | Plans a year for this venue. HQ raises it. | A price or a rate. |
| `terms_revision` | HQ's monotonic revision; `set_terms` applies only a greater one. Part of the manifest reference. | |
| `provision_hash` | SHA-256 of the canonical provision command, so a provision retry is a no-op and a different command for the same sponsor is a 409. | The command itself. |
| `joined_on` | The Dublin day the venue joined: the anchor of the allowance year. Set at provision, never changed. | An instant. |
| `created_at`, `updated_at` | Milliseconds. | |

**organisation_members** (current staff only; removal deletes the row)

| Column | Why | Must never hold |
|---|---|---|
| `id` | `om-` + 32 hex. The opaque `memberRef` a venue response may carry. | A user id. |
| `organisation_id` | Tenant key. | |
| `user_id` | Internal `users.id` (which can differ from the Clerk id, `src/server/db/ensure-user.ts:50-54` (map)). No foreign key. | A Clerk id, an address. Never leaves the server. |
| `role` | `owner`, `coordinator`, `viewer`. | Any project role. Membership here never grants project membership. |
| `joined_at` | Milliseconds. | |

**organisation_invitations** (pending or expired only; accept and cancel delete the row)

| Column | Why | Must never hold |
|---|---|---|
| `id` | `oi-` + 32 hex. The opaque `invitationRef`. | |
| `email` | The invited address, lower-cased. Needed for the match rule and shown to owners. | An address the venue did not type. |
| `role` | The role granted on accept. | |
| `token_hash` | SHA-256 hex of the 43-character secret. Unique. | The secret, or any part of it. |
| `invited_by_kind`, `invited_by_user_id` | Who invited: a member (internal id, nulled by erasure) or HQ (always null). | A Clerk id. |
| `created_at`, `expires_at` | Milliseconds. Seven days apart (`VENUE_POLICY.invitationExpiryDays`). | |

**organisation_plans** (one row per plan; never deleted)

| Column | Why | Must never hold |
|---|---|---|
| `id` | `op-` + 32 hex. The only plan identifier a venue response carries. | The licence code id. |
| `issuance_id`, `licence_code_id` | The handles into the store: `vi-` and `vlc-` ids. HQ reads by licence code id. | A code, a fingerprint, a manifest hash. |
| `request_key`, `position` | Idempotency: unique with `organisation_id`. Position is the plan's index in its request. | |
| `request_hash` | SHA-256 of the canonical request, to tell a retry from a reused key. Nulled when the address is removed. | The request body. |
| `label` | What the venue typed, at most 80 characters (`PLAN_LABEL_MAX`, `model.ts:132` (summary)). | A code. It has no retention rule yet (founder item, section 12). |
| `wedding_date` | Optional day the venue typed. | A day read from the couple's project. |
| `delivery` | `email` or `code`, matching `resendAvailableAtMs` (`model.ts:121-128`). | |
| `recipient_email` | The address the venue typed. Nullable and removable. | The redeeming account's address. Never read from `users`. |
| `given_on` | Dublin day the plan was given. The allowance year is a comparison on this column. | |
| `created_at` | Milliseconds; "made at". | |
| `send_state`, `send_claimed_at`, `sent_at`, `send_failed_at`, `send_failure` | The send record (5.3). `send_failure` is one of two fixed words. | The provider's error text or message id. |
| `withdrawn_at` | Set in the same transaction as the store withdrawal. | |
| `started_on`, `start_observed_at` | The UTC day the couple started and when the console learned it. Written only by the reconcile. `started_on` is null with a set mark when the grant row had already been erased. | A time of day for the start. A user or project id. |
| `start_checked_at` | When the reconcile last looked. Lets the reconcile rotate through open plans. | |

**organisation_events** (append-only; one writer)

| Column | Why | Must never hold |
|---|---|---|
| `id` | `oe-` + 32 hex; for `hq_view` it is derived from sponsor id and signed timestamp so a replay writes nothing. | |
| `plan_id` | The plan the entry is about, if any. | A licence code id. |
| `kind` | One of `VENUE_EVENT_KINDS`. | |
| `actor_kind`, `actor_user_id` | `member` with the internal user id (nulled by erasure), or `hq`, `system`, `couple` with null. | The redeeming account for `plan_redeemed` (always null). |
| `payload` | Only what `safeVenueEventPayload` keeps (`model.ts:309-319`): short lower-case words and integers 0 to 25 under allowed keys. | An address, a code, a label, an id. |
| `created_at` | Milliseconds, the console's clock. | The moment of redemption (the event time is when the console learned it; the view shows the day only). |

There is no trigger (ADR-009 line 68). Append-only is held by code: section 9 pins that only `events.ts` inserts and only account erasure updates.

### 2.3 Drizzle declarations

Appended at the end of `src/server/db/schema.ts` (after line 2026), using the imports already at `schema.ts:1-12` (`sqliteTable`, `text`, `integer`, `index`, `uniqueIndex`, `check`, `sql`). There is no parity check between `schema.ts` and the SQL (map), so the migration test in 9.1 inserts through Drizzle to catch a mismatch.

```ts
const DAY_GLOB = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";

export const organisations = sqliteTable("organisations", {
  id: text("id").primaryKey(),
  sponsorId: text("sponsor_id").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  environment: text("environment").$type<"internal_test" | "production">().notNull(),
  standing: text("standing").$type<"pilot" | "active" | "payment_due" | "cancelled">().notNull(),
  eligibilityKind: text("eligibility_kind").$type<"standard" | "founding" | "pilot">().notNull(),
  eligibilityStartsAt: integer("eligibility_starts_at").notNull(),
  eligibilityEndsAt: integer("eligibility_ends_at").notNull(),
  allowance: integer("allowance").notNull(),
  termsRevision: integer("terms_revision").notNull(),
  provisionHash: text("provision_hash").notNull(),
  joinedOn: text("joined_on").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  uniqueIndex("idx_organisations_sponsor").on(table.sponsorId),
  uniqueIndex("idx_organisations_slug").on(table.slug),
  check("organisation_environment", sql.raw("environment IN ('internal_test','production')")),
  check("organisation_standing", sql.raw("standing IN ('pilot','active','payment_due','cancelled')")),
  check("organisation_eligibility_kind", sql.raw("eligibility_kind IN ('standard','founding','pilot')")),
  check("organisation_eligibility_window", sql.raw("eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at")),
  check("organisation_allowance", sql.raw("allowance BETWEEN 0 AND 100000")),
  check("organisation_terms_revision", sql.raw("terms_revision >= 1")),
  check("organisation_provision_hash", sql.raw("length(provision_hash)=64")),
  check("organisation_joined_on", sql.raw(`joined_on GLOB ${DAY_GLOB}`)),
]);

export const organisationMembers = sqliteTable("organisation_members", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  userId: text("user_id").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  joinedAt: integer("joined_at").notNull(),
}, table => [
  uniqueIndex("idx_organisation_members_person").on(table.organisationId, table.userId),
  index("idx_organisation_members_user").on(table.userId),
  check("organisation_member_role", sql.raw("role IN ('owner','coordinator','viewer')")),
]);

export const organisationInvitations = sqliteTable("organisation_invitations", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  email: text("email").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  tokenHash: text("token_hash").notNull(),
  invitedByKind: text("invited_by_kind").$type<"member" | "hq">().notNull(),
  invitedByUserId: text("invited_by_user_id"),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, table => [
  uniqueIndex("idx_organisation_invitations_token").on(table.tokenHash),
  uniqueIndex("idx_organisation_invitations_address").on(table.organisationId, table.email),
  check("organisation_invitation_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_invitation_token_hash", sql.raw("length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_inviter", sql.raw("invited_by_kind IN ('member','hq') AND (invited_by_kind='member' OR invited_by_user_id IS NULL)")),
  check("organisation_invitation_expiry", sql.raw("expires_at > created_at")),
]);

export const organisationPlans = sqliteTable("organisation_plans", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  issuanceId: text("issuance_id").notNull(),
  licenceCodeId: text("licence_code_id").notNull(),
  requestKey: text("request_key").notNull(),
  requestHash: text("request_hash"),
  position: integer("position").notNull(),
  label: text("label").notNull(),
  weddingDate: text("wedding_date"),
  delivery: text("delivery").$type<"email" | "code">().notNull(),
  recipientEmail: text("recipient_email"),
  givenOn: text("given_on").notNull(),
  createdAt: integer("created_at").notNull(),
  sendState: text("send_state").$type<"none" | "sending" | "sent" | "failed">().notNull().default("none"),
  sendClaimedAt: integer("send_claimed_at"),
  sentAt: integer("sent_at"),
  sendFailedAt: integer("send_failed_at"),
  sendFailure: text("send_failure").$type<"address_refused" | "not_sent">(),
  withdrawnAt: integer("withdrawn_at"),
  startedOn: text("started_on"),
  startObservedAt: integer("start_observed_at"),
  startCheckedAt: integer("start_checked_at"),
}, table => [
  uniqueIndex("idx_organisation_plans_licence").on(table.licenceCodeId),
  uniqueIndex("idx_organisation_plans_request").on(table.organisationId, table.requestKey, table.position),
  index("idx_organisation_plans_list").on(table.organisationId, table.createdAt),
  index("idx_organisation_plans_year").on(table.organisationId, table.givenOn),
  index("idx_organisation_plans_open").on(table.organisationId, table.startCheckedAt)
    .where(sql.raw("withdrawn_at IS NULL AND start_observed_at IS NULL")),
  check("organisation_plan_position", sql.raw("position BETWEEN 0 AND 24")),
  check("organisation_plan_label", sql.raw("length(label) BETWEEN 1 AND 80")),
  check("organisation_plan_delivery", sql.raw("delivery IN ('email','code')")),
  check("organisation_plan_send_state", sql.raw("send_state IN ('none','sending','sent','failed') AND (delivery='email' OR send_state='none')")),
  check("organisation_plan_terminal", sql.raw("withdrawn_at IS NULL OR start_observed_at IS NULL")),
]);

export const organisationEvents = sqliteTable("organisation_events", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  planId: text("plan_id").references(() => organisationPlans.id),
  kind: text("kind").notNull(),
  actorKind: text("actor_kind").$type<"member" | "hq" | "system" | "couple">().notNull(),
  actorUserId: text("actor_user_id"),
  payload: text("payload").notNull().default("{}"),
  createdAt: integer("created_at").notNull(),
}, table => [
  index("idx_organisation_events_record").on(table.organisationId, table.createdAt),
  index("idx_organisation_events_plan").on(table.planId, table.createdAt),
  uniqueIndex("idx_organisation_events_plan_started").on(table.planId).where(sql.raw("kind = 'plan_redeemed'")),
  check("organisation_event_actor", sql.raw("actor_kind IN ('member','hq','system','couple') AND (actor_kind='member' OR actor_user_id IS NULL)")),
  check("organisation_event_payload", sql.raw("json_valid(payload) AND length(payload) <= 512")),
]);
```

The role union is written `"owner" | "coordinator" | "viewer"`. Do not disturb the existing literals `$type<"owner" | "member">()` at `schema.ts:524`; a test pins them (proof: prove-erasure-scope.md). The partial unique index style follows `schema.ts:1926`. `schema.ts` is hash-pinned at `experience/critical-fixtures.json:3492` (proof); the pin is refreshed by the integration package (section 11).

### 2.4 The receipt

File `drizzle/receipts/venue-console-2026-12-02.json`, shape copied from `drizzle/receipts/conversation-chat-attachments-2026-10-23.json`. Every proof is one SELECT with a scalar `AS value` and no semicolon, and every proof holds on a populated database, because the runner re-runs them on every later migrate and status (map: `migration-ledger.test.mjs:1001-1010,1234-1248`). There is no "table is empty" proof.

```json
{
  "schemaVersion": "tasks-migration-receipt/1",
  "reviewedBy": "Implementation self-check; independent revision-bound review required before release.",
  "authorizedBy": "ADR-009 option 1 and the Phase A amendment, 2 December 2026; delegated implementation on isolated databases.",
  "authorizationSource": "Venue console decision record 2 December 2026; no production apply.",
  "id": "venue-console-2026-12-02",
  "migrations": [{
    "id": "0048_venue_console",
    "sha256": "<canonicalFileSha256 of the SQL>",
    "reviewedAt": "2026-12-02T00:00:00.000Z",
    "risk": "Additive: five new tables and fourteen indexes. No existing table, row, code, grant or receipt is changed. Redemption and issuance never read these tables.",
    "rollbackPlan": "Set VENUE_CONSOLE_ENABLED and VENUE_DIRECTORY_ENABLED off. Leave the tables in place: issued plans live in comp_codes and meta and keep working. No down migration. Apply only through the verified backup and encrypted migration flow.",
    "postconditions": [
      "No organisation table references users; account erasure removes people explicitly.",
      "A plan is never both withdrawn and started; a started day never exists without its observation mark.",
      "At most one plan_redeemed record exists for a plan.",
      "No column holds a code, a fingerprint or an invitation secret."
    ],
    "proofs": [
      {"id": "venue-tables", "sql": "SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name IN ('organisations','organisation_members','organisation_invitations','organisation_plans','organisation_events')", "expected": 5},
      {"id": "organisation-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisations') WHERE \"notnull\"=1", "expected": 15},
      {"id": "member-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisation_members') WHERE \"notnull\"=1", "expected": 5},
      {"id": "invitation-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisation_invitations') WHERE \"notnull\"=1", "expected": 8},
      {"id": "plan-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans')", "expected": 22},
      {"id": "plan-required-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans') WHERE \"notnull\"=1", "expected": 11},
      {"id": "event-columns", "sql": "SELECT COUNT(*) AS value FROM pragma_table_info('organisation_events') WHERE \"notnull\"=1", "expected": 6},
      {"id": "venue-indexes", "sql": "SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND name IN ('idx_organisations_sponsor','idx_organisations_slug','idx_organisation_members_person','idx_organisation_members_user','idx_organisation_invitations_token','idx_organisation_invitations_address','idx_organisation_plans_licence','idx_organisation_plans_request','idx_organisation_plans_list','idx_organisation_plans_year','idx_organisation_plans_open','idx_organisation_events_record','idx_organisation_events_plan','idx_organisation_events_plan_started')", "expected": 14},
      {"id": "one-started-record-index", "sql": "SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND name='idx_organisation_events_plan_started' AND sql LIKE '%UNIQUE%' AND sql LIKE '%plan_redeemed%'", "expected": 1},
      {"id": "member-foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisation_members') WHERE \"table\"!='organisations' OR on_delete!='NO ACTION'", "expected": 0},
      {"id": "invitation-foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisation_invitations') WHERE \"table\"!='organisations' OR on_delete!='NO ACTION'", "expected": 0},
      {"id": "plan-foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisation_plans') WHERE \"table\"!='organisations' OR on_delete!='NO ACTION'", "expected": 0},
      {"id": "event-foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisation_events') WHERE \"table\" NOT IN ('organisations','organisation_plans') OR on_delete!='NO ACTION'", "expected": 0},
      {"id": "organisation-foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisations')", "expected": 0},
      {"id": "plan-terminal-check", "sql": "SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_plans' AND sql LIKE '%organisation_plan_terminal%' AND sql LIKE '%organisation_plan_started%'", "expected": 1},
      {"id": "plans-have-organisations", "sql": "SELECT COUNT(*) AS value FROM organisation_plans p LEFT JOIN organisations o ON o.id = p.organisation_id WHERE o.id IS NULL", "expected": 0},
      {"id": "no-secret-shaped-token", "sql": "SELECT COUNT(*) AS value FROM organisation_invitations WHERE length(token_hash)!=64", "expected": 0},
      {"id": "integrity", "sql": "SELECT integrity_check AS value FROM pragma_integrity_check", "expected": "ok"},
      {"id": "foreign-keys", "sql": "SELECT COUNT(*) AS value FROM pragma_foreign_key_check", "expected": 0}
    ]
  }]
}
```

`pragma_foreign_key_list('<table>')` with a WHERE clause is the same table-valued idiom the 0047 receipt uses without one; the `WHERE` form is not verified against the receipt validator and is the first thing the migration test must prove. If the validator refuses it, replace each with the plain count (1, 1, 1, 2, 0) and move the "no users, no cascade" assertion into the migration test.

### 2.5 Ledger and journal entries

Hash order is SQL, then receipt, then ledger (map). Hash command (map): `node --input-type=module -e "import {canonicalFileSha256} from './scripts/db/migration-ledger.mjs'; console.log(canonicalFileSha256('drizzle/0048_venue_console.sql'))"`.

Appended to `drizzle/migration-ledger.json` after ordinal 47 (whose `when` is `1792713600001`):

```json
{
  "ordinal": 48,
  "id": "0048_venue_console",
  "file": "drizzle/0048_venue_console.sql",
  "when": 1796169600000,
  "sha256": "<sql sha256>",
  "policy": "forward",
  "receipt": "drizzle/receipts/venue-console-2026-12-02.json",
  "receiptSha256": "<receipt sha256>"
}
```

Appended to `drizzle/meta/_journal.json` after idx 47:

```json
{ "idx": 48, "version": "6", "when": 1796169600000, "tag": "0048_venue_console", "breakpoints": true }
```

`1796169600000` is `Date.UTC(2026, 11, 2)`. The four data files (SQL, receipt, ledger, journal) are committed alone, with no source file in the same commit (candidate purity, `scripts/db/prepare-reviewed-candidate.mjs:53-55` (map)).

### 2.6 Rollback and partial apply

- Rollback is the two switches. The tables stay. No statement in 0048 touches an existing table, so there is nothing to restore.
- An issued plan survives everything here: its code is in `comp_codes`, its receipt in `meta`, and redemption reads neither the flag nor these tables (pinned in 9.9).
- The runner applies one chunk per batch. How it resumes a migration that stopped part-way was not read by me (not verified). The migration test in 9.1 therefore includes a replay (`applied: []` on the second run) and the rehearsal in section 10 applies 0048 to a populated copy and re-runs `status`. A production apply is out of scope and needs its own authorisation.
- The drift check keeps 0048 off `main` until production is migrated (decision 21).

---

## 3. Modules

Rules that apply to every file below:

- Services take `database` as their first parameter and never import the database singleton `@/server/db` (which opens `tasks.db` on import; map: audit-tests.md 4.2). Only the two action files, the page-facing loader entry points, the invite page and the directory route touch the singleton and the session.
- No file under `src/server/venue-console`, `src/server/venue-directory`, `src/lib/venue-directory` or `src/app/api/internal/venue-directory` calls `console.*`; they use `opLog` (`src/server/operational-log.ts:101-120` (map)) with fixed messages and scalar fields. No error object from an issuance path is ever logged: raw database errors carry the bearer code (proof: prove-atomicity.md).
- "May import" is the complete list of project imports; anything else fails the structural test in 9.9. Node built-ins, `drizzle-orm` and `@/server/db/schema` are allowed in every server file.

### 3.1 Pure modules (`src/lib/venue-console/`, no `server-only`, no database, no `process.env` except through a parameter)

**`policy.ts`** (new). The one place every undecided rule lives. May import: `./model`, `@/lib/planning/dates` (`calendarDateInTimeZone` `:67`, `calendarDaysBetween` `:58`, `isCalendarDate` `:17`, type `CalendarDate` `:1`), `@/lib/venue-access-term` (`VENUE_EDITION_COUPLE_ACCESS_DAYS` `:40`). Nothing else.

```ts
export const VENUE_POLICY = {
  timeZone: "Europe/Dublin",
  defaultPlansPerYear: 80,          // founder: 80 a year. HQ may set another number per venue.
  plansPerDayLimit: 100,            // abuse guard, any 24 hours, per venue
  sendsPerDayLimit: 200,
  invitationsPerDayLimit: 20,
  handoverReadsPerHourLimit: 120,
  invitationExpiryDays: 7,
  sendClaimStaleMs: 120_000,
  reconcileBatch: 25,
  reconcileFreshMs: 300_000,
  addressRetentionDays: 30,         // recommended, NOT decided: no schedule calls it
  invitationRetentionDays: 30,      // same
  ownerInviteQuietMs: 600_000,      // longer than the directory replay window
  showUseMarks: false,              // a venue sees no use marks until a couple-facing notice and control exist (founder matter)
} as const;

export type Standing = (typeof VENUE_STANDINGS)[number];
export function standingAllowsGiving(standing: Standing): boolean;               // cancelled -> false
export function standingShownTo(role: VenueRole, standing: Standing): Standing;  // non-owners see "active" for payment_due and pilot
export function allowanceYear(joinedOn: CalendarDate, today: CalendarDate): { startsOn: CalendarDate; endsOn: CalendarDate }; // endsOn exclusive; a 29 Feb anchor uses 28 Feb in other years
export function countsAgainstAllowance(plan: { withdrawnAt: number | null }): boolean;
export function allowanceDecision(input: { limit: number; counted: number; asking: number }):
  { ok: true; left: number } | { ok: false; reason: "limit_reached"; left: number };
export type GivingBlock = "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached";
export function givingBlock(input: {
  writesAllowed: boolean; issuanceOn: boolean; environmentMatches: boolean; standing: Standing;
  windowStartsAt: number; windowEndsAt: number; now: number; left: number;
}): GivingBlock | null;                                                           // first match in that order; a closed window is "issuing_unavailable"
export function todayIn(now: number): CalendarDate;                               // Dublin day
export function startedDay(startedAtSeconds: number): CalendarDate;               // UTC day
export function runsUntilAtLeast(startedOn: CalendarDate): CalendarDate;          // + 548 days
export function daysLeftAtLeast(startedOn: CalendarDate, now: number): number;    // from the Dublin day, clamped at 0
export function sendDecision(input: { state: VenuePlanState; delivery: "email" | "code"; lastSentAtMs: number | null; claimedAtMs: number | null; now: number }):
  { ok: true } | { ok: false; reason: "not_email" | "cooling_down" | "in_progress" | "not_available"; availableAt?: number };  // uses resendAvailableAtMs (model.ts:121-128)
export function addressRemovalDue(plan: { startObservedAt: number | null; withdrawnAt: number | null }, now: number): boolean;
export function isPlausibleAddress(value: string): boolean;                       // shape only: one "@", 3 to 254 chars, no spaces or control characters
export function normaliseAddress(value: string): string;                          // trim, lower-case
```

**`views.ts`** (new). View-model types, their key allowlists and the suppression helpers (section 6). May import: `./model`, `./policy`, `@/lib/planning/dates` (types only).

**`reasons.ts`** (new). `export type VenueReason = ...` (the union in 5.0) and `export function venueReasonText(reason: VenueReason, detail?: { left?: number; availableAt?: number; field?: string }): string`. Plain sentences, sentence case, no price, no promise of a term. May import nothing. It is a `.ts` file, so the first-contact language check does not scan it (map: ui-shell.md 7.1); it needs a human read.

**`model.ts`** (edit; owner in section 11). Add to `VENUE_EVENT_KINDS` (`:267-280`) and `EVENT_PAYLOAD_KEYS` (`:287-300`): `plan_handover_read: []`, `plan_address_corrected: []`, `plan_date_added: []`, `staff_invitation_cancelled: ["role"]`, `more_plans_asked: []`, `venue_provisioned: ["to"]`, `terms_changed: []`. Change `VenuePlanView.sharedTimeline` (`:191` (summary)) from `boolean` to `null`. Change `venueRate` (`:259-263` (summary)) to withhold when the numerator is under 3 as well as when the base is under 5 (section 6.3).

**`review-fixture.ts`** (edit). Add `reviewScreen` (section 7.5); make the `plan_redeemed` entry at `:106` (summary) day-only; give the venue a real allowance in place of `allowance: null` at `:112` (summary) and update the test that pins null (`review-fixture.test.ts:69-73` (summary)).

### 3.2 Console services (`src/server/venue-console/`, each starts with `import "server-only"`)

**`types.ts`**. May import: `@/server/venue-issuance/canonical` (type `VenueIssuanceDb`, `canonical.ts:11` (summary)), `@/lib/venue-console/reasons`.

```ts
export type VenueDb = VenueIssuanceDb;                                    // LibSQLDatabase<typeof schema>
export type VenueTx = Parameters<Parameters<VenueDb["transaction"]>[0]>[0]; // idiom of src/server/planning/authorization.ts:12 (map)
export type VenueReader = Pick<VenueDb, "select">;
export type VenueFailure = Readonly<{ ok: false; reason: VenueReason; text: string; field?: string; left?: number; availableAt?: number }>;
export type VenueResult<T> = Readonly<{ ok: true; value: T }> | VenueFailure;
export function refuse(reason: VenueReason, detail?: { field?: string; left?: number; availableAt?: number }): VenueFailure;
export type VenueContext = Readonly<{ now: number; env: Readonly<Record<string, string | undefined>> }>;
```

**`lock-retry.ts`**. `export async function withLockRetry<T>(run: () => Promise<T>): Promise<T>`. Up to 5 retries, 25 ms doubling, retries only when `code` or `cause.code` is `SQLITE_BUSY`, never on `TRANSACTION_CLOSED`. A private copy, as `comp-redemption.ts:87-96` and `store.ts:59-67` are (proof). May import nothing.

**`ids.ts`**. May import: `node:crypto` only.

```ts
export function newId(prefix: "org" | "om" | "oi" | "op" | "oe"): string;            // prefix + "-" + 32 hex from randomBytes(16)
export function issuanceIdFor(organisationId: string, requestKey: string): string;    // "vi-" + sha256("venue-console:issuance:v1\n"+organisationId+"\n"+requestKey).slice(0,32)
export function licenceCodeIdFor(issuanceId: string, position: number): string;       // "vlc-" + sha256("venue-console:licence:v1\n"+issuanceId+"\n"+position).slice(0,32)
export function requestHashFor(request: { delivery: "email" | "code"; plans: ReadonlyArray<{ label: string; weddingDate: string | null; recipientEmail: string | null }> }): string; // sha256 of JSON with fixed key order
export function hqViewEventId(sponsorId: string, signedTimestamp: string): string;   // "oe-" + sha256(...).slice(0,32)
```

**`issuance-switch.ts`**. `export function resolveIssuanceSwitch(env): { on: false } | { on: true; environment: IssuanceEnvironment }`, computed exactly as `src/app/api/internal/venue-issuance/route.ts:12-14`. May import: type `IssuanceEnvironment` from `@/lib/venue-issuance/protocol`. It must not read `VENUE_ISSUANCE_SECRET` or `VENUE_ISSUANCE_KEY_EPOCH`.

**`authorization.ts`**. May import: `./types`, `@/lib/venue-console/model`. See section 4 for signatures.

**`events.ts`**. The only file that inserts into `organisation_events`. May import: `./types`, `./ids`, `@/lib/venue-console/model`.

```ts
export type VenueActor = { kind: "member"; userId: string } | { kind: "hq" } | { kind: "system" } | { kind: "couple" };
export type VenueEventInput = Readonly<{ organisationId: string; planId?: string | null; kind: VenueEventKind; actor: VenueActor; payload?: Readonly<Record<string, unknown>>; at: number; id?: string }>;
export async function appendVenueEvents(tx: Pick<VenueDb, "insert">, entries: ReadonlyArray<VenueEventInput>): Promise<void>;
// Each payload passes through safeVenueEventPayload(kind, payload). One INSERT for the whole array.
// With an explicit id (hq_view) the insert is onConflictDoNothing. plan_redeemed is onConflictDoNothing on the partial unique index.
```

**`manifest.ts`**. The only file besides `handler.ts` that imports the store. May import: `@/server/venue-issuance/store` (`executeVenueIssuanceOnce` only), `@/server/venue-issuance/canonical` (`readManifest`, `readCode`), `@/lib/venue-issuance/protocol`, `@/lib/comp-code`, `./ids`, `./types`.

```ts
export type PreparedIssue = Readonly<{ command: Extract<IssuanceCommand, { operation: "issue" }>; issuanceId: string; licenceCodeIds: string[] }>;
export function eligibilityReference(organisationId: string, termsRevision: number): string;   // "venue-console:v1:" + organisationId + ":r" + termsRevision
export function prepareIssue(input: { organisation: { id: string; sponsorId: string; slug: string; name: string; eligibilityKind: "standard" | "founding" | "pilot"; eligibilityStartsAt: number; eligibilityEndsAt: number; termsRevision: number };
  requestKey: string; count: number; environment: IssuanceEnvironment; now: number; codes: ReadonlyArray<string> }): PreparedIssue;
export function mintCodes(count: number): string[];                                           // generateCompCode("VENUE") x count, called once, outside any retry
export async function issueInTransaction(tx: VenueTx, prepared: PreparedIssue, environment: IssuanceEnvironment, now: number): Promise<void>;
export async function withdrawInTransaction(tx: VenueTx, plan: { issuanceId: string; licenceCodeId: string }, environment: IssuanceEnvironment, now: number): Promise<"withdrawn" | "already_claimed">;
export async function readPlanCode(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }): Promise<{ code: string; redeemed: boolean; closed: boolean }>;
```

`prepareIssue` builds the manifest of `protocol.ts:9-21` (summary): `version: 1`, the derived `issuanceId`, `sponsorId`, `sponsorSlug`, `sponsorName` from the organisation row, `environment`, `issuedAt: now`, `eligibility: { kind, reference: eligibilityReference(...), startsAt, endsAt }`, `tier: "wedding"`, `durationDays: 548`, and `codes[i] = { licenseCodeId: licenceCodeIdFor(issuanceId, i), codeFingerprint: venueCodeFingerprint(codes[i]) }`. The term stays 548 days; nothing here reads a wedding date.

`withdrawInTransaction` reads the manifest with `readManifest(tx, issuanceId)` (`canonical.ts:39-48` (summary)), computes `manifestHash(manifest)` (`protocol.ts:34` (summary)) and calls `executeVenueIssuanceOnce(tx, { operation: "withdraw", issuanceId, manifestHash, licenseCodeId }, environment, now)` (the command shape at `protocol.ts:25`); it maps `VenueIssuanceError("already_claimed")` to the return value and lets every other error throw. `readPlanCode` uses `readManifest` and `readCode` (`canonical.ts:49-55` (summary)); `closed` is `row.expiresAt !== null`.

**`plans.ts`**. May import: `./types`, `./authorization`, `./events`, `./ids`, `./manifest`, `./issuance-switch`, `./lock-retry`, `./reconcile`, `@/lib/venue-console/{flags,model,policy,views,reasons}`, `@/lib/planning/dates`. It does not import `./send`: sending is composed on top of it (see `giveAndSend` in `send.ts`), so the two can be built by different people.

```ts
export type GiveInput = Readonly<{ userId: string; requestKey: string; delivery: "email" | "code"; plans: ReadonlyArray<{ label: string; weddingDate?: string | null; recipientEmail?: string | null }> }>;
export type GiveValue = Readonly<{ plans: VenuePlanLine[]; replayed: boolean; unsent: ReadonlyArray<string> }>;   // unsent: ids of email plans whose send_state is still 'none'
export async function givePlans(database: VenueDb, input: GiveInput, context: VenueContext & { emailConfigured: boolean }): Promise<VenueResult<GiveValue>>;
export async function withdrawPlan(database: VenueDb, input: { userId: string; planId: string }, context: VenueContext): Promise<VenueResult<{ plan: VenuePlanLine }>>;
export async function correctAddress(database: VenueDb, input: { userId: string; planId: string; recipientEmail: string }, context: VenueContext): Promise<VenueResult<{ plan: VenuePlanLine }>>;
export async function addWeddingDate(database: VenueDb, input: { userId: string; planId: string; weddingDate: string }, context: VenueContext): Promise<VenueResult<{ plan: VenuePlanLine }>>;
```

**`send.ts`**. May import: `./types`, `./authorization`, `./events`, `./manifest` (`readPlanCode`), `./lock-retry`, `./reconcile`, `./email-port`, `./email-templates`, `@/lib/venue-console/{flags,model,policy,reasons}`, `@/lib/product-urls` (`APP_ORIGIN`, `:12-15` (proof)).

```ts
export async function sendPlanEmail(database: VenueDb, input: { userId: string; planId: string; mode: "first" | "again" },
  context: VenueContext & { email: VenueEmailPort }): Promise<VenueResult<{ outcome: "sent" | "address_refused" | "not_sent"; resendAvailableAt: number | null }>>;
export type GiveAndSendValue = GiveValue & Readonly<{ sends: ReadonlyArray<{ id: string; outcome: "sent" | "address_refused" | "not_sent" }> }>;
export async function giveAndSend(database: VenueDb, input: GiveInput, context: VenueContext & { email: VenueEmailPort }): Promise<VenueResult<GiveAndSendValue>>;
// giveAndSend = givePlans(..., { emailConfigured: context.email.configured }), then sendPlanEmail(mode "first") for each id in value.unsent, in order.
```

`send.ts` also imports `./plans` for `givePlans`. The give actions call `giveAndSend`.

**`handover.ts`**. `export async function readHandover(database: VenueDb, input: { userId: string; planId: string }, context: VenueContext): Promise<VenueResult<{ code: string; link: string }>>`. May import: `./types`, `./authorization`, `./events`, `./manifest` (`readPlanCode`), `./lock-retry`, `./reconcile`, `@/lib/venue-console/{flags,model,policy,reasons}`, `@/lib/product-urls`.

**`reconcile.ts`**. The only writer of the three start columns and of `plan_redeemed`. May import: `./types`, `./events`, `./lock-retry`, `@/server/venue-issuance/canonical` (`readManifest`, `readCode`), `@/lib/venue-console/policy`, `@/server/operational-log`.

```ts
export async function reconcileStartedPlans(database: VenueDb, input: { organisationId: string; planIds?: ReadonlyArray<string>; now: number }): Promise<{ checked: number; started: number }>;
export async function reconcileQuietly(database: VenueDb, input: { organisationId: string; planIds?: ReadonlyArray<string>; now: number }): Promise<void>; // never throws; logs one fixed line
```

**`invitations.ts`**. May import: `./types`, `./authorization`, `./events`, `./ids`, `./lock-retry`, `./email-port`, `./email-templates`, `@/server/share-token` (`generateShareSecret` `:72`, `isShareSecretShape` `:82`, `hashShareToken` `:104`), `@/lib/venue-console/{flags,model,policy,reasons}`, `@/lib/product-urls`.

```ts
export const VENUE_INVITE_PREFIX = "vs_";
export function isVenueInviteToken(token: string): boolean;                 // prefix + isShareSecretShape(rest)
export async function createInvitationInTransaction(tx: VenueTx, input: { organisationId: string; email: string; role: VenueRole; by: VenueActor; now: number }): Promise<{ invitationId: string; secret: string; expiresAt: number }>;
export async function inviteStaff(database: VenueDb, input: { userId: string; email: string; role: VenueRole }, context: VenueContext & { email: VenueEmailPort }): Promise<VenueResult<{ invitation: VenueInvitationLine; sent: boolean; linkToCopy: string | null }>>;
export async function cancelInvitation(database: VenueDb, input: { userId: string; invitationRef: string }, context: VenueContext): Promise<VenueResult<{ cancelled: true }>>;
export async function previewInvitation(database: VenueReader, token: string, now: number): Promise<{ state: "ok"; venueName: string; role: VenueRole; email: string; expiresOn: string } | { state: "missing" } | { state: "expired" }>;
export async function acceptInvitation(database: VenueDb, input: { userId: string; verifiedPrimaryEmail: string | null; token: string }, context: VenueContext): Promise<VenueResult<{ joined: true }>>;
```

**`team.ts`**. May import: `./types`, `./authorization`, `./events`, `./lock-retry`, `@/lib/venue-console/{flags,model,policy,reasons}`.

```ts
export async function changeStaffRole(database: VenueDb, input: { userId: string; memberRef: string; role: VenueRole }, context: VenueContext): Promise<VenueResult<{ staff: VenueStaffLine }>>;
export async function removeStaff(database: VenueDb, input: { userId: string; memberRef: string }, context: VenueContext): Promise<VenueResult<{ removed: true }>>;
export async function askForMorePlans(database: VenueDb, input: { userId: string }, context: VenueContext): Promise<VenueResult<{ askedOn: string }>>;
```

**`retention.ts`**. Built and tested; called by nothing in production. May import: `./types`, `./lock-retry`, `@/lib/venue-console/policy`.

```ts
export async function removeDueAddresses(database: VenueDb, now: number): Promise<{ removed: number }>;       // sets recipient_email and request_hash to NULL
export async function removeExpiredInvitations(database: VenueDb, now: number): Promise<{ removed: number }>;
```

**`email-port.ts`**. May import: `@/server/email` (`sendEmail`, `emailConfigured`).

```ts
export type VenueEmailPort = Readonly<{ configured: boolean; send(args: { to: string; subject: string; html: string; text: string }): Promise<{ ok: boolean; id?: string; error?: string }> }>;
export function liveVenueEmailPort(): VenueEmailPort;
export function sendOutcome(result: { ok: boolean; id?: string; error?: string }): "sent" | "address_refused" | "not_sent";
// "sent" only when ok && id && id !== "dev-no-resend" (settings.ts:646 (map)). "address_refused" when the error text names the recipient or validation
// (the provider's wording was not verified; the default is "not_sent"). The error text is never stored, logged or returned.
```

Port injection follows `src/modules/timeline/server/guest-notifications.ts:179-191` (map).

**`email-templates.ts`**. Pure string functions with a private `escapeHtml`, so the pinned `src/server/email.ts` is not edited. May import nothing from the project.

```ts
export function venuePlanEmail(input: { venueName: string; link: string }): { subject: string; html: string; text: string };
export function venueStaffInviteEmail(input: { venueName: string; role: VenueRole; link: string }): { subject: string; html: string; text: string };
```

The link sits after the first 120 characters of the body (the development path of `sendEmail` prints the first 120; proof: prove-critic-followups.md). Neither template names a term, a price or "three months after the day". The plan email never contains the label.

**`display.ts`**. `export async function readStaffDisplay(reader: VenueReader, userIds: ReadonlyArray<string>): Promise<Map<string, { name: string; initials: string; email: string | null }>>`. The only console read of `users`, projecting exactly `id`, `name`, `initials`, `email` (`schema.ts:230-246`). Used for staff lines and record actors, never for couples.

**`screens.ts`**, **`totals.ts`**, **`use.ts`**, **`record.ts`**, **`entry.ts`**: the read side, signatures in section 6. `screens.ts` may import: `./types`, `./authorization`, `./reconcile`, `./totals`, `./use`, `./record`, `./display`, `./issuance-switch`, `./email-port`, `@/lib/venue-console/{flags,model,policy,views}`. `use.ts` is the only file that reads `sponsored_use_intents`, `entitlements` and `comp_codes` for use figures and is pinned in the partner-stats idiom (9.7).

### 3.3 The store edit (`src/server/venue-issuance/store.ts`)

```ts
export async function executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>;
// body: today's lines 14 and 16-56, unchanged, without retryBusy
export async function executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>;
// body: return retryBusy(() => executeVenueIssuanceOnce(database, raw, environment, now));
```

The comment and the name are neutral: the text `venue-console` must not appear in this file (`src/lib/venue-console/flags.test.ts:65`). `store.test.ts` stays unchanged and green; new cases go in a new file (9.2) so only one hash line changes (`experience/critical-fixtures.json:3680` for `store.ts`; proof). Fallback if this file must stay byte-identical: `manifest.ts` passes `Object.assign(tx, { batch: (): never => { throw new Error("batch is not available inside a transaction"); } })` to `executeVenueIssuance`, and the outer `withLockRetry` does the retrying (proof).

### 3.4 The directory

**`src/lib/venue-directory/protocol.ts`** (pure). May import nothing from the project.

```ts
export const VENUE_DIRECTORY_PATH = "/api/internal/venue-directory";
export const MAX_DIRECTORY_BODY_BYTES = 4096;
export const DIRECTORY_REPLAY_WINDOW_MS = 300_000;
export type DirectoryTerms = { revision: number; standing: "pilot" | "active" | "payment_due" | "cancelled"; eligibility: { kind: "standard" | "founding" | "pilot"; startsAt: number; endsAt: number }; allowance: number };
export type DirectoryCommand =
  | { operation: "provision"; sponsorId: string; sponsorSlug: string; sponsorName: string; joinedOn?: string; terms: DirectoryTerms }
  | { operation: "set_terms"; sponsorId: string; terms: DirectoryTerms }
  | { operation: "invite_owner"; sponsorId: string; email: string }
  | { operation: "read_organisation"; sponsorId: string }
  | { operation: "read_plans"; sponsorId: string; cursor: string; reader: "reconcile" | "operator" };
export type OrganisationReadback = { version: 1; sponsorId: string; sponsorSlug: string; sponsorName: string; environment: "internal_test" | "production"; provisionedAt: number;
  terms: DirectoryTerms; allowanceYear: { startsOn: string; endsOn: string; counted: number; remaining: number };
  members: { owners: number; coordinators: number; viewers: number }; firstOwnerInvitation: "none" | "pending" | "accepted" | "expired"; morePlansAskedOn: string | null };
export type PlansReadback = { version: 1; sponsorId: string; plans: Array<{ licenseCodeId: string; issuanceId: string; issuedAt: number; state: "available" | "claimed" | "withdrawn" }>; nextCursor: string | null; complete: boolean };
export class VenueDirectoryError extends Error { constructor(readonly code: "invalid" | "conflict" | "not_found" | "unavailable"); }
export function parseDirectoryCommand(value: unknown): DirectoryCommand;      // exact key sets; sponsor fields use the patterns of protocol.ts:71-73 (summary)
export function provisionHash(command: Extract<DirectoryCommand, { operation: "provision" }>): string;
```

A plans readback never carries a code, a fingerprint, a manifest hash, a label, a date, an address, a user, a project or a started day (proof: prove-studio-side.md 5.5).

**`src/lib/venue-directory/service-auth.ts`**. A copy of `src/lib/venue-issuance/service-auth.ts:4-30` (summary) with the purpose label `venue-directory.v1`, the path constant above and headers `x-venue-directory-timestamp`, `-epoch`, `-signature`. Exports `DirectoryAuth`, `validDirectoryAuth(config, otherSecrets: ReadonlyArray<string | undefined>)` (false when the secret is under 32 characters, the epoch is malformed, or the secret equals any other internal secret), `signDirectoryRequest`, `verifyDirectoryRequest`. May import: `./protocol`, `node:crypto`. No non-test file in the App imports `signDirectoryRequest` or `signIssuanceRequest`.

**`src/server/venue-directory/handler.ts`**. `export type VenueDirectoryService = { database: VenueDb; auth: DirectoryAuth; otherSecrets: ReadonlyArray<string | undefined>; environment: IssuanceEnvironment; enabled: boolean; email: VenueEmailPort; now?: () => number }` and `export async function handleVenueDirectory(request: Request, service: VenueDirectoryService): Promise<Response>`. A copy of `handleVenueIssuance` (`src/server/venue-issuance/handler.ts:7-36` (summary)): 503 when off or the auth is invalid, 413 over the body limit, bounded reader, 401 on a bad signature, error map invalid 400, not_found 404, unavailable 503, conflict 409, `cache-control: no-store`. May import: `./store`, `@/lib/venue-directory/{protocol,service-auth}`, `@/server/venue-console/{types,email-port}`. It must not match `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`.

**`src/server/venue-directory/store.ts`**. `export async function executeVenueDirectory(database: VenueDb, command: DirectoryCommand, context: { environment: IssuanceEnvironment; now: number; signedTimestamp: string; email: VenueEmailPort }): Promise<OrganisationReadback | PlansReadback | { invited: "sent" | "pending" }>`. May import: `@/lib/venue-directory/protocol`, `@/server/venue-console/{types,events,ids,lock-retry,invitations,email-port,email-templates,reconcile}`, `@/lib/venue-console/policy`. It must not import `authorization.ts`, any action, or the issuance store.

**`src/app/api/internal/venue-directory/route.ts`**. Env wiring only, as `src/app/api/internal/venue-issuance/route.ts:9-16`:

```ts
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response>;
// enabled: process.env.VENUE_DIRECTORY_ENABLED === "true"; environment from VENUE_ISSUANCE_ENVIRONMENT (a label only);
// auth: { secret: VENUE_DIRECTORY_SECRET, keyEpoch: VENUE_DIRECTORY_KEY_EPOCH }; otherSecrets: [VENUE_ISSUANCE_SECRET, SPONSOR_USAGE_SERVICE_SECRET]
```

`/api/internal/(.*)` is already public in the proxy (`src/proxy.ts:155-189` (map)); the signature is the only gate. A route handler is used here, and only here, because the caller is a service with no session.

### 3.5 Actions (`src/server/actions/`, each file starts with `"use server"`)

**`venue-plans.ts`**: `givePlanAction`, `givePlansAction`, `resendPlanAction`, `correctAddressAction`, `addWeddingDateAction`, `withdrawPlanAction`, `readHandoverAction`.
**`venue-team.ts`**: `inviteStaffAction`, `cancelInvitationAction`, `changeStaffRoleAction`, `removeStaffAction`, `askForMorePlansAction`, `acceptVenueInvitationAction`.

Each takes one plain object and returns `VenueResult<...>`. May import: `@/server/db`, `@/server/auth` (`getCurrentUserOrNull`, `auth.ts:135`; `getCurrentUser`, `:57`, only in the accept action), `@/lib/access-mode` (`isDemoMode`), `next/cache` (`revalidatePath`), the matching console services, `@/server/venue-console/email-port`, `@/lib/venue-console/{flags,reasons}`. Venue role words never go in `src/server/actions/settings.ts` (`venue-never-a-collaborator.test.ts:194-222` (proof)). No bare `getActiveWorkspace(` (`project-authz-contract.test.mjs:266-296` (proof)).

---

## 4. Authorisation

### 4.1 Resolving the person, the venue and the role

`src/server/venue-console/authorization.ts`:

```ts
export type VenueGrant = Readonly<{ organisationId: string; memberId: string; userId: string; role: VenueRole }>;
export type VenueProof = { ok: true; grant: VenueGrant } | { ok: false; reason: "not_found" | "not_allowed" | "more_than_one_venue" };
export async function proveVenueMembership(executor: VenueReader, userId: string): Promise<VenueProof>;
export async function proveVenueCapability(executor: VenueReader, userId: string, action: VenueAction): Promise<VenueProof>;
export function denialFor(role: VenueRole, action: VenueAction): "not_found" | "not_allowed" | null;
```

1. The person: `getCurrentUserOrNull()` (`src/server/auth.ts:135`) in actions and loaders. It returns the internal `users.id`. Signed out returns null and the action answers `not_found`; for pages the proxy has already sent a signed-out visitor to sign in (`src/proxy.ts:226-237` (map)).
2. The venue and role: one read with the membership table as the root, the pattern of `proveProjectCapability` (`src/server/actions/project-authz.ts:157` (map)):

```ts
// isolation-ok: this is the read that establishes the tenant, keyed by the signed-in person
const rows = await executor.select({ organisationId: organisationMembers.organisationId, memberId: organisationMembers.id, role: organisationMembers.role })
  .from(organisationMembers).where(eq(organisationMembers.userId, userId)).limit(2);
```

Zero rows: `not_found`. Two rows: `more_than_one_venue` (and one `opLog("error", "venue-console", "person in more than one venue", {})`). One row: a grant.
3. Nothing from the client names the venue: no slug, no organisation id, no cookie. Every later query takes `grant.organisationId`.
4. Every write re-proves inside its transaction with `tx` as the executor ("authorization expressed as a row filter is not authorization", `project-authz.ts:19-35` (map)); if the grant is gone or its organisation or role changed for the worse, the transaction returns the refusal and writes nothing.

`denialFor`: the view capability behind an action is `plans.view` for every `plans.*` action, `record.view` for the record, `staff.manage` for staff actions and `totals.view` for `billing.manage`. If the role lacks the view capability the answer is `not_found`; if it has the view but lacks the action it is `not_allowed` (`venueRoleCan`, `model.ts:50-52`).

### 4.2 What each person gets

| Who | Pages | Actions | Shell entry |
|---|---|---|---|
| Signed out | Proxy redirect to sign in, with return to the console path (needs the paths in 7.2). | `not_found`. | None. |
| Signed in, no venue | `notFound()` on every console page. | `not_found`. | Hidden. |
| Member of another venue, using this venue's plan, member or invitation ref | Their own venue's pages. A foreign ref in a URL gives `notFound()`. | `not_found`: every lookup is `WHERE id = ? AND organisation_id = grant.organisationId`, so a foreign id and a non-existent id are the same empty result. | Their own. |
| Removed person | Same as "no venue", on their next request. There is no session cache of the grant; the row is gone. | `not_found`. A write already inside its transaction when the removal commits either committed first or re-proves and fails. | Hidden on the next shell render. |
| Viewer | Home and Insights (totals under suppression). Plans, one plan, Team, Account: `notFound()`. | Plan and staff actions: `not_found`. Ask for more plans: `not_allowed`. | Shown. |
| Coordinator | Home, Plans, give, one plan, Insights. Team and Account: `notFound()`. Never the record. | Plan actions allowed. Staff actions: `not_found`. Ask for more: `not_allowed`. | Shown. |
| Owner | Everything, including the record. | Everything. | Shown. |
| In more than one venue (should not exist in v1) | The console's error state with no data. | `unavailable`. | Shown. |

A person in more than one venue is prevented at accept (5.6) rather than handled by choice. When the founder wants multi-venue, the change is a server-validated selection in `proveVenueMembership` plus a route segment; no migration.

The `/app` gate in production mode admits only allowlisted addresses or holders of a `workspace_members` row (`src/server/app-access.ts:35-72` (map)). The accept action calls `getCurrentUser()` (`auth.ts:57`), which provisions the personal workspace, before the client goes into `/app`, so a venue-only person passes that gate without the gate being touched (proof: prove-critic-followups.md). Venue membership inserts nothing into `workspace_members` for any couple's project and never will: section 9.9 pins that no console file writes `workspaceMembers`.

---

## 5. Operations

### 5.0 Shared shape

Every action in `src/server/actions/venue-*.ts` runs the same five steps, the convention of `withGuestListWrite` (`src/server/actions/wedding-guests.ts:37-76` (map)):

1. `if (isDemoMode()) return refuse("preview")`. Nothing is read or written in review mode. (Registered with `assertDemoGuardBefore` in `tasks-security-regression.test.mjs` (map: email.md).)
2. `if (!resolveVenueConsoleGate().writesAllowed) return refuse("switched_off")`. This is the whole flag-off write path: it returns before identity, before the database, and it never imports or calls redemption.
3. `const userId = await getCurrentUserOrNull(); if (!userId) return refuse("not_found")`.
4. Call the service with `db`, the input, `{ now: Date.now(), env: process.env }` and, where needed, `liveVenueEmailPort()`.
5. On `ok`, `revalidatePath("/app/venue", "layout")` inside try/catch; return the typed result. Any throw becomes `refuse("unavailable")` and one `opLog("error", "venue-console", "<fixed words for this action>", { failureKind })` where `failureKind` is one of `busy`, `store`, `database`, `email`. The error object is not passed to the log.

Every service that writes also begins with `if (!resolveVenueConsoleGate(context.env).writesAllowed) return refuse("switched_off")`, before any read. The action's check is the cheap early return; the service's check is the one the tests can reach without a session (9.8), and it means no future caller can forget it.

Reasons (`VenueReason`): `preview`, `switched_off`, `not_found`, `not_allowed`, `invalid` (with `field`), `rate_limited`, `unavailable`, `issuing_unavailable`, `standing_closed`, `limit_reached` (with `left`), `key_reused`, `email_not_set_up`, `cooling_down` (with `availableAt`), `in_progress`, `already_started`, `not_available`, `last_owner`, `already_member`, `already_in_a_venue`, `address_mismatch`, `expired`. The envelope keys are `reason` and `text`, never `code` or `message` (both match `VENUE_FORBIDDEN_KEY_PATTERN`, `model.ts:218-219` (summary)).

Every transaction below is `withLockRetry(() => database.transaction(async tx => { ... }))`. The top-level transaction is BEGIN IMMEDIATE on this driver, so the checks and the writes inside one are serialised against every other writer (proof: prove-atomicity.md).

### 5.1 Give one plan, or a batch of up to 25

One function, `givePlans`; a single plan is a batch of one. `givePlanAction` wraps it with `plans: [one]`.

Checks before the transaction (no writes):

1. Shape. `requestKey` matches `/^[A-Za-z0-9_-]{16,128}$/`; 1 to 25 plans (`MAX_PLANS_PER_REQUEST`, `model.ts:130` (summary)); each label through `normalisePlanLabel` (`model.ts:138-143` (summary)) and not empty; each date null or `isCalendarDate`; for `email` every address passes `isPlausibleAddress` after `normaliseAddress`; for `code` every address is absent. Else `invalid` with `field` (`plans.3.label` style).
2. `resolveIssuanceSwitch(env)`; off gives `issuing_unavailable`.
3. For `email`: `context.emailConfigured`, else `email_not_set_up` (the screen offers the code and link instead).
4. `proveVenueCapability(database, userId, "plans.issue")`; a denial is returned as is.
5. Build once, outside the retry: `requestHash`, `codes = mintCodes(n)`, plan ids `newId("op")`.

The transaction:

| # | Statement | Outcome |
|---|---|---|
| a | Re-prove the grant with `tx`. | Refusal if it changed. |
| b | `SELECT id, position, request_hash, ... FROM organisation_plans WHERE organisation_id = ? AND request_key = ? ORDER BY position` | Rows with the same hash: return them, `replayed: true`, stop. Rows with another hash (or NULL): `key_reused`. |
| c | `SELECT ... FROM organisations WHERE id = ?` | Feeds `givingBlock`: environment equal to the switch's (else `issuing_unavailable` and a fixed error line), `standingAllowsGiving` (else `standing_closed`), `eligibility_starts_at <= now < eligibility_ends_at` (else `issuing_unavailable` and a fixed error line). |
| d | `SELECT count(*) FROM organisation_plans WHERE organisation_id = ? AND created_at > ?` (now minus 24 hours) | Over `plansPerDayLimit` with this request: `rate_limited`. |
| e | `SELECT count(*) FROM organisation_plans WHERE organisation_id = ? AND given_on >= ? AND given_on < ? AND withdrawn_at IS NULL` | `allowanceDecision`; refusal is `limit_reached` with `left`. |
| f | `issueInTransaction(tx, prepareIssue(...), environment, now)`: the store as a savepoint, 6N+2 statements. | A `VenueIssuanceError` here throws and rolls everything back. |
| g | One `INSERT INTO organisation_plans` with N rows: ids, `issuance_id`, `licence_code_id`, `request_key`, `request_hash`, `position`, `label`, `wedding_date`, `delivery`, `recipient_email`, `given_on = todayIn(now)`, `created_at = now`, `send_state = 'none'`. | |
| h | `appendVenueEvents`: N `plan_issued` entries, actor the member, payload `{ delivery, batchSize: N }`, each with its `plan_id`. | |

Refusals at a to e return from the callback having written nothing. 6N+9 statements, 159 for 25.

After commit, for `email` only, `giveAndSend` (in `send.ts`) takes over: for each id in `unsent`, in order, `sendPlanEmail(..., mode: "first")` (5.3). A replay does the same, so a retry also finishes sends that a crash interrupted, and never re-sends one that was sent. A send failure does not fail the give: the plan exists and its line says "not delivered".

Result of `givePlans`: `{ ok: true, value: { plans, replayed, unsent } }`; of `giveAndSend`: the same plus `sends`. Event: `plan_issued` per plan (then `plan_sent` or `plan_send_failed` from 5.3).

Error mapping: `conflict` or `invalid` from the store is a fault (our own manifest was wrong, or the lookup at b was bypassed): `unavailable`, one fixed error line, nothing minted. `SQLITE_BUSY` after five retries: `unavailable`. The codes are never in the result of a give; staff reveal them with 5.4.

### 5.2 Withdraw

Before the transaction: `resolveIssuanceSwitch` (off: `issuing_unavailable`); `proveVenueCapability(..., "plans.withdraw")`; `reconcileQuietly` for this one plan.

Transaction:

1. Re-prove.
2. `SELECT ... FROM organisation_plans WHERE id = ? AND organisation_id = ?`. None: `not_found`.
3. `withdrawn_at` set: return the plan as it is (`ok`, idempotent, no event). `start_observed_at` set: `already_started`.
4. `withdrawInTransaction(tx, plan, environment, now)`. `already_claimed`: return a marker so the action runs the reconcile for this plan after the transaction and answers `already_started`. The store's own withdrawal receipt makes a repeat a no-op (`store.ts:46-47`).
5. `UPDATE organisation_plans SET withdrawn_at = ? WHERE id = ? AND organisation_id = ? AND withdrawn_at IS NULL AND start_observed_at IS NULL`; exactly one row or throw.
6. `plan_withdrawn` event, actor the member, payload `{}`.

Standing does not gate withdrawal. The plan returns to the allowance because query e in 5.1 excludes withdrawn rows. A redeemed plan cannot be withdrawn: the store refuses at `store.ts:44,51` and the row CHECK `organisation_plan_terminal` refuses the pair.

### 5.3 Send or resend the email

`sendPlanEmail(database, { userId, planId, mode }, context)`.

1. `context.email.configured` false: `email_not_set_up`. Nothing is claimed.
2. `proveVenueCapability(..., "plans.resend")`; `reconcileQuietly` for this plan.
3. Transaction 1 (claim): re-prove; load the plan (`not_found`); `delivery = 'email'` and `recipient_email IS NOT NULL` (else `invalid`, field `recipientEmail`); not withdrawn and not started (else `not_available`); `sendDecision` (a `sent` plan inside the hour: `cooling_down` with `availableAt`; a live claim under 2 minutes old: `in_progress`); venue sends in 24 hours under `sendsPerDayLimit` (count of `plan_sent`, `plan_resent`, `plan_send_failed` events; else `rate_limited`); `readPlanCode(tx, plan)` and refuse `not_available` if redeemed or closed; then `UPDATE organisation_plans SET send_state = 'sending', send_claimed_at = ?, send_failure = NULL WHERE id = ? AND organisation_id = ?`. The transaction hands the address, the venue name and the code to the caller in memory only.
4. Outside any transaction: `context.email.send(venuePlanEmail({ venueName, link }))`, where `link = new URL("/redeem/" + encodeURIComponent(code), APP_ORIGIN).toString()`. No outside call ever runs inside a transaction.
5. Transaction 2 (settle), `WHERE id = ? AND organisation_id = ? AND send_state = 'sending' AND send_claimed_at = ?`: `sent` sets `send_state = 'sent'`, `sent_at = now` and writes `plan_sent` (mode first) or `plan_resent`; otherwise `send_state = 'failed'`, `send_failed_at = now`, `send_failure` and `plan_send_failed`.

If the process dies between 3 and 5 the row stays `sending`; after `sendClaimStaleMs` the views show it as not delivered and the claim can be taken again. The cooldown is one hour after a `sent` and none after a failure (`resendAvailableAtMs`, `model.ts:121-128`).

Correcting an address (`correctAddress`): capability `plans.issue`; transaction: re-prove, load, refuse unless `delivery = 'email'` and the plan is neither started nor withdrawn, `UPDATE ... SET recipient_email = ?, request_hash = NULL`, event `plan_address_corrected` with payload `{}`. Then the caller may send. Adding a date (`addWeddingDate`): same shape, only when `wedding_date IS NULL`, event `plan_date_added`. Neither says anything about the term.

### 5.4 Reveal the code or link to copy

`readHandover`. Capability `plans.handover`. `reconcileQuietly` for this plan, then one transaction: re-prove; load (`not_found`); withdrawn or started: `not_available`; count `plan_handover_read` events in the last hour for the venue against `handoverReadsPerHourLimit` (`rate_limited`); `readPlanCode(tx, plan)`, and `not_available` if redeemed or closed; append `plan_handover_read` (payload `{}`); return `{ code, link }`. The link is built as in 5.3. The result goes only to the calling client component, which shows text and a copy control; it is not rendered as an anchor, not put in a URL, not logged, not stored, and the event carries neither.

### 5.5 Reconcile started plans

`reconcileStartedPlans(database, { organisationId, planIds?, now })`.

1. Pick: with `planIds`, those plans; otherwise `SELECT id, issuance_id, licence_code_id FROM organisation_plans WHERE organisation_id = ? AND withdrawn_at IS NULL AND start_observed_at IS NULL AND (start_checked_at IS NULL OR start_checked_at < ?) ORDER BY start_checked_at IS NOT NULL, start_checked_at LIMIT 25` (served by `idx_organisation_plans_open`).
2. Read, outside any write transaction, grouped by issuance: `readManifest` once per issuance; per plan `readCode`; if `row.redeemed === 1`, then

```ts
// isolation-ok: one grant row by its exact bearer note, projecting only the start instant
const [grant] = await database.select({ startedAt: entitlements.startedAt }).from(entitlements)
  .where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + row.code)));
```

`startedOn = grant ? startedDay(seconds) : null` (null when the couple's account was erased before the console looked; the readback still says claimed (proof)). A manifest or code error for one issuance is caught, logged as one fixed line and skips only that issuance.
3. One transaction: for each started plan `UPDATE organisation_plans SET started_on = ?, start_observed_at = ?, start_checked_at = ? WHERE id = ? AND organisation_id = ? AND start_observed_at IS NULL AND withdrawn_at IS NULL RETURNING id`; for each row returned append `plan_redeemed` with actor `{ kind: "couple" }`, payload `{}`, `at: now`. For the rest `UPDATE organisation_plans SET start_checked_at = ? WHERE organisation_id = ? AND id IN (...)`.

It never reads `expires_at`, the erased receipt time, a user id or a project id. It runs whether or not console writes are allowed, because it records a fact and not a venue's act. It is a write during a page render: Next.js advises against side effects in rendering (`node_modules/next/dist/docs/01-app/02-guides/data-security.md:567-601`); this one is idempotent, converges, and has a precedent in `markVenueEntitlementReached` (`src/server/db/venue-welcome.ts:114-140`). `reconcileQuietly` awaits it inside try and a bare catch.

Cost per load: at most 25 plans, about three reads each, plus one write transaction; a plan is looked at no more than once in five minutes unless someone opens or acts on it.

### 5.6 Invite, cancel an invitation, accept an invitation

**Invite** (`inviteStaff`, capability `staff.manage`). Validate the address and role (`invalid`). Transaction: re-prove; refuse `already_member` if a member of this venue has that address (member rows joined to `users.email`, compared lower-cased); count `staff_invited` events in 24 hours (`rate_limited`); `DELETE FROM organisation_invitations WHERE organisation_id = ? AND email = ?` (this is the rotate); `createInvitationInTransaction` (secret `vs_` + `generateShareSecret()`, row with `token_hash = hashShareToken(<the 43 characters after the prefix>)`, `expires_at = now + 7 days`); event `staff_invited`, payload `{ role }`. After commit: if email is set up, send `venueStaffInviteEmail` with `new URL("/invite/" + secret, APP_ORIGIN)`; result `sent: true, linkToCopy: null`. If it is not set up or the send did not go: `sent: false, linkToCopy: <the link>`, shown once to the owner for handing over by hand (the practice at `settings.ts:623-629` (map)). The secret is in no log, no event and no later response.

**Cancel** (`cancelInvitation`, `staff.manage`). Transaction: re-prove; `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ? RETURNING role`; none: `not_found`; event `staff_invitation_cancelled`, payload `{ role }`.

**Accept** (`acceptVenueInvitationAction`). Not gated on a venue grant (the person has none yet); gated on steps 1 to 3 of 5.0. The action reads the Clerk user's verified primary address the way the project accept does (`settings.ts:788-805` (map)) and passes it in. Service: `isVenueInviteToken(token)` else `not_found`. Transaction: `SELECT ... FROM organisation_invitations WHERE token_hash = ?`; none: `not_found`; `expires_at <= now`: `expired`; verified address missing or not equal to `email`: `address_mismatch`; `SELECT organisation_id FROM organisation_members WHERE user_id = ?`: a row for this venue is `already_member` (and the invitation is deleted), a row for another venue is `already_in_a_venue`; `INSERT INTO organisation_members`; `DELETE FROM organisation_invitations WHERE id = ?`; event `staff_joined`, actor the new member, payload `{ role }`. After commit the action calls `getCurrentUser()` (provisions the personal workspace), `revalidatePath("/app", "layout")` and returns; the client goes to `/app/venue`. Accepting inserts no `workspace_members` row for any couple's project.

The GET of `/invite/<token>` only previews (`previewInvitation`); it never consumes the invitation.

### 5.7 Change a role, remove a person

Both need `staff.manage` and run in one transaction: re-prove; `SELECT id, user_id, role FROM organisation_members WHERE organisation_id = ?` (all members, read fresh inside the transaction); find the target by `id = memberRef` (`not_found` if absent); `wouldLeaveNoOwner(members, change)` (`model.ts:60-68` (summary)) gives `last_owner`.

- Change: no-op if the role is the same (ok, no event); `UPDATE organisation_members SET role = ? WHERE id = ? AND organisation_id = ?`; event `staff_role_changed`, payload `{ from, to }`.
- Remove: `DELETE FROM organisation_members WHERE id = ? AND organisation_id = ?`; event `staff_removed`, payload `{ role }`. The person loses access on their next request (4.2). An owner may remove themselves unless they are the last owner. Their past record entries then read "a former member" (ADR-009 line 68).

Because the member list is read and written inside one immediate transaction, two owners demoting each other at the same moment cannot both succeed.

`askForMorePlans` (`billing.manage`): transaction: re-prove; if a `more_plans_asked` event exists in the current allowance year, return its day (idempotent); else append one. There is no price, no checkout and no email. HQ sees `morePlansAskedOn` in `read_organisation` and raises the allowance with `set_terms`.

### 5.8 The HQ calls through venue-directory

Order of checks in `handleVenueDirectory`: enabled and valid auth (503), method and path, body size (413), content type, bounded read, signature and replay window (401), `parseDirectoryCommand` (400), then `executeVenueDirectory`. Raw errors, bodies and addresses are never logged or returned.

| Operation | Script | Event | What makes a replay inside the 5-minute window harmless |
|---|---|---|---|
| `provision` | Transaction: `SELECT` by `sponsor_id`. Found with the same `provision_hash`: return the readback. Found with another: `conflict`. Else insert the organisation (`id = newId("org")`, `environment` from the service, terms from the command, `joined_on = joinedOn ?? todayIn(now)`). | `venue_provisioned`, actor `hq`, payload `{ to: standing }`. | The hash. Provision carries no address and sends no email. |
| `set_terms` | Transaction: load by `sponsor_id` (`not_found`). `revision` greater than stored: replace `standing`, the three eligibility columns, `allowance`, `terms_revision`, `updated_at`. Equal and identical: return the readback. Equal and different, or lower: `conflict`. | `standing_changed` with `{ from, to }` when the standing changed; `terms_changed` with `{}` when the window or allowance changed. Actor `hq`. | The revision. |
| `invite_owner` | Only when the organisation has no owner member (`conflict` otherwise). Email not set up: `unavailable` and nothing is created. A pending owner invitation for the same address younger than `ownerInviteQuietMs`: return `{ invited: "pending" }` and send nothing. Else replace the pending owner invitation, create one with `by: { kind: "hq" }`, commit, then send the email. | `staff_invited`, actor `hq`, payload `{ role: "owner" }`. | The quiet period (10 minutes, longer than the window). |
| `read_organisation` | Read only: the row, the allowance year and its count (query e of 5.1), member counts by role, the state of the first owner invitation, the day of the last `more_plans_asked` in this year. | None. | It is a read. |
| `read_plans` | `reconcileQuietly` for the page's open plans, then a page of 100 by `(created_at, id)` after the cursor: `licence_code_id`, `issuance_id`, `created_at` as `issuedAt`, and state from the row (`withdrawn_at` gives `withdrawn`, `start_observed_at` gives `claimed`, else `available`). | With `reader: "operator"`: one `hq_view`, actor `hq`, id `hqViewEventId(sponsorId, signedTimestamp)`, written with `onConflictDoNothing`. With `reconcile`: none. | The derived event id. |

The directory never returns an invitation link or secret, a label, a date, an address, a code, a fingerprint, a user or a started day. HQ ends started plans by its own existing means; the directory has no verb for it. Once a venue is provisioned here, the Studio operator script is not used for it (proof: prove-studio-side.md); that is a rule for people, noted in section 12.

### 5.9 The HQ support view event

There is no HQ screen in the App. "HQ looked" is exactly a signed `read_plans` with `reader: "operator"`, and its one `hq_view` entry appears in the owner's record as "Signal support viewed the plan list" with the day and time. Studio's periodic sync uses `reader: "reconcile"` and writes nothing, so the record is not flooded.

---

## 6. What a venue receives

### 6.1 The rule

A venue response is built only by the functions in `src/server/venue-console/screens.ts` and the action results in section 5, and every one is assembled field by field into a type from `src/lib/venue-console/views.ts`. No row object, no `select()` without a projection and no spread of a row ever crosses into a view. `views.ts` exports one frozen key list per type; a builder that returns a key outside its list fails the test in 9.6, and so does any key that matches `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219` (summary)). The one named exemption is the value of `readHandover`, whose keys are exactly `code` and `link`.

### 6.2 The view models (`src/lib/venue-console/views.ts`)

These follow the contract in prove-screen-contract.md section 8, with the changes recorded in section 1.

```ts
export type VenueConsoleFrame = Readonly<{
  now: string; sample: boolean;
  venue: { name: string; slug: string; since: string };
  viewer: { name: string; initials: string; role: VenueRole };
  places: ReadonlyArray<"home" | "plans" | "insights" | "team" | "account">;
  standing: "pilot" | "active" | "payment_due" | "cancelled";
  issuing: { available: boolean; reason: null | "standing_closed" | "limit_reached" | "issuing_unavailable" | "switched_off" };
  email: { available: boolean };
  allowance: VenueAllowanceView | null;        // null for a viewer
  shelf: VenueShelfView | null;                // null for a viewer
}>;
export type VenueAllowanceView = Readonly<{ limit: number; given: number; left: number; yearStart: string; renewsOn: string; moreAsked: boolean }>;
export type VenueShelfView = Readonly<{ made: number; given: number; started: number; waiting: number; ready: number; sent: number; notDelivered: number; withdrawn: number }>;

export type VenuePlanLine = Readonly<{
  id: string; label: string; weddingDate: string | null; delivery: "email" | "code"; state: VenuePlanState;
  madeAt: string; startedOn: string | null; withdrawnAt: string | null; resendAvailableAt: string | null;
  runsUntilAtLeast: string | null; next: "fix_address" | "copy_link" | "send_again" | "none";
}>;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null; sentAt: string | null; failedAt: string | null; failure: null | "address_refused" | "not_sent";
  madeBy: string; withdrawnBy: string | null; sharedTimeline: null;
  canWithdraw: boolean; canResend: boolean; canEditDate: boolean; canFixAddress: boolean; canHandOver: boolean;
}>;
export type VenueTotalsView = Readonly<{
  completeThrough: string; incomplete: boolean; given: number;
  started: VenueTotal; waiting: VenueTotal; rateStarted: VenueRate; typicalDaysToStart: VenueTotal;
  emailed: number; handedOver: number;
}>;
export type VenueUseView =
  | Readonly<{ counted: false; why: "not_counted_yet" | "too_few_started" }>
  | Readonly<{ counted: true; countedFrom: string; countedThrough: string; weeks: ReadonlyArray<{ weekStarting: string; planning: boolean }> }>;
export type VenueInsightsView = Readonly<{ totals: VenueTotalsView; use: VenueUseView; addedDate: null }>;
export type VenueStaffLine = Readonly<{ memberRef: string; name: string; initials: string; role: VenueRole; email: string | null; joinedOn: string; isYou: boolean; isLastOwner: boolean; madeOwnerBy: string | null }>;
export type VenueInvitationLine = Readonly<{ invitationRef: string; email: string; role: VenueRole; sentOn: string; by: string; expiresOn: string }>;
export type VenueTeamView = Readonly<{ staff: ReadonlyArray<VenueStaffLine>; invitations: ReadonlyArray<VenueInvitationLine>; canManage: boolean; record: ReadonlyArray<VenueRecordEntry> | null }>;
export type VenueAccountView = Readonly<{ standing: VenueConsoleFrame["standing"]; since: string; allowance: VenueAllowanceView; owners: ReadonlyArray<string>; moreAskedOn: string | null; canAsk: boolean }>;
export type VenueRecordEntry = Readonly<{ at: string; dayOnly: boolean; actor: string; kind: VenueEventKind; text: string; planRef: string | null }>;

export const VENUE_VIEW_KEYS: Readonly<Record<"frame" | "allowance" | "shelf" | "planLine" | "planDetail" | "totals" | "use" | "insights" | "staff" | "invitation" | "team" | "account" | "record", readonly string[]>>;
export function recordText(kind: VenueEventKind, detail: Readonly<Record<string, string | number>>): string;
export function nextStepFor(input: { state: VenuePlanState; delivery: "email" | "code"; hasAddress: boolean; canResendNow: boolean }): VenuePlanLine["next"];
```

Loaders (`src/server/venue-console/screens.ts`), each of which proves the grant itself and returns `{ found: false }` for no venue or a role that may not see the screen:

```ts
type Found<T> = { found: false } | { found: true; frame: VenueConsoleFrame; view: T };
type LoadContext = VenueContext & { emailConfigured: boolean };
export async function loadHome(database: VenueDb, userId: string, context: LoadContext): Promise<Found<{ recent: VenuePlanLine[] | null; totals: VenueTotalsView }>>;
export async function loadPlans(database: VenueDb, userId: string, query: { page: number; filter: "all" | "waiting" | "started" | "withdrawn" | "attention" }, context: LoadContext): Promise<Found<{ lines: VenuePlanLine[]; page: number; pages: number }>>;
export async function loadPlan(database: VenueDb, userId: string, planId: string, context: LoadContext): Promise<Found<{ plan: VenuePlanDetail; record: VenueRecordEntry[] | null }>>;
export async function loadGive(database: VenueDb, userId: string, context: LoadContext): Promise<Found<{ maxPlans: number }>>;
export async function loadInsights(database: VenueDb, userId: string, context: LoadContext): Promise<Found<VenueInsightsView>>;
export async function loadTeam(database: VenueDb, userId: string, context: LoadContext): Promise<Found<VenueTeamView>>;
export async function loadAccount(database: VenueDb, userId: string, context: LoadContext): Promise<Found<VenueAccountView>>;
export async function venueEntryVisible(database: VenueReader, userId: string, env: Readonly<Record<string, string | undefined>>): Promise<boolean>; // entry.ts
```

Read cost for a venue with hundreds of plans. `loadPlans` runs: the membership read (1), the organisation row (1), the allowance count (1), the shelf (1 `GROUP BY` on a `CASE` over `withdrawn_at`, `start_observed_at`, `send_state`), the staff display for the viewer (1), the page of 50 plan rows by `idx_organisation_plans_list` (1) and a count for pages (1): 7 statements, the same for 10 plans or 1,000. The reconcile adds at most 1 pick, 25 x 3 reads and 3 writes, and nothing when no open plan is stale. No list read calls the store's `readback`.

### 6.3 Suppression, as code

`behaviourTotal` (`model.ts:253-256` (summary)) withholds a count under 3. `venueRate` (`model.ts:259-263` (summary), changed as below) withholds a rate when the base is under 5 or the numerator is under 3. Added to `views.ts`:

```ts
export function venueRate(numerator: number, base: number): VenueRate {          // in model.ts, replacing the current body
  if (base < WITHHOLD_RATE_UNDER || numerator < WITHHOLD_BEHAVIOUR_UNDER) return { withheld: true };
  return { withheld: false, value: numerator / base };
}
/** Two figures that sum to a figure the venue already knows are withheld together, or one gives away the other. */
export function pairedTotals(a: number, b: number): readonly [VenueTotal, VenueTotal] {
  const left = behaviourTotal(a), right = behaviourTotal(b);
  return left.withheld || right.withheld ? [{ withheld: true }, { withheld: true }] : [left, right];
}
/** A median is a statement about people: it needs five of them. */
export function typicalDays(days: ReadonlyArray<number>): VenueTotal {
  if (days.length < WITHHOLD_RATE_UNDER) return { withheld: true };
  const sorted = [...days].sort((x, y) => x - y);
  return { withheld: false, value: sorted[Math.floor(sorted.length / 2)] };
}
/** A use mark is a yes or no about at least three couples, never a number. */
export function useMark(couples: number): boolean { return couples >= WITHHOLD_BEHAVIOUR_UNDER; }
```

(The exact field names of `VenueTotal` and `VenueRate` are at `model.ts:238-241` (summary) and were not reopened; use them as they are.)

Applied as: `given`, `emailed`, `handedOver` are the venue's own acts and are exact. `[started, waiting] = pairedTotals(startedCount, waitingCount)`. `rateStarted = venueRate(startedCount, notWithdrawnCount)` over all time. `typicalDaysToStart = typicalDays(calendarDaysBetween(given_on, started_on) for plans with a started day)`. The shelf and the allowance (frame) are not sent to a viewer at all, because exact started and waiting counts on the shelf would undo the suppression for the one role that sees only totals. Owners and coordinators already see every plan's state, so their shelf is exact. Founder question 6 (withhold a total when the remainder is under three) is not built.

Use (`use.ts`): `export async function readUse(reader: VenueReader, input: { organisationId: string; now: number; enabled: boolean; startedCount: number }): Promise<VenueUseView>`. `enabled` is `VENUE_POLICY.showUseMarks && env.SPONSOR_USAGE_EVENTS === "1"`, and `showUseMarks` is `false` in the policy module (add it to `VENUE_POLICY`), because a real venue must not see use marks before a couple-facing notice and control exist (founder matter; proof: prove-use-source.md). Not enabled: `{ counted: false, why: "not_counted_yet" }`. Fewer than five started plans: `too_few_started`. Otherwise the query of prove-use-source.md (events to grants to codes to `organisation_plans` on the unique `licence_code_id`, `p.organisation_id = ?`, the recipient's opt-out rechecked, closed Dublin weeks only, clamped to now minus 35 days) returning only `(week, couples)`, turned into `planning: useMark(couples)` on the server.

### 6.4 Where every per-couple field comes from

| Field | Source | Never from |
|---|---|---|
| `id` | `organisation_plans.id` | `licence_code_id`, any code |
| `label`, `weddingDate` | `organisation_plans.label`, `.wedding_date`: what the venue typed | the couple's project |
| `delivery` | `organisation_plans.delivery` | |
| `recipientEmail` | `organisation_plans.recipient_email`: what the venue typed, or null after removal | `users.email`, the redeeming account |
| `state` | `deriveVenuePlanState` (`model.ts:100-106`) with capacity from `withdrawn_at` / `start_observed_at` on the row, and send from `send_state` (a `sending` claim older than 2 minutes, or `failed`, is `failed`; a fresh `sending` is `none`) | `comp_codes`, `entitlements` at read time |
| `madeAt`, `sentAt`, `failedAt`, `withdrawnAt` | `created_at`, `sent_at`, `send_failed_at`, `withdrawn_at` | |
| `failure` | `send_failure` | the provider's text |
| `startedOn` | `started_on` (UTC day; written by the reconcile from `entitlements.started_at`) | `expires_at`, any last-active time |
| `runsUntilAtLeast` | `runsUntilAtLeast(started_on)`: plus 548 days | a wedding date; nothing says "three months after the day" |
| `resendAvailableAt` | `resendAvailableAtMs` on `sent_at` | |
| `madeBy`, `withdrawnBy` | the actor of the plan's `plan_issued` / `plan_withdrawn` event, resolved through `readStaffDisplay` for current members, else "a former member" | a user id |
| `sharedTimeline` | always `null` | the couple's timeline (no consent model; not wired) |
| `next`, `can*` | `nextStepFor`, `canWithdrawPlan` (`model.ts:109-111`), `venueRoleCan`, `sendDecision` | |

Nothing per couple comes from tasks, notes, guests, budgets, files, chat, collaborators, the redeeming account, last-active times or activity. The console imports none of those tables (9.9).

### 6.5 Export

There is no venue export in v1 (no CSV, no download). If one is added later it must be produced from `VenuePlanLine` objects, so the same allowlist test covers it. The personal account export gains a `venueStaff` block (section 8).

### 6.6 The activity record

`record.ts`: `export async function readRecord(reader: VenueReader, input: { organisationId: string; planId?: string; before?: number; limit: number }): Promise<VenueRecordEntry[]>`. Owners only (`record.view`). It selects `id, plan_id, kind, actor_kind, actor_user_id, payload, created_at` by `idx_organisation_events_record` (or `_plan`), newest first, 50 a page.

- `actor`: for `member`, the display name of a current member; "a former member" when `actor_user_id` is null or no longer a member; "Signal" for `hq`; "the couple" for `couple`; "Signal" for `system`.
- `text`: `recordText(kind, safeVenueEventPayload(kind, JSON.parse(payload)))`. The payload is filtered again on the way out.
- `plan_redeemed`: `dayOnly: true` and `at` is the plan's `started_on` (or the day of observation when that is null). The time the console learned of it is never shown.
- `planRef`: the plan id. No label, address or code is in any entry.
- An entry whose kind is not in `VENUE_EVENT_KINDS` is skipped, not shown raw.

---

## 7. Routes and actions

Read before writing this section: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/not-found.md`, `.../04-functions/forbidden.md`, `.../03-file-conventions/not-found.md`, `.../02-guides/server-actions.md`, `.../02-guides/data-security.md`, and through the maps `page.md`, `layout.md`, `loading.md`, `error.md`, `route.md`, `version-16.md`.

### 7.1 The tree

```
src/app/app/venue/
  page.tsx                 Home
  loading.tsx              the console's own loader (server component, no data)
  error.tsx                "use client"; props { error, retry, reset }
  not-found.tsx            the console's own "nothing here"
  plans/page.tsx           the plan list        ?page=&show=
  plans/new/page.tsx       give one plan or a batch
  plans/[plan]/page.tsx    one plan
  insights/page.tsx
  team/page.tsx            owners
  account/page.tsx         owners
src/app/invite/[token]/page.tsx         (edit) dispatch venue tokens to the venue preview
src/app/invite/[token]/venue-invitation.tsx   (new) the venue invitation preview and accept island
src/app/api/internal/venue-directory/route.ts
```

- No `layout.tsx` in the segment. A layout does not re-render on navigation and cannot see the role or `searchParams`, and a data-reading layout hides the loading fallback (`layout.md:178-180,316-327`, `loading.md:88-93` (map)). Each page renders the shared frame component with the frame it loaded. `src/app/app/layout.tsx` is not touched ("one tree, always", `layout.tsx:92-110` (map)).
- `loading.tsx`, `error.tsx` and `not-found.tsx` at the segment root cover every page beneath. Without them the console would show the Tasks loader and "Back to board" (`src/app/app/loading.tsx`, `error.tsx` (map)). `error.tsx` accepts both callbacks and calls `(retry ?? reset)?.()` as `src/app/app/wedding/guests/error.tsx:12-20,34` does (map).
- Every page, `loading`, `error` and `not-found` renders `<main id="app-main-content" tabIndex={-1}>` itself; the shell does not supply it for this path (`src/components/app/product-workspace-shell.tsx:8-18,40-42` (map)).
- `forbidden()` is not used: it needs the experimental `authInterrupts` flag (`forbidden.md`), which this repository does not set. "May not see" is `notFound()`.

### 7.2 A page, exactly

```ts
export const dynamic = "force-dynamic";                       // valid: cacheComponents is off (map)
export const metadata = { title: "Plans · Signal Studio" };

export default async function VenuePlansPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  if (!resolveVenueConsoleGate().entryVisible) notFound();    // synchronous, before any await
  await requireAppAccessTasks();                              // src/server/app-access.ts:35 (map); never requireAppAccess
  const query = (await searchParams) ?? {};
  if (isDemoMode()) {
    const screen = reviewScreen("plans", reviewStateFrom(query.state));
    return <VenuePlans frame={screen.frame} view={screen.view} sample />;
  }
  const { db } = await import("@/server/db");
  const { getCurrentUserOrNull } = await import("@/server/auth");
  const { loadPlans } = await import("@/server/venue-console/screens");
  const userId = await getCurrentUserOrNull();
  if (!userId) notFound();
  const result = await loadPlans(db, userId, parsePlansQuery(query), { now: Date.now(), env: process.env, emailConfigured: (await import("@/server/email")).emailConfigured });
  if (!result.found) notFound();
  return <VenuePlans frame={result.frame} view={result.view} sample={false} />;
}
```

- `params` and `searchParams` are Promises and are awaited (`dynamic-routes.md:24-26`; `page.md:36-71` (map)). `plans/[plan]/page.tsx` takes `{ params }: { params: Promise<{ plan: string }> }`; a `plan` that does not match `/^op-[a-f0-9]{32}$/` is `notFound()` before any read.
- The database, auth and loader modules are imported dynamically inside the non-review branch, so review mode never evaluates the database singleton. 9.9 pins that no file under `src/app/app/venue` has a static import of `@/server/db`, `@/server/auth` or `@/server/venue-console/`.
- With a `loading.tsx` in the segment a `notFound()` after the first `await` is a 200 with the not-found UI and a `noindex` tag, not a 404 status (`not-found.md`: "200 HTTP status code for streamed responses"; `loading.md:101-118` (map)). The flag check is before any await so that flag-off can be a real 404; that this yields a 404 status in this build was not run and is not verified. `/app` is signed-in and not indexed either way.
- Sign-in return: add `/app/venue`, `/app/venue/plans`, `/app/venue/plans/new`, `/app/venue/insights`, `/app/venue/team`, `/app/venue/account` to `STATIC_APP_PATHS` (`src/lib/auth/app-return.ts:8-14`). A plan page is not resumable and falls back to the default.
- Path constants: `VENUE_APP_PATH = "/app/venue"` and helpers in `src/lib/product-urls.ts`, beside `AUTOMATIONS_APP_PATH` (`:172-177`). `docs/SUITE_URL_AND_NAMING_CONTRACT.md` needs its line for the new destination (map).

### 7.3 Server actions, and the one route handler

Console writes and the reveal are **server actions** (`src/server/actions/venue-plans.ts`, `venue-team.ts`): they are session-bound, return typed values, are POST only with an Origin check, and are dispatched one at a time per client (`server-actions.md:26-28,78`; `data-security.md:544-550`). They are public endpoints: "treat Server Actions as reachable via direct POST requests and verify authentication and authorization inside each" (`data-security.md:291`, `:339`), which is steps 1 to 3 of 5.0 plus the re-proof in every transaction. No action is defined inline in a component, so no closure is serialised to the client. No action calls `redirect`; each returns a result and the client island navigates.

The directory is a **route handler** because its caller is a service with a signature and no session.

There is no GET that reveals, sends, withdraws or accepts.

### 7.4 The shell entry

A server-decided prop, the `messagesEnabled` pattern (`src/components/shell/app-sidebar.tsx:184-198,608,686-716`; decided in `src/components/app/conversation-navigation-runtime.tsx:14-25` (proof)): `venueEntry = isDemoMode() ? resolveVenueConsoleGate().entryVisible : await venueEntryVisible(db, userId, process.env)`, where `venueEntryVisible` is `entryVisible && one indexed read of organisation_members by user_id`. The row, the breadcrumb destination (`src/components/shell/shell-nav.ts`, the `WEDDING_DESTINATIONS` pattern at `:202-206` (proof)) and the palette entry all hang off that one prop. Pinned lists and icons in `shell-nav.test.ts` are updated in the same package.

### 7.5 Review mode: every screen without a database

`src/lib/venue-console/review-fixture.ts` gains:

```ts
export const REVIEW_SCREENS = ["home", "plans", "give", "given", "plan", "insights", "team", "account"] as const;
export function reviewStateFrom(value: string | string[] | undefined): ReviewState;        // validates against REVIEW_STATES, default "resting"
export function reviewScreen<K extends (typeof REVIEW_SCREENS)[number]>(screen: K, state: ReviewState, planId?: string): { frame: VenueConsoleFrame; view: ReviewViews[K] };
```

built from the same invented venue (Glenmara House) and the eleven invented plans already there, mapped into the section 6 types. `REVIEW_STATES` (`:138-140` (summary)) grows from eight to cover the sixteen lab states (adds `started`, `limit-reached`, `not-counted`, `send-failed`, `withdrawn`, `empty-team`, `more-asked`, `loading`). The state is chosen by `?state=<name>`, read only inside the `isDemoMode()` branch. In review mode every action returns `preview` (5.0 step 1) and the client keeps its change on screen only, as the guest list does (`src/app/app/wedding/guests/page.tsx:43` (map)). `reviewPlanHandover` (`:184-187` (summary)) keeps returning an invented code; it must build its link with `APP_ORIGIN` rather than the literal host.

Review mode and the flag: `isVenueConsoleEnabled` defaults to off under `NODE_ENV=production` (`flags.ts:35-39`), which includes `next build && next start` in the browser matrix. The review build must set `VENUE_CONSOLE_ENABLED=true` in `experience/playwright.config.ts`'s env block for the console specs (map: ui-shell.md risk 3); production keeps it unset.

### 7.6 The flags and how each failure degrades

| Condition | Entry | Pages | Give and withdraw | Send | Reveal, team, dates | Redemption and issued plans |
|---|---|---|---|---|---|---|
| `VENUE_CONSOLE_ENABLED` off | hidden | `notFound()` | `switched_off` | `switched_off` | `switched_off` | unaffected: none of that code reads the flag (`flags.test.ts:47-66`) |
| `VENUE_ISSUANCE_ENABLED` off or no environment | shown | render; frame says `issuing_unavailable` | `issuing_unavailable` | works | work | unaffected |
| Venue environment differs from the running one | shown | render; `issuing_unavailable`; one error line | `issuing_unavailable` | works | work | unaffected |
| Eligibility window closed | shown | render; `issuing_unavailable`; one error line | give refused, withdraw works | works | work | unaffected |
| Standing `cancelled` | shown | render; `standing_closed` | give refused, withdraw works | works | work | unaffected |
| Allowance used | shown | render; `limit_reached` with the way to ask | give refused with `left`, withdraw works | works | work | unaffected |
| Email not set up | shown | render; `email.available: false` | give by code works; give by email `email_not_set_up` | `email_not_set_up` | work; staff invite returns the link to copy | unaffected |
| Database busy past five retries | shown | error boundary on reads | `unavailable`, nothing written | `unavailable` or the claim goes stale | `unavailable` | unaffected |
| Reconcile fails | shown | render; totals say `incomplete` | work (the store is the authority) | works | work | unaffected |
| `VENUE_DIRECTORY_ENABLED` off or bad secret | no effect | no effect | no effect | no effect | no effect | unaffected; HQ gets 503 |
| Use capture off | no effect | Insights says "not counted yet" | | | | unaffected |

---

## 8. Erasure and export changes

Sources: prove-erasure-scope.md, checked against the files where a line is given without "(proof)".

### 8.1 Account erasure: `src/server/account-erasure.ts`

1. Add `organisationEvents`, `organisationInvitations`, `organisationMembers` to the schema import block (lines 5 to 37 (proof)).
2. In the final atomic `database.batch([...])` of `eraseAccountData`, insert three statements immediately after the `workspaceMembers` delete (`:1071-1073`) and before `database.delete(meta)` (`:1074`) and `database.delete(users)` (`:1075`):

```ts
database.update(organisationEvents).set({ actorUserId: null }).where(eq(organisationEvents.actorUserId, userId)),
database.update(organisationInvitations).set({ invitedByUserId: null }).where(eq(organisationInvitations.invitedByUserId, userId)),
database.delete(organisationMembers).where(eq(organisationMembers.userId, userId)),
```

3. Not gated on `VENUE_CONSOLE_ENABLED`: erasure works with the console off. No event is written in the batch. No helper is imported from the console (`composition.test.cjs:7` requires this file without `server-only` hooks (proof)).
4. Effects: the person's membership goes; their record entries stay and read "a former member"; invitations they sent stay valid with no inviter. If they were the only owner the venue has none, and HQ uses `invite_owner`. `actor_kind` stays `member` with a null id, which the CHECK allows.
5. The file is hash-pinned at `experience/critical-fixtures.json:3247` (proof).

### 8.2 Couple erasure and project deletion

No change. A couple is not in any of the five tables: `organisation_plans` holds what the venue typed and a UTC day. No edit to `src/server/projects/project-deletion-rows.ts` or `src/server/venue-issuance/erasure.ts`. After a couple's account is erased the plan still shows as started (the readback still says claimed), with the day the console had already recorded, or no day if it had not looked yet. The typed address is the venue's record and is handled by 8.4, not by the couple's erasure; that is a point for the founder (section 12).

### 8.3 Account export: `src/server/account-export.ts`

In `exportAccountData` (`:207`), which already has `const userId = user.id` (`:218`; keep that variable name, the tenant gate looks for it), add three queries to the existing `Promise.all` (`:337-425` (proof)) and one block to `footprintElsewhere` (`:471`):

```ts
venueStaff: {
  memberships: [{ organisationId, organisationName, role, joinedAt }],     // organisation_members joined to organisations, where user_id = userId
  invitationsSent: [{ organisationId, role, sentAt, expiresAt }],          // organisation_invitations where invited_by_user_id = userId; no address, no hash
  recordEntries: [{ organisationId, kind, at, detail }],                   // organisation_events where actor_user_id = userId; detail = safeVenueEventPayload(kind, payload)
},
```

Explicit projections only. It exports what the person did as staff; it exports no plan label, no couple address and no code. Hash-pinned (list in prove-critic-followups.md).

### 8.4 Address removal

`retention.ts` `removeDueAddresses(database, now)`: one transaction, `UPDATE organisation_plans SET recipient_email = NULL, request_hash = NULL WHERE recipient_email IS NOT NULL AND ((start_observed_at IS NOT NULL AND start_observed_at < ?) OR (withdrawn_at IS NOT NULL AND withdrawn_at < ?))` with `now - addressRetentionDays`. `removeExpiredInvitations`: `DELETE FROM organisation_invitations WHERE expires_at < ?` with `now - invitationRetentionDays`. Both carry an `isolation-ok` waiver naming them as cross-venue maintenance. Neither is scheduled, imported by a route, or added to `vercel.json`.

### 8.5 Tenant-scope rules: `src/server/tenant-scope-rules.mjs`

1. Add `"organisationId"`, `"organisation_id"` to `STRONG_SCOPE_TOKENS` (`:89-95`).
2. Add a fourth surface after the timeline entry (which ends at `:254`):

```js
{ id: "organisations", schema: "src/server/db/schema.ts", roots: ["src/server", "src/app"], tenantColumns: ["organisation_id"],
  tables: ["organisations", "organisationMembers", "organisationInvitations", "organisationPlans", "organisationEvents"], globalTables: {}, weakTokens: [] },
```

3. Change the weak-token loop (`:354`) to `for (const token of surface.weakTokens ?? WEAK_SCOPE_TOKENS) {`, so an `id`-only filter on an organisation table is not accepted as scope.

Waivers this design needs, each `// isolation-ok: <reason>`: the membership read (4.1), the grant read in the reconcile (5.5), the invitation lookup by `token_hash` (5.6), the organisation lookup by `sponsor_id` in the directory, the three erasure statements, the two retention statements, the `users` display read.

---

## 9. Tests

Harness facts (map: audit-tests.md 4): `node:test`; `freshFileDb()` (`src/server/db/memory-test-db.ts:75`) for anything transactional, with `try { ... } finally { f.cleanup(); }`; foreign keys are off in fixtures, so no test may rely on a foreign key; rollback is proven with a trigger (`store.test.ts:78-86`), concurrency with a second connection in WAL mode (`store.test.ts:115-137`); a test file runs only if a stage names it. Single file: `node --import tsx --import ./src/test/register-server-only.mjs --test <file>`.

### 9.1 `scripts/db/venue-console-migration.test.mjs` (new; added to `db:contract`, `package.json:49`)

Modelled on `scripts/db/project-drive-subfolders-migration.test.mjs`.
- "0048 rehearses from the prior head on a populated database": migrate to ordinal 47, insert a user, a workspace, a comp code and a grant, then migrate to 48; `applied` equals `['0048_venue_console']`; the seeded rows are unchanged.
- "every receipt proof passes with rows in all five tables" (seed one organisation, member, invitation, plan, event; run `status`).
- "replay applies nothing".
- "CHECKs refuse": a bad role, a bad standing, a 63-character hash, a plan both withdrawn and started, a started day without its mark, a `code` plan with an address, a second `plan_redeemed` for one plan, an event with `actor_kind='hq'` and a user id, a payload over 512 bytes.
- "no table references users, nothing cascades" (`pragma_foreign_key_list`).
- "integrity and foreign keys are clean".

### 9.2 `src/server/venue-issuance/once.test.ts` (new; added to `test:venue-issuance`, `package.json:79`)

- "the single-attempt function inside an outer transaction commits with it".
- "an outer rollback after a successful issue leaves no code and no receipt" (trigger on a scratch table).
- "the retrying wrapper returns what it returned before" (same readback as `store.test.ts` expects).
- "the store source does not name the console" (reads `store.ts`).

### 9.3 Pure tests (added to `test:venue-console`, `package.json:80`)

- `src/lib/venue-console/policy.test.ts`: allowance year on the anniversary, the day before, a 29 February anchor; withdrawn returns, started counts; `givingBlock` order; `payment_due` gives, `cancelled` does not; `startedDay` is the UTC day at 23:30 and 00:30 Irish time; `runsUntilAtLeast` is plus 548; days left clamp at zero; cooldown after sent, none after failed; a stale claim may be retaken; "each founder question is one constant or one function" (asserts the exported names exist, so a rename is noticed).
- `src/lib/venue-console/views.test.ts`: every key list is free of `VENUE_FORBIDDEN_KEY_PATTERN`; `pairedTotals` withholds both; `venueRate` withholds on a small numerator and on a small base; `typicalDays` needs five; `recordText` covers every kind and contains no digit run longer than four and no "@".
- `src/lib/venue-console/model.test.ts` (extend): the seven new kinds and their payload keys; `sharedTimeline` is null.
- `src/lib/venue-console/review-fixture.test.ts` (extend): every screen renders for every state; every review view passes the key lists; no review string promises a term or a price; the redeemed entry is day-only.
- `src/lib/venue-console/flags.test.ts` (extend the scan list at `:50-60`): add `app/redeem/[code]/page.tsx`, `server/account-erasure.ts`, `server/projects/project-deletion-rows.ts`.

### 9.4 `src/server/venue-console/*.test.ts` (new stage `test:venue-console:server`, `--test-concurrency=1`)

- `authorization.test.ts`: no row is `not_found`; one row is a grant; two rows refuse; `denialFor` for every role and action; a re-proof inside a transaction sees a removal committed just before it.
- `events.test.ts`: an unknown kind throws before the insert; a payload with an address, a code-shaped value or an unknown key is stored without them; a second `plan_redeemed` for a plan and a second `hq_view` with the same id write nothing; one INSERT for an array.
- `tenant-isolation.test.ts`: two venues A and B, each with plans, members, invitations and events. For every service and every loader, B's owner with A's plan id, member ref and invitation ref gets `not_found` (or `found: false`) and A's rows are byte-identical afterwards; the result for a foreign id equals the result for a random id; a person in no venue gets `not_found` everywhere; `more_than_one_venue` refuses.
- `roles.test.ts`: the full matrix of three roles by every action and loader against `denialFor`; a viewer's frame has `allowance: null` and `shelf: null`; a coordinator gets no record; a non-owner sees `active` for `payment_due`.
- `last-owner.test.ts`: demote, remove and self-remove the only owner refuse; with two owners one may go; two connections demoting each other leave one owner.
- `give.test.ts`: one plan; 25 plans; 26 refuses; "an identical retry returns the same plans and mints nothing" (row counts in `comp_codes`, `meta`, `organisation_plans`, `organisation_events` unchanged); "the same key with other content refuses"; "two connections with the same key mint once"; "a retry whose lookup is bypassed is stopped by the store" (call `issueInTransaction` twice with fresh codes and expect a throw and no new rows); limit reached at 80 with `left`; a withdrawn plan returns to the allowance; a started plan does not; rate limit; closed window; environment mismatch; `cancelled` refuses and `payment_due` gives.
- `atomic.test.ts`: for each of `organisation_plans INSERT`, `organisation_events INSERT`, `comp_codes INSERT`, `meta INSERT`: a rejecting trigger, then zero rows in all four tables, then drop the trigger and the identical retry succeeds. The same for withdraw (`organisation_plans UPDATE`, `organisation_events INSERT`, `meta INSERT`). "busy is retried and then succeeds" with a second connection holding a write lock briefly.
- `withdraw.test.ts`: withdraw twice is one event; a started plan refuses with `already_started` and gains its started mark; withdraw works under `cancelled`.
- `send.test.ts`: a captured port; sent, refused, not configured; cooldown; a stale claim; a crash between claim and settle (skip the settle) then resend; the message body never contains the label and has the link after character 120; the address is in no event; a replayed give sends only the unsent.
- `handover.test.ts`: returns the code and an App `/redeem/` link; writes `plan_handover_read`; refuses for a started or withdrawn plan; rate limit; the code is in no event payload and no log line (console capture as `operational-log.test.ts` does).
- `reconcile.test.ts`: a redeemed plan gets the UTC day, the mark and exactly one `plan_redeemed`; running it twice writes nothing more; two connections write one event; an erased grant gives a mark and a null day; a broken manifest skips only its issuance; the pick honours the five-minute window and the 25 limit; `reconcileQuietly` never throws.
- `invitations.test.ts`: only the hash is stored; inviting again rotates; expiry; the address rule (mismatch, unverified, case); accept deletes the row and writes `staff_joined`; `already_in_a_venue`; accept inserts no `workspace_members` row; cancel; the secret appears in no row, event or log.
- `payload-allowlist.test.ts`: seed a venue whose couples have projects, tasks, notes, guests, files and chat with sentinel strings, and sentinel user ids, Clerk ids, licence code ids, codes and fingerprints; `collectKeys` (`model.ts:222-231` (summary)) over every loader result and every action result finds no forbidden key (the handover value is the single named exemption); `JSON.stringify` of each contains no sentinel; every key is in its `VENUE_VIEW_KEYS` list.
- `suppression.test.ts`: with 2 started the viewer's totals are withheld and paired; with 4 of 4 the rate is withheld; the median needs five; use is "not counted yet" when off and marks only when on.
- `erasure.test.ts`: a column inventory (every text column of the five tables is classified as tenant key, staff person, venue-typed, or neither, and a new column fails the test until classified); after `eraseAccountData` no row in the five tables holds the user id; the events survive with a null actor.
- `retention.test.ts`: addresses and hashes go 30 days after start or withdrawal and not before; expired invitations go; nothing schedules either (source scan of `vercel.json` and `src/app/api`).
- `read-cost.test.ts`: a venue with 400 plans; wrap `client.execute` to count; `loadPlans` with nothing stale runs at most 8 statements; with everything stale at most 8 + 1 + 75 + 28; the count is the same at 40 plans.
- `flag-off.test.ts` (9.8) and `structure.test.ts` (9.9).

### 9.5 Directory tests (new stage `test:venue-directory`)

- `src/lib/venue-directory/service-auth.test.ts`: signature round trip; a 5-minute-old request refuses; the issuance signer's signature refuses here and this signer's refuses there (purpose separation); a secret equal to `VENUE_ISSUANCE_SECRET` makes the service invalid.
- `src/lib/venue-directory/protocol.test.ts`: extra keys refuse; patterns; `provisionHash` is stable under key order.
- `src/server/venue-directory/store.test.ts`: provision twice is one row and one event; a different provision is `conflict`; `set_terms` higher applies, equal and same is a no-op, equal and different and lower are `conflict`; `invite_owner` only without an owner, quiet period, no email means nothing created; `read_plans` operator writes one `hq_view` per signed timestamp and reconcile writes none; no readback contains a forbidden key or a sentinel.
- `src/server/venue-directory/handler.test.ts`: 503 off, 401 unsigned, 413 large, 400 malformed, 404 unknown sponsor, 409 conflict; the handler source has no session import.
- "the issuance switch helper agrees with the real route" (behavioural: the real issuance route returns 503 when the helper says off and 401 when it says on; precedent `src/server/venue-issuance/composition.test.cjs:42-50` (proof)).

### 9.6 Existing files that gain cases (already registered)

- `src/server/account-erasure.test.ts`: seed a membership, an invitation sent and events; residual scan finds nothing; a sole-owner erasure leaves the venue ownerless and readable.
- `src/server/account-export.test.ts`: the `venueStaff` block; no label, address or code in it.
- `src/server/tenant-scope-rules.test.mjs`: the fourth surface; an `id`-only filter on `organisationPlans` is flagged; `organisationId` is accepted.
- `src/server/venue-never-a-collaborator.test.ts`: no console file inserts `workspaceMembers`; the invite page still carries none of its forbidden words (`:267-290`).
- `src/server/tasks-security-regression.test.mjs`: `assertDemoGuardBefore` for every action in the two files.

### 9.7 Use boundary

`src/server/venue-console/use-boundary.test.mjs` in the partner-stats idiom (`src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs:34-129,151-164` (proof)): `use.ts` names exactly the tables it may, selects only the week and the count, contains `organisation_id = ` in its SQL, and no other console file mentions `sponsored_use_intents`.

### 9.8 Flag off

`flag-off.test.ts`: with `{ VENUE_CONSOLE_ENABLED: "false" }` every writing service returns `switched_off` and the database is byte-identical; with it off, a plan given earlier still redeems through `claimCompEntitlement` and `executeVenueIssuance` still reads and withdraws it (the flag breaks nothing issued); `venueEntryVisible` is false; with `VENUE_ISSUANCE_ENABLED` unset give and withdraw return `issuing_unavailable` while send, reveal and team still work.

### 9.9 Structural pins: `src/server/venue-console/structure.test.ts`

Source inspection, comments not stripped:
- each file's project imports are a subset of its "may import" list in section 3;
- "the console never imports the request signer": no non-test file under `src` except the two `service-auth.ts` files contains `signIssuanceRequest` or `signDirectoryRequest`;
- only `handler.ts` and `manifest.ts` import `@/server/venue-issuance/store`;
- only `events.ts` contains `.insert(organisationEvents`; nothing but `account-erasure.ts` contains `.update(organisationEvents`; nothing contains `.delete(organisationEvents`;
- only `reconcile.ts` assigns `startedOn`, `startObservedAt` or `startCheckedAt`;
- no file under `src/server/venue-console`, `src/server/venue-directory` or `src/app/app/venue` imports tasks, notes, guests, budgets, files, chat or collaborator tables, `readCanonicalVenueClaim`, or anything under `src/modules`;
- no console file contains `console.` or `safeError(`; none reads `VENUE_ISSUANCE_SECRET`;
- no file under `src/app/app/venue` statically imports `@/server/db`, `@/server/auth` or `@/server/venue-console/`; each page contains `resolveVenueConsoleGate().entryVisible` before its first `await` and `requireAppAccessTasks()`; none contains `requireAppAccess(`;
- each action begins with the demo guard, then the gate, then identity, in that order;
- `vercel.json` has no path under `venue`.

### 9.10 Registration (one owner, section 11)

`package.json`: append the two new files to `db:contract` (`:49`) and `test:venue-issuance` (`:79`); append `policy.test.ts`, `views.test.ts` to `test:venue-console` (`:80`); add

```json
"test:venue-console:server": "node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/authorization.test.ts src/server/venue-console/events.test.ts src/server/venue-console/tenant-isolation.test.ts src/server/venue-console/roles.test.ts src/server/venue-console/last-owner.test.ts src/server/venue-console/give.test.ts src/server/venue-console/atomic.test.ts src/server/venue-console/withdraw.test.ts src/server/venue-console/send.test.ts src/server/venue-console/handover.test.ts src/server/venue-console/reconcile.test.ts src/server/venue-console/invitations.test.ts src/server/venue-console/payload-allowlist.test.ts src/server/venue-console/suppression.test.ts src/server/venue-console/erasure.test.ts src/server/venue-console/retention.test.ts src/server/venue-console/read-cost.test.ts src/server/venue-console/flag-off.test.ts src/server/venue-console/structure.test.ts",
"test:venue-directory": "node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-directory/service-auth.test.ts src/lib/venue-directory/protocol.test.ts src/server/venue-directory/store.test.ts src/server/venue-directory/handler.test.ts",
"test:venue-console:rehearsal": "node scripts/venue-console/run-rehearsal.mjs"
```

`scripts/app-test-stages.json`: three stages after `["pnpm","test:venue-console"]` (`:340-343`): `["pnpm","test:venue-console:server"]`, `["pnpm","test:venue-directory"]`, `["pnpm","test:venue-console:rehearsal"]`; and `src/server/venue-console/use-boundary.test.mjs` appended to the structural `.mjs` stage (`:67-76` (map)). A last case in `structure.test.ts` reads both files and fails if any `*.test.*` file under the console and directory folders is not named by a script, which closes the "unregistered tests do not run" trap for this work.

CI time. Each `freshFileDb()` replays 35 migration files; the cost per call has not been measured (map). This design adds roughly 150 database fixtures. Measure on the first green run and record it in the pull request. If the three stages add more than about two minutes to `pnpm test`, share one fixture per file for the read-only suites (`roles`, `payload-allowlist`, `suppression`, `read-cost`), which do not need isolation between cases. `pnpm db:contract` gains one in-memory rehearsal, the same size as the 0046 one.

---

## 10. The scripted rehearsal

Files: `scripts/venue-console/run-rehearsal.mjs` (the runner, modelled on `scripts/sponsored-use/run-venue-rehearsal.mjs:11-13` (proof)) and `scripts/venue-console/rehearsal.ts` (the walk). Command: `pnpm test:venue-console:rehearsal`.

The runner starts the walk in a child process with a scrubbed environment: no Resend key, no database URL, no existing secret. It generates its own directory secret for the run, sets `VENUE_ISSUANCE_ENVIRONMENT=internal_test`, and refuses to start if `NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV` is `production` or if any database variable in its own environment is not a `file:` URL. Databases are temporary files (`withTempDatabaseDir`, `scripts/db/test-temp-database.mjs:89` (map)). There is no network call: the directory is exercised by calling `handleVenueDirectory` with a real signed `Request`; email goes to a capturing port; the clock is injected. Venues and couples are invented (Glenmara House, Second House). The output is a JSON summary of counts and timings with no code, address or secret in it; any failed assertion exits non-zero.

| Step | What it does | What it asserts |
|---|---|---|
| 0 | Builds a database at ordinal 47 with `runMigrations` (`scripts/db/migrate.mjs:311` (map)) and populates it: users, projects, one Studio-style issuance of two codes through `executeVenueIssuance`, one of them redeemed through the real claim function. | The starting point is a populated database, not an empty one. |
| 1 | Applies 0048 through the receipt runner, then runs status. | `applied` is exactly `0048_venue_console`; every receipt proof passes at apply and again as a continuous proof; the earlier rows are unchanged; the unredeemed Studio code still redeems. |
| 2 | Calls the directory while off, then on and unsigned, then signed with the issuance signer. | 503, 401, 401. |
| 3 | `provision` twice, then once with a changed name. | One organisation, one `venue_provisioned`; the third call is 409. |
| 4 | `invite_owner`; repeats it at once. | One captured message; the second call returns `pending` and sends nothing; no response contains the link. |
| 5 | A person with the wrong address tries to accept; the right person accepts. | `address_mismatch`, then one owner; the invitation row is gone; no `workspace_members` row was added for any couple's project. |
| 6 | The owner invites a coordinator and a viewer; both accept; the coordinator is then invited by the second venue. | Roles as invited; `already_in_a_venue`. |
| 7 | The coordinator gives one plan by code, retries with the same key, retries with the same key and another label, then reveals. | One plan, one code row, one receipt; the retry is `replayed`; the third is `key_reused`; the reveal returns an App `/redeem/` link and writes `plan_handover_read`. |
| 8 | Gives 25 by email with the port set to refuse one address. | One issuance of 25; 24 sent, one not delivered; correcting the address and sending again delivers it; a resend of a delivered plan inside the hour is `cooling_down`. |
| 9 | Two connections give with the same key at once; then with one plan left in the allowance, two connections each ask for one. | One issuance; then exactly one success and one `limit_reached`. |
| 10 | A couple redeems one console plan through the real claim function; the list is loaded. | The plan shows started with the UTC day; exactly one `plan_redeemed`; a second load adds nothing; withdrawing it is `already_started`. Withdrawing an unstarted plan succeeds and the allowance count drops by one. |
| 11 | Console flag off; issuance flag off. | Every write is `switched_off` and the database is unchanged; a plan given earlier still redeems. With issuance off, give and withdraw are `issuing_unavailable` and send still works. |
| 12 | `set_terms`: `payment_due`, `cancelled`, a raised allowance, a lower revision. | Give works, give refuses while withdraw and redemption still work, give works again, 409. |
| 13 | `read_organisation`; `read_plans` as reconcile to the end; as operator; the same signed operator request again; the existing issuance route's `read` on a console-born issuance. | Counts match the tables; the pages are complete; one `hq_view`, then none; the issuance route answers with no change to it. No readback holds a forbidden key. |
| 14 | The owner removes the coordinator, who then acts; the owner tries to remove themselves. | `not_found` on the coordinator's next call; `last_owner`. |
| 15 | Erases the viewer's account and one couple's account with `eraseAccountData`. | No row in the five tables holds the viewer's id; their record entries remain with no actor; the couple's plan still shows started. |
| 16 | Moves the clock 31 days and runs `removeDueAddresses`. | Addresses and request hashes of started and withdrawn plans are null; open plans keep theirs. |
| 17 | Leak scan over every row of the five tables, every captured log line, every directory response and every view and action result produced in the run. | No `VENUE-` code, no fingerprint of any minted code, no invitation secret and no couple address outside: `comp_codes`, the handover results, the captured email bodies, and `recipient_email`. |
| 18 | Seeds 400 plans for one venue and loads the list, fresh and stale. | The statement counts of 9.4 `read-cost`; wall time is recorded in the summary. |
| 19 | `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, status once more. | `ok`, zero rows, every proof passes on the now heavily populated database. |

What this rehearsal must have proved, on record, before production authorisation is even asked for:

1. 0048 applies through the receipt runner to a populated copy and its proofs keep passing afterwards (steps 1, 19).
2. A retry, a double click and two coordinators at once never mint a second plan and never pass the allowance (7, 9).
3. A failure anywhere in a give or a withdrawal leaves nothing behind (9.4 `atomic`, run in the same stage).
4. Turning the console or issuance off breaks no issued plan and no redemption (11).
5. Another venue's ids are not found, and a removed person is out on the next request (9.4, 14).
6. No code, fingerprint, secret or couple address is in a log, an event, a directory response or a view (17).
7. HQ can provision, set terms, invite the first owner and read, and replays are harmless (2 to 4, 12, 13).
8. Erasure of a staff member and of a couple leaves the right things (15).
9. A venue with hundreds of plans costs the same to list as one with ten (18).
10. The paired Studio half exists and its own rehearsal passes against this protocol. That half is not designed here and is not verified.

Passing all ten authorises nothing. It is the evidence a request for production authorisation would cite.

---

## 11. Work packages

Rules. Each file has one owner. A package that needs a change in a file it does not own states it under "needs from". Every existing file that is hash-pinned in `experience/critical-fixtures.json` and every new or changed `page`, `loading`, `error` and `not-found` file is listed by its package under "pins", and WP11 alone edits `experience/critical-fixtures.json` and `experience/registry.json`. WP1 alone edits `package.json` and `scripts/app-test-stages.json`; it lands the entries for a package's test files in the commit after those files exist, from the list in 9.10.

Proof commands are run from `<App checkout>`. Single file: `node --import tsx --import ./src/test/register-server-only.mjs --test <file>`.

| Id | Purpose | Files owned | Depends on | Needs from | Proves it done |
|---|---|---|---|---|---|
| WP1 | Foundation: the migration, the schema, the registries, tenant-scope rules | `drizzle/0048_venue_console.sql`, `drizzle/receipts/venue-console-2026-12-02.json`, `drizzle/migration-ledger.json`, `drizzle/meta/_journal.json` (these four in a commit of their own); `scripts/db/venue-console-migration.test.mjs`; `src/server/db/schema.ts`; `package.json`; `scripts/app-test-stages.json`; `src/server/tenant-scope-rules.mjs`; `src/server/tenant-scope-rules.test.mjs` | nothing | | `pnpm db:contract`; `node --test src/server/tenant-scope-rules.test.mjs`; `pnpm typecheck`. Pins: `schema.ts`, `tenant-scope-rules.mjs`. |
| WP2 | Pure rules | `src/lib/venue-console/policy.ts`, `policy.test.ts`, `views.ts`, `views.test.ts`, `reasons.ts`, `model.ts`, `model.test.ts`, `flags.test.ts` | nothing | WP1: add `policy.test.ts`, `views.test.ts` to `test:venue-console` | `pnpm test:venue-console` |
| WP3 | Kernel of the server side | `src/server/venue-console/types.ts`, `lock-retry.ts`, `ids.ts`, `issuance-switch.ts`, `authorization.ts`, `authorization.test.ts`, `events.ts`, `events.test.ts`, `email-port.ts`, `email-templates.ts`, `display.ts` | WP1, WP2 | WP1: register the two tests | the two test files, single-file command |
| WP4 | Issuing: give, withdraw, reveal, reconcile | `src/server/venue-issuance/store.ts`, `src/server/venue-issuance/once.test.ts`; `src/server/venue-console/manifest.ts`, `plans.ts`, `handover.ts`, `reconcile.ts`, `give.test.ts`, `atomic.test.ts`, `withdraw.test.ts`, `handover.test.ts`, `reconcile.test.ts` | WP3 | WP1: register; add `once.test.ts` to `test:venue-issuance` | `pnpm test:venue-issuance`; the five test files; `pnpm test:venue-console` (the flags scan still passes). Pins: `store.ts`. |
| WP5 | Delivery and retention | `src/server/venue-console/send.ts`, `send.test.ts`, `retention.ts`, `retention.test.ts` | WP4 | WP1: register | the two test files |
| WP6 | Team and invitations | `src/server/venue-console/invitations.ts`, `invitations.test.ts`, `team.ts`, `last-owner.test.ts` | WP3 | WP1: register | the two test files |
| WP7 | The directory | `src/lib/venue-directory/protocol.ts`, `protocol.test.ts`, `service-auth.ts`, `service-auth.test.ts`; `src/server/venue-directory/store.ts`, `store.test.ts`, `handler.ts`, `handler.test.ts`; `src/app/api/internal/venue-directory/route.ts` | WP3, WP4 (`reconcile`), WP6 (`createInvitationInTransaction`) | WP1: `test:venue-directory` and its stage | `pnpm test:venue-directory` |
| WP8 | The read side | `src/server/venue-console/screens.ts`, `totals.ts`, `use.ts`, `record.ts`, `entry.ts`, `suppression.test.ts`, `read-cost.test.ts`, `use-boundary.test.mjs` | WP3, WP4 (`reconcile`) | WP1: register, and `use-boundary.test.mjs` in the structural stage | the three test files |
| WP9 | Erasure and export | `src/server/account-erasure.ts`, `src/server/account-erasure.test.ts`, `src/server/account-export.ts`, `src/server/account-export.test.ts`, `src/server/venue-console/erasure.test.ts` | WP1, WP2 | WP1: register `erasure.test.ts` | the three test files. Pins: `account-erasure.ts`, `account-export.ts`. |
| WP10 | Routes, actions, review mode, the way in | `src/server/actions/venue-plans.ts`, `venue-team.ts`; `src/app/app/venue/**` (ten files in 7.1); `src/app/invite/[token]/page.tsx`, `src/app/invite/[token]/venue-invitation.tsx`; `src/lib/venue-console/review-fixture.ts`, `review-fixture.test.ts`; `src/lib/product-urls.ts`; `src/lib/auth/app-return.ts`; `src/components/shell/shell-nav.ts`, `shell-nav.test.ts`, `app-sidebar.tsx`; `src/components/app/conversation-navigation-runtime.tsx`; `src/server/tasks-security-regression.test.mjs`; `experience/playwright.config.ts`; `docs/SUITE_URL_AND_NAMING_CONTRACT.md`. The components under `src/components/app/venue/**` belong to the screen builders; this design fixes only the props they receive (section 6) and the actions they call. | WP2, WP4 to WP8 | WP11: registry entries and pins | `pnpm test:venue-console`; `node --test src/server/tasks-security-regression.test.mjs`; `pnpm typecheck`; `pnpm lint`; a rendered check of every review state in review mode. Pins: `product-urls.ts`, `app-return.ts`, `shell-nav.ts`, `shell-nav.test.ts`, `app-sidebar.tsx`, `conversation-navigation-runtime.tsx`, and the new route files. |
| WP11 | Cross-cutting proof and integration | `src/server/venue-console/tenant-isolation.test.ts`, `roles.test.ts`, `payload-allowlist.test.ts`, `flag-off.test.ts`, `structure.test.ts`; `src/server/venue-never-a-collaborator.test.ts`; `scripts/venue-console/run-rehearsal.mjs`, `scripts/venue-console/rehearsal.ts`; `experience/registry.json`; `experience/critical-fixtures.json` | all | WP1: register, and the rehearsal stage | `pnpm test:venue-console:server`; `pnpm test:venue-console:rehearsal`; `pnpm experience:validate`; then the whole gate once: `pnpm db:contract`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm perf:budgets` |

Order: WP1 and WP2 start together. WP3 follows. WP4, WP6 and WP9 run together. Then WP5, WP7 and WP8. WP10 can build against the types from WP2 and the review fixture from the first day and wire the real loaders as they land. WP11 writes its tests against the signatures in section 3 from the first day and closes last.

Two facts for WP10. The client JavaScript budget has about 1.1 to 1.4 KiB of headroom under its ceiling and none on the largest chunk (`contracts/venue-surface-performance-budgets.v1.json` (map)); the console must be server components with very small client islands, and a raise is a recorded decision, not an edit. And the invite page edit is small: at the top of the page component, `if (isVenueInviteToken(token)) return <VenueInvitation token={token} />;` before the project lookup at `src/app/invite/[token]/page.tsx:54`, with the venue preview in its own file so the project path is unchanged; the page must still carry none of the words pinned at `venue-never-a-collaborator.test.ts:274-285`.

---

## 12. Risks, and what is deliberately not built

### 12.1 Risks

1. **`store.ts` is edited.** It is the minting path for every venue plan. The change moves lines without altering them and `store.test.ts` must pass untouched, but a mistake here reaches production redemption. Mitigation: the edit is its own commit with `once.test.ts`; the byte-identical fallback exists (3.3).
2. **Savepoint behaviour is taken from a proof report, not from a run of mine.** If nested transactions do not behave as prove-atomicity.md records on the deployed libSQL, decision 1 falls back to the adapter. `atomic.test.ts` is the gate.
3. **The reconcile reads by scanning.** `readCode` matches `comp_codes.notes` by equality and the grant read matches `entitlements.notes`; neither column is known to be indexed (not verified). The design bounds the count (25 a load, five-minute freshness) rather than adding an index to redemption's tables. The rehearsal records the time; if it is poor, an index on those columns is a separate, additive migration and a separate decision.
4. **A started plan can show as waiting for up to five minutes on the list**, until someone opens it, acts on it or the list is loaded again after the window. Withdrawal is never wrong, because the store is asked first.
5. **Totals can lag** for the same reason; `incomplete` says so.
6. **A page render writes.** The reconcile is idempotent and convergent and has a precedent, but it is a write on a GET. If that is unwelcome, the alternative is a scheduled job, which is more to operate.
7. **Receipt proofs with a `WHERE` on a table-valued pragma** are not verified against the validator (2.4).
8. **Flag-off as a true 404** depends on throwing before the first await under a streaming boundary; not run (7.2).
9. **The `/app` gate** admits venue-only people only because accept provisions a personal workspace first. If that provisioning changes, venue staff land on the waitlist. `invitations.test.ts` cannot see this; the rehearsed browser walk in WP10 must.
10. **Clerk sign-up mode** was not verifiable. If sign-up is closed, an invited person with no account cannot accept.
11. **One venue per person** is held by code, not by the database. A direct insert could break it; the resolver then refuses rather than guesses.
12. **The provider's error wording** for a refused address is not verified; until it is, most failures read "not sent" rather than "address refused".
13. **`RESEND_BCC_DEV`** (map: email.md) would copy plan emails, which contain a redeem link, to a developer mailbox. It must be unset wherever real couples could be emailed. Not a rehearsal concern; a release-gate item.
14. **Hand-refreshed hash pins and registry entries.** A missed pin fails the design-quality workflow, not the tests. WP11 owns them for that reason.
15. **CI time** for about 150 database fixtures is unmeasured.
16. **Number collision.** Another branch may take 0048 first. The migration id, receipt, ledger and journal entries then all move to the next number together.
17. **The Studio half is not built or designed here.** Until it exists, nothing provisions a venue outside a test, and HQ's existing counts and use reports leave console plans out (proof: prove-studio-side.md).
18. **HQ cannot end a started plan today** (proof). The console never claims it can.
19. **The label has no retention rule** and may contain names. It stays until the founder decides.
20. **`workspace_events` rows survive erasure today** (proof). Pre-existing; the console's record does not copy that.

### 12.2 Delegated decisions awaiting a founder answer (each is one line in `policy.ts` or one constant)

| Founder question | Default built | Where to change it |
|---|---|---|
| Does `payment_due` pause giving? | No; only `cancelled` does. | `standingAllowsGiving` |
| When does the allowance year start? | The day the venue joined, renewing on the anniversary. | `allowanceYear`, and `joined_on` at provision |
| Does a withdrawn plan return to the allowance? | Yes, if unstarted (it always is). | `countsAgainstAllowance` |
| What happens at the limit? | Refused with the count left and a way to ask; nothing given is touched; no price. | `allowanceDecision`, `askForMorePlans` |
| How long is the typed address kept? | Function built for 30 days after start or withdrawal; **not scheduled**. | `addressRetentionDays` |
| Withhold a total when the remainder is under three (question 6)? | Not built. | `pairedTotals` is where it would go |
| Is provisioning the approval? | Yes; there is no self sign-up. | the directory |
| May a venue see the couple's shared timeline? | No; the field is always null. | `sharedTimeline` |

### 12.3 Deliberately not built

- Anything that depends on ADR-009 section 5. The manifest term stays 548 days. No screen, email or record line says "three months after the day", and adding a wedding date changes nothing about the term.
- A price, a checkout, live payments, or any wording of the reduced rate for plans beyond 80.
- Venue self sign-up, marketing pages, phone apps, the schools interface (the tables are named for organisations so schools need no rename; nothing else is built for them).
- A schedule for address or invitation removal, and any production run of either function.
- Use marks shown to a real venue: `showUseMarks` is false until a couple-facing notice and control exist. A year of weekly history (that needs the reporting engine).
- The couple's shared timeline, "added a date" as an insight, per-couple activity, rankings, last-active times.
- A venue export or download.
- Multi-venue membership and a venue switcher.
- Renaming a venue through the directory (issued manifests keep the name they were issued with).
- An HQ verb to end a started plan.
- The Studio side: the HQ screens, the directory client, the sync that uses `read_plans`, and the paired rehearsal.
- A production migration, production flags, real email, real venues, real codes. No claim of compliance with any data-protection law is made anywhere in this design or in any string it specifies.
