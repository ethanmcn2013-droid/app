# Venue console: migration 0048 and the server side, derived from what must never happen

Design key: `invariants`. Written 2 December 2026 against the App's `feat-venue-console` checkout at `86971d49` (clean tree). App paths below are relative to that checkout. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)

How to read the citations. `path:line` means I read that line in this session. "Proof" means one of the seven reports in the proof folder, `docs/projects/venue-console/evidence/` (`prove-*.md`), which ran their checks on isolated databases. "Not verified" means I did not read or run it. Every choice in this document that the founder did not make is a **delegated decision** under the programme's delegation, and the founder may overturn it.

Founder decided (2 December 2026): ADR-009 option 1; venue staff give plans and withdraw unstarted ones; 80 plans a year per venue, more at a reduced rate with no price given; the model is organisation, member, plan. Not decided: ADR-009 section 5 (the term stays 548 days) and founder questions 2 to 9.

---

## 1. Decisions

### 1.1 What must never happen, and the one place each is enforced

Each invariant has one enforcement point and one named test. Where a second mechanism exists it is named as a backstop and is not relied on.

| # | Invariant | Enforced in exactly one place | Proved by |
|---|---|---|---|
| I1 | A venue can never read or change another venue's anything | `src/server/venue-console/scope.ts`: every console service takes a `VenueScope` (a branded value only `resolveVenueScope` can make) and every statement on an `organisation_*` table is built with `inOrganisation(column, scope)`, which throws on an empty id. No service accepts an organisation id as a string. | `tenant-isolation.test.ts`: "another venue's ids read as not found and change nothing" |
| I2 | No response or log carries a code, a fingerprint, a project, a user id or a couple's account address | `src/lib/venue-console/view-model.ts`: every venue-facing object is built key by key by a builder with a key allowlist. The one deliberate exception is `revealHandover`, the only function that returns a code. Logs: `logVenueFailure` in `failure.ts` is the only log call in the console and writes a fixed string and the error's name. | `payload-allowlist.test.ts`: "no venue response carries a forbidden key or a sentinel value"; `log-custody.test.ts`: "a failing issue logs no code, address or label" |
| I3 | Issuance cannot happen without an authorised member, a permitting standing, both switches and the limit | `decideIssue` in `src/lib/venue-console/policy.ts` is the only producer of an `IssuePermit`, and `mintPlans` in `issue.ts` (the only console caller of the store) cannot be called without one. | `issue-gate.test.ts`: "each missing condition alone refuses with its own reason and writes nothing" |
| I4 | The plan, the capacity and the event commit together or not at all | One `BEGIN IMMEDIATE` transaction in `givePlans` (`issue.ts`), with the store joined through `executeVenueIssuanceOnce` on a savepoint. | `issue-atomicity.test.ts`: "a failure in any of the four tables leaves all four empty, and the same request then succeeds" |
| I5 | A venue always keeps an owner | `applyMembershipChange` in `members.ts`, the only code that updates or deletes `organisation_members` outside erasure, calls `wouldLeaveNoOwner` (`src/lib/venue-console/model.ts:60-68`) inside its transaction. Erasure is the one stated exception (I6). | `last-owner.test.ts`: "two owners removing each other at once leave exactly one" |
| I6 | Erasure is never blocked | Migration 0048: no column references `users`, no trigger exists on the five tables, nothing cascades. | receipt proofs `no-user-foreign-keys`, `no-triggers`; `erasure.test.ts`: "erasing a sole owner succeeds with foreign keys on" |
| I7 | The console being off never breaks a plan or a redemption | Import direction: redemption, the term and the issuance store never import console code or read its switch. | `src/lib/venue-console/flags.test.ts:47-66` (list extended); `flag-off.test.ts`: "with the console off a plan given earlier still redeems" |
| I8 | A retry never mints a second plan | Unique index `organisation_plans_request_unique (organisation_id, request_key, request_ordinal)`. The lookup at the top of the transaction is the fast path; the index is the guarantee, and I4 means a violated index also undoes the codes. | `idempotent-retry.test.ts`: "the same request twice gives one plan, one event and an equal result" |
| I9 | The record is append-only and holds no address, code or fingerprint | `recordVenueEvent` in `events.ts` is the only inserter; nothing updates or deletes `organisation_events` except the two erasure statements. The table's CHECKs refuse an `@`, a `VENUE-` and any payload long enough to hold a 64-character hash. | `events.test.ts`: "the record only grows, and a payload with an address or a code cannot be stored" |
| I10 | The redeeming account can never be written to a console table | `organisation_plans` has no user column. `organisation_events` CHECKs: a user id is allowed only when `actor_kind='member'`, and `plan_redeemed` must have `actor_kind='couple'`. | migration test: "a redeemed entry with a user id is refused by the table" |
| I11 | A started plan cannot be withdrawn | The issuance store (`src/server/venue-issuance/store.ts:44`, `:51`), unchanged. The console only maps `already_claimed` to `already_started`. | `withdraw.test.ts`: "a started plan refuses withdrawal and stays started" |
| I12 | Venue membership never becomes project membership | No console module imports `workspaceMembers`, `pendingInvites` or `workspaces`. | `structure.test.ts`: "console code never touches project membership" |
| I13 | Removed staff lose access on their next request | `resolveVenueScope` reads the member row on every request and `reproveVenueScope` reads it again inside every write transaction. Nothing caches a role. | `roles.test.ts`: "a removed member's next read and next write both find nothing" |
| I14 | A small number is never shown | `behaviourTotal` and `venueRate` (`model.ts:253-263`, edited in section 6.3) are the only constructors of a shown total or rate; the insights builder accepts nothing else. | `suppression.test.ts` |
| I15 | A couple's start is a day, never a time | `organisation_plans.started_on` is a text day with a GLOB CHECK; the only instant beside it (`start_observed_at`) is the console's own clock and no view builder has a key for it. | migration test; `payload-allowlist.test.ts` |
| I16 | An invitation token is never stored or returned | `organisation_invitations.token_hash` CHECK: 64 lowercase hex characters. A token is 47 characters with a prefix, so the plaintext cannot be stored there. No result type has a key for it. | migration test: "a plaintext token cannot be stored"; `invitations.test.ts` |

### 1.2 The decisions

One line each: the choice, the reason, the alternative rejected. All are delegated decisions unless marked "founder".

1. **Transaction mechanism: option B2.** Split `src/server/venue-issuance/store.ts` into the existing `executeVenueIssuance` (lock retry around one attempt) and a new exported `executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, ...)` with no retry. The console opens one outer immediate transaction and calls the single-attempt function with its transaction object, which libSQL turns into a savepoint. Reason: one commit for codes, receipt, plan rows and events, with the store's body unchanged (proof: `prove-atomicity.md`, B2 section; precedent for a narrow in-transaction export at `src/server/venue-issuance/erasure.ts:14`, nested transaction at `src/server/account-erasure.ts:358`). Rejected: two transactions made safe by replay (not atomic, ADR-009 line 39); a cast of the transaction to `VenueIssuanceDb` (kept only as the written fallback, the typed adapter in the proof). This corrects ADR-009 line 74, which names `executeVenueIssuance`: the console calls its single-attempt sibling in the same file.
2. **One manifest per plan, not per request.** A batch of N is N single-code manifests issued inside the one outer transaction. Reason: every later read or withdrawal of one plan costs four statements instead of four per code in the batch (`src/server/venue-issuance/canonical.ts:56-83` loops every code in a manifest), one damaged code blanks one plan and not twenty-five, and a per-plan term stays possible if ADR-009 section 5 is ever approved. The unique index `organisation_plans_issuance_unique` makes this structural. Rejected: one manifest per request (fewer statements at issue, 152 against 200 for 25, but the costs above). Verified in this session: several nested transactions in a row inside one outer libSQL transaction commit together and roll back together, including after earlier savepoints were released (`spike-sequential-savepoints.mjs` in the proof folder; output in section 12, R1).
3. **Request key.** The form carries a server-rendered key (`[A-Za-z0-9_-]{16,128}`, the shape of `validRequestId`, `src/lib/conversations/contracts.ts:94-96`). Issuance ids and licence code ids are random and are stored on the plan row beside the key and the plan's position in the request. A retry with the same key and the same content returns the same plans and writes nothing; the same key with different content returns `invalid`. Reason: I8 has one enforcement point, the unique index. Rejected: deriving the issuance id from the key (a second mechanism for one invariant, and it makes an issuance id computable from a form field).
4. **`started_on` and the redeemed entry.** `reconcilePlans` in `src/server/venue-console/reconcile.ts` is the only writer of `started_on`, `start_observed_at` and the `plan_redeemed` entry. The day is the UTC calendar day of `entitlements.started_at` (`src/server/db/schema.ts:982-984`); "today" for "time left" is the Irish calendar day (`calendarDateInTimeZone`, `src/lib/planning/dates.ts:67`, with `Europe/Dublin`, the value of `VENUE_TIME_ZONE` at `src/lib/account/instrumentation/call-site.ts:15`). Reason: redemption may not import console code (`flags.test.ts:47-66`), and the UTC day is what the proof ran and what the existing date helpers use (proof: `prove-started-day.md`). Rejected: writing it during redemption (breaks I7); the Irish day for the start (`prove-screen-contract.md` suggested it; the started-day proof was the one that ran, so it wins).
5. **Eligibility block.** `kind` is the commercial type HQ supplies (`standard`, `founding`, `pilot`); `startsAt` and `endsAt` are the window HQ supplies; `reference` is composed by the console as `venue-console:v1:<sponsorId>:r<terms revision>`, which fits the protocol's pattern (`src/lib/venue-issuance/protocol.ts:54-79`). The policy module checks the window before the store is called and gives a typed reason; a store `invalid` is then a fault. Reason: the App holds no payment evidence, and the reference still names which HQ terms the plan was given under (proof: `prove-studio-side.md`). Rejected: a payment event id (the App cannot verify one).
6. **Allowance.** `organisations.allowance` is NOT NULL (0 to 10,000). The year starts on the venue's joined day and renews on its anniversary. A plan counts when its Irish-calendar creation day is inside the year and it has not been withdrawn; a withdrawn plan is by construction unstarted, so withdrawing returns it, and a started plan always counts. At the limit giving is refused whole (no partial batch) with `limit_reached`, the number left and a plain way to ask for more; nothing already given changes. HQ raises the number through `venue-directory`. All of it lives in `src/lib/venue-console/policy.ts`. Reason: the limit always exists, so I3 cannot be bypassed by an omitted value. **Conflict named:** ADR-009 line 56 lists the allowance as nullable, and `shownAllowance` (`model.ts:80-82`) and `review-fixture.test.ts:69-73` assume "no allowance". The founder's 80 a year supersedes that; the fixture test is updated in work package WP0. Rejected: null meaning "no limit" (an operator omission would silently remove the cap).
7. **Standing.** `pilot` and `payment_due` do not pause giving; `cancelled` refuses new plans with `standing_closed`. Standing never blocks withdraw, resend, reveal, staff changes or redemption. Coordinators and viewers are shown `active` in place of `payment_due` and `pilot` (billing is the owner's business, `billing.manage` in `model.ts:20-30`; `standingShownTo` in section 3). In the policy module.
8. **Per-venue rate limit.** Counted in the App database inside the write transaction: at most 50 plans made by one venue in any rolling hour (`RATE_MAX_PLANS`, `RATE_WINDOW_MS`), and at most 60 plan emails an hour. Reason: `checkAttemptLimit` allows everything outside production without Redis and refuses everything in a production build without it (`src/lib/ratelimit.ts:19-22`; without Redis in production `checkFixedWindow` answers with a refusal, `src/lib/redis-rate-limit.ts:46-47`; both read in this session), so it cannot be rehearsed or trusted here. Rejected: the Redis limiter.
9. **Flags.** `VENUE_CONSOLE_ENABLED` (existing, `src/lib/venue-console/flags.ts:21-51`) gates the shell entry, every console page, the venue branch of the invitation page and every console action. `VENUE_ISSUANCE_ENABLED` plus `VENUE_ISSUANCE_ENVIRONMENT` gate give and withdraw only, read through one new function `resolveVenueIssuanceSwitch` in `flags.ts`, computed exactly as the signed route does (`src/app/api/internal/venue-issuance/route.ts:9-14`). `VENUE_DIRECTORY_ENABLED` (new, exactly `"true"`, off everywhere by default) gates only the directory route and does not depend on the console switch, so HQ can provision before the console is shown. None is read by redemption. Section 7.4 has the table.
10. **Typed address.** `organisation_plans.recipient_email` is nullable and removable. `removeTypedAddresses(database, { cutoffMs })` in `retention.ts` nulls it for plans started or withdrawn at or before the cut-off. The recommendation is 30 days (`RECOMMENDED_ADDRESS_RETENTION_DAYS`), which is **not decided**: nothing schedules the function and no screen states a period. The request hash deliberately excludes the address so that removing the address leaves nothing to check a guess against.
11. **Invitations.** The token is `org-` plus 43 base64url characters from `generateShareSecret()` (`src/server/share-token.ts:72-74`); only its SHA-256 is stored; it leaves the server only inside the email. Expiry is 7 days (the project invite's period, `src/server/db/schema.ts:1869`). Sending again rotates the token, because a hash cannot be re-sent. Acceptance requires the signed-in person's Clerk verified primary address to equal the invited address after lowercasing both (the project rule, `src/server/actions/settings.ts:785-805`), deletes the invitation row and inserts the member in one transaction. The link is `/invite/<token>`, the only shape that survives the sign-in round trip (`src/lib/auth/invite-intent.ts:2-6`) and Sentry's redaction (`prove-critic-followups.md`); the existing page gains one branch on the token's shape and renders a separate venue component. Rejected: a new public path (three pinned files to change: `src/proxy.ts`, `invite-intent.ts`, `sentry-scrub.ts`); venue wording inside the project invite page (its copy is scanned by `src/server/venue-never-a-collaborator.test.ts:264-291`).
12. **Insights that are real today.** From the venue's own rows: plans given, started, waiting, withdrawn; the share started; the share started by how the plan was given; the typical number of days from giving to starting (median, shown from five started plans). From `sponsored_use_intents`, only when capture is switched on for the deployment: for each closed Irish day in the last 35, whether three or more couples used their plan, and the same per week. Not real and not built: a year of weekly history (events are kept 35 days), "added a date", "active this month" as a count, the shared timeline, anything about one couple (proof: `prove-use-source.md`).
13. **One venue per person.** Unique index on `organisation_members(user_id)`. Reason: the venue is then a function of the session alone, so "resolve the venue on the server, never from client input" has no selector to get wrong. Rejected: several memberships with a server-verified selector in a cookie or the URL. Cost: a person who works for two venues needs two accounts; dropping the index later is a one-line migration.
14. **Email is a third moment the code is read.** ADR-009 line 66 says the code is read only when a coordinator asks to copy or print. Sending the couple's email needs the link, so `send.ts` also reads it. Both go through one module, `code-custody.ts`, the only console file that may import `readCode` (`canonical.ts:49-55`).
15. **Reveal is an explicit action, not part of a page load.** `revealHandoverAction` returns `{ code, link }` and writes a `plan_handover_read` entry first; if the entry cannot be written the code is not returned. Reason: a page render must not put a bearer code in an RSC payload or write an audit entry on GET (the redeem page redeems on a signed-in GET, `src/app/redeem/[code]/page.tsx:47-54`, so the link is never rendered as something staff click).
16. **Server actions for every console write; a route handler only for HQ.** Actions are session-bound, origin-checked by the framework and dispatched one at a time per client (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md:26-32`, `:76-95`); HQ has no session, so it keeps the signed-route pattern.
17. **Enumerations in SQL only where an unknown value changes who may do what** (role, standing, environment, delivery, send state, actor kind, eligibility kind). Event kind and organisation kind are shape-checked only, so a new entry kind is a code change and not a table rebuild.
18. **Events carry an optional subject for staff changes** (`subject_user_id`, allowed only for `staff_role_changed` and `staff_removed`), so an owner can read who was changed. It is nulled on erasure like the actor.
19. **No venue export in v1.** The staff member's own data export gains a `venueStaff` section (section 8); a venue downloads nothing. Reason: one fewer payload surface to hold inside the boundary.
20. **HQ's support view** is recorded once per signed `read_plans` request that says `reader: "operator"` and starts at the first page; a `reconcile` read writes nothing.
21. **The console stays off `main`** until a production migration is authorised: the `prod migrations current` job fails any pull request to `main` that carries 0048 (`prove-critic-followups.md`, citing `.github/workflows/db-migration-drift.yml`; not re-read).
22. **Which pages a role has is one function, `placesFor(role)`.** A coordinator reads Team (names and roles only) and Account (read only), as the locked design draws; a viewer has Home and Insights and no couple. Reason: the model has no capability for reading the staff list (`model.ts:20-30`), and one function is one place to get it right. Rejected: a new `staff.view` action in the model (a wider change to a file three tests pin) and hiding Team from coordinators (departs from the locked design for no privacy gain, since staff are not couples).
23. **Withholding runs in pairs, one way.** `venueRate` also withholds when the numerator is under three (the lab and ADR-009 section 4 already read it that way; the code did not, `model.ts:259-263`). `waiting` is withheld whenever `started` is, and the two delivery splits are shown together or not at all. Reason: a withheld figure the page lets a reader work out by subtraction is not withheld. Not included: withholding a shown figure because its remainder is under three, which is founder question 6.
24. **The shelf on Home is not suppressed for owners and coordinators.** It counts the plan lines that same reader is sent. A viewer never receives it. Rejected: suppressing it (it would hide from a coordinator a number they can count on the next screen).
25. **Use is shown as marks and only when three things are true:** capture is on for the deployment, a counted-from day is configured (`VENUE_USE_COUNTED_FROM`), and the venue has five started plans. Otherwise the view says not counted or too few. Weeks are yes or no, not numbers. Reason: `prove-use-source.md` sections 2 and 4. Nothing here switches capture on.
26. **The loading screen is role-neutral** and the segment has no data-reading layout. Reason: a skeleton of the plan list must not be shown to a viewer, and a layout that reads the role would block the loading fallback (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md:88-93`, cited from `venue-map/ui-shell.md` section 9). Rejected: resolving the role in a layout.
27. **Withdraw, resend and reveal stay available when the standing is cancelled.** The lab switches them off; the delegated default pauses giving only, and a withdrawal only ever reduces what a closed venue has outstanding. The lab sentence that says otherwise is named to the design owner (section 12).

---

## 2. Migration 0048

Id `0048_venue_console` (matches the ledger's id pattern; 0047 is the newest, `drizzle/migration-ledger.json` tail). File `drizzle/0048_venue_console.sql`. Additive: five new tables and fourteen indexes. No existing table is altered and no existing row is read or written. Applied only through the receipt runner (`pnpm db:migrate` engine, `pnpm db:contract` as the gate, `package.json:49`), never `drizzle-kit`. Local and CI databases only.

Style follows `drizzle/0047_conversation_chat_attachments.sql` (unquoted names, `CONSTRAINT name CHECK(...)`, one statement per `--> statement-breakpoint` chunk). All timestamps are integer epoch milliseconds, because the issuance manifest speaks milliseconds (`issuedAt`, `src/lib/venue-issuance/protocol.ts`); calendar days are text `YYYY-MM-DD` with a GLOB CHECK (the convention in `venue-map/schema-migrations.md`).

### 2.1 The SQL, complete

```sql
-- Venue console (ADR-009, option 1): a venue, its staff, staff invitations, the plans it gives, and its record.
-- Additive only. Nothing here references users, carries a trigger or cascades: account erasure is never blocked,
-- and every delete is an explicit statement. No column can hold a code, a fingerprint, a project or the account that started a plan.
CREATE TABLE organisations (
  id text PRIMARY KEY NOT NULL,
  kind text NOT NULL DEFAULT 'venue',
  sponsor_id text NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  environment text NOT NULL,
  standing text NOT NULL,
  allowance integer NOT NULL,
  eligibility_kind text NOT NULL,
  eligibility_starts_at integer NOT NULL,
  eligibility_ends_at integer NOT NULL,
  terms_revision integer NOT NULL,
  provision_hash text NOT NULL,
  joined_on text NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CONSTRAINT organisation_id_shape CHECK(id GLOB 'org_*' AND length(id)=28),
  CONSTRAINT organisation_kind CHECK(length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 10000),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at),
  CONSTRAINT organisation_terms_revision CHECK(terms_revision >= 1),
  CONSTRAINT organisation_provision_hash CHECK(length(provision_hash)=64 AND provision_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_joined_on CHECK(joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_times CHECK(created_at > 0 AND updated_at >= created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisations_sponsor_unique ON organisations(sponsor_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisations_slug_unique ON organisations(slug);
--> statement-breakpoint
CREATE TABLE organisation_members (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  user_id text NOT NULL,
  role text NOT NULL,
  created_at integer NOT NULL,
  CONSTRAINT organisation_member_id_shape CHECK(id GLOB 'om_*' AND length(id)=27),
  CONSTRAINT organisation_member_user CHECK(length(user_id) BETWEEN 1 AND 128),
  CONSTRAINT organisation_member_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_member_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_members_user_unique ON organisation_members(user_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_members_organisation ON organisation_members(organisation_id,role);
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
  last_sent_at integer,
  CONSTRAINT organisation_invitation_id_shape CHECK(id GLOB 'oi_*' AND length(id)=27),
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_inviter CHECK(invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')),
  CONSTRAINT organisation_invitation_times CHECK(created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at))
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_token_unique ON organisation_invitations(token_hash);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_address_unique ON organisation_invitations(organisation_id,email);
--> statement-breakpoint
CREATE TABLE organisation_plans (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  issuance_id text NOT NULL,
  licence_code_id text NOT NULL,
  request_key text NOT NULL,
  request_ordinal integer NOT NULL,
  request_hash text NOT NULL,
  label text NOT NULL,
  wedding_date text,
  delivery text NOT NULL,
  recipient_email text,
  send_state text NOT NULL DEFAULT 'none',
  send_attempt_id text,
  send_claimed_at integer,
  last_sent_at integer,
  send_failed_at integer,
  created_at integer NOT NULL,
  withdrawn_at integer,
  start_observed_at integer,
  started_on text,
  CONSTRAINT organisation_plan_id_shape CHECK(id GLOB 'op_*' AND length(id)=27),
  CONSTRAINT organisation_plan_issuance_id CHECK(issuance_id GLOB 'vi-*' AND length(issuance_id)=35),
  CONSTRAINT organisation_plan_licence_code_id CHECK(licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_request_ordinal CHECK(request_ordinal BETWEEN 0 AND 24),
  CONSTRAINT organisation_plan_request_hash CHECK(length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80 AND label NOT GLOB '*VENUE-?????-?????*'),
  CONSTRAINT organisation_plan_wedding_date CHECK(wedding_date IS NULL OR wedding_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_delivery CHECK(delivery IN ('email','code')),
  CONSTRAINT organisation_plan_recipient CHECK(recipient_email IS NULL OR (delivery='email' AND length(recipient_email) BETWEEN 3 AND 254 AND recipient_email = lower(recipient_email) AND recipient_email LIKE '%_@_%')),
  CONSTRAINT organisation_plan_send_state CHECK(send_state IN ('none','sent','failed') AND (delivery='email' OR send_state='none')),
  CONSTRAINT organisation_plan_send_claim CHECK((send_attempt_id IS NULL) = (send_claimed_at IS NULL)),
  CONSTRAINT organisation_plan_started CHECK(started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_plan_one_end CHECK(withdrawn_at IS NULL OR start_observed_at IS NULL),
  CONSTRAINT organisation_plan_times CHECK(created_at > 0 AND (withdrawn_at IS NULL OR withdrawn_at >= created_at) AND (start_observed_at IS NULL OR start_observed_at >= created_at))
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_request_unique ON organisation_plans(organisation_id,request_key,request_ordinal);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_licence_code_unique ON organisation_plans(licence_code_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_issuance_unique ON organisation_plans(issuance_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_scope_unique ON organisation_plans(organisation_id,id);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_organisation ON organisation_plans(organisation_id,created_at);
--> statement-breakpoint
CREATE TABLE organisation_events (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  kind text NOT NULL,
  actor_kind text NOT NULL,
  actor_user_id text,
  subject_user_id text,
  plan_id text,
  payload text NOT NULL DEFAULT '{}',
  occurred_on text,
  created_at integer NOT NULL,
  CONSTRAINT organisation_event_plan_scope FOREIGN KEY (organisation_id, plan_id) REFERENCES organisation_plans(organisation_id, id),
  CONSTRAINT organisation_event_id_shape CHECK(id GLOB 'oe_*' AND length(id)=27),
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_actor CHECK(actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')),
  CONSTRAINT organisation_event_couple CHECK((actor_kind='couple') = (kind='plan_redeemed')),
  CONSTRAINT organisation_event_subject CHECK(subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')),
  CONSTRAINT organisation_event_plan CHECK(kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL),
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND length(payload) <= 70 AND payload NOT LIKE '%@%' AND payload NOT GLOB '*VENUE-*'),
  CONSTRAINT organisation_event_day CHECK((occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_event_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_organisation ON organisation_events(organisation_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_events_started_unique ON organisation_events(plan_id) WHERE kind='plan_redeemed';
```

Notes an engineer needs before touching it:

- In GLOB `_` is a literal and `?` is one character, so `'plan_*'` and `'VENUE-?????-?????'` mean what they read as. A trailing `-` inside a bracket is a literal.
- The payload bound of 70 is deliberate: the shortest JSON object that could hold a 64-character hash is 71 characters, and the longest payload the writer can produce (two 24-character values under `from` and `to`) is 67.
- The fixtures replay the whole file with foreign keys off (`src/server/db/memory-test-db.ts:31-39`, `:82-88`) and the runner applies it chunk by chunk with them on. The file is valid both ways: each parent table and unique index is created before the table that references it.
- The partial unique index follows existing precedent (`src/server/db/schema.ts:1926`).
- Foreign keys are a backstop only. They are off in every test database and are not reliably on in production (`prove-erasure-scope.md`). No behaviour in this design depends on one.

### 2.2 Every column: why it exists and what it must never hold

**organisations.** Written only by `venue-directory`.

| Column | Why | Must never hold |
|---|---|---|
| `id` | Internal key, `org_` + 24 hex | The HQ sponsor id |
| `kind` | "venue" now; the model is organisation, member, plan so schools can follow | Anything code branches on in v1 |
| `sponsor_id` | HQ's id for the venue; goes into every manifest; the directory's lookup key | A slug or a name |
| `slug`, `name` | `sponsorSlug` and `sponsorName` in the manifest; the name is what the couple is shown | A person's name or address |
| `environment` | The issuance environment the venue was provisioned under; a plan is only ever made when it equals the running environment | |
| `standing` | Decides giving (policy) | Payment detail |
| `allowance` | Plans a year. Always a number (decision 6) | A price |
| `eligibility_kind`, `_starts_at`, `_ends_at` | The manifest's eligibility block, supplied by HQ | Payment evidence |
| `terms_revision` | HQ's monotonic revision: orders `set_terms` under replay and is quoted in the manifest reference | |
| `provision_hash` | SHA-256 of the canonical provision command, so an identical replay is recognised | The command itself, or the first owner's address |
| `joined_on` | Irish calendar day the venue was provisioned: the anchor of the allowance year | A time of day |
| `created_at`, `updated_at` | Bookkeeping | |

**organisation_members.** Written only by `members.ts`, `invitations.ts` (accept) and erasure (delete).

| Column | Why | Must never hold |
|---|---|---|
| `id` | Surrogate shown to the venue as `memberRef`, so a user id never has to be | A user id |
| `organisation_id` | The tenant | |
| `user_id` | Internal `users.id` (`schema.ts:231`). No foreign key, so erasure is one plain delete | A Clerk id, an address |
| `role` | owner, coordinator, viewer (`VENUE_ROLES`, `model.ts:17`) | A project role |
| `created_at` | When they joined | |

A removed member is a deleted row. There is no "removed" state to forget to check (I13).

**organisation_invitations.** Written by `invitations.ts` and the directory; deleted on accept, on cancel and by `removeStaleInvitations`; `invited_by_user_id` nulled by erasure.

| Column | Why | Must never hold |
|---|---|---|
| `id` | Shown to the venue as `invitationRef` | |
| `email` | The staff address the owner (or HQ) typed, lowercased; the address-match rule reads it | A couple's address |
| `role` | Granted on acceptance | |
| `token_hash` | SHA-256 of the link token | The token (the CHECK refuses its shape) |
| `invited_by_kind`, `invited_by_user_id` | Who invited: a member, or HQ. The user id is nullable so an invitation outlives its inviter | A Clerk id |
| `created_at`, `expires_at` | Seven-day life | |
| `last_sent_at` | Null means no email was accepted for sending; drives the resend cooldown | |

There is no accepted-by column: acceptance deletes the row (`prove-erasure-scope.md`).

**organisation_plans.** Inserted only by `issue.ts`; updated only by `send.ts`, `withdraw.ts`, `reconcile.ts`, `plan-edits.ts` and `retention.ts`; never deleted.

| Column | Why | Must never hold |
|---|---|---|
| `id` | What the venue sees and sends back (`op_` + 24 hex) | The licence code id, the issuance id, the code (shape CHECK) |
| `organisation_id` | The tenant | |
| `issuance_id`, `licence_code_id` | The handles into the canonical receipt and the code row; the licence code id is also what HQ reads by | The code, its fingerprint, the manifest hash |
| `request_key`, `request_ordinal`, `request_hash` | Idempotency: the key the form carried, this plan's position in the request, and a hash of the request's count, labels, dates and delivery choices | The address (left out of the hash on purpose, decision 10) |
| `label` | The venue's words for the couple; shown back and put in the couple's email | A code (CHECK), an address (refused by `validateGiveInput`) |
| `wedding_date` | The day the venue entered, optional. Display and ordering only | The couple's own date from their project |
| `delivery` | `email` or `code` (handed over as a link and a code) | |
| `recipient_email` | The address the venue typed. Nullable and removable | The address of the account that started the plan |
| `send_state` | `none`, `sent`, `failed` (`PlanSendState`, `model.ts:92`). "Sent" means accepted for sending | A provider's error text |
| `send_attempt_id`, `send_claimed_at` | The claim taken before an email leaves, so two coordinators cannot send at once and a crashed send is visible | |
| `last_sent_at`, `send_failed_at` | Cooldown and display | |
| `created_at` | When it was made; decides the allowance year and the rate window | |
| `withdrawn_at` | The console's own time of withdrawal (the receipt's time is inside `meta`) | |
| `start_observed_at` | The console's clock when it first saw the plan started. Never shown | The couple's start instant |
| `started_on` | The UTC day the couple started. May be null with `start_observed_at` set, when the grant was erased before the console looked | A time, a user, a project |

`withdrawn_at` and `start_observed_at` are also the cached terminal states: once either is set the plan never needs a readback again.

**organisation_events.** Inserted only by `events.ts`; `actor_user_id` and `subject_user_id` nulled only by erasure; never otherwise updated or deleted.

| Column | Why | Must never hold |
|---|---|---|
| `id` | Key. Random, except `hq_view`, whose id is derived so a replayed signed read writes once | |
| `organisation_id` | The tenant | |
| `kind` | One of `VENUE_EVENT_KINDS` (`model.ts:267-280`, extended in section 3.1) | |
| `actor_kind` | member, hq, system, couple | |
| `actor_user_id` | The staff member who acted. Null for hq, system and couple, and after erasure | The account that started a plan (CHECK) |
| `subject_user_id` | The staff member a role change or removal was about | Anything for a plan entry (CHECK) |
| `plan_id` | The plan, when the entry is about one; the composite key ties it to the same venue | |
| `payload` | Only what `safeVenueEventPayload` (`model.ts:309-319`) lets through | An address, a code, a hash (CHECKs) |
| `occurred_on` | The day, for the one entry that is known only by its day (`plan_redeemed`) | |
| `created_at` | When the entry was written. For `plan_redeemed` this is the console's clock and is never shown | |

### 2.3 Drizzle declarations

Append to `src/server/db/schema.ts` after `workspaceEvents` (`schema.ts:1889-1905`). `foreignKey`, `uniqueIndex`, `index` and `check` are already imported (`schema.ts:2-12`). Role unions are written inline, as `workspaceMembers` does (`schema.ts:524`), so `schema.ts` imports nothing from the console.

```ts
// ── Venue console (ADR-009). No column references users: erasure is explicit and never blocked. ──
const DAY = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";

export const organisations = sqliteTable("organisations", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"venue">().notNull().default("venue"),
  sponsorId: text("sponsor_id").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  environment: text("environment").$type<"internal_test" | "production">().notNull(),
  standing: text("standing").$type<"pilot" | "active" | "payment_due" | "cancelled">().notNull(),
  allowance: integer("allowance").notNull(),
  eligibilityKind: text("eligibility_kind").$type<"standard" | "founding" | "pilot">().notNull(),
  eligibilityStartsAt: integer("eligibility_starts_at").notNull(),
  eligibilityEndsAt: integer("eligibility_ends_at").notNull(),
  termsRevision: integer("terms_revision").notNull(),
  provisionHash: text("provision_hash").notNull(),
  joinedOn: text("joined_on").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [
  uniqueIndex("organisations_sponsor_unique").on(t.sponsorId),
  uniqueIndex("organisations_slug_unique").on(t.slug),
  check("organisation_id_shape", sql.raw("id GLOB 'org_*' AND length(id)=28")),
  check("organisation_kind", sql.raw("length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_sponsor_id", sql.raw("length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_slug", sql.raw("length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*'")),
  check("organisation_name", sql.raw("length(name) BETWEEN 1 AND 160")),
  check("organisation_environment", sql.raw("environment IN ('internal_test','production')")),
  check("organisation_standing", sql.raw("standing IN ('pilot','active','payment_due','cancelled')")),
  check("organisation_allowance", sql.raw("allowance BETWEEN 0 AND 10000")),
  check("organisation_eligibility_kind", sql.raw("eligibility_kind IN ('standard','founding','pilot')")),
  check("organisation_eligibility_window", sql.raw("eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at")),
  check("organisation_terms_revision", sql.raw("terms_revision >= 1")),
  check("organisation_provision_hash", sql.raw("length(provision_hash)=64 AND provision_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_joined_on", sql.raw(`joined_on GLOB ${DAY}`)),
  check("organisation_times", sql.raw("created_at > 0 AND updated_at >= created_at")),
]);

export const organisationMembers = sqliteTable("organisation_members", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  userId: text("user_id").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  createdAt: integer("created_at").notNull(),
}, t => [
  uniqueIndex("organisation_members_user_unique").on(t.userId),
  index("idx_organisation_members_organisation").on(t.organisationId, t.role),
  check("organisation_member_id_shape", sql.raw("id GLOB 'om_*' AND length(id)=27")),
  check("organisation_member_user", sql.raw("length(user_id) BETWEEN 1 AND 128")),
  check("organisation_member_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_member_time", sql.raw("created_at > 0")),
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
  lastSentAt: integer("last_sent_at"),
}, t => [
  uniqueIndex("organisation_invitations_token_unique").on(t.tokenHash),
  uniqueIndex("organisation_invitations_address_unique").on(t.organisationId, t.email),
  check("organisation_invitation_id_shape", sql.raw("id GLOB 'oi_*' AND length(id)=27")),
  check("organisation_invitation_email", sql.raw("length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'")),
  check("organisation_invitation_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_invitation_token_hash", sql.raw("length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_inviter", sql.raw("invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')")),
  check("organisation_invitation_times", sql.raw("created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at)")),
]);

export const organisationPlans = sqliteTable("organisation_plans", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  issuanceId: text("issuance_id").notNull(),
  licenceCodeId: text("licence_code_id").notNull(),
  requestKey: text("request_key").notNull(),
  requestOrdinal: integer("request_ordinal").notNull(),
  requestHash: text("request_hash").notNull(),
  label: text("label").notNull(),
  weddingDate: text("wedding_date"),
  delivery: text("delivery").$type<"email" | "code">().notNull(),
  recipientEmail: text("recipient_email"),
  sendState: text("send_state").$type<"none" | "sent" | "failed">().notNull().default("none"),
  sendAttemptId: text("send_attempt_id"),
  sendClaimedAt: integer("send_claimed_at"),
  lastSentAt: integer("last_sent_at"),
  sendFailedAt: integer("send_failed_at"),
  createdAt: integer("created_at").notNull(),
  withdrawnAt: integer("withdrawn_at"),
  startObservedAt: integer("start_observed_at"),
  startedOn: text("started_on"),
}, t => [
  uniqueIndex("organisation_plans_request_unique").on(t.organisationId, t.requestKey, t.requestOrdinal),
  uniqueIndex("organisation_plans_licence_code_unique").on(t.licenceCodeId),
  uniqueIndex("organisation_plans_issuance_unique").on(t.issuanceId),
  uniqueIndex("organisation_plans_scope_unique").on(t.organisationId, t.id),
  index("idx_organisation_plans_organisation").on(t.organisationId, t.createdAt),
  check("organisation_plan_id_shape", sql.raw("id GLOB 'op_*' AND length(id)=27")),
  check("organisation_plan_issuance_id", sql.raw("issuance_id GLOB 'vi-*' AND length(issuance_id)=35")),
  check("organisation_plan_licence_code_id", sql.raw("licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36")),
  check("organisation_plan_request_key", sql.raw("length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_plan_request_ordinal", sql.raw("request_ordinal BETWEEN 0 AND 24")),
  check("organisation_plan_request_hash", sql.raw("length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_plan_label", sql.raw("length(label) BETWEEN 1 AND 80 AND label NOT GLOB '*VENUE-?????-?????*'")),
  check("organisation_plan_wedding_date", sql.raw(`wedding_date IS NULL OR wedding_date GLOB ${DAY}`)),
  check("organisation_plan_delivery", sql.raw("delivery IN ('email','code')")),
  check("organisation_plan_recipient", sql.raw("recipient_email IS NULL OR (delivery='email' AND length(recipient_email) BETWEEN 3 AND 254 AND recipient_email = lower(recipient_email) AND recipient_email LIKE '%_@_%')")),
  check("organisation_plan_send_state", sql.raw("send_state IN ('none','sent','failed') AND (delivery='email' OR send_state='none')")),
  check("organisation_plan_send_claim", sql.raw("(send_attempt_id IS NULL) = (send_claimed_at IS NULL)")),
  check("organisation_plan_started", sql.raw(`started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB ${DAY})`)),
  check("organisation_plan_one_end", sql.raw("withdrawn_at IS NULL OR start_observed_at IS NULL")),
  check("organisation_plan_times", sql.raw("created_at > 0 AND (withdrawn_at IS NULL OR withdrawn_at >= created_at) AND (start_observed_at IS NULL OR start_observed_at >= created_at)")),
]);

export const organisationEvents = sqliteTable("organisation_events", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  kind: text("kind").notNull(),
  actorKind: text("actor_kind").$type<"member" | "hq" | "system" | "couple">().notNull(),
  actorUserId: text("actor_user_id"),
  subjectUserId: text("subject_user_id"),
  planId: text("plan_id"),
  payload: text("payload").notNull().default("{}"),
  occurredOn: text("occurred_on"),
  createdAt: integer("created_at").notNull(),
}, t => [
  foreignKey({ name: "organisation_event_plan_scope", columns: [t.organisationId, t.planId], foreignColumns: [organisationPlans.organisationId, organisationPlans.id] }),
  index("idx_organisation_events_organisation").on(t.organisationId, t.createdAt),
  index("idx_organisation_events_plan").on(t.planId),
  uniqueIndex("organisation_events_started_unique").on(t.planId).where(sql.raw("kind='plan_redeemed'")),
  check("organisation_event_id_shape", sql.raw("id GLOB 'oe_*' AND length(id)=27")),
  check("organisation_event_kind", sql.raw("length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_event_actor", sql.raw("actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')")),
  check("organisation_event_couple", sql.raw("(actor_kind='couple') = (kind='plan_redeemed')")),
  check("organisation_event_subject", sql.raw("subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')")),
  check("organisation_event_plan", sql.raw("kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL")),
  check("organisation_event_payload", sql.raw("json_valid(payload) AND length(payload) <= 70 AND payload NOT LIKE '%@%' AND payload NOT GLOB '*VENUE-*'")),
  check("organisation_event_day", sql.raw(`(occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB ${DAY})`)),
  check("organisation_event_time", sql.raw("created_at > 0")),
]);
```

`schema.ts` is hash-pinned in `renderedSourceInputs` (`experience/critical-fixtures.json:3492`, read in this session). The refresh belongs to WP9; section 11 lists every pinned file this design edits and how a pin is refreshed.

### 2.4 The receipt

File `drizzle/receipts/venue-console-2026-12-02.json`, shape as `drizzle/receipts/wedding-guests-2026-10-12.json` (read in this session). Fields:

- `schemaVersion`: `"tasks-migration-receipt/1"`; `id`: `"venue-console-2026-12-02"`.
- `authorizedBy`: `"Founder, 2 Dec 2026: ADR-009 accepted (option 1) and decision venue-console-2026-12-02 confirmed. Local and CI application only. Production is not authorised: it needs its own authority, a backup and a tasks-migration-execution/1 receipt."`
- `reviewedBy`: the candidate author, with "independent exact review required before production".
- `authorizationSource`: `"studio docs/architecture/ADR-009-venue-console.md; studio content/hq/decisions/venue-console-2026-12-02.md"`.
- `migrations[0]`: `id` `"0048_venue_console"`, `sha256` (computed, below), `reviewedAt` (ISO time of review), and:
  - `risk`: `"Additive: five new tables and fourteen indexes. No existing table is altered and no row is read or written. The tables hold venue staff membership, staff invitation addresses with hashed tokens, the labels and addresses a venue types for its couples, and an append-only record. No column references users and no trigger exists, so account erasure cannot be blocked; erasure of these rows is explicit code in src/server/account-erasure.ts. No code, fingerprint, project or redeeming account can be stored."`
  - `rollbackPlan`: section 2.6, first paragraph, verbatim.
  - `postconditions`: the five tables exist with their CHECKs; fourteen named indexes exist; no foreign key references users; nothing cascades; no trigger exists on the five tables; integrity and foreign-key checks pass.
  - `proofs`: each a single `SELECT ... AS value` with no semicolon. All hold on a populated database, so all stay continuous (the ledger entry carries no `continuousProofIds`; when that key is absent every proof is re-run on each migrate, `scripts/db/migrate.mjs:168-171`).

| Proof id | SQL | Expected |
|---|---|---|
| `tables` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name IN ('organisations','organisation_members','organisation_invitations','organisation_plans','organisation_events')` | 5 |
| `organisation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisations')` | 16 |
| `member-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_members')` | 5 |
| `invitation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_invitations')` | 10 |
| `plan-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans')` | 20 |
| `event-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_events')` | 10 |
| `allowance-required` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisations') WHERE name='allowance' AND "notnull"=1` | 1 |
| `indexes` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND name IN ('organisations_sponsor_unique','organisations_slug_unique','organisation_members_user_unique','idx_organisation_members_organisation','organisation_invitations_token_unique','organisation_invitations_address_unique','organisation_plans_request_unique','organisation_plans_licence_code_unique','organisation_plans_issuance_unique','organisation_plans_scope_unique','idx_organisation_plans_organisation','idx_organisation_events_organisation','idx_organisation_events_plan','organisation_events_started_unique')` | 14 |
| `request-key-unique` | `SELECT COUNT(*) AS value FROM pragma_index_list('organisation_plans') WHERE name='organisation_plans_request_unique' AND "unique"=1` | 1 |
| `one-venue-per-person` | `SELECT COUNT(*) AS value FROM pragma_index_list('organisation_members') WHERE name='organisation_members_user_unique' AND "unique"=1` | 1 |
| `foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events')) AS value` | 6 |
| `no-user-foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisations') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE "table"='users') AS value` | 0 |
| `no-cascade` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE on_delete<>'NO ACTION') AS value` | 0 |
| `no-triggers` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='trigger' AND tbl_name IN ('organisations','organisation_members','organisation_invitations','organisation_plans','organisation_events')` | 0 |
| `token-hash-check` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_invitations' AND sql LIKE '%organisation_invitation_token_hash%'` | 1 |
| `plan-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_plans' AND sql LIKE '%organisation_plan_one_end%' AND sql LIKE '%organisation_plan_started%' AND sql LIKE '%organisation_plan_recipient%' AND sql LIKE '%organisation_plan_id_shape%'` | 1 |
| `event-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_events' AND sql LIKE '%organisation_event_actor%' AND sql LIKE '%organisation_event_couple%' AND sql LIKE '%organisation_event_payload%' AND sql LIKE '%organisation_event_day%'` | 1 |
| `integrity` | `SELECT integrity_check AS value FROM pragma_integrity_check` | `"ok"` |
| `foreign-key-check` | `SELECT COUNT(*) AS value FROM pragma_foreign_key_check` | 0 |

`no-triggers` staying continuous is intended: a later migration that adds a trigger to one of these tables fails every migrate until someone changes this entry on purpose, which is the conversation I6 wants to force.

### 2.5 Ledger and journal entries

Compute both hashes with the repository's own function, after the SQL and the receipt are final (`venue-map/schema-migrations.md` gives the command; the function is `canonicalFileSha256` in `scripts/db/migration-ledger.mjs`):

```
node --input-type=module -e "import {canonicalFileSha256} from './scripts/db/migration-ledger.mjs'; console.log(canonicalFileSha256('drizzle/0048_venue_console.sql')); console.log(canonicalFileSha256('drizzle/receipts/venue-console-2026-12-02.json'))"
```

`canonicalFileSha256(file)` takes a path, reads it as UTF-8, strips a leading byte-order mark, turns CRLF and CR into LF and returns the SHA-256 hex (`scripts/db/migration-ledger.mjs:62-72`, read in this session); a relative path resolves against the working directory, so run the command from the App root. The receipt `schemaVersion` it accepts for this module is `tasks-migration-receipt/1` (`migration-ledger.mjs:38`, checked at `:97`). The same import, run in this session on `drizzle/0047_conversation_chat_attachments.sql`, reproduced 0047's ledger `sha256` exactly (`90f51e2e...`, `drizzle/migration-ledger.json:614`). The receipt's `migrations[0].sha256` is the SQL hash, so hash the SQL first, write it into the receipt, then hash the receipt.

Append to `drizzle/migration-ledger.json` `entries` (shape as the 0047 entry read in this session):

```json
{
  "ordinal": 48,
  "id": "0048_venue_console",
  "file": "drizzle/0048_venue_console.sql",
  "when": 1796169600000,
  "sha256": "<sha256 of the SQL>",
  "policy": "forward",
  "receipt": "drizzle/receipts/venue-console-2026-12-02.json",
  "receiptSha256": "<sha256 of the receipt>"
}
```

Append to `drizzle/meta/_journal.json` `entries`:

```json
{ "idx": 48, "version": "6", "when": 1796169600000, "tag": "0048_venue_console", "breakpoints": true }
```

`1796169600000` is 2 December 2026 00:00 UTC and is greater than 0047's `1792713600001`. No snapshot file and no envelope are written (the last several migrations have none, `venue-map/schema-migrations.md`). The four data files (SQL, receipt, ledger, journal) go in one commit of their own.

### 2.6 Rollback plan

"Forward only. To undo, add migration 0049 that runs `DROP TABLE organisation_events; DROP TABLE organisation_plans; DROP TABLE organisation_invitations; DROP TABLE organisation_members; DROP TABLE organisations` in that order, with its own receipt. Safe while the tables are empty. Once used: every plan already given stays valid and redeemable, because codes and receipts live in `comp_codes` and `meta`, which this migration never touches; HQ can still read and withdraw them through the signed issuance route. What is lost is the venue's labels and typed addresses, its staff and its record, so export those rows first. Never edit or delete 0048 after it has been applied anywhere."

Before 0048 has been applied anywhere but a developer's disposable database, the rollback is simply not merging it.

---

## 3. Modules

Three rules shape every file. (1) A service takes its database as the first argument and never imports the singleton, the session or Next, so it runs on `freshFileDb()` with no hooks (`venue-map/audit-tests.md` section 4.2; precedent `executeVenueIssuance`, `src/server/venue-issuance/store.ts:13`). (2) A service returns a value or throws `VenueRefusal`; only the action layer turns that into a result. (3) Capabilities that must not spread are held by one small module each, and `structure.test.ts` pins who may import it.

None of these files exists today (`src/server/venue-console/` is absent at `86971d49`). Every helper named here that is not cited with a line is new and is defined in this section.

### 3.1 Pure library: `src/lib/venue-console/`

May import: each other, `@/lib/planning/dates`, `@/lib/venue-access-term`, `@/lib/venue-issuance/protocol` (types only). May not import: `@/server/*`, `next/*`, `@clerk/*`, `drizzle-orm`, `node:crypto`, `server-only`.

**`policy.ts` (new). Every delegated default lives here and nowhere else. A founder answer to questions 2 to 9 is a change to one constant or one function in this file.**

```ts
export const VENUE_CONSOLE_TIME_ZONE = "Europe/Dublin";            // test pins equality with VENUE_TIME_ZONE (call-site.ts:15)

// Allowance (founder: 80 a year, held on the organisation row; the rest is delegated)
export type AllowanceYear = Readonly<{ start: string; renews: string }>;                 // calendar days, renews is exclusive
export function allowanceYear(joinedOn: string, today: string): AllowanceYear;           // latest anniversary of joinedOn not after today; 29 Feb falls back to 28 Feb
export function countedInYear(plans: ReadonlyArray<{ createdAt: number; withdrawn: boolean }>, year: AllowanceYear): number;
                                                                                        // counts a plan when its Irish creation day is in [start, renews) and it is not withdrawn
export function allowanceLeft(allowance: number, counted: number): number;             // max(0, allowance - counted)

// Standing
export function standingPermitsGiving(standing: VenueStanding): boolean;                 // false only for "cancelled"
export function standingShownTo(role: VenueRole, standing: VenueStanding): VenueStanding; // non-owners see "active" for "payment_due" and for "pilot"

// Which pages a role has. The only place page visibility is decided (VenuePlace is a type in view-model.ts).
export function placesFor(role: VenueRole): readonly VenuePlace[];
// owner: home, give, plans, insights, team, record, account. coordinator: all of those except record. viewer: home, insights.

// Rate and cooldowns
export const RATE_WINDOW_MS = 3_600_000;  export const RATE_MAX_PLANS = 50;  export const SEND_MAX_PER_HOUR = 60;
export const SEND_CLAIM_STALE_MS = 120_000;
export const INVITATION_TTL_MS = 7 * 86_400_000;  export const INVITATION_RESEND_COOLDOWN_MS = 3_600_000;
export const MAX_MEMBERS = 50;  export const MAX_PENDING_INVITATIONS = 20;
export function rateRetryAt(recentCreatedAt: ReadonlyArray<number>, wanted: number, now: number): number;

// The term a venue is told (ADR-009 section 5 is NOT approved: 548 days from the start, said as "at least")
export function startedOnFromInstant(startedAtSeconds: number): string;                  // UTC calendar day
export function runsUntilAtLeast(startedOn: string): string;                             // startedOn + VENUE_EDITION_COUPLE_ACCESS_DAYS (venue-access-term.ts:40)
export function daysLeftAtLeast(startedOn: string, today: string): number;               // clamped at zero; "today" is the Irish day

// Eligibility
export function eligibilityOpen(window: { startsAt: number; endsAt: number }, now: number): boolean;   // startsAt <= now < endsAt
export function eligibilityReference(sponsorId: string, termsRevision: number): string;  // "venue-console:v1:<sponsorId>:r<revision>"

// Typed address: a recommendation, not a schedule
export const RECOMMENDED_ADDRESS_RETENTION_DAYS = 30;                                    // NOT decided. Nothing calls retention with it.

// Use insights
export const USE_WINDOW_DAYS = 35;  export const USE_DAY_COUPLES_MIN = 3;  export const USE_STARTED_PLANS_MIN = 5;  export const TYPICAL_DAYS_MIN_SAMPLE = 5;

// Input rules for giving
export type GivePlanInput = Readonly<{ label: string; weddingDate: string | null; delivery: "email" | "code"; email: string | null }>;
export function validateGiveInput(raw: unknown): { ok: true; requestKey: string; plans: ReadonlyArray<GivePlanInput> } | { ok: false; field: string };
// label through normalisePlanLabel (model.ts:138-143), and refused when it contains "@" or a code-shaped run;
// weddingDate a real calendar day or null; email required and lowercased when delivery is "email", null otherwise,
// matched with /^[^@\s]+@[^@\s]+\.[^@\s]+$/ (the App's existing address pattern, venue-map/auth-server.md); 1 to MAX_PLANS_PER_REQUEST plans.

// The gate (I3). The only producer of an IssuePermit.
declare const issuePermit: unique symbol;
export type IssuePermit = Readonly<{ [issuePermit]: true; count: number; environment: "internal_test" | "production" }>;
export type IssueFacts = Readonly<{
  role: VenueRole;
  consoleWritesAllowed: boolean;                                                         // resolveVenueConsoleGate(env).writesAllowed
  issuance: { on: false } | { on: true; environment: "internal_test" | "production" };    // resolveVenueIssuanceSwitch(env)
  organisationEnvironment: "internal_test" | "production";
  standing: VenueStanding;
  eligibility: { startsAt: number; endsAt: number };
  allowance: number;  countedThisYear: number;
  recentCreatedAt: ReadonlyArray<number>;                                                // this venue's plans made inside RATE_WINDOW_MS
  count: number;  emailPlans: number;  emailConfigured: boolean;  now: number;
}>;
export type IssueRefusal = "not_allowed" | "switched_off" | "issuing_unavailable" | "too_many" | "standing_closed" | "email_unavailable" | "limit_reached" | "rate_limited";
export function decideIssue(facts: IssueFacts):
  | { ok: true; permit: IssuePermit }
  | { ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number };

// Why giving is or is not available, for the frame. It runs decideIssue's checks in decideIssue's order
// (through one private function both share) and cannot produce a permit.
export function issuingStatus(facts: Omit<IssueFacts, "recentCreatedAt" | "count" | "emailPlans" | "emailConfigured">):
  { available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" };
// reason is null when giving is available and when the role cannot give at all.
```

`decideIssue` checks in this fixed order and returns the first failure: role (`venueRoleCan(role, "plans.issue")`, `model.ts:50-52`); console writes; issuance switch on and its environment equal to the organisation's; count between 1 and `MAX_PLANS_PER_REQUEST` (`model.ts:130`); standing; eligibility window (reason `issuing_unavailable`); email set up when any plan is by email; allowance (`limit_reached` with `left` and `limit`); rate (`rate_limited` with `retryAt`).

**`model.ts` (edit).**

- `VENUE_EVENT_KINDS` (`:267-280`) gains `plan_handover_read`, `plan_address_corrected`, `plan_date_added`, `staff_invitation_cancelled`, `more_plans_asked`, `terms_changed`. `EVENT_PAYLOAD_KEYS` (`:287-300`) gains `staff_invitation_cancelled: ["role"]` and `[]` for the other five. No allowance number is written to a payload: the value filter keeps integers 0 to 25 only (`:315`), and that stays.
- `VenuePlanView.sharedTimeline` (`:191`) becomes `null` (type `null`), and `toVenuePlanView` (`:209`) writes `null`. There is no consent model, so the field can never be true (`prove-screen-contract.md`).
- `venueRate` (`:259-263`) also withholds when `numerator < WITHHOLD_BEHAVIOUR_UNDER`. The exact body is in section 6.3.
- `wouldLeaveNoOwner`, `venueRoleCan`, `deriveVenuePlanState`, `canWithdrawPlan`, `resendAvailableAtMs`, `normalisePlanLabel`, `safeVenueEventPayload`, `collectKeys`, `VENUE_FORBIDDEN_KEY_PATTERN` are used as they are.

**`flags.ts` (edit).** Add, and make `canVenueConsoleIssue` (`:58-67`) call it so the two cannot drift:

```ts
export type VenueIssuanceSwitch = { on: false } | { on: true; environment: "internal_test" | "production" };
export function resolveVenueIssuanceSwitch(env: Readonly<Record<string, string | undefined>> = process.env): VenueIssuanceSwitch;
// on exactly when env.VENUE_ISSUANCE_ENABLED === "true" and VENUE_ISSUANCE_ENVIRONMENT is "internal_test" or "production"
// (the same expression as src/app/api/internal/venue-issuance/route.ts:9-14). It never reads a secret or a key epoch.
```

**`invitation-token.ts` (new).** `export const ORGANISATION_INVITATION_TOKEN = /^org-[A-Za-z0-9_-]{43}$/;` and `export function isOrganisationInvitationToken(value: unknown): value is string`. A project invite token is 43 characters (`src/server/actions/settings.ts:724-733`), so the 47-character shape cannot collide, and it fits `inviteReturnPath` (`src/lib/auth/invite-intent.ts:4`).

**`result.ts` (new).**

```ts
export type VenueCommonReason = "preview" | "switched_off" | "not_found" | "not_allowed" | "invalid" | "rate_limited" | "unavailable";
export type VenueResult<T, R extends string = never> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: VenueCommonReason | R; text: string; field?: string; retryAt?: string; left?: number; limit?: number }>;
export const VENUE_REFUSAL_TEXT: Readonly<Record<string, string>>;   // one plain sentence per reason, section 5.14
```

The keys are `reason` and `text`, never `code` or `message`: both of those match `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`).

**`view-model.ts` (new).** The view types, their key allowlists and their key-by-key builders (section 6). **`review-fixture.ts` (edit)** builds the same types (section 7.5).

### 3.2 Server: `src/server/venue-console/`

Every file starts with `import "server-only"`. May import: `@/lib/venue-console/*`, `@/server/db/schema`, `drizzle-orm`, and only what its row below allows. May not import (all files, pinned): `@/server/db` (the singleton), `@/server/auth`, `@clerk/*`, `next/*`, `@/lib/venue-issuance/service-auth`, `@/lib/venue-directory/service-auth`, anything under `@/modules/`, and the tables `workspaces`, `workspaceMembers`, `pendingInvites`. `session.ts` is the one stated exception for the first three.

```ts
// scope.ts: I1. The only producer of VenueScope and OrganisationHandle.
export type VenueDb = LibSQLDatabase<typeof schema>;                    // the same type as VenueIssuanceDb (canonical.ts:11)
export type VenueTx = Parameters<Parameters<VenueDb["transaction"]>[0]>[0];
export type VenueReader = Pick<VenueDb, "select">;
declare const organisationHandle: unique symbol;
export type OrganisationHandle = Readonly<{ [organisationHandle]: true; organisationId: string }>;
export type VenueScope = OrganisationHandle & Readonly<{ memberId: string; userId: string; role: VenueRole }>;
export async function resolveVenueScope(reader: VenueReader, userId: string): Promise<VenueScope | null>;
export async function reproveVenueScope(reader: VenueReader, scope: VenueScope): Promise<VenueScope>;          // throws VenueRefusal("not_found")
export async function resolveOrganisationBySponsor(reader: VenueReader, sponsorId: string): Promise<OrganisationHandle | null>;   // directory only
export function inOrganisation(column: SQLiteColumn, handle: OrganisationHandle, ...extra: Array<SQL | undefined>): SQL;        // throws on an empty id (model: byWorkspace, src/server/db/tenant.ts:28-43)

// failure.ts: the only log call and the only lock retry in the console.
export class VenueRefusal extends Error { readonly reason: string; readonly detail: Readonly<{ field?: string; retryAt?: number; left?: number; limit?: number }>; }
export function refuse(reason: string, detail?: VenueRefusal["detail"]): never;
export async function withLockRetry<T>(work: () => Promise<T>): Promise<T>;       // SQLITE_BUSY only, five retries, 25 ms doubling: the loop at store.ts:59-67, copied because that one is private
export function logVenueFailure(area: string, error: unknown): void;              // opLog("error", "venue_console", area, { failureKind: error instanceof Error ? error.name : "unknown" }) (operational-log.ts:101-120)

// ids.ts: node:crypto randomBytes. Shapes match the table CHECKs and the protocol.
export function newOrganisationId(): string;   // "org_" + 24 hex
export function newMemberId(): string;         // "om_"  + 24 hex
export function newInvitationId(): string;     // "oi_"  + 24 hex
export function newPlanId(): string;           // "op_"  + 24 hex
export function newEventId(): string;          // "oe_"  + 24 hex
export function derivedEventId(...parts: string[]): string;   // "oe_" + first 24 hex of sha256(parts joined by ":"), for hq_view only
export function newIssuanceId(): string;       // "vi-"  + 32 hex
export function newLicenceCodeId(): string;    // "vlc-" + 32 hex
export function newSendAttemptId(): string;    // 24 hex
export function newRequestKey(): string;       // 24 base64url characters; made when the Give page renders (section 7.1)

// events.ts: I9. The only inserter of organisation_events.
export type VenueActor = { kind: "member"; userId: string } | { kind: "hq" } | { kind: "system" } | { kind: "couple" };
export type VenueEventInput = Readonly<{ kind: VenueEventKind; actor: VenueActor; at: number; planId?: string; subjectUserId?: string;
  payload?: Readonly<Record<string, unknown>>; occurredOn?: string; id?: string }>;
export async function recordVenueEvent(tx: Pick<VenueDb, "insert">, organisation: OrganisationHandle, input: VenueEventInput): Promise<void>;
// payload = JSON.stringify(safeVenueEventPayload(kind, payload)). With an explicit id it inserts ON CONFLICT DO NOTHING (hq_view replay).

// code-custody.ts: the only console module that may import readCode, readManifest or readback (canonical.ts:39-83) and the only one in which a bearer code is ever held in a variable.
export async function readCodeForDelivery(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }): Promise<string>;
export async function readCanonicalState(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }, now: number):
  Promise<{ capacity: PlanCapacity; startedAtSeconds: number | null }>;    // readback for capacity; for a claimed code, entitlements.started_at only
export async function readManifestFor(reader: VenueReader, issuanceId: string): Promise<{ manifestHash: string; environment: "internal_test" | "production" }>;

// issue.ts: I3, I4, I8. The only inserter of organisation_plans; with withdraw.ts, the only importer of the store.
export type GiveDeps = Readonly<{ env: Readonly<Record<string, string | undefined>>; mailer: VenueMailer; now: number }>;
export type GiveOutcome = Readonly<{ plans: ReadonlyArray<VenuePlanLine>; replayed: boolean }>;
export async function givePlans(database: VenueDb, scope: VenueScope, raw: unknown, deps: GiveDeps): Promise<GiveOutcome>;

// withdraw.ts
export async function withdrawPlan(database: VenueDb, scope: VenueScope, planId: string, deps: { env: Readonly<Record<string, string | undefined>>; now: number }): Promise<VenuePlanLine>;

// handover.ts: the only function in the console whose return value contains a code.
export function redeemLink(code: string): string;       // new URL("/redeem/" + encodeURIComponent(code), APP_ORIGIN).href (product-urls.ts:12-15)
export async function revealHandover(database: VenueDb, scope: VenueScope, planId: string, deps: { now: number }): Promise<{ code: string; link: string }>;

// send.ts
export async function deliverPlanEmail(database: VenueDb, scope: VenueScope, planId: string, deps: { mailer: VenueMailer; now: number }): Promise<VenuePlanLine>;
export async function correctAddress(database: VenueDb, scope: VenueScope, planId: string, email: unknown, deps: { now: number }): Promise<VenuePlanLine>;

// plan-email.ts: pure text builder (imports nothing from the database).
export function buildPlanEmail(input: { label: string; venueName: string; link: string; code: string }): { subject: string; html: string; text: string };

// mailer.ts: the only console importer of @/server/email.
export type VenueMailer = Readonly<{ configured: boolean; send(args: { to: string; subject: string; html: string; text: string }): Promise<{ accepted: boolean }> }>;
export function createVenueMailer(): VenueMailer;   // configured = emailConfigured (email.ts:12); accepted = ok && id && id !== "dev-no-resend" (the rule at settings.ts:646)

// reconcile.ts: the only writer of started_on, start_observed_at and plan_redeemed.
export async function reconcilePlans(database: VenueDb, scope: VenueScope, now: number): Promise<void>;        // never throws
export async function reconcilePlan(database: VenueDb, scope: VenueScope, planId: string, now: number): Promise<void>;   // never throws

// plan-edits.ts
export async function addWeddingDate(database: VenueDb, scope: VenueScope, planId: string, weddingDate: unknown, deps: { now: number }): Promise<VenuePlanLine>;

// members.ts: I5. With erasure, the only updater or deleter of organisation_members.
export async function changeMemberRole(database: VenueDb, scope: VenueScope, memberRef: string, role: unknown, deps: { now: number }): Promise<VenueStaffLine>;
export async function removeMember(database: VenueDb, scope: VenueScope, memberRef: string, deps: { now: number }): Promise<void>;

// invitation-secret.ts: the only place a token is minted or hashed.
export function mintInvitationSecret(): { token: string; tokenHash: string };     // token = "org-" + generateShareSecret() (share-token.ts:72-74); hash = sha256 hex of the token
export function hashInvitationToken(token: unknown): string | null;               // null unless isOrganisationInvitationToken(token)

// invitations.ts: the only inserter of organisation_members.
export async function inviteStaff(database: VenueDb, scope: VenueScope, input: unknown, deps: { mailer: VenueMailer; now: number }): Promise<VenueInvitationLine>;
export async function cancelInvitation(database: VenueDb, scope: VenueScope, invitationRef: string, deps: { now: number }): Promise<void>;
export async function previewInvitation(reader: VenueReader, token: unknown, now: number): Promise<{ state: "open"; venueName: string; role: VenueRole } | { state: "gone" }>;
export async function acceptInvitation(database: VenueDb, input: { token: unknown; userId: string; verifiedEmail: string }, deps: { now: number }): Promise<void>;
export async function writeOwnerInvitation(tx: VenueTx, organisation: OrganisationHandle, email: string, now: number): Promise<{ token: string; invitationId: string }>;   // directory only

// staff-email.ts: pure text builder plus the send-and-mark step shared with the directory.
export function buildInvitationEmail(input: { venueName: string; role: VenueRole; link: string }): { subject: string; html: string; text: string };
export async function sendInvitationEmail(database: VenueDb, organisation: OrganisationHandle, invitationId: string, to: string, token: string, venueName: string, role: VenueRole, deps: { mailer: VenueMailer; now: number }): Promise<boolean>;

// more-plans.ts
export async function askForMorePlans(database: VenueDb, scope: VenueScope, deps: { now: number }): Promise<{ askedOn: string }>;

// read.ts: every venue-facing read. Builds only through view-model.ts.
export async function loadFrame(database: VenueDb, scope: VenueScope, deps: { env: Readonly<Record<string, string | undefined>>; emailConfigured: boolean; now: number }): Promise<VenueConsoleFrame>;
export async function loadPlans(reader: VenueReader, scope: VenueScope, now: number): Promise<ReadonlyArray<VenuePlanLine>>;
export async function loadPlan(reader: VenueReader, scope: VenueScope, planId: string, now: number): Promise<VenuePlanDetail | null>;
export async function loadTeam(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueTeamView>;
export async function loadAccount(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueAccountView>;
export async function loadRecord(reader: VenueReader, scope: VenueScope, page: { before: number | null }): Promise<VenueRecordPage>;

// insights.ts and use-read.ts
export async function loadInsights(reader: VenueReader, scope: VenueScope, deps: { env: Readonly<Record<string, string | undefined>>; now: number }): Promise<VenueInsightsView>;
export function shownInsights(counts: InsightCounts, use: VenueUseView): VenueInsightsView;       // insights.ts; the code is in section 6.3
export function shownUse(input: ShownUseInput): VenueUseView;                                     // insights.ts; section 6.3
export function useCaptureOn(env: Readonly<Record<string, string | undefined>>): boolean;         // use-read.ts; the two conditions at sponsored-use/capture.ts:15-18 and :42
export function useCountedFrom(env: Readonly<Record<string, string | undefined>>): string | null; // use-read.ts; VENUE_USE_COUNTED_FROM when it is a calendar day, else null
export async function readUse(reader: VenueReader, scope: VenueScope, periods: ReadonlyArray<{ label: string; fromMs: number; toMs: number }>):
  Promise<ReadonlyArray<{ label: string; couples: number }>>;                                     // use-read.ts; the counts go to insights.ts and no further

// retention.ts: designed and tested; nothing schedules it.
export async function removeTypedAddresses(database: VenueDb, input: { cutoffMs: number }): Promise<{ removed: number }>;
export async function removeStaleInvitations(database: VenueDb, input: { cutoffMs: number }): Promise<{ removed: number }>;

// write.ts: the logic of the action wrapper, with no Next and no session, so the role matrix can be tested directly (section 5.0).
export type WriteContext = Readonly<{ demo: boolean; writesAllowed: boolean; scope: () => Promise<VenueScope | null> }>;
export async function runVenueWrite<T>(context: WriteContext, action: VenueAction, work: (scope: VenueScope) => Promise<T>): Promise<VenueResult<T, string>>;

// session.ts: the one console file that may import @/server/auth and @/server/db.
export async function currentVenueScope(): Promise<VenueScope | null>;   // getCurrentUser() (auth.ts:57) then resolveVenueScope(db, userId); wrapped in React cache() for one request

// test-support.ts: imported by tests only (pinned). Builds an isolated database and invented venues, staff and couples.
export async function consoleFixture(): Promise<ConsoleFixture>;         // freshFileDb() (memory-test-db.ts:75) with WAL, two venues, users, a capturing mailer, a fixed clock
```

`createVenueMailer` takes two optional arguments for tests, `(send = sendEmail, configured = emailConfigured)`, so the rule "a development send id is not an accepted send" can be tested without a provider.

Who may import what, beyond the general rule (each line is a pin in `structure.test.ts`):

| Capability | Only these may import it |
|---|---|
| `@/server/venue-issuance/store` | `issue.ts`, `withdraw.ts` (and the existing `src/server/venue-issuance/handler.ts`) |
| `readCode`, `readManifest`, `readback` from `@/server/venue-issuance/canonical` | `code-custody.ts`; `src/server/venue-directory/store.ts` may import `readManifest` and `readback` only |
| `readCanonicalVenueClaim` (`canonical.ts:93-131`, returns a user and a project) | nobody in the console or the directory |
| `readCodeForDelivery` | `handover.ts`, `send.ts` |
| `entitlements` table | `code-custody.ts`, `use-read.ts` |
| `compCodes` table | `reconcile.ts`, `use-read.ts` |
| `users` table | `read.ts`, `invitations.ts` |
| `organisations` insert or update | `src/server/venue-directory/store.ts` |
| `opLog`, `console.*` | `failure.ts` only (`opLog`); `console.*` nowhere (`src/server/operational-log-contract.test.mjs` counts it) |
| `@/server/email` | `mailer.ts` |
| the casts `as IssuePermit`, `as VenueScope`, `as OrganisationHandle` | `policy.ts`, `scope.ts` |

### 3.3 The one edit to the issuance store

`src/server/venue-issuance/store.ts` (67 lines, read in full). Lines 16 to 56, the transaction body, do not change. The wrapper is split so a caller that already holds a transaction can join it:

```ts
export async function executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback> {
  const command = parseIssuanceCommand(raw);
  return retryBusy(() => attempt(database, command, environment, now));
}
/** One attempt with no lock retry, for a caller that owns the outer transaction and its retry.
 *  On a database this begins a transaction. On a transaction it opens a savepoint. */
export async function executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback> {
  return attempt(database, parseIssuanceCommand(raw), environment, now);
}
function attempt(database: Pick<VenueIssuanceDb, "transaction">, command: IssuanceCommand, environment: IssuanceEnvironment, now: number): Promise<IssuanceReadback> {
  return database.transaction(async tx => { /* lines 16 to 56, unchanged */ }, { behavior: "immediate" });
}
```

Constraints on that edit: the file's text may not contain `venue-console`, `VENUE_CONSOLE_ENABLED`, or any of `@/server/auth`, `@clerk/`, `getCurrentUser`, `getActiveWorkspace`, `cookies()`, comments included (`src/lib/venue-console/flags.test.ts:47-78`), so the comment above stays neutral. Every existing case in `src/server/venue-issuance/store.test.ts` must pass unchanged (one case is added, section 9.5). The file is hash-pinned (`experience/critical-fixtures.json:3680`, read in this session; so are `store.test.ts` at `:3679` and `erasure.test.ts` at `:3675`, both edited by WP1; refresh in WP9, section 11). The route and the handler do not change.

Fallback, only if the nested call fails typechecking on the final code: keep the store untouched and pass the transaction through the typed adapter in `prove-atomicity.md` (`issuanceDatabaseInside(tx)`, which adds a `batch` that throws). Same runtime behaviour, one cast-free adapter, and the store's own `retryBusy` then wraps a savepoint, which is harmless because a busy error is raised at `BEGIN`, before the savepoint exists.

### 3.4 HQ's signed service

Copied from the issuance trio, never by editing it (`venue-map/signed-services.md` section 7; the issuance files are byte-identical pairs with Studio).

```ts
// src/lib/venue-directory/protocol.ts: pure. May import types and parsers from @/lib/venue-issuance/protocol and VenueStanding from @/lib/venue-console/model.
export const VENUE_DIRECTORY_PATH = "/api/internal/venue-directory";
export const MAX_DIRECTORY_BODY_BYTES = 4096;
export type DirectoryTerms = Readonly<{ revision: number; standing: VenueStanding; allowance: number;
  eligibility: { kind: "standard" | "founding" | "pilot"; startsAt: number; endsAt: number } }>;
export type DirectoryCommand =
  | { operation: "provision"; environment: IssuanceEnvironment; sponsor: { sponsorId: string; sponsorSlug: string; sponsorName: string }; terms: DirectoryTerms; owner: { email: string } }
  | { operation: "set_terms"; sponsorId: string; terms: DirectoryTerms }
  | { operation: "invite_owner"; sponsorId: string; owner: { email: string } }
  | { operation: "read_organisation"; sponsorId: string }
  | { operation: "read_plans"; sponsorId: string; reader: "reconcile" | "operator"; cursor: string | null };
export type DirectoryOrganisation = Readonly<{ version: 1; sponsorId: string; sponsorSlug: string; sponsorName: string; environment: IssuanceEnvironment;
  checkedAt: number; provisionedAt: number; terms: DirectoryTerms;
  allowanceYear: { startsOn: string; renewsOn: string; counted: number; remaining: number };
  members: { owners: number; coordinators: number; viewers: number };
  firstOwnerInvitation: "none" | "unsent" | "pending" | "expired" | "accepted";
  morePlansAskedOn: string | null }>;
export type DirectoryPlans = Readonly<{ version: 1; sponsorId: string; environment: IssuanceEnvironment; checkedAt: number;
  plans: ReadonlyArray<{ licenseCodeId: string; issuanceId: string; issuedAt: number; state: "available" | "claimed" | "withdrawn" | "conflict" }>;
  nextCursor: string | null; complete: boolean }>;
export type DirectoryErrorCode = "invalid" | "conflict" | "not_found" | "unavailable";
export class VenueDirectoryError extends Error { readonly code: DirectoryErrorCode; }
export function parseDirectoryCommand(value: unknown): DirectoryCommand;     // exact key sets, no optional keys; sponsor fields by the three patterns at protocol.ts:71-73; allowance an integer 0 to 10000
export function directoryCommandHash(command: Extract<DirectoryCommand, { operation: "provision" }>): string;   // sha256 over the canonical JSON with the address lowercased

// src/lib/venue-directory/service-auth.ts: a copy of src/lib/venue-issuance/service-auth.ts with the substitutions in venue-map/signed-services.md section 7.2.
export type DirectoryAuth = { secret: string; keyEpoch: string; otherSecrets: ReadonlyArray<string | undefined> };
export function validDirectoryAuth(config: DirectoryAuth): boolean;       // secret of 32 or more characters, epoch /^[A-Za-z0-9_-]{1,32}$/, and equal to none of otherSecrets
export function signDirectoryRequest(body: string, config: DirectoryAuth, now?: number): Record<string, string>;   // imported only by tests and the rehearsal
export function verifyDirectoryRequest(request: Request, body: string, config: DirectoryAuth, now?: number): boolean;
// label "venue-directory.v1"; headers x-venue-directory-timestamp, -epoch, -signature; window 300,000 ms; exact path; no query string.

// src/server/venue-directory/store.ts: the only writer of organisations.
export type DirectoryDeps = Readonly<{ mailer: VenueMailer; now: number; signedAt: number }>;   // signedAt: the verified x-venue-directory-timestamp, used only to derive the hq_view id
export async function executeVenueDirectory(database: VenueDb, raw: DirectoryCommand, environment: IssuanceEnvironment, deps: DirectoryDeps): Promise<DirectoryOrganisation | DirectoryPlans>;

// src/server/venue-directory/handler.ts: the check order of src/server/venue-issuance/handler.ts:8-34, with the directory's bound, verifier and parser.
export type VenueDirectoryService = { database: VenueDb; auth: DirectoryAuth; environment: IssuanceEnvironment; enabled: boolean; mailer: VenueMailer; now?: () => number };
export async function handleVenueDirectory(request: Request, service: VenueDirectoryService): Promise<Response>;

// src/app/api/internal/venue-directory/route.ts: env wiring only: dynamic "force-dynamic", runtime "nodejs", POST only.
// enabled = VENUE_DIRECTORY_ENABLED === "true" && VENUE_ISSUANCE_ENVIRONMENT is "internal_test" or "production".
// auth = { secret: VENUE_DIRECTORY_SECRET, keyEpoch: VENUE_DIRECTORY_KEY_EPOCH, otherSecrets: [VENUE_ISSUANCE_SECRET, SPONSOR_USAGE_SERVICE_SECRET, SPONSOR_REPORT_ASSERTION_SECRET] }.
```

The route needs no proxy change: `/api/internal/(.*)` is already public to Clerk and guarded by its own signature (`src/proxy.ts:180`). Directory files may import nothing from authentication (the pin at `flags.test.ts:69-78`, repeated for these three files).

### 3.5 Actions and pages

`src/server/actions/venue-console.ts` (`"use server"`) holds every console action (section 7.3). It is kept out of `src/server/actions/settings.ts` because that file may not contain a venue role (`src/server/venue-never-a-collaborator.test.ts:194-223`). Pages are listed in section 7.1.

---

## 4. Authorisation

### 4.1 How a request resolves the person, the venue and the role

Nothing from the client names a venue. There is no venue id in any route, form, cookie or action argument.

1. **Person.** `getCurrentUser()` (`src/server/auth.ts:57`) returns the internal `users.id` for the Clerk session. Pages are already behind the `/app` gate; each console page calls `requireAppAccessTasks()` first (`src/server/app-access.ts:35`), the convention `/app` pages follow (section 7.1 says what the parity test does and does not check).
2. **Venue and role.** `resolveVenueScope(db, userId)` runs one statement: `organisation_members` joined to `organisations` where `organisation_members.user_id = ?`. The unique index on `user_id` means at most one row. No row means no scope.
3. **Capability.** `venueRoleCan(scope.role, action)` (`src/lib/venue-console/model.ts:42-52`) answers whether the role may do it.
4. **Again inside the write.** Every write transaction begins with `reproveVenueScope(tx, scope)`, which re-reads the member row by `id`, `organisation_id` and `user_id` and takes the role from that read. A removal or demotion that committed first therefore wins, and the capability is checked again against the fresh role (the pattern of `authorizeStoredProject`, used at `src/server/actions/wedding-guests.ts:49-56`).
5. **Every statement carries the venue.** Each `WHERE` on an `organisation_*` table is `inOrganisation(table.organisationId, scope, eq(table.id, id))`. The static tenant gate checks this once the tables are governed (section 8.3).

### 4.2 What each person gets

| Who | Console pages | Console actions |
|---|---|---|
| Signed out | The `/app` gate sends them to sign in (unchanged) | Not reachable; if posted directly, `getCurrentUser()` throws in production (`src/server/auth.ts:51-55`, the throws at `:68` and `:79`) and the wrapper returns `unavailable` |
| Signed in, in no venue | `notFound()`: the same response as a console that is switched off | `{ ok: false, reason: "not_found" }` |
| In another venue, using this venue's ids | Their own venue's console; this venue's plan address renders `notFound()` | `not_found`, identical in every byte to the result for an id that does not exist |
| Removed since their last request | `notFound()` on the next request (I13) | `not_found`; a write already past step 3 fails at step 4 |
| Viewer | Home and Insights, both showing totals and the allowance and no couple. Give, Plans, one plan, Team, Account and the record render `notFound()` | `not_allowed` for every action. The role is checked before any id is looked up, so the answer never depends on whether an id exists |
| Coordinator | Home, Give, Plans, one plan, Insights; Team read only (names and roles, no addresses, no invitations, no record); Account read only. The record renders `notFound()` | Give, send again, correct an address, add a date, withdraw, reveal. Staff and account actions return `not_allowed` |
| Owner | Everything | Everything |
| HQ | No console session. Reads and terms through `venue-directory` only | None |

Which pages a role has is decided by one function, `placesFor(role)` in the policy module, and every page asks it before reading anything (section 7.1). The model has no capability for reading the staff list (`VENUE_ACTIONS`, `model.ts:20-30`), and the locked design draws Team and Account read only for a coordinator, so that reading is a delegated decision recorded as decision 22.

### 4.3 "Not found" for another venue's ids

There is no "forbidden" answer for an id. A lookup is always `id = ? AND organisation_id = <mine>`; zero rows produce `refuse("not_found")`. The tenant-isolation test serialises the result for another venue's real id and for a random id and asserts the two strings are equal, then asserts the other venue's rows are unchanged, then runs the same call as the other venue's owner and asserts it succeeds (so the refusals mean something; the method of `src/server/cross-tenant-negative.test.ts:178-240`).

### 4.4 A person in more than one venue

Cannot exist: the unique index refuses the second row (verified on an isolated database in this session, section 12 R1). Accepting an invitation while a member of another venue returns `already_member`, and the invitation stays open so it can be accepted after they are removed from the first venue. If the founder later wants one person in several venues, the change is: drop the index, add a server-verified selector, and add the venue to `resolveVenueScope`'s arguments. Nothing else in this design reads a venue from anywhere but `VenueScope`.

### 4.5 Membership of a venue is not membership of anything else

The console never writes `workspace_members` or `pending_invites` and never reads `workspaces` (pinned, I12). `getCurrentUser()` does provision the signed-in person's own personal workspace on first sight (`venue-map/auth-server.md`); that is the person's own space, not a couple's, and it is what lets a new staff member through the `/app` gate, which admits anyone with a membership row (`src/server/app-access.ts:53-67`).

---

## 5. Operations

### 5.0 The wrapper every console action runs through

`withVenueWrite(action, work)` in `src/server/actions/venue-console.ts`, modelled on `withGuestListWrite` (`src/server/actions/wedding-guests.ts:44-76`). Steps 1 to 5 and 7 are `runVenueWrite` in `src/server/venue-console/write.ts`, which takes its three facts as arguments so it runs in a test; `withVenueWrite` supplies them from `isDemoMode()`, `resolveVenueConsoleGate()` and `currentVenueScope`, and adds step 6. Order, with the result of each failure:

1. `isDemoMode()` (`src/lib/access-mode.ts:81-84`): `preview`. First, before identity, so review mode touches no database (the order `src/server/tasks-security-regression.test.mjs` asserts for other actions, per `venue-map/email.md`).
2. `resolveVenueConsoleGate().writesAllowed` (`flags.ts:46-51`): `switched_off`.
3. `currentVenueScope()`: no scope gives `not_found`.
4. `venueRoleCan(scope.role, action)`: `not_allowed`.
5. `work(scope)`: the service. It throws `VenueRefusal` for a typed refusal.
6. `revalidatePath("/app", "layout")` inside `try {} catch {}` (outside a request there is no cache, as at `wedding-guests.ts:62-66`). The `/app` segment is used because the documented layout form invalidates "the `layout.tsx` at that segment" and everything beneath it (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md:42`), the venue segment has no layout file (decision 26), and `src/app/app/layout.tsx` exists; the same call is already made at `src/server/actions/settings.ts:935`.
7. A `VenueRefusal` becomes `{ ok: false, reason, text: VENUE_REFUSAL_TEXT[reason], ...detail }` with `retryAt` as an ISO string. Anything else: `logVenueFailure(action, error)` and `unavailable`. The raw error is never returned, logged or sent anywhere: a Drizzle error's message carries the SQL parameters, which during issue include the bearer code (`prove-atomicity.md`, citing `node_modules/drizzle-orm/errors.js:10-20`).

Every service transaction is `withLockRetry(() => database.transaction(async tx => { ... }, { behavior: "immediate" }))`. Nothing that leaves the process (email) happens inside one.

### 5.1 Give one plan, and 5.2 give a batch of up to 25

One code path: one plan is a batch of one. Action `givePlansAction(input)`, capability `plans.issue`. Result `VenueResult<GiveOutcome, "limit_reached" | "standing_closed" | "issuing_unavailable" | "email_unavailable" | "too_many">`.

Before the transaction, once per server call and never repeated by the lock retry:

1. `validateGiveInput(raw)`. Failure: `invalid` with `field`.
2. `requestHash` = SHA-256 hex of `JSON.stringify(plans.map(p => [p.label, p.weddingDate, p.delivery]))`. The address is not in it (decision 10).
3. For each plan: `newPlanId()`, `newIssuanceId()`, `newLicenceCodeId()`, `code = generateCompCode("VENUE")` (`src/lib/comp-code.ts:55-76`; its output passes `parseIssuanceCommand`, 5,000 of 5,000 in `prove-critic-followups.md`), `venueCodeFingerprint(code)` (`src/lib/venue-issuance/protocol.ts`).
4. Read `resolveVenueConsoleGate(deps.env)` and `resolveVenueIssuanceSwitch(deps.env)`.

The transaction:

1. `reproveVenueScope(tx, scope)`.
2. Request-key lookup: `SELECT ... FROM organisation_plans WHERE organisation_id = ? AND request_key = ? ORDER BY request_ordinal`. If rows exist and their count and `request_hash` match, leave the transaction with those rows (a replay: nothing is written and no gate below is consulted, so a retry after the allowance filled still returns the original answer). If rows exist and differ: `invalid` with `field: "requestKey"`.
3. Read the organisation row (sponsor id, slug, name, environment, standing, allowance, eligibility, terms revision, joined day).
4. Read `created_at, withdrawn_at` for this venue's plans made since the earlier of (the allowance year's start, one day early to cover the timezone) and (`now - RATE_WINDOW_MS`). `countedInYear` and the recent list come from this one read.
5. `decideIssue(facts)`. A refusal throws; nothing has been written.
6. For each plan in order, `mintPlan(tx, permit, manifest, code, now)`. `mintPlan` is private to `issue.ts`, takes the `IssuePermit`, and is the only place `executeVenueIssuanceOnce` is called for an issue. The manifest: `version 1`, the plan's `issuanceId`, `sponsorId`, `sponsorSlug`, `sponsorName` from the organisation row, `environment: permit.environment`, `issuedAt: now`, `eligibility: { kind, reference: eligibilityReference(sponsorId, termsRevision), startsAt, endsAt }`, `tier: "wedding"`, `durationDays: 548`, `codes: [{ licenseCodeId, codeFingerprint }]`; the command's `codes: [{ licenseCodeId, code }]`. The store writes the code row and the receipt on a savepoint (`store.ts:19-34`). Its readback is discarded here: it carries the fingerprint.
7. One `INSERT INTO organisation_plans` with all the rows (`send_state 'none'`, `created_at = now`).
8. One `recordVenueEvent` per plan: `plan_issued`, actor the member, `planId`, payload `{ delivery, batchSize }`.

Commit. About 8 statements per plan plus 5, so about 205 for 25.

After the commit, for each plan given by email, in order: `deliverPlanEmail` (5.3). A send that is not accepted does not undo the plan: the line comes back as `send_failed`. On a replay the same step runs only for email plans whose `send_state` is still `none`, which resumes a send that never happened and never repeats one that did.

The result is the lines built from the inserted values. It holds no code. The screen that shows a link and a code calls 5.4.

A `VenueIssuanceError` from the store inside step 6 is a fault, not a refusal: the policy module has already checked everything the store checks except a code collision, and a collision rolls the whole request back and the next attempt mints fresh codes.

### 5.3 Send or resend the email

Action `sendPlanAction(planId)`, capability `plans.resend`. Result `VenueResult<VenuePlanLine, "cooldown" | "already_started" | "already_withdrawn" | "not_emailed" | "email_unavailable" | "send_failed">`.

1. `deps.mailer.configured` false: `email_unavailable` ("email not set up"). Nothing is written.
2. `reconcilePlan` for this plan, so a plan that has just been started is not emailed.
3. Claim, in one transaction: `reproveVenueScope`; count this venue's `plan_sent` and `plan_resent` entries in the last hour (at or over `SEND_MAX_PER_HOUR`: `rate_limited`); then
   `UPDATE organisation_plans SET send_attempt_id = ?, send_claimed_at = ? WHERE id = ? AND organisation_id = ? AND delivery = 'email' AND recipient_email IS NOT NULL AND withdrawn_at IS NULL AND start_observed_at IS NULL AND (send_claimed_at IS NULL OR send_claimed_at <= ? /* now - SEND_CLAIM_STALE_MS */) AND (send_state <> 'sent' OR last_sent_at <= ? /* now - RESEND_COOLDOWN_MS */) RETURNING label, recipient_email, issuance_id, licence_code_id, last_sent_at`.
   No row: read the plan by id and venue to name the reason: absent `not_found`; `delivery = 'code'` or no address `not_emailed`; started `already_started`; withdrawn `already_withdrawn`; otherwise `cooldown` with `retryAt` (`resendAvailableAtMs`, `model.ts:121-128`, or the claim's expiry).
4. Outside any transaction: `code = readCodeForDelivery(database, plan)`; `buildPlanEmail({ label, venueName, link: redeemLink(code), code })`; `mailer.send(...)`. The link and the code sit after the first 120 characters of the text body, because the development preview prints that much (`src/server/email.ts:38-48`, the 120 characters at `:46`).
5. Settle, in one transaction: `UPDATE organisation_plans SET send_state = ?, last_sent_at = ?, send_failed_at = ?, send_attempt_id = NULL, send_claimed_at = NULL WHERE id = ? AND organisation_id = ? AND send_attempt_id = ?`. If it changed one row, write `plan_sent` (accepted, and never sent before), `plan_resent` (accepted, sent before) or `plan_send_failed`. Not accepted returns `send_failed`.
6. If step 5 itself fails after the email left, return `unavailable` with the text "We could not confirm that email. Check the plan before sending again." The claim expires after two minutes. This is the "delivery unconfirmed" rule the project invite already follows (`src/server/actions/settings.ts:683-714`, cited from `venue-map/audit-tests.md`).

"Sent" means accepted for sending. There is no bounce signal (`venue-map/email.md`), and no screen may say "delivered". The email's wording promises neither a sender name nor a term.

### 5.4 Reveal the code or link to copy

Action `revealHandoverAction(planId)`, capability `plans.handover`. Result `VenueResult<{ code: string; link: string }, "already_started" | "already_withdrawn">`. This is the only result type in the console with a key named `code`.

1. `reconcilePlan`.
2. Read the plan by id and venue: absent `not_found`; withdrawn `already_withdrawn`; started `already_started`.
3. `code = readCodeForDelivery(database, plan)`.
4. One transaction: `reproveVenueScope`; `recordVenueEvent` `plan_handover_read`, actor the member, `planId`.
5. Only after that commit, return `{ code, link: redeemLink(code) }`.

The link is shown as text to copy and is never an anchor: opening it while signed in redeems the plan (`src/app/redeem/[code]/page.tsx:47-54`). The client keeps it in component state only: never a URL, never storage. Allowed in every standing.

### 5.5 Withdraw

Action `withdrawPlanAction(planId)`, capability `plans.withdraw`. Result `VenueResult<VenuePlanLine, "already_started" | "already_withdrawn" | "issuing_unavailable" | "sending">`. Standing, allowance and the eligibility window are not consulted: a cancelled venue can still withdraw.

1. `resolveVenueIssuanceSwitch(deps.env)` off: `issuing_unavailable` (ADR-009 lines 76-83 require the issuance switch for a withdrawal).
2. The transaction:
   1. `reproveVenueScope`.
   2. Read the plan by id and venue: absent `not_found`; `withdrawn_at` set `already_withdrawn`; `start_observed_at` set `already_started`; a live send claim `sending` with `retryAt`.
   3. `readManifestFor(tx, plan.issuanceId)`; an environment other than the switch's: `issuing_unavailable`.
   4. `executeVenueIssuanceOnce(tx, { operation: "withdraw", issuanceId, manifestHash, licenseCodeId }, environment, now)` (`store.ts:38-54`). It sets the code's expiry to zero and writes the withdrawal receipt.
   5. `UPDATE organisation_plans SET withdrawn_at = ? WHERE id = ? AND organisation_id = ? AND withdrawn_at IS NULL AND start_observed_at IS NULL`; anything but one row throws.
   6. `recordVenueEvent` `plan_withdrawn`, actor the member, `planId`.
3. If step 2.4 threw `VenueIssuanceError` with `already_claimed`, the transaction has rolled back: run `reconcilePlan` and return `already_started`. Any other store error is `unavailable`.

The plan returns to the allowance by itself, because a withdrawn plan is not counted (policy).

### 5.6 Reconcile started plans

`reconcilePlans(database, scope, now)` is called at the top of every console page that shows a plan or a total (Home, Plans, one plan, Insights) and `reconcilePlan` before each plan action. It is a plain database function: no cookies, no revalidation, and it never throws (a bare `catch` that calls `logVenueFailure("reconcile", error)`; precedent `markVenueEntitlementReached`, `src/server/db/venue-welcome.ts:114-140`, from the proof). It runs whenever a console page renders, which is only when the console is switched on. There is no scheduled job in v1.

1. **Hint, one statement.** Find this venue's unsettled plans whose code row has moved:
   `SELECT p.id, p.issuance_id, p.licence_code_id FROM comp_codes c INNER JOIN organisation_plans p ON p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END WHERE p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL AND (c.redeemed <> 0 OR c.expires_at IS NOT NULL)`.
   The `CASE WHEN json_valid(...)` guard is required. `comp_codes.notes` is not always JSON: an operator comp code stores whatever note was typed (`src/server/actions/comp.ts:67-75`, `notes: input.notes ?? null` at `:73`), and SQLite's `json_extract` on free text raises "malformed JSON" for the whole statement. Run in this session with the App's libSQL client on an in-memory database (`_work/probe-json-hint.mjs` in the proof folder): the unguarded hint failed with `SQLITE_ERROR: malformed JSON` as soon as one free-text note existed; the guarded hint returned the venue plan and kept the plan `SCAN c` then `SEARCH p USING INDEX` on the licence code. Without the guard, one typed note anywhere in the deployment would stop every venue's reconcile, silently, because reconcile never throws. `reconcile.test.ts` seeds a comp code with free-text notes and asserts the hint still finds the plan.
   It projects no column of `comp_codes`. `comp_codes` has no index on that JSON path, so the statement must be driven from `comp_codes` and probe `organisation_plans` by its unique licence code index; if the planner chooses the other order, write the join as `comp_codes c CROSS JOIN organisation_plans p` with the same conditions in `WHERE`, which fixes the order in SQLite. `reconcile.test.ts` asserts the plan with `EXPLAIN QUERY PLAN`. A claimed code always has `redeemed = 1` and a withdrawn one always has an expiry (`canonical.ts:75-80`, `store.ts:49`), so the hint misses neither. It is only a hint: nothing is written from it. `reconcilePlan` skips the hint and goes straight to step 2 for its one plan.
2. **Authority, per hinted plan.** `readCanonicalState(database, plan, now)` in `code-custody.ts`: `readManifest`, then `readback` for the capacity (four statements for a one-code manifest), and for `claimed` one more read, `select({ startedAt: entitlements.startedAt }).from(entitlements).where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + code)))`, carrying an `// isolation-ok:` comment that says why it crosses tenants and that it projects the timestamp only (`prove-started-day.md`). The code is used as a parameter and returned to nobody.
3. **Claimed.** One transaction: `UPDATE organisation_plans SET start_observed_at = ?, started_on = ? WHERE id = ? AND organisation_id = ? AND start_observed_at IS NULL AND withdrawn_at IS NULL`. If one row changed and a start instant was found, `recordVenueEvent` `plan_redeemed`, actor `{ kind: "couple" }`, `planId`, `occurredOn: startedOnFromInstant(startedAtSeconds)`, empty payload. If the grant was already erased there is no instant: `started_on` stays null, no entry is written, and the plan reads "started" with no day.
4. **Withdrawn by HQ** (through the signed route, not the console). One transaction: `UPDATE ... SET withdrawn_at = ? WHERE ... withdrawn_at IS NULL AND start_observed_at IS NULL`, then `plan_withdrawn` with actor `{ kind: "hq" }`.
5. **Conflict or any error** for one plan: logged by name, the plan stays unsettled, the others continue.

The unique partial index means a second `plan_redeemed` for a plan cannot be stored even if two page loads race.

### 5.7 Invite

Action `inviteStaffAction({ email, role })`, capability `staff.manage`. Result `VenueResult<VenueInvitationLine, "already_member" | "already_invited" | "email_unavailable" | "team_full">`.

1. Parse: the address lowercased and matched against the App's address pattern; the role one of `VENUE_ROLES`. Failure: `invalid` with `field`.
2. `mailer.configured` false: `email_unavailable`; nothing is written. A token that cannot be delivered is never minted.
3. `mintInvitationSecret()`.
4. The transaction: `reproveVenueScope`; a current member whose `users.email` equals the address (`organisation_members` joined to `users`, by venue): `already_member`; an invitation for this address sent inside `INVITATION_RESEND_COOLDOWN_MS`: `already_invited` with `retryAt`; an older or expired one: `UPDATE` it with the new `token_hash`, `role`, `expires_at = now + INVITATION_TTL_MS`, inviter (this rotates the link; the old one stops working); none: check `MAX_MEMBERS` and `MAX_PENDING_INVITATIONS` (`team_full`) and `INSERT`. Then `staff_invited`, actor the member, payload `{ role }`. The address is not in the entry.
5. After the commit: `sendInvitationEmail`. The link is `new URL("/invite/" + token, APP_ORIGIN).href`. If accepted, `UPDATE organisation_invitations SET last_sent_at = ? WHERE id = ? AND organisation_id = ? AND token_hash = ?`. If not, the line comes back with state `unsent` and the owner can invite the same address again at once.

The token exists in memory and in the email body. It is in no row, no entry, no result and no log.

### 5.8 Cancel an invitation

Action `cancelInvitationAction(invitationRef)`, capability `staff.manage`. One transaction: `reproveVenueScope`; `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ? RETURNING role`; no row: `not_found`; then `staff_invitation_cancelled` with `{ role }`. The link stops working because its hash is gone.

### 5.9 Accept an invitation

Action `acceptVenueInvitationAction(token)`, called from the venue component on `/invite/<token>`. It does not use `withVenueWrite`, because the person has no scope yet. Result `VenueResult<{ next: string }, "wrong_address" | "unverified" | "already_member" | "team_full">`.

1. `isDemoMode()`: `preview`.
2. `resolveVenueConsoleGate().writesAllowed`: `switched_off`.
3. `hashInvitationToken(token)` null: `not_found`.
4. `clerkCurrentUser()` (as `settings.ts:788`): none gives `not_allowed`; the page sends signed-out visitors through `inviteAuthUrl` first (`src/lib/auth/invite-intent.ts:8-12`).
5. The verified primary address, by the project rule (`settings.ts:791-799`): missing or unverified gives `unverified`.
6. `hasAccountDeletionStartedWith(db, clerkUser.id)` (`src/server/account-deletion-lifecycle.ts:27-37`): true gives `not_found`. An account being deleted must not join anything.
7. `userId = await getCurrentUser()`. This provisions the person, which is what admits them at the `/app` gate afterwards (4.5).
8. `acceptInvitation(db, { token, userId, verifiedEmail }, { now })`, one transaction:
   1. `SELECT id, organisation_id, email, role, expires_at FROM organisation_invitations WHERE token_hash = ?`, with an `// isolation-ok:` comment: the token is the proof, and there is no venue to scope by until it is found. No row, or `expires_at <= now`: `not_found` (unknown, cancelled and expired are one answer).
   2. `email` differs from the lowercased verified address: `wrong_address`.
   3. `SELECT organisation_id FROM organisation_members WHERE user_id = ?`. Same venue: delete the invitation and finish (a repeated accept succeeds). Another venue: `already_member`.
   4. Member count at `MAX_MEMBERS`: `team_full`.
   5. `INSERT INTO organisation_members` (`newMemberId()`, role from the invitation).
   6. `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ?`.
   7. `staff_joined`, actor the new member, payload `{ role }`.
9. `revalidatePath("/app", "layout")` (as `settings.ts:935`), then return `{ next: "/app/venue" }`.

GET on the invitation page only previews (`previewInvitation`): the venue's name and the role, or "no longer active". It never consumes the invitation and never shows the address.

### 5.10 Change a role, and 5.11 remove a person

Actions `changeStaffRoleAction(memberRef, role)` and `removeStaffAction(memberRef)`, capability `staff.manage`. Result reasons `last_owner`, plus the common ones. Both go through one private function `applyMembershipChange(tx, scope, memberRef, nextRole | null, now)`:

1. `reproveVenueScope`, and `staff.manage` again on the fresh role.
2. `SELECT id, user_id, role FROM organisation_members WHERE organisation_id = ?` (all of them; a venue has at most 50).
3. The target by `memberRef`: absent `not_found`.
4. Same role: finish with no write.
5. `wouldLeaveNoOwner(members, { userId: target.userId, nextRole })` (`model.ts:60-68`): true gives `last_owner`.
6. `UPDATE organisation_members SET role = ? WHERE id = ? AND organisation_id = ?`, or `DELETE ... WHERE id = ? AND organisation_id = ?`.
7. `staff_role_changed` with `{ from, to }`, or `staff_removed` with `{ role }`; `subjectUserId` is the target.

Because the transaction is `BEGIN IMMEDIATE`, two owners acting on each other run one after the other, and the second sees the first's result at step 2. An owner may remove or demote themselves unless they are the last. A removed person's access ends at their next request (4.1).

The one path that can leave a venue with no owner is account erasure, which is never blocked. The venue then shows in the directory with `owners: 0`, and HQ repairs it with `invite_owner` (5.13).

### 5.12 Three small plan and account actions

- **Correct an address** (`correctAddressAction(planId, email)`, `plans.resend`): the plan must be by email, not started, not withdrawn, with no live send claim. One transaction: `UPDATE ... SET recipient_email = ?, send_state = 'none', last_sent_at = NULL, send_failed_at = NULL`, then `plan_address_corrected` (no address in the entry). It sends nothing; the coordinator then sends (5.3), which the hourly send limit bounds.
- **Add the wedding date** (`addWeddingDateAction(planId, date)`, `plans.issue`): the date must be a real calendar day (`invalid` with `field: "weddingDate"`). `UPDATE ... SET wedding_date = ? WHERE id = ? AND organisation_id = ? AND wedding_date IS NULL AND withdrawn_at IS NULL AND start_observed_at IS NULL`; no row changed and the plan exists: `already_set`, `already_started` or `already_withdrawn`, read from the row. Then `plan_date_added`. There is no edit and no clear, as in the locked design. It changes nothing about the couple's term and nothing on screen may say it does (ADR-009 section 5 is not approved).
- **Ask for more plans** (`askForMorePlansAction()`, `billing.manage`): if a `more_plans_asked` entry exists in the current allowance year, `already_asked` with its day; otherwise write the entry. Nothing is sent to anyone: HQ sees `morePlansAskedOn` the next time it reads the organisation. No price, no checkout, no promise of a reply.

### 5.13 HQ's calls through `venue-directory`

`POST /api/internal/venue-directory`. The handler's order and statuses are the issuance handler's (`src/server/venue-issuance/handler.ts:8-34`): disabled or misconfigured 503 `unavailable`; over `MAX_DIRECTORY_BODY_BYTES` 413 `invalid`; wrong content type or undecodable body 400 `invalid`; bad signature 401 `unauthorized`; unparseable command 400 `invalid`; then the store, whose errors map `invalid` 400, `not_found` 404, `conflict` 409, `unavailable` 503. Every response is JSON with `cache-control: no-store`. Nothing is logged. No response ever holds an invitation link or token, an address, a code, a fingerprint, a manifest hash, a label, a wedding date, a user, a project or a started day.

There is no nonce on these routes, so a signed request can be replayed for five minutes either side of its timestamp (`venue-map/signed-services.md` section 2.5). Every command below is therefore safe to replay, including an older one after a newer one.

**provision** (creating the venue is its approval; there is no self sign-up).
1. `command.environment` must equal the service environment: else `invalid`.
2. `mintInvitationSecret()` outside the transaction.
3. The transaction: `SELECT id, provision_hash FROM organisations WHERE sponsor_id = ?`. Found with the same `directoryCommandHash`: a replay, write nothing, send nothing. Found with a different hash: `conflict`. A slug already held by another sponsor: `conflict`. Otherwise `INSERT INTO organisations` (`newOrganisationId()`, `kind 'venue'`, the sponsor fields, the environment, the terms, `provision_hash`, `joined_on` = the Irish calendar day of `now`), `writeOwnerInvitation(tx, organisation, ownerEmail, now)` (role `owner`, `invited_by_kind 'hq'`, seven days), and `staff_invited` with actor `{ kind: "hq" }` and `{ role: "owner" }`.
4. After the commit, first time only: `sendInvitationEmail` through the injected mailer. If email is not set up the venue still exists and the readback says `firstOwnerInvitation: "unsent"`.
5. Return the organisation readback.

**set_terms** (standing, eligibility window and allowance; the whole terms object is replaced).
The transaction: the organisation by sponsor id (`not_found`). `revision` greater than stored: `UPDATE organisations SET standing, allowance, eligibility_kind, eligibility_starts_at, eligibility_ends_at, terms_revision, updated_at WHERE id = ? AND terms_revision < ?`, then `standing_changed` with `{ from, to }` if the standing differs and `terms_changed` if the allowance or the window differ, both with actor `hq`. `revision` equal and every value equal: no write. Equal with different values, or lower: `conflict`. Return the readback. Nothing already given is touched by any standing.

**invite_owner** (for a venue with no owner: the first invitation lapsed or was never sent, or the only owner was erased).
The transaction: the organisation (`not_found`); any owner exists: `conflict`; an HQ owner invitation for the same address sent inside the cooldown: no write and no send (the replay case); otherwise delete this venue's HQ owner invitations, `writeOwnerInvitation`, `staff_invited`. Then send.

**read_organisation.** No writes. The readback type in section 3.4: terms, the allowance year with `counted` and `remaining` (the same policy functions the console uses), member counts by role, `firstOwnerInvitation` (`accepted` when any owner exists; else from the HQ owner invitation row: `pending` when sent and unexpired, `unsent` when never accepted for sending, `expired`, or `none`), and `morePlansAskedOn`.

**read_plans.** Fifty plans a page, ordered by `(created_at, licence_code_id)`; the cursor is the last pair. For each plan: `readManifest` and `readback` (`canonical.ts:39-83`) give `issuedAt` and the state; a manifest whose `sponsorId` is not this venue's, or any integrity error, gives `state: "conflict"` for that plan only, so one damaged row cannot hide the rest. `complete` is true on the last page.

**The HQ support view entry.** When `reader` is `"operator"` and `cursor` is null, the store first writes `hq_view` (actor `hq`, empty payload) with `id = derivedEventId(organisationId, "hq_view", String(signedAt))`, inserted `ON CONFLICT DO NOTHING`, so a replay of the same signed request writes once. If that write fails the read returns `unavailable`: no view without its entry. `reader: "reconcile"` writes nothing, so an automated HQ job does not fill a record the venue's owners read. `read_organisation` writes nothing either: it returns counts, not plans.

HQ ending a started plan is not a directory operation and is not built here (ADR-009 line 96 keeps that in HQ).

### 5.14 Reasons and their sentences

`VENUE_REFUSAL_TEXT` in `src/lib/venue-console/result.ts`. Plain, sentence case, no promise of a term, a sender, a price or a reply. `<...>` is filled by the screen from `left`, `limit` and `retryAt`.

| Reason | Sentence |
|---|---|
| `preview` | This is a sample venue. Changes are not saved. |
| `switched_off` | This is not available right now. Nothing was changed. |
| `not_found` | That could not be found. |
| `not_allowed` | Your role does not include this. |
| `invalid` | Check the marked field and try again. |
| `rate_limited` | That is a lot in one hour. Try again after <time>. |
| `unavailable` | That did not go through. Nothing was changed. Try again. |
| `limit_reached` | You have <left> of your <limit> plans left this year. You can ask for more. |
| `standing_closed` | This venue's account is closed, so new plans cannot be given. Plans already given still work. |
| `issuing_unavailable` | New plans cannot be made right now. Plans already given still work. |
| `email_unavailable` | Email is not set up here yet. Give the plan as a link and a code instead. |
| `too_many` | Give up to 25 plans at a time. |
| `cooldown` | This was sent recently. You can send it again after <time>. |
| `send_failed` | The email was not accepted for sending. Check the address and try again. |
| `sending` | An email for this plan is on its way out. Try again in a moment. |
| `not_emailed` | This plan was not given by email. |
| `already_started` | This couple has already started their plan. |
| `already_withdrawn` | This plan has already been withdrawn. |
| `already_set` | This plan already has a wedding date. |
| `already_member` | That person is already on a venue's team. |
| `already_invited` | An invitation went to that address recently. You can send another after <time>. |
| `team_full` | This team is full. Remove someone or cancel an invitation first. |
| `last_owner` | A venue always keeps one owner. Make someone else an owner first. |
| `wrong_address` | This invitation was sent to a different address. Sign in with that address. |
| `unverified` | Verify your email address, then open the invitation again. |
| `already_asked` | You asked on <day>. |

---

## 6. What a venue receives

### 6.1 The rules

1. Every object a venue receives is built in `src/lib/venue-console/view-model.ts` by a builder that copies named keys one at a time, in the manner of `toVenuePlanView` (`src/lib/venue-console/model.ts:194-211`). Each type has an exported key list. No builder spreads a row.
2. One response is exempt from the key rules: the `{ code, link }` that `revealHandover` returns (section 5.4). It is never part of a list, a page render or another type.
3. What a role may not see is absent from the data, not hidden by the screen (the rule `forViewer` already follows, `src/lib/venue-console/review-fixture.ts:148-150`).
4. No venue response holds a user id. Staff are named by `memberRef` (`organisation_members.id`), invitations by `invitationRef`, plans by `id` (`organisation_plans.id`).
5. Every key below was checked by eye against `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`); `payload-allowlist.test.ts` checks them by machine. Keys to avoid when extending: anything containing `code`, `token`, `task`, `note`, `file`, `message`, `activity`, `rank`.

### 6.2 The types

```ts
import type { VenueEventKind, VenuePlanState, VenueRate, VenueRole, VenueStanding, VenueTotal } from "./model";

export type VenueDay = string;       // a calendar day, "2027-04-14"
export type VenueInstant = string;   // an ISO instant
export type VenuePlace = "home" | "give" | "plans" | "insights" | "team" | "record" | "account";

// ── The frame: on every page ─────────────────────────────────────────────
export const VENUE_ALLOWANCE_KEYS = ["limit", "given", "left", "yearStart", "renewsOn", "moreAsked"] as const;
export type VenueAllowanceView = Readonly<{
  limit: number;            // organisations.allowance
  given: number;            // countedInYear (policy)
  left: number;             // allowanceLeft (policy)
  yearStart: VenueDay;      // allowanceYear(joined_on, Irish today).start
  renewsOn: VenueDay;       // allowanceYear(...).renews
  moreAsked: boolean;       // a more_plans_asked entry exists in this allowance year
}>;

export const VENUE_SHELF_KEYS = ["made", "given", "started", "waiting", "ready", "sent", "notDelivered", "withdrawn"] as const;
export type VenueShelfView = Readonly<{
  made: number; given: number; started: number; waiting: number;
  ready: number; sent: number; notDelivered: number; withdrawn: number;
}>;   // all time, counted from the same lines the reader is sent. Only for a role that holds plans.view.

export const VENUE_FRAME_KEYS = ["now", "sample", "venue", "viewer", "places", "standing", "issuing", "email", "allowance", "shelf"] as const;
export type VenueConsoleFrame = Readonly<{
  now: VenueInstant;
  sample: boolean;                                              // review and demo
  venue: Readonly<{ name: string; since: VenueDay }>;           // organisations.name, joined_on
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  places: readonly VenuePlace[];                                // placesFor(role) (policy)
  standing: VenueStanding;                                      // standingShownTo(role, standing) (policy)
  issuing: Readonly<{ available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" }>;
  email: Readonly<{ available: boolean }>;
  allowance: VenueAllowanceView;
  shelf: VenueShelfView | null;                                 // null for a viewer
}>;

// ── A plan in a list ─────────────────────────────────────────────────────
export const VENUE_PLAN_LINE_KEYS = ["id", "label", "weddingDate", "delivery", "state", "madeAt", "startedOn", "withdrawnAt",
  "resendAvailableAt", "runsUntilAtLeast", "daysLeftAtLeast", "next"] as const;
export type VenuePlanLine = Readonly<{
  id: string;
  label: string;
  weddingDate: VenueDay | null;
  delivery: "email" | "code";
  state: VenuePlanState;
  madeAt: VenueInstant;
  startedOn: VenueDay | null;              // may be null on a started plan (section 5.6, step 3)
  withdrawnAt: VenueInstant | null;
  resendAvailableAt: VenueInstant | null;  // only while a sent plan is inside its cooldown; otherwise null
  runsUntilAtLeast: VenueDay | null;       // null until started, and null when the start day is not known
  daysLeftAtLeast: number | null;
  next: "fix_address" | "copy_link" | "send_again" | "none";
}>;

// ── One plan ─────────────────────────────────────────────────────────────
export const VENUE_PLAN_DETAIL_KEYS = [...VENUE_PLAN_LINE_KEYS, "recipientEmail", "sentAt", "failedAt", "madeBy", "withdrawnBy",
  "sharedTimeline", "canResend", "canWithdraw", "canHandOver", "canCorrectAddress", "canAddDate"] as const;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null;           // the address the venue typed; null for a handed-over plan and once removed
  sentAt: VenueInstant | null;             // accepted for sending. Never "delivered"
  failedAt: VenueInstant | null;
  madeBy: string;                          // a staff name, or "A former member"
  withdrawnBy: string | null;              // a staff name, "Signal Studio", or "A former member"
  sharedTimeline: null;                    // no consent model exists; the field cannot be anything else
  canResend: boolean; canWithdraw: boolean; canHandOver: boolean; canCorrectAddress: boolean; canAddDate: boolean;
}>;

// ── Insights (all a viewer is sent besides the frame) ────────────────────
export type VenueDaysMeasure = Readonly<{ withheld: true } | { withheld: false; days: number }>;
export type VenueUseView =
  | Readonly<{ state: "not_counted" }>     // capture is off, or no counted-from day is set
  | Readonly<{ state: "too_few" }>         // fewer than USE_STARTED_PLANS_MIN started plans
  | Readonly<{ state: "counted"; countedFrom: VenueDay; countedThrough: VenueDay;
      days: ReadonlyArray<Readonly<{ day: VenueDay; planning: boolean }>>;          // closed Irish days only
      weeks: ReadonlyArray<Readonly<{ weekStart: VenueDay; planning: boolean }>>;   // whole Irish weeks only
    }>;
export const VENUE_INSIGHTS_KEYS = ["totals", "startedRate", "byDelivery", "typicalDaysToStart", "use"] as const;
export type VenueInsightsView = Readonly<{
  totals: Readonly<{ given: number; withdrawn: number; started: VenueTotal; waiting: VenueTotal }>;
  startedRate: VenueRate;
  byDelivery: Readonly<{ emailed: VenueRate; handed: VenueRate }>;
  typicalDaysToStart: VenueDaysMeasure;
  use: VenueUseView;
}>;

// ── Team, account, record ────────────────────────────────────────────────
export const VENUE_STAFF_LINE_KEYS = ["memberRef", "name", "initials", "role", "email", "joinedOn", "you", "lastOwner"] as const;
export type VenueStaffLine = Readonly<{
  memberRef: string; name: string; initials: string; role: VenueRole;
  email: string | null;                    // the member's own account address, sent to owners only; null for everyone else
  joinedOn: VenueDay; you: boolean; lastOwner: boolean;
}>;
export const VENUE_INVITATION_LINE_KEYS = ["invitationRef", "email", "role", "sentOn", "expiresOn", "by", "state"] as const;
export type VenueInvitationLine = Readonly<{
  invitationRef: string; email: string; role: VenueRole; sentOn: VenueDay | null; expiresOn: VenueDay;
  by: string;                              // a staff name, "Signal Studio", or "A former member"
  state: "pending" | "unsent" | "expired";
}>;
export const VENUE_TEAM_KEYS = ["staff", "invitations", "canManage", "recent"] as const;
export type VenueTeamView = Readonly<{
  staff: readonly VenueStaffLine[];
  invitations: readonly VenueInvitationLine[];       // owners only; empty for everyone else
  canManage: boolean;
  recent: readonly VenueRecordEntry[] | null;        // the newest ten entries, owners only; null for everyone else
}>;
export const VENUE_ACCOUNT_KEYS = ["standing", "since", "allowance", "owners", "moreAskedOn", "canAsk"] as const;
export type VenueAccountView = Readonly<{
  standing: VenueStanding; since: VenueDay; allowance: VenueAllowanceView;
  owners: ReadonlyArray<Readonly<{ name: string }>>; moreAskedOn: VenueDay | null; canAsk: boolean;
}>;
export const VENUE_RECORD_ENTRY_KEYS = ["at", "dayOnly", "actor", "kind", "text", "planRef"] as const;
export type VenueRecordEntry = Readonly<{
  at: VenueInstant | VenueDay; dayOnly: boolean; actor: string; kind: VenueEventKind; text: string; planRef: string | null;
}>;
export const VENUE_RECORD_PAGE_KEYS = ["entries", "older"] as const;
export type VenueRecordPage = Readonly<{ entries: readonly VenueRecordEntry[]; older: number | null }>;   // older: the cursor for the next page
```

One builder per type (`toVenueConsoleFrame`, `toVenuePlanLine`, `toVenuePlanDetail`, `toVenueInsightsView`, `toVenueStaffLine`, `toVenueInvitationLine`, `toVenueTeamView`, `toVenueAccountView`, `toVenueRecordEntry`, `toVenueRecordPage`), each taking an input of the same type and returning a new object with exactly the listed keys. `src/server/venue-console/read.ts` and `review-fixture.ts` may return these types only through those builders (pinned: neither file contains an object literal typed as a view without a `toVenue` call; `payload-allowlist.test.ts` is the behavioural proof).

What each role is sent:

| | Owner | Coordinator | Viewer |
|---|---|---|---|
| Frame | yes, true standing, shelf | yes, `payment_due` and `pilot` shown as `active`, shelf | yes, the same substitution, `shelf: null` |
| Plan lines and one plan | yes | yes | never built |
| Insights | yes | yes | yes |
| Team | staff with addresses, invitations, the newest record entries | staff names and roles only: `email: null`, `invitations: []`, `recent: null` | never built |
| Account | yes, `canAsk: true` | yes, read only, `canAsk: false` | never built |
| Record | yes | never built | never built |

### 6.3 The suppression rules, as code

The edited `venueRate` in `model.ts` (replacing `:258-263`). The added condition is the numerator; a negative numerator is covered by it.

```ts
/** A rate is withheld when fewer than five couples are in it, or when it describes fewer than three of them. */
export function venueRate(numerator: number, denominator: number): VenueRate {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) ||
      denominator < WITHHOLD_RATE_UNDER || numerator < WITHHOLD_BEHAVIOUR_UNDER || numerator > denominator) return { withheld: true };
  return { withheld: false, numerator, denominator, percent: Math.round((numerator / denominator) * 100) };
}
```

`behaviourTotal` (`model.ts:253-256`) is unchanged. The insights builder in `src/server/venue-console/insights.ts` is the only caller that turns counts into what a venue is shown:

```ts
type InsightCounts = Readonly<{
  given: number; withdrawn: number;                   // given = all plans not withdrawn, all time
  started: number;                                    // rows with start_observed_at set
  givenEmail: number; startedEmail: number; givenHanded: number; startedHanded: number;
  daysToStart: readonly number[];                     // one per started plan with a known started_on; never leaves this function
}>;

export function shownInsights(c: InsightCounts, use: VenueUseView): VenueInsightsView {
  const started = behaviourTotal(c.started);
  // given minus waiting is started, so waiting is withheld whenever started is.
  const waiting: VenueTotal = started.withheld ? { withheld: true } : { withheld: false, count: c.given - c.started };
  const emailed = venueRate(c.startedEmail, c.givenEmail);
  const handed = venueRate(c.startedHanded, c.givenHanded);
  // The two splits add up to the whole, so one is never shown without the other.
  const split = emailed.withheld || handed.withheld
    ? { emailed: { withheld: true } as const, handed: { withheld: true } as const }
    : { emailed, handed };
  return toVenueInsightsView({
    totals: { given: c.given, withdrawn: c.withdrawn, started, waiting },
    startedRate: venueRate(c.started, c.given),
    byDelivery: split,
    typicalDaysToStart: c.daysToStart.length < TYPICAL_DAYS_MIN_SAMPLE
      ? { withheld: true } : { withheld: false, days: median(c.daysToStart) },
    use,
  });
}
```

And the use read in `use-read.ts` and `insights.ts`:

```ts
// use-read.ts returns counts per day and per week to insights.ts and to nobody else.
export function shownUse(input: { captured: boolean; countedFrom: VenueDay | null; startedPlans: number; yesterday: VenueDay;
  dayCouples: ReadonlyArray<{ day: VenueDay; couples: number }>; weekCouples: ReadonlyArray<{ weekStart: VenueDay; couples: number }> }): VenueUseView {
  if (!input.captured || input.countedFrom === null) return { state: "not_counted" };
  if (input.startedPlans < USE_STARTED_PLANS_MIN) return { state: "too_few" };
  return { state: "counted", countedFrom: input.countedFrom, countedThrough: input.yesterday,
    days: input.dayCouples.map(d => ({ day: d.day, planning: d.couples >= USE_DAY_COUPLES_MIN })),
    weeks: input.weekCouples.map(w => ({ weekStart: w.weekStart, planning: w.couples >= USE_DAY_COUPLES_MIN })) };
}
```

Rules behind that code:

- `given` and `withdrawn` are the venue's own acts and are shown as numbers. `started` is what couples did: withheld under three.
- The rule runs one way only. When `started` is large and `waiting` is under three, `waiting` is still shown, because withholding it there is founder question 6 (a remainder under three) and that is not built.
- A typical number of days is a median over at least five couples. The list of durations never leaves the function.
- A day or a week is a yes or a no. The count behind it is dropped on the server. Weeks are marks, not numbers, because a weekly number beside a known started count leaves a remainder (`prove-use-source.md`, section 2). This changes a drawn element of the lab (bars with counts) and is named to the design owner in section 12.
- Only closed days are shown: the newest day is yesterday in Irish time. Days before the counted-from day are absent from `days`, and the screen draws an absent day as not counted, never as a quiet day.
- The use statement is the one in `prove-use-source.md` section 3 (run there on an isolated database), with every period clamped to `now - USE_WINDOW_DAYS` days and to the counted-from day, and with this venue's `organisation_id` taken from the `VenueScope`. Its two `json_extract(c.notes, ...)` join terms are written `CASE WHEN json_valid(c.notes) THEN json_extract(...) END`, as in the reconcile hint (section 5.6). The proof's `WHERE ... json_valid(c.notes)` already kept a free-text note from raising in this session's probe (`_work/probe-json-use.mjs`: both forms returned the plan with the same plan, `SEARCH c` before `SEARCH p`), but only because SQLite tests that term at the `comp_codes` step; the guard inside the expression does not depend on the order the planner picks. It projects a label and a count and nothing else. `captured` is `env.SPONSOR_USAGE_EVENTS === "1"` and a salt of 16 or more characters, the two conditions the capture itself uses (`src/server/sponsored-use/capture.ts:15-18`, `:42`); `countedFrom` is the server variable `VENUE_USE_COUNTED_FROM` (a day), which nobody sets today. With either missing, the view is `not_counted`.
- The shelf on Home is not suppressed. It is sent only to a role that holds `plans.view`, and it counts the lines that same reader is sent, so it tells them nothing the list does not. Everything a viewer is sent goes through `shownInsights`.

### 6.4 Where every per-couple field comes from

Only `VenuePlanLine` and `VenuePlanDetail` describe one couple. Every value comes from `organisation_plans` or from this venue's own record. No view builder reads `entitlements`, `comp_codes`, `users` (for a couple), `workspaces` or anything inside a project.

| Field | Source | Never from |
|---|---|---|
| `id` | `organisation_plans.id` | the licence code id, the issuance id |
| `label` | `label`, typed by the venue and checked by `validateGiveInput` | the couple's project or account name |
| `weddingDate` | `wedding_date`, typed by the venue at give or through `addWeddingDate` | the couple's own date on their project |
| `delivery` | `delivery` | |
| `recipientEmail` (detail only) | `recipient_email`, typed by the venue; null once removed | the address of the account that started the plan |
| `state` | `deriveVenuePlanState` (`model.ts:100-106`) with capacity `withdrawn` when `withdrawn_at` is set, `claimed` when `start_observed_at` is set, otherwise `available`, and `send` from `send_state`. The two columns are written only from the canonical readback, by `withdraw.ts` and `reconcile.ts` | a read of the code row at view time |
| `madeAt`, `withdrawnAt` | `created_at`, `withdrawn_at` | |
| `sentAt`, `failedAt` (detail only) | `last_sent_at`, `send_failed_at` | a provider's delivery report (none exists) |
| `startedOn` | `started_on`: the UTC day of the grant's start, copied once by `reconcile.ts` | the first board view, any later moment |
| `runsUntilAtLeast`, `daysLeftAtLeast` | `runsUntilAtLeast(started_on)` and `daysLeftAtLeast(started_on, Irish today)` (policy): the start day plus 548 days | `entitlements.expires_at`, the venue's wedding date |
| `resendAvailableAt`, `next` | `last_sent_at`, the state and `RESEND_COOLDOWN_MS` (`model.ts:113-128`) | |
| `madeBy`, `withdrawnBy` (detail only) | the actor of this plan's `plan_issued` and `plan_withdrawn` entries, resolved to `users.name` at read time; "A former member" when the actor is null or gone; "Signal Studio" for an HQ withdrawal | a stored name |
| `sharedTimeline` (detail only) | the constant `null` | |
| `can...` (detail only) | the reader's role, the state, the two switches and `email.available` | |

`start_observed_at` has no key in any view, so the console's own clock at the moment it noticed a start can never be shown as the couple's time.

### 6.5 Export

A venue downloads nothing in v1 (decision 19). There is no export route, action or file. If one is added later it must be built from `VenuePlanLine` only and pass `payload-allowlist.test.ts` unchanged. The only export this work touches is a staff member's own account export (section 8.2).

### 6.6 The record

Readable by owners: the newest ten entries on Team (`recent`) and the whole record, fifty a page, at `/app/venue/team/record`. `loadRecord` reads `organisation_events` for the scope ordered by `created_at` descending, left-joins `organisation_plans` on `(organisation_id, plan_id)` for the label and `users` for the actor's and the subject's names, and builds each entry from fixed phrases:

| Kind | `actor` | `text` |
|---|---|---|
| `plan_issued` | staff name | "made a plan for {label} to send by email" or "made a plan for {label} to hand over" |
| `plan_sent`, `plan_resent` | staff name | "sent the plan for {label} by email", "sent the plan for {label} again" |
| `plan_send_failed` | staff name | "the email for {label} was not accepted for sending" |
| `plan_handover_read` | staff name | "opened the link and code for {label}" |
| `plan_address_corrected`, `plan_date_added` | staff name | "changed the address for {label}", "added a wedding date for {label}" |
| `plan_withdrawn` | staff name, or "Signal Studio" | "withdrew the plan for {label}" |
| `plan_redeemed` | the plan's label | "started their plan". `dayOnly: true` and `at` is `occurred_on`, a day |
| `staff_invited`, `staff_invitation_cancelled` | staff name, or "Signal Studio" | "invited a new {role}", "cancelled an invitation for a {role}" |
| `staff_joined` | the new member's name | "joined as {role}" |
| `staff_role_changed`, `staff_removed` | staff name | "changed {subject} from {from} to {to}", "removed {subject}" |
| `standing_changed`, `terms_changed` | "Signal Studio" | "changed the account's standing", "updated the account's terms" |
| `more_plans_asked` | staff name | "asked about more plans" |
| `hq_view` | "Signal Studio support" | "looked at this console to help with a question" |

A member actor that is null or no longer resolves reads "A former member"; so does a subject. "Staff name" everywhere in this document (the record, `madeBy`, `withdrawnBy`, the frame's `viewer` and `VenueStaffLine`) is `users.name`, which is nullable until the first Clerk webhook sync (`src/server/db/schema.ts:241-243`). A current member whose name is null reads "A team member" (delegated decision), never their address or handle; `initials` always comes from `users.initials`, which is NOT NULL (`:245`). One function, `staffDisplayName(name)` in `view-model.ts`, applies this, and `view-model.test.ts` covers it. The entry for a start is the only one shown by day: its `created_at` is the console's clock at the moment it noticed and is never sent. No entry text contains an address, and `{label}` is the venue's own words. An unknown kind (written by newer code) renders as "made a change" and is never dropped.

---

## 7. Routes and actions

Read before specifying this section (in `node_modules/next/dist/docs/01-app/`): `02-guides/server-actions.md`, `01-getting-started/07-mutating-data.md`, `01-getting-started/02-project-structure.md` (private folders, lines 259-261), and, under `03-api-reference/03-file-conventions/`, `page.md`, `loading.md`, `error.md` and `not-found.md`. The points that shape the design: `params` and `searchParams` are Promises; a server action is a public POST entry point that must authenticate and authorise itself and limit what it returns (`server-actions.md:87-91`), and actions from one client run one at a time (`:26-28`); `loading.tsx` wraps the page and `not-found.tsx` in Suspense (`loading.md:86`), so a `notFound()` after streaming starts is a 200 with the not-found screen and a `noindex` tag (`loading.md:101-118`, `not-found.md:13`); a layout that reads request data blocks the loading fallback (`loading.md:88-93`), so the segment has no data-reading layout; `error.tsx` is a client component; forms that call server actions submit before JavaScript loads (`07-mutating-data.md:132`).

### 7.1 The route tree

Under the signed-in area, at `/app/venue`. Nothing in the path names a venue: the venue is the signed-in person's.

```
src/app/app/venue/
  page.tsx                  Home. For a viewer: Totals              tasks.page.app-venue
  loading.tsx               one role-neutral skeleton for every page below   tasks.state.app-venue-loading
  error.tsx                 client boundary                         tasks.state.app-venue-error
  not-found.tsx             the one answer for off, no venue, wrong role, unknown id   tasks.state.app-venue-not-found
  give/page.tsx             Give one plan or several                tasks.page.app-venue-give
  plans/page.tsx            The list                                tasks.page.app-venue-plans
  plans/[planId]/page.tsx   One plan: waiting, started or withdrawn tasks.page.app-venue-plans-by-planId
  insights/page.tsx         Insights. For a viewer: Totals          tasks.page.app-venue-insights
  team/page.tsx             Team                                    tasks.page.app-venue-team
  team/record/page.tsx      The record, fifty a page                tasks.page.app-venue-team-record
  account/page.tsx          Account                                 tasks.page.app-venue-account
  _lib/open.ts              not a route (a private folder): openVenuePage
```

The ids on the right are the ones `scripts/experience/validate.mjs` derives and requires in `experience/registry.json` (`venue-map/ui-shell.md` section 7.5; the not-found form is confirmed by `experience/registry.json:1560`, `:1601`). Use `reviewTier: "core"` so no entry needs a critical-fixture mapping.

There is no `layout.tsx` in the segment. `src/app/app/layout.tsx` is not edited ("One tree, always", its comment at lines 92-110, from the map).

Every page has the same first lines. The literal `requireAppAccessTasks()` call stays in each page file by convention (`src/app/app/wedding/guests/page.tsx:26`; AD-005, quoted in the assertion message at `src/server/app-gate-parity.test.mjs:136-157`). The parity test does not require it of these pages: it refuses any call or import of the narrower `requireAppAccess()` under `/app` (`:99`, `:111`) and names four existing pages that must call the wide gate (`:136-147`). Adding the venue pages to that named list is optional and is not part of any work package.

```tsx
export const dynamic = "force-dynamic";
export const metadata = { title: "Plans · Signal Studio" };

export default async function VenuePlansPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAppAccessTasks();                                   // src/server/app-access.ts:35
  const opened = await openVenuePage("plans", (await searchParams) ?? {});
  const lines = opened.sample ? opened.review.plans : await loadPlans(db, opened.scope, opened.nowMs);
  return <VenuePlans frame={opened.frame} lines={lines} />;        // root element: <main id="app-main-content" tabIndex={-1}>
}
```

`src/app/app/venue/_lib/open.ts`:

```ts
export type OpenedVenuePage =
  | { sample: true; frame: VenueConsoleFrame; review: ReviewConsole; nowMs: number }
  | { sample: false; frame: VenueConsoleFrame; scope: VenueScope; nowMs: number };
export async function openVenuePage(place: VenuePlace, query: Record<string, string | string[] | undefined>): Promise<OpenedVenuePage>;
```

Its order:

1. `if (!resolveVenueConsoleGate().entryVisible) notFound();` (`src/lib/venue-console/flags.ts:46-51`).
2. `if (isDemoMode())`: `state = reviewStateFrom(query.state)` (validated against `REVIEW_STATES`, default `"resting"`; this is the only place a query value is read), `review = reviewVenueConsole(state)`, `if (!review.frame.places.includes(place)) notFound()`, return the sample. Nothing after this line runs in review, so no query is made.
3. `scope = await currentVenueScope()`; none: `notFound()`.
4. `if (!placesFor(scope.role).includes(place)) notFound();`
5. For `home`, `plans` and `insights`: `await reconcilePlans(db, scope, nowMs)` (never throws). The one-plan page calls `reconcilePlan` for its plan instead.
6. `frame = await loadFrame(db, scope, { env: process.env, emailConfigured: createVenueMailer().configured, now: nowMs })`.

Page by page:

| Page | Place | Reads after `openVenuePage` | Notes |
|---|---|---|---|
| Home | `home` | owner, coordinator: `loadPlans` (the waiting lines); viewer: `loadInsights` | first run is `frame.shelf.made === 0` |
| Give | `give` | nothing more | renders `requestKey = newRequestKey()` on the server and passes it to the form |
| Plans | `plans` | `loadPlans` | search and filters work on the lines already sent; nothing is searched on the server |
| One plan | `plans` | Review branch: `opened.review.details[planId]`, absent gives `notFound()`; the shape check below does not run there, because the fixture's ids are `p-01` to `p-11` (`review-fixture.ts:65-88`) and the lab addresses in section 7.5 use them. Live branch only: `planId` must match `/^op_[0-9a-f]{24}$/` or `notFound()` before any query; then `reconcilePlan`, `loadPlan`; null: `notFound()` | the link and code are not part of this render (decision 15) |
| Insights | `insights` | `loadInsights` | |
| Team | `team` | `loadTeam` | |
| Record | `record` | `loadRecord(db, scope, { before })`, `before` an integer from `?before=` or null | |
| Account | `account` | `loadAccount` | |

Loading, error and not found:

- `loading.tsx` is a server component with no data. It cannot know the role, so it draws no plan sheet: a header block, three plain bars, `aria-busy="true"` and a status line "Loading". It covers every page below it. The lab's loading state draws the plan sheet; that is changed here because a viewer must never be shown the shape of a list they cannot have (named to the design owner, section 12).
- `error.tsx` is `"use client"`, takes `{ error, retry, reset }` with both callbacks optional and calls `(retry ?? reset)?.()` (the repo's practice, `src/app/app/wedding/guests/error.tsx:12-20`, from the map). It shows a fixed heading, "Nothing was changed. Try again in a moment.", and `Reference {error.digest}` when present. It never renders `error.message`. It has its own small stylesheet and renders the `<main id="app-main-content">` landmark.
- `not-found.tsx` renders the landmark, "This page is not here.", and a link to Home (`/app/home`). The console being off, a person in no venue, a role without the page, and another venue's plan id all end here and are the same bytes.
- No error from `code-custody.ts` can reach a page boundary: `reconcile.ts` catches everything it calls, and the other two callers are actions inside `withVenueWrite`.

The way in:

- `src/lib/product-urls.ts`: add `export const VENUE_CONSOLE_APP_PATH = "/app/venue";` and `export const VENUE_CONSOLE_LABEL = "Venue";` beside `AUTOMATIONS_APP_PATH` (`:172-173`).
- `src/components/shell/shell-nav.ts`: add `export const VENUE_DESTINATIONS: readonly ShellDestination[] = [{ id: "venue-console", label: VENUE_CONSOLE_LABEL, href: VENUE_CONSOLE_APP_PATH, icon: "projects", owns: [VENUE_CONSOLE_APP_PATH] }];` and spread it into `ALL` (`:212`), the pattern `WEDDING_DESTINATIONS` uses (`:202-206`). That gives the breadcrumb and the active row. The icon reuses a name the sidebar already uses, so the fifteen-icon contract is untouched; which icon is the design owner's call.
- `src/components/app/conversation-navigation-runtime.tsx`: beside `canShowMessages` (`:14-25`) add `const canShowVenue = cache(async () => { if (!resolveVenueConsoleGate().entryVisible) return false; if (isDemoMode()) return true; try { return (await currentVenueScope()) !== null; } catch { return false; } });` and pass `venueEnabled={await canShowVenue()}` in `ConversationShellSidebar` (`:73-76`).
- `src/components/shell/app-sidebar.tsx`: a new optional prop `venueEnabled = false` in the props at `:183-198`; the row renders only when it is true. The layout's Suspense fallback (`src/app/app/layout.tsx:134`) passes nothing, so the row is absent until the server has decided.
- `src/lib/auth/app-return.ts`: add `"/app/venue"` to `STATIC_APP_PATHS` (`:8-14`) so a signed-out member who opens the console returns to it after signing in. Not verified: I did not read the function that consumes the set or its tests.
- Not changed in v1: the command palette's own list (`src/components/app/suite-command-root.tsx:37`) and the top bar's create button, which will offer "New task" on venue pages (`src/lib/shell-create.ts:21-25`). Both are in section 12.

The invitation page. `src/app/invite/[token]/page.tsx` gains one line after `const { token } = await params;` (`:100`) and before `loadInvitePreview(token)` (`:102`):

```tsx
if (isOrganisationInvitationToken(token)) return <OrganisationInvitation token={token} />;
```

`OrganisationInvitation` is an async server component in `src/components/app/venue/organisation-invitation.tsx`. In order: review mode shows a sample invitation and reads nothing; console off shows "This invitation is not available right now."; `previewInvitation(db, token, Date.now())`; `gone` shows "This invitation is no longer active."; signed out (no `clerkCurrentUser()`) shows the venue name, the role and links built with `inviteAuthUrl("sign-in" | "sign-up", "/invite/" + token)` (`src/lib/auth/invite-intent.ts:8-12`); signed in shows the same with one button that calls `acceptVenueInvitationAction(token)` and then goes to `value.next`. A venue token never reaches the `pending_invites` lookup, and a project token never reaches this component. The page file itself gains two imports and that one line, none of which contains a word the page's copy scan bans (`src/server/venue-never-a-collaborator.test.ts:264-291`). `/invite/(.*)` is already public in the proxy (`src/proxy.ts:163`), so no proxy change is needed.

### 7.2 Why actions, and why one route handler

Every console write is a server action in `src/server/actions/venue-console.ts`: it is bound to the session, the framework checks the origin, it runs one at a time per client, and `revalidatePath` re-renders the page in the same round trip. Because an action is a public POST entry point, each one runs the whole of `withVenueWrite` (section 5.0) and takes nothing on trust from the page that rendered the form.

HQ has no session, so its calls are one route handler, `POST /api/internal/venue-directory`, guarded by its own signature (section 3.4). No console read or write is a route handler, and nothing in the console is callable with a token in a URL.

### 7.3 The actions

All in `src/server/actions/venue-console.ts`. Each takes plain serialisable arguments and returns a `VenueResult`; a screen calls it from a small client island. No argument names a venue.

```ts
export async function givePlansAction(input: { requestKey: string; plans: ReadonlyArray<{ label: string; weddingDate: string | null; delivery: "email" | "code"; email: string | null }> }):
  Promise<VenueResult<GiveOutcome, "limit_reached" | "standing_closed" | "issuing_unavailable" | "email_unavailable" | "too_many">>;
export async function sendPlanAction(planId: string):
  Promise<VenueResult<VenuePlanLine, "cooldown" | "already_started" | "already_withdrawn" | "not_emailed" | "email_unavailable" | "send_failed">>;
export async function correctAddressAction(planId: string, email: string):
  Promise<VenueResult<VenuePlanLine, "already_started" | "already_withdrawn" | "not_emailed" | "sending">>;
export async function addWeddingDateAction(planId: string, weddingDate: string):
  Promise<VenueResult<VenuePlanLine, "already_set" | "already_started" | "already_withdrawn">>;
export async function withdrawPlanAction(planId: string):
  Promise<VenueResult<VenuePlanLine, "already_started" | "already_withdrawn" | "issuing_unavailable" | "sending">>;
export async function revealHandoverAction(planId: string):
  Promise<VenueResult<{ code: string; link: string }, "already_started" | "already_withdrawn">>;
export async function inviteStaffAction(input: { email: string; role: string }):
  Promise<VenueResult<VenueInvitationLine, "already_member" | "already_invited" | "email_unavailable" | "team_full">>;
export async function cancelInvitationAction(invitationRef: string): Promise<VenueResult<null>>;
export async function changeStaffRoleAction(memberRef: string, role: string): Promise<VenueResult<VenueStaffLine, "last_owner">>;
export async function removeStaffAction(memberRef: string): Promise<VenueResult<null, "last_owner">>;
export async function askForMorePlansAction(): Promise<VenueResult<{ askedOn: string }, "already_asked">>;
export async function acceptVenueInvitationAction(token: string):
  Promise<VenueResult<{ next: string }, "wrong_address" | "unverified" | "already_member" | "team_full">>;
```

| Action | Capability | Service (section) |
|---|---|---|
| `givePlansAction` | `plans.issue` | `givePlans` (5.1) |
| `sendPlanAction`, `correctAddressAction` | `plans.resend` | `deliverPlanEmail`, `correctAddress` (5.3, 5.12) |
| `addWeddingDateAction` | `plans.issue` | `addWeddingDate` (5.12) |
| `withdrawPlanAction` | `plans.withdraw` | `withdrawPlan` (5.5) |
| `revealHandoverAction` | `plans.handover` | `revealHandover` (5.4) |
| `inviteStaffAction`, `cancelInvitationAction`, `changeStaffRoleAction`, `removeStaffAction` | `staff.manage` | sections 5.7, 5.8, 5.10, 5.11 |
| `askForMorePlansAction` | `billing.manage` | `askForMorePlans` (5.12) |
| `acceptVenueInvitationAction` | none: the token is the proof | `acceptInvitation` (5.9); it does not use `withVenueWrite` |

Three things the screens must respect, because the server depends on them:

1. The request key is made on the server when the Give page renders, travels with the form, and is sent back unchanged on a retry. A new key comes only from a new render of the page.
2. The result of `revealHandoverAction` lives in component state. It is never put in a URL, a cookie, storage, an analytics event or a log, and the link is shown as text to copy, never as an anchor.
3. After `changeStaffRoleAction` on yourself the page re-renders in the same round trip with the new role, so a demoted owner sees the console they now have.

Client JavaScript is a hard limit for these islands. The two sources disagree on how much room there is, and the smaller figure should be planned for: `venue-map/ui-shell.md` section 7.2 says about 1.1 to 1.4 KiB of headroom; `prove-critic-followups.md` section 3 measured the build in the checkout at 1195.5 KB against a 1198 KB total ceiling (2.5 KB) and the largest chunk at its 63.1 KB ceiling (no headroom at all), and was not sure that build came from HEAD. Neither was measured on the CI runner. So any island that lands in, or enlarges, the largest chunk fails the budget. Pages stay server components; an island holds a form's pending state and one result and nothing else. If the budget cannot be met or raised, every action except reveal can be driven by a plain `<form action={...}>` that ends in a redirect to a fixed-vocabulary address (`?done=<kind>` or `?refused=<reason>`, never a name, an address or a code), with the sentence looked up in `VENUE_REFUSAL_TEXT` on the server. That variant is described so the package that owns the screens has a way out; it is not the default.

### 7.4 The switches, and exactly what each one gates

| Switch | Read by | When it is off | Never read by |
|---|---|---|---|
| `VENUE_CONSOLE_ENABLED` through `resolveVenueConsoleGate` (`flags.ts:46-51`; default on outside production builds, off in them, `:35-39`) | `openVenuePage` (step 1), `canShowVenue`, `OrganisationInvitation`, `withVenueWrite` (step 2), `acceptVenueInvitationAction` | The sidebar row is absent. Every console page is the not-found screen. Every action answers `switched_off` and writes nothing. An invitation link says it is not available. | Redemption (`src/server/actions/comp.ts`, `src/server/db/comp-redemption.ts`, `src/server/db/couple-access-term.ts`, `src/app/redeem/[code]/page.tsx`), the issuance store, handler and route, account erasure, account export, project deletion, the directory route |
| `VENUE_ISSUANCE_ENABLED` with `VENUE_ISSUANCE_ENVIRONMENT`, through `resolveVenueIssuanceSwitch` | `givePlans` (inside `decideIssue`), `withdrawPlan`, `loadFrame` (for `issuing`) | Give and withdraw answer `issuing_unavailable`. Resend, reveal, staff changes, every read and redemption carry on. | Redemption |
| `VENUE_DIRECTORY_ENABLED` | the directory route only | The route answers 503. The console is unaffected. | Everything else |
| `SPONSOR_USAGE_EVENTS` (with its salt) and `VENUE_USE_COUNTED_FROM` | `loadInsights` | Use reads `not_counted`. | Everything else in the console |

What "off" leaves alone. A plan given before the switch went off is a row in `comp_codes` and a receipt in `meta`; the couple's link opens `/redeem/<code>`, which is public and reads no console code (`src/proxy.ts:162`; pinned by `flags.test.ts:47-66`, whose list of scanned files this design extends with the redeem page, `account-erasure.ts` and `project-deletion-rows.ts`). HQ can still read and withdraw through the signed issuance route. While the console is off nothing reconciles, so a plan started in that time gets its start day at the next console load, or shows as started with no day if the couple was erased first. Nothing in production sets the console switch on: this work changes no production flag.

### 7.5 Review mode: every screen with no database

`isDemoMode()` is true for demo and review and can never be true on a production deployment (`src/lib/access-mode.ts:71-84`). In that mode:

- Pages take the branch at step 2 of `openVenuePage` and build everything from `reviewVenueConsole(state)`. No statement is run. (The page modules still import the database client, as `src/app/invite/[token]/page.tsx:5` and `:41` already do; importing is not querying.)
- Every action answers `{ ok: false, reason: "preview" }` at step 1 of `withVenueWrite`, before identity.
- `canShowVenue` answers true, so the sidebar row is there to click.
- The link and code on a sample plan come from `reviewPlanHandover(planId)` (`review-fixture.ts:184-187`), passed by the page as a prop in the review branch only. Those codes were typed by hand and unlock nothing.

`src/lib/venue-console/review-fixture.ts` is rewritten to the section 6 types:

```ts
export const REVIEW_STATES = ["resting", "first-run", "payment-due", "cancelled", "issuing-unavailable", "email-unavailable",
  "limit-reached", "use-counted", "viewer", "owner"] as const;
export type ReviewConsole = Readonly<{
  frame: VenueConsoleFrame;
  plans: readonly VenuePlanLine[];                       // empty for a viewer
  details: Readonly<Record<string, VenuePlanDetail>>;    // by plan id; empty for a viewer
  insights: VenueInsightsView;
  team: VenueTeamView | null; account: VenueAccountView | null; record: VenueRecordPage | null;
}>;
export function reviewStateFrom(value: unknown): ReviewState;       // unknown values give "resting"
export function reviewVenueConsole(state?: ReviewState): ReviewConsole;
```

Changes to the existing fixture that follow from decisions here: the allowance becomes 80 (`:112` holds null); `sharedTimeline` is null on every plan (`:87` holds true); the entry for a couple starting becomes a day (`:106` holds an hour); the "added a date", "active this month" and shared-timeline totals go (`:124-127`); staff and invitation lines take the new keys. Glenmara House and the `example.com` addresses stay: the repository is public and everything in the file is invented.

The lab's sixteen states, and the address that renders each in review:

| Lab state | Address | Lab state | Address |
|---|---|---|---|
| `home` | `/app/venue` | `team` | `/app/venue/team?state=owner` |
| `give` | `/app/venue/give` | `account` | `/app/venue/account?state=owner` |
| `noemail` | `/app/venue/give?state=email-unavailable` | `first` | `/app/venue?state=first-run` |
| `given` | `/app/venue/give`, after a sample give (the island shows its result state from a review prop) | `loading` | `loading.tsx`, rendered directly by the fixture runner |
| `plans` | `/app/venue/plans` | `due` | `/app/venue?state=payment-due` |
| `plan` | `/app/venue/plans/p-10` | `cancelled` | `/app/venue?state=cancelled` |
| `started` | `/app/venue/plans/p-05` | `unavailable` | `/app/venue?state=issuing-unavailable` |
| `insights` | `/app/venue/insights` | `viewer` | `/app/venue?state=viewer` |

States the server produces that the lab has not drawn, each with a fixture so it can be: the allowance reached (`limit-reached`), use counted (`use-counted`), use not counted (every other state), an emailed plan whose send was not accepted (`p-09`), a started plan with no start day, an expired invitation, the `pilot` standing on Account, and the role-neutral loading screen.

---

## 8. Erasure and export changes

### 8.1 Account erasure: `src/server/account-erasure.ts`

Two edits.

1. The schema import block (`:5-37`): add `organisationEvents`, `organisationInvitations`, `organisationMembers`.
2. The final batch (`database.batch([...])`, `:1031-1076`): add four statements after the project membership delete (`:1071-1073`) and before the fence delete (`:1074`) and the account delete (`:1075`).

```ts
    // Venue staff footprint. Explicit, never left to a cascade, never behind a switch.
    database.update(organisationEvents).set({ actorUserId: null })
      .where(eq(organisationEvents.actorUserId, userId)),
    database.update(organisationEvents).set({ subjectUserId: null })
      .where(eq(organisationEvents.subjectUserId, userId)),
    database.update(organisationInvitations).set({ invitedByUserId: null })
      .where(eq(organisationInvitations.invitedByUserId, userId)),
    database.delete(organisationMembers)
      .where(eq(organisationMembers.userId, userId)),
```

Why there and why like that (`prove-erasure-scope.md` section 2.2, which ran the probes):

- Losing the venue role and losing the account commit together.
- They are two kinds of statement that cannot fail on a constraint: a delete, and updates to null that every CHECK allows (verified on the 0048 SQL in this session: "erasure: actor nulled" and "erasure: sole owner deleted" both accepted with foreign keys on). No entry is inserted in the batch, because an insert can fail and would then block the erasure.
- Not gated on any switch: rows exist whether or not the console is shown.
- The comment must not contain the hyphenated string `venue-console`, and the file must not import from that folder: this design adds `account-erasure.ts` to the files `flags.test.ts:47-66` scans.
- A sole owner's erasure goes through and leaves the venue with no owner. That is the stated exception to I5. HQ sees `owners: 0` in the directory and sends a new owner invitation (section 5.13).
- The four columns handled here are the only user references in the five tables. `erasure.test.ts` reads the table definitions and fails when a new one appears (section 9).

What erasure does not touch, on purpose:

- An invitation addressed to the erased person. Erasure has never matched on an address (`:988-993` match on user ids only, from the proof). The row leaves when it is accepted, cancelled, replaced or swept by `removeStaleInvitations`. Section 12 lists this as open.
- Anything for a couple. When a couple's account is erased or their project deleted, no console row changes, no entry is written, and no code ever matches the typed address or the label to an account (`prove-erasure-scope.md` section 3.3). `src/server/venue-issuance/erasure.ts` and `src/server/projects/project-deletion-rows.ts` are not edited. The plan stays started. If the console had not yet noticed the start, the plan becomes started with no day (section 5.6).

### 8.2 Account export: `src/server/account-export.ts`

`exportAccountData(database, clerkId)` (`:211`). Three reads are added to the large `Promise.all` (it opens at `:337`) and one key to `footprintElsewhere` (`:471-488`). The section is always present, with empty arrays for someone who is not venue staff, and is not gated on any switch.

```ts
venueStaff: {
  memberships:     [{ organisationId, organisationName, role, joinedAt }],   // organisation_members joined to organisations, by user_id
  invitationsSent: [{ organisationId, role, sentAt, expiresAt }],            // organisation_invitations by invited_by_user_id
  recordEntries:   [{ organisationId, kind, at, detail }],                   // organisation_events by actor_user_id; detail = safeVenueEventPayload(kind, payload)
}
```

Rules: every read names its columns (the precedent is `eventPurchaseMeta`, `:44-55`); none joins `organisation_plans`; the local variable stays named `userId` (`:222`) so the tenant gate sees a strong token. Never included: another member, the invited address, the token hash, a plan id, a label, a typed address, an issuance id, a licence code id. `src/server/account-unified-export.ts` wraps this output and is not edited. A couple's export reads no console table.

### 8.3 The static tenant gate: `src/server/tenant-scope-rules.mjs`

In the same package as the first read of a console table (WP0), three edits (`prove-erasure-scope.md` section 6.2, which ran the probes):

1. `STRONG_SCOPE_TOKENS` (`:89-120`): add `"organisationId"` and `"organisation_id"`.
2. `TENANT_SURFACES` (`:143-256`): add a fourth surface after the timeline entry.

```js
{
  id: "organisations",
  schema: "src/server/db/schema.ts",
  roots: ["src/server", "src/app"],
  tenantColumns: ["organisation_id"],
  tables: ["organisations", "organisationMembers", "organisationInvitations", "organisationPlans", "organisationEvents"],
  globalTables: {},
  weakTokens: [],
},
```

3. The weak-token loop (`:354`): `for (const token of surface.weakTokens ?? WEAK_SCOPE_TOKENS) {`.

With weak tokens off for this surface, a read of a console table by id, token hash, address or slug alone fails the gate. The expected waivers, each a written `// isolation-ok:` comment with its reason: the invitation lookup by token hash in `acceptInvitation` and `previewInvitation` (no venue is known until the row is found); the grant lookup in `code-custody.ts` (it projects one timestamp); the use read; the account export's reads by the subject's own user id if the variable name ever changes. The gate is lexical and sees only `.select(` chains. It is a tripwire; the proof of isolation is `tenant-isolation.test.ts`.

---

## 9. Tests

How every database test here is written. It builds its own database with `freshFileDb()` (`src/server/db/memory-test-db.ts:75-100`; a temporary file, because an interactive transaction destroys a `:memory:` database, as that file's comment says), switches on WAL where two connections are needed (as `src/server/venue-issuance/store.test.ts:33-35` does), and passes the database, an environment object, a capturing mailer and a fixed `now` into the service. No test reads `process.env` for a switch, signs in, sends an email or touches a network. Every name, address and code in a test is invented (`example.com` addresses, "Glenmara House", "Second House"). One file runs with:

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>
```

A test file that is not named in a script that a stage runs never runs (`venue-map/audit-tests.md`). Section 9.6 registers every file below, and `registration.test.ts` fails when one is missed.

### 9.1 New tests beside the services: `src/server/venue-console/`

**`tenant-isolation.test.ts`** (I1). Two venues, each with an owner, plans, a member, an invitation and entries.
- "another venue's plan id reads as not found, and the answer equals the answer for an id that does not exist" (`loadPlan`).
- "every plan action given another venue's plan id refuses not_found, byte for byte the same as for a random id, and changes no row" (send, correct address, add date, withdraw, reveal).
- "another venue's member and invitation ids refuse not_found and change no row" (change role, remove, cancel).
- "lists and totals never include another venue's rows" (`loadPlans`, `loadTeam`, `loadRecord`, `loadInsights`, the frame's shelf and allowance, `readUse`).
- "the same calls made by the other venue's owner succeed" (so the refusals mean something).
- "a request key used in one venue does not replay in the other".
- "reconciling one venue never marks the other venue's plan".
- "`inOrganisation` throws on an empty organisation id".

**`payload-allowlist.test.ts`** (I2, I15). Seeds sentinel values: a code, its fingerprint, a manifest hash, an issuance id, a licence code id, the redeeming user's id and Clerk id, the redeeming account's address, a project id, a task title, a grant id, an invitation token and its hash, another member's user id, the start instant.
- "every view has exactly its allowed keys, for every role" (each loader's result against its `VENUE_*_KEYS`).
- "no venue response carries a forbidden key" (`collectKeys` over every loader result and every action result, accepted and refused, against `VENUE_FORBIDDEN_KEY_PATTERN`).
- "no venue response carries a sentinel value" (the JSON of every result).
- "the reveal result is the one exception, and it has exactly the keys code and link".
- "a viewer is sent no plan, no staff address, no invitation and no record".
- "a coordinator is sent no staff address, no invitation and no record".
- "a start is a day: no response holds the start instant or the moment the console noticed it".

**`log-custody.test.ts`** (I2). Replaces `console.error` and `console.warn` for the call, which is where `opLog` writes (`src/server/operational-log.ts:101-120`).
- "a failing issue logs no code, address or label" (a test-only trigger makes the insert fail; the captured lines hold the area and the error's name and none of the sentinels).
- "a failing send logs no address and no link".
- "`logVenueFailure` writes the error's name and never its message" (the message holds a code).
- "an unknown error becomes unavailable, with no error text in the result".

**`issue-gate.test.ts`** (I3).
- "each missing condition alone refuses with its own reason and writes nothing": a viewer (`not_allowed`); console writes off (`switched_off`); the issuance switch off, and on for another environment (`issuing_unavailable`); cancelled (`standing_closed`); before the window and after it (`issuing_unavailable`); an email plan with email not set up (`email_unavailable`); at the limit, and a batch larger than what is left with no partial batch (`limit_reached` with `left` and `limit`); over the hourly rate (`rate_limited` with `retryAt`); twenty-six plans (`too_many`). After each: no row in `comp_codes`, no issuance key in `meta`, no plan, no entry.
- "payment due and pilot still give".
- "a member removed after the page loaded cannot give", "a coordinator made a viewer after the page loaded cannot give".
- "with every condition met: one plan, one code row, one manifest and receipt, one entry".

**`issue-atomicity.test.ts`** (I4).
- "a failure in any of the four tables leaves all four empty, and the same request then succeeds" (for each of `comp_codes`, `meta`, `organisation_plans`, `organisation_events`: a test-only `BEFORE INSERT` trigger that raises; assert nothing was written; drop it; the same request key gives the plan).
- "a batch of twenty-five that fails at the thirteenth plan leaves nothing".
- "a busy database is retried and gives exactly once" (a second connection holds the write lock for a moment).

**`idempotent-retry.test.ts`** (I8).
- "the same request twice gives one plan, one event and an equal result" (the second says `replayed: true`).
- "a batch of twenty-five sent twice gives twenty-five plans".
- "the same key with different content is refused as invalid and writes nothing".
- "two sends of one request at the same moment give one plan".
- "a replay after the allowance filled, or after issuing was switched off, still returns the original plans".
- "a replay resumes an email that never left and does not repeat one that did".
- "the unique index refuses a duplicate even when the lookup is skipped" (a direct insert).

**`withdraw.test.ts`** (I11).
- "an unstarted plan is withdrawn: the code stops working, and the row and the entry are written with it".
- "a started plan refuses withdrawal and stays started" (the code is claimed through `claimCompEntitlement`, imported as `store.test.ts:16-21` does).
- "a second withdrawal answers already_withdrawn and writes nothing".
- "withdrawing returns the plan to the allowance".
- "a cancelled venue can still withdraw".
- "with the issuance switch off withdrawal answers issuing_unavailable".
- "a failure writing the entry undoes the expiry and the withdrawal receipt".
- "a plan with an email on its way out answers sending".

**`send.test.ts`** and **`plan-email.test.ts`**.
- "an accepted send marks the plan sent and writes plan_sent; the next writes plan_resent".
- "a send inside the cooldown is refused with the time it opens"; "a send that was not accepted can be tried again at once".
- "email not set up refuses and writes nothing"; "a development send id is not an accepted send".
- "two coordinators sending at once send one email"; "a claim left by a crashed send can be taken after two minutes".
- "a started or withdrawn plan is not emailed"; "a handed-over plan answers not_emailed".
- "the hourly limit answers rate_limited".
- "correcting the address resets the send state, writes an entry with no address in it and sends nothing".
- "when the plan cannot be marked after the email left, the answer is unavailable and the claim expires".
- "the email puts the link and the code after the first 120 characters of its text, names no sender and promises no term".

**`handover.test.ts`**.
- "reveal returns the code and the redeem link for an unstarted plan and writes plan_handover_read first".
- "if the entry cannot be written, the code is not returned".
- "a started plan answers already_started; a withdrawn plan answers already_withdrawn".
- "reveal works when the standing is cancelled and when issuing is switched off".

**`plan-edits.test.ts`** (`addWeddingDate`, section 5.12).
- "a date is added once to an unstarted plan and writes plan_date_added".
- "a second date answers already_set; a started plan already_started; a withdrawn plan already_withdrawn; nothing is written".
- "a date that is not a real calendar day answers invalid with the field weddingDate".
- "adding a date changes nothing about the plan's term" (the manifest's `durationDays` is still 548 and `runsUntilAtLeast` is unchanged).

**`reconcile.test.ts`** (decision 4, I10, I15).
- "a claimed plan gets its UTC start day and one plan_redeemed entry with no user".
- "starts at 23:30 and 00:30 UTC land on their own UTC days".
- "running twice writes one entry"; "two page loads at once write one entry".
- "a claim whose grant was erased first reads started with no day and writes no entry".
- "a plan withdrawn through the signed route is marked withdrawn, by Signal Studio".
- "an untouched venue writes nothing".
- "a damaged manifest is logged once, leaves that plan as it was and settles the others".
- "reconcile never throws, even on a closed database".
- "the hint is driven from comp_codes and probes plans by the licence code index" (`EXPLAIN QUERY PLAN`).
- "a comp code with free-text notes elsewhere in the deployment does not stop the hint" (seed an operator code whose notes are a sentence; the hint still returns the venue's plan; section 5.6).
- "the hint selects no column of comp_codes and the grant read selects the start time only" (source).

**`roles.test.ts`** (I13). Drives `runVenueWrite`.
- "every role against every action: allowed exactly where the capability table allows" (`VENUE_ROLES` by `VENUE_ACTIONS`, `model.ts:17-48`).
- "the order is preview, switched_off, not_found, not_allowed: a viewer with a random id is told not_allowed, never not_found".
- "a person in no venue gets not_found for every action".
- "a removed member's next read and next write both find nothing".
- "a demotion that commits first wins over a write already in flight" (`reproveVenueScope`).

**`last-owner.test.ts`** (I5).
- "the last owner cannot be removed or demoted, by themselves or by anyone".
- "with two owners either can remove the other".
- "two owners removing each other at once leave exactly one" (two connections, WAL).
- "two owners stepping down at once leave exactly one".
- "an owner who steps down has the new role on their next request".

**`invitations.test.ts`** (I16, I12) and **`more-plans.test.ts`**.
- "the token is in the email and nowhere else: no row, entry, result or log line holds it"; "the stored value is the SHA-256 of the token".
- "accepting with the invited verified address makes a member, deletes the invitation and writes staff_joined together".
- "a different address answers wrong_address and changes nothing; the comparison ignores case".
- "an unknown, cancelled and expired token are the same not_found".
- "inviting again inside the cooldown is refused; after it the link changes and the old one stops working".
- "accepting twice is harmless".
- "a member of another venue answers already_member and the invitation stays open".
- "previewing never consumes the invitation and never shows the address".
- "email not set up refuses and mints nothing"; "a full team answers team_full".
- "an invitation from HQ has no inviter and reads Signal Studio".
- "joining a venue writes no project membership and no project invitation".
- "asking for more plans writes one entry a year; a second ask answers already_asked with the day".

**`events.test.ts`** (I9).
- "the record only grows" (no console module updates or deletes `organisation_events`: source; and the count never falls across a scripted run).
- "a payload with an address or a code cannot be stored" (the writer drops unknown keys; a direct insert is refused by the table).
- "a start entry holds a day, no user and an empty payload".
- "an entry with a given id is written once" (the HQ view replay).
- "a nulled actor reads A former member; an unknown kind still renders".

**`flag-off.test.ts`** (I7).
- "with the console off every action answers switched_off and writes nothing".
- "with the console off a plan given earlier still redeems".
- "with the console off the signed issuance route still reads back and withdraws".
- "with issuing off, send again, reveal, staff changes and every read still work".
- "the directory answers with the console off"; "erasure and export run with the console off".

**`suppression.test.ts`** (I14) and **`use-read.boundary.test.ts`**.
- "started under three is withheld, and waiting with it".
- "started of three or more with a waiting figure under three still shows both (question 6 is not built)".
- "a rate with a base under five or a numerator under three is withheld".
- "the two delivery splits are shown together or not at all".
- "typical days needs five started plans, and the list of durations is not in the response".
- "use is not_counted when capture is off or no counted-from day is set, and too_few under five started plans".
- "a day is marked at three couples and not at two, and the count is not in the response".
- "today is never a day; days before the counted-from day are absent".
- "a couple whose recipient declined, and an erased couple, are not counted"; "one couple with ten events counts once"; "another venue's couples never lift this venue's day"; "an event at 23:30 UTC in summer lands on the next Irish day".
- "for every started count from 0 to 6, a viewer's response holds no figure the floors forbid".
- Boundary (source, in the idiom of `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs`, cited from the proof): "the use read touches only its five tables, projects a label and a count, and takes the venue from the scope".

**`read.test.ts`** (`read.ts`, section 6). Seeds rows directly through `test-support.ts`.
- "the frame's allowance, counted and remaining agree with the policy functions"; "a non-owner is shown active for payment due and pilot".
- "loadPlans lists this venue's plans newest first, each in the state its columns give".
- "loadPlan returns null for an unknown id and the detail for a known one".
- "a coordinator's team has names and roles and no address, invitation or record; an owner's has all three".
- "a member whose name is null reads A team member, with their initials" (section 6.6).
- "the record pages by fifty with before, and an erased actor reads A former member".
- "Account for an owner has canAsk true and for a coordinator canAsk false" (the table in section 6.2).

**`erasure.test.ts`** (I6) and **`retention.test.ts`**.
- "the user references in the five tables are exactly the four that erasure handles" (`pragma_table_info` for every `organisation%` table).
- "no foreign key targets users and no trigger exists on the five tables".
- "erasing a sole owner succeeds with foreign keys on, keeps the venue, its plans and its record, and leaves no row that names the user" (through `eraseAccountData`, `src/server/account-erasure.ts:164`).
- "an erased member's entries stay and read A former member".
- "a couple's erasure changes no console row and writes no entry; the plan stays started".
- "a couple erased before the console looked reads started with no day".
- "`removeTypedAddresses` nulls the address of plans started or withdrawn at or before the cut-off, and nothing else"; "it never touches an unstarted plan, whatever its age"; "it is safe to run twice and writes no entry"; "after removal the original request still replays".
- "`removeStaleInvitations` deletes only invitations that expired at or before the cut-off".
- "nothing outside the policy module and tests uses the recommended period" (source).

**`structure.test.ts`**. Reads source as text, in the manner of `src/lib/venue-console/flags.test.ts:47-78`. "Console files" means every non-test file under `src/server/venue-console/`, `src/lib/venue-console/`, `src/app/app/venue/`, `src/components/app/venue/` and `src/server/actions/venue-console.ts`.

| Pin | Rule |
|---|---|
| P1 | "the console never imports the request signer": no console file contains `signIssuanceRequest`, `signDirectoryRequest`, `venue-issuance/service-auth` or `venue-directory/service-auth` |
| P2 | Only `issue.ts` and `withdraw.ts` import `@/server/venue-issuance/store` |
| P3 | `readCode`, `readManifest` and `readback` are imported only by `code-custody.ts` (and the last two by `src/server/venue-directory/store.ts`) |
| P4 | `readCanonicalVenueClaim` appears in no console or directory file |
| P5 | `readCodeForDelivery` is imported only by `handover.ts` and `send.ts` |
| P6 | No file under `src/server/venue-console/` except `session.ts` imports the database singleton, `@/server/auth`, `@clerk/` or `next/` |
| P7 | "console code never touches project membership": no console file mentions `workspaceMembers`, `pendingInvites`, `workspaces`, `tasks`, `notes`, `comments`, `attachments` or `shareLinks` |
| P8 | `console.` appears in no console file; `opLog` only in `failure.ts` |
| P9 | `organisationEvents` is inserted only in `events.ts`; no file but `src/server/account-erasure.ts` updates it; nothing deletes from it |
| P10 | `organisationPlans` is inserted only in `issue.ts`; `organisationMembers` is inserted only in `invitations.ts` and updated or deleted only in `members.ts` and `account-erasure.ts`; `organisations` is inserted or updated only in `src/server/venue-directory/store.ts` |
| P11 | The casts `as IssuePermit`, `as VenueScope` and `as OrganisationHandle` appear only in `policy.ts` and `scope.ts` |
| P12 | Nothing under `src/lib/venue-console/` or `src/lib/venue-directory/` imports `@/server`, `next`, `@clerk`, `drizzle-orm`, `node:crypto` or `server-only` |
| P13 | The directory's five files import nothing from authentication and never mention the console switch |
| P14 | Every `page.tsx` under `src/app/app/venue/` contains `await requireAppAccessTasks();` and a call to `openVenuePage(`; none reads a venue, sponsor or organisation id from `params` or `searchParams` |
| P15 | Every exported action in `src/server/actions/venue-console.ts` except `acceptVenueInvitationAction` calls `withVenueWrite(`; no action has a parameter named for a venue, a sponsor or an organisation |
| P16 | `read.ts` and `review-fixture.ts` return views only through the `toVenue...` builders |
| P17 | `recipientEmail` is read only in `issue.ts`, `send.ts`, `read.ts` and `retention.ts` |
| P18 | `test-support.ts` is imported only by test files |
| P19 | `src/server/venue-issuance/store.ts` exports both `executeVenueIssuance` and `executeVenueIssuanceOnce` |

**`registration.test.ts`**. "every venue test file is named in a script that a stage runs": every `*.test.*` file under `src/lib/venue-console/`, `src/server/venue-console/`, `src/lib/venue-directory/` and `src/server/venue-directory/`, and `scripts/db/venue-console-migration.test.mjs`, appears in `test:venue-console`, `test:venue-directory`, `test:venue-console-rehearsal` or `db:contract` in `package.json`, and the three test scripts appear in `scripts/app-test-stages.json`.

### 9.2 Pure tests: `src/lib/venue-console/`

- **`policy.test.ts`** (new). "the allowance year starts on the joined day and renews on its anniversary" (the day before, the day itself, 29 February); "a plan counts in the year of its Irish creation day, and not once withdrawn" (a plan made at 23:30 UTC on the last summer day of a year belongs to the next); "what is left never goes below zero"; "the gate checks in its fixed order and the first failure wins"; "`issuingStatus` agrees with `decideIssue` for every combination of its facts"; "only cancelled closes giving"; "non-owners are shown active for payment due and pilot"; "each role has exactly its pages"; "the rate limit names when it opens"; "a start instant becomes its UTC day"; "a plan runs at least 548 days from its start, and days left never go below zero"; "the eligibility window includes its start and excludes its end"; "the eligibility reference fits the protocol's pattern"; "give input: a label with an address or a code in it is refused, twenty-six plans are refused, an email plan needs an address, a date must be a real day"; "the console's time zone is the venue time zone" (equality with `VENUE_TIME_ZONE`, `src/lib/account/instrumentation/call-site.ts:15`).
- **`view-model.test.ts`** (new). "each builder returns exactly its key list whatever it is handed" (an input with extra keys, one per type).
- **`result.test.ts`** (new). "every reason has a sentence"; "no sentence has an exclamation mark, a dash used as punctuation, a price, or a promise about the length of a plan".
- **`invitation-token.test.ts`** (new). "a project invite token is not an organisation token, and the reverse"; "an organisation token's path survives `inviteReturnPath`" (`src/lib/auth/invite-intent.ts:2-6`).
- **`model.test.ts`** (extend, `:123-135` are the suppression cases today). "a rate that describes fewer than three couples is withheld" (`venueRate(2, 10)`); "the six new entry kinds have payload lists, and none allows an address"; "the shared timeline is null on every plan view".
- **`flags.test.ts`** (extend). "the issuance switch is on only for exactly true and a known environment"; "`canVenueConsoleIssue` agrees with the switch"; the list at `:50-60` gains `app/redeem/[code]/page.tsx`, `server/account-erasure.ts` and `server/projects/project-deletion-rows.ts`; "the switch and the signed route agree: off answers 503, on with no signature answers 401".
- **`review-fixture.test.ts`** (rewrite, `:10-75` today). The same payload checks over every review state and every section 6 type; "the fixture's allowance is 80" (replacing the null pinned at `:69-73`); "a start is a day in every state"; "a viewer's fixture has no plan, staff address, invitation or record"; "every state the lab draws has data to draw it"; "the fixture is invented: example addresses only, and codes only in the separate handover read".

### 9.3 The directory: `src/lib/venue-directory/`, `src/server/venue-directory/`

- **`service-auth.test.ts`**. "a signed request verifies; a changed body, a wrong path, a query string, a stale time and a wrong epoch do not"; "a secret equal to any other service's secret is invalid"; "an issuance signature does not verify as a directory request, and the reverse".
- **`protocol.test.ts`**. "each command accepts exactly its keys"; "bounds: allowance 0 to 10,000, a window that ends after it starts, a revision of at least 1, a real address".
- **`store.test.ts`**. "provision makes the venue, the owner invitation and the entry together, and sends one email"; "an identical provision writes nothing and sends nothing"; "the same sponsor with different content, and a taken slug, conflict"; "a provision for another environment is invalid"; "set_terms applies a higher revision, ignores an identical one, and refuses a lower or a changed one, so an old request replayed after a new one changes nothing"; "a standing change and a terms change each write their entry"; "invite_owner works only for a venue with no owner, and a replay inside the cooldown sends nothing"; "read_organisation counts members by role and reports the first owner invitation as none, unsent, pending, expired or accepted"; "read_plans pages by fifty, and one damaged plan reads conflict alone"; "an operator's first page writes one HQ view entry however often the request is replayed; a reconcile read writes none"; "no readback holds a label, an address, a date, a code, a fingerprint, a hash, a user, a link or a start day" (sentinels); "the handler answers 503 when disabled, 413 when too large, 401 for a bad signature, 400 for an unknown command, 404, 409"; "the handler logs nothing".

### 9.4 The migration: `scripts/db/venue-console-migration.test.mjs`

Modelled on `scripts/db/project-drive-subfolders-migration.test.mjs:1-30` (apply the ledger up to the prior head with `runMigrations`, then up to this migration, then again) and on `spike-0048-sql.mjs` in the proof folder, whose refusals and acceptances it copies. One test, "0048 rehearses from the prior head with foreign keys on, proves its receipt, refuses what its checks exist to refuse, and replays as a no-op", with these named assertions inside it:

- applied is exactly `["0048_venue_console"]`; a second run applies nothing; every receipt proof returns its expected value; integrity is ok and the foreign-key check is empty, on the empty database and again after the rows below.
- "the same person cannot be in two venues" (I1, decision 13).
- "a plaintext token cannot be stored" (I16).
- "a redeemed entry with a user id is refused by the table", "a redeemed entry written as a member is refused" (I10).
- "a start time cannot be stored in started_on", "a start day needs an observation" (I15).
- "a code cannot be a plan id or sit in a label"; "an address cannot sit on a handed-over plan"; "two plans cannot share an issuance".
- "an address, a code or a 64-character hash cannot be stored in a payload" (I9).
- "an entry cannot point at another venue's plan" (foreign keys on).
- "a started plan's row cannot also be withdrawn".
- "the erasure statements are accepted: an actor nulled, a sole owner deleted" (I6).

### 9.5 Existing tests that gain cases

| File (where it runs) | Cases added |
|---|---|
| `src/server/account-erasure.test.ts` (`test:project-drive`, `package.json:59`) | The seed gains two venues with the target as sole owner of one, a bystander in each, an invitation the target sent, entries with the target as actor and as subject, and a plan with a label and a typed address. Residuals: no member row, no entry or invitation naming the user. Survivors: both venues, every entry, the plan, the bystanders, the invitation with a null inviter. New test: "a sole owner's erasure goes through and leaves the venue with no owner" |
| `src/server/account-unified-erasure.test.ts` (same script) | The same rows are gone through the unified path and the bystander's are intact |
| `src/server/account-export.test.ts`, `src/server/account-unified-export.test.ts` (`scripts/app-test-stages.json:216-217`, from the proof) | "the venueStaff section has exactly its keys"; "it holds no invited address, label, typed address, licence code id, token hash or other member"; "a couple's export has the section with empty arrays" |
| `src/server/venue-never-a-collaborator.test.ts` (`scripts/app-test-stages.json:150`, from the proof) | "a venue member row creates no project membership and opens no project"; "an organisation token never reaches the project invite lookup, and a project token never reaches the venue component" |
| `src/server/venue-issuance/store.test.ts` (`test:venue-issuance`, `package.json:79`) | Every existing case passes unchanged. One added: "the single-attempt entry joins a caller's transaction: an outer failure undoes the code and the receipt" |
| `src/server/venue-issuance/erasure.test.ts` (same script) | "with a plan row present, a couple's erasure leaves it identical column for column, writes no entry, and the readback stays claimed" |
| `src/server/tenant-scope-rules.test.mjs` (`scripts/app-test-stages.json:74`, from the proof) | "a read by organisationId is scoped"; "with weak tokens off, a read by id, by token hash, or scoped only inside a left join is not"; "a surface with no weakTokens key behaves as before"; "drift catches an ungoverned table with organisation_id and a governed name missing from the schema" |
| `src/server/tenant-scope.test.mjs` | No new body: its loops pick up the new surface. It must stay green |
| `src/components/shell/shell-nav.test.ts` (`test:suite-url-and-switcher`, `package.json:64`) | "the venue destination owns /app/venue, gives it a breadcrumb, and is in none of the pinned lists" |
| `src/lib/auth/invite-intent.test.ts` (`test:invite-arrival`, `package.json:74`) | "an organisation token's invite path survives the sign-in round trip" |

### 9.6 Registration

Owned by one package (WP9), because both files are shared:

1. `package.json:80`, `test:venue-console`: add `--test-concurrency=1` (the script has none today; `test:venue-issuance` at `:79` shows the form) and name every test file in 9.1 and 9.2.
2. A new script `test:venue-directory` naming the three files in 9.3, and a new stage `["pnpm", "test:venue-directory"]` in `scripts/app-test-stages.json` after the venue-console stage (`:340-343`).
3. A new script `test:venue-console-rehearsal` (`node scripts/venue-console/run-rehearsal.mjs`, section 10) and its stage beside it.
4. `package.json:49`, `db:contract`: append `scripts/db/venue-console-migration.test.mjs` to the list of files it runs.

Do not run the whole `pnpm test` on the Windows workstation to prove these: it takes over half an hour and dies there at an unrelated native crash. Run each file with the command at the top of this section, and let CI run the stages.

---

## 10. The scripted rehearsal on isolated databases

ADR-009's release gate requires it: "the scripted rehearsal passes on isolated databases" before any console route may be reachable in production (Studio `docs/architecture/ADR-009-venue-console.md`, "Release gate").

**What it is.** `scripts/venue-console/run-rehearsal.mjs`, modelled on `scripts/sponsored-use/run-venue-rehearsal.mjs:1-19`: it starts one Node process with an explicit environment (`NODE_ENV=test` and the operating system's own path and temp variables, nothing inherited, so no provider key, database address or Clerk secret can be present) and runs `src/server/venue-console/rehearsal.test.ts` with `--test-concurrency=1`. Unlike the existing venue rehearsal it needs no Studio checkout: HQ's side is played by requests the test signs itself with `signDirectoryRequest` (the only importers of the signer are tests and this file, pin P1).

**Its databases.** Two, both temporary files it creates and removes. Database A is built by the real migration runner from an empty file (`runMigrations` with the validated ledger, the call shape at `scripts/db/project-drive-subfolders-migration.test.mjs:8-17`), then given `PRAGMA foreign_keys=ON` and WAL: the walk runs on the schema as a release would create it, with foreign keys enforced throughout. Database B is `freshFileDb()` (foreign keys off, the state every other test uses), and the same walk is run on it. Passing on both shows the behaviour does not lean on a foreign key. Not verified: that `runMigrations` accepts a file-backed client exactly as it accepts the in-memory one in that test; if it does not, build database A with `freshFileDb()` and switch foreign keys on after seeding.

**Its cast.** Invented only: Glenmara House and Second House; staff Róisín, Dara and Pauline with `glenmara.example` addresses; couples with `example.com` addresses; codes minted during the run on the temporary database. A mailer that appends to an array. A clock the script advances. One environment object: `VENUE_CONSOLE_ENABLED=true`, `VENUE_ISSUANCE_ENABLED=true`, `VENUE_ISSUANCE_ENVIRONMENT=internal_test`, `VENUE_DIRECTORY_ENABLED=true`, and a `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` generated for the run and discarded with it (without the directory switch and its secret, step 1 would answer 503; decision 9 and section 5.13). Every result, every directory response body and every line written to `console.error` or `console.warn` is appended to a transcript.

**The walk, and what each step asserts.**

1. **HQ provisions Glenmara House** (allowance 30) through `handleVenueDirectory`. 200. The readback says no owner and a pending first invitation. One email was captured, to the owner's address, holding an `/invite/org-` link. The response holds no link. The same signed request again: 200, no second email, no new row. The same sponsor with another name: 409. No signature: 401. The service disabled: 503. Then HQ provisions Second House.
2. **The owner accepts.** The token is taken from the captured email, the only place it exists. A wrong address is refused first. Then: a member with role owner, no invitation row, a `staff_joined` entry, the directory reports one owner and "accepted", and no project membership or project invitation was written.
3. **The owner invites a coordinator and a viewer**, and both accept. The viewer trying to give: `not_allowed`. A signed-in person in no venue: `not_found`.
4. **The coordinator gives one plan by email.** The line says `sent`. One email was captured whose text holds a `/redeem/VENUE-` link. The database holds one code row, one manifest and receipt, one plan, a `plan_issued` and a `plan_sent` entry. The result holds no code.
5. **The same request again.** `replayed: true`, equal plans, no new row, no second email.
6. **A batch of twenty-five by hand.** Twenty-five plans, twenty-five code rows, twenty-five single-code manifests. The allowance shows 26 given and 4 left.
7. **The limit and the rate.** A batch of five: `limit_reached` with 4 left of 30, nothing written. HQ raises the allowance to 200 (`set_terms`, revision 2). A batch of twenty-five now: `rate_limited` with a time, nothing written. The clock moves an hour and it succeeds.
8. **Reveal.** For one handed-over plan: a code and a link; the `plan_handover_read` entry exists; the code equals the code row. The viewer's reveal: `not_allowed`.
9. **A couple starts.** Couple A redeems the emailed plan through `claimCompEntitlement` with the code from the captured email. After the next reconcile the plan reads `redeemed`, with the UTC day as `startedOn` and that day plus 548 as `runsUntilAtLeast`; there is one `plan_redeemed` entry with no actor and a day. No response holds the couple's user, project or address.
10. **Withdraw.** An unstarted plan: withdrawn, its code no longer redeems, and one more plan is left in the allowance. The started plan: `already_started`. The withdrawn one again: `already_withdrawn`.
11. **Email trouble.** A second emailed plan with the mailer set to refuse: `send_failed`. Correct the address, send: `sent`. Send again at once: `cooldown` with a time.
12. **Tenant isolation.** Second House's owner uses Glenmara's plan id, member reference and invitation reference in every action: each answer is `not_found` and equals the answer for a random id; Glenmara's rows are unchanged. Second House gives a plan with a request key Glenmara used: a new plan in Second House.
13. **Staff.** The coordinator is made an owner. The two owners remove each other at the same moment: exactly one owner remains. That owner cannot step down: `last_owner`. The removed person's next action: `not_found`.
14. **Standing.** HQ sets cancelled (revision 3). Give: `standing_closed`. Withdraw and reveal still work. Couple B redeems a plan given before the cancellation. A replay of the revision 2 request: 409 and nothing changes.
15. **HQ reads.** `read_plans` as an operator: plans with their states, one `hq_view` entry; the same signed request again: still one; as reconcile: none added. `read_organisation` shows the counts. No body holds a label, an address or a code.
16. **More plans.** The owner asks: the directory shows the day. Asks again: `already_asked`.
17. **Erasure.** The viewer's account is erased through `eraseAccountData`: their member row is gone and nothing names them. The sole owner's account is erased: it succeeds, the venue has no owner, the directory says so, and `invite_owner` sends a new invitation. Couple A's account is erased: their plan row is identical before and after, the plan still reads `redeemed`, no entry was written.
18. **Address removal.** `removeTypedAddresses` with a cut-off of now: the started and the withdrawn emailed plans lose their address, unstarted ones keep theirs, and the request from step 4 still replays to the same plan.
19. **The console off.** With `VENUE_CONSOLE_ENABLED=false`: every action answers `switched_off`; an unstarted plan still redeems; the signed issuance route still reads back; the directory still answers.

**What it asserts over the whole run.**

- The transcript holds no forbidden key and none of the sentinels: no code or fingerprint outside the reveal results and the mail outbox, no manifest hash, no user id or Clerk id, no project id, no couple's account address, no invitation token outside the mail outbox.
- No captured log line holds a code, a label, an address or a token.
- The count of `organisation_events` never fell between steps, and no payload holds an `@` or `VENUE-`.
- There is exactly one code row and one manifest for each plan.
- The counts of `workspace_members` and `pending_invites` changed only where the script itself created a couple.
- The mail outbox holds only invented addresses, and nothing left the process: the mailer is the array, and no provider key is in the environment.
- `PRAGMA integrity_check` is ok and `PRAGMA foreign_key_check` is empty on both databases.

The rehearsal proves the server. It does not prove a screen: rendered checks are the fixture runner's job (WP7).

---

## 11. Work packages

Ten packages. WP0 goes first and alone. WP1 to WP7 then run at the same time. WP8 follows WP1 to WP5. WP9 is last and alone. No file is owned by two packages. Until WP9 registers the tests, each package proves itself by running its own files with the single-file command from section 9.

Shared files, and their one owner:

| Shared file | Owner | What the others need from the owner |
|---|---|---|
| `src/server/db/schema.ts` | WP0 | Nothing more: all five tables are declared there |
| `src/server/tenant-scope-rules.mjs` and its test | WP0 | Nothing more |
| `src/lib/venue-console/model.ts`, `flags.ts`, `policy.ts`, `view-model.ts`, `result.ts` and their tests | WP0 | Every other package imports these and edits none |
| `src/lib/venue-console/review-fixture.ts` and its test | WP0 | WP6 (`open.ts` and every page's review branch) and WP7 (the fixture runner, every state in section 7.5) read it; it is built only from WP0's types |
| `src/server/venue-issuance/store.ts` and its two tests | WP1 | Nothing |
| `src/server/account-erasure.ts`, `src/server/account-export.ts` and their tests | WP5 | Nothing |
| `src/app/invite/[token]/page.tsx`, shell and path files | WP6 | WP7 needs the one-line branch and the sidebar prop |
| `package.json`, `scripts/app-test-stages.json` | WP9 | Every package needs its test files named (section 9.6) |
| `experience/registry.json`, `experience/critical-fixtures.json` | WP9 | WP6 needs twelve registry entries. Every pinned file in the list below needs its hash refreshed once its owner has finished with it |
| `CHANGELOG.md` | WP9 | One entry |

**Pinned files this design edits.** Twenty-one of the files the packages edit are listed in `renderedSourceInputs` in `experience/critical-fixtures.json`, and `pnpm experience:fixtures` fails the moment any of them changes (`scripts/experience/critical-fixtures.mjs:473-478`). Line numbers are in `experience/critical-fixtures.json`, read in this session:

| Package that edits it | Pinned file (line) |
|---|---|
| WP0 | `src/server/db/schema.ts` (3492), `src/server/tenant-scope-rules.mjs` (3668), `src/server/tenant-scope-rules.test.mjs` (3669) |
| WP1 | `src/server/venue-issuance/store.ts` (3680), `store.test.ts` (3679), `erasure.test.ts` (3675) |
| WP2 | `src/server/venue-never-a-collaborator.test.ts` (3681) |
| WP5 | `src/server/account-erasure.ts` (3247), `account-erasure.test.ts` (3246), `account-unified-erasure.test.ts` (3252), `account-export.ts` (3250), `account-export.test.ts` (3249), `account-unified-export.test.ts` (3254) |
| WP6 | `src/app/invite/[token]/page.tsx` (1910), `src/lib/product-urls.ts` (2903), `src/components/shell/shell-nav.ts` (2654), `shell-nav.test.ts` (2653), `src/components/app/conversation-navigation-runtime.tsx` (1993), `src/components/shell/app-sidebar.tsx` (2638), `src/lib/auth/app-return.ts` (2772), `src/lib/auth/invite-intent.test.ts` (2773) |

Not pinned: the migration files, `model.ts`, `flags.ts`, `review-fixture.ts` and their tests, `package.json`, `scripts/app-test-stages.json`, `experience/registry.json` and `CHANGELOG.md` (each counted with `grep -cF` in this session).

**How a pin is refreshed.** By hand. `pnpm experience:fixtures:write` (`package.json:21`) writes only `experience/registry.json` (`critical-fixtures.mjs:589-590`), and it exits on a stale pin before it writes anything (`:580-586`). The pinned value of a text file is the SHA-256 hex of the file read as UTF-8 with CRLF and CR turned into LF, and no byte-order mark is stripped (`:477`). This command, run from the App root, reproduced the current pins of `schema.ts`, `store.ts` and the invitation page exactly in this session:

```
node -e "const c=require('node:crypto'),f=require('node:fs');for(const p of process.argv.slice(1))console.log(c.createHash('sha256').update(f.readFileSync(p,'utf8').replace(/\r\n?/g,'\n')).digest('hex'),p)" <pinned file> ...
```

WP9 runs it on the twenty-one files once their owners are done, writes each value at its line, then runs `pnpm experience:fixtures:write` for the registry and `pnpm experience:fixtures` to confirm. Until WP9, a package's own gate does not include `experience:fixtures`.

**WP0. Foundation.** The migration, the declarations and every piece another package imports.
- Creates: `drizzle/0048_venue_console.sql`; `drizzle/receipts/venue-console-2026-12-02.json`; `scripts/db/venue-console-migration.test.mjs`; in `src/lib/venue-console/`: `policy.ts`, `policy.test.ts`, `result.ts`, `result.test.ts`, `view-model.ts`, `view-model.test.ts`, `invitation-token.ts`, `invitation-token.test.ts`; in `src/server/venue-console/`: `scope.ts`, `failure.ts`, `ids.ts`, `events.ts`, `mailer.ts`, `write.ts`, `test-support.ts`, `structure.test.ts`, `roles.test.ts`, `events.test.ts`.
- Edits: `drizzle/migration-ledger.json`, `drizzle/meta/_journal.json`, `src/server/db/schema.ts`, `src/lib/venue-console/model.ts`, `model.test.ts`, `flags.ts`, `flags.test.ts`, `review-fixture.ts`, `review-fixture.test.ts` (the rewrite in section 7.5), `src/server/tenant-scope-rules.mjs`, `src/server/tenant-scope-rules.test.mjs`.
- Depends on: nothing.
- Done when: `corepack pnpm db:contract` passes; `node --test scripts/db/venue-console-migration.test.mjs` passes; `node --test src/server/tenant-scope-rules.test.mjs src/server/tenant-scope.test.mjs` passes; each new and edited test file, the rewritten `review-fixture.test.ts` included, passes with the single-file command, except pin P19 in `structure.test.ts`, which cannot pass until WP1 splits the store; `corepack pnpm typecheck` passes.

**WP1. Plans.** Give, withdraw, reveal, send, reconcile, and the store's split.
- Creates, in `src/server/venue-console/`: `code-custody.ts`, `issue.ts`, `withdraw.ts`, `handover.ts`, `send.ts`, `plan-email.ts`, `reconcile.ts`, `plan-edits.ts`, and the tests `issue-gate.test.ts`, `issue-atomicity.test.ts`, `idempotent-retry.test.ts`, `withdraw.test.ts`, `send.test.ts`, `plan-email.test.ts`, `handover.test.ts`, `reconcile.test.ts`, `plan-edits.test.ts`.
- Edits: `src/server/venue-issuance/store.ts`, `src/server/venue-issuance/store.test.ts`, `src/server/venue-issuance/erasure.test.ts`.
- Depends on: WP0.
- Done when: its nine test files pass; `structure.test.ts` (WP0's file) now passes in full, P19 included; `corepack pnpm test:venue-issuance` passes (the store's own tests, unchanged, plus the two added cases); `src/lib/venue-console/flags.test.ts` still passes (the store file gained no console string).

**WP2. Staff.** Members, invitations, asking for more plans.
- Creates, in `src/server/venue-console/`: `members.ts`, `invitation-secret.ts`, `invitations.ts`, `staff-email.ts`, `more-plans.ts`, `last-owner.test.ts`, `invitations.test.ts`, `more-plans.test.ts`.
- Edits: `src/server/venue-never-a-collaborator.test.ts`.
- Depends on: WP0. It delivers `writeOwnerInvitation` and `sendInvitationEmail` first, because WP3 calls them.
- Done when: its three test files and the edited collaborator test pass.

**WP3. HQ's directory.**
- Creates: `src/lib/venue-directory/protocol.ts`, `protocol.test.ts`, `service-auth.ts`, `service-auth.test.ts`; `src/server/venue-directory/store.ts`, `handler.ts`, `store.test.ts`; `src/app/api/internal/venue-directory/route.ts`.
- Edits: nothing.
- Depends on: WP0; two functions from WP2 (above). It can start on the protocol, the signature, the handler and the reads at once.
- Done when: its three test files pass; `src/lib/venue-console/flags.test.ts` passes (the issuance files are untouched).

**WP4. Reads and insights.**
- Creates, in `src/server/venue-console/`: `read.ts`, `insights.ts`, `use-read.ts`, `read.test.ts`, `suppression.test.ts`, `use-read.boundary.test.ts`.
- Edits: nothing.
- Depends on: WP0. Its tests seed rows directly through `test-support.ts`, so it does not wait for WP1.
- Done when: its three test files pass; `node --test src/server/tenant-scope.test.mjs` passes with its reads in place.

**WP5. Erasure, export and retention.**
- Creates, in `src/server/venue-console/`: `retention.ts`, `retention.test.ts`, `erasure.test.ts`.
- Edits: `src/server/account-erasure.ts`, `src/server/account-erasure.test.ts`, `src/server/account-unified-erasure.test.ts`, `src/server/account-export.ts`, `src/server/account-export.test.ts`, `src/server/account-unified-export.test.ts`.
- Depends on: WP0.
- Done when: those tests pass with the single-file command; `corepack pnpm test:venue-rehearsal` is unaffected (it loads `account-erasure.ts`, and the edit imports nothing new but schema tables).

**WP6. Routes, actions and the way in.**
- Creates: `src/server/venue-console/session.ts`; `src/server/actions/venue-console.ts`; under `src/app/app/venue/`: `page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `give/page.tsx`, `plans/page.tsx`, `plans/[planId]/page.tsx`, `insights/page.tsx`, `team/page.tsx`, `team/record/page.tsx`, `account/page.tsx`, `_lib/open.ts`.
- Edits: `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, `src/components/shell/shell-nav.ts`, `src/components/shell/shell-nav.test.ts`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/shell/app-sidebar.tsx`, `src/lib/auth/app-return.ts`, `src/lib/auth/invite-intent.test.ts`.
- Depends on: WP0 for types. It calls functions from WP1, WP2 and WP4 by the signatures in section 3, so it can be written at once and typechecks when they land. It imports screen components from WP7 by the names below.
- Done when: `corepack pnpm typecheck` and `corepack pnpm lint` pass; `structure.test.ts` pins P14 and P15 pass; `corepack pnpm test:suite-url-and-switcher` and `corepack pnpm test:invite-arrival` pass; each route renders in review mode at every address in section 7.5 with no console error (a rendered check, by whoever is permitted to run a server; none was run for this document).

**WP7. Screens.** The components the pages render, from the locked design.
- Creates: everything under `src/components/app/venue/` (including `organisation-invitation.tsx` and one stylesheet) and a fixture runner under `experience/venue-console/` modelled on `experience/home-overview/` (`venue-map/ui-shell.md` section 7.6).
- Exports, with these props, from `src/components/app/venue/`: `VenueHome { frame, waiting: VenuePlanLine[] | null, insights: VenueInsightsView | null }`, `VenueGive { frame, requestKey }`, `VenuePlans { frame, lines }`, `VenuePlan { frame, plan: VenuePlanDetail, reviewHandover?: { code, link } }`, `VenueInsights { frame, insights }`, `VenueTeam { frame, team }`, `VenueRecord { frame, page: VenueRecordPage }`, `VenueAccount { frame, account }`, `VenueLoading {}`, `VenueNotFound {}`, `OrganisationInvitation { token }`.
- Edits: nothing outside its folders.
- Depends on: WP0 (types and the review fixture), WP6 (the action names in section 7.3).
- Done when: the fixture runner passes at its four sizes in light and dark for every state in section 7.5; `corepack pnpm first-contact:language` passes; after a build, `corepack pnpm perf:budgets` passes or a recorded delegated decision raises the ceiling (section 12).

**WP8. Cross-cutting proofs and the rehearsal.**
- Creates, in `src/server/venue-console/`: `tenant-isolation.test.ts`, `payload-allowlist.test.ts`, `log-custody.test.ts`, `flag-off.test.ts`, `rehearsal.test.ts`; and `scripts/venue-console/run-rehearsal.mjs`.
- Edits: nothing.
- Depends on: WP1 to WP5.
- Done when: the four test files pass and `node scripts/venue-console/run-rehearsal.mjs` passes on both of its databases.

**WP9. Integration.** The shared lists, last.
- Creates: `src/server/venue-console/registration.test.ts`.
- Edits: `package.json` (section 9.6), `scripts/app-test-stages.json`, `experience/registry.json` (twelve entries, section 7.1), `experience/critical-fixtures.json` (the twenty-one pins listed above, refreshed by hand), `CHANGELOG.md`, and the environment-name documentation for `VENUE_DIRECTORY_ENABLED`, `VENUE_DIRECTORY_SECRET`, `VENUE_DIRECTORY_KEY_EPOCH` and `VENUE_USE_COUNTED_FROM` (names only, never values; which file documents environment names was not read).
- Depends on: everything.
- Done when: `corepack pnpm db:contract`, `corepack pnpm test:venue-console`, `corepack pnpm test:venue-directory`, `corepack pnpm test:venue-issuance`, `corepack pnpm test:venue-console-rehearsal`, `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm experience:fixtures`, `corepack pnpm experience:validate` and `corepack pnpm build` pass; then CI runs the whole of `pnpm test`.

---

## 12. Risks, and what is deliberately not built

### 12.1 Evidence produced for this design (R1)

Two throwaway scripts in the proof folder, run in this session against the App's own libSQL client on temporary files. Neither touched the repository.

`spike-sequential-savepoints.mjs` (decision 2): several nested transactions in a row inside one outer immediate transaction.

```
commitTogether               { codes: 3, plans: 3 }
outerThrowRollsBackReleased  { threw: true, codes: 0, plans: 0 }
innerFailureRollsBackAll     { threw: true, codes: 0, plans: 0 }
connectionUsableAfterFailure { codes: 1 }
```

`spike-0048-sql.mjs` (section 2): reads the SQL and the proof table out of this document, applies the SQL chunk by chunk with foreign keys on, runs every proof, then tries the writes the checks exist to refuse.

```
{ chunks: 19, proofs: 22, refused: 26, accepted: 14, problems: [] }
```

The 22 are the 19 receipt proofs plus three repeated on the populated database. Among the 26 refusals: the same person in a second venue; a plaintext token in `token_hash`; a code as a plan id and inside a label; a start entry with a user id; an address, a code and a 64-character hash in a payload; another venue's plan on an entry. Among the 14 acceptances: an actor nulled and a sole owner deleted.

What these do not prove: the split of `store.ts` itself (it is specified in section 3.3 and typechecked only in `prove-atomicity.md`'s dry run), any service in section 5, or anything rendered.

### 12.2 Risks

1. **Client JavaScript budget.** About 1.1 to 1.4 KiB of headroom under the ceiling by `venue-map/ui-shell.md` section 7.2; 2.5 KB on the total and none on the largest chunk by the measurement in `prove-critic-followups.md` section 3 (build provenance inferred, CI not measured). The two disagree; section 7.3 plans for the smaller. The islands in section 7.3 will probably exceed it. A raise needs a recorded founder or delegated programme decision; the no-island variant in section 7.3 is the way out.
2. **0048 cannot reach `main` until a production migration is authorised** (decision 21). The console lives on its release branch until then.
3. **Pinned hashes and the registry.** Editing any of the twenty-one pinned files in section 11 fails `pnpm experience:fixtures` until WP9 refreshes its line in `experience/critical-fixtures.json` by hand (the method is in section 11 and was checked against three current pins), and adding a page fails `experience:validate` until `experience/registry.json` has its entry. Until WP9, branches built from WP0 to WP8 are red on that check by design.
4. **The flag is off under production builds.** `next build && next start` (the browser matrix) runs with production `NODE_ENV`, so the console is not found there unless `VENUE_CONSOLE_ENABLED` is set in that environment (`venue-map/ui-shell.md` section 11).
5. **Reconcile cost.** Each Home, Plans and Insights load runs one statement that reads every used or withdrawn code row in the deployment. That is small today. If it grows, the answer is an indexed generated column on `comp_codes`, which is a migration to a table this work does not alter. Reconcile also runs only when someone opens the console.
6. **A plan given by HQ through the signed issuance route for the same sponsor has no plan row**, so it is not in the venue's list or its allowance. Plans given by the console are, in turn, invisible to Studio's own records until Studio reads the directory. Which of the two HQ uses for a venue that has a console should be one or the other, and that is HQ's to settle.
7. **One venue per person.** Someone who works for two venues needs two accounts (decision 13).
8. **A venue can be left with no owner** by erasure, or by an erasure racing a demotion. Coordinators carry on; nobody can manage staff until HQ sends `invite_owner`.
9. **Allowance is NOT NULL**, against ADR-009 line 56 and the existing fixture test (decision 6). The ADR text should be corrected in Studio.
10. **Email.** "Sent" means accepted for sending: there is no bounce signal. If the process dies between the provider accepting an email and the plan being marked, the outcome is unknown and the screen says so. The sender name is the App's global one ("Signal Tasks", `src/server/email.ts:8`), which is not what the locked design draws. A development preview of the body exists in `sendEmail` (`email.ts:38-48`); the console never reaches it, because it does not call `sendEmail` when email is not set up, and the link sits past the previewed characters in any case.
11. **Custody on two existing public routes.** `/redeem/<code>` and `/invite/<token>` carry a bearer value in the path, and the sign-in round trip carries the path in `redirect_url`. Sentry's redaction covers both paths (`prove-critic-followups.md`); what page analytics records for them was not verified. These predate the console; the console adds traffic to them.
12. **A staff address can outlive its use.** An expired invitation keeps the invited address until an owner cancels or re-invites, because nothing schedules `removeStaleInvitations`. Erasure does not match on an address.
13. **The label is personal data with no decided retention.** It is the venue's words for a couple and stays on the plan row and in the record's text for as long as the venue does. No founder question covers it.
14. **Use marks can change after the fact.** A couple who opts out or is erased can turn a past day off (computed on read; `prove-use-source.md` section 2).
15. **The top bar offers "New task" on venue pages**, and the command palette has no venue entry (section 7.1).
16. **Departures from the locked design**, each for the design owner: weeks as marks and not bars with counts; a role-neutral loading screen; withdraw, send again and reveal stay available when cancelled; no "three months after the day" line anywhere; the email preview shows the real sender; no "added a date" figure; no shared timeline section; "Asked on" with no promise of a reply; a plan card that shows its link and code only after the coordinator asks (decision 15); the `pilot` standing needs words on Account.
17. **This document makes no compliance claim**, and none should be read into "erasure", "retention" or "suppression" here.

Not verified, gathered in one place: the consumer of `STATIC_APP_PATHS`; `.github/workflows/db-migration-drift.yml` (cited from the proof); the line numbers cited in Studio's `ADR-009-venue-console.md` (taken from the parts and not re-read when this document was finished); the client JavaScript headroom on the CI runner, and which of the two headroom figures in section 7.3 is current; whether `runMigrations` accepts a file-backed client; which file documents environment names; whether capture or its cron is on in any hosted environment; what analytics records on the two public routes. Nothing in this document was rendered in a browser, and no service in section 5 has been written or run.

### 12.3 Deliberately not built, because the founder has not decided it

The founder questions are ADR-009's own list. Each delegated default below lives in `src/lib/venue-console/policy.ts` unless stated, and each is a delegated decision, not a founder approval.

| Question | What this design does | Where a later answer lands |
|---|---|---|
| 2. Does each venue need approval before it can give? | Provisioning in HQ is the approval. No self sign-up exists | One more fact and one more check in `decideIssue` |
| 3. What may a venue do while payment is due, and after cancelling? Can unstarted plans still be started after a venue cancels? | Payment due gives. Cancelled does not give. Nothing already given is broken by any standing, and no screen says what happens to unstarted plans after cancellation | `standingPermitsGiving`. Stopping unstarted plans would be an HQ action through the signed issuance route, not console code |
| 4. Is the term opened so the venue's wedding date protects the couple (ADR-009 section 5)? | **Not built.** Every manifest says 548 days. The venue's date changes nothing about the term, and no screen or email promises "three months after the day" | `runsUntilAtLeast`, the manifest built in `issue.ts`, and a paired protocol change in Studio |
| 5. How long is a typed address kept? | **Not decided.** The removal function and its test exist. Nothing schedules it and no screen states a period. 30 days is a recommendation only | `RECOMMENDED_ADDRESS_RETENTION_DAYS` and a scheduled caller |
| 6. Withhold a total when what is left over is under three? | **Not built.** Withholding runs one way (decision 23) | `shownInsights` |
| 7. When does the year of 80 start? | The day the venue joined, renewing on the anniversary | `allowanceYear` |
| 8. Does a plan withdrawn before it starts go back into the 80? | Yes. A started plan always counts | `countedInYear` |
| 9. What happens at the 81st plan? | Giving is refused with a typed reason, the number left and a way to ask. Nothing already given changes. HQ raises the number through the directory | The limit check in `decideIssue` |

Also not built, and not to be promised:

- A price, a checkout or a payment for more plans. The founder said "more at a reduced rate" and gave no price, so no price appears anywhere.
- A production schedule for removing addresses or stale invitations.
- The shared timeline: no consent model exists, the field stays null and nothing is wired.
- A couple-facing notice and control for use totals. Until one exists, use marks should not be shown to a real venue; here they are off unless two server settings are both set, and nothing sets them.
- A year of weekly use, or any stored aggregate (the reporting engine is out of scope).
- A staff seat limit beyond the sanity caps of 50 members and 20 open invitations.
- Sending the couple's email in the venue's name, a reply address, or bounce handling.
- Venue self sign-up, marketing pages, phone apps, a schools screen, a couple-side redesign.
- One person in several venues.
- A venue export.
- HQ ending a started plan from the App, and any scheduled reconcile.
- Real email, live billing, a production migration, a production flag. Nothing in this design touches production, real data or a secret.

---

## Changes made when finishing

This document was joined from six part files (`_part1.md`, `_part2.md`, `_part3.md`, `_part4.md`, `inv-part5.md`, `inv-part6.md`, all left in place) and then checked against the App at `86971d49`. The author's decisions are kept except where noted. Every change below is a delegated decision made when finishing, not a founder approval.

**Joining.** One title, twelve sections in the required order, the duplicate `---` separators at the part boundaries collapsed. Em dashes in the section 3 code comments became colons.

**Citations corrected** (each re-read in this session):

- I14: `model.ts:253-262` became `253-263`; `venueRate` ends at line 263.
- Decision 11: the seven-day invitation period is at `schema.ts:1869`, not `:1868`.
- Section 3.1: the payload value filter is at `model.ts:315`, not `:316`.
- Section 4.2: `auth.ts:51-56` became `:51-55`, the comment, with the throws named at `:68` and `:79`.
- Section 5.0: `wedding-guests.ts:44-75` became `44-76`, and `:61-65` became `:62-66`.
- Section 5.3 and risk 10: `email.ts:38-45` became `:38-48`, with the 120-character preview at `:46`.
- Section 5.6: the free-text comp note is written at `src/server/actions/comp.ts:73`.

**Claims that were cited from proofs and are now read or run.** Decision 8 (`ratelimit.ts:19-22`, `redis-rate-limit.ts:46-47`). The schema and store pins (`critical-fixtures.json:3492`, `:3680`). The form of `canonicalFileSha256` (`migration-ledger.mjs:62-72`) and the receipt `schemaVersion` (`:38`, `:97`). Running the function on 0047's SQL reproduced its ledger hash.

**Corrections to substance:**

1. **The reconcile hint could stop working for every venue** (section 5.6). `comp_codes.notes` holds free text for operator comp codes, and `json_extract` on free text raises "malformed JSON" for the whole statement. This session's probe showed exactly that. Reconcile swallows its errors, so one typed note anywhere in the deployment would have left every plan unsettled, and nobody would have seen it. The join term now carries `CASE WHEN json_valid(c.notes) THEN ... END`. The same probe showed the guarded statement returns the plan with an unchanged query plan. `reconcile.test.ts` gains a case for this.
2. **The use statement gets the same guard** (section 6.3). The proof's `WHERE json_valid` worked in a probe, but only because of the order SQLite evaluates terms. The guard removes that dependence.
3. **`revalidatePath` target** (section 5.0, step 6). `revalidatePath("/app/venue", "layout")` became `revalidatePath("/app", "layout")`. The documented layout form acts on the `layout.tsx` at the segment. The venue segment has none by decision 26. Section 5.9 and `settings.ts:935` already use `/app`.
4. **The one-plan page in review mode** (section 7.1). The fixture's plan ids are `p-01` to `p-11` (`review-fixture.ts:65-88`). An `op_` shape check ahead of the review branch would have made the lab addresses `/app/venue/plans/p-10` and `/p-05` render as not found. The review branch now reads `review.details[planId]`, and the shape check runs only on the live branch.
5. **A null staff name** (section 6.6). `users.name` is nullable and `users.initials` is not (`schema.ts:241-245`). A member with no name now reads "A team member" with their initials (delegated), through one `staffDisplayName` in `view-model.ts`.
6. **Decision 7 now names `pilot`.** The table CHECK, `standingShownTo`, the role table in section 6.2 and the policy test already treated it like `payment_due`. The decision text left it out.
7. **The gate parity test** (sections 4.1 and 7.1). It refuses the narrow gate (`app-gate-parity.test.mjs:99`, `:111`) and names four pages (`:136-147`). It does not require the call in new pages, so the text no longer says it does.
8. **The client JavaScript headroom** (section 7.3, risk 1). Two figures exist: the map's 1.1 to 1.4 KiB, and the critic proof's measurement of 2.5 KB on the total and none on the largest chunk. The conflict is now named and the smaller figure is planned for.
9. **Pinned hashes** (sections 2.3, 3.3, 11, risk 3). The parts named three pinned files. A count in this session found twenty-one pinned files that the packages edit, now listed by package. `experience:fixtures:write` cannot refresh a pin: it writes only the registry and exits on a stale pin first. Pins are refreshed by hand, and the command in section 11 reproduced three current pins exactly. WP9 owns every refresh. `experience:fixtures` is added to WP9's checks.
10. **The rehearsal's environment** (section 10) gains the directory switch, a secret and a key epoch generated for the run. Without them, step 1 would answer 503.

**Work packages:**

- **Review fixture to WP0.** `review-fixture.ts` and its test moved from WP4 to WP0. The fixture is built only from WP0's types, and both WP6's `open.ts` and WP7's fixture runner read it. Leaving it in WP4 made WP6 and WP7 wait on WP4. Decision 6's reference to the package is updated to match.
- **New test files.** WP1 gains `plan-edits.test.ts`, because `addWeddingDate` had no test. Section 9.1 now specifies it and `read.test.ts`; WP4 already listed `read.test.ts` but nothing said what it tests.
- **Pin P19.** WP0's done-when excludes P19 in `structure.test.ts`, which cannot pass until WP1 splits the store. WP1's done-when requires the whole file.
- **Disjoint ownership.** No file is owned by two packages. Checked against the shared-file table and every Creates and Edits list.

**Checked and left alone.**

- Nothing undecided is built or promised:
  - Every manifest says 548 days.
  - No screen, email or sentence promises "three months after the day".
  - Founder questions 2 to 9 stay delegated defaults in `policy.ts`, and no price appears.
- Every other decision in section 1 is the author's.

**Still not verified.** The line numbers cited in Studio's `ADR-009-venue-console.md` were not re-read. The full list of open items is at the end of section 12.2. No code was written, no test was registered or run beyond the probes named above, and nothing was rendered.
