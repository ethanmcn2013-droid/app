# Venue console: migration 0048 and the server side, designed from the journeys

Designer: "journeys". Date: 2 December 2026. Status: a design for review. Nothing here was built, migrated, committed or run.

Reading notes.

- Paths without a drive letter are relative to the App's `feat-venue-console` checkout (head `86971d49`). `LAB/` means `docs/design/labs/venue-console-2026-12/` in the App's `design-venue-console-directions` checkout. `ADR` means `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)
- A citation is `file:line`. Where I rely on a line number that a map or proof report gave and I did not open the file myself, the citation says "(as mapped)". Where nothing was read or run, the text says "not verified".
- Every choice below that the founder did not make is a **delegated decision**. None is a founder approval. Section 1 lists them; section 12 lists what is not built because the founder has not decided it.
- Code wins over documents. Three places where the code overrules a document are called out where they occur: the withdraw command is per code, not per issuance (`src/server/venue-issuance/store.ts:36-52`); the lab's event names differ from the App's (`src/lib/venue-console/model.ts:267-280`); the lab batch that was emailed (`LAB/fixture.js`, batch `b-01`) contradicts the lab screen that gives a batch by hand only (`LAB/master.html:1094-1114`, as mapped).
- The interface says "plan". The database says `organisation_*` because the model is organisation, member, plan, with schools later. The code folders stay `venue-console` because that is what exists (`src/lib/venue-console/`).

---

## 1. Decisions

All delegated. Each line gives the choice, the reason, and the alternative rejected.

**D1. Transaction mechanism.** The console owns one outer `database.transaction(...)` and calls the store inside it through a new single-attempt export, `executeVenueIssuanceOnce`, which becomes a savepoint; plan rows and the record row are written in the same outer transaction; a private lock retry wraps the outermost transaction only. Reason: one commit holds the code, the manifest, the plan row and the record, so a crash can never leave a redeemable code that no venue can see, and the store body (`src/server/venue-issuance/store.ts:16-56`) stays unchanged. Rejected: calling `executeVenueIssuance` and then writing plan rows in a second transaction (not atomic); catching a store conflict and committing anyway (leaves a code with no manifest); leaving `store.ts` byte-identical behind a typed adapter (kept as the fallback in section 5.1 if the store edit is refused, because it needs a cast and hides the nesting).

**D2. One manifest per plan.** Each plan is its own issuance of exactly one code. A batch of 25 is 25 issuances inside one outer transaction. Reason: every screen and action after giving is about one plan (open it, send it, hand it over, withdraw it, see it start), and `readback` reads every code in a manifest and throws `conflict` for the whole manifest when one code is inconsistent (`src/server/venue-issuance/canonical.ts:56-83`), so a shared manifest would let one damaged code blank up to 25 plans and would make each single-plan action cost about four statements per sibling. Rejected: one manifest per request. It is fewer statements at giving time (6N+2 against 8N, measured for the first figure in `prove-atomicity.md`) but it makes every later step slower and more fragile. The withdraw command itself is per code in both shapes (`store.ts:39-52`), so this choice is about cost and blast radius, not about what is possible.

**D3. Request key to issuance id.** The browser sends a request key (16 to 128 characters of `A-Za-z0-9_-`). For ordinal `k` in the request the server derives `issuanceId = "vi-" + sha256("venue-console:issuance:v1:" + organisationId + ":" + requestKey + ":" + k)` cut to 32 hex, the licence code id and the plan id the same way with their own labels. The first statement in the transaction looks the key up in `organisation_plans`. A retry with the same key and the same body returns the rows already there and mints nothing. The same key with a different body is refused as `invalid`. Reason: a retry is safe twice over, because even if the lookup were skipped by a bug the store would refuse the second attempt with `conflict` (same issuance id, different manifest hash, `store.ts:22-25`) and the whole unit would roll back. Rejected: random ids (a lookup bug would then mint a second plan silently); keying on the label (two couples can share a name).

**D4. Started day.** `organisation_plans.started_on` is the UTC calendar day of `entitlements.started_at` (`src/server/db/schema.ts:982-984`), written with `start_observed_at` and one `plan_redeemed` record row by a single console-side function, `reconcileStartedPlans`, called from console loaders and plan actions. No cron. "Runs until at least" is `started_on` plus `VENUE_EDITION_COUPLE_ACCESS_DAYS` (`src/lib/venue-access-term.ts:40`); days left are counted from today in `Europe/Dublin` and never go below zero. Reason: no neutral record carries the claim time, redemption must never import the console (`src/lib/venue-console/flags.test.ts:47-66`), and the UTC day plus 548 is never later than the real end, so "at least" stays true (`prove-started-day.md`). Rejected: a write from the redemption path; the Irish day (overstates the end for a small share of instants); a scheduled job (needs deployment configuration nobody has authorised).

**D5. Eligibility block.** `kind` comes from HQ through venue-directory and is stored on the organisation; `reference` is `venue-console:v1:<sponsorId>:r<terms revision>`, composed in the console's policy module; the window is HQ's `startsAt` and `endsAt`, stored on the organisation. The console checks the window before it calls the store and returns a typed refusal; the store's own `invalid` (`src/lib/venue-issuance/protocol.ts:61`) is then a fault, not a normal answer. Reason: the manifest is immutable and hashed, so the block must be fully known before the call, and HQ is the only party that knows the commercial kind. Rejected: a fixed kind in code; a window derived from standing (standing pauses giving, the window is a contract fact).

**D6. Allowance accounting.** The year starts on `organisations.joined_on` and renews on each anniversary (29 February renews on 28 February in a year without one). A plan counts in the year it was made. A plan withdrawn before it started does not count; a started plan always counts. At the limit, giving is refused with `limit_reached`, the number left and the limit; nothing already given changes; HQ raises the number through venue-directory; there is no price and no checkout. The whole policy is four functions in `src/lib/venue-console/policy.ts`; the count runs inside the giving transaction. Rejected: a calendar year (the founder said annually, the lock chose the joining day, `LAB/lock.md:148-149`); a stored counter column (it would drift from the rows).

**D7. Standing.** `pilot`, `active` and `payment_due` allow giving; `cancelled` does not. Standing never blocks sending again, handing over, withdrawing, reading, or redemption. `payment_due` is shown to owners only; other roles see `active`. Reason: the lock (`LAB/lock.md:139`) and "nothing already given is ever broken by standing". Rejected: pausing on `payment_due`.

**D8. Per-venue rate limit.** Counted in the App database inside the write transaction: at most 60 plans made per venue in any rolling hour, 120 link-and-code reveals per venue per hour, 20 invitations per venue per day. Constants live in the policy module. It is a safety brake, not a commercial cap (ADR line 80). Reason: the Redis limiter allows everything in tests and refuses everything in a production-mode build without Redis (`src/lib/ratelimit.ts:19-22`, as mapped), so it can be neither tested nor trusted here. Rejected: the Redis limiter.

**D9. Flags.** Section 7.6 has the exact table. In short: `VENUE_CONSOLE_ENABLED` gates the entry, every console page and every console write, including accepting a venue invitation; `VENUE_ISSUANCE_ENABLED` with `VENUE_ISSUANCE_ENVIRONMENT` gates giving and withdrawing, read exactly as the signed route reads them (`src/app/api/internal/venue-issuance/route.ts:9-14`); `VENUE_DIRECTORY_ENABLED` gates the HQ service only; redemption reads none of them.

**D10. The typed address.** `recipient_email` is nullable and removable. One function removes it from a plan; one function removes it from every plan that started or was withdrawn more than `ADDRESS_KEEP_DAYS` (30) ago. Both are built and tested. Nothing schedules the second one, because the retention period is not decided. The address is not shown once a plan has started.

**D11. Invitations.** A secret from `generateShareSecret()` (`src/server/share-token.ts:72`), stored only as `hashShareToken(secret)` (`:104`); the link is `/invite/org_<secret>` so the existing return-path rule (`src/lib/auth/invite-intent.ts:4`) and Sentry path redaction already cover it; seven days; sending again mints a new secret and the old link stops working; accepting requires the signed-in person's Clerk verified primary address to equal the invited address, lower-cased, as project invitations do (`src/server/actions/settings.ts:788-805`, as mapped); accepting deletes the invitation row. Rejected: the project flow's plaintext token as primary key (`schema.ts:1852-1854`), which ADR line 62 forbids.

**D12. Insights that are real today.** From the venue's own rows, under suppression: plans given, started, waiting, the share started, the typical days to start, and the split by delivery. Use by day and week is real only where sponsored-use capture is on (`prove-use-source.md`); otherwise the view says it is not counted yet. "Added a date" needs a read of project content and is never produced. The shared timeline field is always `null`.

**D13. One venue per person in v1.** A person can belong to one organisation. The accept and provision transactions refuse a second membership; the resolver returns "no venue" when it finds more than one row. It is not a unique index, so lifting the rule later needs no migration. Reason: ADR line 78 requires the venue to be resolved on the server and never from client input, which is only simple when there is one. Rejected: an active-venue cookie verified on the server (a second selector, a second set of tests, no screen for it in the design).

**D14. Time columns.** Every new instant is a plain integer of epoch milliseconds, and each table has a CHECK that the value is at least `1000000000000`, so a seconds value cannot be stored by mistake. Calendar days are text with the GLOB check the schema already uses (`schema.ts:306-309`). Reason: the schema has three time styles and one of them is documented in seconds but written in milliseconds (`schema.ts:1871-1873`).

**D15. No user foreign keys.** No column in the five tables references `users`. The record carries `actor_kind` and nullable `actor_user_id` and `subject_user_id`; plan rows hold no user id at all. "Made by" and "withdrawn by" are read from the record. Reason: account erasure must never be blocked or cascaded by the console (`prove-erasure-scope.md`).

**D16. Two corrections to ADR-009 wording.** Line 66 says the code is read only when a coordinator copies or prints it; sending the plan by email is a third moment the code is read. Line 74 says the console calls `executeVenueIssuance`; it calls the same store body through `executeVenueIssuanceOnce`. Both are recorded for the Studio records branch (work package R).

**D17. Send state.** Stored states are `none`, `sending`, `sent`, `failed`, `unknown`, with a claim written before the provider call and a settle after it. The view has three states: `sending` younger than two minutes shows as not yet sent with sending again unavailable; older `sending` and `unknown` show as failed with the reason `unconfirmed` and can be sent again at once; `failed` shows the reason `refused`. Reason: `sendEmail` never throws and reports success with no key (`src/server/email.ts:35-71`), and there is no bounce webhook, so "sent" can only mean "accepted for sending". Rejected: storing the provider's message text (it can carry the address).

**D18. The link and the code.** They are returned only by one server action, `readHandoverAction`, on an explicit request, and each read writes a record row. They never appear in a page render, a list, a redirect, a log or any URL other than the redeem link itself.

**D19. Actions.** Every console write is a Server Action with the `(previousState, formData)` signature. A refusal returns a typed state; a success redirects. Reason: the forms work with and without client code, and the client budget has about 2.5 KB left (`prove-critic-followups.md`). The one route handler is the signed HQ service.

**D20. A batch is labels only.** Up to 25 names, one per line, each made as a plan to hand over by link and code, with no dates and no addresses (`LAB/master.html:1094-1114`, as mapped). Rejected: an emailed batch, which the lab fixture shows but no screen can create.

**D21. One set of view builders.** Real loaders and review mode both produce plain row inputs and pass them through the same pure builders in `src/lib/venue-console/views.ts`. Reason: one allowlist test covers both, and a screen cannot look right in review and wrong in production.

**D22. Refusing a non-member.** Pages call `notFound()`. Actions return `not_found`. Reason: `forbidden.js` is experimental and needs `authInterrupts`, which this app does not set (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/forbidden.md:7`; `next.config.ts` has no such key), and "not found" is also the right answer for another venue's id.

**D23. Route.** `/app/venue`, with `VENUE_APP_PATH` in `src/lib/product-urls.ts` beside `AUTOMATIONS_APP_PATH` (`:172`).

**D24. No venue export in v1.** The design has no export. The allowlist test names the one function a later export would have to use.

**D25. Wedding date.** The venue can set, change or clear it while the plan is not withdrawn. It is the venue's own note. It is never an input to the term, and no sentence says it is (ADR line 126).

**D26. Record kinds.** Eight kinds are added to `VENUE_EVENT_KINDS` (section 3.2). The SQL checks the shape of `kind`, not a list, so a later kind is not a table rebuild.

**D27. Allowance is not null.** HQ always supplies a number. This removes the "no allowance on record" state. The review fixture's `allowance: null` (`src/lib/venue-console/review-fixture.ts:112`) becomes 80.

**D28. Inviting when email is not set up is refused**, with a plain sentence. Reason: the link exists once, at mint, and there is no safe place to show it to the inviter without putting a secret in a redirect.

**D29. Off main.** `scripts/db/check-prod-migrated.mjs` fails any pull request to main that carries 0048 until production has applied it (`prove-critic-followups.md`), and production migration is not authorised. The work stays on `feat/venue-console` and its task branches.

---

## 2. Migration 0048

Files, all owned by work package A:

| File | Change |
|---|---|
| `drizzle/0048_venue_console.sql` | new |
| `drizzle/receipts/venue-console-2026-12-02.json` | new |
| `drizzle/migration-ledger.json` | one entry appended |
| `drizzle/meta/_journal.json` | one entry appended |
| `src/server/db/schema.ts` | five tables appended |
| `scripts/db/venue-console-migration.test.mjs` | new |

Rules followed: forward-only, hand-written, `CREATE TABLE` and `CREATE INDEX` only, one statement per `--> statement-breakpoint` chunk, LF endings, valid whole and chunk by chunk (`drizzle/MIGRATIONS.md:78-103`). Style follows the newest file, unquoted identifiers and named `CONSTRAINT <singular>_<what> CHECK(...)` (`drizzle/0047_conversation_chat_attachments.sql:2-31`). Never `drizzle-kit push` or `generate` (`drizzle/MIGRATIONS.md:79-85`).

### 2.1 The SQL

```sql
-- Venue console: organisations, their staff, invitations, the plans they give and an append-only record.
-- Additive only. No row here grants access to a Project. No column holds a code, a code fingerprint,
-- a manifest hash, a couple's account or anything inside a plan. No column references users.
CREATE TABLE organisations (
  id text PRIMARY KEY NOT NULL,
  sponsor_id text NOT NULL,
  sponsor_slug text NOT NULL,
  name text NOT NULL,
  environment text NOT NULL,
  standing text NOT NULL,
  eligibility_kind text NOT NULL,
  eligibility_starts_at integer NOT NULL, -- epoch milliseconds
  eligibility_ends_at integer NOT NULL, -- epoch milliseconds
  allowance integer NOT NULL,
  terms_revision integer NOT NULL,
  provision_hash text NOT NULL,
  joined_on text NOT NULL, -- calendar day in Europe/Dublin; the allowance year starts here
  created_at integer NOT NULL, -- epoch milliseconds
  updated_at integer NOT NULL, -- epoch milliseconds
  CONSTRAINT organisation_id CHECK(length(id)=36 AND id GLOB 'org-*'),
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_sponsor_slug CHECK(length(sponsor_slug) BETWEEN 1 AND 48 AND sponsor_slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(eligibility_starts_at >= 1000000000000 AND eligibility_ends_at > eligibility_starts_at),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 100000),
  CONSTRAINT organisation_terms_revision CHECK(terms_revision >= 1),
  CONSTRAINT organisation_provision_hash CHECK(length(provision_hash)=64 AND provision_hash NOT GLOB '*[^a-f0-9]*'),
  CONSTRAINT organisation_joined_on CHECK(joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_times CHECK(created_at >= 1000000000000 AND updated_at >= created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisations_sponsor_id ON organisations(sponsor_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisations_sponsor_slug ON organisations(sponsor_slug);
--> statement-breakpoint
CREATE TABLE organisation_members (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  user_id text NOT NULL, -- users.id, deliberately not a foreign key
  role text NOT NULL,
  joined_at integer NOT NULL, -- epoch milliseconds
  updated_at integer NOT NULL, -- epoch milliseconds
  CONSTRAINT organisation_member_id CHECK(length(id)=35 AND id GLOB 'om-*'),
  CONSTRAINT organisation_member_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_member_times CHECK(joined_at >= 1000000000000 AND updated_at >= joined_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_members_org_user ON organisation_members(organisation_id,user_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_members_user ON organisation_members(user_id);
--> statement-breakpoint
CREATE TABLE organisation_invitations (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  email text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL,
  origin text NOT NULL,
  invited_by_user_id text, -- users.id, deliberately not a foreign key
  created_at integer NOT NULL, -- epoch milliseconds
  expires_at integer NOT NULL, -- epoch milliseconds
  last_sent_at integer, -- epoch milliseconds
  CONSTRAINT organisation_invitation_id CHECK(length(id)=35 AND id GLOB 'oi-*'),
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^a-f0-9]*'),
  CONSTRAINT organisation_invitation_origin CHECK(origin IN ('member','hq')),
  CONSTRAINT organisation_invitation_inviter CHECK(origin = 'member' OR invited_by_user_id IS NULL),
  CONSTRAINT organisation_invitation_times CHECK(created_at >= 1000000000000 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at))
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_invitations_token_hash ON organisation_invitations(token_hash);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_invitations_org_email ON organisation_invitations(organisation_id,email);
--> statement-breakpoint
CREATE TABLE organisation_plans (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  issuance_id text NOT NULL,
  licence_code_id text NOT NULL,
  request_key text NOT NULL,
  request_ordinal integer NOT NULL,
  request_size integer NOT NULL,
  request_hash text NOT NULL,
  label text NOT NULL,
  wedding_date text, -- calendar day the venue typed; never an input to the term
  delivery text NOT NULL,
  recipient_email text, -- the address the venue typed; removable
  recipient_removed_at integer, -- epoch milliseconds
  send_state text NOT NULL DEFAULT 'none',
  send_attempt_id text,
  send_claimed_at integer, -- epoch milliseconds
  first_sent_at integer, -- epoch milliseconds
  last_sent_at integer, -- epoch milliseconds
  send_failed_at integer, -- epoch milliseconds
  send_failure text,
  started_on text, -- UTC calendar day; a day, never an hour
  start_observed_at integer, -- epoch milliseconds; when the console first saw the plan as started
  withdrawn_at integer, -- epoch milliseconds
  created_at integer NOT NULL, -- epoch milliseconds
  updated_at integer NOT NULL, -- epoch milliseconds
  CONSTRAINT organisation_plan_id CHECK(length(id)=35 AND id GLOB 'vp-*'),
  CONSTRAINT organisation_plan_issuance_id CHECK(length(issuance_id)=35 AND issuance_id GLOB 'vi-*'),
  CONSTRAINT organisation_plan_licence_code_id CHECK(length(licence_code_id)=36 AND licence_code_id GLOB 'vlc-*'),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_request_position CHECK(request_size BETWEEN 1 AND 25 AND request_ordinal >= 0 AND request_ordinal < request_size),
  CONSTRAINT organisation_plan_request_hash CHECK(length(request_hash)=64 AND request_hash NOT GLOB '*[^a-f0-9]*'),
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80),
  CONSTRAINT organisation_plan_wedding_date CHECK(wedding_date IS NULL OR wedding_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_delivery CHECK(delivery IN ('email','code')),
  CONSTRAINT organisation_plan_recipient CHECK(recipient_email IS NULL OR (delivery = 'email' AND length(recipient_email) BETWEEN 3 AND 254 AND recipient_email = lower(recipient_email))),
  CONSTRAINT organisation_plan_send_state CHECK(send_state IN ('none','sending','sent','failed','unknown')),
  CONSTRAINT organisation_plan_send_delivery CHECK(delivery = 'email' OR send_state = 'none'),
  CONSTRAINT organisation_plan_send_failure CHECK(send_failure IS NULL OR send_failure IN ('refused','unconfirmed')),
  CONSTRAINT organisation_plan_started_on CHECK(started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_plan_one_ending CHECK(withdrawn_at IS NULL OR start_observed_at IS NULL),
  CONSTRAINT organisation_plan_times CHECK(created_at >= 1000000000000 AND updated_at >= created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_plans_licence_code ON organisation_plans(licence_code_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_plans_request ON organisation_plans(organisation_id,request_key,request_ordinal);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_org_created ON organisation_plans(organisation_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_issuance ON organisation_plans(issuance_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_open ON organisation_plans(organisation_id) WHERE start_observed_at IS NULL AND withdrawn_at IS NULL;
--> statement-breakpoint
CREATE TABLE organisation_events (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  kind text NOT NULL,
  actor_kind text NOT NULL,
  actor_user_id text, -- users.id, deliberately not a foreign key; null after erasure
  subject_user_id text, -- users.id, deliberately not a foreign key; null after erasure
  plan_id text REFERENCES organisation_plans(id),
  payload text NOT NULL DEFAULT '{}',
  created_at integer NOT NULL, -- epoch milliseconds
  CONSTRAINT organisation_event_id CHECK(length(id)=35 AND id GLOB 'oe-*'),
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 40 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_actor_kind CHECK(actor_kind IN ('member','hq','system')),
  CONSTRAINT organisation_event_actor CHECK(actor_kind = 'member' OR actor_user_id IS NULL),
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND length(payload) <= 200),
  CONSTRAINT organisation_event_time CHECK(created_at >= 1000000000000)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_org_created ON organisation_events(organisation_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_organisation_events_plan_started ON organisation_events(plan_id) WHERE kind = 'plan_redeemed';
--> statement-breakpoint
CREATE INDEX idx_organisation_events_actor ON organisation_events(actor_user_id) WHERE actor_user_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX idx_organisation_events_subject ON organisation_events(subject_user_id) WHERE subject_user_id IS NOT NULL;
```

Notes on the SQL.

- Foreign keys are to `organisations(id)` and, for a record row, to `organisation_plans(id)`. There is no `ON DELETE` clause, so the default (no action) applies and nothing cascades. Partial indexes are an existing practice (`drizzle/0014_current_schema_baseline.sql:278`, `drizzle/0031_event_purchase_designations.sql:26`, as mapped).
- There is no append-only trigger on `organisation_events`. ADR line 68 chose that so erasure can null the actor. Append-only is held by structure: one module inserts (section 3.3) and a structural test fails on any `update` or `delete` of the table outside the erasure batch (section 9).
- `email = lower(email)` uses SQLite's ASCII `lower`. The server lower-cases with JavaScript before writing, so the stored value has no upper-case letter of any script and the check holds.
- `organisation_plan_one_ending` is true today because the store refuses to withdraw a claimed code (`store.ts:44`, `:51`). Ending a started plan from HQ is not built; when it is, it gets its own column.

### 2.2 Every column: why it exists and what it must never hold

**organisations**

| Column | Why | Must never hold |
|---|---|---|
| `id` | The console's own tenant key, `org-` and 32 hex. Every other table scopes by it. | A sponsor slug, or anything typed by a person. |
| `sponsor_id` | HQ's id for the venue; goes into every manifest as `sponsorId` (`protocol.ts:71`). Unique. | A user id, an email address. |
| `sponsor_slug` | Manifest `sponsorSlug` (`protocol.ts:72`); shown in the frame. Unique. | The value of `workspace_sponsorships.sponsor_id`, which is a different thing and must not be joined (`critic.md`). |
| `name` | Manifest `sponsorName`; shown to staff and in emails. | A person's name. Invented names only in fixtures. |
| `environment` | The issuance environment the venue was provisioned for. Giving is refused when it differs from the running one. | Anything but the two protocol values (`protocol.ts:8`). |
| `standing` | `pilot`, `active`, `payment_due`, `cancelled` (`model.ts:72`). | A price, an invoice id, a payment reference. |
| `eligibility_kind`, `eligibility_starts_at`, `eligibility_ends_at` | The manifest's eligibility block (D5). | A window derived from standing. |
| `allowance` | Plans per allowance year, set by HQ. | A price or a currency amount. |
| `terms_revision` | HQ's revision counter. `set_terms` applies only a greater one. Part of the eligibility reference. | |
| `provision_hash` | sha256 of the canonical provision command without the owner's address, so a replay is recognised. | The command itself, or any address. |
| `joined_on` | The day the allowance year starts (D6). Set once at provisioning, in `Europe/Dublin`. | A time of day. |
| `created_at`, `updated_at` | Bookkeeping, milliseconds. | Seconds. |

**organisation_members**

| Column | Why | Must never hold |
|---|---|---|
| `id` | Opaque member reference sent to the browser (`memberRef`), `om-` and 32 hex. | A user id. |
| `organisation_id` | Tenant scope. | |
| `user_id` | The internal `users.id` (`schema.ts:231`) of the staff member. Not a foreign key. Deleted at account erasure. | A Clerk id, an email address. |
| `role` | `owner`, `coordinator`, `viewer` (`model.ts:17`). | `member` or any project role. A structural test keeps venue roles out of `workspace_members` (`src/server/venue-never-a-collaborator.test.ts:194-223`, as mapped). |
| `joined_at`, `updated_at` | Shown as "joined on"; bookkeeping. | |

**organisation_invitations** (pending only; accepting or cancelling deletes the row)

| Column | Why | Must never hold |
|---|---|---|
| `id` | Opaque invitation reference (`invitationRef`). | The secret. |
| `organisation_id` | Tenant scope. | |
| `email` | The invited address, lower-cased; matched at acceptance. Unique per organisation. | A couple's address. |
| `role` | Role granted on acceptance. | |
| `token_hash` | sha256 hex of the secret. Unique. | The secret in any form. |
| `origin` | `member` or `hq`, so the first-owner invitation needs no inviter. | |
| `invited_by_user_id` | Shown as "invited by". Null for HQ and after the inviter is erased. | |
| `created_at`, `expires_at`, `last_sent_at` | Expiry and the one-hour cooldown. | Seconds. |

**organisation_plans**

| Column | Why | Must never hold |
|---|---|---|
| `id` | Opaque plan reference (`planRef`) used in URLs, `vp-` and 32 hex. | The code, or anything derived from it. |
| `organisation_id` | Tenant scope. | |
| `issuance_id` | Which manifest holds this plan's capacity (`protocol.ts:51`). Never sent to a venue. | The manifest hash. |
| `licence_code_id` | Which code in the manifest (`protocol.ts:52`). Unique. Used to find the code at the moment it is needed. Never sent to a venue. | The code, the fingerprint. |
| `request_key`, `request_ordinal`, `request_size`, `request_hash` | Idempotent retry (D3). The hash is of the request body, so a reused key with different content is caught. | The body itself. |
| `label` | What the venue typed for the couple, at most 80 characters (`model.ts:132`). | Markup or control characters (`normalisePlanLabel`, `model.ts:138-143`). |
| `wedding_date` | The venue's own note (D25). | A date read from the couple's plan. |
| `delivery` | `email` or `code`. | |
| `recipient_email` | The address the venue typed, for sending. Nullable and removable (D10). | The redeeming account's address. It is never read back from the couple's side. |
| `recipient_removed_at` | So the screen can say the address was removed, not that none was given. | |
| `send_state`, `send_attempt_id`, `send_claimed_at`, `first_sent_at`, `last_sent_at`, `send_failed_at`, `send_failure` | The send record (D17). `last_sent_at` feeds the cooldown (`model.ts:121-128`). | The provider's message text, a provider message id, the email body. |
| `started_on` | The UTC day the plan started (D4). | An hour. The redeeming user. The project. |
| `start_observed_at` | When the console first saw the plan as started; set once. Also set, with a null `started_on`, when the couple's account was erased before the console looked. | The claim instant. |
| `withdrawn_at` | When the venue withdrew the plan. | |
| `created_at`, `updated_at` | "Made on"; the allowance year; the rate limit. | |

**organisation_events**

| Column | Why | Must never hold |
|---|---|---|
| `id` | `oe-` and 32 hex. Random, except the HQ view row whose id is derived so a replay is one row. | |
| `organisation_id` | Tenant scope. | |
| `kind` | One of `VENUE_EVENT_KINDS`. | Free text. |
| `actor_kind` | `member`, `hq` or `system`. After erasure a member row keeps `member` with a null actor and reads as "a former member". | |
| `actor_user_id` | Who did it. Null for HQ, the system, and erased people. | A couple's user id. `plan_redeemed` is written by the system with no actor. |
| `subject_user_id` | The staff member a staff event is about, so the record can name them. | A couple's user id. |
| `plan_id` | The plan a plan event is about. | |
| `payload` | JSON holding only the keys `safeVenueEventPayload` allows for the kind (`model.ts:287-319`). At most 200 characters. | An address, a code, a fingerprint, a label, a name, any id. |
| `created_at` | When, on the console's clock. | |

### 2.3 Drizzle declarations

Appended to `src/server/db/schema.ts` after `weddingGuests` (`schema.ts:1971`). The tables must live in this file and have no `workspace_id` column, because the tenant gate reads this file (`prove-erasure-scope.md`). `check`, `index`, `uniqueIndex`, `sql`, `sqliteTable`, `text`, `integer` are already imported there (used at `schema.ts:302-309`, `:1903-1905`).

```ts
const VENUE_DAY = sql.raw("'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'");
const MS_FLOOR = sql.raw("1000000000000");

/** A venue (later: a school). Provisioned by HQ only. Epoch milliseconds throughout. */
export const organisations = sqliteTable("organisations", {
  id: text("id").primaryKey(),
  sponsorId: text("sponsor_id").notNull(),
  sponsorSlug: text("sponsor_slug").notNull(),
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
}, (t) => [
  uniqueIndex("idx_organisations_sponsor_id").on(t.sponsorId),
  uniqueIndex("idx_organisations_sponsor_slug").on(t.sponsorSlug),
  check("organisation_id", sql`length(${t.id})=36 AND ${t.id} GLOB 'org-*'`),
  check("organisation_sponsor_id", sql`length(${t.sponsorId}) BETWEEN 1 AND 96 AND ${t.sponsorId} NOT GLOB '*[^A-Za-z0-9_-]*'`),
  check("organisation_sponsor_slug", sql`length(${t.sponsorSlug}) BETWEEN 1 AND 48 AND ${t.sponsorSlug} NOT GLOB '*[^a-z0-9-]*'`),
  check("organisation_name", sql`length(${t.name}) BETWEEN 1 AND 160`),
  check("organisation_environment", sql`${t.environment} IN ('internal_test','production')`),
  check("organisation_standing", sql`${t.standing} IN ('pilot','active','payment_due','cancelled')`),
  check("organisation_eligibility_kind", sql`${t.eligibilityKind} IN ('standard','founding','pilot')`),
  check("organisation_eligibility_window", sql`${t.eligibilityStartsAt} >= ${MS_FLOOR} AND ${t.eligibilityEndsAt} > ${t.eligibilityStartsAt}`),
  check("organisation_allowance", sql`${t.allowance} BETWEEN 0 AND 100000`),
  check("organisation_terms_revision", sql`${t.termsRevision} >= 1`),
  check("organisation_provision_hash", sql`length(${t.provisionHash})=64 AND ${t.provisionHash} NOT GLOB '*[^a-f0-9]*'`),
  check("organisation_joined_on", sql`${t.joinedOn} GLOB ${VENUE_DAY}`),
  check("organisation_times", sql`${t.createdAt} >= ${MS_FLOOR} AND ${t.updatedAt} >= ${t.createdAt}`),
]);

/** Staff of an organisation. Never a Project membership. userId is users.id with no foreign key. */
export const organisationMembers = sqliteTable("organisation_members", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  userId: text("user_id").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  joinedAt: integer("joined_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (t) => [
  uniqueIndex("idx_organisation_members_org_user").on(t.organisationId, t.userId),
  index("idx_organisation_members_user").on(t.userId),
  check("organisation_member_id", sql`length(${t.id})=35 AND ${t.id} GLOB 'om-*'`),
  check("organisation_member_role", sql`${t.role} IN ('owner','coordinator','viewer')`),
  check("organisation_member_times", sql`${t.joinedAt} >= ${MS_FLOOR} AND ${t.updatedAt} >= ${t.joinedAt}`),
]);

/** Pending staff invitations only. The secret is never stored; accepting or cancelling deletes the row. */
export const organisationInvitations = sqliteTable("organisation_invitations", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  email: text("email").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  tokenHash: text("token_hash").notNull(),
  origin: text("origin").$type<"member" | "hq">().notNull(),
  invitedByUserId: text("invited_by_user_id"),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  lastSentAt: integer("last_sent_at"),
}, (t) => [
  uniqueIndex("idx_organisation_invitations_token_hash").on(t.tokenHash),
  uniqueIndex("idx_organisation_invitations_org_email").on(t.organisationId, t.email),
  check("organisation_invitation_id", sql`length(${t.id})=35 AND ${t.id} GLOB 'oi-*'`),
  check("organisation_invitation_email", sql`length(${t.email}) BETWEEN 3 AND 254 AND ${t.email} = lower(${t.email}) AND ${t.email} LIKE '%_@_%'`),
  check("organisation_invitation_role", sql`${t.role} IN ('owner','coordinator','viewer')`),
  check("organisation_invitation_token_hash", sql`length(${t.tokenHash})=64 AND ${t.tokenHash} NOT GLOB '*[^a-f0-9]*'`),
  check("organisation_invitation_origin", sql`${t.origin} IN ('member','hq')`),
  check("organisation_invitation_inviter", sql`${t.origin} = 'member' OR ${t.invitedByUserId} IS NULL`),
  check("organisation_invitation_times", sql`${t.createdAt} >= ${MS_FLOOR} AND ${t.expiresAt} > ${t.createdAt} AND (${t.lastSentAt} IS NULL OR ${t.lastSentAt} >= ${t.createdAt})`),
]);

/** One row per plan a venue gave. Holds no code, no fingerprint, no user and nothing from inside a plan. */
export const organisationPlans = sqliteTable("organisation_plans", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  issuanceId: text("issuance_id").notNull(),
  licenceCodeId: text("licence_code_id").notNull(),
  requestKey: text("request_key").notNull(),
  requestOrdinal: integer("request_ordinal").notNull(),
  requestSize: integer("request_size").notNull(),
  requestHash: text("request_hash").notNull(),
  label: text("label").notNull(),
  weddingDate: text("wedding_date"),
  delivery: text("delivery").$type<"email" | "code">().notNull(),
  recipientEmail: text("recipient_email"),
  recipientRemovedAt: integer("recipient_removed_at"),
  sendState: text("send_state").$type<"none" | "sending" | "sent" | "failed" | "unknown">().notNull().default("none"),
  sendAttemptId: text("send_attempt_id"),
  sendClaimedAt: integer("send_claimed_at"),
  firstSentAt: integer("first_sent_at"),
  lastSentAt: integer("last_sent_at"),
  sendFailedAt: integer("send_failed_at"),
  sendFailure: text("send_failure").$type<"refused" | "unconfirmed">(),
  startedOn: text("started_on"),
  startObservedAt: integer("start_observed_at"),
  withdrawnAt: integer("withdrawn_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (t) => [
  uniqueIndex("idx_organisation_plans_licence_code").on(t.licenceCodeId),
  uniqueIndex("idx_organisation_plans_request").on(t.organisationId, t.requestKey, t.requestOrdinal),
  index("idx_organisation_plans_org_created").on(t.organisationId, t.createdAt),
  index("idx_organisation_plans_issuance").on(t.issuanceId),
  index("idx_organisation_plans_open").on(t.organisationId).where(sql`${t.startObservedAt} IS NULL AND ${t.withdrawnAt} IS NULL`),
  check("organisation_plan_id", sql`length(${t.id})=35 AND ${t.id} GLOB 'vp-*'`),
  check("organisation_plan_issuance_id", sql`length(${t.issuanceId})=35 AND ${t.issuanceId} GLOB 'vi-*'`),
  check("organisation_plan_licence_code_id", sql`length(${t.licenceCodeId})=36 AND ${t.licenceCodeId} GLOB 'vlc-*'`),
  check("organisation_plan_request_key", sql`length(${t.requestKey}) BETWEEN 16 AND 128 AND ${t.requestKey} NOT GLOB '*[^A-Za-z0-9_-]*'`),
  check("organisation_plan_request_position", sql`${t.requestSize} BETWEEN 1 AND 25 AND ${t.requestOrdinal} >= 0 AND ${t.requestOrdinal} < ${t.requestSize}`),
  check("organisation_plan_request_hash", sql`length(${t.requestHash})=64 AND ${t.requestHash} NOT GLOB '*[^a-f0-9]*'`),
  check("organisation_plan_label", sql`length(${t.label}) BETWEEN 1 AND 80`),
  check("organisation_plan_wedding_date", sql`${t.weddingDate} IS NULL OR ${t.weddingDate} GLOB ${VENUE_DAY}`),
  check("organisation_plan_delivery", sql`${t.delivery} IN ('email','code')`),
  check("organisation_plan_recipient", sql`${t.recipientEmail} IS NULL OR (${t.delivery} = 'email' AND length(${t.recipientEmail}) BETWEEN 3 AND 254 AND ${t.recipientEmail} = lower(${t.recipientEmail}))`),
  check("organisation_plan_send_state", sql`${t.sendState} IN ('none','sending','sent','failed','unknown')`),
  check("organisation_plan_send_delivery", sql`${t.delivery} = 'email' OR ${t.sendState} = 'none'`),
  check("organisation_plan_send_failure", sql`${t.sendFailure} IS NULL OR ${t.sendFailure} IN ('refused','unconfirmed')`),
  check("organisation_plan_started_on", sql`${t.startedOn} IS NULL OR (${t.startObservedAt} IS NOT NULL AND ${t.startedOn} GLOB ${VENUE_DAY})`),
  check("organisation_plan_one_ending", sql`${t.withdrawnAt} IS NULL OR ${t.startObservedAt} IS NULL`),
  check("organisation_plan_times", sql`${t.createdAt} >= ${MS_FLOOR} AND ${t.updatedAt} >= ${t.createdAt}`),
]);

/** Append-only record. Inserted by src/server/venue-console/events.ts only. Erasure may null the two user columns. */
export const organisationEvents = sqliteTable("organisation_events", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  kind: text("kind").notNull(),
  actorKind: text("actor_kind").$type<"member" | "hq" | "system">().notNull(),
  actorUserId: text("actor_user_id"),
  subjectUserId: text("subject_user_id"),
  planId: text("plan_id").references(() => organisationPlans.id),
  payload: text("payload").notNull().default("{}"),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  index("idx_organisation_events_org_created").on(t.organisationId, t.createdAt),
  index("idx_organisation_events_plan").on(t.planId),
  uniqueIndex("idx_organisation_events_plan_started").on(t.planId).where(sql`${t.kind} = 'plan_redeemed'`),
  index("idx_organisation_events_actor").on(t.actorUserId).where(sql`${t.actorUserId} IS NOT NULL`),
  index("idx_organisation_events_subject").on(t.subjectUserId).where(sql`${t.subjectUserId} IS NOT NULL`),
  check("organisation_event_id", sql`length(${t.id})=35 AND ${t.id} GLOB 'oe-*'`),
  check("organisation_event_kind", sql`length(${t.kind}) BETWEEN 3 AND 40 AND ${t.kind} NOT GLOB '*[^a-z_]*'`),
  check("organisation_event_actor_kind", sql`${t.actorKind} IN ('member','hq','system')`),
  check("organisation_event_actor", sql`${t.actorKind} = 'member' OR ${t.actorUserId} IS NULL`),
  check("organisation_event_payload", sql`json_valid(${t.payload}) AND length(${t.payload}) <= 200`),
  check("organisation_event_time", sql`${t.createdAt} >= ${MS_FLOOR}`),
]);
```

Not verified: that `sql.raw` constants inside a `check()` template render the same text as the hand-written SQL. The migration test in 2.6 compares the two, so a difference shows on the first run; if `sql.raw` is refused, inline the literal as `schema.ts:308` does.

### 2.4 The receipt

`drizzle/receipts/venue-console-2026-12-02.json`, shape as `drizzle/receipts/wedding-guests-2026-10-12.json`.

```json
{
  "schemaVersion": "tasks-migration-receipt/1",
  "id": "venue-console-2026-12-02",
  "authorizedBy": "Delegated programme decision under the January 2027 programme, following the founder's confirmation of ADR-009 option 1 on 2 Dec 2026. Local and CI application only. Production is not authorised: it requires a separate decision, a verified backup and a tasks-migration-execution/1 receipt.",
  "reviewedBy": "<candidate author>; independent exact review required before production.",
  "authorizationSource": "content/hq/decisions/venue-console-2026-12-02.md (Studio) and ADR-009; this migration is recorded as a delegated decision, not a founder approval",
  "migrations": [{
    "id": "0048_venue_console",
    "sha256": "<canonicalFileSha256 of drizzle/0048_venue_console.sql>",
    "reviewedAt": "<ISO time of review>",
    "risk": "Additive: five new tables and sixteen indexes. No existing table is altered and no existing row is read or written. No column references users, workspaces, entitlements or comp_codes, so account erasure, project deletion and redemption are unaffected by the schema. The tables hold staff addresses in pending invitations and the address a venue typed for a couple; neither is a code or a credential.",
    "rollbackPlan": "DROP TABLE organisation_events; DROP TABLE organisation_plans; DROP TABLE organisation_invitations; DROP TABLE organisation_members; DROP TABLE organisations. Safe while empty. Once a plan has been given, do not drop: the codes and manifests live in comp_codes and meta and stay redeemable, so dropping would orphan live plans from the venue that gave them. In that case switch VENUE_CONSOLE_ENABLED off, which hides the console and refuses writes, and leave the tables in place.",
    "postconditions": [
      "organisations, organisation_members, organisation_invitations, organisation_plans and organisation_events exist with their named CHECK constraints",
      "The only foreign keys are to organisations and organisation_plans, with no cascade",
      "No table has a foreign key to users, workspaces, entitlements or comp_codes",
      "All sixteen indexes exist, including the unique keys on sponsor, membership, invitation secret hash, licence code and request",
      "Integrity and foreign-key checks pass"
    ],
    "proofs": [ ...see the table below... ]
  }]
}
```

Proofs. Each is one `SELECT ... AS value` with no semicolon, and each holds on a populated database.

| id | sql | expected |
|---|---|---|
| `organisation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisations') WHERE name IN ('id','sponsor_id','sponsor_slug','name','environment','standing','eligibility_kind','eligibility_starts_at','eligibility_ends_at','allowance','terms_revision','provision_hash','joined_on','created_at','updated_at') AND "notnull"=1` | 15 |
| `member-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_members') WHERE name IN ('id','organisation_id','user_id','role','joined_at','updated_at') AND "notnull"=1` | 6 |
| `invitation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_invitations') WHERE name IN ('id','organisation_id','email','role','token_hash','origin','created_at','expires_at') AND "notnull"=1` | 8 |
| `plan-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans') WHERE name IN ('id','organisation_id','issuance_id','licence_code_id','request_key','request_ordinal','request_size','request_hash','label','delivery','send_state','created_at','updated_at') AND "notnull"=1` | 13 |
| `plan-nullable-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans') WHERE name IN ('wedding_date','recipient_email','recipient_removed_at','send_attempt_id','send_claimed_at','first_sent_at','last_sent_at','send_failed_at','send_failure','started_on','start_observed_at','withdrawn_at') AND "notnull"=0` | 12 |
| `event-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_events') WHERE name IN ('id','organisation_id','kind','actor_kind','payload','created_at') AND "notnull"=1` | 6 |
| `no-code-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans') WHERE name LIKE '%fingerprint%' OR name LIKE '%manifest%' OR name = 'code' OR name LIKE '%workspace%' OR name LIKE '%user%'` | 0 |
| `organisation-foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE "table"='organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE "table"='organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE "table"='organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE "table"='organisations') AS value` | 4 |
| `event-plan-foreign-key` | `SELECT COUNT(*) AS value FROM pragma_foreign_key_list('organisation_events') WHERE "table"='organisation_plans'` | 1 |
| `no-other-foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisations')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE "table"<>'organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE "table"<>'organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE "table"<>'organisations') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE "table" NOT IN ('organisations','organisation_plans')) AS value` | 0 |
| `no-cascade` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE on_delete<>'NO ACTION') AS value` | 0 |
| `indexes` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND name IN ('idx_organisations_sponsor_id','idx_organisations_sponsor_slug','idx_organisation_members_org_user','idx_organisation_members_user','idx_organisation_invitations_token_hash','idx_organisation_invitations_org_email','idx_organisation_plans_licence_code','idx_organisation_plans_request','idx_organisation_plans_org_created','idx_organisation_plans_issuance','idx_organisation_plans_open','idx_organisation_events_org_created','idx_organisation_events_plan','idx_organisation_events_plan_started','idx_organisation_events_actor','idx_organisation_events_subject')` | 16 |
| `unique-indexes` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND sql LIKE 'CREATE UNIQUE INDEX%' AND name IN ('idx_organisations_sponsor_id','idx_organisations_sponsor_slug','idx_organisation_members_org_user','idx_organisation_invitations_token_hash','idx_organisation_invitations_org_email','idx_organisation_plans_licence_code','idx_organisation_plans_request','idx_organisation_events_plan_started')` | 8 |
| `organisation-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisations' AND sql LIKE '%organisation_standing%' AND sql LIKE '%organisation_eligibility_window%' AND sql LIKE '%organisation_allowance%' AND sql LIKE '%organisation_joined_on%'` | 1 |
| `member-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_members' AND sql LIKE '%organisation_member_role%'` | 1 |
| `invitation-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_invitations' AND sql LIKE '%organisation_invitation_token_hash%' AND sql LIKE '%organisation_invitation_inviter%'` | 1 |
| `plan-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_plans' AND sql LIKE '%organisation_plan_recipient%' AND sql LIKE '%organisation_plan_send_delivery%' AND sql LIKE '%organisation_plan_started_on%' AND sql LIKE '%organisation_plan_one_ending%' AND sql LIKE '%organisation_plan_request_position%'` | 1 |
| `event-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_events' AND sql LIKE '%organisation_event_actor%' AND sql LIKE '%organisation_event_payload%' AND sql LIKE '%organisation_event_kind%'` | 1 |
| `integrity` | `SELECT integrity_check AS value FROM pragma_integrity_check` | "ok" |
| `foreign-keys` | `SELECT COUNT(*) AS value FROM pragma_foreign_key_check` | 0 |

The SQL has 2 + 2 + 2 + 5 + 5 = 16 index statements, eight of them unique, which is what the `indexes` and `unique-indexes` proofs expect.

### 2.5 Ledger and journal

Append to `drizzle/migration-ledger.json` (previous entry: ordinal 47, `when` 1792713600001):

```json
{
  "ordinal": 48,
  "id": "0048_venue_console",
  "file": "drizzle/0048_venue_console.sql",
  "when": 1796169600000,
  "sha256": "<canonicalFileSha256 of the SQL file>",
  "policy": "forward",
  "receipt": "drizzle/receipts/venue-console-2026-12-02.json",
  "receiptSha256": "<canonicalFileSha256 of the receipt>"
}
```

Append to `drizzle/meta/_journal.json` (previous entry: idx 47):

```json
{ "idx": 48, "version": "6", "when": 1796169600000, "tag": "0048_venue_console", "breakpoints": true }
```

`1796169600000` is 2 December 2026 00:00 UTC. Hash with `canonicalFileSha256` from `scripts/db/migration-ledger.mjs` (as mapped): the SQL hash goes in the receipt first, then the receipt hash goes in the ledger. Commit the SQL, the receipt, the ledger and the journal together, apart from other work.

### 2.6 The migration test

`scripts/db/venue-console-migration.test.mjs`, modelled on `scripts/db/project-drive-subfolders-migration.test.mjs` and added to `db:contract` (`package.json:49`) by the integration package. Cases:

1. The file applies whole (`executeMultiple`) with foreign keys on and with them off.
2. The file applies chunk by chunk on a database that holds rows in `users`, `workspaces`, `comp_codes`, `entitlements` and `meta`, and every receipt proof returns its expected value there.
3. Every CHECK refuses its bad value: a seconds timestamp, an upper-case address, a `code` plan with a recipient, a `code` plan with `send_state='sent'`, a started day without an observation, a plan both withdrawn and observed started, a 26th ordinal, a payload that is not JSON, a record row with `actor_kind='hq'` and an actor id, an unknown role, an unknown standing.
4. Every unique key refuses a duplicate: sponsor id, sponsor slug, member per organisation, invitation secret hash, invitation address per organisation, licence code id, request position, second `plan_redeemed` row for a plan.
5. Deleting a `users` row with foreign keys on succeeds while member, invitation and record rows name that user (no foreign key to `users`).
6. Deleting an organisation that has a member fails with foreign keys on (no cascade).
7. The table SQL in `sqlite_master` after applying the file equals the SQL Drizzle would create from `schema.ts` for the five tables, compared after whitespace normalisation, so the hand-written file and the declarations cannot drift.

### 2.7 Rollback

As in the receipt. In words: before any plan exists the five tables can be dropped in reverse order. After a plan exists the right rollback is the switch, not the schema: `VENUE_CONSOLE_ENABLED` off hides the console and refuses writes, and every code already given stays redeemable because redemption reads none of these tables (`src/lib/venue-console/flags.test.ts:47-66`).

---

## 3. Modules

Three layers. Pure rules in `src/lib/venue-console/` (no database, no `server-only`, safe to import from a client component for types). Services in `src/server/venue-console/` (each starts with `import "server-only"`, takes the database and the actor as arguments, returns a typed result, never reads a cookie or a header). The thin action file and the pages (section 7). Services follow the practised shape: an action proves access again inside its own writer transaction and passes the transaction to helpers typed with a narrow `Pick` (`src/server/actions/wedding-guests.ts:44-76`, `src/server/wedding/guests.ts:46-47`, `src/server/venue-issuance/erasure.ts:9-14`).

Shared types used below:

```ts
import type { db } from "@/server/db";                       // src/server/db/index.ts:50
import type { VenueIssuanceDb } from "@/server/venue-issuance/canonical";   // canonical.ts:11
type Reader   = Pick<typeof db, "select">;
type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;
```

### 3.1 `src/lib/venue-console/policy.ts` (new, pure): every delegated default in one place

May import: `./model`, `@/lib/planning/dates` (`calendarDaysBetween` `:58`, `calendarDateInTimeZone` `:67`), `@/lib/venue-access-term` (`VENUE_EDITION_COUPLE_ACCESS_DAYS` `:40`). May not import: anything under `@/server`, `next/*`, `@/lib/venue-issuance/*`.

```ts
export type CalendarDay = string;                                   // "YYYY-MM-DD"
export const VENUE_CONSOLE_TIME_ZONE = "Europe/Dublin";

// D13
export const ONE_VENUE_PER_PERSON = true;

// D6 allowance
export function allowanceYear(joinedOn: CalendarDay, today: CalendarDay): Readonly<{ start: CalendarDay; renews: CalendarDay }>;
export function countsTowardAllowance(
  plan: Readonly<{ createdAt: number; withdrawnAt: number | null; startObservedAt: number | null }>,
  year: Readonly<{ start: CalendarDay; renews: CalendarDay }>,
): boolean;   // made on an Irish day inside [start, renews) AND NOT (withdrawn AND never started)
export function allowanceUse(
  limit: number,
  plans: ReadonlyArray<Readonly<{ createdAt: number; withdrawnAt: number | null; startObservedAt: number | null }>>,
  joinedOn: CalendarDay, now: number,
): Readonly<{ limit: number; given: number; left: number; yearStart: CalendarDay; renewsOn: CalendarDay }>;   // left = max(0, limit - given)
export function allowanceDecision(left: number, asking: number): Readonly<{ ok: true }> | Readonly<{ ok: false; left: number }>;
export const ASK_AGAIN_AFTER_DAYS = 7;
export function canAskForMore(lastAskedAt: number | null, now: number): boolean;

// D7 standing
export function standingAllowsGiving(standing: VenueStanding): boolean;            // false only for "cancelled"
export function standingShownTo(standing: VenueStanding, role: VenueRole): VenueStanding;   // "payment_due" becomes "active" unless venueRoleCan(role, "billing.manage")

// D5 eligibility
export function eligibilityOpen(window: Readonly<{ startsAt: number; endsAt: number }>, now: number): boolean;   // startsAt <= now < endsAt, the rule at protocol.ts:61
export function eligibilityReference(sponsorId: string, termsRevision: number): string;   // "venue-console:v1:" + sponsorId + ":r" + termsRevision

// D8 rate limits
export const RATE_LIMITS = { plansPerHour: 60, handoverReadsPerHour: 120, invitationsPerDay: 20 } as const;
export function rateDecision(input: Readonly<{ inWindow: number; asking: number; limit: number; oldestInWindowAt: number | null; windowMs: number }>):
  Readonly<{ ok: true }> | Readonly<{ ok: false; retryAt: number }>;

// D11 invitations
export const INVITATION_DAYS = 7;
export const VENUE_INVITE_PREFIX = "org_";

// D10 the typed address
export const ADDRESS_KEEP_DAYS = 30;                                 // a recommendation; nothing schedules it
export function addressRemovalDueAt(plan: Readonly<{ startObservedAt: number | null; withdrawnAt: number | null }>): number | null;
export function addressShown(plan: Readonly<{ recipientEmail: string | null; startObservedAt: number | null }>): string | null;   // null once started

// D17 send state
export const SEND_CLAIM_STALE_MS = 120_000;
export type VenueSendFailure = "refused" | "unconfirmed";
export function shownSend(
  row: Readonly<{ sendState: "none" | "sending" | "sent" | "failed" | "unknown"; sendClaimedAt: number | null; sendFailure: VenueSendFailure | null }>,
  now: number,
): Readonly<{ send: PlanSendState; failure: VenueSendFailure | null; settling: boolean }>;

// D4 the started day and the time left
export function startDayFromInstant(startedAtMs: number): CalendarDay;                 // the UTC day
export function runsUntilAtLeast(startedOn: CalendarDay): CalendarDay;                 // startedOn + VENUE_EDITION_COUPLE_ACCESS_DAYS
export function daysLeftAtLeast(runsUntil: CalendarDay, now: number): number;          // from today in Europe/Dublin, never below 0

// D25 the wedding date
export function weddingDateAllowed(day: string): day is CalendarDay;                   // a real calendar date from 2000-01-01 to 2100-12-31

// D12 insights
export const MEDIAN_FLOOR = 5;                                        // typical days to start needs five started plans
export const USE_MARKS: "when_captured" | "off" = "when_captured";
export const USE_DAY_THRESHOLD = 3;
export const USE_WINDOW_DAYS = 35;
export const SHARED_TIMELINE = null;                                  // no consent model; never wired
```

A later founder answer changes one constant or one function body here and nothing else. `policy.test.ts` pins each default with a named case so the change is visible in review. `Europe/Dublin` is also defined as `VENUE_TIME_ZONE` at `src/lib/account/instrumentation/call-site.ts:15` (as mapped); the policy module keeps its own constant so that it imports nothing from instrumentation.

### 3.2 `src/lib/venue-console/model.ts` (edit)

- `VENUE_ACTIONS` (`:20-30`) gains `"staff.view"`. `CAPABILITIES` (`:42-48`): owner keeps everything; coordinator gains `staff.view`; viewer is unchanged (`totals.view` only).
- `VENUE_EVENT_KINDS` (`:267-280`) gains eight kinds: `plan_handover_read`, `plan_address_corrected`, `plan_address_removed`, `plan_date_changed`, `staff_invitation_cancelled`, `more_plans_asked`, `terms_changed`, `organisation_provisioned`. `EVENT_PAYLOAD_KEYS` (`:287-300`) gives `staff_invitation_cancelled` the key `role` and the other seven no keys.
- `venueRate` (`:259-263`) also withholds when the numerator is under `WITHHOLD_BEHAVIOUR_UNDER`, as the lab does (`LAB/lib.js:134-137`). Today `venueRate(2, 10)` returns a figure; after the edit it is withheld.
- `VenuePlanView`, `VENUE_PLAN_VIEW_KEYS` and `toVenuePlanView` (`:158-211`) are removed. They have no caller outside tests, and `views.ts` replaces them with `sharedTimeline: null` in place of a boolean. Their test cases move to `views.test.ts`.
- Nothing else changes. `flags.ts` is not edited.

### 3.3 `src/lib/venue-console/views.ts` (new, pure): what a venue receives

May import: `./model`, `./policy`. May not import: `@/server/*`, `next/*`, `@/lib/venue-issuance/*`. Types are in section 6. Exports:

```ts
export type PlanRowInput = Readonly<{
  id: string; label: string; weddingDate: string | null; delivery: "email" | "code";
  recipientEmail: string | null; recipientRemovedAt: number | null;
  sendState: "none" | "sending" | "sent" | "failed" | "unknown"; sendClaimedAt: number | null;
  firstSentAt: number | null; lastSentAt: number | null; sendFailedAt: number | null; sendFailure: "refused" | "unconfirmed" | null;
  startedOn: string | null; startObservedAt: number | null; withdrawnAt: number | null;
  createdAt: number; requestSize: number;
}>;
export type StaffRowInput = Readonly<{ memberId: string; name: string | null; initials: string; email: string | null; role: VenueRole; joinedAt: number; isViewer: boolean; madeOwnerBy: string | null }>;
export type InvitationRowInput = Readonly<{ id: string; email: string; role: VenueRole; lastSentAt: number | null; createdAt: number; expiresAt: number; by: string | null }>;
export type EventRowInput = Readonly<{ kind: VenueEventKind; actorKind: "member" | "hq" | "system"; actorName: string | null; subjectName: string | null; planId: string | null; planLabel: string | null; planStartedOn: string | null; payload: Readonly<Record<string, string | number>>; createdAt: number }>;
export type OrganisationInput = Readonly<{ name: string; slug: string; standing: VenueStanding; allowance: number; joinedOn: string; eligibility: Readonly<{ startsAt: number; endsAt: number }>; environmentMatches: boolean }>;
export type ConsoleContext = Readonly<{ now: number; sample: boolean; role: VenueRole; viewerName: string; viewerInitials: string; consoleOn: boolean; issuanceOn: boolean; emailAvailable: boolean; moreAskedAt: number | null }>;

export const VENUE_VIEW_KEYS: Readonly<Record<
  "frame" | "allowance" | "shelf" | "planLine" | "planDetail" | "totals" | "use" | "insights" | "staffLine" | "invitationLine" | "team" | "account" | "recordEntry",
  readonly string[]>>;

export function buildFrame(organisation: OrganisationInput, plans: readonly PlanRowInput[], context: ConsoleContext): VenueConsoleFrame;
export function buildPlanLine(plan: PlanRowInput, context: ConsoleContext): VenuePlanLine;
export function buildPlanDetail(plan: PlanRowInput, people: Readonly<{ madeBy: string | null; withdrawnBy: string | null }>, context: ConsoleContext): VenuePlanDetail;
export function orderRegister(lines: readonly VenuePlanLine[]): Readonly<{ waiting: readonly VenuePlanLine[]; started: readonly VenuePlanLine[]; withdrawn: readonly VenuePlanLine[] }>;
export function buildTotals(plans: readonly PlanRowInput[], context: ConsoleContext): VenueTotalsView;
export function buildUse(marks: UseMarksInput | null, context: ConsoleContext): VenueUseView;
export function buildTeam(staff: readonly StaffRowInput[], invitations: readonly InvitationRowInput[], events: readonly EventRowInput[], context: ConsoleContext): VenueTeamView;
export function buildAccount(organisation: OrganisationInput, plans: readonly PlanRowInput[], owners: readonly string[], context: ConsoleContext): VenueAccountView;
export function buildRecord(events: readonly EventRowInput[], context: ConsoleContext): readonly VenueRecordEntry[];
```

`PlanRowInput` has no issuance id, no licence code id and no request fields, so a builder cannot leak them even by mistake. `orderRegister` implements the lock's order (`LAB/lock.md:46-48`, `LAB/lib.js:161-167`): send failed first, then the soonest wedding, plans with no date after those, then the newest made.

### 3.4 `src/lib/venue-console/ids.ts` and `words.ts` (new, pure)

```ts
// ids.ts: may import node:crypto only (as src/lib/venue-issuance/protocol.ts already does)
export function consoleIssuanceId(organisationId: string, requestKey: string, ordinal: number): string;   // "vi-"  + 32 hex
export function consoleLicenceCodeId(organisationId: string, requestKey: string, ordinal: number): string; // "vlc-" + 32 hex
export function consolePlanId(organisationId: string, requestKey: string, ordinal: number): string;        // "vp-"  + 32 hex
export function requestBodyHash(body: Readonly<{ delivery: "email" | "code"; items: ReadonlyArray<Readonly<{ label: string; weddingDate: string | null; recipientEmail: string | null }>> }>): string; // sha256 hex of the canonical JSON
export function randomConsoleId(prefix: "org" | "om" | "oi" | "oe"): string;                                // prefix + "-" + 32 random hex
export function hqViewEventId(sponsorId: string, signedTimestamp: string): string;                          // "oe-" + 32 hex, derived
export function isRequestKey(value: unknown): value is string;                                              // /^[A-Za-z0-9_-]{16,128}$/, the rule at src/lib/conversations/contracts.ts:94-96 (as mapped)
export function isPlanRef(value: unknown): value is string;                                                 // /^vp-[a-f0-9]{32}$/
```

`words.ts` exports `venueRefusalText(reason: string, detail?: { left?: number; asking?: number; limit?: number }): string`, the one place refusal sentences are written, in the brief's voice (plain, active, sentence case, no exclamation mark, no em dash, and nothing about three months after the day). Strings in `.ts` files are not scanned by `scripts/check-first-contact-language.mjs` (it reads `.tsx` only), so `words.test.ts` checks each sentence against copies of that script's two word lists.

### 3.5 `src/lib/venue-console/review-fixture.ts` (rewrite)

Keeps `REVIEW_NOW` (`:26`), `REVIEW_CODES` and `reviewPlanHandover` (`:176-187`). Replaces the hand-built `VenueConsoleView` with row inputs that mirror the lab (`LAB/fixture.js`: Glenmara House, joined 2027-03-01, allowance 80, four staff of whom two are owners, one pending invitation, 24 plans) and these exports:

```ts
export const REVIEW_STATES = ["resting", "first-run", "payment-due", "cancelled", "issuing-unavailable", "email-unavailable",
  "viewer", "owner", "coordinator", "limit-reached", "use-not-counted", "loading"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
export function reviewStateFrom(value: string | string[] | undefined): ReviewState;                 // unknown values become "resting"
export function reviewRows(state: ReviewState): Readonly<{ organisation: OrganisationInput; plans: readonly PlanRowInput[]; staff: readonly StaffRowInput[]; invitations: readonly InvitationRowInput[]; events: readonly EventRowInput[]; marks: UseMarksInput | null; context: ConsoleContext }>;
```

Fixes carried in the rewrite: the `plan_redeemed` entry no longer carries an hour (`review-fixture.ts:106` does today); every plan id is `vp-` and 32 hex so the same routes work; `allowance` is 80 (`:112` is `null` today and `review-fixture.test.ts:69-73` pins it, so that test changes in the same package); invented names only.

### 3.6 `src/server/venue-issuance/store.ts` (edit): the seam

The 41-line body at `store.ts:16-56` does not change. The file gains one export and one private function. The words "venue-console" must not appear in it, comments included (`src/lib/venue-console/flags.test.ts:47-66` scans it).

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

`store.ts` and `store.test.ts` are hash-pinned (`experience/critical-fixtures.json:3679-3680`, as mapped), so the integration package refreshes two hashes.

### 3.7 `src/server/venue-console/` (new, all `server-only`)

| File | Exports | May import | May not import |
|---|---|---|---|
| `session.ts` | `type VenueSession = Readonly<{ userId: string; memberId: string; organisationId: string; role: VenueRole }>`; `readVenueSessionFor(reader: Reader, userId: string): Promise<VenueSession \| null>`; `resolveVenueSession(): Promise<VenueSession \| null>` (wrapped in React `cache`); `proveVenueMember(executor: Reader, actorUserId: string, action: VenueAction): Promise<{ ok: true; session: VenueSession } \| { ok: false; reason: "not_found" \| "not_allowed" }>`; `hasVenueEntry(): Promise<boolean>` | `@/server/auth` (`getCurrentUser`, `auth.ts:57`), `@/server/db`, schema, `@/lib/venue-console/*`, `@/lib/access-mode` | `@clerk/*` directly, `cookies()`, `@/server/actions/*` |
| `lock-retry.ts` | `withLockRetry<T>(work: () => Promise<T>): Promise<T>`: five retries, 25 ms doubling, only for `SQLITE_BUSY` on `code` or `cause.code`, the schedule at `store.ts:59-67` | nothing | everything else |
| `issuance-switch.ts` | `type IssuanceSwitch = Readonly<{ on: false }> \| Readonly<{ on: true; environment: IssuanceEnvironment }>`; `resolveIssuanceSwitch(env = process.env): IssuanceSwitch`, computed exactly as `route.ts:9-14` | `@/lib/venue-issuance/protocol` (type only) | `service-auth`, any secret variable |
| `events.ts` | `recordVenueEvent(executor: Pick<typeof db, "insert">, input: Readonly<{ organisationId: string; kind: VenueEventKind; actor: { kind: "member"; userId: string } \| { kind: "hq" } \| { kind: "system" }; subjectUserId?: string; planId?: string; payload?: Record<string, unknown>; at: number; id?: string }>): Promise<void>` | schema, `model` (`safeVenueEventPayload`, `model.ts:309-319`), `ids` | It is the only module that inserts into `organisation_events`. |
| `rows.ts` | `PLAN_VIEW_COLUMNS` (the exact `PlanRowInput` projection); `readOrganisationWith(reader, organisationId)`; `readPlanRows(reader, organisationId): Promise<PlanRowInput[]>`; `readPlanRow(reader, organisationId, planId): Promise<PlanRowInput \| null>`; `readPlanCapacityRef(reader, organisationId, planId): Promise<Readonly<{ id: string; issuanceId: string; licenceCodeId: string }> \| null>`; `readStaffRows`, `readInvitationRows`, `readEventRows` (each takes `reader, organisationId`) | schema, `views` (types) | A bare `select()` with no column list on the five tables. |
| `allowance.ts` | `readAllowanceUse(reader: Reader, organisation: Readonly<{ id: string; allowance: number; joinedOn: string }>, now: number)` returning the `allowanceUse` result | `rows`, `policy` | |
| `issue.ts` | `givePlans(database: VenueIssuanceDb, input: GiveInput, deps: Readonly<{ issuance: IssuanceSwitch; emailAvailable: boolean }>, now?: number): Promise<VenueResult<Readonly<{ planIds: readonly string[]; replay: boolean; left: number }>, "limit_reached" \| "standing_closed" \| "issuing_unavailable" \| "email_unavailable" \| "too_many">>` with `GiveInput = Readonly<{ actorUserId: string; requestKey: string; delivery: "email" \| "code"; items: ReadonlyArray<Readonly<{ label: string; weddingDate: string \| null; recipientEmail: string \| null }>> }>` | `@/server/venue-issuance/store` (`executeVenueIssuanceOnce` only), `@/lib/venue-issuance/protocol`, `@/lib/comp-code` (`generateCompCode`, `comp-code.ts:55`), `session`, `events`, `rows`, `allowance`, `lock-retry`, `ids`, `policy`, `model` | `service-auth`, `handler`, `@/server/email` |
| `withdraw.ts` | `withdrawPlan(database: VenueIssuanceDb, input: Readonly<{ actorUserId: string; planId: string }>, deps: Readonly<{ issuance: IssuanceSwitch }>, now?: number): Promise<VenueResult<Readonly<{ planId: string; left: number }>, "already_started" \| "issuing_unavailable">>` | as `issue.ts`, plus `canonical` (`readManifest`, `canonical.ts:39`), `reconcile` | as `issue.ts` |
| `handover.ts` | `readPlanHandover(database: VenueIssuanceDb, input: Readonly<{ actorUserId: string; planId: string }>, now?: number): Promise<VenueResult<Readonly<{ code: string; link: string }>, "already_started" \| "already_withdrawn">>` | `canonical` (`readManifest`, `readCode` `:49`, `readback` `:56`), `@/lib/product-urls` (`APP_ORIGIN`), `session`, `events`, `rows`, `reconcile`, `policy` | `readCanonicalVenueClaim` (`canonical.ts:93`), which returns the user and project; any log field other than a fixed kind |
| `plan-edits.ts` | `setWeddingDate(database, input: Readonly<{ actorUserId: string; planId: string; weddingDate: string \| null }>, now?): Promise<VenueResult<Readonly<{ planId: string }>, "already_withdrawn">>`; `correctAddress(database, input: Readonly<{ actorUserId: string; planId: string; recipientEmail: string }>, now?): Promise<VenueResult<Readonly<{ planId: string }>, "already_started" \| "already_withdrawn" \| "not_emailed">>` | `session`, `events`, `rows`, `lock-retry` | the store |
| `plan-email.ts` | `type PlanEmailTransport = Readonly<{ configured: boolean; send(message: Readonly<{ to: string; subject: string; html: string; text: string }>): Promise<"sent" \| "refused" \| "unconfirmed"> }>`; `createPlanEmailTransport(port?: Readonly<{ emailConfigured: boolean; resend: unknown \| null; sendEmail(input: { to: string; subject: string; html: string; text?: string }): Promise<{ ok: boolean; id?: string }> }>): Promise<PlanEmailTransport>`; `sendPlanEmail(database: VenueIssuanceDb, input: Readonly<{ actorUserId: string; planId: string; mode: "first" \| "again" }>, transport: PlanEmailTransport, now?: number): Promise<VenueResult<Readonly<{ planId: string; retryAt: string \| null }>, "cooldown" \| "email_unavailable" \| "already_started" \| "already_withdrawn" \| "not_emailed" \| "send_failed">>` | `@/server/email` (dynamic import inside `createPlanEmailTransport`, the pattern at `src/modules/timeline/server/guest-notifications.ts:179-191`, as mapped), `canonical`, `session`, `events`, `rows`, `reconcile`, `model` (`resendAvailableAtMs`, `model.ts:121-128`) | `src/modules/timeline/*` (the module boundary check forbids it) |
| `reconcile.ts` | `reconcileStartedPlans(database: VenueIssuanceDb, organisationId: string, now?: number): Promise<number>`; `markPlanStartedWith(tx: Executor, organisationId: string, plan: Readonly<{ id: string; issuanceId: string; licenceCodeId: string }>, now: number): Promise<boolean>` | schema (`organisationPlans`, `compCodes`, `entitlements`, `meta`), `canonical` (`erasedConsumptionKey`, `canonical.ts:14-15`), `events`, `policy` | It returns counts and booleans only and never selects `comp_codes.code` into JavaScript. |
| `address-removal.ts` | `removePlanAddressWith(executor: Executor, organisationId: string, planId: string, now: number): Promise<boolean>`; `removeDuePlanAddresses(database: VenueIssuanceDb, now?: number): Promise<number>` | schema, `events`, `policy` | A schedule. Nothing calls `removeDuePlanAddresses` outside its test and the rehearsal. |
| `staff.ts` | `inviteStaff(database, input: Readonly<{ actorUserId: string; email: string; role: VenueRole }>, transport: PlanEmailTransport, now?): Promise<VenueResult<Readonly<{ invitationId: string }>, "already_member" \| "already_invited" \| "email_unavailable" \| "send_failed">>`; `cancelInvitation(database, input: Readonly<{ actorUserId: string; invitationId: string }>, now?): Promise<VenueResult<Readonly<{ invitationId: string }>>>`; `previewInvitation(reader: Reader, secret: string, now?): Promise<Readonly<{ state: "ok"; organisationName: string; role: VenueRole; email: string; expiresOn: string }> \| Readonly<{ state: "missing" \| "expired" }>>`; `acceptInvitation(database, input: Readonly<{ userId: string; verifiedEmail: string; secret: string }>, now?): Promise<VenueResult<Readonly<{ organisationId: string; role: VenueRole }>, "wrong_account" \| "expired" \| "already_member" \| "in_another_venue">>`; `changeStaffRole(database, input: Readonly<{ actorUserId: string; memberId: string; role: VenueRole }>, now?): Promise<VenueResult<Readonly<{ memberId: string; role: VenueRole; self: boolean }>, "last_owner">>`; `removeStaff(database, input: Readonly<{ actorUserId: string; memberId: string }>, now?): Promise<VenueResult<Readonly<{ memberId: string; self: boolean }>, "last_owner">>`; `askForMorePlans(database, input: Readonly<{ actorUserId: string }>, now?): Promise<VenueResult<Readonly<{ askedOn: string }>, "already_asked">>`; `mintOwnerInvitationWith(tx: Executor, organisationId: string, email: string, now: number): Promise<Readonly<{ invitationId: string; secret: string }>>` | `@/server/share-token` (`generateShareSecret` `:72`, `isShareSecretShape` `:82`, `hashShareToken` `:104`), `session`, `events`, `rows`, `lock-retry`, `model` (`wouldLeaveNoOwner`, `model.ts:60-68`), `policy` | `@/server/actions/settings`, `workspaceMembers`, `pendingInvites`, `workspaces` |
| `use-marks.ts` | `type UseMarksInput = Readonly<{ countedFrom: string; days: ReadonlyArray<Readonly<{ day: string; couples: number }>>; weeks: ReadonlyArray<Readonly<{ start: string; couples: number; partial: boolean }>> }>`; `readUseMarks(reader: Reader, organisationId: string, now: number, env = process.env): Promise<UseMarksInput \| null>` | `@/server/sponsored-use/schema`, schema | Raw counts leave this module only inside `UseMarksInput`, which `buildUse` turns into yes or no per day and withheld or shown per week. |
| `loaders.ts` | `loadVenueHome`, `loadVenuePlans`, `loadVenuePlan(planRef: string, review?)`, `loadVenueGive`, `loadVenueInsights`, `loadVenueTeam`, `loadVenueAccount`, each taking `review?: string \| string[]` and returning `Promise<VenuePage \| null>` (types in section 6.1) | `session`, `rows`, `allowance`, `reconcile`, `use-marks`, `issuance-switch`, `views`, `review-fixture`, `@/lib/access-mode`, `@/lib/venue-console/flags`, `@/server/email` (`emailConfigured`, `resend`, `email.ts:11-12`) | The store, `canonical`, `handover`. A loader can never produce a code. |

### 3.8 The HQ service (new)

| File | Exports | May import | May not import |
|---|---|---|---|
| `src/lib/venue-directory/protocol.ts` | `VENUE_DIRECTORY_PATH = "/api/internal/venue-directory"`; `MAX_DIRECTORY_BODY_BYTES = 4096`; `type DirectoryCommand` (five operations, section 5.10); `parseDirectoryCommand(raw: unknown): DirectoryCommand`; `type OrganisationReadback`; `type PlansPage`; `class VenueDirectoryError extends Error { constructor(readonly code: "invalid" \| "conflict" \| "not_found" \| "unavailable") }`; `provisionHash(command): string` | `node:crypto`, `@/lib/venue-issuance/protocol` (types and the id patterns only) | `@/server/*` |
| `src/lib/venue-directory/service-auth.ts` | `type DirectoryAuth = { secret: string; keyEpoch: string; otherSecrets: readonly (string \| undefined)[] }`; `validDirectoryAuth(config): boolean`; `signDirectoryRequest(body: string, config: DirectoryAuth, now?: number): Record<string, string>`; `verifyDirectoryRequest(request: Request, body: string, config: DirectoryAuth, now?: number): boolean`. The same construction as `src/lib/venue-issuance/service-auth.ts:9-29` with the label `venue-directory.v1`, its own path, the headers `x-venue-directory-timestamp`, `-epoch`, `-signature`, and a 300,000 ms window. | `node:crypto`, `./protocol` | `@/lib/venue-issuance/service-auth` (purpose separation: no shared signing path) |
| `src/server/venue-directory/handler.ts` | `handleVenueDirectory(request: Request, service: Readonly<{ database: VenueIssuanceDb; auth: DirectoryAuth; environment: IssuanceEnvironment; enabled: boolean; emailTransport?: PlanEmailTransport; now?: number }>): Promise<Response>`, on the model of `src/server/venue-issuance/handler.ts:7-36` | `./store`, `@/lib/venue-directory/*` | `@/server/auth`, `@clerk/*`, `cookies()` |
| `src/server/venue-directory/store.ts` | `executeVenueDirectory(database: VenueIssuanceDb, command: DirectoryCommand, context: Readonly<{ environment: IssuanceEnvironment; signedTimestamp: string; emailTransport: PlanEmailTransport }>, now?: number): Promise<OrganisationReadback \| PlansPage>` | schema, `@/server/venue-console/{events,rows,allowance,staff,lock-retry}`, `canonical` (`readManifest`, `readback`), `policy` | `@/server/venue-issuance/store`: HQ gives no plans through this service |
| `src/app/api/internal/venue-directory/route.ts` | `POST`, `dynamic = "force-dynamic"`, `runtime = "nodejs"`, on the model of `src/app/api/internal/venue-issuance/route.ts:1-18` | `@/server/db`, the handler | anything else |

No code in the App imports `signDirectoryRequest` or `signIssuanceRequest` outside tests. Studio signs; the App verifies.

### 3.9 Other edited files

| File | Change | Pinned hash to refresh |
|---|---|---|
| `src/server/email.ts` | Two template functions beside the others (`:80-194`, as mapped), using the private `escapeHtml` (`:196-206`, as mapped): `venuePlanEmailHtml(input: { venueName: string; label: string; redeemUrl: string }): string` and `venueStaffInviteEmailHtml(input: { venueName: string; inviterName: string \| null; role: "owner" \| "coordinator" \| "viewer"; acceptUrl: string; expiresLabel: string }): string`. Every value, including each URL in an `href`, passes through `escapeHtml`. Neither template names a sender beyond the venue's name, and neither promises a term tied to the wedding day. The link is not within the first 120 characters of the text part, because the development no-key path prints that much (`email.ts:39-47`). | yes |
| `src/lib/sentry-scrub.ts` | A `VENUE-XXXXX-XXXXX` shape added to the credential pass (`:59-60`, as mapped), with a test case. | yes |
| `src/server/actions/venue-console.ts` | New. Section 7.4. | no |
| `src/lib/product-urls.ts` | `VENUE_APP_PATH = "/app/venue"`, `VENUE_LABEL = "Venue"`, `venuePlanPath(planRef: string): string`. | yes |

---

## 4. Authorisation

**Who is asking.** The signed-in person is `getCurrentUser()` (`src/server/auth.ts:57`), which returns the internal `users.id`. The proxy already requires a session for `/app/*` (`src/proxy.ts:226-237`, as mapped) and the `/app` layout gate has run (`src/app/app/layout.tsx:44-58`, `src/server/app-access.ts:35-72`, as mapped). Neither is treated as authorisation for the console.

**Which venue, which role.** `readVenueSessionFor(reader, userId)` runs one statement: `SELECT id, organisation_id, role FROM organisation_members WHERE user_id = ?`. Zero rows: no venue. One row: that venue and role. More than one row: no venue, and a fixed-text `opLog` line (`src/server/operational-log.ts:101-120`, as mapped) with no ids. Nothing from the request selects the venue: there is no venue id in any URL, form field, cookie or action argument. The role is never kept beyond the request (React `cache`, as `src/components/app/conversation-navigation-runtime.tsx:16` uses it), and it is not in a token, so a removed person fails on their next request.

**Reads.** Every loader starts with `resolveVenueSession()` and returns `null` when there is none; the page then calls `notFound()`. Every query in a loader carries `organisation_id = session.organisationId`.

**Writes.** Every service proves access again inside its own writer transaction with `proveVenueMember(tx, actorUserId, action)`, the pattern at `src/server/actions/wedding-guests.ts:48-56`. A check outside the transaction is allowed only to answer faster; it is never the proof.

| Who | Page | Action |
|---|---|---|
| Signed out | The proxy sends them to sign in. | Actions under `/app` sit behind the same proxy; if one is reached anyway `getCurrentUser()` fails and the action answers `not_found`. |
| Signed in, in no venue | `notFound()` on every console route. The sidebar row is not rendered. | `{ ok: false, reason: "not_found" }`. |
| In another venue, using this venue's plan, member or invitation id | The id is looked up with their own `organisation_id`, matches nothing, and the page is `notFound()`. | `not_found`, in the same words as for an id that never existed, after the same single indexed lookup. |
| Removed | Their member row is gone, so they are "in no venue" on the next request. | The in-transaction proof finds no row: `not_found`. |
| Viewer | `/app/venue` renders Totals. Every other console route is `notFound()`. | `not_allowed` for every action. A plan id is never confirmed to a viewer: the role check runs before any plan lookup. |
| Coordinator | Home, Plans, a plan, Give, Insights, Team (names and roles; no addresses, no invitations, no record), Account (the allowance and who the owners are). | Give, send, hand over, withdraw, change a date, correct an address. `not_allowed` for staff and account actions. |
| Owner | Everything. | Everything. |

**Standing and switches are not authorisation.** They are checked after the role and answer with their own reasons (`standing_closed`, `issuing_unavailable`, `switched_off`).

**More than one venue.** Not possible in v1 (D13). `acceptInvitation` checks for an existing membership of any organisation inside its transaction and refuses with `in_another_venue`. SQLite allows one writer at a time and the check runs inside a write transaction (Drizzle's top-level transaction on libSQL always begins as a write, per `prove-atomicity.md`), so two accepts cannot both pass it.

**The last owner.** Sections 5.8 and 5.9.

**HQ.** The signed service has no session and resolves the organisation from the signed `sponsorId`. It can never act as a member, and its record rows carry `actor_kind = 'hq'`.

**Membership never grants project membership.** No console module imports `workspaceMembers`, `pendingInvites`, `workspaces` or `workspaceSponsorships`; a structural test pins it (section 9). Accepting a venue invitation calls `getCurrentUser()`, which provisions the person's own personal workspace as it does for every new account, so the `/app` gate admits them (`src/server/app-access.ts:55-66`, as mapped). That workspace is theirs and has nothing to do with the venue.

---

## 5. Operations

### 5.0 The shape every console write shares

In the action file (`src/server/actions/venue-console.ts`):

1. `isDemoMode()` (`src/lib/access-mode.ts:82-85`) true: answer `preview`. This comes before any other boundary; `src/server/tasks-security-regression.test.mjs` checks that order for registered actions (`:148-158`, as mapped).
2. `resolveVenueConsoleGate().writesAllowed` (`src/lib/venue-console/flags.ts:46-51`) false: answer `switched_off`.
3. `actorUserId = await getCurrentUser()`.
4. Parse the form with pure functions. A bad field answers `invalid` with `field`.
5. Call the service. The service owns the transaction and the proof.
6. On success, `revalidatePath(VENUE_APP_PATH, "layout")` inside `try` (outside a request there is no cache to refresh, `wedding-guests.ts:62-66`), then `redirect(...)`. On refusal, return the state.

In a service:

- `withLockRetry(() => database.transaction(async tx => { ... }, { behavior: "immediate" }))`.
- First statement: the request-key lookup, where the operation has one. Then `proveVenueMember(tx, ...)`. Then the organisation row. Then policy. Then writes. Then the record row through `recordVenueEvent(tx, ...)`.
- A refusal inside the transaction is thrown as a private `VenueRefusalError(reason, detail)` and turned into a result by the service's outer `catch`, as `GuestListError` is (`src/server/wedding/guests.ts:145-149`, `wedding-guests.ts:68-71`).
- Anything else is logged with `opLog("error", "venue_console", "<fixed sentence>", { failureKind })`, where `failureKind` is the error's class name or, for `VenueIssuanceError`, its five-value `code` (`protocol.ts:28-30`). The raw error is never logged, wrapped as a `cause` or returned: a database error can carry the code as a bound value (`node_modules/drizzle-orm/errors.js:10-20`, as mapped). The answer is `unavailable`.
- No email, no network call and no code generation inside a transaction. Ids and codes are built once, before the retry loop.

### 5.1 Give one plan

Inputs: `requestKey`, `label`, `weddingDate?`, `delivery`, `recipientEmail?`.

Checks before the transaction, in order: preview; console switch; identity; `isRequestKey`; `normalisePlanLabel` (`model.ts:138-143`), else `invalid` on `label`; `weddingDateAllowed`, else `invalid` on `weddingDate`; delivery is `email` or `code`; for `email`, the address is trimmed, lower-cased and matched against `/^[^@\s]+@[^@\s]+\.[^@\s]+$/` (the rule at `settings.ts:520-521`, as mapped), else `invalid` on `recipientEmail`; `resolveIssuanceSwitch()` off: `issuing_unavailable`; delivery `email` with the transport not configured: `email_unavailable`, and no plan is made.

Built once, outside the retry: `now`; the session's organisation id from a pre-read; `planId`, `issuanceId`, `licenceCodeId` from `ids.ts`; `code = generateCompCode("VENUE")` (`comp-code.ts:55-76`; its output passes `parseIssuanceCommand`, 5000 of 5000 in `prove-critic-followups.md`); `requestHash`.

The transaction:

1. `SELECT id, request_hash, request_size FROM organisation_plans WHERE organisation_id = ? AND request_key = ? ORDER BY request_ordinal`. Rows exist with the same hash and size: return them as a replay and write nothing. Rows exist with a different hash or size: refuse `invalid`.
2. `proveVenueMember(tx, actorUserId, "plans.issue")`: `not_found` or `not_allowed`. If the organisation is not the one pre-read, refuse `unavailable` (the person changed venue mid-request; a retry is clean).
3. Read the organisation row.
4. `standingAllowsGiving`, else `standing_closed`.
5. `organisation.environment === issuance.environment` and `eligibilityOpen(window, now)`, else `issuing_unavailable`, with a fixed log line so the cause can be found.
6. Rate: count plans with `created_at > now - 3600000` through `idx_organisation_plans_org_created`; `rateDecision`, else `rate_limited` with `retryAt`.
7. Allowance: `readAllowanceUse(tx, organisation, now)`; `allowanceDecision(left, 1)`, else `limit_reached` with `left` and `limit`.
8. `executeVenueIssuanceOnce(tx, { operation: "issue", manifest, codes: [{ licenseCodeId, code }] }, issuance.environment, now)` with

   ```ts
   manifest = { version: 1, issuanceId, sponsorId, sponsorSlug, sponsorName: organisation.name, environment: issuance.environment, issuedAt: now,
     eligibility: { kind: organisation.eligibilityKind, reference: eligibilityReference(sponsorId, termsRevision), startsAt, endsAt },
     tier: "wedding", durationDays: 548, codes: [{ licenseCodeId, codeFingerprint: venueCodeFingerprint(code) }] }
   ```

   (`protocol.ts:9-21`, `:33`). The term is 548 days because that is what the protocol accepts; the wedding date is not in the manifest. The readback must show one code in state `available`, else throw.
9. Insert the plan row: `send_state = 'none'`, `request_ordinal = 0`, `request_size = 1`, `created_at = updated_at = now`.
10. `recordVenueEvent(tx, { kind: "plan_issued", actor: member, planId, payload: { delivery, batchSize: 1 }, at: now })`.
11. Return the plan id and `left - 1`.

After commit the generated code is discarded. For `email`, the action calls `sendPlanEmail(..., mode: "first")` (5.3); it does the same on a replay whose plan is still `send_state = 'none'`. The give has succeeded whatever the send does: a failed send shows on the plan as not delivered, with its next step.

Results: success redirects to `venuePlanPath(planId) + "?given=1"`. Refusals: `limit_reached`, `standing_closed`, `issuing_unavailable`, `email_unavailable`, and the common reasons. Cost: about eight statements in the store and eight of the console's own.

**Fallback if the store edit (3.6) is refused.** Keep `store.ts` byte-identical and hand the transaction to `executeVenueIssuance` through one typed adapter in `issue.ts` (`Object.assign(tx, { batch: (): never => { throw new Error("not available in a transaction"); } }) as VenueIssuanceDb`). The lock retry still wraps the outermost transaction and the request-key lookup is still the first statement. `prove-atomicity.md` ran both shapes.

### 5.2 Give a batch of up to 25

Inputs: `requestKey`, `labels` (one per line). Delivery is `code`; there are no dates and no addresses (D20).

Checks: as 5.1, and: no usable line is `invalid` on `labels` ("Add their names first."); more than `MAX_PLANS_PER_REQUEST` (`model.ts:130`) is `too_many` ("That is more than 25. Give them in two goes."); each line goes through `normalisePlanLabel`, and the first bad line is reported by its position.

The transaction is 5.1 with `asking = N`. The rate and allowance decisions use `N`: a batch larger than what is left is refused whole, with `left` ("You have 3 plans left this year, and this is 6."), and nothing is made. Steps 8 to 10 repeat for ordinals `0..N-1`, each with its own manifest and its own savepoint, each row with `request_size = N` and its own `plan_issued` row carrying `batchSize: N`. All `N` rows share `created_at = now`; the record view folds `plan_issued` rows with the same actor, time and a `batchSize` above 1 into one line.

Any failure in any ordinal rolls back the whole request. A retry returns the same `N` plans. Success redirects to `VENUE_APP_PATH + "/plans?given=" + N`.

Not verified: 25 savepoints in sequence inside one transaction (the spike nested once per unit), and how long about 200 statements take against a hosted database. The first test in package E measures the first; the rehearsal measures the second on a local file.

### 5.3 Send, or send again

Inputs: `planRef`. Mode `first` is called by 5.1 and by "correct the address"; mode `again` by the person.

1. Preview; console switch; identity; `isPlanRef`.
2. Transport not configured (`!emailConfigured || resend === null`, `email.ts:11-12`): `email_unavailable`. `sendEmail` is never called in that state, because it would answer `ok` (`email.ts:53`).
3. **Claim**, one immediate transaction: prove `plans.resend` (`plans.issue` for `first`); read the plan by id and organisation: none is `not_found`; `delivery = 'code'` is `not_emailed`; started is `already_started`; withdrawn is `already_withdrawn`; no address (removed) is `not_emailed`; for `again`, `resendAvailableAtMs` (`model.ts:121-128`) in the future is `cooldown` with `retryAt`; then

   ```sql
   UPDATE organisation_plans SET send_state='sending', send_attempt_id=?, send_claimed_at=?, updated_at=?
   WHERE id=? AND organisation_id=? AND delivery='email' AND start_observed_at IS NULL AND withdrawn_at IS NULL
     AND (send_state IN ('none','failed','unknown')
       OR (send_state='sent' AND last_sent_at <= ?)            -- now - RESEND_COOLDOWN_MS
       OR (send_state='sending' AND send_claimed_at <= ?))     -- now - SEND_CLAIM_STALE_MS
   RETURNING id, recipient_email, label
   ```

   Zero rows: someone else is sending it; answer `cooldown`.
4. Outside any transaction: `readPlanCapacityRef`, `readManifest(db, issuanceId)`, `readback(db, manifest, now)`. If the state is not `available`: settle back to the earlier state, mark the plan started if `claimed`, and answer `already_started` or `already_withdrawn`. Otherwise `readCode(db, manifest, manifest.codes[0])` (`canonical.ts:49-55`) and `redeemUrl = new URL("/redeem/" + encodeURIComponent(row.code), APP_ORIGIN).href`. The code and the link live in local variables only.
5. `transport.send({ to, subject, html: venuePlanEmailHtml({ venueName, label, redeemUrl }), text })`. The subject is "<Venue name> has given you a wedding plan" and never holds the code.
6. **Settle**, one immediate transaction, matching `send_attempt_id`: `sent` sets `send_state='sent'`, `last_sent_at=now`, `first_sent_at=coalesce(first_sent_at, now)`, clears the failure, and records `plan_sent` (first) or `plan_resent` (again); `refused` sets `failed`, `send_failed_at` and `send_failure='refused'` and records `plan_send_failed`; `unconfirmed` sets `unknown` and `send_failure='unconfirmed'` and records `plan_send_failed`. If the settle matches no row the attempt was overtaken and nothing is recorded.
7. Answer `ok` with `retryAt = lastSentAt + RESEND_COOLDOWN_MS` (`model.ts:113`), or `send_failed`.

The transport maps `ok && id && id !== "dev-no-resend"` to `sent`, `!ok` to `refused`, and anything else to `unconfirmed` (the rule at `settings.ts:646`, as mapped). `result.error` is never stored, logged or returned. "Sent" means accepted for sending; there is no bounce signal.

### 5.4 Reveal the link and the code

Inputs: `planRef`. This is the only operation whose answer contains a code.

1. Preview: answer with `reviewPlanHandover(planRef)` (`review-fixture.ts:184-187`), which holds invented codes. Console switch. Identity. `isPlanRef`.
2. One immediate transaction: prove `plans.handover`; rate (`plan_handover_read` rows in the last hour against `handoverReadsPerHour`): `rate_limited`; read the plan by id and organisation: `not_found`; withdrawn: `already_withdrawn`; observed started: `already_started`; `readManifest(tx, issuanceId)` and `readback(tx, manifest, now)`: `claimed` marks the plan started in this transaction and answers `already_started`; `withdrawn` answers `already_withdrawn`; otherwise `readCode`, then `recordVenueEvent(tx, { kind: "plan_handover_read", actor: member, planId, at: now })`.
3. Answer `{ code, link }`, the link built as in 5.3. No `revalidatePath`, no redirect.

The answer goes to the browser as the action's return value and nowhere else. It is not part of any view model, so the allowlist test never has to exempt a key. The code of a started plan is spent and is never shown again. The link is text to copy, never an anchor: a signed-in GET of `/redeem/<code>` redeems (`src/app/redeem/[code]/page.tsx:52-54`, as mapped), so a coordinator who followed it would take the couple's plan.

### 5.5 Withdraw

Inputs: `planRef`.

1. Preview; console switch; identity; `isPlanRef`; `resolveIssuanceSwitch()` off: `issuing_unavailable`.
2. `withLockRetry` around one immediate transaction: prove `plans.withdraw`; read the plan: `not_found`; already withdrawn: answer `ok` (a second press is not an error); observed started: `already_started`; `manifest = await readManifest(tx, issuanceId)`; then

   ```ts
   try {
     await executeVenueIssuanceOnce(tx, { operation: "withdraw", issuanceId, manifestHash: manifestHash(manifest), licenseCodeId }, issuance.environment, now);
   } catch (error) {
     if (error instanceof VenueIssuanceError && error.code === "already_claimed") {
       await markPlanStartedWith(tx, organisationId, plan, now);   // the couple got there first: record it and commit
       return refusal("already_started");
     }
     throw error;                                                   // everything else rolls the whole unit back
   }
   ```

   `already_claimed` is thrown before the store writes anything (`store.ts:44`, `:51`), so catching it and committing the observation leaves no partial store state. Then `UPDATE organisation_plans SET withdrawn_at=?, updated_at=? WHERE id=? AND organisation_id=? AND withdrawn_at IS NULL AND start_observed_at IS NULL RETURNING id` (one row or throw), and `recordVenueEvent(tx, { kind: "plan_withdrawn", actor: member, planId, at: now })`.
3. Answer the plan id and the new `left`. Success redirects to the plan page.

Standing does not block withdrawing: a cancelled venue can still take back a plan nobody started. A withdrawn plan made in the current allowance year stops counting, so `left` goes up by one. `manifestHash` (`protocol.ts:34`) is computed at use and never stored.

### 5.6 Reconcile started plans

`reconcileStartedPlans(database, organisationId, now)`. Called at the top of every console loader inside `try`/`catch` with a fixed log line, so a failure never breaks a page (precedent: `markVenueEntitlementReached`, `src/server/db/venue-welcome.ts:114-140`). It is a database write during a render, which the framework's guidance advises against (`node_modules/next/dist/docs/01-app/02-guides/data-security.md:567-569`); it sets no cookie and revalidates nothing, and it follows that existing precedent. It is the only writer of `started_on`, `start_observed_at` and `plan_redeemed`.

1. Read, outside a transaction, one statement for the whole venue:

   ```sql
   -- isolation-ok: issuer-owned capacity read. Joins this venue's own open plan rows to the grant made from each plan's code.
   -- Selects the plan id and the grant's start time only: never the code, the user or the project.
   SELECT p.id AS plan_id, MIN(e.started_at) AS started_at
   FROM organisation_plans p
   JOIN comp_codes c ON json_extract(c.notes, '$.venue_issuance.licenseCodeId') = p.licence_code_id
                    AND json_extract(c.notes, '$.venue_issuance.issuanceId') = p.issuance_id
   JOIN entitlements e ON e.source = 'comp' AND e.notes = 'comp:' || c.code
   WHERE p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL
   GROUP BY p.id
   ```

   The note shape is `canonicalVenueCodeNotes` (`canonical.ts:33-38`); the grant note is `comp:<code>` (the same predicate as `canonical.ts:63-64`). `entitlements.started_at` is whole seconds (`schema.ts:982-984`), so multiply by 1000.
2. Read, one statement: `SELECT key FROM meta WHERE key IN (...)` over `erasedConsumptionKey(issuanceId, licenceCodeId)` (`canonical.ts:14-15`) for the venue's open plans, in chunks of 100. A hit means the couple started and later erased their account.
3. If either read found something, one immediate transaction; for each plan found:

   ```sql
   UPDATE organisation_plans SET started_on = ?, start_observed_at = ?, updated_at = ?
   WHERE id = ? AND organisation_id = ? AND start_observed_at IS NULL AND withdrawn_at IS NULL
   RETURNING id
   ```

   with `started_on = startDayFromInstant(startedAtMs)` for step 1 and `NULL` for step 2. For each row returned, `recordVenueEvent(tx, { kind: "plan_redeemed", actor: system, planId, at: now })`. The partial unique index makes a second row for the same plan impossible.
4. Return the number of plans newly observed.

`markPlanStartedWith` is the same update for one plan inside a caller's transaction, used by 5.3, 5.4 and 5.5 when the store says `claimed`. The list trusts the join; every action on one plan asks the store itself through `readback` first. When the console switch is off nothing calls reconcile, and nothing is lost: the grant row is still there when the console comes back (a start whose account was erased in between is recorded with no day). Not verified by a run: that the join in step 1 agrees with `readback` on every fixture; `reconcile.test.ts` asserts exactly that.

### 5.7 Invite, cancel, accept

**Invite** (`inviteStaff`). Inputs: `email`, `role`. Preview; console switch; identity; address normalised as in 5.1 (`invalid` on `email`); role in `VENUE_ROLES` (`invalid` on `role`); transport not configured: `email_unavailable` (D28).
Transaction 1: prove `staff.manage`; the address already belongs to a member of this venue (join to `users.email`, `schema.ts:237`): `already_member`; rate against `invitationsPerDay`; a row exists for (organisation, address) with `expires_at > now` and `last_sent_at > now - RESEND_COOLDOWN_MS`: `already_invited` with `retryAt`; `secret = generateShareSecret()`; insert, or for an existing row update, with `token_hash = hashShareToken(secret)`, `expires_at = now + INVITATION_DAYS`, `origin = 'member'`, `invited_by_user_id = actor`.
Outside: send `venueStaffInviteEmailHtml` with `acceptUrl = new URL("/invite/" + VENUE_INVITE_PREFIX + secret, APP_ORIGIN).href`.
Transaction 2, only on a confirmed send: `UPDATE organisation_invitations SET last_sent_at = ? WHERE id = ? AND organisation_id = ? AND token_hash = ? AND expires_at > ? RETURNING id` and `recordVenueEvent({ kind: "staff_invited", actor: member, payload: { role } })`. An unconfirmed or refused send answers `send_failed`; the row stays and can be sent again at once.
The secret is never returned to the inviter and never logged. Sending again rotates the secret, so an older email's link stops working; the email says so.

**Cancel** (`cancelInvitation`). Inputs: `invitationRef`. One transaction: prove `staff.manage`; `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ? RETURNING role`; zero rows: `not_found`; record `staff_invitation_cancelled` with `{ role }`.

**Accept** (`acceptInvitation`). The page (`src/app/invite/[token]/page.tsx`) only previews; the POST consumes, as it does today (`:28-31`).

1. Preview mode: `preview`. Console switch off: `switched_off`.
2. The secret is the path token without the `org_` prefix. `isShareSecretShape` (`share-token.ts:82`) false: `not_found`. A malformed value is never hashed (`hashShareToken` throws on one, `share-token.ts:104-109`).
3. Identity: Clerk's current user and their verified primary address, lower-cased (the rule at `settings.ts:788-805`, as mapped). Signed out: the page links to `inviteAuthUrl("sign-in", "/invite/org_<secret>")` (`src/lib/auth/invite-intent.ts:8-12`); the path fits the existing pattern at `:4`. Then `userId = await getCurrentUser()`, which provisions the account.
4. One immediate transaction: read the invitation by `token_hash`: none is `not_found`; `expires_at <= now` is `expired`; the address differs from the verified address: `wrong_account`; the person is already a member of this organisation: delete the invitation and answer `already_member`; a member of any other: `in_another_venue`; `DELETE FROM organisation_invitations WHERE id = ? AND token_hash = ? AND expires_at > ? RETURNING id` (exactly one row or throw); insert the member row with the invitation's role; `recordVenueEvent({ kind: "staff_joined", actor: member(userId), subjectUserId: userId, payload: { role } })`.
5. `revalidatePath("/app", "layout")` (as `settings.ts:935`, as mapped), then redirect to `VENUE_APP_PATH`.

### 5.8 Change a role

Inputs: `memberRef`, `role`. One transaction: prove `staff.manage`; read every member of the organisation; the target is not among them: `not_found`; same role: answer `ok`; `wouldLeaveNoOwner(members, change)` (`model.ts:60-68`): `last_owner`; update the row; `recordVenueEvent({ kind: "staff_role_changed", actor: member, subjectUserId: target.userId, payload: { from, to } })`. An owner may make another owner, and may step down while another owner remains. The rule runs here, in the transaction, and deliberately not in a trigger (`model.ts:54-59`), so erasure is never blocked.

### 5.9 Remove a person

Inputs: `memberRef`. One transaction: prove `staff.manage`; read every member; the target is missing: `not_found`; `wouldLeaveNoOwner(members, removal)`: `last_owner`; delete the row; `recordVenueEvent({ kind: "staff_removed", actor: member, subjectUserId: target.userId, payload: { role } })`. Removing yourself is allowed unless you are the last owner; the answer carries `self: true` and the action redirects to `/app/home`. Their next request finds no member row.

### 5.10 The HQ calls through venue-directory

Transport: `POST /api/internal/venue-directory`, body at most 4,096 bytes, signed as in 3.8. The handler answers in this order: 503 when `VENUE_DIRECTORY_ENABLED !== "true"`, or the secret is under 32 characters, or it equals `VENUE_ISSUANCE_SECRET`, `SPONSOR_USAGE_SERVICE_SECRET` or another internal secret; 413 over the size; 401 on a bad signature, timestamp or epoch; 400 `invalid`; 404 `not_found`; 409 `conflict`. Every response carries `cache-control: no-store`. Raw errors and bodies are never logged (the rule at `src/server/venue-issuance/handler.ts:29`). The key sets are from `prove-studio-side.md`; an unknown key is refused.

**provision** `{ operation, environment, sponsor: { sponsorId, sponsorSlug, sponsorName }, terms: { revision, standing, eligibility: { kind, startsAt, endsAt }, allowance }, owner: { email } }`. `environment` must equal the service's. One transaction: an organisation exists for `sponsorId`: the same `provision_hash` returns the readback and writes nothing, a different one is 409; the slug belongs to another sponsor: 409; insert the organisation with `joined_on = calendarDateInTimeZone(new Date(now), VENUE_CONSOLE_TIME_ZONE)`; record `organisation_provisioned` (actor hq); `mintOwnerInvitationWith(tx, id, email, now)` with `origin = 'hq'`; record `staff_invited` with `{ role: "owner" }` (actor hq). After commit, when the transport is configured, send the invitation and settle `last_sent_at`. Provisioning is the approval; there is no self-serve sign-up.

**set_terms** `{ operation, environment, sponsorId, terms }`. One transaction: read the organisation: 404; a lower `revision`, or an equal one with different content: 409; equal and the same: readback, no write; greater: update standing, kind, window, allowance and revision; record `standing_changed` with `{ from, to }` when standing changed and `terms_changed` when the window or allowance changed (both actor hq). Nothing already given is touched: no plan row and no code is read or written.

**invite_owner** `{ operation, environment, sponsorId, owner: { email } }`. For a venue with no owner (the only owner was erased, or the first invitation expired). 409 when an owner exists. Mints or rotates the HQ invitation and sends it.

**read_organisation** `{ operation, environment, sponsorId, reader }` returns `{ version: 1, checkedAt, organisation: { sponsorId, sponsorSlug, sponsorName, environment, provisionedAt, terms: { revision, standing, eligibility, allowance }, allowanceYear: { startsAt, endsAt, counted, remaining }, members: { owners, coordinators, viewers }, firstOwnerInvitation: "none" | "pending" | "accepted" | "expired", morePlansAskedAt } }`. Counts of people, never who.

**read_plans** `{ operation, environment, sponsorId, cursor, reader }` returns `{ version: 1, checkedAt, sponsorId, plans: [{ licenceCodeId, issuanceId, issuedAt, state }], nextCursor, complete }`, 50 to a page, `state` from `readback` per plan (`available`, `claimed`, `withdrawn`, or `conflict` when the store throws for that plan). Never a code, a fingerprint, a manifest hash, a label, a date, an address, a user id, a project id or a start day.

`reader` is `"reconcile"` or `"operator"`. `reconcile` writes nothing.

### 5.11 The HQ support view event

When `reader` is `"operator"`, the read writes one row before it answers: `INSERT OR IGNORE` of `{ id: hqViewEventId(sponsorId, signedTimestamp), kind: "hq_view", actor_kind: "hq", payload: "{}" }`. The id is derived from the sponsor and the signed timestamp, so a replay inside the five-minute window is still one row. Owners see "Signal Studio looked at this venue's record" with the time. If the insert fails the read fails: a support view that cannot be recorded does not happen.

### 5.12 Smaller operations

- **Change the wedding date** (`setWeddingDate`): prove `plans.issue`; plan missing: `not_found`; withdrawn: `already_withdrawn`; update; record `plan_date_changed`. Allowed on a started plan because nothing depends on it.
- **Correct the address** (`correctAddress`): prove `plans.resend`; `not_found`, `not_emailed` (a `code` plan), `already_started`, `already_withdrawn`; update `recipient_email`, set `send_state='none'`, clear the failure and `recipient_removed_at`; record `plan_address_corrected`; then the action calls `sendPlanEmail(..., "first")`.
- **Ask for more plans** (`askForMorePlans`): prove `billing.manage`; `canAskForMore(latest more_plans_asked time, now)` false: `already_asked`; record `more_plans_asked`. It sends nothing. HQ sees `morePlansAskedAt` on its next read. The screen says "Asked on 14 April." and promises no reply.
- **Remove an address** (`removePlanAddressWith`): `UPDATE organisation_plans SET recipient_email = NULL, recipient_removed_at = ?, updated_at = ? WHERE id = ? AND organisation_id = ? AND recipient_email IS NOT NULL RETURNING id`; on a row, record `plan_address_removed` (actor system). `removeDuePlanAddresses` selects the plans whose `addressRemovalDueAt` has passed and calls it for each in one transaction.

---

## 6. What a venue receives

Everything a venue's browser receives is one of the types below, built by `src/lib/venue-console/views.ts` from row inputs, or the one `{ code, link }` answer of section 5.4. There is no other path.

### 6.1 The view models

```ts
export type VenueDay = string;        // "YYYY-MM-DD"
export type VenueInstant = string;    // ISO 8601, UTC
export type VenuePlace = "home" | "plans" | "insights" | "team" | "account" | "totals";
export type VenueField = "label" | "weddingDate" | "recipientEmail" | "labels" | "email" | "role";

export type VenueCommonReason = "preview" | "switched_off" | "not_found" | "not_allowed" | "invalid" | "rate_limited" | "unavailable";
export type VenueRefusal<R extends string = never> = Readonly<{
  ok: false; reason: R | VenueCommonReason; text: string;
  field?: VenueField; retryAt?: VenueInstant; left?: number; limit?: number;
}>;
export type VenueResult<T, R extends string = never> = Readonly<{ ok: true; value: T }> | VenueRefusal<R>;
export type VenueFormState<R extends string = never> = Readonly<{ refusal: VenueRefusal<R> | null; echo: Readonly<Record<string, string>> }>;

export type VenueAllowanceView = Readonly<{ limit: number; given: number; left: number; yearStart: VenueDay; renewsOn: VenueDay; moreAskedOn: VenueDay | null }>;
export type VenueShelfView = Readonly<{ made: number; given: number; started: number; waiting: number; ready: number; sent: number; notDelivered: number; withdrawn: number }>;

export type VenueConsoleFrame = Readonly<{
  now: VenueInstant; sample: boolean;
  venue: Readonly<{ name: string; slug: string; since: VenueDay }>;
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  places: readonly VenuePlace[];                       // a viewer gets ["totals"]
  standing: VenueStanding;                             // after standingShownTo
  issuing: Readonly<{ available: boolean; reason: null | "standing_closed" | "limit_reached" | "issuing_unavailable" | "switched_off" }>;
  email: Readonly<{ available: boolean }>;
  allowance: VenueAllowanceView | null;                // null for a viewer
  shelf: VenueShelfView | null;                        // null for a viewer
}>;

export type VenuePlanLine = Readonly<{
  id: string; label: string; weddingDate: VenueDay | null; delivery: "email" | "code";
  state: VenuePlanState;                               // ready | sent | send_failed | redeemed | withdrawn (model.ts:86)
  madeAt: VenueInstant; startedOn: VenueDay | null; withdrawnAt: VenueInstant | null;
  resendAvailableAt: VenueInstant | null;
  runsUntilAtLeast: VenueDay | null; daysLeftAtLeast: number | null;
  next: "fix_address" | "copy_link" | "send_again" | "none";
}>;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null; addressRemoved: boolean;
  sentAt: VenueInstant | null; failedAt: VenueInstant | null; failure: "refused" | "unconfirmed" | null;
  madeBy: string | null; withdrawnBy: string | null; batchSize: number;
  sharedTimeline: null;
  canWithdraw: boolean; canResend: boolean; canEditDate: boolean; canFixAddress: boolean; canHandOver: boolean;
}>;

export type VenueTotalsView = Readonly<{
  completeThrough: VenueDay; given: number;
  started: VenueTotal; waiting: VenueTotal; rateStarted: VenueRate;      // VenueTotal, VenueRate: model.ts:238-241
  typicalDaysToStart: VenueTotal; emailed: VenueRate; handedOver: VenueRate;
}>;
export type VenueUseView =
  | Readonly<{ available: false; reason: "not_counted" }>
  | Readonly<{ available: true; countedFrom: VenueDay; dayThreshold: number;
      week: ReadonlyArray<Readonly<{ day: VenueDay; planning: boolean }>>;
      weeks: ReadonlyArray<Readonly<{ start: VenueDay; couples: VenueTotal; partial: boolean }>> }>;
export type VenueInsightsView = Readonly<{ totals: VenueTotalsView; use: VenueUseView; addedDate: null }>;

export type VenueStaffLine = Readonly<{ memberRef: string; name: string; initials: string; role: VenueRole; email: string | null; joinedOn: VenueDay; isYou: boolean; isLastOwner: boolean; madeOwnerBy: string | null }>;
export type VenueInvitationLine = Readonly<{ invitationRef: string; email: string; role: VenueRole; sentOn: VenueDay | null; by: string | null; expiresOn: VenueDay; expired: boolean }>;
export type VenueRecordEntry = Readonly<{ at: VenueInstant; dayOnly: boolean; actor: string; kind: VenueEventKind; text: string; planRef: string | null }>;
export type VenueTeamView = Readonly<{ staff: readonly VenueStaffLine[]; invitations: readonly VenueInvitationLine[]; canManage: boolean; record: readonly VenueRecordEntry[] | null }>;
export type VenueAccountView = Readonly<{ standing: VenueStanding; since: VenueDay; allowance: VenueAllowanceView; owners: ReadonlyArray<Readonly<{ name: string }>>; canAsk: boolean }>;

export type VenuePage =
  | Readonly<{ place: "home"; frame: VenueConsoleFrame; waiting: readonly VenuePlanLine[]; recent: readonly VenuePlanLine[] }>
  | Readonly<{ place: "totals"; frame: VenueConsoleFrame; insights: VenueInsightsView }>
  | Readonly<{ place: "give"; frame: VenueConsoleFrame }>
  | Readonly<{ place: "plans"; frame: VenueConsoleFrame; register: Readonly<{ waiting: readonly VenuePlanLine[]; started: readonly VenuePlanLine[]; withdrawn: readonly VenuePlanLine[] }>; detail: VenuePlanDetail | null }>
  | Readonly<{ place: "insights"; frame: VenueConsoleFrame; insights: VenueInsightsView }>
  | Readonly<{ place: "team"; frame: VenueConsoleFrame; team: VenueTeamView }>
  | Readonly<{ place: "account"; frame: VenueConsoleFrame; account: VenueAccountView }>;
```

Differences from `prove-screen-contract.md`, each on purpose: `failure` is `refused` or `unconfirmed` (the server cannot tell an address refusal from another provider refusal without parsing the provider's text, which it never does); `daysLeftAtLeast` and `addressRemoved` and `batchSize` are added; an invitation line says whether it has expired; `VenueFormState` wraps the refusal so a form can show what was typed. No key in any type matches `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`); `views.test.ts` asserts that over `VENUE_VIEW_KEYS`.

### 6.2 Allowlists

`VENUE_VIEW_KEYS` lists the exact keys of each type. Every builder constructs its object key by key from named inputs (the way `toVenuePlanView` does today, `model.ts:194-211`); no builder spreads a row. `payload-allowlist.test.ts` (section 9) builds every page for every role from a database seeded with sentinel values and fails if a key is outside the list for its type, if a key matches the forbidden pattern, or if any sentinel value appears anywhere in the serialised page.

### 6.3 Where every per-couple field comes from

| Field | Source | Never from |
|---|---|---|
| `id` | `organisation_plans.id` | the licence code id, the issuance id |
| `label` | `organisation_plans.label`, typed by the venue | the couple's project name or account name |
| `weddingDate` | `organisation_plans.wedding_date`, typed by the venue | a date in the couple's plan |
| `delivery` | `organisation_plans.delivery` | |
| `recipientEmail` | `organisation_plans.recipient_email` through `addressShown`: `null` once the plan has started, and `null` after removal | `users.email` of the redeeming account |
| `addressRemoved` | `recipient_removed_at IS NOT NULL` | |
| `state` | `deriveVenuePlanState` (`model.ts:100-106`) over capacity (`withdrawn` when `withdrawn_at` is set, `claimed` when `start_observed_at` is set, else `available`) and `shownSend(row, now).send` | a live read of `comp_codes` in a list |
| `madeAt` | `organisation_plans.created_at` | |
| `sentAt` | `first_sent_at` | a provider delivery report (there is none) |
| `failedAt`, `failure` | `send_failed_at`, `send_failure` through `shownSend` | the provider's message |
| `resendAvailableAt` | `resendAvailableAtMs` (`model.ts:121-128`) over `last_sent_at` | |
| `startedOn` | `organisation_plans.started_on`, a UTC day written by reconcile from `entitlements.started_at` | the hour; `entitlements.expires_at`; any later activity |
| `runsUntilAtLeast`, `daysLeftAtLeast` | `runsUntilAtLeast(startedOn)`, `daysLeftAtLeast(...)` in the policy module; `null` when not started or when the start day is unknown | the couple's own wedding date, the real `expires_at`. The word is "at least"; the console never says "ended". |
| `withdrawnAt` | `organisation_plans.withdrawn_at` | the withdrawal receipt in `meta` |
| `madeBy`, `withdrawnBy` | the actor of the plan's `plan_issued` and `plan_withdrawn` record rows, joined to `users.name`; "A former member" when the actor is null; "Signal Studio" for `hq` | a user id |
| `batchSize` | `request_size` | |
| `sharedTimeline` | the constant `null` | anything |
| `next` | computed: `fix_address` when the state is `send_failed`; `send_again` when the state is `sent` and the cooldown has passed; `copy_link` when the state is `ready`; otherwise `none` | |
| `can*` | computed from state, role and switches | |

A started plan shows: its label, the venue's date, how it was given, the day it started, and "runs until at least". Nothing else exists to show.

### 6.4 Suppression, as code

```ts
// model.ts (existing, :235-263, with the numerator rule added in 3.2)
export const WITHHOLD_BEHAVIOUR_UNDER = 3;
export const WITHHOLD_RATE_UNDER = 5;
behaviourTotal(count)             // withheld when count < 3
venueRate(numerator, denominator) // withheld when denominator < 5 or numerator < 3

// views.ts buildTotals
const live = plans.filter(p => p.withdrawnAt === null);           // the base of every rate: plans not withdrawn, all time
const startedCount = live.filter(p => p.startObservedAt !== null).length;
const started = behaviourTotal(startedCount);
const waiting = started.withheld ? WITHHELD : behaviourTotal(live.length - startedCount);   // a pair: one would give the other away
const rateStarted = venueRate(startedCount, live.length);
const days = live.filter(p => p.startedOn !== null).map(p => calendarDaysBetween(irishDay(p.createdAt), p.startedOn));
const typicalDaysToStart = days.length < MEDIAN_FLOOR ? WITHHELD : shown(median(days));
const emailed = venueRate(startedAmong("email"), countOf("email"));
const handedOver = venueRate(startedAmong("code"), countOf("code"));
// the two delivery figures are a pair: if either is withheld, both are

// views.ts buildUse
// a day is "planning" when couples >= USE_DAY_THRESHOLD; the count itself is never sent
// a week's figure goes through behaviourTotal; only closed Irish days are included; at most USE_WINDOW_DAYS back
```

Suppression is applied the same way for every role. An owner or coordinator can also see each plan's state, which the privacy boundary allows; the `shelf` gives them exact counts of rows they can already list, and is `null` for a viewer. A viewer therefore receives only `given` (the venue's own action) and suppressed figures.

`readUseMarks` runs the query in `prove-use-source.md` section 3 (events to grants to codes to `organisation_plans`, respecting `user_preferences.sponsor_measurement_enabled`). It returns `null`, and the view says `not_counted`, when capture is off (`SPONSOR_USAGE_EVENTS` is not `1`, `src/server/sponsored-use/capture.ts:40-76`, as mapped) or when `USE_MARKS` is `"off"`. The query needs the unique index on `licence_code_id` that 0048 creates.

### 6.5 The activity record

Owners only (`record.view`, `model.ts:42-48`). `readEventRows` reads the newest 200 rows for the organisation and joins actor and subject to `users.name` and the plan to its label. `buildRecord` turns each row into one entry:

- `actor`: the member's name; "A former member" when `actor_kind = 'member'` and the actor is null; "Signal Studio" for `hq`; "Signal Studio" with no person for `system`.
- `text`: one sentence per kind from `words.ts`, for example "gave a plan to Aoife and Cian", "gave 6 plans", "sent it again", "showed the link and code", "withdrew the plan", "invited a coordinator", "made Tomás an owner", "asked for more plans", "Signal Studio looked at this venue's record". Labels and staff names are joined in at read time; none is stored in the row.
- `plan_redeemed` entries have `dayOnly: true`, show and sort by the plan's `started_on` (or the observation day when the start day is unknown), and never show an hour.
- `plan_issued` rows from one batch fold into one entry.
- `planRef` lets the entry link to the plan.

What a row can hold is fixed by `safeVenueEventPayload` (`model.ts:309-319`): `delivery` and `batchSize`, `role`, or `from` and `to`. `events.test.ts` writes every kind and asserts that no address, code, fingerprint, label or id is in any payload.

### 6.6 Export

None in v1 (D24). If one is added, it must be a function that maps `VenuePlanLine[]` to rows and is added to `payload-allowlist.test.ts`; that sentence is a comment at the top of `views.ts`.

---

## 7. Routes and actions

### 7.1 The journeys, and what serves each one

| Journey | Route (lab state) | Loader | Action | Review mode |
|---|---|---|---|---|
| A coordinator gives a plan by email | `/app/venue/give` (`give`), then `/app/venue/plans/<ref>?given=1` (`given`) | `loadVenueGive`, `loadVenuePlan` | `givePlanAction`, then `sendPlanEmail` | `?state=resting` |
| Hands one over as a link and a code | same, with delivery `code`; the plan page shows the reveal control | `loadVenuePlan` | `givePlanAction`, `readHandoverAction` | `reviewPlanHandover` |
| Gives a batch | `/app/venue/give?many=1`, then `/app/venue/plans?given=N` | `loadVenueGive`, `loadVenuePlans` | `givePlansAction` | `?state=resting` |
| Sees who has not started | `/app/venue` (`home`) and `/app/venue/plans` (`plans`): waiting above started, send failures first | `loadVenueHome`, `loadVenuePlans` | none | `?state=resting` |
| Sends again | `/app/venue/plans/<ref>` (`plan`) | `loadVenuePlan` | `sendAgainAction`, `correctAddressAction` | plan `p-24` of the fixture |
| Withdraws | `/app/venue/plans/<ref>` (`plan`) | `loadVenuePlan` | `withdrawPlanAction` | same |
| A started plan | `/app/venue/plans/<ref>` (`started`) | `loadVenuePlan` | `setWeddingDateAction` only | plan `p-07` |
| An owner invites another owner | `/app/venue/team` (`team`), then `/invite/org_<secret>` | `loadVenueTeam`, `previewInvitation` | `inviteStaffAction`, `acceptVenueInvitationAction`, `changeStaffRoleAction`, `removeStaffAction`, `cancelInvitationAction` | `?state=owner`; `/invite/org_review-valid` |
| A viewer sees totals only | `/app/venue` (`viewer`) | `loadVenueHome` returns `place: "totals"` | none | `?state=viewer` |
| A venue whose payment is due | every route (`due`): a notice for owners, giving still open | any | all still work | `?state=payment-due` |
| A cancelled venue | every route (`cancelled`): giving closed, everything given still works | any | give refused `standing_closed`; the rest work | `?state=cancelled` |
| Issuance switched off | every route (`unavailable`) | any | give and withdraw refused `issuing_unavailable` | `?state=issuing-unavailable` |
| Email not set up | `/app/venue/give` (`noemail`): only link and code offered | `loadVenueGive` | email delivery refused `email_unavailable` | `?state=email-unavailable` |
| A brand-new venue | `/app/venue` (`first`): no plans, the counter and the shelf of 80 | `loadVenueHome` | `givePlanAction` | `?state=first-run` |
| Insights | `/app/venue/insights` (`insights`) | `loadVenueInsights` | none | `?state=resting`, `?state=use-not-counted` |
| Account and more plans | `/app/venue/account` (`account`) | `loadVenueAccount` | `askForMorePlansAction` | `?state=owner`, `?state=limit-reached` |
| Loading | `loading.tsx` (`loading`) | none | none | `?state=loading` renders the same component |
| An operator provisions a venue from HQ | `POST /api/internal/venue-directory` `provision`, then the owner's `/invite/org_<secret>` | none | `executeVenueDirectory` | not a screen in the App |
| The operator looks in on it | `read_organisation` and `read_plans` with `reader: "operator"`; owners see the `hq_view` entry on `/app/venue/team` | `loadVenueTeam` | section 5.11 | the fixture carries one `hq_view` entry |

All sixteen lab states (`LAB/lock.md:204-206`) are in the table. States the server can produce that the lab did not draw, each with a review state so it can be designed: a plan whose first send failed (fixture plan in `send_failed`), the limit reached (`limit-reached`), use not counted (`use-not-counted`), an expired invitation (one in the fixture's team), a coordinator's narrower Team and Account (`coordinator`).

### 7.2 The route tree

```
src/app/app/venue/
  page.tsx                    Home; Totals for a viewer
  loading.tsx                 the console's own skeleton
  error.tsx                   client boundary
  not-found.tsx               "This page isn't available."
  give/page.tsx               the counter; ?many=1 shows the batch form
  plans/page.tsx              the register
  plans/[planRef]/page.tsx    the register with one plan open beside it; the plan alone on a phone
  insights/page.tsx
  team/page.tsx
  account/page.tsx
src/app/invite/[token]/
  page.tsx                    (edit) hands tokens that start with "org_" to the venue preview
  venue-invitation.tsx        (new) server component: preview and the accept form
src/app/api/internal/venue-directory/route.ts
```

There is no `layout.tsx` in the venue segment. A layout that reads request-time data blocks navigation and its `loading` fallback is not shown, and a layout does not render again on navigation (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md:88-93`, `layout.md:178-180`, as mapped), so the frame would go stale after a plan is given. Each page loads its own `VenuePage` and renders one shared server component, `VenueFrame`, around its content. The `/app` layout is not edited: it must stay one tree for every route (`src/app/app/layout.tsx:92-110`, as mapped).

The pages are Server Components. The interactive parts are forms that post to Server Actions and work without client code. Two small client pieces are expected: the reveal control (it must hold the code in memory only and copy it) and whatever the counter needs to show the names as they are typed. The client budget has about 2.5 KB left across the whole app (`prove-critic-followups.md`), so the screens are built server-first and any client piece is measured with `pnpm perf:budgets` before it is kept.

### 7.3 A page, exactly

```tsx
// src/app/app/venue/plans/[planRef]/page.tsx
import { notFound } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";
import { resolveVenueConsoleGate } from "@/lib/venue-console/flags";
import { isPlanRef } from "@/lib/venue-console/ids";
import { loadVenuePlan } from "@/server/venue-console/loaders";
import { VenueFrame } from "@/components/app/venue/venue-frame";
import { VenueRegister } from "@/components/app/venue/venue-register";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plans · Signal Studio" };

export default async function VenuePlanPage({ params, searchParams }: {
  params: Promise<{ planRef: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!resolveVenueConsoleGate().entryVisible) notFound();     // before any await that may suspend
  await requireAppAccessTasks();
  const { planRef } = await params;
  const query = (await searchParams) ?? {};
  if (!isPlanRef(planRef)) notFound();
  const page = await loadVenuePlan(planRef, query.state);
  if (!page || page.place !== "plans" || !page.detail) notFound();
  return (
    <VenueFrame frame={page.frame} place="plans">
      <VenueRegister register={page.register} detail={page.detail} given={query.given === "1"} />
    </VenueFrame>
  );
}
```

Grounds, from this version's own documentation and the repository's practice: `params` and `searchParams` are Promises and must be awaited (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md:36-71`, as mapped; practised at `src/app/app/wedding/guests/page.tsx:23-27`, as mapped); `export const dynamic = "force-dynamic"` is valid because `cacheComponents` is not set in `next.config.ts`; every `/app` page calls `requireAppAccessTasks()` and none may call `requireAppAccess()` (`src/server/app-gate-parity.test.mjs:40-45`, as mapped); the page supplies its own `<main id="app-main-content" tabIndex={-1}>` inside `VenueFrame`, because the shell does not for this path (`src/components/app/product-workspace-shell.tsx:8-18`, `:40-42`, as mapped). With a `loading.tsx` in the segment, a `notFound()` after streaming has begun is served with status 200 and the not-found interface (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md:13`); the switch check is first so that case is as rare as it can be, and nothing in the signed-in area is indexed anyway.

Each loader begins:

```ts
export async function loadVenuePlan(planRef: string, review?: string | string[]): Promise<VenuePage | null> {
  if (isDemoMode()) return reviewPage("plans", reviewStateFrom(review), planRef);   // no database, no session
  const session = await resolveVenueSession();
  if (!session) return null;
  if (!venueRoleCan(session.role, "plans.view")) return null;
  try { await reconcileStartedPlans(db, session.organisationId); } catch { opLog("warn", "venue_console", "Start check skipped", {}); }
  ...
}
```

`review` is read only inside the `isDemoMode()` branch; in any other mode the `state` query key is ignored.

### 7.4 Actions: `src/server/actions/venue-console.ts`

`"use server"` at the top; `import "server-only"` as well (both are allowed together, `node_modules/next/dist/docs/01-app/02-guides/data-security.md:437`). Each export follows 5.0.

```ts
export async function givePlanAction(prev: VenueFormState<GiveReason>, form: FormData): Promise<VenueFormState<GiveReason>>;
export async function givePlansAction(prev: VenueFormState<GiveReason>, form: FormData): Promise<VenueFormState<GiveReason>>;
export async function sendAgainAction(prev: VenueFormState<SendReason>, form: FormData): Promise<VenueFormState<SendReason>>;
export async function correctAddressAction(prev: VenueFormState<SendReason>, form: FormData): Promise<VenueFormState<SendReason>>;
export async function setWeddingDateAction(prev: VenueFormState<"already_withdrawn">, form: FormData): Promise<VenueFormState<"already_withdrawn">>;
export async function withdrawPlanAction(prev: VenueFormState<"already_started" | "issuing_unavailable">, form: FormData): Promise<VenueFormState<"already_started" | "issuing_unavailable">>;
export async function readHandoverAction(prev: HandoverState, form: FormData): Promise<HandoverState>;
  // HandoverState = { shown: null; refusal: VenueRefusal<"already_started" | "already_withdrawn"> | null } | { shown: { code: string; link: string }; refusal: null }
export async function inviteStaffAction(prev: VenueFormState<InviteReason>, form: FormData): Promise<VenueFormState<InviteReason>>;
export async function cancelInvitationAction(prev: VenueFormState, form: FormData): Promise<VenueFormState>;
export async function changeStaffRoleAction(prev: VenueFormState<"last_owner">, form: FormData): Promise<VenueFormState<"last_owner">>;
export async function removeStaffAction(prev: VenueFormState<"last_owner">, form: FormData): Promise<VenueFormState<"last_owner">>;
export async function askForMorePlansAction(prev: VenueFormState<"already_asked">, form: FormData): Promise<VenueFormState<"already_asked">>;
export async function acceptVenueInvitationAction(prev: VenueFormState<AcceptReason>, form: FormData): Promise<VenueFormState<AcceptReason>>;
```

Why Server Actions and not route handlers:

- They run as a POST against the page, with the same session, and the framework dispatches them one at a time per client (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md:26-28`), which removes a class of double-submit races before the request key has to.
- A form whose `action` is a Server Action works before any client code loads, so the screens can be server-first.
- A success can revalidate and redirect in one round trip; revalidation must come before `redirect`, which throws (`server-actions.md:72`).
- Every action is a public endpoint that anyone can POST to (`server-actions.md:78`), so each one checks the switch, the session, the role and the tenant itself and never trusts that its form was rendered (`data-security.md:291`, `:368`). No action takes a venue id.

Why this signature: `(previousState, formData)` is what a form needs to show a refusal next to the field and keep what was typed (`echo`), with or without client code. A success never returns: it redirects, so a refresh cannot post twice. The request key is a hidden field minted when the form is rendered (`crypto.randomUUID()` without the dashes is 32 characters and passes `isRequestKey`); a re-rendered form after a refusal keeps the same key from `echo`, and a new visit gets a new one.

What may appear in a redirect URL: the plan reference (an opaque id, not a code), `given=1` or `given=N`. Nothing else. No label, no address, no reason text, no secret.

`readHandoverAction` is the exception to "success redirects": it returns the code and link to the one client control that asked, which keeps them in memory, shows them as text, and copies them on request. On the page reached straight after giving a plan to hand over (`?given=1`, delivery `code`), that control asks once on arrival, because the coordinator asked for a link and a code a moment earlier; everywhere else it asks when pressed. Each ask is recorded.

The one route handler is `src/app/api/internal/venue-directory/route.ts`: a signed service call from another system has no session and no page, which is what a route handler is for. The proxy already treats `/api/internal/(.*)` as public (`src/proxy.ts:155-189`, as mapped); the signature is the gate.

### 7.5 Loading, error and not found

- `loading.tsx`: a Server Component with no props that renders the frame's outline and static blocks, `aria-busy="true"` and a status line "Loading your venue". It makes no claim about role or counts. Without it the segment would inherit the Tasks wordmark loader (`src/app/app/loading.tsx`, as mapped).
- `error.tsx`: `"use client"`; props `{ error, retry, reset }` with both callbacks optional, calling `(retry ?? reset)?.()` as the repository does (`src/app/app/wedding/guests/error.tsx:12-20`, `:34`, as mapped); `retry` is the current name (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md:117-121`, as mapped). Copy: "Your venue didn't load. Nothing was changed. Try again in a moment.", the reference when `error.digest` is present, and "Try again". It renders its own `<main id="app-main-content">` and its own small stylesheet.
- `not-found.tsx`: "This page isn't available." and a link to `/app/home`. It is the same for the switch being off, a person in no venue, a viewer on a plan route and another venue's plan id, so none of those can be told apart.

Each of the seven `page.tsx` files and the three special files needs an entry in `experience/registry.json` (ids `tasks.page.app-venue`, `tasks.page.app-venue-give`, `tasks.page.app-venue-plans`, `tasks.page.app-venue-plans-by-planRef`, `tasks.page.app-venue-insights`, `tasks.page.app-venue-team`, `tasks.page.app-venue-account`, `tasks.state.app-venue-loading`, `tasks.state.app-venue-error`, `tasks.state.app-venue-not-found`), tier `core`, status `preview`, with a `materialityHash` refreshed after every edit (`scripts/experience/validate.mjs:21-26`, `:233-278`, `:336-358`, as mapped). Not verified: the exact slug the validator derives for `[planRef]`; run `pnpm experience:validate` and use the id it reports.

### 7.6 The switches, and exactly what each one gates

| Switch | Read by | Off means | Never touches |
|---|---|---|---|
| `VENUE_CONSOLE_ENABLED` (`src/lib/venue-console/flags.ts:21`, default on outside production builds, `:35-39`) | `resolveVenueConsoleGate()` in every console page (`entryVisible`), every action in `actions/venue-console.ts` including accepting a venue invitation (`writesAllowed`), `hasVenueEntry()` for the sidebar row, the palette and the launcher | Pages are not found, the entry is not rendered, every write answers `switched_off`. The venue invitation page says invitations are not open yet. | Redemption, `/redeem`, the signed issuance route, the HQ service, account erasure and export. A code already given still redeems. |
| `VENUE_ISSUANCE_ENABLED` and `VENUE_ISSUANCE_ENVIRONMENT` (as `route.ts:9-14`) | `resolveIssuanceSwitch()` in `givePlansAction`, `givePlanAction`, `withdrawPlanAction` and the frame (`issuing.available`) | Giving and withdrawing answer `issuing_unavailable`; the frame says so before anyone presses. Reading, sending again, revealing, staff and account all work. | Redemption. The console never reads `VENUE_ISSUANCE_SECRET` or `VENUE_ISSUANCE_KEY_EPOCH`. |
| `VENUE_DIRECTORY_ENABLED`, `VENUE_DIRECTORY_SECRET`, `VENUE_DIRECTORY_KEY_EPOCH` | the HQ route only | 503. Off by default everywhere, development included. | The console and redemption. |
| Email configured (`emailConfigured`, `resend`, `email.ts:11-12`) | the frame (`email.available`), `sendPlanEmail`, `inviteStaff`, `provision` | Email delivery is not offered; a plan can still be handed over by link and code; staff invitations are refused with a plain sentence. | Giving by code. |
| Sponsored-use capture (`SPONSOR_USAGE_EVENTS`) | `readUseMarks` | Use says "not counted yet". | Everything else. |

`flags.test.ts:47-66` already fails if any redemption or issuance source mentions the console switch or imports from `venue-console`. Package L adds `src/app/redeem/[code]/page.tsx`, `src/server/account-erasure.ts` and `src/server/projects/project-deletion-rows.ts` to that scan list.

Three things follow from the default (`NODE_ENV !== "production"`): a production-mode build, including the Playwright matrix and hosted previews, has the console off unless the variable is set (`experience/playwright.config.ts:67-79` sets none, as mapped); the fixture runner in section 9 does not go through the switch; and production stays off until someone sets the variable there, which is not authorised.

### 7.7 Review mode: every screen without a database

- `isDemoMode()` is true for demo and review and can never be true on a production deployment (`src/lib/access-mode.ts:52-59`, `:71-85`, as mapped). In that mode the `/app` layout skips Clerk, the proxy lets `/app/*` through and the access gate returns early (`src/app/app/layout.tsx:157`, `src/proxy.ts:201`, `src/server/app-access.ts:39`, as mapped).
- Every loader returns `reviewPage(place, state, planRef)` first: `reviewRows(state)` passed through the same builders the real path uses. No session and no query is reached. This is the practised pattern (`src/server/wedding/guests.ts:56-59`).
- `?state=` selects a `ReviewState`; unknown values fall back to `resting`. Plan pages use the fixture's plan ids.
- Every action answers `preview` first, with "This is a sample venue, so nothing is saved." `readHandoverAction` answers with the fixture's invented codes so the reveal control can be reviewed.
- `/invite/org_review-valid`, `org_review-expired` and `org_review-wrong-account` preview the venue invitation in review mode, beside the existing `review-valid` tokens (`src/app/invite/[token]/page.tsx:41-54`).
- `review-fixture.test.ts` builds every page for every review state and every role and runs the allowlist check over each, so the fixture can never show a field the real path could not.

### 7.8 The way in

- `hasVenueEntry()` is computed on the server beside `canShowMessages` in `src/components/app/conversation-navigation-runtime.tsx:16-27` (true in review mode; otherwise the switch and one membership read, false on any error) and passed to `AppSidebar` as a new prop (`src/components/shell/app-sidebar.tsx:183-198`, as mapped).
- `src/components/shell/shell-nav.ts` gains `VENUE_DESTINATIONS` (one destination, id `venue`, href `VENUE_APP_PATH`, owning `/app/venue`, reusing an existing icon name so the fifteen-icon contract is untouched), merged into `ALL` (`shell-nav.ts:212`) the way `WEDDING_DESTINATIONS` is (`:202-206`), so the breadcrumb and the active row work. The sidebar renders the row only when the prop is true.
- The palette list (`src/components/app/suite-command-root.tsx:37`, as mapped) and the launcher catalogue get the same conditional entry.
- The five places inside the console (Home, Plans, Insights, Team, Account) are links inside `VenueFrame`, not shell destinations.
- Not decided, and left alone: the top bar's create button says "New task" on venue pages (`src/lib/shell-create.ts:21-25`, as mapped). Changing it is a shell decision with its own pinned tests.

---

## 8. Erasure and export changes

All in work package J. `prove-erasure-scope.md` is the source; the only addition is the fourth statement, for `subject_user_id`.

### 8.1 Account erasure: `src/server/account-erasure.ts`

Edit point: the final atomic `database.batch([...])` in `eraseAccountData`, which starts at `:1031`; add four statements beside the `workspaceMembers` delete at `:1071-1073`, before `database.delete(users)` at `:1075`. Add `organisationEvents`, `organisationInvitations`, `organisationMembers` to the schema import at the top of the file (`:5-37`, as mapped).

```ts
database.update(organisationEvents).set({ actorUserId: null }).where(eq(organisationEvents.actorUserId, userId)),
database.update(organisationEvents).set({ subjectUserId: null }).where(eq(organisationEvents.subjectUserId, userId)),
database.update(organisationInvitations).set({ invitedByUserId: null }).where(eq(organisationInvitations.invitedByUserId, userId)),
database.delete(organisationMembers).where(eq(organisationMembers.userId, userId)),
```

Rules:

- The four statements are not behind the console switch. Erasure works whether or not the console is on.
- No record row is inserted by erasure. The person's past entries read "A former member".
- An invitation the erased person sent stays valid, with no inviter shown.
- An invitation addressed to the erased person's email is not touched by a user id (there is none on it). It expires in seven days. If the erasure code has the address in hand at this point, add `database.delete(organisationInvitations).where(eq(organisationInvitations.email, <lower-cased address>))`; not verified whether it does, so this is a note for the package owner, not a requirement.
- If the erased person was the only owner, the venue has no owner. Coordinators keep working. HQ sends a new owner invitation with `invite_owner`. There is no automatic promotion and no trigger.
- A couple's erasure, and a project's deletion, change nothing in the five tables: no column refers to a couple's account or project. The plan stays "started" with its day; if the console had not yet seen the start, reconcile later records it with no day (section 5.6). `src/server/projects/project-deletion-rows.ts` is not edited.
- The file is hash-pinned (`experience/critical-fixtures.json:3247`, as mapped).

### 8.2 The typed address

`removePlanAddressWith` and `removeDuePlanAddresses` (sections 3.7 and 5.12) are the removal functions, with `retention.test.ts`. Nothing schedules them, because the period is not decided. A plan's label has no removal rule at all; that is an open founder item (section 12).

### 8.3 Account export: `src/server/account-export.ts`

Edit point: `exportAccountData` (`:211`), a new key `venueStaff` inside `footprintElsewhere`, read in the `Promise.all` at `:337-425` and returned in the object at `:471-488` (as mapped).

```ts
venueStaff: {
  memberships:     [{ organisationName, role, joinedAt }],          // organisation_members joined to organisations, where user_id = userId
  invitationsSent: [{ organisationName, role, sentAt, expiresAt }], // organisation_invitations where invited_by_user_id = userId; no address
  recordEntries:   [{ organisationName, kind, at }],                // organisation_events where actor_user_id = userId
}
```

Each read is an explicit projection. The export is the subject's own footprint: it holds no plan label, no couple's address, no invited address, no other staff member, and no organisation id (the name is enough and an id is a raw identifier). The local variable stays named `userId` so the tenant gate sees the scope. `account-export.test.ts` gains an exact-key case and a sentinel case, and runs `VENUE_FORBIDDEN_KEY_PATTERN` over this section only.

### 8.4 The tenant gate: `src/server/tenant-scope-rules.mjs`

Three edits:

1. `STRONG_SCOPE_TOKENS` (`:89-120`): add `"organisationId"`, `"organisation_id"`.
2. A fourth surface after the timeline entry (which ends at `:256`):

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

3. `classifyRead` (`:354`): `for (const token of surface.weakTokens ?? WEAK_SCOPE_TOKENS) {`, so a read of these tables cannot pass on a weak token.

Reads that are scoped by something other than `organisation_id` carry an `isolation-ok:` comment that says why: the session lookup by `user_id`, the invitation lookup by `token_hash`, the organisation lookup by `sponsor_id` in the HQ service, the erasure statements, and the reconcile join. The file is hash-pinned.

---

## 9. Tests

Harness facts every server test below relies on: `freshFileDb()` (`src/server/db/memory-test-db.ts:75`) gives a disposable file database with migrations from 0014 onward applied, and is required for anything that opens a transaction (`freshMemoryDb`, `:27`, loses the database on a transaction, per `audit-tests.md` 6.7); foreign keys are off in tests unless a case turns them on; a second connection needs `PRAGMA journal_mode=WAL`; a forced failure is a test-only trigger that raises on insert. One file runs with `node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>` from the App worktree. Never run the whole `pnpm test` on this machine.

A test that is not registered does not run. Registration is section 9.9.

### 9.1 Pure rules (package B)

`src/lib/venue-console/policy.test.ts`
- allowance year: joined 1 March renews 1 March; joined 29 February renews 28 February in a year without one
- a plan made on the last Irish day of the year counts in that year; one made a minute after Irish midnight counts in the next
- a plan withdrawn before it started does not count; a started plan counts; a plan made last year never counts this year
- `allowanceDecision` refuses a batch larger than what is left and reports what is left
- `payment_due` allows giving; `cancelled` does not; `payment_due` is shown as `active` to a coordinator and a viewer
- `eligibilityOpen` matches the protocol at both edges (`startsAt` inclusive, `endsAt` exclusive)
- `eligibilityReference` passes the protocol's reference pattern for a 96-character sponsor id
- `startDayFromInstant` is the UTC day; `runsUntilAtLeast` adds 548 days; over 10,000 random instants the result is never after the day of `started_at + 548 days` in `Europe/Dublin`
- `daysLeftAtLeast` never goes below zero
- `shownSend`: fresh `sending` is not sent and settling; stale `sending` and `unknown` are failed with `unconfirmed`; `failed` keeps `refused`
- each default is pinned by name, so a founder answer shows as one changed case

`src/lib/venue-console/views.test.ts`
- every builder returns exactly the keys in `VENUE_VIEW_KEYS` for its type
- no key in `VENUE_VIEW_KEYS` matches `VENUE_FORBIDDEN_KEY_PATTERN`
- a viewer's frame has `places: ["totals"]`, `allowance: null`, `shelf: null`
- `recipientEmail` is `null` on a started plan and on a plan whose address was removed
- `sharedTimeline` is `null` for every input
- **suppression**: started under 3 is withheld and so is waiting; a rate with a base under 5 is withheld; a rate with a numerator under 3 is withheld; the two delivery figures are withheld together; typical days needs five started plans; a day with two couples is not "planning" and the number two appears nowhere in the view; a week with two couples is withheld
- register order: send failed first, then the soonest wedding, then no date, then newest
- a `plan_redeemed` entry has `dayOnly: true` and no hour; a batch folds into one entry; an entry with no actor reads "A former member"
- no sentence produced for any state contains "three months", "ended", an exclamation mark or an em dash

`src/lib/venue-console/ids.test.ts`: ids are stable for the same inputs and differ by ordinal, key and organisation; each matches the protocol's patterns (`protocol.ts:51-52`); `requestBodyHash` ignores key order and changes with any field.

`src/lib/venue-console/words.test.ts`: every refusal reason has a sentence; no sentence uses a word on the first-contact lists.

`src/lib/venue-console/model.test.ts` (edit): the eight new kinds and their payload keys; `staff.view` for owner and coordinator only; the numerator rule in `venueRate`; `safeVenueEventPayload` drops an address, a code-shaped string and any key not listed.

`src/lib/venue-console/review-fixture.test.ts` (edit): every review state builds every page for every role; every page passes the allowlist; the allowance is 80; no `plan_redeemed` entry has an hour; every code in `REVIEW_CODES` is invented and no real venue name appears.

### 9.2 The store seam (package C)

`src/server/venue-issuance/store.test.ts` (edit, existing cases unchanged)
- `executeVenueIssuanceOnce` on a database gives the same readback as `executeVenueIssuance`
- inside an outer transaction it commits with the outer transaction and rolls back with it: after a throw in the outer transaction there is no code and no manifest
- **atomic rollback**: a conflict inside it leaves the outer transaction usable only for rollback; nothing of the attempt remains
- the source of `store.ts` does not contain "venue-console"

### 9.3 Console services (packages D, E, F, G, H)

`session.test.ts` (**roles**, removed person)
- no member row: no session; one row: that venue and role; two rows: no session
- `proveVenueMember` answers `not_allowed` for each action a role lacks, for all three roles against all ten actions
- a member deleted between two calls has no session on the second

`events.test.ts`
- every kind writes a row whose payload has only the allowed keys
- a payload carrying an address, a code or a label is stored as `{}`
- an `hq` or `system` row with an actor id is refused by the database
- two `plan_redeemed` rows for one plan: the second is refused

`issue.test.ts` (**idempotent retry**, **atomic rollback**, standing, allowance, rate)
- one plan: one code, one manifest, one plan row, one record row; the result holds no code
- **the same request key and body again returns the same plan and the counts do not change** (codes 1, manifests 1, plans 1, record rows 1)
- the same key with a different label is refused `invalid` and nothing changes
- two concurrent calls with the same key on two connections: one plan
- a batch of 25: 25 codes, 25 manifests, 25 plan rows, 25 record rows, one outer transaction (asserts the sequential savepoints work)
- a batch of 26 is `too_many`; an empty batch is `invalid`
- **a failure on the last record insert (test trigger) leaves no code, no manifest and no plan row**, for one plan and for a batch of 25
- a failure in the 13th issuance of a batch leaves nothing from the first 12
- `cancelled` refuses `standing_closed`; `payment_due` gives
- 79 counted and a batch of 2 is refused `limit_reached` with `left: 1`; a withdrawn unstarted plan frees one; a started plan does not
- 60 plans in the hour then one more is `rate_limited` with a `retryAt`
- the window closed, or the environment different, is `issuing_unavailable`
- **zero rows**: after every refusal above, `comp_codes`, `meta`, `organisation_plans` and `organisation_events` are unchanged (the idiom at `src/server/venue-issuance/store.test.ts:60-74`, as mapped)
- a viewer is `not_allowed`; a person in no venue is `not_found`
- the manifest written has `durationDays: 548` and no wedding date

`withdraw.test.ts`
- an unstarted plan is withdrawn: the store says `withdrawn`, the row has `withdrawn_at`, one record row
- a second withdraw answers `ok` and writes nothing
- **a redeemed plan cannot be withdrawn**: after `claimCompEntitlement` the answer is `already_started`, the plan is marked started in the same commit, and the code still resolves
- a cancelled venue can withdraw
- the issuance switch off is `issuing_unavailable`
- a failure on the record insert leaves the code not withdrawn

`handover.test.ts`
- the answer is the code and `APP_ORIGIN/redeem/<code>`; one `plan_handover_read` row is written
- a started plan and a withdrawn plan are refused and return no code
- over the hourly limit is `rate_limited`
- a captured `opLog` and a captured `console` contain no code during success or during a forced failure

`plan-email.test.ts` (fake transport; no network)
- not configured: `email_unavailable`, the transport is never called, the plan stays `none`
- a confirmed send: `sent`, `first_sent_at` and `last_sent_at` set, `plan_sent` recorded, and the message holds the redeem link, the venue's name and the label, escaped
- the no-key answer `{ ok: true, id: "dev-no-resend" }` is `unconfirmed`, never `sent`
- a refusal: `failed` with `refused`, and the provider's text is stored nowhere
- send again inside the hour is `cooldown` with `retryAt`; after a failure it is allowed at once; a second send records `plan_resent`
- two concurrent sends: the transport is called once
- a plan that started between claim and send is not emailed
- the subject, the log and the record hold no code

`reconcile.test.ts`
- a plan claimed through `claimCompEntitlement` gets `started_on` equal to the UTC day of the grant, `start_observed_at`, and one `plan_redeemed` row with no actor
- running it twice writes once
- a plan whose couple erased their account before the console looked is observed with no day
- a withdrawn plan is never marked started
- **the join agrees with `readback`** for a venue of 30 plans in mixed states
- venue B's claimed plan does not change venue A's rows
- the function's source selects no `code` column and returns only a number

`plan-edits.test.ts`: the date can be set, changed and cleared until withdrawal; an impossible date is refused; correcting an address resets the send state and is refused on a started, withdrawn or `code` plan.

`retention.test.ts`: `removePlanAddressWith` nulls the address, stamps the removal and records it once; `removeDuePlanAddresses` touches only plans started or withdrawn more than 30 days ago; a waiting plan keeps its address; nothing in `src` outside tests and the rehearsal calls `removeDuePlanAddresses`.

`staff.test.ts` (invitations, **roles**, **last owner**)
- an invitation stores a hash and no secret; the secret appears in the email only
- sending again rotates the hash; the old secret previews as missing
- accept: the wrong address is `wrong_account`; an unverified address is `wrong_account`; expired is `expired`; a second accept of the same link is `not_found`; two concurrent accepts make one member
- accept deletes the invitation and records `staff_joined`
- a person already in another venue is `in_another_venue`
- a failure on the record insert leaves the invitation in place and no member
- **the last owner cannot be demoted or removed; with two owners either can be; an owner can make another owner**
- a coordinator cannot invite, cancel, change a role or remove
- removing a person: their next `resolveVenueSession` is null
- no test or code path writes `workspace_members` or `pending_invites`
- inviting with email not set up is `email_unavailable` and writes nothing

`loaders.test.ts`
- each loader returns `null` for a person in no venue and, apart from Home, for a viewer
- Home for a viewer is `place: "totals"`
- a coordinator's Team has no addresses, no invitations and no record
- `payment_due` reaches an owner as `payment_due` and a coordinator as `active`
- the frame's `issuing.reason` is right for cancelled, limit reached, switch off

`use-marks.test.ts`: capture off returns `null`; with seeded intents the result has only days and counts; a couple who turned measurement off is not counted; venue B's couples never count for venue A; only closed Irish days and at most 35 back; the boundary idiom of `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs:34-129` (as mapped).

`tenant-isolation.test.ts` (**another venue's ids return not found**)
Two venues, each with an owner, a coordinator, plans in every state, an invitation and record rows. For every operation that takes an id (`loadVenuePlan`, send, reveal, withdraw, date, address, cancel invitation, change role, remove) called by venue A's owner with venue B's id: the answer is `not_found` or `null`, byte-identical to the answer for an id that does not exist, and no row in venue B changes. Then: venue A's lists, totals, record and team contain nothing of venue B (asserted by sentinel values).

`payload-allowlist.test.ts` (**a payload allowlist test that fails if project content or a raw identifier reaches a venue**)
Seed one venue with plans in every state, and for the couples who started: a project with tasks, notes, guests, a budget line, a file name and a chat message, each holding a distinct sentinel string; sentinel values also for the redeeming account's address, user id, Clerk id, workspace id, the code, the fingerprint, the manifest hash, the issuance id and the licence code id. Then build every `VenuePage` for owner, coordinator and viewer, every action result except the reveal, and both HQ readbacks. Fail when: any key is outside the allowlist for its type; any key matches the forbidden pattern; any sentinel appears in `JSON.stringify` of the payload (the HQ plans page may hold the issuance and licence code ids and nothing else from the list). The reveal answer is checked separately: exactly the keys `code` and `link`.

`structure.test.ts` (**structural import pins**, by reading source text)
- **nothing outside tests imports `signIssuanceRequest` or `signDirectoryRequest`**; no file under `src/server/venue-console`, `src/lib/venue-console`, `src/app/app/venue` or `src/server/actions/venue-console.ts` imports `@/lib/venue-issuance/service-auth` or `@/lib/venue-directory/service-auth`
- among non-test files, only `src/server/venue-issuance/handler.ts`, `src/server/venue-console/issue.ts` and `src/server/venue-console/withdraw.ts` import `@/server/venue-issuance/store`
- only `handover.ts` and `plan-email.ts` call `readCode`; nothing in the console imports `readCanonicalVenueClaim`
- only `events.ts` inserts into `organisationEvents`; no file updates or deletes it except the two lines in `account-erasure.ts`
- no file under `src/server/venue-console` or `src/server/venue-directory` imports `workspaceMembers`, `pendingInvites`, `workspaces`, `workspaceSponsorships`, any task, note, guest, file or conversation table, or anything under `src/modules`
- `src/lib/venue-console/*.ts` (non-test) imports nothing from `@/server`, `next/` or `@clerk/`
- `policy.ts` is the only file that defines the delegated defaults: the literals `ADDRESS_KEEP_DAYS`, `INVITATION_DAYS`, `RATE_LIMITS`, `USE_DAY_THRESHOLD` are declared once
- no file under `src/server/venue-console`, `src/server/venue-directory` or `src/server/actions/venue-console.ts` calls `console.`; logging is `opLog` only (`src/server/operational-log-contract.test.mjs`, as mapped)
- every export of `actions/venue-console.ts` calls `isDemoMode()` before `resolveVenueConsoleGate()` and both before `getCurrentUser()`
- no page under `src/app/app/venue` imports `@/server/db`, the store, `canonical`, or `handover`; every page calls `requireAppAccessTasks()` and never `requireAppAccess()`
- the venue segment has no `layout.tsx`

`src/lib/venue-console/flags.test.ts` (edit, package L): the scan list at `:47-66` gains `src/app/redeem/[code]/page.tsx`, `src/server/account-erasure.ts` and `src/server/projects/project-deletion-rows.ts`; the session pin at `:69-78` gains the venue-directory route, handler and store.

`src/server/actions/venue-console.test.ts` (**flag off**, review mode)
- with `VENUE_CONSOLE_ENABLED=false` every action answers `switched_off` and no table changes
- with it off, `claimCompEntitlement` on a plan given earlier still succeeds, and the signed issuance route still answers as before
- in review mode every action answers `preview` and touches no database; the reveal answers with a fixture code
- with the issuance switch off, give and withdraw answer `issuing_unavailable`; send again and reveal still work
- a behavioural drift test: for each combination of the two issuance variables, `resolveIssuanceSwitch().on` equals whether the real route answers 401 (on) or 503 (off) to an unsigned request (the idiom at `src/server/venue-issuance/composition.test.cjs:42-50`, as mapped)

### 9.4 Erasure, export and the tenant gate (package J)

`src/server/venue-console/erasure.test.ts`
- column inventory: every column of the five tables is classified as tenant key, staff identity, venue-typed content or bookkeeping; a new column fails the test until it is classified
- erasing a staff member: the member row is gone; their record rows remain with null actor and null subject; invitations they sent remain with no inviter; nothing else in the five tables changes
- erasing with foreign keys on and a test-only `BEFORE DELETE ON users` guard that fails if any of the five tables still names the user
- erasing the only owner leaves a venue with no owner and does not throw
- erasing a couple who started a plan: the five tables are byte-identical before and after
- deleting a couple's project: the same
- erasure works with `VENUE_CONSOLE_ENABLED=false`

Edits to existing suites: `src/server/account-erasure.test.ts` (seed at `:62-248`, residual scan at `:299-329`, survivors at `:341-371`, as mapped) gains the five tables; `src/server/account-export.test.ts` gains the exact keys of `venueStaff` and a sentinel case; `src/server/tenant-scope-rules.test.mjs` gains the fourth surface, the two strong tokens and "a weak token does not scope an organisation table"; `src/server/tenant-scope.test.mjs` must stay green with the new files; `src/server/venue-never-a-collaborator.test.ts` gains "no console module writes a project membership or invitation".

### 9.5 The HQ service (package I)

`src/lib/venue-directory/service-auth.test.ts`: a golden signature vector; a signature made for `venue-issuance.v1` with the same secret does not verify here and the reverse; wrong path, method, query string, epoch, a timestamp 301 seconds old, a body changed by one byte.

`src/lib/venue-directory/protocol.test.ts`: each operation's exact key set; an unknown key is refused; bounds on every field.

`src/server/venue-directory/store.test.ts`: provision creates the organisation, the owner invitation and two record rows; the same command again writes nothing; the same sponsor with different content is `conflict`; `set_terms` applies only a greater revision; cancelling refuses new plans while a started plan still resolves and an unstarted one still redeems; raising the allowance frees giving; `read_plans` returns only the five fields and pages correctly; `operator` writes exactly one `hq_view` row per signed timestamp and `reconcile` writes none; `invite_owner` is refused while an owner exists.

`src/server/venue-directory/handler.test.ts` and `composition.test.cjs`: 503 when off, when the secret is short, and when it equals the issuance or usage secret; 413; 401; 400; 404; 409; `no-store` on every answer; no body or secret in a captured log.

### 9.6 Routes, shell and invitation page (packages G and K)

- `src/components/shell/shell-nav.test.ts` (edit): `VENUE_DESTINATIONS` is one row owning `/app/venue`; the pinned lists are unchanged; the breadcrumb for `/app/venue/plans` names the venue destination.
- `src/lib/auth/invite-intent.test.ts` (edit): `/invite/org_<43 characters>` is accepted as a return path.
- `src/server/tasks-security-regression.test.mjs` (edit): the thirteen actions are registered for the demo-guard order check.
- `src/lib/sentry-scrub.test.ts` (edit): a bare `VENUE-ABCDE-FGHJK` in a message is redacted.
- A bundled fixture runner, `experience/venue-console/venue.mjs`, on the model of `experience/home-overview/home.mjs` (as mapped): every review state at phone, tablet, desk and wide, light and dark, with the banned-word check, the sideways-scroll check and axe. It is the rendered evidence for the screens and is run by hand, not by `pnpm test`.

### 9.7 The migration test (package A)

Section 2.6. Plus `corepack pnpm db:contract`.

### 9.8 The rehearsal (package L)

Section 10.

### 9.9 Registration (package M, and only package M)

- `package.json:80` `test:venue-console` gains the four new pure test files.
- New `test:venue-console:server`: `node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1` over every file in 9.3 and `src/server/venue-console/erasure.test.ts`.
- New `test:venue-directory`: the same runner over the files in 9.5.
- New `test:venue-console:rehearsal`: `node scripts/venue-console/run-rehearsal.mjs`.
- `package.json:49` `db:contract` gains `scripts/db/venue-console-migration.test.mjs`.
- `scripts/app-test-stages.json`: three stages after the existing `["pnpm","test:venue-console"]` at `:340-343`: `["pnpm","test:venue-console:server"]`, `["pnpm","test:venue-directory"]`, `["pnpm","test:venue-console:rehearsal"]`. The edited existing suites are already in stages.
- `experience/critical-fixtures.json`: a refreshed hash for every pinned file a package edited (the list is in section 11). `experience/registry.json`: the ten entries of 7.5.
- A last case in `structure.test.ts` reads `package.json` and `scripts/app-test-stages.json` and fails if any `*.test.ts` under `src/server/venue-console`, `src/server/venue-directory`, `src/lib/venue-console` or `src/lib/venue-directory` is not named in a script that a stage runs.

---

## 10. The scripted rehearsal

`scripts/venue-console/run-rehearsal.mjs` runs `src/server/venue-console/rehearsal.test.ts` with the single-file runner and prints a summary of counts only (precedent for the runner shape: `scripts/sponsored-use/run-venue-rehearsal.mjs:11-13`, as mapped). It uses one `freshFileDb()` database per run, a fake email transport that captures messages in memory, `VENUE_ISSUANCE_ENVIRONMENT=internal_test`, invented names (Glenmara House, Aoife and Cian, and so on), a fixed clock that the script advances, and no network. It never reads a real environment file.

| Step | What happens | What it asserts |
|---|---|---|
| 1 | The HQ service is called while `VENUE_DIRECTORY_ENABLED` is unset. | 503; no row anywhere. |
| 2 | HQ provisions Glenmara House: standing `active`, allowance 80, a window open for two years, owner `owner@glenmara.example`. | One organisation, one invitation with a hash and no secret, two record rows by `hq`. One captured email whose link starts `/invite/org_`. |
| 3 | The same provision is sent again; then the same sponsor with a different name. | The first writes nothing and returns the same readback; the second is 409. |
| 4 | The owner signs in with the invited address and accepts. | One member, role owner; the invitation is gone; `staff_joined` recorded; the person holds no project membership they did not have before. |
| 5 | A stranger with a different verified address tries the same link. | `not_found`. |
| 6 | The owner opens Home on a brand-new venue. | The first-run page: no plans, allowance 80 of 80 left. The page passes the allowlist. |
| 7 | The owner invites a coordinator and a viewer; each accepts. The owner invites a second owner, who accepts. | Four members. Each invitation email holds a different link. |
| 8 | The coordinator gives a plan by email to "Aoife and Cian" with a wedding date. | One code, one manifest with `durationDays: 548`, one plan row, one `plan_issued` and one `plan_sent`. One captured email with the redeem link. The result holds no code. `left` is 79. |
| 9 | The same request is sent again with the same key. | Nothing new anywhere; the same plan is returned. |
| 10 | The coordinator gives a plan to hand over, then reveals it. | The reveal returns a code and a link; one `plan_handover_read`. The captured log holds no code. |
| 11 | The coordinator gives a batch of 25. | 25 codes, 25 manifests, 25 plans, one folded record entry. `left` is 53. The step's duration is printed. |
| 12 | The same batch with a forced failure on the last record insert, under a new key. | Counts are unchanged from step 11. |
| 13 | Home and Plans are loaded. | Waiting plans come first; nothing is started; totals for started are withheld. |
| 14 | A couple redeems the emailed plan through `claimCompEntitlement` (the same function `/redeem` uses), on a later day. | The claim succeeds without importing anything from the console. |
| 15 | Plans is loaded. | The plan shows as started on the UTC day of the claim, with "runs until at least" 548 days later; one `plan_redeemed` row with no actor and no hour in its view; the plan's typed address is no longer in the page. |
| 16 | The coordinator tries to withdraw the started plan, then withdraws the handed-over one. | The first is `already_started` and the couple's plan still resolves. The second succeeds; its code no longer redeems; `left` goes up by one. |
| 17 | The coordinator sends again inside the hour, then the clock moves 61 minutes and they send again. | `cooldown` with a time, then a second captured email and `plan_resent`. |
| 18 | The transport is set to refuse; a new emailed plan is given; the address is corrected with the transport working. | The plan exists and shows as not delivered with `refused`; after the correction it is `sent`. |
| 19 | The viewer loads every console route and calls every action. | Home is Totals; every other route is not found; every action is `not_allowed`; the Totals payload holds no label and no address. |
| 20 | A second venue is provisioned, with an owner and one plan. Its owner uses Glenmara's plan, member and invitation ids in every operation. | Every answer is `not_found`, identical to a made-up id; Glenmara's rows are unchanged; each venue's lists hold nothing of the other. |
| 21 | The only path to an owner is tested: the second owner demotes the first, then tries to demote and to remove themselves. | The first succeeds; the next two are `last_owner`. |
| 22 | The owner removes the coordinator, who then loads Home and tries to give a plan. | Not found; `not_found`. |
| 23 | HQ sets standing `payment_due`. | Giving still works; an owner's frame says `payment_due`; the viewer's says `active`. |
| 24 | HQ sets standing `cancelled`. | Giving is `standing_closed`; the started plan still resolves; an unstarted plan given earlier still redeems; withdrawing still works; sending again still works. |
| 25 | HQ replays the cancelled command, then sends a lower revision. | The replay writes nothing; the lower revision is 409. |
| 26 | HQ sets `active` with allowance 20, which is fewer than the plans already counted; then 120. | With 20, giving is `limit_reached` with `left: 0` and nothing given is touched; with 120 giving works. |
| 27 | `VENUE_ISSUANCE_ENABLED` is turned off. | Give and withdraw are `issuing_unavailable`; reveal and send again work; redemption works. |
| 28 | `VENUE_CONSOLE_ENABLED` is turned off. | Every action is `switched_off`; no table changes; a plan given in step 11 still redeems; the HQ reads still answer. |
| 29 | Email is unset. | The frame says email is unavailable; giving by email is `email_unavailable` and makes no plan; giving by code works; inviting is refused. |
| 30 | HQ reads the organisation and pages through the plans as `reconcile`, then once as `operator`. | The plans pages together hold every plan with one of three states and no field outside the five; a value scan finds no code, fingerprint, label, address or user id; `reconcile` wrote nothing; `operator` wrote exactly one `hq_view`, which the owner's record shows. |
| 31 | The HQ call is tampered with: wrong secret, the issuance secret, a stale timestamp, a changed body, an oversized body, a malformed command. | 401, 401, 401, 401, 413, 400. |
| 32 | The staff owner erases their account; then the couple from step 14 erases theirs. | After the first: no member row for them, their record entries read "A former member", the venue still has an owner. After the second: the five tables are unchanged and the plan is still started on its day. |
| 33 | The clock moves 31 days and `removeDuePlanAddresses` runs. | The started and the withdrawn plans have no address and a removal time; waiting plans keep theirs. |
| 34 | Every page for every role is built once more and scanned; the whole database is scanned for the request signer's output and for any secret. | The allowlist holds; no organisation table holds a code, a fingerprint or an invitation secret. |
| 35 | Summary. | Printed: counts of organisations, members, plans by state, record rows by kind, emails captured, refusals by reason, and the duration of step 11. No name, address or code is printed. |

The rehearsal is the acceptance walk for ADR line 143. It proves nothing about a hosted database, real email or production settings, and says so in its summary.

---

## 11. Work packages

Thirteen packages for the App and one for the Studio records. No file appears in two packages. A and B and C have no dependencies and start first; everything else codes against the signatures in section 3 and can be written at the same time, but needs A, B and C merged into the task branch to compile and pass. M goes last. Every package also runs `corepack pnpm typecheck` and `corepack pnpm lint`; nobody runs the whole `pnpm test` locally. The single-file command is written once here as `RUN <file>` = `node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>`.

**A. Data: migration 0048 and the schema.**
Purpose: the five tables.
Owns: `drizzle/0048_venue_console.sql` (new), `drizzle/receipts/venue-console-2026-12-02.json` (new), `drizzle/migration-ledger.json` (edit), `drizzle/meta/_journal.json` (edit), `src/server/db/schema.ts` (edit), `scripts/db/venue-console-migration.test.mjs` (new).
Depends on: nothing.
Needs from M: `db:contract` entry; hash refresh for `schema.ts` (`experience/critical-fixtures.json:3492`, as mapped).
Done when: `node --test scripts/db/venue-console-migration.test.mjs`; `node scripts/check-migration-contract.mjs`; then `corepack pnpm db:contract` once M has added the entry.

**B. Pure rules, views and the review fixture.**
Owns: `src/lib/venue-console/policy.ts`, `policy.test.ts`, `views.ts`, `views.test.ts`, `ids.ts`, `ids.test.ts`, `words.ts`, `words.test.ts` (all new); `model.ts`, `model.test.ts`, `review-fixture.ts`, `review-fixture.test.ts` (edits).
Depends on: nothing.
Needs from M: the four new files in `test:venue-console`.
Done when: `RUN` each of the six test files.

**C. The store seam.**
Owns: `src/server/venue-issuance/store.ts`, `src/server/venue-issuance/store.test.ts` (edits).
Depends on: nothing.
Needs from M: two hash refreshes.
Done when: `corepack pnpm test:venue-issuance`.

**D. Session, record and shared reads.**
Owns: `src/server/venue-console/session.ts`, `lock-retry.ts`, `issuance-switch.ts`, `events.ts`, `rows.ts`, `allowance.ts`, `session.test.ts`, `events.test.ts` (all new).
Depends on: A, B.
Done when: `RUN src/server/venue-console/session.test.ts` and `events.test.ts`.

**E. Plans: give, withdraw, reveal, edit, reconcile.**
Owns: `src/server/venue-console/issue.ts`, `withdraw.ts`, `handover.ts`, `plan-edits.ts`, `reconcile.ts`, and `issue.test.ts`, `withdraw.test.ts`, `handover.test.ts`, `plan-edits.test.ts`, `reconcile.test.ts` (all new).
Depends on: A, B, C, D.
Done when: `RUN` each of the five test files.

**F. Plan email, templates, address removal, redaction.**
Owns: `src/server/venue-console/plan-email.ts`, `address-removal.ts`, `plan-email.test.ts`, `retention.test.ts` (new); `src/server/email.ts`, `src/lib/sentry-scrub.ts`, `src/lib/sentry-scrub.test.ts` (edits).
Depends on: A, B, D; uses `markPlanStartedWith` from E by signature.
Needs from M: hash refreshes for `email.ts` and `sentry-scrub.ts`.
Done when: `RUN src/server/venue-console/plan-email.test.ts`, `retention.test.ts`; `RUN src/lib/sentry-scrub.test.ts`.

**G. Staff and the invitation page.**
Owns: `src/server/venue-console/staff.ts`, `staff.test.ts`, `src/app/invite/[token]/venue-invitation.tsx` (new); `src/app/invite/[token]/page.tsx`, `src/lib/auth/invite-intent.test.ts` (edits).
Depends on: A, B, D; uses `PlanEmailTransport` and `venueStaffInviteEmailHtml` from F by signature.
Needs from M: hash refresh for the invite page.
Done when: `RUN src/server/venue-console/staff.test.ts`; `RUN src/lib/auth/invite-intent.test.ts`; the invitation page rendered in review mode with `org_review-valid`.

**H. Loaders, insights and the two boundary suites.**
Owns: `src/server/venue-console/loaders.ts`, `use-marks.ts`, `loaders.test.ts`, `use-marks.test.ts`, `tenant-isolation.test.ts`, `payload-allowlist.test.ts` (all new).
Depends on: A, B, D; calls E, F and G in the two boundary suites.
Done when: `RUN` each of the four test files.

**I. The HQ service.**
Owns: `src/lib/venue-directory/protocol.ts`, `protocol.test.ts`, `service-auth.ts`, `service-auth.test.ts`, `src/server/venue-directory/handler.ts`, `handler.test.ts`, `store.ts`, `store.test.ts`, `composition.test.cjs`, `src/app/api/internal/venue-directory/route.ts` (all new).
Depends on: A, B, D; uses `mintOwnerInvitationWith` from G by signature.
Needs from M: `test:venue-directory` and its stage.
Done when: `RUN` each of the five test files.

**J. Erasure, export and the tenant gate.**
Owns: `src/server/account-erasure.ts`, `src/server/account-export.ts`, `src/server/tenant-scope-rules.mjs`, `src/server/account-erasure.test.ts`, `src/server/account-export.test.ts`, `src/server/tenant-scope-rules.test.mjs`, `src/server/venue-never-a-collaborator.test.ts` (edits); `src/server/venue-console/erasure.test.ts` (new).
Depends on: A. Tells every other package: put an `isolation-ok:` comment on any read of the five tables that is not scoped by `organisation_id`.
Needs from M: hash refreshes for the three source files.
Done when: `RUN src/server/venue-console/erasure.test.ts`, `src/server/account-erasure.test.ts`, `src/server/account-export.test.ts`; `node --test src/server/tenant-scope-rules.test.mjs src/server/tenant-scope.test.mjs`.

**K. Actions, routes, components and the way in.**
Owns: `src/server/actions/venue-console.ts`, `src/server/actions/venue-console.test.ts` (new); everything under `src/app/app/venue/` (ten files, new); everything under `src/components/app/venue/` (new); `experience/venue-console/` (the fixture runner, new); `src/lib/product-urls.ts`, `src/components/shell/shell-nav.ts`, `src/components/shell/shell-nav.test.ts`, `src/components/shell/app-sidebar.tsx`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/app/suite-command-root.tsx`, the launcher catalogue file, `src/server/tasks-security-regression.test.mjs` (edits).
Depends on: B, D, E, F, G, H.
Needs from M: hash refreshes for each pinned shell file edited, and the ten registry entries.
Done when: `RUN src/server/actions/venue-console.test.ts`; `RUN src/components/shell/shell-nav.test.ts`; `corepack pnpm first-contact:language`; `node experience/venue-console/venue.mjs`; each route opened in a browser in review mode for every review state with no overlay and no console error. A build and `corepack pnpm perf:budgets` are needed before this package is called done; if the client total passes the ceiling, stop and record the raise as a decision, do not edit the contract quietly.
This package can be split by a lead into K1 (the action file and its test), K2 (pages and components) and K3 (the way in); the three own disjoint files from the list above.

**L. Structure pins and the rehearsal.**
Owns: `src/server/venue-console/structure.test.ts`, `src/server/venue-console/rehearsal.test.ts`, `scripts/venue-console/run-rehearsal.mjs` (new); `src/lib/venue-console/flags.test.ts` (edit).
Depends on: everything above.
Done when: `RUN src/server/venue-console/structure.test.ts`; `RUN src/lib/venue-console/flags.test.ts`; `node scripts/venue-console/run-rehearsal.mjs`.

**M. Integration and registration.**
Owns: `package.json`, `scripts/app-test-stages.json`, `experience/critical-fixtures.json`, `experience/registry.json`, `CHANGELOG.md` (edits).
Depends on: all of the above being final, because hashes are of final files.
Done when: `corepack pnpm db:contract`; `corepack pnpm test:venue-issuance`; `corepack pnpm test:venue-console`; `corepack pnpm test:venue-console:server`; `corepack pnpm test:venue-directory`; `corepack pnpm test:venue-console:rehearsal`; `corepack pnpm experience:validate`; `corepack pnpm typecheck`; `corepack pnpm lint`; `corepack pnpm build`; `corepack pnpm perf:budgets`. The full `pnpm test` runs in CI, not on this machine.

**R. Records (Studio repository, checkout `docs-venue-console-records`).**
Owns: `docs/architecture/ADR-009-venue-console.md` (the two wording corrections in D16), `content/hq/decisions/venue-console-2026-12-02.md` (the delegated decisions of section 1, recorded as delegated).
Depends on: nothing. It changes no code.

Shared files and their single owners: `schema.ts` A; `store.ts` C; `email.ts` and `sentry-scrub.ts` F; the invite page G; `account-erasure.ts`, `account-export.ts`, `tenant-scope-rules.mjs` J; `product-urls.ts` and the shell files K; `flags.test.ts` L; `package.json`, `app-test-stages.json`, `critical-fixtures.json`, `registry.json` M; `model.ts` and `review-fixture.ts` B.

---

## 12. Risks (and what is deliberately not built)

### 12.1 Risks

1. **Hosted database behaviour is not verified.** Savepoints over a remote libSQL connection, the busy code it reports, and its limit on how long a transaction may stay open were not tested (`prove-atomicity.md`). A batch of 25 is about 200 statements in one transaction. If the hosted limit is short, the batch fails cleanly and whole, and the remedy is to lower `MAX_PLANS_PER_REQUEST` (`model.ts:130`). This must be measured on a hosted test database before any release decision.
2. **Sequential savepoints are not verified.** The spike nested the store once per transaction. The first test in package E runs 25 in sequence.
3. **The reconcile join is new.** It reads grants through a JSON path on `comp_codes.notes`, a table scan per page load. It is checked against `readback` in `reconcile.test.ts`, and every action on one plan asks the store itself, but a venue with thousands of codes in the table would feel it. An index on the extracted licence code id would be a later additive migration.
4. **A write during a render.** Reconcile writes while a page loads. It follows an existing precedent and sets no cookie, but it goes against the framework's guidance. If it is ever a problem, the fix is a scheduled call of the same function.
5. **The email is a third place the code is read, and a second place it travels.** The provider holds the message body. If `RESEND_BCC_DEV` is set where plan emails are sent, a second mailbox receives every couple's address and link (`src/server/email.ts:9`, `:59`). It must be unset there. The sender name defaults to "Signal Tasks" (`email.ts:8`) until `RESEND_FROM` or the wrapper changes; who sends the couple's email is an open founder question.
6. **Code custody on the redeem path is weaker than the console's.** `/redeem/<code>` is not excluded from the analytics tag or browser error reporting, the sign-up redirect carries the code in a second URL, and nothing redacts a bare code in free text until package F adds the shape (`prove-critic-followups.md`, `email.md` 9.6). Emailing links raises the exposure of an existing gap. Changing the live redeem route is a decision, not a tidy-up, and is not in this design.
7. **A signed-in GET redeems.** A coordinator who opens the couple's link while signed in takes the plan into their own account (`src/app/redeem/[code]/page.tsx:52-54`, as mapped). The console shows the link as text to copy and never as a link to follow; that reduces the risk and does not remove it.
8. **"Sent" is not "delivered".** There is no bounce signal. A mistyped address stays "sent". The screens must not say delivered.
9. **The client budget.** About 2.5 KB is left. The design is server-first, but the counter and the reveal control need some client code. A raise needs a recorded decision.
10. **The access gate.** In production mode `/app` admits only allowlisted addresses or holders of a project membership (`src/server/app-access.ts:50-66`, as mapped). The accept action provisions the person's own workspace so they pass; if account provisioning ever stops creating one, venue staff would be sent to the waitlist. `staff.test.ts` should assert the provisioning with the real helper.
11. **A venue with no owner.** If the only owner erases their account, nobody at the venue can manage staff until HQ invites a new owner. Coordinators keep working. HQ sees `owners: 0` in its read.
12. **One venue per person.** A person who works at two venues cannot join the second in v1. The rule is in code and one constant, not in the schema.
13. **Invitations rotate.** Sending an invitation again breaks the earlier link. The email says so; people will still open the old one.
14. **Silent loss in the record.** `safeVenueEventPayload` drops any value that does not match `/^[a-z_]{1,24}$/` (`model.ts:302`). A new role or standing with a hyphen would vanish from the record without an error; `events.test.ts` writes every current value to catch that.
15. **The label has no retention rule.** A couple's names, typed by the venue, stay in `organisation_plans.label` after the couple erases their account, because nothing links the row to the account. This needs a founder decision.
16. **HQ cannot end a started plan, and HQ's use reports leave console plans out** (`prove-studio-side.md`). Neither is built here.
17. **Hash pins and the registry.** Every edit to a pinned file after package M runs fails the design-quality workflow until the hash is refreshed again. M must be the last change before review.
18. **Off main.** 0048 cannot merge to main until production has applied it, and that is not authorised. The branch will drift; rebase it weekly and re-run M.
19. **Preview builds have the console off** unless the variable is set there, so a reviewer opening a hosted preview sees "not found". The fixture runner and local review mode are the review path.
20. **The top bar offers "New task" on venue pages.** Left alone; it needs a shell decision.

### 12.2 Not built, because the founder has not decided it

- **The term tied to the wedding day** (ADR section 5). The manifest stays at 548 days. No screen, email or record says a plan runs until three months after the day. The venue's date is a note.
- **Who sends the couple's email, and in whose name.** The template names the venue and no sender line; the lab's "Sent by Signal Studio for Glenmara House" is not used.
- **Any price, checkout or purchase of more plans.** "Ask for more" records a request and nothing else.
- **A retention period for the typed address, and any schedule that removes it.** The removal functions and their test exist; nothing calls them on a timer.
- **A retention rule for the label.**
- **The shared timeline.** No consent model, no wiring; the field is always `null`.
- **What happens to unstarted plans when a venue cancels.** They stay redeemable and can be withdrawn; the cancelled wording promises nothing either way.
- **The remainder rule for small numbers** (founder question 6), a year of weekly history, and any use figure below five started plans beyond what the suppression rules already give.
- **A couple-facing notice or control for measurement.** Until it is decided, capture should stay off for any real venue, which means use says "not counted yet".
- **"Added a date".** It needs a read of project content. Never produced.
- **Ending a started plan from HQ.**
- **Self-serve venue sign-up, live payments, real email, a production migration, production flags, phone apps, marketing pages, the reporting engine, a couple-side redesign, schools.** Out of scope.
- **A venue export.**
- **A person in more than one venue; an active-venue switcher.**
- **A scheduled reconcile or removal job.**
- **Bounce handling.**
- **Changes to the live redeem route's analytics, referrer or redirect.** Raised as risk 6 for a decision.

Nothing in this design touches production, real data, a secret, real email or live billing, and it makes no compliance claim.
