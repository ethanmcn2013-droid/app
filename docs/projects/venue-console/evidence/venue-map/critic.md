# Venue console maps: completeness critique

Critic pass over the eight subsystem maps in this directory and ADR-009 (Option 1).

- App paths are relative to the App's `feat-venue-console` checkout (read only; nothing was run there). (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)
- ADR: `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout, cited as `ADR Lnn`.
- Every `file:line` below was read by the critic unless the line says "per <map>". Section 5 lists what was not read.

---

## 1. Contradictions between maps, resolved from the code

### 1.1 Which test database helper (auth-server §12 step 14 says `freshMemoryDb`; schema-migrations §6 and audit-tests §4.3 say `freshFileDb`)

`freshFileDb()` is required for anything that opens a transaction. `src/server/db/memory-test-db.ts:69-75` states that libSQL reconnects after an interactive transaction against `:memory:`, which destroys that database; `freshFileDb` is at L75, `freshMemoryDb` (`:memory:`, foreign keys off) at L27. `executeVenueIssuance` always opens a transaction (`src/server/venue-issuance/store.ts:15`), so every issue, withdraw, member and invitation test uses `freshFileDb()`. Both helpers replay only `drizzle/NNNN_*.sql >= 0014_`, so 0048 must be a replayable SQL file, not only a schema.ts change.

### 1.2 What `workspace_sponsorships.sponsor_id` holds (schema-migrations §1.3 "HQ sponsor id"; redemption-entitlement §6 "slug")

It is the sponsor slug. `src/server/actions/planning.ts:836` writes `sponsorId: sponsor.id`, and `normalizeSponsor` returns `id: verified.sponsorSlug` (`planning.ts:980`). Do not join `organisations.<hq sponsor id>` to it. The manifest carries both `sponsorId` and `sponsorSlug` as separate fields (`src/lib/venue-issuance/protocol.ts:12-13`, patterns at L71-72).

### 1.3 Internal user id and Clerk id (auth-server §1 "can differ"; redemption-entitlement §2.2 "equal")

Both are partly right. New rows are provisioned with `id = clerk_id` (`src/server/db/ensure-user.ts:201-202`), but the comment at `ensure-user.ts:204-206` states a pre-existing row can have an internal id that differs, and `src/server/auth.ts:36,72,81` returns the literal `"david"` in the dev fallback and `DEMO_USER_ID` in demo (L60). `hasAccountDeletionStartedWith` is keyed on the Clerk id (`src/server/account-deletion-lifecycle.ts:27-37`), while the redemption claim passes the internal id (`src/server/db/comp-redemption.ts:56`), which is correct only when the two are equal. Console writers must store the internal `users.id` in `organisation_members.user` and resolve `users.clerkId` for the deletion-tombstone check. Copying redemption-entitlement §8.5 rule 5 literally reproduces the latent mismatch for legacy accounts.

### 1.4 Whether plan row, event and issuance can share one transaction without editing the store (venue-issuance §13 option A says yes; audit-tests 6.1(b) says "not verified")

Verified, with conditions.

- `store.ts:15` calls `database.transaction(fn, { behavior: "immediate" })` on whatever it is given; its parameter type is `VenueIssuanceDb = LibSQLDatabase<typeof schema>` (`src/server/venue-issuance/canonical.ts:11`).
- If `database` is an outer Drizzle transaction object, `LibSQLTransaction.transaction` runs `savepoint spN` / `release` / `rollback to` (`node_modules/drizzle-orm/libsql/session.js`, class `LibSQLTransaction`). The second argument is ignored on both paths: the top-level signature is `transaction(transaction, _config)` (same file).
- In-repo precedent for a nested transaction on a transaction object: `src/server/account-erasure.ts:358`.
- Conditions: a type cast is needed (a transaction object is not a `LibSQLDatabase`; per venue-issuance map it lacks `batch`); `retryBusy` at `store.ts:15` then wraps a savepoint, so busy retry must live on the outer transaction; the write lock comes from the client default, not from `behavior` (see gap 2.2).
- What still needs a test, because no map or code proves it: that a throw from the plan or event insert after `executeVenueIssuance` returns rolls back the `comp_codes` rows and the `meta` receipt written inside the released savepoint.

### 1.5 Request key and issuance id (auth-server §7 treats the request key as the store's idempotency key; venue-issuance §13 does not)

The store knows only `issuanceId`. `store.ts:20-24`: an existing receipt for the same `issuanceId` returns the prior result only when `manifestHash(prior) === manifestHash(manifest)`; otherwise `conflict`. The hash covers `issuedAt` and every code fingerprint (`protocol.ts:34`, `protocol.ts:55-77`). So a retry that derives the same `issuanceId` from the request key but generates fresh codes or a new `issuedAt` gets `conflict`, not the earlier plans. The mapping from request key to issuance is a design decision (section 4, item 1), and the console must find the earlier plan rows by `(organisation, request key)` before generating anything.

### 1.6 Resending a staff invitation (auth-server "reuse the live invitation"; email §7.2 "rotate the token")

Email map is right. ADR L62 stores only a hashed token. `src/server/share-token.ts` exposes `generateShareSecret` (L72), `hashShareToken` (L104) and `shareHashesEqual` (L119); nothing recovers a secret from its hash (export list read; function bodies not read). A resend must mint a new secret and replace the hash, which invalidates the earlier link.

### 1.7 Invitation route (auth-server "or reuse `/invite/`"; redemption-entitlement "own route, not `/invite/[token]`"; email "a new path needs registrations")

All three understate the cost. Facts:

- `/invite/(.*)` is already public and already in the matcher (`src/proxy.ts`, `isPublicRoute` list and matcher L295-313).
- `inviteReturnPath` accepts only `/^\/invite\/([A-Za-z0-9_-]{1,128})\/?$/` (`src/lib/auth/invite-intent.ts`); any other value falls back to `/app` in `signInRedirectProps` (`src/lib/auth/app-return.ts`; `STATIC_APP_PATHS` L8-14 has no venue path).
- Sentry redaction is `/\/(s|share|invite|redeem|oauth)\/[^/?#]+/gi -> "/$1/[redacted]"` (`src/lib/sentry-scrub.ts:67-80`).

Consequences: a nested `/invite/venue/<secret>` is reachable signed out, but loses its return path after sign-in and is redacted to `/invite/[redacted]/<secret>`, which leaves the secret in Sentry. A new single-segment root needs a public-route entry, a matcher entry, a return-path rule and a redaction entry. Either way at least two of `proxy.ts`, `invite-intent.ts`, `app-return.ts`, `sentry-scrub.ts` change, and all four are hash-pinned (gap 2.8).

### 1.8 "The handover is recorded" (ui-shell and audit-tests, from `src/lib/venue-console/review-fixture.ts:171-175`) versus the event model

`VENUE_EVENT_KINDS` (`src/lib/venue-console/model.ts:267-280`) has 12 kinds and none is a handover or code-read kind. The action `plans.handover` exists (`model.ts:20-30`). If a code read is to be audited, a new kind is needed in the model, in the migration's CHECK (if 0048 constrains `kind`) and in `EVENT_PAYLOAD_KEYS` (`model.ts:287-300`).

---

## 2. Gaps no map answers, answered from the code

### 2.1 Who generates code values, ids and fingerprints in process

The issue command requires the caller to supply everything: `codes: [{ licenseCodeId, code }]` plus a manifest whose `codes[].codeFingerprint` matches (`protocol.ts:23`, L83-93). Formats: issuance id `vi-` + 32 hex, licence code id `vlc-` + 32 hex (`protocol.ts:51-52`); code `VENUE-XXXXX-XXXXX` over `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (`protocol.ts:89`); fingerprint `sha256("venue-code:v1:" + code)` (`protocol.ts:33`). The App already has `generateCompCode(prefix)` with the same alphabet and ten random characters in two blocks of five, and it refuses to run without a cryptographic source (`src/lib/comp-code.ts:22,24-25,55-59`). Not read: the line that joins prefix and blocks, so "`generateCompCode("VENUE")` passes `parseIssuanceCommand`" needs one unit test. Today the generator for venue codes lives in Studio (`scripts/venue-fulfilment.ts`, ADR L18; not read).

### 2.2 Transaction mode on the remote client (venue-issuance open question 8)

`@libsql/client` defaults to `transaction(mode = "write")` on all three clients: `node_modules/@libsql/client/lib-esm/sqlite3.js:154`, `http.js:155`, `ws.js:157`. Drizzle's top-level `transaction` calls `this.client.transaction()` with no argument and ignores its config. So an outer console transaction is a write transaction from its first statement on every client, and `{ behavior: "immediate" }` at `store.ts:57` has no effect either as a top-level call or as a savepoint.

### 2.3 What the console needs in order to read state

The protocol `read` operation needs `issuanceId` and `manifestHash` (`protocol.ts:24`); the ADR's plan columns hold no hash. No column is needed: `readManifest(reader, issuanceId)` (`canonical.ts:39`) and `readback(reader, manifest, now)` (`canonical.ts:56`) are exported and take a plain reader, and `manifestHash` is exported (`protocol.ts:34`). The structural test forbids `venue-console` strings inside `src/server/venue-issuance/` (`src/lib/venue-console/flags.test.ts:47-66`), not console code importing from it.

### 2.4 Where "the calendar day the couple started" comes from

Nowhere today. The grant is written with `startedAt: now` (`comp-redemption.ts:74`) and the claim writes nothing venue-side. `readback` returns state only, no time (`canonical.ts:56-83`, state at L80). `readCanonicalVenueClaim` returns the user id and workspace id (`canonical.ts:93-131`), which ADR L63 forbids on a plan row and which must not enter console code. The build needs a new narrow read: `entitlements.started_at` where `source = 'comp' AND notes = 'comp:' + code`, floored to a day in a stated time zone. Three consequences no map states:

1. That read is cross-tenant from the console's point of view and needs an `isolation-ok` justification.
2. After the couple is erased the grant row is gone (capacity stays `claimed` through the erased receipt, `canonical.ts:14-21`), so the day is recoverable only if it was copied to the plan row before erasure. Whether it may survive the couple's erasure is a privacy decision.
3. If the copy is made lazily on a console read, an event written at that moment carries the read time, not the start day.

### 2.5 Cost and failure mode of the canonical readback as a list source

Per code, `readback` runs `readCode`, the grant lookup, the erased receipt and the withdrawal receipt (`canonical.ts:56-83`). `readCode` matches `comp_codes.notes` by equality (`canonical.ts:49-55`); `comp_codes` has a primary key on `code` and no index on `notes` (`src/server/db/schema.ts:950-961`); `entitlements` has only `idx_entitlements_user_workspace`, and the schema comment says the `notes` index is deliberately not kept (`schema.ts:989-995`). Any inconsistency throws `conflict` for the whole issuance. So a list of 80 plans is at least 320 statements, two of every four being table scans, plus manifest reads; and one damaged code blanks the state of every plan that shares its issuance.

### 2.6 "Withdrawn on" date

Not in the readback. The withdrawal receipt in `meta` holds `withdrawnAt` (`canonical.ts:70-72`). The console can read the receipt directly or store its own time on the plan row at withdrawal.

### 2.7 Whether `claimed` and `withdrawn` can be cached on the plan row

State is `withdrawal ? "withdrawn" : redeemed === 1 ? "claimed" : "available"` (`canonical.ts:80`); withdrawal refuses a claimed code (`store.ts:38-54`); erasure keeps capacity claimed. Both are terminal in the store. Persisting a terminal state on the plan row is safe in that sense, but ADR L66 says they "come from the existing canonical readback", so caching is a decision, not a free optimisation.

### 2.8 Hash pins on nearly every existing file the console will edit

`experience/critical-fixtures.json` `renderedSourceInputs` (L1760-3818) pins a sha256 per file, and `scripts/experience/critical-fixtures.mjs:473-477` fails `pnpm experience:fixtures` on any mismatch. `--write` rewrites only the registry file (`critical-fixtures.mjs:589-590`); no script under `scripts/experience/` writes `renderedSourceInputs` (grep of that directory only), so each hash is a deliberate edit of the JSON. Pinned and likely to be touched: `src/server/db/schema.ts`, `src/proxy.ts`, `src/server/account-erasure.ts`, `src/server/account-export.ts`, `src/server/email.ts`, `src/lib/sentry-scrub.ts`, `src/components/shell/shell-nav.ts`, `app-sidebar.tsx`, `src/app/app/layout.tsx`, `src/lib/auth/app-return.ts`, `src/lib/auth/invite-intent.ts`, `src/server/app-access.ts`, `src/lib/product-urls.ts`, `src/app/robots.ts`, `src/server/tenant-scope-rules.mjs`, `src/server/actions/settings.ts`, `globals.css`, `src/ds/v3.css`, `comp-redemption.ts`, `redeem/[code]/page.tsx`, and every file in `src/server/venue-issuance/` plus `protocol.ts`, `service-auth.ts` and the issuance route. Not pinned: `src/lib/venue-console/model.ts`.

### 2.9 Merging 0048 to main

`.github/workflows/db-migration-drift.yml` runs job "prod migrations current" on every pull request to main, on push to main and daily; `scripts/db/check-prod-migrated.mjs` exits 1 while production has pending ledger entries. A pull request to main that carries 0048 is red until production is migrated. See ADR conflict 3.11.

### 2.10 Client JavaScript budget

`contracts/venue-surface-performance-budgets.v1.json` L8 and L22-31: `total_client_js` budget 936 KB, ceiling 1198 KB, and a raise "requires a recorded founder or delegated programme decision". Current headroom was not measured (no build was run).

### 2.11 Data for totals and use by day and week

The App holds no per-venue usage aggregate. `src/server/sponsored-use/schema.ts`, `capture.ts`, `delivery.ts`: one event kind (`task_created`), time floored to the minute, captured only when `SPONSOR_USAGE_EVENTS === "1"`, a salt is set and the user's `sponsorMeasurementEnabled` is on; rows are hashed subjects and project links delivered to Studio. The only read back is the monthly report proxy, enabled only when `SPONSOR_REPORTS_ENABLED === "1" && SPONSOR_USAGE_ENVIRONMENT === "internal_test"` (`src/server/sponsor-report/proxy.ts:1-110`; route `src/app/api/sponsor-programmes/[programmeId]/reports/[month]/route.ts`). So the fixture's `activeThisMonth`, the day and week strip, `addedDate` and `sharedTimeline` (`review-fixture.ts`, `totals`) have no App-local source. UNRESOLVED: whether Studio's ingest can answer per venue per day with a floor of three (Studio not read).

### 2.12 Staff who have no project, and the `/app` gate

`requireAppAccessTasks` (`src/server/app-access.ts:35-72`) is enforced in production and admits an allowlisted address or a `workspace_members` row joined through `users.clerkId`; everyone else is redirected to `/waitlist`. A venue coordinator therefore reaches a console under `/app` only once provisioned. Provisioning happens in `getCurrentUser()` (`src/server/auth.ts:106-118`), so the invitation accept action must call it before redirecting; per auth-server map that also creates a personal workspace. Whether venue staff should have one at all is a decision (section 4, item 13).

### 2.13 Rate limiting in rehearsal

`checkAttemptLimit` returns `{ allowed: true }` when `NODE_ENV !== "production"` and Redis is not configured (`src/lib/ratelimit.ts:19-22`; the comment at L18 says redemption fails closed in production). `allow()` (L14-17) is best effort and passes on any non-quota failure. A rehearsal on isolated databases without Redis cannot prove the per-venue limit ADR L81 requires. A limit counted from `organisation_plans` rows inside the issuing transaction would be provable and would not depend on Redis.

### 2.14 Console-born grants already flow to `signal-entitlements`

`src/server/db/reconcile-entitlements.ts`: the sweep selects every live entitlement (L56-61), maps `comp` to `"compliments"` for every tier (L20-21) and calls `writeSharedEntitlement({ userClerkId: row.userId, sourceRef: row.notes, metadata: { workspaceId } })` (L74-84). Venue grants carry `notes = 'comp:' + code`, so the plaintext code is the `sourceRef`. It runs from `src/app/api/cron/digest/route.ts:160` and `/api/internal/reconcile-entitlements`. Not read: `writeSharedEntitlement` and whether it is a no-op when the shared database is not configured.

### 2.15 The second half of the structural pin does not exist

`flags.test.ts:47-66` forbids `VENUE_CONSOLE_ENABLED` and `venue-console` in the redemption, term, protocol, service-auth and route files and in every non-test file of `src/server/venue-issuance/` (text match, comments included). L69-78 forbids authentication strings in `route.ts`, `handler.ts`, `store.ts`. Nothing asserts that console code never imports the request signer. The build must add it.

### 2.16 What the console gate checks

`isVenueConsoleEnabled` defaults to `NODE_ENV !== "production"` (`src/lib/venue-console/flags.ts:38`). `canVenueConsoleIssue` (`flags.ts:58-67`) checks the console flag, `VENUE_ISSUANCE_ENABLED === "true"` and the environment; it does not check that the issuance secret or key epoch is set. The console can therefore issue in an environment where the service route could not authenticate anyone. That matches ADR L80 as written; it is listed so the design chooses it knowingly.

### 2.17 Event actors

The fixture shows four kinds of actor: a member, "Signal Studio" (send failure), "Signal Studio support" (`hq_view`) and a couple label on `plan_redeemed` (`review-fixture.ts`, events). ADR L64 lists one `actor` column and L68 wants an erased member to read "a former member". A null actor alone cannot distinguish erased member, HQ operator, system and couple. An `actor_kind` column is needed, and `actor` must be nullable with no cascading foreign key. The fixture's `plan_redeemed` event also carries a time of day (`2027-03-17T19:44:00+00:00`), which ADR L63 ("the calendar day") and L120 ("no time of day") rule out for a real one.

### 2.18 Referring to a member from the client

`VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`) matches `user_?id` among others, and the fixture uses `memberRef`. ADR L61 gives `organisation_members` only organisation, user and role. Role change and removal need a surrogate member id or an opaque reference, or user ids reach the response.

### 2.19 Event payload limits

`safeVenueEventPayload` (`model.ts:309-319`) drops, never rejects, and admits only strings matching `/^[a-z_]{1,24}$/` or integers 0 to 25. An allowance of 80, a date or a count above 25 is silently dropped. Any event that needs those needs typed columns or a wider allowlist, and a test that a dropped key fails loudly in development.

### 2.20 A venue with no owner

`wouldLeaveNoOwner` (`model.ts:60-68`) guards service changes only. ADR L68 says erasure is never blocked, so erasing the sole owner leaves an organisation with no owner and nobody able to invite one. Recovery needs an HQ verb (ADR conflict 3.9).

### 2.21 UNRESOLVED by the critic

- How the tenant-scope static gate treats tables with no `workspace_id` (`src/server/tenant-scope-rules.mjs` not read; rely on audit-tests and schema-migrations maps).
- The residual-data and survivor lists in `src/server/account-erasure.ts` that new tables must join (only L352-364 read; rely on audit-tests map).
- Everything on the Studio side: whether HQ readers tolerate an entitlement whose licence code HQ never registered, and what the usage ingest can return (rely on signed-services and venue-issuance maps).
- Whether `sendEmail`'s no-key path or any email log writes the message body (only its return value was confirmed; rely on email map).

---

## 3. ADR conflicts: what the approved text assumes and the code does not support as written

### 3.1 "One transaction writes the manifest and code, the plan row and the event" (ADR L39, L83) while "the console calls the same store function" (L74) and "the route and its handler do not change" (L72)

`executeVenueIssuance` opens and commits its own transaction (`store.ts:15,57`) and takes no outer transaction or hook. Called as designed, plan row and event are a second transaction: a crash between the two leaves minted codes that no plan row points to, which the venue can neither see nor withdraw and which count against nothing. The only path that keeps `store.ts` byte-identical is the savepoint route in 1.4 (cast, outer retry, rollback test). Editing the store instead changes a pinned hash (2.8), must keep the words `venue-console` and `VENUE_CONSOLE_ENABLED` out of the file including comments (`flags.test.ts:47-66`), and weakens "the same store function".

### 3.2 "A retry with the same request key finds the same manifest and mints nothing" (ADR L39, L82)

The store returns the earlier result only for a byte-identical manifest under the same `issuanceId`; anything else is `conflict` (`store.ts:20-24`). The manifest includes `issuedAt` and the code fingerprints. A naive retry (new time, new codes) therefore fails rather than returning the earlier plans, and the coordinator sees an error for a request that succeeded. The request key has to be resolved against `organisation_plans` before any code is generated, inside the write transaction, and one request key covers up to 25 plan rows, so the ADR's single `request key` column needs an ordinal and a hash of the request body to tell a retry from a reused key.

### 3.3 "A structural test pins ... that the console never imports the request signer" (ADR L72)

Only the first half exists (`flags.test.ts:69-78`). The guarantee the ADR gives as the reason the App "cannot sign a request to itself" is not enforced until the build writes the test (2.15).

### 3.4 "`redeemed` and `withdrawn` come from the existing canonical readback" and the plan row holds "the calendar day the couple started" (ADR L63, L66, L102)

The readback has no time in it and is all-or-nothing per issuance (2.4, 2.5). The day needs a new read of the couple's grant row that the ADR does not name, the only existing helper that reaches it returns the user and project (`canonical.ts:93-131`), and the list cost is four statements per code with table scans. As written the console either cannot show the day or reads more than ADR L63 allows.

### 3.5 "The code is read from `comp_codes` only at the moment a coordinator asks to copy or print it" (ADR L66) with delivery `email` (L63)

An emailed plan needs the code or a `/redeem/<code>` link (`review-fixture.ts:184-187`) at send and again at every resend, with no coordinator asking to copy anything. That is a third read moment, run by the server, and it puts the code into the email pipeline. `readCode` returns the whole row including `code` (`canonical.ts:49-55`). Either the sentence is amended to name send and resend, or email delivery cannot be built.

### 3.6 `organisations` holds "the eligibility window HQ supplies" (ADR L60)

A valid manifest needs `eligibility: { kind: "standard" | "founding" | "pilot", reference, startsAt, endsAt }` (`protocol.ts:17`, validated L55-62, `reference` pattern L76, 3 to 160 characters). The ADR's columns give the window only. The standing values (`pilot`, `active`, `payment_due`, `cancelled`) are a different vocabulary from the eligibility kinds. Without stored `kind` and `reference`, the console cannot build a manifest the store accepts; `venue-directory` must carry both.

### 3.7 "How long a started plan runs ... computed from the day the couple started and the wedding date the venue entered" (ADR L119) while section 5 is unapproved (L3, L126)

The term is the literal 548 in the type, the parser and the insert (`protocol.ts:19,56,77`; `store.ts:30`). Until founder question 4 is answered the venue-entered wedding date changes nothing, so the only true venue-side date is start day plus 548 days. The wedding date must not be an input to the shown date and the form must not say it protects the couple (the ADR says this itself at L126; L119 reads as if it were already an input).

### 3.8 "Use by day and by week, for all couples together" and "totals under the existing suppression rules" (ADR L102, L120)

The App has no such data (2.11). Measurement is consent-gated per user, so "three or more couples used their plans that day" would count only couples who enabled measurement. Reading it from Studio puts a second deployment in the path of the console, against Option 1's third stated advantage (L40), through a proxy that is enabled only for `internal_test`. Building an App aggregate is a new privacy surface the ADR does not describe. This part of section 4 cannot ship from existing sources.

### 3.9 `venue-directory` accepts "provision ... and invite its first owner; set standing and the eligibility window; read" and "HQ reads console-issued plans by licence code id and state through the signed read" (ADR L91, L93)

The existing signed `read` needs `issuanceId` and `manifestHash` (`protocol.ts:24`), neither of which HQ holds for an issuance born in the console. `venue-directory`'s read therefore has to enumerate issuance ids, licence code ids and states per sponsor, and it must do so without labels, addresses or codes. The verb list also has no way to re-invite an owner after the sole owner is erased (2.20), and no ordering rule for `set standing`, so a replayed older call could re-activate a cancelled venue.

### 3.10 "The console never writes into `signal-entitlements`" and console plans are "countable through the signed read only" (ADR L93, L131)

True of console code, but the App's existing daily sweep will write a `compliments` row into `signal-entitlements` for every started console plan, with the plaintext code as `sourceRef` and no sponsor attribution (2.14). HQ will hold entitlement rows for licence codes it never registered, by a path the ADR does not mention.

### 3.11 "Production migration ... separately authorised. This ADR authorises none of them" (ADR L143)

The drift check fails any pull request to main that carries a migration production has not applied (2.9). The console branch cannot merge to main green without the production migration the ADR withholds. Either 0048 is authorised and applied first as an additive, flag-dark migration, or the work stays off main (a release branch) until then.

### 3.12 "A venue keeps at least one owner" and "an erased staff member's entries stay and read 'a former member'" (ADR L68), `organisation_events.actor` (L64)

The first invariant cannot hold across erasure (2.20). The second needs a nullable actor plus an actor kind (2.17), new erasure statements for members, invitations (the invitee address is personal data) and events, and additions to the erasure residual and survivor test lists (per audit-tests map). None of the tables exist, so nothing in `account-erasure.ts` handles them today.

### 3.13 "A test fails if project content or a raw identifier reaches any venue response" (ADR L112)

`VENUE_FORBIDDEN_KEY_PATTERN` matches key names including `code`, `token`, `message`, `note`, `file`, `task` and `user_?id` (`model.ts:218-219`). The copy or print response is `{ code, link }` (`review-fixture.ts:184-187`) and must contain the code. The allowlist test needs one named exception for that action, and every other action result needs key names the pattern does not match (an error shape with `message` would fail it).

### 3.14 "Resolved on the server from the session and never from client input" (ADR L78)

Nothing in the ADR's columns stops a user belonging to two organisations. With two memberships the session alone does not choose one; a slug or id from the URL does, checked against membership. The sentence holds only if `organisation_members.user` is unique, or it must be read as "client input selects, the server verifies".

---

## 4. Decisions the implementation design must make, most consequential first

1. **How plan rows and the event commit with issuance, and the request-key scheme.** (A) outer transaction passed as the store's database, inner call becomes a savepoint: store untouched, needs a cast, an outer busy retry and a rollback test; (B) split the store: changes a pinned file and the ADR's "same function" claim; (C) two transactions with reconciliation: contradicts ADR L39; (D) plan rows first as intents. With it: one issuance per request or per plan, `(organisation, request key, ordinal)` uniqueness, a request-body hash, and the rule that the key is looked up before any code is generated.
2. **Source and write path for the start day and the `plan_redeemed` event.** Lazy copy on console read or a scheduled reconcile; the time zone of the day; whether the day survives the couple's erasure; the event carries a day, never the instant; the read returns a timestamp only and never the user or project.
3. **How 0048 reaches main.** Ask for production migration authority first (additive, dark), or keep the work off main. Keep the migration, ledger and receipt files in their own commit either way.
4. **Plan list read strategy.** Canonical readback per render, or terminal states cached on the plan row; an index on `comp_codes.notes` (touches a table the console does not own) or none; what the list shows when one issuance returns `conflict`.
5. **Eligibility on `organisations`.** Store `kind`, `reference`, start and end; who supplies them; behaviour when the window has lapsed; all standing rules wait on founder question 3.
6. **`venue-directory` contract.** Revision-ordered `set standing`; an enumerate read for HQ with no labels, addresses or codes; re-invite after an ownerless state; whether `provision` returns the accept link once while real email is unauthorised; what counts as `hq_view`.
7. **Email as a code-read moment.** Amend ADR L66 or drop email delivery; send-state machine beyond `none | sent | failed` (`model.ts:92`) for in-flight and unknown outcomes; code redaction on every log and error path before any code-carrying email.
8. **Event schema.** `actor_kind`, nullable actor with no cascading key, a handover kind, day-precision for couple-originated events, payload limits.
9. **Membership model.** One organisation per user or an explicit selection rule; surrogate member id; Clerk id for the deletion-tombstone check; erasure statements and test-list additions; erasure of invitee addresses.
10. **Invitation route and tokens.** Own root or nested under `/invite/`, with the return-path and Sentry redaction changes each needs; rotate on resend.
11. **Totals and use by day and week.** Withhold until a source exists, read from Studio, or build an App aggregate; `sharedTimeline` stays absent until a couple-consent model exists.
12. **The 548-day statement.** Show start day plus 548 days and say nothing about the wedding date until founder question 4 is answered.
13. **Staff in the shell.** Whether staff get a personal workspace on accept, what the shell shows them, where the sidebar entry appears; route segment and naming.
14. **Per-venue rate limit.** Counted in the database inside the issuing transaction, or Redis; numbers; behaviour when Redis is absent in production.
15. **Guard and test hygiene.** The signer-import pin; whether console issuance also requires the issuance secret to be configured; action-result key names against the forbidden pattern and the one handover exception; hash-pin refreshes and experience registry entries; the client JavaScript budget decision if the ceiling is approached.
16. **HQ consistency.** Whether the reconcile sweep should skip, or stop sending the code for, venue grants; how HQ recognises console-born plans.

---

## 5. Not read by the critic

- Studio code of any kind (`src/lib/redeem/lookup.ts`, `venue-fulfilment/canonical.ts`, `scripts/venue-fulfilment.ts`, usage ingest, HQ readers).
- `src/server/account-erasure.ts` apart from L352-364; `src/server/account-export.ts`.
- `src/server/tenant-scope-rules.mjs`; the tenant-scope gate script.
- `src/server/venue-issuance/handler.ts`, `src/lib/venue-issuance/service-auth.ts`, the issuance route (taken from the venue-issuance and signed-services maps).
- `src/server/email.ts` body and templates; `src/server/share-token.ts` function bodies; `writeSharedEntitlement`; `src/lib/redis-rate-limit.ts`; `src/lib/couple-access-term.ts`; the partner-stats route.
- `src/lib/venue-console/review-fixture.ts` after L200; `ensure-user.ts` outside L190-215.
- No page under `node_modules/next/dist/docs/` was read. No finding above depends on framework behaviour; the ui-shell and auth-server maps' framework claims (caching of membership reads, route conventions) stand unchecked by the critic.
- Nothing was executed in the App checkout: no tests, build, bundle measurement or migration.
