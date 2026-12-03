# Venue console: the build design

The one design the build follows. Written 2 December 2026 against the App at `feat-venue-console`, `86971d49` (clean tree). App paths below are relative to that checkout.

**How this document was made.** Three candidate designs (`design-invariants.md`, `design-journeys.md`, `design-operations.md`) were reviewed by three judges (`judge-correctness.md`, `judge-safety.md`, `judge-buildability.md`). All three judges ranked `invariants` first, so this document starts from it, fixes what the judges found after checking each finding against the code, and grafts in the other two designs' best ideas where they add no second mechanism. Where the designs disagreed, section 1.3 records the choice and the reason. Two judge findings were checked and **rejected** because the code says otherwise; they are recorded in section 1.3 so nobody re-applies them. The files named in this paragraph, and every other proof file this document cites by name (`prove-*.md`, `judge-*.md`, `design-*.md`, `critic-gaps.json`, `venue-map/*.md`, the spikes and probes under `attack-probes/`, `_work/` and the folder root, with their saved outputs), are committed by WP-RECORDS in `docs/projects/venue-console/evidence/` beside this document, after a public-repository content check (section 11.3). That folder is "the proof folder" below; a bare file name in a citation is a path inside it. Databases, generated folders and earlier drafts of this document are not committed (D59). On 3 December 2026 the folder was committed, the nine `venue-map/*.md` reports included after a full read and cleaning. The three candidate designs (`design-invariants.md`, `design-journeys.md`, `design-operations.md`, about 600 KB together) followed later the same day, in a second pass, once each had been read in full for the content check and cleaned. The test files and type-checked scratch the reports name are not committed, because the App's typecheck would pick them up. `evidence/README.md` lists every committed file, what was cleaned in it and what is left out (section 14.7).

How to read the citations. `path:line` means the line was read in this session or in the candidate design's session and re-checked where a decision rests on it. "Proof" means one of the seven reports in the proof folder (`prove-*.md`), which ran their checks on isolated databases. "Not verified" means nobody read or ran it. Where a document and the code disagree, the code wins and the text says so. Every choice in this document that the founder did not make is a **delegated decision** under the programme's delegation, never a founder approval, and the founder may overturn it. Section 13 lists every one with the single place in the code where a later answer lands.

Founder decided (2 December 2026): ADR-009 option 1; venue staff give plans and withdraw unstarted ones; 80 plans a year per venue, more at a reduced rate with no price given; the model is organisation, member, plan; the design direction, a hybrid of Register and Compliments. Founder decided (3 December 2026, in chat): asked "Does your 80 plans a year replace Studio's 'every booked couple, unlimited' terms?", he answered "Yes, 80 replaces it" (F21, answered; the amending record of the commercial terms is drafted for his review on the Studio draft branch `feat/venue-allowance-terms`, and its review by him and merge is a release precondition); and he locked the look to Ink: "Also, we are going to go with ink, the recommendation. So let's make sure that's locked in, and any more kind of work gets done to that one. That's my chosen one." (quote 14 in the lab's `lock.md`, recorded by commit `c44f4918` on the App branch `design/venue-console-directions` with `elevate.config.json` switched to Ink's measured lock in the same commit); and, asked "Until you settle the legal basis, should couples get their plans by link only?", he answered "Yes, link only for now" (plans reach couples as a link and a code; F18 itself stays open, and couple email stays built and switched off, D34). The same day he sent design input for the gift moment, a Signal Studio card, ticket or invitation with world-class animation across the venue's give, the couple's email and the redeem page; it is being explored on the App branch `design/venue-console-gift`, with no pick made (section 14.7). The venue console is dark throughout, built to the lab's `visual/SPEC.md`; the rest of the App is unchanged (section 11). Not decided: ADR-009 section 5 (the term stays 548 days) and the founder questions, which are the union of two lists: ADR-009's questions 2 to 9 (Studio `docs/architecture/ADR-009-venue-console.md:147-155`) and the HQ decision record's eight (Studio `content/hq/decisions/venue-console-2026-12-02.md:105-119`). Section 13.2 maps one list onto the other and adds the questions the adversarial review raised (F18 to F21) and the steps the completeness critic found (F22 to F26).

Work package ids used throughout: `WP-RECORDS`, `WP-DB`, `WP-RULES`, `WP-BASE`, `WP-PLANS`, `WP-STAFF`, `WP-DIR`, `WP-READS`, `WP-ERASE`, `WP-ACTIONS`, `WP-PAGES`, `WP-SCREENS`, `WP-PROOFS`, `WP-REGISTER`, `WP-UI-INTEGRATE` in the App, and `WP-HQ` in Studio (section 11). `WP-ROUTES` and `WP-INTEGRATE` in earlier drafts are now `WP-ACTIONS` plus `WP-PAGES`, and `WP-REGISTER` plus `WP-UI-INTEGRATE` (section 14, buildability-2).

Amended after an adversarial review (section 14.1 to 14.3) and, on 3 December 2026, after a completeness critic and two closure reviews (section 14.4, which lists each gap and finding and what changed), after the review of WP-DB (section 14.5), and with the founder's two answers of 3 December 2026 and the proof folder (section 14.7).

---

## 1. Decisions

### 1.1 What must never happen, and the one place each is enforced

Each invariant has one enforcement point and one named test. Where a second mechanism exists it is named as a backstop and is not relied on.

| # | Invariant | Enforced in exactly one place | Proved by |
|---|---|---|---|
| I1 | A venue can never read or change another venue's anything | `src/server/venue-console/scope.ts`: every console service takes a `VenueScope` (a branded value only `resolveVenueScope` can make) and every statement on an `organisation_*` table is built with `inOrganisation(column, scope)`, which throws on an empty id. No service accepts an organisation id as a string. | `tenant-isolation.test.ts`: "another venue's ids read as not found and change nothing" |
| I2 | No response or log carries a code, a fingerprint, a project, a user id or a couple's account address | `src/lib/venue-console/view-model.ts`: every venue-facing object is built key by key by a builder with a key allowlist. The one deliberate exception is `revealHandover`, the only function that returns a code. Logs: `logVenueFailure` in `failure.ts` is the only log call in the console and writes a fixed string and the error's name; outside the console, the entitlement sweep's failure line is cut to the error's name as well (D51). Backstop, not relied on: `src/lib/sentry-scrub.ts` gains the venue code shape and the invitation token shape; the Node and edge inits gain `beforeSendTransaction` and `beforeSendSpan`, and the browser init gains `beforeSendTransaction` with its lazy scrubber and drops its standalone interaction spans through `ignoreSpans`, so no browser span reaches Sentry unscrubbed (decision 28, D44). URLs: a visit to `/redeem/<code>` is handed off before Clerk runs, so the code rides in no `redirect_url` and no Clerk handshake URL, and `/redeem` and `/invite` are outside analytics (decision 38) | `payload-allowlist.test.ts`: "no venue response carries a forbidden key or a sentinel value, at any depth"; `log-custody.test.ts`: "a failing issue logs no code, address or label"; `sentry-scrub.test.ts`: "a bare venue code is redacted", "a transaction named for a redeem path is scrubbed"; `redeem-handoff.test.ts`: "a code visit is handed off before Clerk with a Location that holds no code" |
| I3 | Issuance cannot happen without an authorised member, a permitting standing, both switches and the limit | `decideIssue` in `src/lib/venue-console/policy.ts` is the only producer of an `IssuePermit`, and `mintPlans` in `issue.ts` (the only console caller of the store) cannot be called without one. | `issue-gate.test.ts`: "each missing condition alone refuses with its own reason and writes nothing" |
| I4 | The plan, the capacity and the event commit together or not at all | One `BEGIN IMMEDIATE` transaction in `givePlans` (`issue.ts`), with the store joined through `executeVenueIssuanceOnce` on a savepoint. | `issue-atomicity.test.ts`: "a failure in any of the four tables leaves all four empty, and the same request then succeeds" |
| I5 | A venue always keeps an owner | `applyMembershipChange` in `members.ts`, the only code that updates or deletes `organisation_members` outside erasure, calls `wouldLeaveNoOwner` (`src/lib/venue-console/model.ts:60-68`) inside its transaction. Erasure is the one stated exception (I6). | `last-owner.test.ts`: "two owners removing each other at once leave exactly one" |
| I6 | Erasure is never blocked | Migration 0048: no column references `users`, no trigger exists on the five tables, nothing cascades. Erasure and export read the console tables, so code carrying the section 8 edits runs only where 0048 is applied (release order, section 2.5). An invitation cannot be accepted once erasure has started (section 5.9, step 0). | receipt proofs `no-user-foreign-keys`, `no-triggers`; `erasure.test.ts`: "erasing a sole owner succeeds with foreign keys on"; `invitations.test.ts`: "an acceptance after erasure starts finds nothing" |
| I7 | The console being off never breaks a plan or a redemption | Import direction: redemption, the term and the issuance store never import console code or read its switch. | `src/lib/venue-console/flags.test.ts:47-66` (list extended); `flag-off.test.ts`: "with the console off a plan given earlier still redeems" |
| I8 | A retry never mints a second plan | Unique index `organisation_plans_request_unique (organisation_id, request_key, request_ordinal)`. The lookup at the top of the transaction is the fast path; the index is the guarantee, and I4 means a violated index also undoes the codes. | `idempotent-retry.test.ts`: "the same request twice gives one plan, one event and an equal result" |
| I9 | The record is append-only and holds no address, code or fingerprint | `recordVenueEvent` in `events.ts` is the only inserter; nothing updates or deletes `organisation_events` except the two erasure statements. The table's CHECK allows only a JSON object of 69 characters or fewer (too short to hold a 64-character hash), written only in the characters the writer can produce (ASCII letters, digits, `_`, `{`, `}`, `"`, `:` and `,`). So an `@`, a `-`, a `.`, a space or a backslash escape is refused, and a code, a token or an address in its usual written form cannot be stored. It is a tripwire for whole-value leaks, not a defence against deliberately re-encoded data. | `events.test.ts`: "the record only grows, and a payload with an address or a code cannot be stored" |
| I10 | The redeeming account can never be written to a console table | `organisation_plans` has no user column. `organisation_events` CHECKs: a user id is allowed only when `actor_kind='member'`, and `plan_redeemed` must have `actor_kind='couple'`. | migration test: "a redeemed entry with a user id is refused by the table" |
| I11 | A started plan cannot be withdrawn | The issuance store (`src/server/venue-issuance/store.ts:44`, `:51`), unchanged. The console only maps `already_claimed` to `already_started`. | `withdraw.test.ts`: "a started plan refuses withdrawal and stays started" |
| I12 | Venue membership never becomes project membership | No console module imports `workspaceMembers`, `pendingInvites` or `workspaces`. | `structure-server.test.ts` (P7, registered by WP-REGISTER, D43): "console code never touches project membership" |
| I13 | Removed staff lose access on their next request, and a demoted one loses the capability on their next write | `resolveVenueScope` reads the member row on every request; `reproveVenueScope(tx, scope, action)` reads it again as the first statement of every write transaction and checks the capability against the fresh role before any other read. Nothing caches a role. | `roles.test.ts`: "a removed member's next read and next write both find nothing"; "a member made a viewer after the page loaded cannot replay a give" |
| I14 | A small number is never shown | `behaviourTotal` and `venueRate` (`model.ts:253-263`, edited in section 6.3) are the only constructors of a shown total or rate; the insights builder accepts nothing else. | `suppression.test.ts` |
| I15 | A couple's start is a day, never a time | `organisation_plans.started_on` is a text day with a GLOB CHECK; the only instant beside it (`start_observed_at`) is the console's own clock and no view builder has a key for it. When `started_on` is null because the couple's account was erased before the console looked, the builder fills the same `startedOn` key with the UTC day of `start_observed_at`, so the view has the same keys and the same nulls either way (delegated decision D35, founder question F19). | migration test; `payload-allowlist.test.ts`: "a plan started then erased has the same key and null pattern as one that was not erased" |
| I16 | An invitation token is never stored or returned | `organisation_invitations.token_hash` CHECK: 64 lowercase hex characters. A token is 47 characters with a prefix, so the plaintext cannot be stored there. No result type has a key for it. | migration test: "a plaintext token cannot be stored"; `invitations.test.ts` |

### 1.2 The decisions

One line each: the choice, the reason, the alternative rejected. All are delegated decisions unless marked "founder".

1. **Transaction mechanism: option B2.** Split `src/server/venue-issuance/store.ts` into the existing `executeVenueIssuance` (lock retry around one attempt) and a new exported `executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, ...)` with no retry. The console opens one outer immediate transaction and calls the single-attempt function with its transaction object, which libSQL turns into a savepoint. Reason: one commit for codes, receipt, plan rows and events, with the store's body unchanged (proof: `prove-atomicity.md`, B2 section; precedent for a narrow in-transaction export at `src/server/venue-issuance/erasure.ts:14`, nested transaction at `src/server/account-erasure.ts:358`). Rejected: two transactions made safe by replay (not atomic, ADR-009 line 39); a cast of the transaction to `VenueIssuanceDb` (kept only as the written fallback, the typed adapter in the proof). This corrects ADR-009 line 74, which names `executeVenueIssuance`: the console calls its single-attempt sibling in the same file.
2. **One manifest per plan, not per request.** A batch of N is N single-code manifests issued inside the one outer transaction. Reason: every later read or withdrawal of one plan costs four statements instead of four per code in the batch (`src/server/venue-issuance/canonical.ts:56-83` loops every code in a manifest), one damaged code blanks one plan and not twenty-five, and a per-plan term stays possible if ADR-009 section 5 is ever approved. The unique index `organisation_plans_issuance_unique` makes this structural. Rejected: one manifest per request (fewer statements at issue, about 155 against about 283 for 25, with the breakdown in section 5.2, but the costs above). Verified in this session: several nested transactions in a row inside one outer libSQL transaction commit together and roll back together, including after earlier savepoints were released (`spike-sequential-savepoints.mjs` in the proof folder; output in section 12, R1).
3. **Request key.** The form carries a server-rendered key (`[A-Za-z0-9_-]{16,128}`, the shape of `validRequestId`, `src/lib/conversations/contracts.ts:94-96`). Issuance ids and licence code ids are random and are stored on the plan row beside the key and the plan's position in the request. A retry with the same key and the same content returns the same plans and writes nothing; the same key with different content returns `invalid`. Reason: I8 has one enforcement point, the unique index. Rejected: deriving the issuance id from the key (a second mechanism for one invariant, and it makes an issuance id computable from a form field).
4. **`started_on` and the redeemed entry.** `reconcilePlans` in `src/server/venue-console/reconcile.ts` is the only writer of `started_on`, `start_observed_at` and the `plan_redeemed` entry. The day is the UTC calendar day of `entitlements.started_at` (`src/server/db/schema.ts:982-984`), read as milliseconds from the Drizzle `Date` (`row.startedAt.getTime()`), never as seconds; "today" for "time left" is the Irish calendar day (`calendarDateInTimeZone`, `src/lib/planning/dates.ts:67`, with `Europe/Dublin`, the value of `VENUE_TIME_ZONE` at `src/lib/account/instrumentation/call-site.ts:15`). Reason: redemption may not import console code (`flags.test.ts:47-66`); the UTC day is never later than the Irish day, so `runsUntilAtLeast` (UTC day + 548) never promises a day past the term the store wrote, where the Irish day + 548 could over-promise by one day for a start between 23:00 and 24:00 UTC in Irish summer time; and the couple's own expiry line is formatted in `Europe/London` (`src/components/redeem/redeem-expiry-date.ts:5`), not in Irish time, so no zone matches it exactly and the conservative day is the safe one (proof: `prove-started-day.md`). Accepted cost: a plan made at 23:10 UTC on 2 June (00:10 on 3 June in Dublin) and started at 23:20 UTC reads "made 3 June, started 2 June". `daysToStart` (section 3.1) measures from the UTC day of the creation instant and clamps at 0, so the typical-days figure is never negative. Rejected: writing it during redemption (breaks I7); the Irish day for the start (over-promises, above).
5. **Eligibility block.** `kind` is the commercial type HQ supplies (`standard`, `founding`, `pilot`); `startsAt` and `endsAt` are the window HQ supplies; `reference` is composed by the console as `venue-console:v1:<sponsorId>:r<terms revision>`. That fits the protocol's reference pattern `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/` (`src/lib/venue-issuance/protocol.ts:76`) for every sponsor id the protocol allows (`/^[A-Za-z0-9_-]{1,96}$/`, `:71`): the character class holds `.`, `_`, `:`, `/` and `-`, and the longest reference is 17 + 96 + 2 + the revision's digits, under 160. Checked in this session by running the regex on references with underscores (all accepted), and by `judge-buildability.md`, which ran `parseManifest` on three such references (`_work/judge-ref-probe.ts`). The policy module checks the window before the store is called and gives a typed reason; a store `invalid` is then a fault. Reason: the App holds no payment evidence, the reference names which HQ terms the plan was given under, and HQ can resolve a sponsor id but not the App's internal organisation id (proof: `prove-studio-side.md`). Rejected: a payment event id (the App cannot verify one); the App's organisation id in the reference (operations; HQ cannot resolve it, and it rested on a misreading of the pattern, section 1.3).
6. **Allowance.** `organisations.allowance` is NOT NULL (0 to 10,000). The year starts on the venue's joined day and renews on its anniversary. A plan counts when its Irish-calendar creation day is inside the year and it has not been withdrawn; a withdrawn plan is by construction unstarted, so withdrawing returns it, and a started plan always counts. At the limit giving is refused whole (no partial batch) with `limit_reached`, the number left and a plain way to ask for more; nothing already given changes. HQ raises the number through `venue-directory`. All of it lives in `src/lib/venue-console/policy.ts`. Reason: the limit always exists, so I3 cannot be bypassed by an omitted value. **Conflict named:** ADR-009 line 56 lists the allowance as nullable, and `shownAllowance` (`model.ts:80-82`) and `review-fixture.test.ts:69-73` assume "no allowance". The founder's 80 a year supersedes that; the fixture test is updated in work package WP-RULES. **Second conflict named:** Studio's commercial terms say the opposite of a blocking cap: `contracts/commercial-terms.v2.json:96-98` records `activationAllowance: "unlimited"` and `fairUseBehaviour: "notify_never_block"`, and `:108` records that D-020 resolved the allowance as "every booked couple, unlimited" (read in this session); Studio's `venue-edition.ts` follows those terms (cited by the review, not re-read). The founder decided "80 plans a year, more can be bought at a reduced rate" in chat on 2 December 2026; that decision is not in question. On 3 December 2026, asked whether his 80 a year replaces Studio's "every booked couple, unlimited" terms, he answered "Yes, 80 replaces it" (chat; founder question F21, now answered). The amending record of the commercial terms is drafted for his review on the Studio draft branch `feat/venue-allowance-terms` (at `b8306482`: D-033, the HQ record `venue-allowance-2026-12-03.md` and `contracts/commercial-terms.v3.json` as a draft not in force). Until that record is reviewed by him and merged, the 80 is shown and enforced on isolated test data only, and no real venue sees or is limited by it (F21, section 13.2; risk 18). Rejected: null meaning "no limit" (an operator omission would silently remove the cap).
7. **Standing.** `pilot` and `payment_due` do not pause giving; `cancelled` refuses give, resend and reveal with `standing_closed`, and permits withdraw. One function decides it, `standingPermits(action, standing)` in the policy module, called from `decideIssue`, the resend path and reveal. Standing never blocks withdraw, staff changes or redemption: a couple who already holds a code can still start (ADR-009 question 3 and HQ question 4 are open; this is the running default). Reason: a closed venue should not keep handing out codes by another route, and the old `standing_closed` sentence ("Plans already given still work") promised couples something nobody decided. Coordinators and viewers are shown `active` in place of `payment_due` and `pilot` (billing is the owner's business, `billing.manage` in `model.ts:20-30`; `standingShownTo` in section 3). In the policy module.
8. **Per-venue rate limit.** Counted in the App database inside the write transaction, from the venue's own rows: at most 50 plans made by one venue in any rolling hour (`RATE_MAX_PLANS`, `RATE_WINDOW_MS`), 60 plan emails an hour (`SEND_MAX_PER_HOUR`), 120 code reveals an hour (`REVEAL_MAX_PER_HOUR`, counted from `plan_handover_read` entries) and 20 staff invitations an hour (`INVITE_MAX_PER_HOUR`, counted from `staff_invited` entries). The reveal and invitation limits come from `design-operations.md` decision 9: a taken-over staff account can otherwise read every unstarted code in a few minutes, or send invitation email without end through cancel and invite. They are abuse guards, not the commercial cap (ADR-009 line 81). Reason: `checkAttemptLimit` allows everything outside production without Redis and refuses everything in a production build without it (`src/lib/ratelimit.ts:19-22`; without Redis in production `checkFixedWindow` answers with a refusal, `src/lib/redis-rate-limit.ts:46-47`; both read in this session), so it cannot be rehearsed or trusted here. Rejected: the Redis limiter.
9. **Flags.** `VENUE_CONSOLE_ENABLED` (existing, `src/lib/venue-console/flags.ts:21-51`) gates the shell entry, every console page, the venue branch of the invitation page and every console action. `VENUE_ISSUANCE_ENABLED` plus `VENUE_ISSUANCE_ENVIRONMENT` gate give and withdraw only, read through one new function `resolveVenueIssuanceSwitch` in `flags.ts`, computed exactly as the signed route does (`src/app/api/internal/venue-issuance/route.ts:9-14`). `VENUE_DIRECTORY_ENABLED` (new, exactly `"true"`, off everywhere by default) gates only the directory route and does not depend on the console switch, so HQ can provision before the console is shown; while the console's writes are closed, provisioning and `invite_owner` write their rows but send no email (the invitation reads `unsent`), so nobody is invited into a console they cannot open (section 5.13). `VENUE_STAFF_EMAIL_ENABLED` (new, exactly `"true"`, unset everywhere) gates staff invitation email and nothing else (decision 39, D49). None is read by redemption. The console switch's default changes: when `VENUE_CONSOLE_ENABLED` is not set it is on only when `NODE_ENV` is not `production`, `TASKS_AUTH_TOKEN` is unset and `TASKS_DATABASE_URL` is unset or starts with `file:`; an explicit setting always wins. Reason: a preview or hosted test deployment built in development mode with a remote database must not open the console by accident (`flags.ts:35-39` today keys on `NODE_ENV` alone). Section 7.4 has the table.
10. **Typed address.** `organisation_plans.recipient_email` is nullable and removable. `removeTypedAddresses(database, { cutoffMs })` in `retention.ts` nulls it for plans started or withdrawn at or before the cut-off. The recommendation is 30 days (`RECOMMENDED_ADDRESS_RETENTION_DAYS`), which is **not decided**: nothing schedules the function and no screen states a period. The request hash deliberately excludes the address so that removing the address leaves nothing to check a guess against (so there is nothing to null beside it; operations' "null `request_hash` too" is not needed). The address is sent to the venue only while the plan can still be emailed (not started, not withdrawn); after that `recipientEmail` is null in every view (`shownRecipient` in `view-model.ts`). Reason: nothing a venue can do needs it then, and `prove-started-day.md` recommends not showing it on started plans; `design-journeys.md` did the same. The brief allows showing it, so hiding it is a narrowing, not a gap.
11. **Invitations.** The token is `org-` plus 43 base64url characters from `generateShareSecret()` (`src/server/share-token.ts:72-74`); only its SHA-256 is stored; it leaves the server only inside the email. Expiry is 7 days (the project invite's period, `src/server/db/schema.ts:1869`). Sending again rotates the token, because a hash cannot be re-sent. Acceptance requires the signed-in person's Clerk verified primary address to equal the invited address after lowercasing both (the project rule, `src/server/actions/settings.ts:785-805`), deletes the invitation row and inserts the member in one transaction. The link is `/invite/<token>`, the only shape that survives the sign-in round trip (`src/lib/auth/invite-intent.ts:2-6`); the existing page gains one branch on the token's shape and renders a separate venue component. Sentry's path rule redacts `/invite/<token>` (`sentry-scrub.ts:72-75`) but not the token inside an encoded `redirect_url` or on its own, so `CREDENTIAL_SHAPE` also gains `org-[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])`, outside the `\b` group (decision 28). A bare project invite token, which predates the console, stays unredacted and is named in risk 11. Rejected: a new public path (more pinned files to change: `src/proxy.ts`, `invite-intent.ts`); venue wording inside the project invite page (its copy is scanned by `src/server/venue-never-a-collaborator.test.ts:264-291`).
12. **Insights that are real today.** From the venue's own rows: plans given, started, waiting, withdrawn; the share started; the share started by how the plan was given; the typical number of days from giving to starting (median, shown from five started plans). From `sponsored_use_intents`: for each closed Irish day in the last 35, whether three or more couples used their plan, and the same per week. That read is built and tested, but **no venue is shown it** until the founder answers the use question in section 13 (a couple-facing notice and control does not exist): `USE_MARKS_SHOWN = false` in the policy module. Not real and not built: a year of weekly history (events are kept 35 days), "added a date", "active this month" as a count, the shared timeline, anything about one couple (proof: `prove-use-source.md`).
13. **One venue per person.** Unique index on `organisation_members(user_id)`. Reason: the venue is then a function of the session alone, so "resolve the venue on the server, never from client input" has no selector to get wrong. Rejected: several memberships with a server-verified selector in a cookie or the URL. Cost: a person who works for two venues needs two accounts. Dropping the index later is a forward migration plus a reviewed change to 0048's `continuousProofIds` (the `one-venue-per-person` proof stays continuous on purpose, so the drop fails `db:contract` until that proof is retired), with a `drizzle/MIGRATIONS.md` note and a regression test, as was done for 0017 and 0024 (`drizzle/MIGRATIONS.md:144-158`).
14. **Email is a third moment the code is read.** ADR-009 line 66 says the code is read only when a coordinator asks to copy or print. Sending the couple's email needs the link, so `send.ts` also reads it. Both go through one module, `code-custody.ts`, the only console file that may import `readCode` (`canonical.ts:49-55`).
15. **Reveal is an explicit action, not part of a page load.** `revealHandoverAction` returns `{ code, link }` and writes a `plan_handover_read` entry first; if the entry cannot be written the code is not returned. Reason: a page render must not put a bearer code in an RSC payload or write an audit entry on GET (the redeem page redeems on a signed-in GET, `src/app/redeem/[code]/page.tsx:47-54`, so the link is never rendered as something staff click).
16. **Server actions for every console write; a route handler only for HQ.** Actions are session-bound, origin-checked by the framework and dispatched one at a time per client (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md:26-32`, `:76-95`); HQ has no session, so it keeps the signed-route pattern.
17. **Enumerations in SQL only where an unknown value changes who may do what** (role, standing, environment, delivery, send state, actor kind, eligibility kind). Event kind and organisation kind are shape-checked only, so a new entry kind is a code change and not a table rebuild.
18. **Events carry an optional subject for staff changes** (`subject_user_id`, allowed only for `staff_role_changed` and `staff_removed`), so an owner can read who was changed. It is nulled on erasure like the actor.
19. **No venue export in v1.** The staff member's own data export gains a `venueStaff` section (section 8); a venue downloads nothing. Reason: one fewer payload surface to hold inside the boundary.
20. **HQ's support view** is recorded once per signed `read_plans` request that says `reader: "operator"` and starts at the first page; a `reconcile` read writes nothing.
21. **The console stays off `main`** until a production migration is authorised and applied: the `prod migrations current` job fails any pull request to `main` that carries 0048 (`prove-critic-followups.md`, citing `.github/workflows/db-migration-drift.yml`; not re-read; `scripts/db/check-prod-migrated.mjs:20-37` compares production with the ledger). The order is the App's own migration release order (`DEPLOY.md` section 4), summarised in section 2.5: 0048 travels first as a migration-only candidate, and no console runtime code reaches `main` until a production readback shows 0048 applied. Applying it to production is a founder action (founder question F17).
22. **Which pages a role has is one function, `placesFor(role)`.** A coordinator reads Team (names and roles only) and Account (read only), as the locked design draws; a viewer has Home and Insights and no couple. Reason: the model has no capability for reading the staff list (`model.ts:20-30`), and one function is one place to get it right. Rejected: a new `staff.view` action in the model (a wider change to a file three tests pin) and hiding Team from coordinators (departs from the locked design for no privacy gain, since staff are not couples).
23. **Withholding runs in pairs, one way.** `venueRate` also withholds when the numerator is under three (the lab and ADR-009 section 4 already read it that way; the code did not, `model.ts:259-263`). `waiting` is withheld whenever `started` is, and the two delivery splits are shown together or not at all. Reason: a withheld figure the page lets a reader work out by subtraction is not withheld. Not included: withholding a shown figure because its remainder is under three, which is founder question 6.
24. **The shelf on Home is not suppressed for owners and coordinators.** It counts the plan lines that same reader is sent. A viewer never receives it. Rejected: suppressing it (it would hide from a coordinator a number they can count on the next screen). Recorded as delegated decision D36 and cross-referenced from founder question 6, because it is the one shown count that the withholding rule does not cover.
25. **Use is shown as marks and only when four things are true:** `USE_MARKS_SHOWN` is true in the policy module (false in this build, a founder question), capture is on for the deployment, a counted-from day is configured (`VENUE_USE_COUNTED_FROM`), and the venue has five started plans. Otherwise the view says not counted or too few. Weeks are yes or no, never numbers. Reason: `prove-use-source.md` sections 2 and 4, and `judge-safety.md` (journeys' numeric weeks expose one couple's activity when three have started). The constant comes from `design-operations.md` (`showUseMarks: false`): a server setting is a deployment act, a constant needs a reviewed code change, which is where a founder answer belongs. Nothing here switches capture on.
26. **The loading screen is role-neutral** and the segment has no data-reading layout. Reason: a skeleton of the plan list must not be shown to a viewer, and a layout that reads the role would block the loading fallback (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md:88-93`, cited from `venue-map/ui-shell.md` section 9). Rejected: resolving the role in a layout.
27. **Withdraw stays available when the standing is cancelled; resend and reveal do not.** A withdrawal only ever reduces what a closed venue has outstanding. Resend and reveal hand a code out again, so a cancelled venue is refused them with `standing_closed` (decision 7). The lab switches all three off; this keeps withdraw, and the lab line is named to the design owner (section 12).
28. **A bare venue code is redacted at the telemetry boundary.** `src/lib/sentry-scrub.ts` adds the code shape `VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[same]{5}` (the alphabet of `protocol.ts:89`) to `CREDENTIAL_SHAPE` (`sentry-scrub.ts:59-60`), which `redactSensitiveText` applies first, "the one string transform used at every telemetry/logging boundary" (`:85-102`). Reason: path redaction covers `/redeem/<code>` (`:72-75`), but not the sign-in round trip, where the path travels URL-encoded inside `redirect_url` (`%2Fredeem%2FVENUE-...` has no literal `/`), and not a code interpolated into an error message by a lower layer (`judge-safety.md`, code fact 3; `prove-critic-followups.md`, custody). The brief says codes never reach Sentry. Taken from `design-journeys.md`. Rejected: leaving it out because the path rule exists (`judge-buildability.md`); the encoded `redirect_url` is a concrete path the path rule misses. **Corrected after the adversarial review:** `beforeSend` sees errors only. Transactions and spans go through `beforeSendTransaction` and `beforeSendSpan`, which no init sets today (`src/instrumentation-client.ts:34`, `src/instrumentation.ts:26`, `:36`, read in this session, all with `tracesSampleRate: 0.1`). The browser init already avoids this by not starting at all on an analytics-excluded path (`instrumentation-client.ts:19-27`), but `/redeem` and `/invite` are not excluded today (decision 38 adds them), and the Node and edge inits have no such guard. So the Node and edge inits each gain `beforeSendTransaction`, which scrubs the whole event (the transaction name, `request.url`, the `Referer` header, `contexts.trace.data`, and every `spans[].description` and `spans[].data`), and `beforeSendSpan`, which scrubs one span the same way. The browser init gains `beforeSendTransaction` only, written like its `beforeSend` (`instrumentation-client.ts:34-43`): async, importing the scrubber lazily, and answering `null` if the import fails. It gets no `beforeSendSpan`, because in `@sentry/core` 10.51.0 that hook is synchronous (`build/types/types-hoist/options.d.ts:574`, `(span: SpanJSON) => SpanJSON`) and `client.js:1052-1053` calls it without awaiting, so a browser `beforeSendSpan` would need a static import of the scrubber, about 2.9 KB minified and 1.4 KB gzipped (`attack-probes/last-reader/scrub-size.out.txt`), in every page's bundle against 2.5 KB of headroom (risk 1). `beforeSendTransaction` may return a promise (`options.d.ts:588`) and already sees a browser transaction's `spans[]` and `contexts.trace`; what it cannot see is a standalone browser span, which `createSpanEnvelope` passes through `ignoreSpans` and `beforeSendSpan` only (`envelope.js:117-136`). With the App's options the one standalone browser span is the interaction (INP) span that `browserTracingIntegration` records by default (`browserTracingIntegration.js:34`), named after the element pressed, its id, classes and its `aria-label`, `type`, `name`, `title` and `alt` attributes (`inp.js:110`, `utils/browser.js:113`). So the browser init also sets `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which the Next client init merges with its own patterns (`client/index.js:78-86`) and the envelope applies to standalone spans, dropping them at no bundle cost; and the console never puts a code or a link in an element attribute (section 7.3, rule 2, P21). No browser span reaches Sentry unscrubbed (D44, amended after the second closure review, which found that the earlier text accepted one as a residual against the brief). `CREDENTIAL_SHAPE` also gains the invitation token shape (decision 11). Cost: four pinned files (`critical-fixtures.json:2971-2972`, `:2754`, `:2755`), and `src/instrumentation-client.ts` is loaded by every route, so WP-PROOFS runs `corepack pnpm build` and `corepack pnpm perf:budgets` in its done-when.
29. **Authorise before any read inside a write.** `reproveVenueScope(tx, scope, action)` is the first statement of every write transaction and checks the capability against the fresh role, before the request-key lookup or any other read. Reason: a member demoted to viewer between page load and submit must not replay a give and receive its lines (`judge-safety.md`, attack 1; operations' order).
30. **The browser matrix keeps the console off.** `experience/playwright.config.ts` is not edited. Its web server runs a production build with no `VENUE_CONSOLE_ENABLED`, so the console is not found there, which is what a release would show; its own comment pins surfaces the release keeps disabled off (`experience/playwright.config.ts:73-76`). The console's screens are proved by their own fixture runner (`experience/venue-console/`, components rendered with review data, as `experience/home-overview/` does) and by a rendered route check in development, where the switch defaults on (`flags.ts:38`). Rejected: setting the switch on in that config (`design-operations.md`), which would make the release matrix cover a surface the release keeps off.
31. **The store split keeps `store.test.ts` unchanged.** The new cases for `executeVenueIssuanceOnce` go in a new file, `src/server/venue-issuance/store-once.test.ts`, so only the `store.ts` pin moves (`critical-fixtures.json:3680`). The couple-erasure case for a plan row lives in the console's own `erasure.test.ts`, so `src/server/venue-issuance/erasure.test.ts` (pinned at `:3675`) is not edited either. Taken from `design-operations.md`.
32. **Reconcile is bounded.** One hint statement per page load, then at most `RECONCILE_CONFIRM_MAX = 25` hinted plans confirmed through the canonical readers, oldest first; the rest settle on the next load. Reason: a page load must not run an unbounded number of statements (`design-operations.md`, bounded reconcile and `read-cost.test.ts`). Rejected: operations' rotation over every unsettled plan with a new `start_checked_at` column (up to 150 statements a load to find nothing, and a sixth column to keep); journeys' unguarded join (fails on free-text notes, section 1.3).
33. **Every lab state has an address in review mode, and so does every server state the lab has not drawn.** `REVIEW_STATES` gains `given`, `loading`, `pilot`, `email-held`, `limit-reached` and `use-counted`, and `REVIEW_ADDRESSES` in the fixture lists every address with the state it renders (section 7.5, D46). Taken from `design-journeys.md`. The `given` state renders the same page a live give lands on, `/app/venue/given/<request key>` (D47), so review proves the screen people see. That page never reveals a code by itself: the reveal is always a press (decision 15), never on arrival (`judge-safety.md` on journeys' `?given=1`).
34. **The staff member's own export holds no identifier.** The `venueStaff` section carries the venue's name, the role and dates, never an organisation id (section 8.2). Taken from `design-journeys.md`; the brief's payload rule names raw identifiers in exports.
35. **Pages import the database client statically.** In review mode `src/server/db/index.ts` binds to an in-memory client and never the configured one (`:28-46`), so importing it is safe. Rejected: dynamic imports in every page (`design-operations.md`), a second mechanism for something the module already guarantees.
36. **"Sent" is one state.** A send the provider did not accept is `send_failed`, whatever the reason. Rejected: operations' `address_refused` and `not_sent` split, which classifies the provider's error text, whose wording nobody verified, and needs a column for it.
37. **The couple's email comes from the App's one sender, with the venue named in the body.** `sendEmail` sends from `RESEND_FROM` or "Signal Tasks" (`src/server/email.ts:8`); the console does not change that and no screen promises a sender line. The email preview shows To and Subject only, with no From and no "Sent by" line (WP-SCREENS rule, asserted by `venue.mjs`). Who the couple's email appears to come from is a founder question (F11 and HQ question 5). This decision governs over any lab or lock text that draws a sender line. A pinned edit to `email.ts` that lets the console pass its own `from` is a follow-up for when F11 is answered, not part of this build: couple email is held anyway (decision 39).
38. **A code never travels inside another URL, and the couple's arrival pages are outside analytics.** Every document GET for `/redeem/<code>` is answered by `src/proxy.ts` before Clerk runs: on the branch of `proxy()` that calls `productionProxy` (Clerk configured, outside review mode, `proxy.ts:270-293`), just before that call, it sets a cookie holding the code (httpOnly, Secure, SameSite=Lax, Path=/redeem, about 30 minutes) and answers 303 to `/redeem/continue` with `Referrer-Policy: no-referrer`. It does not ask whether the person is signed in, because that is not known before Clerk runs. Reason for "before Clerk" (corrected after the closure review): `clerkMiddleware` authenticates a request before calling the handler and returns any handshake redirect without calling it (`@clerk/nextjs` 7.3.2, `clerkMiddleware.js:114-127`, `:222-229`), and the handshake URL carries the full current URL as its `redirect_url` (`@clerk/backend` 3.4.6, `chunk-MZVAUZ44.mjs:5526-5530`). A document GET is handshaked when the client cookie is present and the session token is missing or expired (`:6157`, `:6249-6256`), when a development instance has no dev-browser token (`:6144`), and when a signed-in person's click carries a cross-origin Referer (near `:6187`). A signed-in couple opening the link from an email after the 60-second session token has lapsed is the ordinary case, so a handoff placed after `auth()`, as the first form of this decision had it, put the code in Clerk's URL first (all cited by the closure review, not re-read here). Clerk now only ever sees `/redeem/continue`, where a handshake carries no code and refreshes the session.

    `/redeem/continue` runs after Clerk (the matcher sends it through the proxy, `proxy.ts:309`). Inside `productionProxy`, right after `const { userId } = await auth();` and before `isPublicRoute` (`src/proxy.ts:196-247`, read on 3 December 2026), a second pure function, `redeemContinueAnswer(pathname, signedIn)`, acts on `/redeem/continue` only: signed out, it redirects to `/sign-up?redirect_url=%2Fredeem%2Fcontinue` and leaves the cookie as it is; otherwise it answers null. So the new route handler `src/app/redeem/continue/route.ts` (a static segment, so it wins over `[code]`) is reached signed in, or where Clerk is not configured: it reads the code cookie from the request's `Cookie` header through the helper module, clears it, sets a one-time pass marker cookie (the same attributes, about a minute) and answers 303 to the redeem link itself; with no cookie it answers 303 to `/app`. The pre-Clerk step lets one `/redeem/<code>` request that carries the marker through to Clerk and the page, and clears the marker on the response, so the bounce does not loop; the signed-in page then redeems through `redeemCompCodeAction` as today. Redeeming straight from the cookie at `/redeem/continue` would save the bounce but move redemption's screens out of the redeem page; the bounce keeps one redeem page (delegated, D45). Residual, named in risk 11: the passed request goes through Clerk with the code in its path; a handshake there needs the session refreshed at `/redeem/continue` a moment earlier to lapse inside the redirect, and its Referer is same-origin.

    Both functions are pure exports of the new `src/lib/redeem-handoff.ts`, with the cookie reader the route handler uses (D45): `redeemHandoff({ pathname, method, isDocument, passMarker })` answers a handoff (`{ cookie, location: "/redeem/continue" }`), a pass (`{ clearMarker: true }`) or null; `redeemContinueAnswer(pathname, signedIn)` answers a redirect or null. Reason for the helpers: neither proxy branch runs without Clerk keys, and with no Clerk keys `getCurrentUser` answers the development user (`src/server/auth.ts:66-73`), so a local run has no signed-out state to drive; the helpers are what `redeem-handoff.test.ts` calls, beside one case that drives the proxy itself and two source checks (section 9.5). `redeemHandoff` answers null for a method other than GET, for a request that is not a document (`sec-fetch-dest` other than `document`, or, without that header, an `Accept` that does not name `text/html`), for any path that is not `/redeem/` followed by exactly one segment, for the segment `continue`, and for a decoded segment longer than 128 characters. It does not narrow to today's comp-code shape, because redemption deliberately accepts older, shorter codes (`src/lib/comp-code.ts:79-84`, read on 3 December 2026), and a code the helper skipped would reach the page's signed-out branch, which no longer names the code. The route handler imports nothing but the helper module and returns a standard `Response`, so the test calls its `GET` directly (precedent for testing a route handler: `src/app/api/account/export/route.test.ts`). The page's own signed-out branch (`src/app/redeem/[code]/page.tsx:46-49`) stops naming the code and redirects to the same `redirect_url`. `/redeem` and `/invite` join `ANALYTICS_EXCLUDED_ROOTS` (`src/lib/public-analytics-boundary.ts:15`, read in this session: today `["/p", "/s", "/share", "/embed"]`), and `next.config.ts` gives both the `publicSurfaceAnalyticsHeaders` plus `Referrer-Policy: no-referrer`. Reason: today the code rides inside Clerk's `redirect_url` (`page.tsx:48-49`, read in this session) and the redeem page loads the analytics tag. The handoff imports no console code, so I7 holds. Cost: six pinned files outside the console (`critical-fixtures.json:1935`, `:2754`, `:2755`, `:2958`, `:3241`, `:3627`); `next.config.ts` is not pinned. Owned by WP-PROOFS, whose telemetry half depends on nothing.

39. **Couple email is built and held.** A policy constant `PLAN_EMAIL_ALLOWED = false` (delegated decision D34) feeds a new `createPlanMailer()` whose `configured` is `PLAN_EMAIL_ALLOWED && emailConfigured && !RESEND_BCC_DEV`. Giving by email and `sendPlanAction` therefore answer `email_unavailable` everywhere, local development included, and the frame hides the email option. Services still take an injected `VenueMailer`, so the tests and the rehearsal run the whole email path with a capturing mailer. Staff invitation email keeps `createVenueMailer`, which also requires an explicit server switch, `VENUE_STAFF_EMAIL_ENABLED === "true"`, unset everywhere (D49). Without it, staff invitation email would be real email wherever `RESEND_API_KEY` is set: `sendEmail` sends through Resend whenever the key exists, in any `NODE_ENV` (`src/server/email.ts:7-12`, `:52-60`, read on 3 December 2026), the console defaults on in development (decision 9), and both models share one env file per repository. Setting the switch, and first checking that Resend's click tracking is off for the sending domain (it would rewrite `/invite` links, and later `/redeem` links, into tracking URLs), is a founder step (F22). Until then `inviteStaff` answers `email_unavailable` and HQ's owner invitations read `unsent`, everywhere. Reason for holding couple email: the lawful basis for writing to a couple at an address the venue typed is not decided (founder question F18; Studio's GDPR role map row 3 and section 12 question 2 are both unresolved, cited by the review and not re-read). The constant is the one place a founder answer lands.

### 1.3 Where the three designs disagreed, and the choice

One mechanism per problem. "Judge finding rejected" means the finding was checked against the code and the code says otherwise.

| Problem | invariants | journeys | operations | Chosen, and why |
|---|---|---|---|---|
| Transaction | B2 | B2 | B2 | B2 (decision 1). All three agree and `judge-correctness.md` traced it through Drizzle's savepoint code |
| Manifest | one per plan | one per plan | one per request | One per plan (decision 2). The store's `readback` walks every code in a manifest after every issue, read and withdraw (`store.ts:56`, `canonical.ts:56-80`), so one per request makes a single withdraw read about 100 rows for a batch of 25 and lets one damaged code blank 24 healthy plans |
| Eligibility reference | sponsor id | sponsor id | organisation id | Sponsor id (decision 5). **Judge finding rejected:** `judge-correctness.md` and `judge-safety.md` say the reference pattern has no underscore; `protocol.ts:76` has `_` in its class, the regex accepts it when run, and `judge-buildability.md` ran `parseManifest` on such references. `policy.test.ts` pins it with a 96-character sponsor id holding `_` and `-` |
| Reconcile | `json_valid`-guarded hint, canonical confirm, marks HQ withdrawals | unguarded `json_extract` join | canonical readers over a rotation, new column | invariants' hint with operations' bound (decision 32). Journeys' join raises "malformed JSON" for the whole statement once one operator code has free-text notes (`src/server/actions/comp.ts:73`; probes by two judges) and reconcile swallows errors, so every venue would silently stop showing starts. Operations' list could not see an HQ withdrawal |
| Use by day and week | marks, behind two settings and five starts | numbers, on when captured | off by constant | Marks only, behind a constant that is false plus the two settings and five starts (decision 25) |
| One venue per person | unique index | non-unique index | check then insert | Unique index (decision 13): one mechanism in the database |
| Record CHECKs | a JSON object of 69 characters or less, no `@`, no `VENUE-` in any ASCII case, couple tied to `plan_redeemed`, composite plan key (as amended in section 14) | 200, no guard | 512, no guard, single-column plan key | invariants' (section 2.1), with the payload's `@` and `VENUE-` patterns replaced by a character allowlist after the WP-DB review (section 14.5). The table refuses any character the writer never produces, so a code, a token or an address in its usual written form cannot be stored; this is a tripwire for whole-value leaks, not a defence against deliberately re-encoded data |
| Request hash | address excluded | address included, kept after removal | address included, nulled on removal | Excluded (decision 10). Nothing remains that confirms a guessed address |
| Invitation preview | venue name and role | returns the address | returns the address | Name and role only (section 5.9). The project invite page shows its address only after a verified match (`src/app/invite/[token]/page.tsx:229-234`) |
| Invitation when email is off | refused, `email_unavailable` | n/a | returns a copy link | Refused (section 5.7). A link with a secret in a result escapes the key net (`model.ts:218-219` matches keys, not values) |
| Reveal | an explicit press | on arrival after `?given=1` | a press | A press (decision 15) |
| Staff export | with organisation id | name only | with organisation id | Name only (decision 34) |
| Sentry code shape | absent | added | absent | Added (decision 28) |
| Store tests | edit `store.test.ts` | edit | new `once` file | New file (decision 31) |
| Playwright switch | off, named as a risk | off, named | on | Off (decision 30) |
| Database import in pages | static | static | dynamic | Static (decision 35) |
| Review addresses | 14 of 16 | 16 of 16 | not mapped | 16 of 16 lab states, plus every server state the lab has not drawn, in `REVIEW_ADDRESSES` (decision 33, D46) |
| Copy in `.ts` files | not checked | checked against copied word lists | human read | Checked against the script's own lists, parsed from its source (section 9.2, `result.test.ts`) |
| Send failure | one state | one state | two states | One state (decision 36) |

Other judge findings, each checked and applied: the runner applies every chunk, the proof guards and the ledger rows in one `client.batch` (`scripts/db/migrate.mjs:287-299`), so "chunk by chunk" in the first draft was wrong (section 2.1 note corrected); the `venueRate` and `typicalDays` bodies in `design-operations.md` do not match `VenueRate` and `VenueTotal` (`model.ts:238-241`) and are not used; journeys' migration test case 7 (comparing with SQL that Drizzle would generate) cannot pass and is not used; the directory must not import any module that imports `session.ts` (pin P20, section 9.1); every event kind's longest possible payload is tested against the 69-character CHECK (section 9.1, `events.test.ts`).

---

## 2. Migration 0048

Id `0048_venue_console` (matches the ledger's id pattern; 0047 is the newest, `drizzle/migration-ledger.json` tail). File `drizzle/0048_venue_console.sql`. Additive: five new tables and fifteen indexes (the fifteenth, `organisation_events_withdrawn_unique`, came from the adversarial review; `apply-amended-sql.mjs` counts 15). No existing table is altered and no existing row is read or written. Applied only through the receipt runner (`pnpm db:migrate` engine, `pnpm db:contract` as the gate, `package.json:49`), never `drizzle-kit`. Local and CI databases only.

Style follows `drizzle/0047_conversation_chat_attachments.sql` (unquoted names, `CONSTRAINT name CHECK(...)`, one statement per `--> statement-breakpoint` chunk). All timestamps are integer epoch milliseconds, because the issuance manifest speaks milliseconds (`issuedAt`, `src/lib/venue-issuance/protocol.ts`); calendar days are text `YYYY-MM-DD` with a GLOB CHECK (the convention in `venue-map/schema-migrations.md`).

### 2.1 The SQL, complete

```sql
-- Venue console (ADR-009, option 1): a venue, its staff, staff invitations, the plans it gives, and its record.
-- Additive only. Nothing here references users, carries a trigger or cascades: account erasure is never blocked,
-- and every delete is an explicit statement. No column is for a code, a fingerprint, a project or the account that started a plan;
-- the CHECKs refuse a code or an address in its usual written form, a tripwire for whole-value leaks, not for re-encoded data.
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
  CONSTRAINT organisation_id_shape CHECK(id GLOB 'org_*' AND length(id)=28 AND substr(id,5) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_kind CHECK(length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 10000),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(typeof(eligibility_starts_at)='integer' AND typeof(eligibility_ends_at)='integer' AND eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at AND eligibility_ends_at <= 8000000000000000),
  CONSTRAINT organisation_terms_revision CHECK(typeof(terms_revision)='integer' AND terms_revision BETWEEN 1 AND 2147483647),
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
  CONSTRAINT organisation_member_id_shape CHECK(id GLOB 'om_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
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
  send_claimed_at integer,
  CONSTRAINT organisation_invitation_id_shape CHECK(id GLOB 'oi_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_inviter CHECK(invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')),
  CONSTRAINT organisation_invitation_times CHECK(created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at)),
  CONSTRAINT organisation_invitation_send_claim CHECK(send_claimed_at IS NULL OR send_claimed_at >= created_at)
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
  CONSTRAINT organisation_plan_id_shape CHECK(id GLOB 'op_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_issuance_id CHECK(issuance_id GLOB 'vi-*' AND length(issuance_id)=35),
  CONSTRAINT organisation_plan_licence_code_id CHECK(licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_request_ordinal CHECK(request_ordinal BETWEEN 0 AND 24),
  CONSTRAINT organisation_plan_request_hash CHECK(length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80 AND upper(label) NOT GLOB '*VENUE-?????-?????*'),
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
  CONSTRAINT organisation_event_id_shape CHECK(id GLOB 'oe_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_actor CHECK(actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')),
  CONSTRAINT organisation_event_couple CHECK((actor_kind='couple') = (kind='plan_redeemed')),
  CONSTRAINT organisation_event_subject CHECK(subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')),
  CONSTRAINT organisation_event_plan CHECK(kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL),
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND json_type(payload)='object' AND length(payload) <= 69 AND payload NOT GLOB '*[^a-zA-Z0-9_{}":,]*'),
  CONSTRAINT organisation_event_day CHECK((occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_event_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_organisation ON organisation_events(organisation_id,created_at,id);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_events_started_unique ON organisation_events(plan_id) WHERE kind='plan_redeemed';
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_events_withdrawn_unique ON organisation_events(plan_id) WHERE kind='plan_withdrawn';
```

Notes an engineer needs before touching it:

- In GLOB `_` is a literal and `?` is one character, so `'plan_*'` and `'VENUE-?????-?????'` mean what they read as. A trailing `-` inside a bracket is a literal.
- The payload bound of 69, with `json_type(payload)='object'`, is deliberate. The shortest JSON text that could hold a 64-character hash is a bare string of 66 characters, which the object rule refuses; the shortest object is 70 (the hash as a key, `{"<hash>":0}`); the longest payload the writer can produce (two 24-character values under `from` and `to`) is 67. Probe `attack-probes/amend/checks.mjs` (output beside it): a 66-character bare string, a 70-character object and an array are refused; 67- and 69-character objects are accepted.
- The payload's character class, `payload NOT GLOB '*[^a-zA-Z0-9_{}":,]*'`, replaced `payload NOT LIKE '%@%' AND upper(payload) NOT GLOB '*VENUE-*'` after the WP-DB review (section 14.5). Those two read the raw text, so a JSON `\u` escape stored a code or an address that every JSON reader decodes (`{"x":"VENUE-ABCDE-FGHJK"}` was accepted). The writer, `safeVenueEventPayload` (`src/lib/venue-console/model.ts:302-319`), writes keys of ASCII letters, values matching `/^[a-z_]{1,24}$/` and integers 0 to 25, so `JSON.stringify` never writes a backslash, an `@`, a `-`, a `.` or a space, and the class refuses all five. That rules out a `\u` escape, `VENUE-` in any case, a code's hyphenated body without its prefix, a code split across two keys, an `org-` invitation token and any written address. Checked on the amended file: `{}`, `{"delivery":"email","batchSize":25}`, `{"role":"coordinator"}` and the writer's widest payload (67 characters) are accepted. No CHECK can refuse deliberately re-encoded data (a code's body lowercased is ten letters), so the class is a tripwire for whole-value leaks, and I9's enforcement point stays `recordVenueEvent`.
- Every id CHECK requires its prefix followed by 24 lowercase hex characters (`substr(id,5)` for `org_`, `substr(id,4)` for `om_`, `oi_`, `op_` and `oe_`), which is what every generator in section 3.2 emits, `derivedEventId` included. Added after the WP-DB review: plan and event ids travel in URLs (the plan's path and the record's `?before=` cursor), and the length rule alone accepted `op_VENUE-ABCDE-FGHJK0000000`. The request key is not given the same rule in the table, because it arrives in `?key=` before any insert, so the table cannot keep a code out of that URL (section 14.5).
- `upper()` in the label CHECK folds ASCII only, which is the case the code alphabet uses; a label written with a ligature or another look-alike is refused by `validateGiveInput` instead (section 3.1). The same probe shows `venue-abcde-fghjk` and `Venue-AbCdE-FgHjK` refused and "Ciara and Dónal, Venue hall" accepted. **Repaired after the WP-RULES review (section 14.6):** each `?` is any one character, not one of the code alphabet, so the CHECK also refuses labels that hold no code, such as "Venue-north-lawns" or "VENUE-ABCDE-FGHJ1". `validateGiveInput` therefore mirrors the CHECK as well (ASCII-only upper case, then "VENUE-" and two runs of any five code points) and refuses everything the CHECK refuses, so a give is refused as `invalid` at its first step and the CHECK is a backstop that is never reached.
- `typeof(...)='integer'` matters because a column declared `integer` still stores a real: the probe stores 1.5 without it. A text value of digits is converted to an integer by the column's affinity before the CHECK runs, so `'1'` is accepted as 1.
- The slug refuses a leading, trailing or doubled hyphen, matching the manifest's slug pattern (`src/lib/venue-issuance/protocol.ts:72`); probe: `-bad--slug`, `a-`, `a--b` and `-a` refused, `the-orchard` accepted.
- The fixtures replay the whole file with foreign keys off (`src/server/db/memory-test-db.ts:31-39`, `:82-88`). The runner sends every chunk, then the proof guards, then the ledger rows, as one `client.batch(statements, "write")` (`scripts/db/migrate.mjs:287-299`), so a partial apply cannot happen; each proof must start with `SELECT`, contain no semicolon and alias its scalar `AS value`, because the guard wraps it as `SELECT value FROM (<proof>) LIMIT 1` (`:264-285`). The file is valid both ways: each parent table and unique index is created before the table that references it. `judge-correctness.md` applied the first version of this SQL and its proofs both ways with a runner-shaped probe (`judge-probes/apply-design-sql.mjs`): 19 chunks, 19 proofs, all passing. The amended file has 20 chunks (the withdrawn index is the twentieth); `attack-probes/amend/apply-amended-sql.mjs` applies the amended block from this document to an empty in-memory database (output beside it). The amended proofs were not re-run through the runner.
- The Drizzle `check()` declarations below use `sql.raw`, while the existing ones use the `sql` template with column references (`schema.ts:63-90`). Either is accepted: nothing in the contract compares `schema.ts` with the SQL (`scripts/check-migration-contract.mjs`; no use of `drizzle-kit/api` in `src` or `scripts`), so the declarations document the table and type the queries, and the migration test checks the database itself.
- The partial unique index follows existing precedent (`src/server/db/schema.ts:1926`).
- Foreign keys are a backstop only, and no behaviour in this design depends on one, on or off. **Corrected after the adversarial review:** they are not reliably off in test databases. The fixtures turn them off with a connection-level pragma (`src/server/db/memory-test-db.ts:31`, `:82`), but libSQL hands the current connection to the first interactive transaction and opens a fresh one for the next statement with `PRAGMA foreign_keys=on` (`node_modules/@libsql/client/lib-esm/sqlite3.js:151-157`, read in this session). So foreign keys are off only until the first interactive transaction, and every test must pass either way. Fixture rule: insert parents before children. The comment at `memory-test-db.ts:16-18` describes the old behaviour and is stale (noted, not edited). In production they are not reliably on either (`prove-erasure-scope.md`).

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
| `send_claimed_at` | Set when a send starts, cleared when it settles, so two owners pressing send at once produce one email and a resend inside the cooldown is refused while the first is still in flight (concurrency-10) | |

There is no accepted-by column: acceptance deletes the row (`prove-erasure-scope.md`).

**organisation_plans.** Inserted only by `issue.ts`; updated only by `send.ts`, `withdraw.ts`, `reconcile.ts`, `plan-edits.ts` and `retention.ts`; never deleted.

| Column | Why | Must never hold |
|---|---|---|
| `id` | What the venue sees and sends back (`op_` + 24 hex) | The licence code id, the issuance id, the code (shape CHECK) |
| `organisation_id` | The tenant | |
| `issuance_id`, `licence_code_id` | The handles into the canonical receipt and the code row; the licence code id is also what HQ reads by | The code, its fingerprint, the manifest hash |
| `request_key`, `request_ordinal`, `request_hash` | Idempotency: the key the form carried, this plan's position in the request, and a hash of the request's count, labels, dates and delivery choices | The address (left out of the hash on purpose, decision 10) |
| `label` | The venue's words for the couple; shown back and put in the couple's email | A code in any ASCII case or in a look-alike form, and anything else the CHECK refuses (all refused by `validateGiveInput` first; the CHECK is the backstop); an address, including one written with a full-width or small "@" (refused by `validateGiveInput`; an address spelled out in words is not caught) |
| `wedding_date` | The day the venue entered, optional. Display and ordering only | The couple's own date from their project |
| `delivery` | `email` or `code` (handed over as a link and a code) | |
| `recipient_email` | The address the venue typed. Nullable and removable | The address of the account that started the plan |
| `send_state` | `none`, `sent`, `failed` (`PlanSendState`, `model.ts:92`). "Sent" means accepted for sending | A provider's error text |
| `send_attempt_id`, `send_claimed_at` | The claim taken before an email leaves, so two coordinators cannot send at once. A claim older than `SEND_CLAIM_STALE_MS` that never settled is shown as `sendUnconfirmed`, because the email may or may not have left (section 5.3) | |
| `last_sent_at`, `send_failed_at` | Cooldown and display | |
| `created_at` | When it was made; decides the allowance year and the rate window | |
| `withdrawn_at` | The console's own time of withdrawal (the receipt's time is inside `meta`) | |
| `start_observed_at` | The console's clock when it first saw the plan started. Never shown | The couple's start instant |
| `started_on` | The UTC day the couple started. May be null with `start_observed_at` set, when the grant was erased before the console looked; the view then shows the UTC day of `start_observed_at` in its place (D35) | A time, a user, a project |

`withdrawn_at` and `start_observed_at` are also the cached terminal states: once either is set the plan never needs a readback again.

**organisation_events.** Inserted only by `events.ts`; `actor_user_id` and `subject_user_id` nulled only by erasure; never otherwise updated or deleted.

| Column | Why | Must never hold |
|---|---|---|
| `id` | Key. Random, except `hq_view`, whose id is derived so a replayed signed read writes once. Also the record's page cursor (section 5.13 and 6.2): pages are ordered by `created_at` then `id`, so the cursor is never a time | |
| `organisation_id` | The tenant | |
| `kind` | One of `VENUE_EVENT_KINDS` (`model.ts:267-280`, extended in section 3.1) | |
| `actor_kind` | member, hq, system, couple | |
| `actor_user_id` | The staff member who acted. Null for hq, system and couple, and after erasure | The account that started a plan (CHECK) |
| `subject_user_id` | The staff member a role change or removal was about | Anything for a plan entry (CHECK) |
| `plan_id` | The plan, when the entry is about one; the composite key ties it to the same venue | |
| `payload` | Only what `safeVenueEventPayload` (`model.ts:309-319`) lets through | An address, a code, a token or a hash (the CHECK's character allowlist and length refuse each in its usual written form; a tripwire, not a defence against re-encoded data) |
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
  check("organisation_id_shape", sql.raw("id GLOB 'org_*' AND length(id)=28 AND substr(id,5) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_kind", sql.raw("length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_sponsor_id", sql.raw("length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_slug", sql.raw("length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'")),
  check("organisation_name", sql.raw("length(name) BETWEEN 1 AND 160")),
  check("organisation_environment", sql.raw("environment IN ('internal_test','production')")),
  check("organisation_standing", sql.raw("standing IN ('pilot','active','payment_due','cancelled')")),
  check("organisation_allowance", sql.raw("allowance BETWEEN 0 AND 10000")),
  check("organisation_eligibility_kind", sql.raw("eligibility_kind IN ('standard','founding','pilot')")),
  check("organisation_eligibility_window", sql.raw("typeof(eligibility_starts_at)='integer' AND typeof(eligibility_ends_at)='integer' AND eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at AND eligibility_ends_at <= 8000000000000000")),
  check("organisation_terms_revision", sql.raw("typeof(terms_revision)='integer' AND terms_revision BETWEEN 1 AND 2147483647")),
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
  check("organisation_member_id_shape", sql.raw("id GLOB 'om_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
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
  sendClaimedAt: integer("send_claimed_at"),
}, t => [
  uniqueIndex("organisation_invitations_token_unique").on(t.tokenHash),
  uniqueIndex("organisation_invitations_address_unique").on(t.organisationId, t.email),
  check("organisation_invitation_id_shape", sql.raw("id GLOB 'oi_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_email", sql.raw("length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'")),
  check("organisation_invitation_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_invitation_token_hash", sql.raw("length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_inviter", sql.raw("invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')")),
  check("organisation_invitation_times", sql.raw("created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at)")),
  check("organisation_invitation_send_claim", sql.raw("send_claimed_at IS NULL OR send_claimed_at >= created_at")),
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
  check("organisation_plan_id_shape", sql.raw("id GLOB 'op_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_plan_issuance_id", sql.raw("issuance_id GLOB 'vi-*' AND length(issuance_id)=35")),
  check("organisation_plan_licence_code_id", sql.raw("licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36")),
  check("organisation_plan_request_key", sql.raw("length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_plan_request_ordinal", sql.raw("request_ordinal BETWEEN 0 AND 24")),
  check("organisation_plan_request_hash", sql.raw("length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_plan_label", sql.raw("length(label) BETWEEN 1 AND 80 AND upper(label) NOT GLOB '*VENUE-?????-?????*'")),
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
  index("idx_organisation_events_organisation").on(t.organisationId, t.createdAt, t.id),
  index("idx_organisation_events_plan").on(t.planId),
  uniqueIndex("organisation_events_started_unique").on(t.planId).where(sql.raw("kind='plan_redeemed'")),
  uniqueIndex("organisation_events_withdrawn_unique").on(t.planId).where(sql.raw("kind='plan_withdrawn'")),
  check("organisation_event_id_shape", sql.raw("id GLOB 'oe_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_event_kind", sql.raw("length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_event_actor", sql.raw("actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')")),
  check("organisation_event_couple", sql.raw("(actor_kind='couple') = (kind='plan_redeemed')")),
  check("organisation_event_subject", sql.raw("subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')")),
  check("organisation_event_plan", sql.raw("kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL")),
  check("organisation_event_payload", sql.raw("json_valid(payload) AND json_type(payload)='object' AND length(payload) <= 69 AND payload NOT GLOB '*[^a-zA-Z0-9_{}\":,]*'")),
  check("organisation_event_day", sql.raw(`(occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB ${DAY})`)),
  check("organisation_event_time", sql.raw("created_at > 0")),
]);
```

`schema.ts` is hash-pinned in `renderedSourceInputs` (`experience/critical-fixtures.json:3492`, read in this session). The refresh belongs to WP-REGISTER; section 11 lists every pinned file this design edits and how a pin is refreshed.

### 2.4 The receipt

File `drizzle/receipts/venue-console-2026-12-02.json`, shape as `drizzle/receipts/wedding-guests-2026-10-12.json` (read in this session). Fields:

- `schemaVersion`: `"tasks-migration-receipt/1"`; `id`: `"venue-console-2026-12-02"`.
- `authorizedBy`: `"Founder build brief of 2 Dec 2026: additive migrations only, next App number 0048, through the receipt runner, local isolated databases only. ADR-009 Option 1, approved the same day, fixes the five tables this migration creates. Local and CI application only. Production is not authorised: it needs its own authority, a backup and a tasks-migration-execution/1 receipt."`
- `reviewedBy`: the candidate author, with "independent exact review required before production".
- `authorizationSource`: `"2026-12-02 founder build brief for the venue console (workspace docs/planning/venue-console/FABLE-PROMPT.md, commit 21cd08cb, migration line); design: studio docs/architecture/ADR-009-venue-console.md, Decision section 1 (Option 1 approved; production not authorised, Release gate)."`. The HQ decision record is not cited as an authority: it records the decision, and it is the brief and ADR-009 that authorise this migration (gates-10).
- `migrations[0]`: `id` `"0048_venue_console"`, `sha256` (computed, below), `reviewedAt` (ISO time of review), and:
  - `risk`: `"Additive: five new tables and fifteen indexes. No existing table is altered and no row is read or written. The tables hold venue staff membership, staff invitation addresses with hashed tokens, the labels and addresses a venue types for its couples, and an append-only record. No column references users and no trigger exists, so account erasure cannot be blocked; erasure of these rows is explicit code in src/server/account-erasure.ts. No column is for a code, a fingerprint, a project or the redeeming account: organisation_plans has no user column, and an entry carries a user id only for a member actor. The record's payload CHECK refuses any character the writer never produces and any payload long enough to hold a 64-character hash, so a code, a token, a fingerprint or an address in its usual written form cannot be stored there; the label CHECK refuses a code's written form in any ASCII case, and every id is its prefix and 24 lowercase hex characters. These CHECKs are a tripwire for whole-value leaks, not a defence against deliberately re-encoded data."` (narrowed after the WP-DB review, section 14.5)
  - `rollbackPlan`: section 2.6, first paragraph, verbatim.
  - `postconditions`: the five tables exist with their CHECKs; fifteen named indexes exist; no foreign key references users; nothing cascades; no trigger exists on the five tables; integrity and foreign-key checks pass.
  - `proofs`: each a single `SELECT ... AS value` with no semicolon. Every proof runs when 0048 is applied. Only the ones that must stay true for as long as the tables exist are re-run on each later migrate: the ledger entry carries an explicit `continuousProofIds` (when the key is absent every proof is re-run, `scripts/db/migrate.mjs:167-170`, read in this session; precedent for 0017 and 0024 at `drizzle/MIGRATIONS.md:144-158`). The list is `tables`, `allowance-required`, `request-key-unique`, `one-venue-per-person`, `no-user-foreign-keys`, `no-cascade`, `no-triggers`, `token-hash-check`, `plan-checks`, `event-checks`, `integrity`, `foreign-key-check`. The exact-shape proofs (the five column counts, `indexes` and `foreign-keys`) run at apply time only, so a later reviewed migration that adds a nullable column or an index does not fail every migrate. Reason: with every proof continuous, any later change to these tables, including the removal described in section 2.6, would fail `db:contract` until 0048's entry was edited, which the rollback plan could not honestly call "forward only".

| Proof id | SQL | Expected |
|---|---|---|
| `tables` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name IN ('organisations','organisation_members','organisation_invitations','organisation_plans','organisation_events')` | 5 |
| `organisation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisations')` | 16 |
| `member-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_members')` | 5 |
| `invitation-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_invitations')` | 11 |
| `plan-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_plans')` | 20 |
| `event-columns` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisation_events')` | 10 |
| `allowance-required` | `SELECT COUNT(*) AS value FROM pragma_table_info('organisations') WHERE name='allowance' AND "notnull"=1` | 1 |
| `indexes` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='index' AND name IN ('organisations_sponsor_unique','organisations_slug_unique','organisation_members_user_unique','idx_organisation_members_organisation','organisation_invitations_token_unique','organisation_invitations_address_unique','organisation_plans_request_unique','organisation_plans_licence_code_unique','organisation_plans_issuance_unique','organisation_plans_scope_unique','idx_organisation_plans_organisation','idx_organisation_events_organisation','idx_organisation_events_plan','organisation_events_started_unique','organisation_events_withdrawn_unique')` | 15 |
| `request-key-unique` | `SELECT COUNT(*) AS value FROM pragma_index_list('organisation_plans') WHERE name='organisation_plans_request_unique' AND "unique"=1` | 1 |
| `one-venue-per-person` | `SELECT COUNT(*) AS value FROM pragma_index_list('organisation_members') WHERE name='organisation_members_user_unique' AND "unique"=1` | 1 |
| `foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans')) + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events')) AS value` | 6 |
| `no-user-foreign-keys` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisations') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE "table"='users') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE "table"='users') AS value` | 0 |
| `no-cascade` | `SELECT (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_members') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_invitations') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_plans') WHERE on_delete<>'NO ACTION') + (SELECT COUNT(*) FROM pragma_foreign_key_list('organisation_events') WHERE on_delete<>'NO ACTION') AS value` | 0 |
| `no-triggers` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='trigger' AND tbl_name IN ('organisations','organisation_members','organisation_invitations','organisation_plans','organisation_events')` | 0 |
| `token-hash-check` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_invitations' AND sql LIKE '%organisation_invitation_token_hash%'` | 1 |
| `plan-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_plans' AND sql LIKE '%organisation_plan_one_end%' AND sql LIKE '%organisation_plan_started%' AND sql LIKE '%organisation_plan_recipient%' AND sql LIKE '%organisation_plan_id_shape%'` | 1 |
| `event-checks` | `SELECT COUNT(*) AS value FROM sqlite_master WHERE type='table' AND name='organisation_events' AND sql LIKE '%organisation_event_actor%' AND sql LIKE '%organisation_event_couple%' AND sql LIKE '%organisation_event_payload%' AND sql LIKE '%json_type(payload)%' AND sql LIKE '%organisation_event_day%'` | 1 |
| `integrity` | `SELECT integrity_check AS value FROM pragma_integrity_check` | `"ok"` |
| `foreign-key-check` | `SELECT COUNT(*) AS value FROM pragma_foreign_key_check` | 0 |

`no-triggers` staying continuous is intended: a later migration that adds a trigger to one of these tables fails every migrate until someone changes this entry on purpose, which is the conversation I6 wants to force. `one-venue-per-person` stays continuous for the same reason (decision 13).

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
  "receiptSha256": "<sha256 of the receipt>",
  "continuousProofIds": ["tables", "allowance-required", "request-key-unique", "one-venue-per-person", "no-user-foreign-keys", "no-cascade", "no-triggers", "token-hash-check", "plan-checks", "event-checks", "integrity", "foreign-key-check"]
}
```

The key order and placement follow the existing entries that carry `continuousProofIds` (`drizzle/migration-ledger.json:191`, `:238`; the exact position of the key in those entries was not re-read, so copy it from the 0024 entry).

Append to `drizzle/meta/_journal.json` `entries`:

```json
{ "idx": 48, "version": "6", "when": 1796169600000, "tag": "0048_venue_console", "breakpoints": true }
```

`1796169600000` is 2 December 2026 00:00 UTC and is greater than 0047's `1792713600001`. No snapshot file and no envelope are written (the last several migrations have none, `venue-map/schema-migrations.md`). The four data files (SQL, receipt, ledger, journal) go in one commit of their own.

**Release order.** This design does not copy the App's database release gate; it follows it (`DEPLOY.md` section 4, "Database release gate", heading at `DEPLOY.md:210`, body not re-read). In outline: the four data files are rebuilt as a migration-only candidate whose sole parent is `main`; an independent review is recorded at that candidate's exact SHA; production authority is recorded in the Delivery issue; the candidate manifest is received; `main` is merged into the receiving pull request; a fresh backup is taken; the encrypted execute runs; the candidate merges under the freeze. No console runtime code reaches `main` until a production readback shows 0048 applied, and when the console branch later merges it takes `main`'s four data files byte for byte. Erasure and export (section 8) read the console tables, so they ship only with or after 0048. Applying 0048 to production is a founder action (founder question F17); nothing in this design does it.

**If 0048 is taken.** Another branch may claim 0048 first. Record the claim in the Delivery issue when the work is admitted. A renumber touches: the SQL file name; the ledger entry's `ordinal`, `id`, `file` and `when`; the journal's `idx`, `tag` and `when`; the receipt's `id`, `migrations[0].id` and both hashes; the migration test; and ADR-009 line 56, which names the number. The migration test derives its ordinal from the id rather than repeating it, so the test changes in one place.

### 2.6 Rollback plan

"Forward only. To roll back the console, switch VENUE_CONSOLE_ENABLED off (and VENUE_ISSUANCE_ENABLED off) and keep the tables: every plan already given stays valid and redeemable, because codes and receipts live in comp_codes and meta, which this migration never touches, and HQ can still read and withdraw them through the signed issuance route. Removing the tables is a separate reviewed change in three steps: (1) release code without the organisation_* reads and writes in account erasure and export; (2) export the rows; (3) add a later forward migration that drops organisation_events, organisation_plans, organisation_invitations, organisation_members and organisations in that order, with its own receipt, and in the same change set 0048's continuousProofIds to [] or to integrity and foreign-key-check, as was done for 0017 and 0024, refreshing the ledger hashes. What step 3 loses is the venue's labels and typed addresses, its staff and its record. Never edit or delete 0048 after it has been applied anywhere."

The earlier sentence "Safe while the tables are empty" is gone: erasure and export read these tables, so dropping them before step 1 would break account erasure. A regression test for the removal path is optional and not part of this build.

Before 0048 has been applied anywhere but a developer's disposable database, the rollback is simply not merging it.

---

## 3. Modules

Three rules shape every file. (1) A service takes its database as the first argument and never imports the singleton, the session or Next, so it runs on `freshFileDb()` with no hooks (`venue-map/audit-tests.md` section 4.2; precedent `executeVenueIssuance`, `src/server/venue-issuance/store.ts:13`). (2) A service returns a value or throws `VenueRefusal`; only the action layer turns that into a result. (3) Capabilities that must not spread are held by one small module each, and `structure-server.test.ts` pins who may import it (section 9.1, D43).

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
export function standingPermits(action: "give" | "resend" | "reveal" | "withdraw", standing: VenueStanding): boolean;
                                                                                        // "cancelled" refuses give, resend and reveal and permits withdraw; every other standing permits all four
export function standingShownTo(role: VenueRole, standing: VenueStanding): VenueStanding; // non-owners see "active" for "payment_due" and for "pilot"

// Couple email (D34). The one place a founder answer to F18 lands.
export const PLAN_EMAIL_ALLOWED = false;                                                 // false: no email to a couple is sent anywhere, local development included

// Which pages a role has. The only place page visibility is decided (VenuePlace is a type in view-model.ts).
export function placesFor(role: VenueRole): readonly VenuePlace[];
// owner: home, give, plans, insights, team, record, account. coordinator: all of those except record. viewer: home, insights.

// Rate and cooldowns (abuse guards, counted from the venue's own rows inside the write transaction)
export const RATE_WINDOW_MS = 3_600_000;  export const RATE_MAX_PLANS = 50;  export const SEND_MAX_PER_HOUR = 60;
export const REVEAL_MAX_PER_HOUR = 120;   export const INVITE_MAX_PER_HOUR = 20;
export const SEND_CLAIM_STALE_MS = 120_000;
export const RECONCILE_CONFIRM_MAX = 25;                                                 // canonical confirmations per reconcile call
export const INVITATION_TTL_MS = 7 * 86_400_000;  export const INVITATION_RESEND_COOLDOWN_MS = 3_600_000;
export const MAX_MEMBERS = 50;  export const MAX_PENDING_INVITATIONS = 20;              // abuse guards, not seats: HQ question 2 (seats) is open and the running default is no seat limit
export function rateRetryAt(recentCreatedAt: ReadonlyArray<number>, wanted: number, now: number): number;

// The term a venue is told (ADR-009 section 5 is NOT approved: 548 days from the start, said as "at least")
export function startedOnFromInstant(startedAtMs: number): string;                       // new Date(startedAtMs).toISOString().slice(0, 10), the UTC calendar day;
                                                                                        // the caller passes row.startedAt.getTime() from the Drizzle Date; test pins 1812583817000 -> "2027-06-09"
export function runsUntilAtLeast(startedOn: string): string;                             // startedOn + VENUE_EDITION_COUPLE_ACCESS_DAYS (venue-access-term.ts:40)
export function daysLeftAtLeast(startedOn: string, today: string): number;               // clamped at zero; "today" is the Irish day
export function daysToStart(createdAtMs: number, startedOn: string): number;             // max(0, calendar days from the UTC day of createdAtMs to startedOn); the typical-days median uses only this

// Eligibility
export function eligibilityOpen(window: { startsAt: number; endsAt: number }, now: number): boolean;   // startsAt <= now < endsAt
export function eligibilityReference(sponsorId: string, termsRevision: number): string;  // "venue-console:v1:<sponsorId>:r<revision>"; matches protocol.ts:76 for every sponsor id protocol.ts:71 allows

// Typed address: a recommendation, not a schedule
export const RECOMMENDED_ADDRESS_RETENTION_DAYS = 30;                                    // NOT decided. Nothing calls retention with it.

// Use insights
export const USE_MARKS_SHOWN = false;   // founder question (section 13): no venue sees use marks until a couple-facing notice and control exist
export const USE_WINDOW_DAYS = 35;  export const USE_DAY_COUPLES_MIN = 3;  export const USE_STARTED_PLANS_MIN = 5;  export const TYPICAL_DAYS_MIN_SAMPLE = 5;

// Input rules for giving
export type GivePlanInput = Readonly<{ label: string; weddingDate: string | null; delivery: "email" | "code"; email: string | null }>;
export function validateGiveInput(raw: unknown): { ok: true; requestKey: string; plans: ReadonlyArray<GivePlanInput> } | { ok: false; field: string };
// label through normalisePlanLabel (model.ts:138-143), and refused when it or its NFKC form contains "@"; when label.toUpperCase()
// or its NFKC form's toUpperCase() matches /VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}/
// (JavaScript's toUpperCase also folds ligatures such as "ﬀ" to "FF", which SQLite's upper() does not); or when the 0048 CHECK
// would refuse it: ASCII-only upper case (label.replace(/[a-z]/g, upper), as SQLite's upper()) matching /VENUE-[\s\S]{5}-[\s\S]{5}/u,
// where each class is one code point as GLOB's ? is. The strict alphabet is no longer the whole rule: the validator refuses
// everything the CHECK refuses, so the CHECK is a backstop that is never reached (repaired after the WP-RULES review, 14.6);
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
  recentSends: number;                                                                   // settled sends plus live claims inside RATE_WINDOW_MS (section 5.3)
  count: number;  emailPlans: number;  emailConfigured: boolean;  now: number;           // emailConfigured is createPlanMailer().configured
}>;
export type IssueRefusal = "not_allowed" | "switched_off" | "issuing_unavailable" | "too_many" | "standing_closed" | "email_unavailable" | "limit_reached" | "rate_limited";
export function decideIssue(facts: IssueFacts):
  | { ok: true; permit: IssuePermit }
  | { ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number };

// Why giving is or is not available, for the frame. It runs decideIssue's checks in decideIssue's order
// (through one private function both share) and cannot produce a permit.
export function issuingStatus(facts: Omit<IssueFacts, "recentCreatedAt" | "recentSends" | "count" | "emailPlans" | "emailConfigured">):
  { available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" };
// reason is null when giving is available and when the role cannot give at all.
```

`decideIssue` checks in this fixed order and returns the first failure: role (`venueRoleCan(role, "plans.issue")`, `model.ts:50-52`); console writes; issuance switch on and its environment equal to the organisation's; count between 1 and `MAX_PLANS_PER_REQUEST` (`model.ts:130`); standing (`standingPermits("give", standing)`); eligibility window (reason `issuing_unavailable`); email set up when any plan is by email; allowance (`limit_reached` with `left` and `limit`); rate (`rate_limited` with `retryAt`, when the plans made in the window plus `count` exceed `RATE_MAX_PLANS`, or when `recentSends` plus `emailPlans` exceeds `SEND_MAX_PER_HOUR`, so a batch is never given whose emails the send limit would then strand).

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

`isVenueConsoleEnabled` (`flags.ts:35-39`, read in this session: today `envBoolean(env.VENUE_CONSOLE_ENABLED, env.NODE_ENV !== "production")`) changes its default only: with no explicit setting it is on when `NODE_ENV !== "production"`, `TASKS_AUTH_TOKEN` is unset, and `TASKS_DATABASE_URL` is unset or starts with `file:`. An explicit `VENUE_CONSOLE_ENABLED` always wins. `flags.test.ts` gains a case for each condition (decision 9). It reads no secret's value, only whether the name is set.

**`invitation-token.ts` (new).** `export const ORGANISATION_INVITATION_TOKEN = /^org-[A-Za-z0-9_-]{43}$/;` and `export function isOrganisationInvitationToken(value: unknown): value is string`. A project invite token is 43 characters (`src/server/actions/settings.ts:724-733`), so the 47-character shape cannot collide, and it fits `inviteReturnPath` (`src/lib/auth/invite-intent.ts:4`).

**`result.ts` (new).**

```ts
export type VenueCommonReason = "preview" | "switched_off" | "not_found" | "not_allowed" | "invalid" | "rate_limited" | "unavailable";
export type VenueResult<T, R extends string = never> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: VenueCommonReason | R; text: string; field?: string; retryAt?: string; left?: number; limit?: number }>;
export const VENUE_REFUSAL_TEXT: Readonly<Record<string, string>>;   // one plain sentence per reason, section 5.14
export const VENUE_SCREEN_TEXT: Readonly<Record<string, string>>;    // every other sentence a screen shows about standing, the allowance, asking for more plans,
                                                                     // the email preview and the give result (section 7.3); screens import these and write no such sentence themselves
export const VENUE_DONE_KINDS: readonly ["sent", "address_corrected", "date_added", "withdrawn", "invited", "invitation_cancelled",
  "role_changed", "removed", "asked"];                               // the only values ?done= may carry (section 7.3)
export function resultNotice(place: VenuePlace, query: Readonly<Record<string, string | string[] | undefined>>): string | null;
// the one reader of ?done= and ?refused= (D57): done only from VENUE_DONE_KINDS; refused only when Object.hasOwn(VENUE_REFUSAL_TEXT, value);
// ("give", "unavailable") gives VENUE_SCREEN_TEXT.give_unavailable and ("give", "invalid") gives VENUE_SCREEN_TEXT.give_invalid;
// a value that is not one string gives null; anything else gives null.
// The page fills <left>, <limit>, <time> and <day> in what it returns.
export function invitationNotice(query: Readonly<Record<string, string | string[] | undefined>>): string | null;
// the invitation page's reader of ?refused= (D61): never done; refused only when the value is one of wrong_address, unverified,
// already_member, member_cap, preview or unavailable and Object.hasOwn(VENUE_REFUSAL_TEXT, value); anything else gives null.
// switched_off, not_found and not_allowed are left out on purpose: the component's own states already show those cases
export function moreAllowanceNotice(facts: Readonly<{ role: VenueRole; askedOn: string | null }>): string;
// the sentence a screen puts after limit_reached, allowance_reached or the allowance (D3's way to ask), added after the WP-RULES
// review (14.6): more_plans_owner_only unless venueRoleCan(role, "billing.manage"); for an owner, more_plans_asked_on filled
// with askedOn (the account's moreAskedOn as the page writes it) when an ask exists this allowance year, else more_plans_can_ask.
// role is the frame's viewer.role, so Give, which has no Account view, chooses the same way
```

The keys are `reason` and `text`, never `code` or `message`: both of those match `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`). `result.test.ts` refuses, across both tables and the record phrases of `view-model.ts` (the phrases added after the WP-RULES review, 14.6), `/Signal Studio will|in touch|will reply|arrange/i` (no promise of a person acting), `/Sent by/i` (decision 37), `/€|discount|reduced rate/i` and the case-sensitive `/\bVAT\b/` (no price or commercial claim; `VAT` is matched by case and as a word so that "private", "avatar" and "elevated" pass), `/licen[cs]e/i` (the brief's word is "plan"; the founder's own notes say "licenses", `lock.md:70` at `c44f4918`, cited by the critic at `:69-70` before the Ink lock moved it) and `/GDPR|complian/i` (no compliance claim). These six patterns are the **shared ban list**: `result.test.ts`, `copy.test.ts`, `plan-email.test.ts` and the invitation email case of `invitations.test.ts` each hold the same six (D52 for `licen[cs]e` and `GDPR|complian`; `VAT` split out of the price pattern after the second closure review). `VENUE_SCREEN_TEXT` also holds `give_unavailable` and `give_invalid`, the sentences the Give page shows for `refused=unavailable` and `refused=invalid` (section 5.14, D48, D52), chosen by `resultNotice` (D57). The words themselves are founder question F20.

**`view-model.ts` (new).** The view types, their key allowlists and their key-by-key builders (section 6), plus two pure helpers every builder uses:

```ts
export function staffDisplayName(name: string | null): string;                        // name, or "A team member" when null (section 6.6)
export function shownRecipient(plan: Readonly<{ recipientEmail: string | null; startObservedAt: number | null; withdrawnAt: number | null }>): string | null;
// the typed address while the plan can still be emailed; null once started or withdrawn (decision 10)
```

**`review-fixture.ts` (edit)** builds the same types (section 7.5).

The import rule at the top of this section applies to every file here; pin P12 enforces it.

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
export async function reproveVenueScope(reader: VenueReader, scope: VenueScope, action: VenueAction): Promise<VenueScope>;
// The first statement of every write transaction (decision 29). Re-reads the member row by id, organisation and user:
// gone throws VenueRefusal("not_found"); present but venueRoleCan(freshRole, action) false throws VenueRefusal("not_allowed").
// Returns the scope with the fresh role.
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
export async function readCodeForDelivery(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }, now: number): Promise<string>;
// called with the open transaction; refuses (VenueRefusal "already_started" or "already_withdrawn") unless the code is still available
export async function readCanonicalState(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }, now: number):
  Promise<{ capacity: PlanCapacity; startedAtMs: number | null }>;         // readback for capacity; for a claimed code, entitlements.started_at only,
                                                                          // as milliseconds from the Drizzle Date (row.startedAt.getTime()), never seconds
export async function readManifestFor(reader: VenueReader, issuanceId: string): Promise<{ manifestHash: string; environment: "internal_test" | "production" }>;

// issue.ts: I3, I4, I8. The only inserter of organisation_plans; with withdraw.ts, the only importer of the store.
export type GiveDeps = Readonly<{ env: Readonly<Record<string, string | undefined>>; mailer: VenueMailer; now: number }>;
// GiveOutcome = Readonly<{ plans: ReadonlyArray<VenuePlanLine>; replayed: boolean }>, declared in view-model.ts with VENUE_GIVE_OUTCOME_KEYS
export async function givePlans(database: VenueDb, scope: VenueScope, raw: unknown, deps: GiveDeps): Promise<GiveOutcome>;
// never throws after the commit: every send is caught on its own (section 5.2), so a committed batch always comes back whole.
// An email line whose sendState is still "none" is "not sent yet" on screen; that is derived from the line, with no extra key.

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
export type VenueMailer = Readonly<{ configured: boolean;
  send(args: { to: string; subject: string; html: string; text: string }): Promise<{ accepted: boolean; timedOut: boolean }> }>;
export const MAILER_TIMEOUT_MS = 30_000;
export function createVenueMailer(send = sendEmail, configured = emailConfigured, env = process.env): VenueMailer;
// staff invitation email. configured = configured && !env.RESEND_BCC_DEV && env.VENUE_STAFF_EMAIL_ENABLED === "true"
// (email.ts:9 and :59 copy every send to the BCC address; the staff switch is unset everywhere, decision 39, D49);
// accepted = ok && id && id !== "dev-no-resend" (the rule at settings.ts:646); send races a MAILER_TIMEOUT_MS timer
// (sendEmail takes no AbortSignal, email.ts:55-63), and a timeout answers { accepted: false, timedOut: true }.
// Both factories: when the computed configured is false, send answers { accepted: false, timedOut: false } at once and never
// calls the injected send, so a caller that forgets to check configured still sends nothing (D49, after the closure review)
export function createPlanMailer(send = sendEmail, configured = emailConfigured, env = process.env): VenueMailer;
// couple email: configured = PLAN_EMAIL_ALLOWED && configured && !env.RESEND_BCC_DEV (decision 39, D34). It does not read the
// staff switch: the two answers never depend on each other. False in this build. Sending, accepted, timeout and the
// unconfigured refusal as above.

// reconcile.ts: the only writer of started_on, start_observed_at and plan_redeemed.
export async function reconcilePlans(database: VenueDb, scope: VenueScope, now: number): Promise<void>;        // never throws
export async function reconcilePlan(database: VenueDb, scope: VenueScope, planId: string, now: number): Promise<void>;   // never throws
export const RECONCILE_HINT_SQL: string;   // the hint of section 5.6: CROSS JOIN from comp_codes, LIMIT 25 pinned equal to RECONCILE_CONFIRM_MAX;
                                           // reconcile.test.ts runs EXPLAIN QUERY PLAN on it, so the test runs what production runs

// plan-edits.ts
export async function addWeddingDate(database: VenueDb, scope: VenueScope, planId: string, weddingDate: unknown, deps: { now: number }): Promise<VenuePlanLine>;

// members.ts: I5. With erasure, the only updater or deleter of organisation_members.
export async function changeMemberRole(database: VenueDb, scope: VenueScope, memberRef: string, role: unknown, deps: { now: number }): Promise<VenueStaffLine>;
export async function removeMember(database: VenueDb, scope: VenueScope, memberRef: string, deps: { now: number }): Promise<void>;
export async function promoteToOwnerFromHq(tx: VenueTx, organisation: OrganisationHandle, memberId: string, now: number): Promise<void>;
// accept only (section 5.9, step 8.3): an HQ owner invitation accepted by a current member makes that member an owner;
// writes staff_role_changed with actor hq and the member as subject

// invitation-secret.ts: the only place a token is minted or hashed.
export function mintInvitationSecret(): { token: string; tokenHash: string };     // token = "org-" + generateShareSecret() (share-token.ts:72-74); hash = sha256 hex of the token
export function hashInvitationToken(token: unknown): string | null;               // null unless isOrganisationInvitationToken(token)

// invitations.ts: the only inserter of organisation_members.
export async function inviteStaff(database: VenueDb, scope: VenueScope, input: unknown, deps: { mailer: VenueMailer; now: number }): Promise<VenueInvitationLine>;
export async function cancelInvitation(database: VenueDb, scope: VenueScope, invitationRef: string, deps: { now: number }): Promise<void>;
export async function previewInvitation(reader: VenueReader, token: unknown, now: number): Promise<{ state: "open"; venueName: string; role: VenueRole } | { state: "gone" }>;
export async function acceptInvitation(database: VenueDb, input: { token: unknown; userId: string; clerkId: string; verifiedEmail: string }, deps: { now: number }): Promise<{ next: string }>;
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
export async function loadGiven(reader: VenueReader, scope: VenueScope, requestKey: string, now: number): Promise<ReadonlyArray<VenuePlanLine> | null>;
// the given page (D47): the lines of this venue's plans made under requestKey, in request_ordinal order, built as loadPlans builds them.
// WHERE inOrganisation(organisation_plans.organisation_id, scope, eq(request_key, ?)). Null when there are none, so another venue's
// key and a key nobody used give the same answer.
export async function loadTeam(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueTeamView>;
export async function loadAccount(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueAccountView>;
export async function loadRecord(reader: VenueReader, scope: VenueScope, page: { before: string | null }): Promise<VenueRecordPage>;
// before is an oe_ id; accepted only when it matches /^oe_[0-9a-f]{24}$/ and resolves inside the scope, otherwise the first page is served.
// WHERE organisation_id = ? AND (created_at < ? OR (created_at = ? AND id < ?)) ORDER BY created_at DESC, id DESC LIMIT 51.
// The 51st row only says an older page exists; older is the id of the 50th entry shown. "recent" on Home uses the same ordering.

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

// open-page.ts: the logic of openVenuePage, with no Next and no session, so every page-level "not found" and every review
// address can be tested directly, as runVenueWrite is (section 7.1, D50).
export type PageContext = Readonly<{
  gate: VenueConsoleGate;                                  // resolveVenueConsoleGate(env) (flags.ts:28-51): entryVisible is the one read here
  demo: boolean;                                           // isDemoMode()
  env: Readonly<Record<string, string | undefined>>;
  emailConfigured: boolean;                                // createPlanMailer().configured
  now: number;
  database: VenueDb;                                       // never used when demo is true
  scope: () => Promise<VenueScope | null>;                 // currentVenueScope in the page; a fixture scope in the test
}>;
export type PageTarget = Readonly<{ planId?: string; requestKey?: string }>;   // the one-plan page passes planId; the given page passes requestKey
export type NotFoundCause = "switched_off" | "no_venue" | "place_not_allowed" | "malformed_id" | "unknown_id";
// unknown_id covers another venue's id and an id nobody used, so not even the test can tell them apart (section 4.3)
export type OpenedVenuePage = Readonly<{
  frame: VenueConsoleFrame; nowMs: number;
  plan: VenuePlanDetail | null;                            // the one-plan page only
  given: ReadonlyArray<VenuePlanLine> | null;              // the given page only, in request order
  requestKey: string | null;                               // the Give page only (place "give" and no target). Live: the ?key= value, which has the
                                                           // request-key shape and is unspent (any other Give page answers "moved", 7.1 step 6).
                                                           // Review: newRequestKey(), key ignored. Null on the given page, which passes
                                                           // target.requestKey and never reads ?key=
}> & (
  | Readonly<{ sample: true; review: ReviewConsole; state: ReviewState }>
  | Readonly<{ sample: false; scope: VenueScope }>);
export type PageAnswer =
  | Readonly<{ kind: "open"; page: OpenedVenuePage }>
  | Readonly<{ kind: "moved"; goTo: string }>              // the live Give page only (place "give" and no target; never the given page, never in review).
                                                           // A spent key: /app/venue/given/<that key>; no key, more than one,
                                                           // or a wrong shape: /app/venue/give?key=<newRequestKey()> (7.1 step 6, D48)
  | Readonly<{ kind: "not_found"; cause: NotFoundCause }>;
export async function resolveVenuePage(context: PageContext, place: VenuePlace, query: Record<string, string | string[] | undefined>,
  target?: PageTarget): Promise<PageAnswer>;               // the order is in section 7.1
export async function venueEntryVisible(context: Pick<PageContext, "gate" | "demo" | "scope">): Promise<boolean>;
// false when gate.entryVisible is false (in review too); true in review; otherwise true exactly when scope() answers a scope, false when it throws

// session.ts: the one console file that may import @/server/auth and @/server/db.
export async function currentVenueScope(): Promise<VenueScope | null>;   // getCurrentUser() (auth.ts:57) then resolveVenueScope(db, userId); wrapped in React cache() for one request

// test-support.ts: imported by tests only (pinned, P18). Builds an isolated database and invented venues, staff and couples.
export type CapturingMailer = VenueMailer & Readonly<{
  outbox: Array<{ to: string; subject: string; html: string; text: string }>;
  refuseNext(count?: number): void;                                    // the next sends are not accepted
  setConfigured(configured: boolean): void;                            // "email not set up"
}>;
export type FixtureVenue = Readonly<{ organisation: OrganisationHandle; sponsorId: string;
  owner: VenueScope; coordinator: VenueScope; viewer: VenueScope }>;
export type ConsoleFixture = Readonly<{
  db: VenueDb;
  env: Record<string, string>;            // VENUE_CONSOLE_ENABLED, VENUE_ISSUANCE_ENABLED=true, VENUE_ISSUANCE_ENVIRONMENT=internal_test
  mailer: CapturingMailer;
  clock: { now(): number; advance(ms: number): void };                 // starts at 2027-03-01T10:00:00Z
  a: FixtureVenue; b: FixtureVenue;       // "Glenmara House" and "Second House", allowance 80, standing active, an open eligibility window
  close(): Promise<void>;
}>;
export async function consoleFixture(options?: { allowance?: number }): Promise<ConsoleFixture>;
// freshFileDb() (memory-test-db.ts:75); always WAL, asserted by reading PRAGMA journal_mode (as store.test.ts:33-35), because production
// libSQL runs concurrent writers and a rollback-journal file hides the races the concurrency tests are for; organisations inserted directly,
// parents before children (foreign keys may be on, section 2.1 notes); members through direct inserts; scopes obtained through
// resolveVenueScope (no cast). Every address is @example.com or @glenmara.example.
// ConsoleFixture also carries secondConnection(): Promise<VenueDb>, a second client on the same file for two-writer cases.
export async function addUser(db: VenueDb, input: { email: string; name: string | null }): Promise<string>;      // a users row; returns users.id
export async function addMember(db: VenueDb, organisation: OrganisationHandle, userId: string, role: VenueRole): Promise<VenueScope>;
export async function seedPlanRow(db: VenueDb, organisation: OrganisationHandle,
  row: Partial<typeof organisationPlans.$inferInsert>): Promise<string>;   // a plan row with fresh ids and no code, for read and suppression tests
export async function seedEventRow(db: VenueDb, organisation: OrganisationHandle, input: VenueEventInput): Promise<void>;   // through recordVenueEvent
export async function claimAsCouple(db: VenueDb, code: string, couple: { email: string }): Promise<{ userId: string; projectId: string }>;
// signs nobody in: creates the couple's user and an owned wedding project through insertOwnedProjectInTransaction
// (src/server/projects/create-project-core.ts:19), then calls claimCompEntitlement with that project as candidateProjectId
// (src/server/db/comp-redemption.ts:36, :50), imported the way store.test.ts:16-21 does (review access mode set in the environment
// first, then dynamic imports). test-support.ts is the one console file allowed to touch project tables, and only here (P7 exemption).
export async function snapshotTables(db: VenueDb): Promise<string>;     // a stable dump of every table, for the byte-identical checks
export async function countStatements<T>(db: VenueDb, work: () => Promise<T>): Promise<{ result: T; statements: number }>;
// counts every statement the call sends, including those inside transactions
```

`countStatements` wraps `execute` and `batch` on the libSQL client that `freshFileDb()` returns beside its database (`memory-test-db.ts:89-92` returns `{ client, db, cleanup }`), and also wraps `client.transaction` so that `execute`, `batch` and `executeMultiple` on each returned Transaction are counted too; `BEGIN`, `COMMIT` and `ROLLBACK` are not counted. Everything is restored in a `finally`. libSQL runs an interactive transaction on its own connection object (`node_modules/@libsql/client/lib-esm/sqlite3.js:154-158`), so wrapping only the client would count zero inside every write; the earlier "if a case counts zero" fallback is removed. A self-check case in `events.test.ts` runs one known transaction of three statements and expects 3.

`createVenueMailer` and `createPlanMailer` take three optional arguments for tests, `(send = sendEmail, configured = emailConfigured, env = process.env)`, so "a development send id is not an accepted send", "a BCC copy address makes the mailer unconfigured", "the staff mailer is unconfigured unless `VENUE_STAFF_EMAIL_ENABLED` is exactly `true`", "an unconfigured mailer never calls send" and "a send that never answers times out" can each be tested without a provider (`mailer.test.ts`).

Who may import what, beyond the general rule (each line is a pin in `structure-server.test.ts`):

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
| `createPlanMailer` | `src/server/actions/venue-console.ts` (give and send) and `src/app/app/venue/_lib/open.ts` (the page context's `emailConfigured`, which `loadFrame` takes as a dependency); never `read.ts`, `open-page.ts`, `invitations.ts`, `staff-email.ts` or the directory |
| `@/server/venue-console/open-page` | `src/app/app/venue/_lib/open.ts` (`resolveVenuePage`) and `src/components/app/conversation-navigation-runtime.tsx` (`venueEntryVisible`, pin P23) |
| `@/server/projects/create-project-core`, the tables `workspaces`, `workspaceMembers`, `pendingInvites`, `tasks`, `comments`, `attachments`, `shareLinks` | `test-support.ts` only, and only inside `claimAsCouple` (P7, P10 and P18 exempt it by name) |
| the casts `as IssuePermit`, `as VenueScope`, `as OrganisationHandle` | `policy.ts`, `scope.ts` |
| `@/server/venue-console/session` | `src/server/actions/venue-console.ts`, `src/app/app/venue/_lib/open.ts`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/app/venue/organisation-invitation.tsx`. Never a file under `src/server/venue-directory/`, `src/lib/`, or any console service; and no module the directory imports may import it (pin P20) |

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

Constraints on that edit: the file's text may not contain `venue-console`, `VENUE_CONSOLE_ENABLED`, or any of `@/server/auth`, `@clerk/`, `getCurrentUser`, `getActiveWorkspace`, `cookies()`, comments included (`src/lib/venue-console/flags.test.ts:47-78`), so the comment above stays neutral. Every existing case in `src/server/venue-issuance/store.test.ts` must pass, and that file is not edited (decision 31). The new cases are in `src/server/venue-issuance/store-once.test.ts` (section 9.5), a test file, which the scan at `flags.test.ts:57-59` skips; its own text still avoids the console's name so the folder reads as one unit. `store.ts` is hash-pinned (`experience/critical-fixtures.json:3680`); WP-REGISTER refreshes it. `store.test.ts` (`:3679`) and `erasure.test.ts` (`:3675`) are not edited. The route and the handler do not change.

Fallback, only if the nested call fails typechecking on the final code: keep the store untouched and pass the transaction through the typed adapter in `prove-atomicity.md` (`issuanceDatabaseInside(tx)`, which adds a `batch` that throws). Same runtime behaviour, one cast-free adapter, and the store's own `retryBusy` then wraps a savepoint, which is harmless because a busy error is raised at `BEGIN`, before the savepoint exists.

### 3.4 HQ's signed service

Copied from the issuance trio, never by editing it (`venue-map/signed-services.md` section 7; the issuance files are byte-identical pairs with Studio).

```ts
// src/lib/venue-directory/protocol.ts: pure apart from node:crypto (for directoryCommandHash), as src/lib/venue-issuance/protocol.ts is
// (its line 1 imports createHash from node:crypto). May import types and parsers from @/lib/venue-issuance/protocol and VenueStanding
// from @/lib/venue-console/model. Pin "P12 directory" allows node:crypto here and in service-auth.ts; "P12 console" still forbids it.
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
export function parseDirectoryCommand(value: unknown): DirectoryCommand;     // exact key sets, no optional keys; sponsor fields by the three patterns at protocol.ts:71-73; allowance an integer 0 to 10000;
// startsAt and endsAt through a local windowInstant (a safe integer, greater than 0, at most 8e15: the bound of the hash-pinned
// protocol's private timestamp(), protocol.ts:47-48, which is copied rather than exported) with startsAt < endsAt;
// revision a safe integer from 1 to 2147483647. So every accepted terms block also passes parseManifest (property test, section 9.3).
export function directoryCommandHash(command: Extract<DirectoryCommand, { operation: "provision" }>): string;   // sha256 over the canonical JSON with the address lowercased

// src/lib/venue-directory/service-auth.ts: a copy of src/lib/venue-issuance/service-auth.ts with the substitutions in venue-map/signed-services.md section 7.2.
// Like its source (line 1: createHash, createHmac and timingSafeEqual from node:crypto) it imports node:crypto; the signer and
// verifier are synchronous, so the asynchronous Web Crypto API cannot stand in.
export type DirectoryAuth = { secret: string; keyEpoch: string; otherSecrets: ReadonlyArray<string | undefined> };
export function validDirectoryAuth(config: DirectoryAuth): boolean;       // secret of 32 or more characters, epoch /^[A-Za-z0-9_-]{1,32}$/, and equal to none of otherSecrets
export function signDirectoryRequest(body: string, config: DirectoryAuth, now?: number): Record<string, string>;   // imported only by tests and the rehearsal
export function verifyDirectoryRequest(request: Request, body: string, config: DirectoryAuth, now?: number): boolean;
// label "venue-directory.v1"; headers x-venue-directory-timestamp, -epoch, -signature; window 300,000 ms; exact path; no query string.

// src/server/venue-directory/store.ts: the only writer of organisations.
export type DirectoryDeps = Readonly<{ mailer: VenueMailer; now: number; signedAt: number }>;   // signedAt: the verified x-venue-directory-timestamp, used only to derive the hq_view id
export async function executeVenueDirectory(database: VenueDb, raw: DirectoryCommand, environment: IssuanceEnvironment, deps: DirectoryDeps): Promise<DirectoryOrganisation | DirectoryPlans>;

// src/server/venue-directory/handler.ts: the check order of src/server/venue-issuance/handler.ts:8-34, with the directory's bound, verifier and parser.
export type VenueDirectoryService = { database: VenueDb; auth: DirectoryAuth; environment: IssuanceEnvironment; enabled: boolean; consoleOpen: boolean; mailer: VenueMailer; now?: () => number };
// consoleOpen = resolveVenueConsoleGate(process.env).writesAllowed, read by the route in that one expression and nowhere else in the
// directory (P13). When false, provision and invite_owner write their rows and send nothing (section 5.13). It never feeds enabled or the 503.
export async function handleVenueDirectory(request: Request, service: VenueDirectoryService): Promise<Response>;

// src/app/api/internal/venue-directory/route.ts: env wiring only: dynamic "force-dynamic", runtime "nodejs", POST only.
// enabled = VENUE_DIRECTORY_ENABLED === "true" && VENUE_ISSUANCE_ENVIRONMENT is "internal_test" or "production".
// auth = { secret: VENUE_DIRECTORY_SECRET, keyEpoch: VENUE_DIRECTORY_KEY_EPOCH, otherSecrets: [VENUE_ISSUANCE_SECRET, SPONSOR_USAGE_SERVICE_SECRET, SPONSOR_REPORT_ASSERTION_SECRET] }.
```

The route needs no proxy change: `/api/internal/(.*)` is already public to Clerk and guarded by its own signature (`src/proxy.ts:180`). Directory files may import nothing from authentication (the pin at `flags.test.ts:69-78`, repeated for these five files: `protocol.ts`, `service-auth.ts`, `store.ts`, `handler.ts` and `route.ts`). Only `route.ts` reads the console switch, once, for `consoleOpen` (P13).

### 3.5 Actions and pages

`src/server/actions/venue-console.ts` (`"use server"`) holds every console action (section 7.3). It is kept out of `src/server/actions/settings.ts` because that file may not contain a venue role (`src/server/venue-never-a-collaborator.test.ts:194-223`). Pages are listed in section 7.1.

```ts
// src/server/actions/venue-console.ts: the only file that turns a service result into a VenueResult for a browser.
// withVenueWrite, redirectWithResult and giveRedirect are not exported (a "use server" file exports only async actions);
// the two redirect helpers are specified in section 7.3.
async function withVenueWrite<T, R extends string>(action: VenueAction, work: (scope: VenueScope) => Promise<T>): Promise<VenueResult<T, R>>;
// = runVenueWrite({ demo: isDemoMode(), writesAllowed: resolveVenueConsoleGate().writesAllowed, scope: currentVenueScope }, action, work),
//   then revalidatePath("/app", "layout") in try/catch on success (section 5.0); pin "P24 write" holds those three arguments

// src/app/app/venue/_lib/open.ts (section 7.1): wiring only. OpenedVenuePage and PageTarget are declared in open-page.ts (section 3.2).
export async function openVenuePage(place: VenuePlace, query: Record<string, string | string[] | undefined>, target?: PageTarget): Promise<OpenedVenuePage>;
// = resolveVenuePage({ gate: resolveVenueConsoleGate(), demo: isDemoMode(), env: process.env, emailConfigured: createPlanMailer().configured,
//     now: Date.now(), database: db, scope: currentVenueScope }, place, query, target);
//   kind "not_found" calls notFound(), kind "moved" calls redirect(goTo), kind "open" returns the page; pin "P24 open" holds this wiring
```

### 3.6 Edits outside the console's folders

| File | Edit | Section |
|---|---|---|
| `src/server/venue-issuance/store.ts` | the split in 3.3 | 3.3 |
| `src/server/db/schema.ts` | the five declarations in 2.3 | 2.3 |
| `src/server/tenant-scope-rules.mjs` | strong tokens, the fourth surface, the weak-token override | 8.3 |
| `src/server/account-erasure.ts`, `src/server/account-export.ts` | four erasure statements; the `venueStaff` section | 8.1, 8.2 |
| `src/lib/sentry-scrub.ts` | the venue code shape in `CREDENTIAL_SHAPE` (`:59-60`): add a third top-level alternative `|VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}`, outside the group that starts with `\b`. No word boundary on purpose: in `%2Fredeem%2FVENUE-...` the `F` before `V` is a word character, so `\bVENUE` would miss exactly the encoded `redirect_url` case this edit exists for. A fourth alternative, `|org-[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])`, also outside the `\b` group, for the invitation token in an encoded `redirect_url` or on its own (decision 11). The comment above it (`:43-58`) gains one line naming both shapes | decisions 11, 28 |
| `src/instrumentation.ts` | `beforeSendTransaction` and `beforeSendSpan` on the Node and edge inits, scrubbing the transaction name, `request.url`, `Referer`, `contexts.trace.data` and every span's `description` and `data` through the same `scrubEvent` path | decision 28 |
| `src/instrumentation-client.ts` | `beforeSendTransaction` only, async, importing the scrubber lazily as its `beforeSend` does (`:34-43`) and answering `null` if the import fails; no `beforeSendSpan` (synchronous in `@sentry/core` 10.51.0, so it would need a static import); and `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which drops the standalone interaction spans at no bundle cost | decision 28, D44 |
| `src/proxy.ts`, new `src/lib/redeem-handoff.ts`, `src/app/redeem/[code]/page.tsx`, new `src/app/redeem/continue/route.ts` | the cookie handoff before Clerk runs: no code inside `redirect_url` or a Clerk handshake URL. Two pure helpers: `proxy()` calls `redeemHandoff(...)` just before `productionProxy`, and `productionProxy` calls `redeemContinueAnswer(pathname, signedIn)` after `auth()` and before `isPublicRoute` | decision 38, D45 |
| `src/server/db/reconcile-entitlements.ts` | the failure line at `:89-92` logs the error's name only, never the raw error, whose Drizzle message carries `params:` with `comp:<CODE>` (section 9.5) | D51 |
| `src/lib/public-analytics-boundary.ts`, `next.config.ts`, `src/server/public-surface-analytics-contract.test.mjs` | `/redeem` and `/invite` in `ANALYTICS_EXCLUDED_ROOTS`; their headers; the contract test from four routes to six | decision 38 |
| `src/lib/venue-console/flags.ts` | the console switch's default (decision 9) | 3.1 |
| `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, `src/components/shell/shell-nav.ts`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/shell/app-sidebar.tsx`, `src/lib/auth/app-return.ts` | the way in | 7.1 |

---

## 4. Authorisation

### 4.1 How a request resolves the person, the venue and the role

Nothing from the client names a venue. There is no venue id in any route, form, cookie or action argument.

1. **Person.** `getCurrentUser()` (`src/server/auth.ts:57`) returns the internal `users.id` for the Clerk session. Pages are already behind the `/app` gate; each console page calls `requireAppAccessTasks()` first (`src/server/app-access.ts:35`), the convention `/app` pages follow (section 7.1 says what the parity test does and does not check).
2. **Venue and role.** `resolveVenueScope(db, userId)` runs one statement: `organisation_members` joined to `organisations` where `organisation_members.user_id = ?`. The unique index on `user_id` means at most one row. No row means no scope.
3. **Capability.** `venueRoleCan(scope.role, action)` (`src/lib/venue-console/model.ts:42-52`) answers whether the role may do it.
4. **Again inside the write, before any other read.** Every write transaction begins with `reproveVenueScope(tx, scope, action)`, which re-reads the member row by `id`, `organisation_id` and `user_id`, takes the role from that read and checks the action's capability against it. A removal or demotion that committed first therefore wins, and no read in the transaction (the request-key lookup included) runs for someone who has just lost the right (decision 29; the pattern of `authorizeStoredProject`, used at `src/server/actions/wedding-guests.ts:49-56`).
5. **Every statement carries the venue.** Each `WHERE` on an `organisation_*` table is `inOrganisation(table.organisationId, scope, eq(table.id, id))`. The static tenant gate checks this once the tables are governed (section 8.3).

### 4.2 What each person gets

| Who | Console pages | Console actions |
|---|---|---|
| Signed out | The `/app` gate sends them to sign in (unchanged) | Not reachable; if posted directly, `getCurrentUser()` throws in production (`src/server/auth.ts:51-55`, the throws at `:68` and `:79`) and the wrapper returns `unavailable` |
| Signed in, in no venue | `notFound()`: the same response as a console that is switched off | `{ ok: false, reason: "not_found" }` |
| In another venue, using this venue's ids | Their own venue's console; this venue's plan address and this venue's given address (`/app/venue/given/<request key>`, D47) render `notFound()`, and a spent key of this venue's on their Give page is not recognised as spent | `not_found`, identical in every byte to the result for an id that does not exist |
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

One code path: one plan is a batch of one. Action `givePlansAction(requestKey, form)` (a plain form action whose result becomes a redirect, section 7.3), capability `plans.issue`. Result `VenueResult<GiveOutcome, "limit_reached" | "standing_closed" | "issuing_unavailable" | "email_unavailable" | "too_many">`. One plan and a batch land on the same page, `/app/venue/given/<request key>`, which reads the plans made under that key for the signed-in person's venue (D47); a refusal returns to Give carrying the same key (section 7.3, D48).

Before the transaction, once per server call and never repeated by the lock retry:

1. `validateGiveInput(raw)`. Failure: `invalid` with `field`.
2. `requestHash` = SHA-256 hex of `JSON.stringify(plans.map(p => [p.label, p.weddingDate, p.delivery]))`. The address is not in it (decision 10).
3. For each plan: `newPlanId()`, `newIssuanceId()`, `newLicenceCodeId()`, `code = generateCompCode("VENUE")` (`src/lib/comp-code.ts:55-76`; its output passes `parseIssuanceCommand`, 5,000 of 5,000 in `prove-critic-followups.md`), `venueCodeFingerprint(code)` (`src/lib/venue-issuance/protocol.ts`).
4. Read `resolveVenueConsoleGate(deps.env)` and `resolveVenueIssuanceSwitch(deps.env)`.

The transaction:

1. `reproveVenueScope(tx, scope, "plans.issue")`. A member removed or made a viewer since the page loaded stops here, before the replay lookup.
2. Request-key lookup: `SELECT ... FROM organisation_plans WHERE organisation_id = ? AND request_key = ? ORDER BY request_ordinal`. If rows exist and their count and `request_hash` match, leave the transaction with those rows (a replay: nothing is written and no gate below is consulted, so a retry after the allowance filled still returns the original answer). If rows exist and differ: `invalid` with `field: "requestKey"`.
3. Read the organisation row (sponsor id, slug, name, environment, standing, allowance, eligibility, terms revision, joined day).
4. Read `created_at, withdrawn_at` for this venue's plans made since the earlier of (the allowance year's start, one day early to cover the timezone) and (`now - RATE_WINDOW_MS`). `countedInYear` and the recent list come from this one read. Then one count of this venue's sends in the window, the same count section 5.3 uses (settled `plan_sent` and `plan_resent` entries plus live claims), for `recentSends`.
5. `decideIssue(facts)`. A refusal throws; nothing has been written.
6. For each plan in order, `mintPlan(tx, permit, manifest, code, now)`. `mintPlan` is private to `issue.ts`, takes the `IssuePermit`, and is the only place `executeVenueIssuanceOnce` is called for an issue. The manifest: `version 1`, the plan's `issuanceId`, `sponsorId`, `sponsorSlug`, `sponsorName` from the organisation row, `environment: permit.environment`, `issuedAt: now`, `eligibility: { kind, reference: eligibilityReference(sponsorId, termsRevision), startsAt, endsAt }`, `tier: "wedding"`, `durationDays: 548`, `codes: [{ licenseCodeId, codeFingerprint }]`; the command's `codes: [{ licenseCodeId, code }]`. The store writes the code row and the receipt on a savepoint (`store.ts:19-34`). Its readback is discarded here: it carries the fingerprint.
7. One `INSERT INTO organisation_plans` with all the rows (`send_state 'none'`, `created_at = now`).
8. One `recordVenueEvent` per plan: `plan_issued`, actor the member, `planId`, payload `{ delivery, batchSize }`.

Commit. 11 statements per plan plus 6, so 281 for 25 excluding `BEGIN` and `COMMIT` and about 283 with them. Per plan: the savepoint and its release (2); the store's receipt lookup, code collision check, code insert and receipt insert (4, `store.ts:21-33`); the store's readback, which reads the code, its grants, its erased consumption and its withdrawal receipt (4, `canonical.ts:56-66`); and the plan's `plan_issued` entry (1). Once per request: the reprove, the request-key lookup, the organisation row, the plans read, the send count and the one plan insert (6). The earlier "about 8 per plan, about 205" was an undercount. The write lock is held for all of it; the cost is named as risk 19, and `issue-atomicity.test.ts` carries a ceiling case through `countStatements` (at most 285 for 25) so a later change cannot grow it silently. Possible cuts, not taken: one multi-row insert for the events (24 fewer), and skipping the store's readback inside the console's call (an edit to `store.ts` beyond the split).

After the commit, for each plan given by email, in order: `deliverPlanEmail` (5.3). `givePlans` never throws after the commit, because the plans exist and the venue must see them. Each send is caught on its own: `send_failed` leaves the line `send_failed`; `rate_limited`, a held `cooldown` or `invalid` leaves the line as it is (`sendState` `none`, shown as "Not sent yet. Send it from the plan.") and the loop goes on; `not_found` or `not_allowed` (the member was removed or demoted mid-loop) stops the loop; anything else is `logVenueFailure("give_send", error)` followed by a fresh read of that line. The action always returns ok with every line, and revalidates. On a replay the same step runs only for email plans whose `send_state` is still `none` and that hold no live claim, which resumes a send that never happened and never repeats one that did or one in flight. While `PLAN_EMAIL_ALLOWED` is false no plan can be given by email (decision 39), so this loop runs only in tests and the rehearsal, with a capturing mailer.

The result is the lines built from the inserted values. It holds no code. The screen that shows a link and a code calls 5.4.

A `VenueIssuanceError` from the store inside step 6 is a fault, not a refusal: the policy module has already checked everything the store checks except a code collision, and a collision rolls the whole request back and the next attempt mints fresh codes.

### 5.3 Send or resend the email

Action `sendPlanAction(planId, form)` (plain form, section 7.3), capability `plans.resend`. Result `VenueResult<VenuePlanLine, "cooldown" | "already_started" | "already_withdrawn" | "not_emailed" | "email_unavailable" | "send_failed" | "standing_closed" | "unconfirmed">`.

1. `deps.mailer.configured` false: `email_unavailable` ("email not set up"). Nothing is written. The action passes `createPlanMailer()`, which is unconfigured while `PLAN_EMAIL_ALLOWED` is false (decision 39).
2. `reconcilePlan` for this plan, so a plan that has just been started is not emailed.
3. Claim, in one transaction: `reproveVenueScope(tx, scope, "plans.resend")`; the organisation's standing through `standingPermits("resend", standing)` (`standing_closed`); count this venue's sends in the window: settled `plan_sent` and `plan_resent` entries in the last `RATE_WINDOW_MS` plus live claims (`send_attempt_id IS NOT NULL AND send_claimed_at > now - RATE_WINDOW_MS`), never corrections or failures; at or over `SEND_MAX_PER_HOUR` gives `rate_limited`. Counting live claims inside the same immediate transaction is what stops sixty concurrent presses all passing the count before any settles. Then
   `UPDATE organisation_plans SET send_attempt_id = ?, send_claimed_at = ? WHERE id = ? AND organisation_id = ? AND delivery = 'email' AND recipient_email IS NOT NULL AND withdrawn_at IS NULL AND start_observed_at IS NULL AND (send_claimed_at IS NULL OR send_claimed_at <= ? /* now - SEND_CLAIM_STALE_MS */) AND (send_state <> 'sent' OR last_sent_at <= ? /* now - RESEND_COOLDOWN_MS */) RETURNING label, recipient_email, issuance_id, licence_code_id, last_sent_at`.
   No row: read the plan by id and venue to name the reason: absent `not_found`; `delivery = 'code'` or no address `not_emailed`; started `already_started`; withdrawn `already_withdrawn`; otherwise `cooldown` with `retryAt` (`resendAvailableAtMs`, `model.ts:121-128`, or the claim's expiry).
4. Outside any transaction: `code = readCodeForDelivery(database, plan, now)`; `buildPlanEmail({ label, venueName, link: redeemLink(code), code })`; `mailer.send(...)`, which gives up after `MAILER_TIMEOUT_MS` (30 seconds, below `SEND_CLAIM_STALE_MS`). The link and the code sit after the first 120 characters of the text body, because the development preview prints that much (`src/server/email.ts:38-48`, the 120 characters at `:46`).
5. Settle, unless the send timed out, in one transaction: `UPDATE organisation_plans SET send_state = ?, last_sent_at = ?, send_failed_at = ?, send_attempt_id = NULL, send_claimed_at = NULL WHERE id = ? AND organisation_id = ? AND send_attempt_id = ? AND recipient_email = ?` (the address the claim read). If it changed one row, write `plan_sent` (accepted, and never sent before), `plan_resent` (accepted, sent before) or `plan_send_failed`. Not accepted returns `send_failed`.
6. A timed-out send, or a settle that itself fails after the email may have left, is not settled. The action returns the new reason `unconfirmed` ("We could not confirm that email. Check the plan before sending again.", section 5.14). The claim stays until it is older than `SEND_CLAIM_STALE_MS`; after that, an unsettled claim is shown on the line and the plan as `sendUnconfirmed: true` ("We could not confirm the last email. Check with the couple before sending again.") until a later send settles. This is the "delivery unconfirmed" rule the project invite already follows (`src/server/actions/settings.ts:683-714`, cited from `venue-map/audit-tests.md`).

While a claim is live (younger than `SEND_CLAIM_STALE_MS`), send, correct the address and withdraw all answer `sending` with `retryAt`, and the screens disable those three controls.

"Sent" means accepted for sending. There is no bounce signal (`venue-map/email.md`), and no screen may say "delivered". The email's wording promises neither a sender name nor a term.

### 5.4 Reveal the code or link to copy

Action `revealHandoverAction(planId)`, capability `plans.handover`. Result `VenueResult<{ code: string; link: string }, "already_started" | "already_withdrawn" | "standing_closed">`, returned to its island (the one action that does not redirect). This is the only result type in the console with a key named `code`.

1. `reconcilePlan`.
2. One immediate transaction, in this order: `reproveVenueScope(tx, scope, "plans.handover")`; the organisation's standing through `standingPermits("reveal", standing)` (`standing_closed`); count this venue's `plan_handover_read` entries in the last hour, at or over `REVEAL_MAX_PER_HOUR` gives `rate_limited` with `retryAt`; read the plan row by id and venue (absent `not_found`, withdrawn `already_withdrawn`, started `already_started`); `readCanonicalState(tx, plan, now)`, and anything but `available` gives `already_started` or `already_withdrawn` (an HQ withdrawal or a start the console has not settled yet is caught here); `code = readCodeForDelivery(tx, plan, now)`, which refuses a code that is not available; `recordVenueEvent` `plan_handover_read`, actor the member, `planId`.
3. Commit, then return `{ code, link: redeemLink(code) }`. If the transaction fails, nothing is returned and nothing is recorded. The code is read inside the same transaction as the entry, so it is never handed out for a plan that was withdrawn or started between a check and the read (concurrency-8).

The link is shown as text to copy and is never an anchor: opening it while signed in redeems the plan (`src/app/redeem/[code]/page.tsx:47-54`). The client keeps it in component state only: never a URL, never storage. Refused when the standing is cancelled (decision 7).

### 5.5 Withdraw

Action `withdrawPlanAction(planId, form)` (plain form), capability `plans.withdraw`. Result `VenueResult<VenuePlanLine, "already_started" | "already_withdrawn" | "issuing_unavailable" | "sending">`. Standing, allowance and the eligibility window are not consulted: a cancelled venue can still withdraw.

1. `resolveVenueIssuanceSwitch(deps.env)` off: `issuing_unavailable` (ADR-009 lines 76-83 require the issuance switch for a withdrawal).
2. The transaction:
   1. `reproveVenueScope(tx, scope, "plans.withdraw")`.
   2. Read the plan by id and venue: absent `not_found`; `withdrawn_at` set `already_withdrawn`; `start_observed_at` set `already_started`; a live send claim `sending` with `retryAt`.
   3. `readManifestFor(tx, plan.issuanceId)`; an environment other than the switch's: `issuing_unavailable`.
   4. `readCanonicalState(tx, plan, now)`. Withdrawn already (HQ withdrew it through the signed route and no reconcile has settled it): settle it here as reconcile would, with `withdrawn_at` and a `plan_withdrawn` entry whose actor is `{ kind: "hq" }`, commit, and answer `already_withdrawn`. Claimed: answer `already_started` (reconcile settles the day on the next load). Only `available` goes on.
   5. `executeVenueIssuanceOnce(tx, { operation: "withdraw", issuanceId, manifestHash, licenseCodeId }, environment, now)` (`store.ts:38-54`). It sets the code's expiry to zero and writes the withdrawal receipt.
   6. `UPDATE organisation_plans SET withdrawn_at = ? WHERE id = ? AND organisation_id = ? AND withdrawn_at IS NULL AND start_observed_at IS NULL`; anything but one row throws.
   7. `recordVenueEvent` `plan_withdrawn`, actor the member, `planId`. The unique partial index `organisation_events_withdrawn_unique` means a second `plan_withdrawn` for the plan cannot be stored, whichever path wrote first.
3. If step 2.5 threw `VenueIssuanceError` with `already_claimed`, the transaction has rolled back: run `reconcilePlan` and return `already_started`. Any other store error is `unavailable`.

The plan returns to the allowance by itself, because a withdrawn plan is not counted (policy).

### 5.6 Reconcile started plans

`reconcilePlans(database, scope, now)` is called at the top of every console page that shows a plan or a total (Home, Plans, one plan, Insights) and `reconcilePlan` before each plan action. It is a plain database function: no cookies, no revalidation, and it never throws (a bare `catch` that calls `logVenueFailure("reconcile", error)`; precedent `markVenueEntitlementReached`, `src/server/db/venue-welcome.ts:114-140`, from the proof). It runs whenever a console page renders, which is only when the console is switched on. There is no scheduled job in v1.

1. **Hint, one statement, exported as a constant (`RECONCILE_HINT_SQL`) so the test runs exactly what production runs.** Find this venue's unsettled plans whose code row has moved:
   `SELECT p.id, p.issuance_id, p.licence_code_id FROM comp_codes c CROSS JOIN organisation_plans p WHERE p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END AND p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL AND (c.redeemed <> 0 OR c.expires_at IS NOT NULL) ORDER BY p.created_at, p.id LIMIT 25`.
   The `CASE WHEN json_valid(...)` guard is required. `comp_codes.notes` is not always JSON: an operator comp code stores whatever note was typed (`src/server/actions/comp.ts:67-75`, `notes: input.notes ?? null` at `:73`), and SQLite's `json_extract` on free text raises "malformed JSON" for the whole statement. Run in this session with the App's libSQL client on an in-memory database (`_work/probe-json-hint.mjs` in the proof folder): the unguarded hint failed with `SQLITE_ERROR: malformed JSON` as soon as one free-text note existed; the guarded hint returned the venue plan and kept the plan `SCAN c` then `SEARCH p USING INDEX` on the licence code. Without the guard, one typed note anywhere in the deployment would stop every venue's reconcile, silently, because reconcile never throws. `reconcile.test.ts` seeds a comp code with free-text notes and asserts the hint still finds the plan.
   It projects no column of `comp_codes`. `comp_codes` has no index on that JSON path, so the statement must be driven from `comp_codes` and probe `organisation_plans` by its unique licence code index. The join is written `CROSS JOIN` from the start, because in SQLite a `CROSS JOIN` fixes the left table as the outer loop whatever the planner's statistics say; an `INNER JOIN` leaves the order to the planner, and with `organisation_id = ?` on the plans side it may prefer to scan the venue's plans and then scan `comp_codes` once per plan. `reconcile.test.ts` runs `EXPLAIN QUERY PLAN` on the exported `RECONCILE_HINT_SQL` itself on an unanalysed database, and once more after `ANALYZE`, and asserts `SCAN c` then `SEARCH p USING INDEX` both times. A claimed code always has `redeemed = 1` and a withdrawn one always has an expiry (`canonical.ts:75-80`, `store.ts:49`), so the hint misses neither. It is only a hint: nothing is written from it. `reconcilePlan` skips the hint and goes straight to step 2 for its one plan.
   The hint is ordered `ORDER BY p.created_at, p.id` and limited to `RECONCILE_CONFIRM_MAX` (25) rows (decision 32; the literal 25 in the statement and the constant are pinned equal by `reconcile.test.ts`), so one call confirms at most 25 plans; any others are still unsettled and are found again by the next call. Each confirmed plan leaves the hint for good, because settling sets `start_observed_at` or `withdrawn_at`.
2. **Authority, per hinted plan.** `readCanonicalState(database, plan, now)` in `code-custody.ts`: `readManifest`, then `readback` for the capacity (four statements for a one-code manifest), and for `claimed` one more read, `select({ startedAt: entitlements.startedAt }).from(entitlements).where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + code)))`, carrying an `// isolation-ok:` comment that says why it crosses tenants and that it projects the timestamp only (`prove-started-day.md`). The code is used as a parameter and returned to nobody.
3. **Claimed.** One transaction: `UPDATE organisation_plans SET start_observed_at = ?, started_on = ? WHERE id = ? AND organisation_id = ? AND start_observed_at IS NULL AND withdrawn_at IS NULL`. If one row changed, `recordVenueEvent` `plan_redeemed`, actor `{ kind: "couple" }`, `planId`, empty payload, and `occurredOn` set to `startedOnFromInstant(startedAtMs)` when a start instant was found. If the grant was already erased there is no instant: `started_on` stays null, and `occurredOn` is the UTC day of `start_observed_at` (D35), so the entry and the view show a day either way and neither reveals that the couple's account was erased. `reconcilePlan` (one plan) first reads the plan with both ends null and returns at once if there is none.
4. **Withdrawn by HQ** (through the signed route, not the console). One transaction: `UPDATE ... SET withdrawn_at = ? WHERE ... withdrawn_at IS NULL AND start_observed_at IS NULL`, and only if exactly one row changed, `plan_withdrawn` with actor `{ kind: "hq" }`. Two page loads racing therefore write one entry, and the unique partial index on `plan_withdrawn` is the backstop.
5. **Conflict or any error** for one plan: logged by name, the plan stays unsettled, the others continue. A plan that keeps failing stays in the hint and uses one of the 25 places on every call; `logVenueFailure` names it by area only, so the operator sees repeated `reconcile` failures and HQ's `read_plans` shows that plan as `conflict`.

The unique partial indexes mean a second `plan_redeemed` or a second `plan_withdrawn` for a plan cannot be stored even if two page loads race.

Reconcile writes only when a hinted plan needs settling, so an ordinary page load is one read. On the development database, a page load that does settle takes the write lock; two such loads at once in the development server can meet `SQLITE_BUSY`, which `withLockRetry` absorbs. That is a known local limit, named in section 12.2 (risk 20), not a production behaviour.

### 5.7 Invite

Action `inviteStaffAction({ email, role })`, capability `staff.manage`. Result `VenueResult<VenueInvitationLine, "already_member" | "already_invited" | "email_unavailable" | "member_cap" | "invitation_cap">`.

1. Parse: the address lowercased and matched against the App's address pattern; the role one of `VENUE_ROLES`. Failure: `invalid` with `field`.
2. `mailer.configured` false: `email_unavailable`; nothing is written. A token that cannot be delivered is never minted.
3. `mintInvitationSecret()`.
4. The transaction: `reproveVenueScope(tx, scope, "staff.manage")`; this venue's `staff_invited` entries in the last hour at or over `INVITE_MAX_PER_HOUR`: `rate_limited` with `retryAt`; a current member whose `users.email` equals the address (`organisation_members` joined to `users`, by venue): `already_member`; an invitation for this address with a live send claim (`send_claimed_at > now - SEND_CLAIM_STALE_MS`): `already_invited`; one whose `last_sent_at` is inside `INVITATION_RESEND_COOLDOWN_MS`: `already_invited` with `retryAt`; an older, unsent or expired one: `UPDATE` it with the new `token_hash`, `role`, `expires_at = now + INVITATION_TTL_MS`, inviter and `send_claimed_at = now` (this rotates the link; the old one stops working); none: check `MAX_MEMBERS` (`member_cap`) and `MAX_PENDING_INVITATIONS` (`invitation_cap`) and `INSERT` with `send_claimed_at = now`. Then `staff_invited`, actor the member, payload `{ role }`. The address is not in the entry. The claim is what stops two owners pressing invite at once from sending two emails with two different links, of which only the second works.
5. After the commit: `sendInvitationEmail`. The link is `new URL("/invite/" + token, APP_ORIGIN).href`. Settle, whatever the answer: `UPDATE organisation_invitations SET last_sent_at = CASE WHEN :accepted THEN :now ELSE last_sent_at END, send_claimed_at = NULL WHERE id = ? AND organisation_id = ? AND token_hash = ?`. If not accepted, the line comes back with state `unsent` and the owner can invite the same address again at once. A timed-out send is not settled; its claim goes stale after `SEND_CLAIM_STALE_MS`.

`MAX_MEMBERS` and `MAX_PENDING_INVITATIONS` are abuse guards, not seats: the number of seats a venue gets is HQ question 2, open, and the running default is no seat limit (section 13.2).

The token exists in memory and in the email body. It is in no row, no entry, no result and no log.

### 5.8 Cancel an invitation

Action `cancelInvitationAction(invitationRef, form)` (plain form), capability `staff.manage`. One transaction: `reproveVenueScope(tx, scope, "staff.manage")`; `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ? RETURNING role`; no row: `not_found`; then `staff_invitation_cancelled` with `{ role }`. The link stops working because its hash is gone.

### 5.9 Accept an invitation

Action `acceptVenueInvitationAction(token, form)`, a plain form in the venue component on `/invite/<token>` that redirects to `value.next` on success and back to the invitation page with `?refused=<reason>` otherwise. It does not use `withVenueWrite`, because the person has no scope yet. Result `VenueResult<{ next: string }, "wrong_address" | "unverified" | "already_member" | "member_cap">`.

1. `isDemoMode()`: `preview`.
2. `resolveVenueConsoleGate().writesAllowed`: `switched_off`.
3. `hashInvitationToken(token)` null: `not_found`.
4. `clerkCurrentUser()` (as `settings.ts:788`): none gives `not_allowed`; the page sends signed-out visitors through `inviteAuthUrl` first (`src/lib/auth/invite-intent.ts:8-12`).
5. The verified primary address, by the project rule (`settings.ts:791-799`): missing or unverified gives `unverified`.
6. `hasAccountDeletionStartedWith(db, clerkUser.id)` (`src/server/account-deletion-lifecycle.ts:27-37`): true gives `not_found`. An early exit only, so the common case does no provisioning; the check that holds is step 8.0.
7. `userId = await getCurrentUser()`. This provisions the person, which is what admits them at the `/app` gate afterwards (4.5).
8. `acceptInvitation(db, { token, userId, clerkId: clerkUser.id, verifiedEmail }, { now })`, one transaction opened with `{ behavior: "immediate" }`:
   0. `hasAccountDeletionStartedWith(tx, clerkId)` again, inside the transaction: true gives `not_found`. Erasure starts in its own write transaction (`account-deletion-lifecycle.ts:39-58`, cited by the review, not re-read), so with both immediate, either erasure started first and this refuses, or this commits first and erasure then deletes the new member row (section 8.1). No member row can outlive an erasure that started before it.
   1. `SELECT id, organisation_id, email, role, invited_by_kind, expires_at FROM organisation_invitations WHERE token_hash = ?`, with an `// isolation-ok:` comment: the token is the proof, and there is no venue to scope by until it is found. No row, or `expires_at <= now`: if the caller already has a member row, return ok with `next: "/app/venue"` and write nothing (a double press, or a second tab, after the first accept deleted the row); otherwise `not_found` (unknown, cancelled and expired are one answer).
   2. `email` differs from the lowercased verified address: `wrong_address`.
   3. `SELECT id, organisation_id, role FROM organisation_members WHERE user_id = ?`. Another venue: `already_member`. Same venue, and the invitation is an HQ owner invitation (`role = 'owner'` and `invited_by_kind = 'hq'`) while the member is not an owner: `promoteToOwnerFromHq(tx, organisation, member.id, now)` (`members.ts`), which sets the role to owner and writes `staff_role_changed` with actor `{ kind: "hq" }` and the member as subject; then delete the invitation and finish. Same venue otherwise: delete the invitation and finish (a repeated accept succeeds, the role unchanged).
   4. Member count at `MAX_MEMBERS`: `member_cap`.
   5. `INSERT INTO organisation_members` (`newMemberId()`, role from the invitation).
   6. `DELETE FROM organisation_invitations WHERE id = ? AND organisation_id = ?`.
   7. `staff_joined`, actor the new member, payload `{ role }`.
9. `revalidatePath("/app", "layout")` (as `settings.ts:935`), then return `{ next: "/app/venue" }`.

While the console's writes are closed, step 2 refuses with `switched_off`; the invitation stays open and is accepted later if it has not expired (delegated decision, section 5.13).

GET on the invitation page only previews (`previewInvitation`): the venue's name and the role, or "no longer active". It never consumes the invitation and never shows the address.

### 5.10 Change a role, and 5.11 remove a person

Actions `changeStaffRoleAction(memberRef, form)` (field `role`) and `removeStaffAction(memberRef, form)`, plain forms, capability `staff.manage`. Result reasons `last_owner`, plus the common ones. Both go through one private function `applyMembershipChange(tx, scope, memberRef, nextRole | null, now)`:

1. `reproveVenueScope(tx, scope, "staff.manage")`, which checks `staff.manage` again on the fresh role.
2. `SELECT id, user_id, role FROM organisation_members WHERE organisation_id = ?` (all of them; a venue has at most 50).
3. The target by `memberRef`: absent `not_found`.
4. Same role: finish with no write.
5. `wouldLeaveNoOwner(members, { userId: target.userId, nextRole })` (`model.ts:60-68`): true gives `last_owner`.
6. `UPDATE organisation_members SET role = ? WHERE id = ? AND organisation_id = ?`, or `DELETE ... WHERE id = ? AND organisation_id = ?`.
7. `staff_role_changed` with `{ from, to }`, or `staff_removed` with `{ role }`; `subjectUserId` is the target.

Because the transaction is `BEGIN IMMEDIATE`, two owners acting on each other run one after the other, and the second sees the first's result at step 2. An owner may remove or demote themselves unless they are the last. A removed person's access ends at their next request (4.1).

The one path that can leave a venue with no owner is account erasure, which is never blocked. The venue then shows in the directory with `owners: 0`, and HQ repairs it with `invite_owner` (5.13).

### 5.12 Three small plan and account actions

Each of the three runs `reproveVenueScope(tx, scope, <its capability>)` as the first statement of its transaction.

- **Correct an address** (`correctAddressAction(planId, form)`, field `email`, `plans.resend`): the plan must be by email, not started, not withdrawn, with no live send claim. One transaction: `UPDATE ... SET recipient_email = ?, send_state = 'none', last_sent_at = NULL, send_failed_at = NULL, send_attempt_id = NULL, send_claimed_at = NULL WHERE id = ? AND organisation_id = ? AND delivery = 'email' AND withdrawn_at IS NULL AND start_observed_at IS NULL AND (send_claimed_at IS NULL OR send_claimed_at <= ? /* now - SEND_CLAIM_STALE_MS */)`; no row changed: read the row to name the reason (`sending` with `retryAt` for a live claim). Then `plan_address_corrected` (no address in the entry). The guard in the statement, not a read before it, is what stops a correction landing between a send's claim and its settle; and the settle's `recipient_email = ?` (5.3) means a send that read the old address can never mark the new one sent. It sends nothing; the coordinator then sends (5.3), which the hourly send limit bounds: that limit counts settled sends and live claims, never corrections.
- **Add the wedding date** (`addWeddingDateAction(planId, form)`, field `weddingDate`, `plans.issue`): the date must be a real calendar day (`invalid` with `field: "weddingDate"`). `UPDATE ... SET wedding_date = ? WHERE id = ? AND organisation_id = ? AND wedding_date IS NULL AND withdrawn_at IS NULL AND start_observed_at IS NULL`; no row changed and the plan exists: `already_set`, `already_started` or `already_withdrawn`, read from the row. Then `plan_date_added`. There is no edit and no clear, as in the locked design. It changes nothing about the couple's term and nothing on screen may say it does (ADR-009 section 5 is not approved).
- **Ask for more plans** (`askForMorePlansAction(form)`, `billing.manage`): if a `more_plans_asked` entry exists in the current allowance year, `already_asked` with its day; otherwise write the entry. Nothing is sent to anyone: HQ sees `morePlansAskedOn` the next time it reads the organisation. No price, no checkout, no promise of a reply.

### 5.13 HQ's calls through `venue-directory`

`POST /api/internal/venue-directory`. The handler's order and statuses are the issuance handler's (`src/server/venue-issuance/handler.ts:8-34`): disabled or misconfigured 503 `unavailable`; over `MAX_DIRECTORY_BODY_BYTES` 413 `invalid`; wrong content type or undecodable body 400 `invalid`; bad signature 401 `unauthorized`; unparseable command 400 `invalid`; then the store, whose errors map `invalid` 400, `not_found` 404, `conflict` 409, `unavailable` 503. Every response is JSON with `cache-control: no-store`. Nothing is logged. No response ever holds an invitation link or token, an address, a code, a fingerprint, a manifest hash, a label, a wedding date, a user, a project or a started day.

There is no nonce on these routes, so a signed request can be replayed for five minutes either side of its timestamp (`venue-map/signed-services.md` section 2.5). Every command below is therefore safe to replay, including an older one after a newer one.

**provision** (creating the venue is its approval; there is no self sign-up).
1. `command.environment` must equal the service environment: else `invalid`.
2. `mintInvitationSecret()` outside the transaction.
3. The transaction: `SELECT id, provision_hash FROM organisations WHERE sponsor_id = ?`. Found with the same `directoryCommandHash`: a replay, write nothing, send nothing. Found with a different hash: `conflict`. A slug already held by another sponsor: `conflict`. Otherwise `INSERT INTO organisations` (`newOrganisationId()`, `kind 'venue'`, the sponsor fields, the environment, the terms, `provision_hash`, `joined_on` = the Irish calendar day of `now`), `writeOwnerInvitation(tx, organisation, ownerEmail, now)` (role `owner`, `invited_by_kind 'hq'`, seven days), and `staff_invited` with actor `{ kind: "hq" }` and `{ role: "owner" }`.
4. After the commit, first time only, and only when `service.consoleOpen` is true: `sendInvitationEmail` through the injected mailer. If email is not set up, or the console's writes are closed, the venue still exists, nothing is sent, the claim `writeOwnerInvitation` set is cleared, and the readback says `firstOwnerInvitation: "unsent"`. HQ sends it later with `invite_owner` once the console is open. Reason: an owner invited into a console that is switched off would find "not found" behind the link (release-4). The simpler alternative, a stated order ("switch the console on before HQ provisions a venue with a real address"), is kept as the operator note in section 7.4, but the code does not depend on anyone remembering it.
5. Return the organisation readback.

**set_terms** (standing, eligibility window and allowance; the whole terms object is replaced).
The transaction: the organisation by sponsor id (`not_found`). `revision` greater than stored: `UPDATE organisations SET standing, allowance, eligibility_kind, eligibility_starts_at, eligibility_ends_at, terms_revision, updated_at WHERE id = ? AND terms_revision < ?`, then `standing_changed` with `{ from, to }` if the standing differs and `terms_changed` if the allowance or the window differ, both with actor `hq`. `revision` equal and every value equal: no write. Equal with different values, or lower: `conflict`. Return the readback. Nothing already given is touched by any standing.

**invite_owner** (for a venue with no owner: the first invitation lapsed or was never sent, or the only owner was erased).
The transaction: the organisation (`not_found`); any owner exists: `conflict`; an HQ owner invitation for the same address with a live send claim, or sent inside the cooldown: no write and no send (the replay case); otherwise delete this venue's HQ owner invitations and any invitation for the same address (a staff invitation an owner sent before being erased would otherwise collide with `organisation_invitations_address_unique`), then `writeOwnerInvitation` (which sets `send_claimed_at`), `staff_invited`. Then, when `consoleOpen` and `deps.mailer.configured`, send and settle as in 5.7 step 5; otherwise clear the claim, send nothing, and the readback reads `unsent` (the same rule as provision step 4; the mailer itself also refuses to send when unconfigured, section 3.2, D49).

An HQ owner invitation accepted by someone who is already a member of the same venue promotes them to owner (section 5.9, step 8.3), so "invite the coordinator who is still here to become the owner" works without removing them first.

**read_organisation.** No writes. The readback type in section 3.4: terms, the allowance year with `counted` and `remaining` (the same policy functions the console uses), member counts by role, `firstOwnerInvitation` (`accepted` when any owner exists; else from the HQ owner invitation row: `pending` when sent and unexpired, `unsent` when never accepted for sending, `expired`, or `none`), and `morePlansAskedOn`.

**read_plans.** Fifty plans a page, ordered by `(created_at, licence_code_id)`; the cursor is the last pair. For each plan: `readManifest` and `readback` (`canonical.ts:39-83`) give `issuedAt` and the state; a manifest whose `sponsorId` is not this venue's, or any integrity error, gives `state: "conflict"` for that plan only, so one damaged row cannot hide the rest. `complete` is true on the last page.

**The HQ support view entry.** When `reader` is `"operator"` and `cursor` is null, the store first writes `hq_view` (actor `hq`, empty payload) with `id = derivedEventId(organisationId, "hq_view", String(signedAt))`, inserted `ON CONFLICT DO NOTHING`, so a replay of the same signed request writes once. If that write fails the read returns `unavailable`: no view without its entry. `reader: "reconcile"` writes nothing, so an automated HQ job does not fill a record the venue's owners read. `read_organisation` writes nothing either: it returns counts, not plans.

HQ ending a started plan is not a directory operation and is not built here (ADR-009 line 96 keeps that in HQ).

### 5.14 Reasons and their sentences

`VENUE_REFUSAL_TEXT` in `src/lib/venue-console/result.ts`. Plain, sentence case, no promise of a term, a sender, a price or a reply, and no promise about plans not yet started (the copy test refuses "already given" and "still work" across the table). `<...>` is filled by the page on the server from facts it can read again after the redirect: `<left>` and `<limit>` from the frame, `<time>` in `cooldown` from the plan (`resendAvailableAtMs`), `<day>` in `already_asked` from the account. No sentence refers to a time, a field, a mark or a value the page cannot read again after the redirect, because neither `retryAt` nor the failing `field` travels in the address (section 7.3): `rate_limited` and `already_invited` say "Try again later." with no time, and `invalid` names no field and promises no mark (D52; widened from times to every claim after the second closure review). `result.test.ts` refuses `/marked|highlighted|below|above/i` across both tables. These words are delegated drafts; the founder may replace any of them (F20).

| Reason | Sentence |
|---|---|
| `preview` | This is a sample venue. Changes are not saved. |
| `switched_off` | This is not available right now. Nothing was changed. |
| `not_found` | That could not be found. |
| `not_allowed` | Your role does not include this. |
| `invalid` | Something in that could not be accepted. Check what you entered and try again. |
| `rate_limited` | That is a lot in one hour. Try again later. |
| `unavailable` | That did not go through. Try again. |
| `unconfirmed` | We could not confirm that email. Check the plan before sending again. |
| `limit_reached` | You have <left> of your <limit> plans left this year. (The screen adds `moreAllowanceNotice`, because only an owner can ask; F20 delegated edit, 14.6) |
| `standing_closed` | This venue is no longer giving plans through Signal Studio, so new plans cannot be made. Couples who have started keep their plans. |
| `issuing_unavailable` | New plans cannot be made right now. |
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
| `already_invited` | An invitation went to that address in the last hour. Try again later. |
| `member_cap` | This venue has reached the most people the console allows. Remove someone first. |
| `invitation_cap` | There are 20 invitations waiting. Cancel one first. |
| `last_owner` | A venue always keeps one owner. Make someone else an owner first. |
| `wrong_address` | This invitation was sent to a different address. Sign in with that address. |
| `unverified` | Verify your email address, then open the invitation again. |
| `already_asked` | You asked on <day>. |

Two give sentences live in `VENUE_SCREEN_TEXT`, not in the table above. `give_unavailable`, "That may not have gone through. Check Plans before you give again.", is shown by the Give page in place of the `unavailable` sentence when it reads `refused=unavailable` (D48). `give_invalid`, "Something in that could not be accepted, so no plans were made. Enter them again.", is shown in place of the `invalid` sentence when it reads `refused=invalid`, because a refused give redraws an empty form and the typed rows are gone (section 7.3, the experience review), so "check what you entered" would point at nothing (D52). Both swaps are made in one place, `resultNotice("give", query)` in `result.ts` (section 7.3, rule 4, D57), so no page picks its own sentence. Reason for the first: on a hosted database a commit whose acknowledgement was lost has an unknown outcome, and the action answers `unavailable`. The Give page then carries the same request key (section 7.3, rule 1), so a second press cannot mint twice, and if the give did commit the Give page goes to its given page instead of showing the form (section 7.1). The sentence still says to check, because a person may open a fresh Give page in another tab. One `invalid` case never shows `give_invalid`: a request key reused with different content (section 5.1, transaction step 2) is refused `invalid`, but that key is spent, so the Give page it returns to answers `moved` to the given page of the earlier give (section 7.1, step 6), which is what committed.

---

## 6. What a venue receives

### 6.1 The rules

1. Every object a venue receives is built in `src/lib/venue-console/view-model.ts` by a builder that copies named keys one at a time, in the manner of `toVenuePlanView` (`src/lib/venue-console/model.ts:194-211`). Each type has an exported key list, and so does every nested object and every variant of a union (the nested lists below). A builder rebuilds each nested object key by key too: assigning a nested object from its input, even one of the right type, is a spread by another name. No builder spreads a row. `view-model.ts` also exports `VENUE_VIEW_SHAPES`, a map from each type to its key list and, per key, the shape of a nested value, and `assertExactShape(shapeName, value)`, which walks the value recursively and fails on any missing or extra key at any depth. `view-model.test.ts` and `payload-allowlist.test.ts` both use it.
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
export const VENUE_FRAME_VENUE_KEYS = ["name", "since"] as const;
export const VENUE_FRAME_VIEWER_KEYS = ["name", "initials", "role"] as const;
export const VENUE_ISSUING_KEYS = ["available", "reason"] as const;
export const VENUE_EMAIL_KEYS = ["available"] as const;
export type VenueConsoleFrame = Readonly<{
  now: VenueInstant;
  sample: boolean;                                              // review and demo
  venue: Readonly<{ name: string; since: VenueDay }>;           // organisations.name, joined_on
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  places: readonly VenuePlace[];                                // placesFor(role) (policy)
  standing: VenueStanding;                                      // standingShownTo(role, standing) (policy)
  issuing: Readonly<{ available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" }>;
  email: Readonly<{ available: boolean }>;                      // createPlanMailer().configured: false while PLAN_EMAIL_ALLOWED is false, so the email option is hidden
  allowance: VenueAllowanceView;
  shelf: VenueShelfView | null;                                 // null for a viewer
}>;

// ── A plan in a list ─────────────────────────────────────────────────────
export const VENUE_PLAN_LINE_KEYS = ["id", "label", "weddingDate", "delivery", "state", "madeAt", "startedOn", "withdrawnAt",
  "resendAvailableAt", "runsUntilAtLeast", "daysLeftAtLeast", "next", "sendUnconfirmed"] as const;
export type VenuePlanLine = Readonly<{
  id: string;
  label: string;
  weddingDate: VenueDay | null;
  delivery: "email" | "code";
  state: VenuePlanState;
  madeAt: VenueInstant;
  startedOn: VenueDay | null;              // started_on, or the UTC day of start_observed_at when started_on is null (D35); null only until started
  withdrawnAt: VenueInstant | null;
  resendAvailableAt: VenueInstant | null;  // only while a sent plan is inside its cooldown; otherwise null
  runsUntilAtLeast: VenueDay | null;       // from startedOn as shown; null until started
  daysLeftAtLeast: number | null;
  next: "fix_address" | "copy_link" | "send_again" | "none";
  sendUnconfirmed: boolean;                // a send claim older than SEND_CLAIM_STALE_MS that never settled (section 5.3, step 6)
}>;

// ── One plan ─────────────────────────────────────────────────────────────
export const VENUE_PLAN_DETAIL_KEYS = [...VENUE_PLAN_LINE_KEYS, "recipientEmail", "sentAt", "failedAt", "madeBy", "withdrawnBy",
  "sharedTimeline", "canResend", "canWithdraw", "canHandOver", "canCorrectAddress", "canAddDate"] as const;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null;           // shownRecipient: the address the venue typed, only while the plan can still be emailed; null for a handed-over plan, once started or withdrawn, and once removed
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
export const VENUE_INSIGHT_TOTALS_KEYS = ["given", "withdrawn", "started", "waiting"] as const;
export const VENUE_BY_DELIVERY_KEYS = ["emailed", "handed"] as const;
export const VENUE_DAYS_MEASURE_KEYS = { withheld: ["withheld"], shown: ["withheld", "days"] } as const;
export const VENUE_USE_VIEW_KEYS = { not_counted: ["state"], too_few: ["state"],
  counted: ["state", "countedFrom", "countedThrough", "days", "weeks"] } as const;
export const VENUE_USE_DAY_KEYS = ["day", "planning"] as const;
export const VENUE_USE_WEEK_KEYS = ["weekStart", "planning"] as const;
// VenueRate and VenueTotal (model.ts:238-241) get one exported key list per variant in the same way: VENUE_RATE_KEYS and VENUE_TOTAL_KEYS,
// each keyed by the variant's discriminant, copied from the model's types when WP-RULES writes them.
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
export const VENUE_OWNER_KEYS = ["name"] as const;
export type VenueAccountView = Readonly<{
  standing: VenueStanding; since: VenueDay; allowance: VenueAllowanceView;
  owners: ReadonlyArray<Readonly<{ name: string }>>; moreAskedOn: VenueDay | null; canAsk: boolean;
}>;
export const VENUE_RECORD_ENTRY_KEYS = ["at", "dayOnly", "actor", "kind", "text", "planRef"] as const;
export type VenueRecordEntry = Readonly<{
  at: VenueInstant | VenueDay; dayOnly: boolean; actor: string; kind: VenueEventKind; text: string; planRef: string | null;
}>;
export const VENUE_RECORD_PAGE_KEYS = ["entries", "older"] as const;
export type VenueRecordPage = Readonly<{ entries: readonly VenueRecordEntry[]; older: string | null }>;
// older: the oe_ id of the last entry shown when an older page exists, else null. Never a time: a time cursor would let a reader
// page to the instant of a plan_redeemed entry and learn the console's clock for a couple's start (privacy-3).

// ── Action results ───────────────────────────────────────────────────────
export const VENUE_GIVE_OUTCOME_KEYS = ["plans", "replayed"] as const;
export type GiveOutcome = Readonly<{ plans: ReadonlyArray<VenuePlanLine>; replayed: boolean }>;
export const VENUE_HANDOVER_KEYS = ["code", "link"] as const;            // the one exception to the forbidden-key rule (6.1, rule 2)
export type VenueHandover = Readonly<{ code: string; link: string }>;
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
  daysToStart: readonly number[];                     // one per started plan, daysToStart(created_at, startedOn as shown) (policy), so never negative; never leaves this function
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
export function shownUse(input: { marksShown: boolean; captured: boolean; countedFrom: VenueDay | null; startedPlans: number; yesterday: VenueDay;
  dayCouples: ReadonlyArray<{ day: VenueDay; couples: number }>; weekCouples: ReadonlyArray<{ weekStart: VenueDay; couples: number }> }): VenueUseView {
  // marksShown is USE_MARKS_SHOWN from the policy module (false in this build); tests pass true to prove the rest.
  if (!input.marksShown || !input.captured || input.countedFrom === null) return { state: "not_counted" };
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
- The use statement is the one in `prove-use-source.md` section 3 (run there on an isolated database), with every period clamped to `now - USE_WINDOW_DAYS` days and to the counted-from day, and with this venue's `organisation_id` taken from the `VenueScope`. Its two `json_extract(c.notes, ...)` join terms are written `CASE WHEN json_valid(c.notes) THEN json_extract(...) END`, as in the reconcile hint (section 5.6). The proof's `WHERE ... json_valid(c.notes)` already kept a free-text note from raising in this session's probe (`_work/probe-json-use.mjs`: both forms returned the plan with the same plan, `SEARCH c` before `SEARCH p`), but only because SQLite tests that term at the `comp_codes` step; the guard inside the expression does not depend on the order the planner picks. It projects a label and a count and nothing else. `captured` is `env.SPONSOR_USAGE_EVENTS === "1"` and a salt of 16 or more characters, the two conditions the capture itself uses (`src/server/sponsored-use/capture.ts:15-18`, `:42`); `countedFrom` is the server variable `VENUE_USE_COUNTED_FROM` (a day), which nobody sets today. With either missing, or with `USE_MARKS_SHOWN` false (this build), the view is `not_counted`, and `loadInsights` does not run the use statement at all: it reads use only when the three switches are already on, so an off build never touches `sponsored_use_intents`.
- The shelf on Home is not suppressed. It is sent only to a role that holds `plans.view`, and it counts the lines that same reader is sent, so it tells them nothing the list does not. Everything a viewer is sent goes through `shownInsights`.

### 6.4 Where every per-couple field comes from

Only `VenuePlanLine` and `VenuePlanDetail` describe one couple. Every value comes from `organisation_plans` or from this venue's own record. No view builder reads `entitlements`, `comp_codes`, `users` (for a couple), `workspaces` or anything inside a project.

| Field | Source | Never from |
|---|---|---|
| `id` | `organisation_plans.id` | the licence code id, the issuance id |
| `label` | `label`, typed by the venue and checked by `validateGiveInput` | the couple's project or account name |
| `weddingDate` | `wedding_date`, typed by the venue at give or through `addWeddingDate` | the couple's own date on their project |
| `delivery` | `delivery` | |
| `recipientEmail` (detail only) | `recipient_email`, typed by the venue, through `shownRecipient`: null once started, withdrawn or removed | the address of the account that started the plan |
| `state` | `deriveVenuePlanState` (`model.ts:100-106`) with capacity `withdrawn` when `withdrawn_at` is set, `claimed` when `start_observed_at` is set, otherwise `available`, and `send` from `send_state`. The two columns are written only from the canonical readback, by `withdraw.ts` and `reconcile.ts` | a read of the code row at view time |
| `madeAt`, `withdrawnAt` | `created_at`, `withdrawn_at` | |
| `sentAt`, `failedAt` (detail only) | `last_sent_at`, `send_failed_at` | a provider's delivery report (none exists) |
| `startedOn` | `started_on`: the UTC day of the grant's start, copied once by `reconcile.ts`; when it is null because the grant was erased before the console looked, the UTC day of `start_observed_at` (D35, founder question F19) | the first board view, any later moment |
| `runsUntilAtLeast`, `daysLeftAtLeast` | `runsUntilAtLeast(startedOn)` and `daysLeftAtLeast(startedOn, Irish today)` (policy), from `startedOn` as shown: the start day plus 548 days. When the day is the observation day (D35) it can be later than the real start; see the note below the table | `entitlements.expires_at`, the venue's wedding date |
| `resendAvailableAt`, `next` | `last_sent_at`, the state and `RESEND_COOLDOWN_MS` (`model.ts:113-128`) | |
| `madeBy`, `withdrawnBy` (detail only) | the actor of this plan's `plan_issued` and `plan_withdrawn` entries, resolved to `users.name` at read time; "A former member" when the actor is null or gone; "Signal Studio" for an HQ withdrawal | a stored name |
| `sharedTimeline` (detail only) | the constant `null` | |
| `can...` (detail only) | the reader's role, the state, the two switches and `email.available` | |

`start_observed_at` has no key in any view, so the console's own clock at the moment it noticed a start can never be shown as the couple's time. Only its UTC day is ever used, and only in place of a missing `started_on` (D35), so a plan whose couple erased their account looks the same, key for key and null for null, as one whose couple did not. The observation day is on or after the real start day, so the day shown can be later than the truth, never earlier. The cost: "runs until at least" is then computed from a later day than the real one, so for an erased couple it can name a day past their real term. No couple account exists then to be misled, and the venue's line is about a plan that no longer has an account behind it; F19 asks the founder whether that trade is right.

### 6.5 Export

A venue downloads nothing in v1 (decision 19). There is no export route, action or file. If one is added later it must be built from `VenuePlanLine` only and pass `payload-allowlist.test.ts` unchanged. The only export this work touches is a staff member's own account export (section 8.2).

### 6.6 The record

Readable by owners: the newest ten entries on Team (`recent`) and the whole record, fifty a page, at `/app/venue/team/record`. `loadRecord` reads `organisation_events` for the scope ordered by `created_at` descending then `id` descending, pages by an `oe_` id cursor (section 3.2, `loadRecord`; served by the index on `(organisation_id, created_at, id)`), so a batch of entries written at one instant is never split or lost at a page boundary, left-joins `organisation_plans` on `(organisation_id, plan_id)` for the label and `users` for the actor's and the subject's names, and builds each entry from fixed phrases:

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
| `staff_role_changed`, `staff_removed` | staff name, or "Signal Studio" (an HQ owner invitation accepted by a current member, section 5.9) | "changed {subject} from {from} to {to}", "removed {subject}" |
| `standing_changed`, `terms_changed` | "Signal Studio" | "changed the account's standing", "updated the account's terms" |
| `more_plans_asked` | staff name | "asked about more plans" |
| `hq_view` | "Signal Studio support" | "looked at this venue's plans" |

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
  plans/[planId]/page.tsx   One plan: waiting, started or withdrawn tasks.page.app-venue-plans-by-plan-id
  insights/page.tsx         Insights. For a viewer: Totals          tasks.page.app-venue-insights
  team/page.tsx             Team                                    tasks.page.app-venue-team
  team/record/page.tsx      The record, fifty a page                tasks.page.app-venue-team-record
  account/page.tsx          Account                                 tasks.page.app-venue-account
  given/[requestKey]/page.tsx  What was just given, one plan or a batch   tasks.page.app-venue-given-by-request-key
  _lib/open.ts              not a route (a private folder): openVenuePage, the wiring for resolveVenuePage
```

The ids on the right are the ones `scripts/experience/validate.mjs` derives and requires in `experience/registry.json` (`venue-map/ui-shell.md` section 7.5; the not-found form is confirmed by `experience/registry.json:1560`, `:1601`). The dynamic segments are written in kebab case, `plans-by-plan-id` and `given-by-request-key`: the validator turns camel case into hyphens (`validate.mjs:166`) and refuses any id outside `^[a-z0-9]+(?:[.-][a-z0-9]+)*$` (`:397`, read in this session), so the earlier `...-by-planId` could never validate. Use `reviewTier: "core"` so no entry needs a critical-fixture mapping. The `error.tsx` and `not-found.tsx` entries both take surfaceType `error` in the same folder, and the validator keys a registered route by `route|surfaceType|parallel context` (`validate.mjs:196-198`) and refuses a second entry with the same key (`:444-447`). So the error entry keeps route `/app/venue`, and the not-found entry has no `route` and carries `trigger` "Open a venue console address that is switched off, outside the person's venue or role, or unknown" instead, which the validator accepts in place of a route (`:422`) (D60). The full registry entry, with the archetype each page takes, is in BUILD-PLAN WP-UI-INTEGRATE.

There is no `layout.tsx` in the segment. `src/app/app/layout.tsx` is not edited ("One tree, always", its comment at lines 92-110, from the map).

Every page has the same first lines. The literal `requireAppAccessTasks()` call stays in each page file by convention (`src/app/app/wedding/guests/page.tsx:26`; AD-005, quoted in the assertion message at `src/server/app-gate-parity.test.mjs:136-157`). The parity test does not require it of these pages: it refuses any call or import of the narrower `requireAppAccess()` under `/app` (`:99`, `:111`) and names four existing pages that must call the wide gate (`:136-147`). Adding the venue pages to that named list is optional and is not part of any work package.

```tsx
export const dynamic = "force-dynamic";
export const metadata = { title: "Plans · Signal Studio" };       // constant on every page; no page uses generateMetadata (pin P21)

export default async function VenuePlansPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAppAccessTasks();                                   // src/server/app-access.ts:35
  const opened = await openVenuePage("plans", (await searchParams) ?? {});
  const lines = opened.sample ? opened.review.plans : await loadPlans(db, opened.scope, opened.nowMs);
  return <VenuePlans frame={opened.frame} lines={lines} />;        // root element: <main id="app-main-content" tabIndex={-1}>
}
```

`src/app/app/venue/_lib/open.ts` holds `openVenuePage(place, query, target?)`, which builds a `PageContext` from `resolveVenueConsoleGate()`, `isDemoMode()`, `process.env`, `createPlanMailer().configured`, `Date.now()`, `db` and `currentVenueScope`, calls `resolveVenuePage` (`src/server/venue-console/open-page.ts`, section 3.2), and turns its answer into `notFound()`, `redirect(goTo)` or the opened page. All the logic is in `resolveVenuePage`, which takes its facts as arguments so `open-page.test.ts` runs every cause without Next (D50). The wiring itself is pinned by "P24 open" (section 9.1): the gate is `resolveVenueConsoleGate()` with no argument, demo is `isDemoMode()` and scope is `currentVenueScope`, the last two used once only outside the file's imports, and `open.ts` never reads `entryVisible`, `VENUE_CONSOLE_ENABLED` or `placesFor` itself.

In the review branch every page first checks `opened.state === "loading"` and, if so, returns `<VenueLoading />`, the component `loading.tsx` renders, so the loading state has an address. No page has any other review-only branch, with one exception: the one-plan page passes `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}`, the same sample-data ternary the Plans page above uses for its lines (it looks the handover up by the id of the plan the opener resolved, so the path parameter is still read only to pass `{ planId }`, P14), so the reveal island has the fixture's invented code and link to show after a press (section 7.5, D62). The given state is the given page itself, rendered from `opened.given` exactly as on the live path (D47). The loading branch does not exist on the live path, where `state` is never read, and on the live path `reviewHandover` is undefined.

The order of `resolveVenuePage(context, place, query, target)`; each "not found" names the cause the test asserts:

1. `if (!context.gate.entryVisible)`: not found, `switched_off` (`src/lib/venue-console/flags.ts:46-51`).
2. `if (context.demo)`: `state = reviewStateFrom(query.state)` (validated against `REVIEW_STATES`, default `"resting"`; the only query value read in review, where `key` is ignored), `review = reviewVenueConsole(state)`; `place` not in `review.frame.places`: `place_not_allowed`; `target.planId` with no `review.details[planId]`: `unknown_id`; `target.requestKey` other than `REVIEW_GIVEN_KEY`, or `review.given` null: `unknown_id`. The shape checks of step 3 do not run here, because the fixture's plan ids are `p-01` to `p-11` (`review-fixture.ts:65-88`). Return the sample with `plan`, `given` and, on the Give page (place `give` and no `target`), `requestKey = newRequestKey()`; the given page's `requestKey` is null. Nothing after this step runs in review, so no statement is made.
3. Shape checks before any statement: `target.planId` must match `/^op_[0-9a-f]{24}$/`, `target.requestKey` must match the request-key shape `/^[A-Za-z0-9_-]{16,128}$/` (decision 3); otherwise `malformed_id`.
4. `scope = await context.scope()`; none: `no_venue`.
5. `if (!placesFor(scope.role).includes(place))`: `place_not_allowed`. The given page opens as place `give`, so only a role that can give reaches it.
6. On the Give page only (place `give` and no `target`). The given page passes `target.requestKey`, never reads `query.key` and skips this step. On the Give page: when `query.key` is one string with the request-key shape, `loadGiven(database, scope, key, now)`; lines found: answer `moved` to `/app/venue/given/<key>` (the give it names has committed, D48); none: `requestKey = key` (an unspent key comes back unchanged). With no `key`, more than one, or a wrong-shaped one: answer `moved` to `/app/venue/give?key=<newRequestKey()>`. This runs after steps 4 and 5, so a person outside the venue or the role still gets not found and is never handed a key. `openVenuePage` performs it with `redirect()`, which replaces the history entry outside a server action, so the key is in the address before the form is drawn, and a reload, or a retry from the error boundary after a lost answer, opens the same key (D48). Review mode never reaches this step: step 2 ignores `key` and never moves.
7. For `home`, `plans` and `insights`: `await reconcilePlans(database, scope, now)` (never throws). The one-plan page calls `reconcilePlan` for its plan instead.
8. The target: `plan = await loadPlan(database, scope, planId, now)`, null: `unknown_id`; `given = await loadGiven(database, scope, requestKey, now)`, null: `unknown_id`. Another venue's id and an id nobody used take the same path to the same cause.
9. `frame = await loadFrame(database, scope, { env, emailConfigured, now })`, and answer `open`.

Page by page:

| Page | Place | Reads after `openVenuePage` | Notes |
|---|---|---|---|
| Home | `home` | owner, coordinator: `loadPlans` (the waiting lines); viewer: `loadInsights` | first run is `frame.shelf.made === 0` |
| Give | `give` | nothing more | binds `opened.requestKey` into the form (`givePlansAction.bind(null, opened.requestKey)`); passes `notice = resultNotice("give", query)`, which is `give_unavailable` for `refused=unavailable` (section 5.14, D57) |
| Plans | `plans` | `loadPlans` | search and filters work on the lines already sent; nothing is searched on the server |
| One plan | `plans`, target `{ planId }` | nothing more: `opened.plan` (review: the fixture's detail) | the link and code are not part of this render on the live path (decision 15); in review the fixture's invented handover is passed as `reviewHandover` for the reveal island, which shows it only after a press (D62) |
| Given | `give`, target `{ requestKey }` | nothing more: `opened.given`, the lines in request order | the lab's given moment for one plan and for a batch, showing only the lines of that give; each line links to its one-plan page, where the reveal press is (decision 15). No code or link is part of this render |
| Insights | `insights` | `loadInsights` | |
| Team | `team` | `loadTeam` | |
| Record | `record` | `loadRecord(db, scope, { before })`, `before` the `?before=` value when it matches `/^oe_[0-9a-f]{24}$/`, else null | |
| Account | `account` | `loadAccount` | |

Home, Give, One plan, Team and Account pass `notice = resultNotice(place, query)` to their screen (section 7.3, D57); no page reads `done` or `refused` any other way.

Loading, error and not found:

- `loading.tsx` is a server component with no data. It cannot know the role, so it draws no plan sheet: a header block, three plain bars, `aria-busy="true"` and a status line "Loading". It covers every page below it. The lab's loading state draws the plan sheet; that is changed here because a viewer must never be shown the shape of a list they cannot have (named to the design owner, section 12).
- `error.tsx` is `"use client"`, takes `{ error, retry, reset }` with both callbacks optional and calls `(retry ?? reset)?.()` (the repo's practice, `src/app/app/wedding/guests/error.tsx:12-20`, from the map). It shows a fixed heading, "That may not have gone through. Check the page before you try again.", and `Reference {error.digest}` when present. It never says nothing was changed: an action whose answer was lost may have committed, and on Give the retry opens the same key, which goes to the given page if it did (7.1 step 6). P14 holds that sentence in `error.tsx` and refuses "Nothing was changed" there. It never renders `error.message`. It has its own small stylesheet and renders the `<main id="app-main-content">` landmark.
- `not-found.tsx` renders the landmark, "This page is not here.", and a link to Home (`/app/home`). The console being off, a person in no venue, a role without the page, a malformed id, and another venue's plan id or request key all end here and are the same bytes. Each cause is a case in `open-page.test.ts` (section 9.1, D50).
- No error from `code-custody.ts` can reach a page boundary: `reconcile.ts` catches everything it calls, and the other two callers are actions inside `withVenueWrite`.

The way in:

- `src/lib/product-urls.ts`: add `export const VENUE_CONSOLE_APP_PATH = "/app/venue";` and `export const VENUE_CONSOLE_LABEL = "Venue";` beside `AUTOMATIONS_APP_PATH` (`:172-173`).
- `src/components/shell/shell-nav.ts`: add `export const VENUE_DESTINATIONS: readonly ShellDestination[] = [{ id: "venue-console", label: VENUE_CONSOLE_LABEL, href: VENUE_CONSOLE_APP_PATH, icon: "projects", owns: [VENUE_CONSOLE_APP_PATH] }];` and spread it into `ALL` (`:212`), the pattern `WEDDING_DESTINATIONS` uses (`:202-206`). That gives the breadcrumb and the active row. The icon reuses a name the sidebar already uses, so the fifteen-icon contract is untouched; which icon is the design owner's call.
- `src/components/app/conversation-navigation-runtime.tsx`: beside `canShowMessages` (`:14-25`) add `const canShowVenue = cache(() => venueEntryVisible({ gate: resolveVenueConsoleGate(), demo: isDemoMode(), scope: currentVenueScope }));` (`venueEntryVisible` in `open-page.ts`: false when the gate is off, true in review, otherwise whether a scope resolves, false when that throws; tested in `open-page.test.ts` and pinned by P23, D50) and pass `venueEnabled={await canShowVenue()}` in `ConversationShellSidebar` (`:73-76`).
- `src/components/shell/app-sidebar.tsx`: a new optional prop `venueEnabled = false` in the props at `:183-198`; the row renders only when it is true. The layout's Suspense fallback (`src/app/app/layout.tsx:134`) passes nothing, so the row is absent until the server has decided.
- `src/lib/auth/app-return.ts`: add `"/app/venue"` to `STATIC_APP_PATHS` (`:8-14`) so a signed-out member who opens the console returns to it after signing in. Not verified: I did not read the function that consumes the set or its tests.
- Not changed in v1: the command palette's own list (`src/components/app/suite-command-root.tsx:37`) and the top bar's create button, which will offer "New task" on venue pages (`src/lib/shell-create.ts:21-25`). Both are in section 12.

The invitation page. `src/app/invite/[token]/page.tsx` takes `searchParams` beside `params` and gains one line after `const { token } = await params;` (`:100`) and before `loadInvitePreview(token)` (`:102`):

```tsx
if (isOrganisationInvitationToken(token)) return <OrganisationInvitation token={token} notice={invitationNotice((await searchParams) ?? {})} />;
```

`OrganisationInvitation` is an async server component in `src/components/app/venue/organisation-invitation.tsx`. In order: console off shows "This invitation is not available right now." (checked first, so review mode never shows a venue invitation on a deployment where the console is off); review mode shows a sample invitation and reads nothing; `previewInvitation(db, token, Date.now())`; `gone` shows "This invitation is no longer active."; signed out (no `clerkCurrentUser()`) shows the venue name, the role and links built with `inviteAuthUrl("sign-in" | "sign-up", "/invite/" + token)` (`src/lib/auth/invite-intent.ts:8-12`); signed in shows the same with one plain form bound to `acceptVenueInvitationAction.bind(null, token)`, which redirects to `value.next` (section 7.3), and above the form the `notice` the page passed, shown as given. A refused accept returns to `/invite/<token>?refused=<reason>` (section 7.3); `invitationNotice` in `result.ts` turns the six reasons an accept can show (`wrong_address`, `unverified`, `already_member`, `member_cap`, `preview`, `unavailable`) into their sentences and anything else into null, so a person signed in with another address reads the `wrong_address` sentence instead of the same form again (D61). The component reads no query itself. A venue token never reaches the `pending_invites` lookup, and a project token never reaches this component. The page file itself takes `searchParams`, gains three imports (`OrganisationInvitation`, `isOrganisationInvitationToken`, `invitationNotice`) and that one line, and reads the query only there, only through `invitationNotice`; the project-invite branch reads no query (P14). None of this contains a word the page's copy scan bans (`src/server/venue-never-a-collaborator.test.ts:264-291`, which bans words such as "seat", "trial" and "€", not query reads; read in this pass). `/invite/(.*)` is already public in the proxy (`src/proxy.ts:163`), so no proxy change is needed.

### 7.2 Why actions, and why one route handler

Every console write is a server action in `src/server/actions/venue-console.ts`: it is bound to the session, the framework checks the origin, it runs one at a time per client, and `revalidatePath` re-renders the page in the same round trip. Because an action is a public POST entry point, each one runs the whole of `withVenueWrite` (section 5.0) and takes nothing on trust from the page that rendered the form.

HQ has no session, so its calls are one route handler, `POST /api/internal/venue-directory`, guarded by its own signature (section 3.4). No console read or write is a route handler, and nothing in the console is callable with a token in a URL.

### 7.3 The actions

All in `src/server/actions/venue-console.ts`. No argument names a venue. Under the one client-JavaScript default at the end of this section (decision 41), every action except `revealHandoverAction` is a plain form action: the screen binds the fixed arguments (`sendPlanAction.bind(null, planId)`, `givePlansAction.bind(null, requestKey)`), the form posts the rest as named fields, and the action's body is one `withVenueWrite` call whose `VenueResult` goes to `redirectWithResult`, or for `givePlansAction` only to `giveRedirect` (neither exported), which calls `redirect()` and never returns. So the browser receives a redirect, never a result. A bound argument is client input: Next encrypts the variables an inline action closes over (`server-actions.md:85`), not the arguments given to `.bind`, which travel in the page and come back with the post. So every action checks the shape of its bound argument and resolves it through the venue scope, exactly as it treats a form field. `T` below is the value of that `VenueResult` and `R` lists every value `?refused=` can carry besides `VenueCommonReason`. `retryAt`, `left` and `limit` are not carried in the address: the page recomputes `left` and `limit` from the frame and a cooldown's time from the plan, and the two sentences that would need `retryAt` (`rate_limited`, `already_invited`) say "Try again later." with no time (section 5.14, D52). A field that failed validation comes back as `refused=invalid` alone, so the give form uses the browser's own field checks (`required`, `maxlength="80"`, `type="email"`, `type="date"`) and a batch is rarely refused for a field. (Corrected in the amendment: the first form of this section had each action return its `VenueResult` to a client island, which contradicted decision 41.)

```ts
// Plain form actions: body = redirectWithResult(place, doneKind, await withVenueWrite<T, R>(action, (scope) => service(...)));
//   givePlansAction alone: body = giveRedirect(requestKey, await withVenueWrite<GiveOutcome, R>(action, (scope) => givePlans(...)))
function redirectWithResult(place: string, done: string, result: VenueResult<unknown, string>): never;   // not exported
//   ok: redirect(place + "?done=" + done); refused: redirect(place + "?refused=" + result.reason)
function giveRedirect(requestKey: string, result: VenueResult<GiveOutcome, string>): never;            // not exported
//   ok: redirect("/app/venue/given/" + requestKey), with no done key, because that page is the result (D47);
//   refused: redirect("/app/venue/give?refused=" + result.reason), with "&key=" + encodeURIComponent(requestKey) appended only when
//   requestKey matches /^[A-Za-z0-9_-]{16,128}$/ (decision 3); otherwise the key is left out and the Give page mints a new one (7.1 step 6)
export async function givePlansAction(requestKey: string, form: FormData): Promise<never>;
//   fields: label, weddingDate, delivery, email, one set per row, at most 25 rows, parsed into givePlans' raw input (validateGiveInput)
//   T GiveOutcome; R "limit_reached" | "standing_closed" | "issuing_unavailable" | "email_unavailable" | "too_many"
//   success, one plan or a batch: to /app/venue/given/<requestKey>; a refusal: to /app/venue/give?refused=<reason>&key=<requestKey>,
//   so the re-rendered form carries the same key (D48). Both through giveRedirect.
export async function sendPlanAction(planId: string, form: FormData): Promise<never>;
//   T VenuePlanLine; R "cooldown" | "already_started" | "already_withdrawn" | "not_emailed" | "email_unavailable" | "send_failed" | "standing_closed" | "unconfirmed"; done=sent
export async function correctAddressAction(planId: string, form: FormData): Promise<never>;
//   field: email. T VenuePlanLine; R "already_started" | "already_withdrawn" | "not_emailed" | "sending"; done=address_corrected
export async function addWeddingDateAction(planId: string, form: FormData): Promise<never>;
//   field: weddingDate. T VenuePlanLine; R "already_set" | "already_started" | "already_withdrawn"; done=date_added
export async function withdrawPlanAction(planId: string, form: FormData): Promise<never>;
//   T VenuePlanLine; R "already_started" | "already_withdrawn" | "issuing_unavailable" | "sending"; done=withdrawn
//   the four plan actions above return to /app/venue/plans/<op_id>
export async function inviteStaffAction(form: FormData): Promise<never>;
//   fields: email, role. T VenueInvitationLine; R "already_member" | "already_invited" | "email_unavailable" | "member_cap" | "invitation_cap"; done=invited
export async function cancelInvitationAction(invitationRef: string, form: FormData): Promise<never>;   // T null; done=invitation_cancelled
export async function changeStaffRoleAction(memberRef: string, form: FormData): Promise<never>;
//   field: role. T VenueStaffLine; R "last_owner"; done=role_changed (rule 3: to /app/venue when the new role cannot open the team page)
export async function removeStaffAction(memberRef: string, form: FormData): Promise<never>;              // T null; R "last_owner"; done=removed
//   the four staff actions return to /app/venue/team
export async function askForMorePlansAction(form: FormData): Promise<never>;                            // T { askedOn: string }; R "already_asked"; done=asked; to /app/venue/account
export async function acceptVenueInvitationAction(token: string, form: FormData): Promise<never>;
//   no withVenueWrite: the token is the proof. T { next: string }; R "wrong_address" | "unverified" | "already_member" | "member_cap"
//   success redirects to next (/app/venue); a refusal returns to the invitation page it came from, /invite/<token>?refused=<reason>,
//   where invitationNotice turns the reason into the sentence the component shows (section 7.1, D61)

// The one island (rule 2): its result lives in component state, so it returns rather than redirects.
export async function revealHandoverAction(planId: string):
  Promise<VenueResult<{ code: string; link: string }, "already_started" | "already_withdrawn" | "standing_closed">>;
```

`done` takes only the nine kinds above (`sent`, `address_corrected`, `date_added`, `withdrawn`, `invited`, `invitation_cancelled`, `role_changed`, `removed`, `asked`), each a key of `VENUE_SCREEN_TEXT`; `refused` takes only a key of `VENUE_REFUSAL_TEXT`. The given page's heading is the `given` key of `VENUE_SCREEN_TEXT`, which the page reads by itself and never from the address. A page that reads any other value shows nothing for it.

One function turns the query into the sentence a page shows (D57). `result.ts` exports `VENUE_DONE_KINDS`, the nine kinds above as a constant, and `resultNotice(place: VenuePlace, query): string | null`. It accepts `done` only when the value is one of `VENUE_DONE_KINDS`, so `?done=given` and `?done=give_unavailable` give null although both are keys of `VENUE_SCREEN_TEXT`. It accepts `refused` only when `Object.hasOwn(VENUE_REFUSAL_TEXT, value)`, so `?refused=constructor` and `?refused=__proto__` give null rather than a member of the object's prototype. For `("give", "unavailable")` it gives `VENUE_SCREEN_TEXT.give_unavailable`, and for `("give", "invalid")` `VENUE_SCREEN_TEXT.give_invalid` (section 5.14); on any other page `unavailable` and `invalid` give the ordinary sentences. A value that is not one string (absent, or repeated as an array) gives null, and so does anything else. The page then fills `<left>`, `<limit>`, `<time>` and `<day>` from facts it reads again on the server. Five screens take the result as a prop, `notice: string | null`: `VenueHome`, `VenueGive`, `VenuePlan`, `VenueTeam` and `VenueAccount`. Home is among them because rule 3 sends a demoted owner's `role_changed` to `/app/venue`; the record page is not, because no action returns to it. The invitation page, outside the console's folders, has its own reader, `invitationNotice(query)`, which reads `refused` only and accepts only the six reasons an accept can show (section 7.1, D61); its component, `OrganisationInvitation`, takes the answer as `notice` too.

The `redirect()` behaviour inside a server action (a 303 that the browser follows with a fresh render) is the documented pattern, but the 303 itself was not re-read in `node_modules/next/dist/docs/` for this amendment; WP-ACTIONS reads it before writing the file. The history behaviour was read in the closure review: `redirect()` pushes inside a server action and replaces everywhere else (`03-api-reference/04-functions/redirect.md:29-31`), which is what 7.1 step 6 relies on.

`givePlansAction` and `sendPlanAction` pass `createPlanMailer()`; `inviteStaffAction` passes `createVenueMailer()` (decision 39).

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

Four things the screens must respect, because the server depends on them:

1. The request key is made on the server, and it is in the address before the form is drawn: a Give page opened with no usable `key` is moved to `/app/venue/give?key=<a new key>` (7.1 step 6), so a reload or the error boundary's retry after a lost answer opens the same key. The key travels with the form and survives a refusal: `giveRedirect` sends the refusal to `/app/venue/give?refused=<reason>&key=<the same key>`, and the re-rendered form binds that key again, so a retry after an unknown outcome cannot mint a second plan (I8, D48). If the key is already spent (the give committed and only its answer was lost), the Give page answers `moved` and goes to `/app/venue/given/<key>` instead of showing the form. A new key comes only from a Give page opened without a usable one. The bound key is client input like any field: `givePlans` checks its shape, and `giveRedirect` puts it back in the address only when it has that shape. The key is random and names nobody (decision 3), so it may travel in the address.
2. The result of `revealHandoverAction` lives in component state. It is never put in a URL, a cookie, storage, an analytics event or a log, nor in an element attribute (`id`, `class`, `aria-label`, `title`, `name`, `alt`, `type` or any `data-*`, `data-sentry-*` among them), because Sentry's browser tracing names an interaction span after the element pressed and those attributes (decision 28, D44). A copy control's label is fixed text such as "Copy link". The link is shown as text to copy, never as an anchor. "P21 components" holds the attribute rule.
3. After `changeStaffRoleAction` on yourself the redirect renders the console afresh with the new role, so a demoted owner sees the console they now have (and lands on `/app/venue` if the team page is no longer theirs).
4. Only these ever reach a URL: the path (with an `op_` id on the one-plan page and a request key on the given page), `state` (review mode), `before` (an `oe_` id), `key` (on Give only, a request key) and `done` or `refused` (a fixed vocabulary). Find and filter on the Plans page live in component state, never in the address; if the find box cannot be a small island within the budget, it is left out rather than built as a GET form, because a GET form would put a couple's label in the URL, the history and the `Referer`. Every page exports constant `metadata`; no page uses `generateMetadata`, so no label or name reaches a title. Pin P21 refuses `generateMetadata`, `document.title`, `history.pushState` and `replaceState`, `useSearchParams`, `method="get"` and a non-literal `router.push` or `router.replace` in the console's pages and components, and P14 is extended so pages read only the `state`, `before`, `key`, `done` and `refused` query keys (`key` only in the Give page, and only by passing the query to `openVenuePage`, which checks its shape), and reach `done` and `refused` only by passing the query to `resultNotice(place, query)` (D57), never indexing `VENUE_SCREEN_TEXT` or `VENUE_REFUSAL_TEXT` with a query value and never echoing one. Reason: `/app/venue` stays measured by analytics (delegated decision; a signed-in staff surface, unlike the couple's arrival pages), so the URL and title must never carry a couple.

**Client JavaScript, one default.** Every action except reveal is a plain `<form action={...}>` that ends in a redirect to a fixed-vocabulary address (`?done=<kind>` or `?refused=<reason>`, never a name, an address or a code; give alone goes to its given page, or adds its own request key to a refusal), with the sentence looked up in `VENUE_REFUSAL_TEXT` or `VENUE_SCREEN_TEXT` on the server. Reveal stays a small island, because its result must live in component state (rule 2). The venue `error.tsx` stays, as a client boundary. Reason: the budget has almost no room. `venue-map/ui-shell.md` section 7.2 says about 1.1 to 1.4 KiB of headroom; `prove-critic-followups.md` section 3 measured the build in the checkout at 1195.5 KB against a 1198 KB total ceiling (2.5 KB) and the largest chunk at its 63.1 KB ceiling (no headroom at all), and was not sure that build came from HEAD. Neither was measured on the CI runner. Islands for pending state are an improvement WP-SCREENS may add only if the measured build, on the first build that contains both WP-PAGES and WP-SCREENS, has room for them. A raise of the ceiling is founder question F16 and nothing else; this design names no other route to one. The repository itself disagrees on who may raise it (`.github/workflows/verify.yml:98` against the note in `contracts/venue-surface-performance-budgets.v1.json`, both cited by the review, not re-read), which is why the design names one authority.

**An experience review of this default runs in three parts** (D48; no review lens covered it). It looks at what the plain-form default costs a person: a refused batch of up to 25 loses every typed row, because the refusal renders a fresh form (only the request key survives); a double press turns a success into a refusal on withdraw (`already_withdrawn`) and send (`sending`), while a double press on give replays to the same given page; and nothing shows that a press is in progress. Its findings go to WP-SCREENS as changes that stay inside this default (for example the order of fields, a smaller default batch, or wording), or to the founder as part of F16 when they need room in the budget.

- (a) **Paper review, before WP-SCREENS is claimed.** Read against sections 5.1, 5.14 and 7.3 of this design, `REVIEW_ADDRESSES` (section 7.5) and the lab's give and batch forms, the lab used for field order and batch size only. It covers the rows lost on a refusal, double presses on withdraw, send and give, and the missing pending sign. It is recorded in `decisions.md` or in a draft WP-SCREENS pull request opened before the package is claimed; WP-SCREENS does not start without it. The review-mode fixture runner cannot carry this part, because WP-SCREENS creates it.
- (b) **Walk, in WP-PAGES** (a done-when item). On the review dev server, open `/app/venue/give`, press give and see the `preview` refusal come back as a fresh form, with the key the form posted carried in the address as `&key=` (this checks `giveRedirect`'s address only). In review the re-rendered form binds a fresh key by design (7.1 step 2), so this walk does not show reuse; reuse on the live path is proved by the `open-page.test.ts` case "Give with an unspent key gets that key back" together with P15's `&key=` source check, and walked in part (c). Then open `/app/venue/give?refused=unavailable` and read the `give_unavailable` sentence, and look at the batch form at every width.
- (c) **With a database, never on the review server.** A double press that turns a success into a refusal; the lost-answer walk (a give whose commit landed but whose answer did not: the error boundary's sentence, then its retry or a reload opens the same key, and Give moves to the given page); and one refused give (for example `limit_reached`) that returns to Give with the form bound to the same key, the one place where the refuse-then-rebind path is shown end to end. These run in the F25 signed-in walk or in a local run against an isolated database. None is claimed from the review server, where every write answers `preview`. The review Give page does not honour `query.key` to stand in for this: that would add a second query value read in review against step 2, and would buy no safety, because every review write answers `preview`.

### 7.4 The switches, and exactly what each one gates

| Switch | Read by | When it is off | Never read by |
|---|---|---|---|
| `VENUE_CONSOLE_ENABLED` through `resolveVenueConsoleGate` (`flags.ts:46-51`; when unset, on only outside production builds with no `TASKS_AUTH_TOKEN` and a local or absent `TASKS_DATABASE_URL`, decision 9) | `openVenuePage` (through the page context, `resolveVenuePage` step 1), `canShowVenue` (through `venueEntryVisible`), `OrganisationInvitation`, `withVenueWrite` (step 2), `acceptVenueInvitationAction`, the directory route (only `consoleOpen`: whether HQ's owner invitation email is sent; P13) | The sidebar row is absent. Every console page is the not-found screen. Every action answers `switched_off` and writes nothing. An invitation link says it is not available. Provision and `invite_owner` still write; no owner email is sent and the invitation reads `unsent`. | Redemption (`src/server/actions/comp.ts`, `src/server/db/comp-redemption.ts`, `src/server/db/couple-access-term.ts`, `src/app/redeem/[code]/page.tsx`), the issuance store, handler and route, account erasure, account export, project deletion, the directory's `protocol.ts`, `service-auth.ts`, `store.ts` and `handler.ts` |
| `VENUE_ISSUANCE_ENABLED` with `VENUE_ISSUANCE_ENVIRONMENT`, through `resolveVenueIssuanceSwitch` | `givePlans` (inside `decideIssue`), `withdrawPlan`, `loadFrame` (for `issuing`) | Give and withdraw answer `issuing_unavailable`. Resend, reveal, staff changes, every read and redemption carry on. | Redemption |
| `VENUE_DIRECTORY_ENABLED` | the directory route only | The route answers 503. The console is unaffected. With the directory on and the console's writes closed, provision and `invite_owner` write but send no email (`consoleOpen`, section 5.13). | Everything else |
| `SPONSOR_USAGE_EVENTS` (with its salt) and `VENUE_USE_COUNTED_FROM`, both behind the code constant `USE_MARKS_SHOWN` (false) | `loadInsights` | Use reads `not_counted` and the use statement is not run. | Everything else in the console |
| `VENUE_STAFF_EMAIL_ENABLED` (new, exactly `"true"`, unset everywhere; setting it is founder step F22) | `createVenueMailer` only (decision 39, D49) | The staff mailer is unconfigured: `inviteStaff` answers `email_unavailable` and HQ's owner invitations read `unsent`. Couple email is unaffected (it has its own constant). | `createPlanMailer`, redemption, every read |

What "off" leaves alone. A plan given before the switch went off is a row in `comp_codes` and a receipt in `meta`; the couple's link opens `/redeem/<code>`, which is public and reads no console code (`src/proxy.ts:162`; pinned by `flags.test.ts:47-66`, whose list of scanned files this design extends with the redeem page, `account-erasure.ts` and `project-deletion-rows.ts`). HQ can still read and withdraw through the signed issuance route. While the console is off nothing reconciles, so a plan started in that time gets its start day at the next console load, or, if the couple was erased first, the day the console first saw it (D35). This work sets no production flag, and with the new default a deployment with a remote database or an auth token does not open the console unless someone sets `VENUE_CONSOLE_ENABLED` on purpose. Operator note: switch the console on before HQ provisions a venue with a real address; the code also holds the owner's email until the console is open (section 5.13).

### 7.5 Review mode: every screen with no database

`isDemoMode()` is true for demo and review and can never be true on a production deployment (`src/lib/access-mode.ts:71-84`). In that mode:

- Pages take the branch at step 2 of `resolveVenuePage` (through `openVenuePage`) and build everything from `reviewVenueConsole(state)`. No statement is run, and `open-page.test.ts` proves it with a database that throws on any call. (The page modules still import the database client, as `src/app/invite/[token]/page.tsx:5` and `:41` already do; importing is not querying.)
- Every action answers `{ ok: false, reason: "preview" }` at step 1 of `withVenueWrite`, before identity.
- `canShowVenue` answers true, so the sidebar row is there to click.
- The link and code on a sample plan come from `reviewPlanHandover(planId)` (`review-fixture.ts:184-187` today, kept by the rewrite below), never from `ReviewConsole` or `OpenedVenuePage`. The one-plan page passes them as `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}`, the one review-only prop beyond the loading branch (section 7.1, D62), and the reveal island shows them only after a press. Those codes were typed by hand and unlock nothing.

`src/lib/venue-console/review-fixture.ts` is rewritten to the section 6 types:

```ts
export const REVIEW_STATES = ["resting", "first-run", "owner", "payment-due", "cancelled", "pilot", "issuing-unavailable",
  "email-unavailable", "email-held", "limit-reached", "use-counted", "viewer", "given", "loading"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
export type ReviewConsole = Readonly<{
  frame: VenueConsoleFrame;
  plans: readonly VenuePlanLine[];                       // empty for a viewer
  details: Readonly<Record<string, VenuePlanDetail>>;    // by plan id; empty for a viewer
  insights: VenueInsightsView;                           // use is "counted" only in the use-counted state, so the screen can be drawn
  team: VenueTeamView | null; account: VenueAccountView | null; record: VenueRecordPage | null;
  given: ReadonlyArray<VenuePlanLine> | null;            // the lines the given page shows, in request order; set in the given state only
}>;
// The types are declared in view-model.ts (section 6.2), so the fixture imports nothing from the server.
export const REVIEW_GIVEN_KEY = "review-given-sample-key";          // has the request-key shape; in review the given page opens for this key only
export type ReviewAddress = Readonly<{
  path: string;                                          // what a person opens, query included
  lab: string | null;                                    // the lab state it draws; null for a server state the lab has not drawn
  state: ReviewState; place: VenuePlace;
  target: Readonly<{ planId?: string; requestKey?: string }> | null;
  query: Readonly<Record<string, string>>;               // the query of path, so a test need not parse it
}>;
export const REVIEW_ADDRESSES: ReadonlyArray<ReviewAddress>;        // every row of the table below, in that order
export function reviewStateFrom(value: unknown): ReviewState;       // unknown values give "resting"
export function reviewVenueConsole(state?: ReviewState): ReviewConsole;
export function reviewPlanHandover(planId: string): VenueHandover | null;   // the invented codes for the waiting plans p-07 to p-11, typed by
                                                                            // hand (review-fixture.ts:176-187 today); never part of ReviewConsole
```

`VenueHandover` is the one exempt response of section 6.1, rule 2, so it has no `toVenue...` builder and P16 does not cover `reviewPlanHandover`.

There is no `reviewGiven` prop and no review-only given screen: the given state is the live given page, opened at `/app/venue/given/<REVIEW_GIVEN_KEY>?state=given` and rendered from `opened.given` (D47). The given state's one line is `p-10` (the lab's `justGivenId`, given as a code and ready to hand over), a plan the resting state already holds, so the line cannot link to a plan the fixture lacks. It is one line, not a batch, because the page is meant to prove what people see (decision 33), and a give writes every line with one `created_at` (section 5.1, transaction step 7) while no give in this build can be by email (decision 39): the resting plans differ in made time and some were emailed, so any two of them would draw a give that cannot happen. The lab's given state draws one plan too. The batch layout therefore has no review address; `loadGiven` is tested on a batch of three in `read.test.ts`. `review-fixture.test.ts` asserts that every line in `reviewVenueConsole("given").given` has an id that is a key of `reviewVenueConsole("resting").details`, and that every given line has delivery `code`, state `ready` and the same `madeAt`. A line's link opens the one-plan page without `?state=given`, so on review it renders in the resting state. That is how the review addresses work, not a defect.

Changes to the existing fixture that follow from decisions here: the allowance becomes 80 (`:112` holds null); `sharedTimeline` is null on every plan (`:87` holds true); the entry for a couple starting becomes a day (`:106` holds an hour); the "added a date", "active this month" and shared-timeline totals go (`:124-127`); staff and invitation lines take the new keys, and the owner's team carries one expired invitation; the support entry at `:103` takes the new `hq_view` text ("looked at this venue's plans"); plan `p-07`, sent by email, carries `sendUnconfirmed: true`; and in the `cancelled` state only withdraw is offered on a waiting plan (resend and reveal are refused, decision 7). Glenmara House and the `example.com` addresses stay: the repository is public and everything in the file is invented.

Personas and email, so that each address renders the state it is named for (D46):

- `payment-due`, `cancelled` and `pilot` use the owner persona (Róisín Kehoe, `review-fixture.ts:134`), as the lab draws due and cancelled. With the coordinator persona that `payment-due` keeps today (`:113`, `:161`), `standingShownTo` (decision 7) shows `active`, so the due address rendered as the resting Home. `review-fixture.test.ts` asserts the shown standing of each: `payment_due`, `cancelled`, `pilot`.
- The resting state's `emailAvailable` follows `PLAN_EMAIL_ALLOWED` (false in this build) instead of the `true` at `:115`, so `/app/venue` and `/app/venue/give` show what decision 39 serves: no email choice. The `email-held` state sets it to true and is the one state where email actions are offered: the email choice on Give, the email preview, and resend and address correction on `p-07` and `p-09`. Plan lines keep their delivery and state in every review state, as the lab's `fixture.js` draws them, so the resting list still shows `p-09` as `send_failed` and `p-07` with `sendUnconfirmed`, with no send, resend or correction offered. Wherever `frame.emailAvailable` is false the screens offer no send, resend or address correction (each would answer `email_unavailable`); `review-fixture.test.ts` asserts that outside `email-held`, `canResend` and `canCorrectAddress` are false on every plan detail, and that in `email-held` they are true on `p-09`.
- `email-unavailable` is the lab's `noemail` drawing (email not set up), with `emailAvailable` false.

`REVIEW_ADDRESSES`, the lab's sixteen states first:

| Address | Lab state | What it renders |
|---|---|---|
| `/app/venue` | `home` | Home, coordinator, resting |
| `/app/venue/give` | `give` | Give as served: no email choice while F18 is open |
| `/app/venue/give?state=email-unavailable` | `noemail` | Give with email not set up |
| `/app/venue/given/review-given-sample-key?state=given` | `given` | the given page for one plan: `p-10`, given as a code and ready to hand over |
| `/app/venue/plans` | `plans` | the list |
| `/app/venue/plans/p-10` | `plan` | a waiting plan given as a code |
| `/app/venue/plans/p-05` | `started` | a started plan (also stands for one whose couple was erased before the console looked, which looks the same, D35) |
| `/app/venue/insights` | `insights` | Insights, use not counted |
| `/app/venue/team?state=owner` | `team` | Team, with one expired invitation |
| `/app/venue/account?state=owner` | `account` | Account, owner, active |
| `/app/venue?state=first-run` | `first` | Home before any plan |
| `/app/venue?state=loading` | `loading` | the role-neutral loading screen (the component `loading.tsx` renders) |
| `/app/venue?state=payment-due` | `due` | Home, owner, payment due |
| `/app/venue?state=cancelled` | `cancelled` | Home, owner, cancelled |
| `/app/venue?state=issuing-unavailable` | `unavailable` | Home when new plans cannot be made |
| `/app/venue?state=viewer` | `viewer` | Totals, viewer |
| `/app/venue/give?state=email-held` | none | the held email look: the email choice and the email preview (decision 39) |
| `/app/venue/plans/p-09?state=email-held` | none | an emailed plan whose send was not accepted |
| `/app/venue/plans/p-07?state=email-held` | none | an emailed plan whose last send could not be confirmed (`sendUnconfirmed`) |
| `/app/venue/give?state=limit-reached` | none | Give at the allowance |
| `/app/venue/give?refused=unavailable` | none | the `give_unavailable` sentence (section 5.14) |
| `/app/venue/insights?state=use-counted` | none | use counted, as marks |
| `/app/venue/plans/p-10?state=cancelled` | none | a waiting plan under cancelled standing: withdraw only |
| `/app/venue/account?state=payment-due` | none | the owner's Account, payment due (F20 wording, risk 16) |
| `/app/venue/account?state=cancelled` | none | the owner's Account, cancelled |
| `/app/venue/account?state=pilot` | none | the owner's Account, pilot |
| `/app/venue/team/record?state=owner` | none | the record, first page |

The not-found screen renders at any address a state's role does not have, for example `/app/venue/plans?state=viewer`; it is not a row because it opens nothing. `open-page.test.ts` opens every row through `resolveVenuePage` in review and expects `open` with the row's state; `review-fixture.test.ts` checks each row's `path` against its place, target and query, and that every member of `REVIEW_STATES` appears in at least one row (section 9.2).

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
- Anything for a couple. When a couple's account is erased or their project deleted, no console row changes, no entry is written, and no code ever matches the typed address or the label to an account (`prove-erasure-scope.md` section 3.3). `src/server/venue-issuance/erasure.ts` and `src/server/projects/project-deletion-rows.ts` are not edited. The plan stays started. If the console had not yet noticed the start, the plan becomes started on the day the console first saw it (section 5.6, D35), so the venue cannot tell an erased couple from any other.

Release note: the four statements above read and write the console tables, so this edit ships only where 0048 is applied (section 2.5, release order). The same holds for the export reads in 8.2.

### 8.2 Account export: `src/server/account-export.ts`

`exportAccountData(database, clerkId)` (`:211`). Three reads are added to the large `Promise.all` (it opens at `:337`) and one key to `footprintElsewhere` (`:471-488`). The section is always present, with empty arrays for someone who is not venue staff, and is not gated on any switch.

```ts
venueStaff: {
  memberships:     [{ venueName, role, joinedAt }],          // organisation_members joined to organisations, by user_id
  invitationsSent: [{ venueName, role, sentAt, expiresAt }], // organisation_invitations joined to organisations, by invited_by_user_id
  recordEntries:   [{ venueName, kind, at, detail }],        // organisation_events joined to organisations, by actor_user_id; detail = safeVenueEventPayload(kind, payload)
}
```

Rules: every read names its columns (the precedent is `eventPurchaseMeta`, `:44-55`); none joins `organisation_plans`. The memberships read is the tenant gate's membership lookup, `eq(organisationMembers.userId, userId)` inside its `.where(`; the invitations and record reads, by `invited_by_user_id` and `actor_user_id`, each carry a written `// isolation-ok:` reason (the account's own export, by its own user id), because the console surface's scope rule accepts no other user id (section 8.3). No identifier of any kind is exported (decision 34): the venue is named, never numbered. Never included: an organisation id, a member id, another member, the invited address, the token hash, a plan id, a label, a typed address, an issuance id, a licence code id. `account-export.test.ts` runs `collectKeys` over the section against `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`) and checks the exact key sets, with sentinel values seeded for everything in the never list. `src/server/account-unified-export.ts` wraps this output and is not edited. A couple's export reads no console table.

### 8.3 The static tenant gate: `src/server/tenant-scope-rules.mjs`

In WP-DB, which lands before any read of a console table, four edits (`prove-erasure-scope.md` section 6.2, which ran the probes; the fourth added after the WP-DB review, section 14.5):

1. `STRONG_SCOPE_TOKENS` (`:89-120`): add `"organisationId"` and `"organisation_id"`. They are not evidence on the console surface, whose `scopeRule` replaces the shared lists (edit 4); they stay so a copy of the surface without its rule is still not by id.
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
  scopeRule: {
    call: "inOrganisation",
    keyColumns: ["organisationId", "organisations.id"],
    lookups: [
      { from: "organisationMembers", column: "organisationMembers.userId", why: "..." },
      { from: "organisations", column: "organisations.sponsorId", why: "..." },
    ],
  },
},
```

3. The weak-token loop: `for (const token of surface.weakTokens ?? WEAK_SCOPE_TOKENS) {`.
4. `classifyRead` hands a surface with a `scopeRule` to `scopeRuleEvidence`, and the shared strong and weak lists do not apply to it. A read of a console table is scoped only by (a) a call `inOrganisation(<governed table>.organisationId | organisations.id, <handle>)`, where the handle is a variable and never a column of a governed table, found in the `.where(` or an inner join's ON clause (left joins are stripped first; `.orderBy(`, `.groupBy(`, `.having(`, `.limit(` and `.offset(` are removed), and not enclosed by `or(` or any `not…(` call; or (b) one of two named lookups, each from one table with `eq(<column>, <variable>)` inside its `.where(`: `organisationMembers.userId` from `organisationMembers` (the session resolver; one venue per person) and `organisations.sponsorId` from `organisations` (HQ's directory). Reason: the record points at a plan through the composite key (organisation_id, plan_id), so the natural events-to-plans join names `organisationId` on both sides, and before this rule `classifyRead` accepted a read of another venue's record by plan id with `evidence: "organisationId"`; moving that column equality into the `.where(`, or joining the members table on a user id, passed the same way. `inOrganisation(column, scope)` is I1's own form, so the gate now checks what I1 says.

A read of a console table by id, token hash, address, slug, or by any user id other than the membership lookup, fails the gate. The expected waivers, each a written `// isolation-ok:` comment with its reason: the invitation lookup by token hash in `acceptInvitation` and `previewInvitation` (no venue is known until the row is found); the grant lookup in `code-custody.ts` (it projects one timestamp); the use read; the account export's reads of invitations by `invited_by_user_id` and of the record by `actor_user_id` (the account's own export, by its own user id; section 8.2). The export's memberships read needs no waiver: it is the membership lookup. The directory's lookup by sponsor id needs no waiver: it is the sponsor lookup. The gate is lexical and sees only `.select(` chains. It is a tripwire; the proof of isolation is `tenant-isolation.test.ts`.

---

## 9. Tests

How every database test here is written. It builds its own database with `freshFileDb()` (`src/server/db/memory-test-db.ts:75-100`; a temporary file, because an interactive transaction destroys a `:memory:` database, as that file's comment says), always runs WAL and asserts it (`consoleFixture`, as `src/server/venue-issuance/store.test.ts:33-35` switches it on), and passes the database, an environment object, a capturing mailer and a fixed `now` into the service. Foreign keys may be on or off in any statement (section 2.1 notes), so every fixture inserts parents first and no test depends on either. No test reads `process.env` for a switch, signs in, sends an email or touches a network. Every name, address and code in a test is invented (`example.com` addresses, "Glenmara House", "Second House"). A new file runs with:

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>
```

A file that already sits in a stage of `scripts/app-test-stages.json` is proven with that stage's own command, not this one. `src/server/venue-never-a-collaborator.test.ts` is in stage 23, which runs `node --import tsx --test` with no `register-server-only` (`scripts/app-test-stages.json:150`, read in this session), so the cases added there import only `memory-test-db`, raw SQL, `readFileSync` and `invitation-token`, and the behavioural proof lives in `invitations.test.ts`. The account export tests and `tenant-scope-rules.test.mjs` are proven the same way, with their stages' commands. On the Windows workstation a libSQL file can crash the process at teardown with exit code 3221225477 after every subtest has passed; section 9.6 says how such a run is recorded, and that a package closes only on Linux CI.

A test file that is not named in a script that a stage runs never runs (`venue-map/audit-tests.md`). Section 9.6 registers every file below, and `registration.test.ts` fails when one is missed.

### 9.1 New tests beside the services: `src/server/venue-console/`

**`tenant-isolation.test.ts`** (I1). Two venues, each with an owner, plans, a member, an invitation and entries.
- "another venue's plan id reads as not found, and the answer equals the answer for an id that does not exist" (`loadPlan`).
- "every plan action given another venue's plan id refuses not_found, byte for byte the same as for a random id, and changes no row" (send, correct address, add date, withdraw, reveal).
- "another venue's member and invitation ids refuse not_found and change no row" (change role, remove, cancel).
- "lists and totals never include another venue's rows" (`loadPlans`, `loadTeam`, `loadRecord`, `loadInsights`, the frame's shelf and allowance, `readUse`).
- "the same calls made by the other venue's owner succeed" (so the refusals mean something).
- "a request key used in one venue does not replay in the other".
- "another venue's request key gives no given lines": `loadGiven` with venue A's spent key, called as venue B, answers null, the same as for a key nobody used (D47).
- "reconciling one venue never marks the other venue's plan".
- "`inOrganisation` throws on an empty organisation id".

**`payload-allowlist.test.ts`** (I2, I15). Seeds sentinel values: a code, its fingerprint, a manifest hash, an issuance id, a licence code id, the redeeming user's id and Clerk id, the redeeming account's address, a project id, a task title, a grant id, an invitation token and its hash, another member's user id, the start instant; and, added after the review, the reader's own `users.id` and Clerk id, the organisation id, the sponsor id, the provision hash, every member's user id, the request key and its hash, the send attempt id, and `start_observed_at` and the `plan_redeemed` entry's `created_at` each in milliseconds, seconds and ISO form. For a viewer, every label and every typed address are sentinels too. The record is seeded with more than fifty entries, so the second page is read.
- "every view has exactly its allowed keys at every depth, for every role" (each loader's result through `assertExactShape`, section 6.1).
- "a plan started and then erased before the console looked has the same keys and the same null pattern as a plan whose couple was not erased" (D35).
- "no record page carries the plan_redeemed entry's created_at, and the record cursor is an oe_ id".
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
- "the entitlement sweep's failure line passes the error's name and never the error itself" (source of `src/server/db/reconcile-entitlements.ts`: its one `console.warn` call has a single template argument holding `.name`; D51). Reason: every started console plan passes through that sweep, which mirrors each grant with `sourceRef` `comp:<CODE>` (`:74-80`), and a Drizzle error's message carries the query's `params:`.

**`issue-gate.test.ts`** (I3).
- "each missing condition alone refuses with its own reason and writes nothing": a viewer (`not_allowed`); console writes off (`switched_off`); the issuance switch off, and on for another environment (`issuing_unavailable`); cancelled (`standing_closed`); before the window and after it (`issuing_unavailable`); an email plan with email not set up (`email_unavailable`); at the limit, and a batch larger than what is left with no partial batch (`limit_reached` with `left` and `limit`); over the hourly rate (`rate_limited` with `retryAt`); a batch whose email plans would take the hour's sends past `SEND_MAX_PER_HOUR` (`rate_limited`); twenty-six plans (`too_many`). After each: no row in `comp_codes`, no issuance key in `meta`, no plan, no entry.
- "payment due and pilot still give".
- "a member removed after the page loaded cannot give", "a coordinator made a viewer after the page loaded cannot give".
- "a member made a viewer after a give cannot replay it: the same request key answers not_allowed and returns no lines" (decision 29).
- "with every condition met: one plan, one code row, one manifest and receipt, one entry".

**`issue-atomicity.test.ts`** (I4).
- "a failure in any of the four tables leaves all four empty, and the same request then succeeds" (for each of `comp_codes`, `meta`, `organisation_plans`, `organisation_events`: a test-only `BEFORE INSERT` trigger that raises; assert nothing was written; drop it; the same request key gives the plan).
- "a batch of twenty-five that fails at the thirteenth plan leaves nothing".
- "a busy database is retried and gives exactly once" (a second connection holds the write lock for a moment).
- "a batch of twenty-five runs at most 285 statements" (`countStatements` with transaction wrapping; the count is 281 by section 5.2).
- "a send that throws after the commit still returns every line, ok": a capturing mailer that throws an unknown error on the second send; a mailer that refuses; a member demoted mid-loop (the loop stops, the lines come back).

**`idempotent-retry.test.ts`** (I8).
- "the same request twice gives one plan, one event and an equal result" (the second says `replayed: true`).
- "a batch of twenty-five sent twice gives twenty-five plans".
- "the same key with different content is refused as invalid and writes nothing".
- "two sends of one request at the same moment give one plan".
- "a replay after the allowance filled, or after issuing was switched off, still returns the original plans".
- "a replay resumes an email that never left and does not repeat one that did or one still claimed".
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
- "a plan HQ withdrew through the signed route answers already_withdrawn, is settled by Signal Studio, and gets one plan_withdrawn entry"; "a plan claimed but not yet reconciled answers already_started and writes no receipt".
- "a member withdrawal and a reconcile of an HQ withdrawal racing on two connections write one plan_withdrawn entry".

**`send.test.ts`** and **`plan-email.test.ts`**.
- "an accepted send marks the plan sent and writes plan_sent; the next writes plan_resent".
- "a send inside the cooldown is refused with the time it opens"; "a send that was not accepted can be tried again at once".
- "email not set up refuses and writes nothing"; "a development send id is not an accepted send"; "with `PLAN_EMAIL_ALLOWED` false, a send through `createPlanMailer()` answers email_unavailable" (built through the real factory, not the capturing mailer).
- "two coordinators sending at once send one email"; "a claim left by a crashed send can be taken after two minutes".
- "a started or withdrawn plan is not emailed"; "a handed-over plan answers not_emailed"; "a cancelled venue's resend answers standing_closed".
- "the hourly limit answers rate_limited"; "sixty-one sends started at once on two connections send at most sixty" (live claims count); "a correction does not count toward the limit".
- "correcting the address resets the send state, writes an entry with no address in it and sends nothing".
- "a correction made while a send is claimed answers sending and changes nothing"; "a send that read the old address cannot mark the new address sent" (the settle's `recipient_email = ?`).
- "a send that never answers times out after MAILER_TIMEOUT_MS, is not settled, answers unconfirmed, and the line reads sendUnconfirmed once the claim is stale".
- "when the plan cannot be marked after the email left, the answer is unconfirmed and the claim expires".
- "the email puts the link and the code after the first 120 characters of its text, names no sender and promises no term".
- "the email text says nothing about three months, an end or delivery, and uses no word on the first-contact lists" (the lists parsed from the script, as in `result.test.ts`); "the email's subject, text and HTML match nothing on the shared ban list" (the six patterns of section 3.1, D52).

**`handover.test.ts`**.
- "reveal returns the code and the redeem link for an unstarted plan and writes plan_handover_read in the same transaction".
- "if the entry cannot be written, the code is not returned".
- "the 121st reveal in an hour answers rate_limited with the time it opens, and returns no code".
- "a started plan answers already_started; a withdrawn plan answers already_withdrawn".
- "a plan HQ withdrew through the signed route, not yet reconciled, answers already_withdrawn and returns no code"; "a plan claimed but not yet reconciled answers already_started and returns no code"; "a withdrawal committed on a second connection between the plan read and the code read is never followed by a returned code".
- "reveal works when issuing is switched off"; "reveal answers standing_closed when the standing is cancelled".

**`plan-edits.test.ts`** (`addWeddingDate`, section 5.12).
- "a date is added once to an unstarted plan and writes plan_date_added".
- "a second date answers already_set; a started plan already_started; a withdrawn plan already_withdrawn; nothing is written".
- "a date that is not a real calendar day answers invalid with the field weddingDate".
- "adding a date changes nothing about the plan's term" (the manifest's `durationDays` is still 548 and `runsUntilAtLeast` is unchanged).

**`reconcile.test.ts`** (decision 4, I10, I15).
- "a claimed plan gets its UTC start day and one plan_redeemed entry with no user".
- "starts at 23:30 and 00:30 UTC land on their own UTC days"; "the start instant is read in milliseconds: a grant started at 1812583817000 gets 2027-06-09" (a seconds reading would give 1970).
- "running twice writes one entry"; "two page loads at once write one entry".
- "a claim whose grant was erased first gets started_on null, shows the UTC day of start_observed_at, and writes one plan_redeemed entry with that day" (D35).
- "a plan withdrawn through the signed route is marked withdrawn, by Signal Studio"; "two page loads settling the same HQ withdrawal write one plan_withdrawn entry".
- "an untouched venue writes nothing".
- "a damaged manifest is logged once, leaves that plan as it was and settles the others".
- "reconcile never throws, even on a closed database".
- "the hint is driven from comp_codes and probes plans by the licence code index" (`EXPLAIN QUERY PLAN` on the exported `RECONCILE_HINT_SQL` itself, on an unanalysed database and again after `ANALYZE`; probe `attack-probes/amend/hint-plan.mjs` shows the `INNER JOIN` form scanning plans first on an unanalysed database and the `CROSS JOIN` form keeping `SCAN c` both times).
- "a comp code with free-text notes elsewhere in the deployment does not stop the hint" (seed an operator code whose notes are a sentence; the hint still returns the venue's plan; section 5.6).
- "the hint selects no column of comp_codes and the grant read selects the start time only" (source).
- "one call confirms at most twenty-five plans, oldest first; the next call settles the rest" (thirty started plans).
- "a Plans load with nothing to settle runs the same number of statements for 40 plans as for 400" (`countStatements`, the read-cost case from `design-operations.md`; the count for opening Plans is `reconcilePlans` plus `loadFrame` plus `loadPlans`).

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
- "accepting twice is harmless": a second accept after the first deleted the row returns ok with next /app/venue and writes nothing; an outsider with the same spent token gets not_found.
- "a member of another venue answers already_member and the invitation stays open".
- "an HQ owner invitation accepted by a current coordinator of the same venue makes them owner and writes staff_role_changed by Signal Studio"; "invite_owner replaces an earlier invitation to the same address instead of colliding on the address index".
- "an acceptance after the person's erasure has started finds nothing" and "an acceptance and an erasure racing on two WAL connections never leave a member row behind" (section 5.9, step 8.0).
- "two owners inviting the same address at once send one email" (the invitation's send claim); "a timed-out invitation send is not settled and its claim goes stale".
- "previewing never consumes the invitation and never shows the address".
- "email not set up refuses and mints nothing"; "a venue at fifty members answers member_cap"; "twenty pending invitations answer invitation_cap"; "the 21st invitation in an hour answers rate_limited and mints nothing".
- "with the console's writes closed, an acceptance answers switched_off and the invitation stays open".
- "an invitation from HQ has no inviter and reads Signal Studio".
- "joining a venue writes no project membership and no project invitation".
- "asking for more plans writes one entry a year; a second ask answers already_asked with the day".
- "the invitation email puts the link after the first 120 characters of its text and uses no word on the first-contact lists"; "the invitation email's subject, text and HTML match nothing on the shared ban list" (D52).

**`events.test.ts`** (I9).
- "the record only grows" (no console module updates or deletes `organisation_events`: source; and the count never falls across a scripted run).
- "a payload with an address or a code cannot be stored" (the writer drops unknown keys; a direct insert is refused by the table).
- "a start entry holds a day, no user and an empty payload".
- "for every entry kind, the longest payload safeVenueEventPayload can produce fits the table's 69 characters" (each allowed key filled with a 24-character value or 25; today's widest is 67, `model.ts:296-318`; one more key on a kind would make the table refuse the entry and roll back the whole write, so this fails first).
- "countStatements counts statements inside a transaction" (a self-check: one known transaction of three statements counts 3, `BEGIN` and `COMMIT` not counted).
- "an entry with a given id is written once" (the HQ view replay).
- "a nulled actor reads A former member; an unknown kind still renders".

**`flag-off.test.ts`** (I7).
- "with the console off every action answers switched_off and the database is byte-identical afterwards" (`snapshotTables` before and after; from `design-operations.md`).
- "the console switch and the signed route agree: with issuance off the route answers 503, on with no signature it answers 401" (the real `handleVenueIssuance` on the fixture database).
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
- "use is not_counted while USE_MARKS_SHOWN is false, whatever the switches say, and the use statement is not run" (`countStatements`).
- "with marks shown in the test: use is not_counted when capture is off or no counted-from day is set, and too_few under five started plans".
- "a day is marked at three couples and not at two, and the count is not in the response".
- "today is never a day; days before the counted-from day are absent".
- "a couple whose recipient declined, and an erased couple, are not counted"; "one couple with ten events counts once"; "another venue's couples never lift this venue's day"; "an event at 23:30 UTC in summer lands on the next Irish day".
- "for every started count from 0 to 6, a viewer's response holds no figure the floors forbid".
- Boundary (source, in the idiom of `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs`, cited from the proof): "the use read touches only its five tables, projects a label and a count, and takes the venue from the scope".

**`read.test.ts`** (`read.ts`, section 6). Seeds rows directly through `test-support.ts`.
- "the frame's allowance, counted and remaining agree with the policy functions"; "a non-owner is shown active for payment due and pilot".
- "loadPlans lists this venue's plans newest first, each in the state its columns give".
- "loadPlan returns null for an unknown id and the detail for a known one".
- "loadGiven returns a give's lines in request order, the same lines `loadPlans` builds for them, and null for a key with no plans" (a batch of three and a give of one, D47).
- "a coordinator's team has names and roles and no address, invitation or record; an owner's has all three".
- "the typed address is in a plan's detail while it can be emailed, and null once started or withdrawn" (decision 10).
- "a member whose name is null reads A team member, with their initials" (section 6.6).
- "the record pages by fifty with an oe_ cursor, and an erased actor reads A former member"; "a batch of entries written at one instant that straddles a page boundary is read whole, none twice and none lost"; "a malformed or foreign before value serves the first page".
- "Account for an owner has canAsk true and for a coordinator canAsk false" (the table in section 6.2).

**`open-page.test.ts`** (`resolveVenuePage` and `venueEntryVisible`, section 7.1, D50). Drives the functions with a `PageContext` built from `consoleFixture`, as `roles.test.ts` drives `runVenueWrite`; no Next, no session.
- One case per cause, each asserting the answer's `cause`: "the gate off is not found, switched_off, in review too"; "a person in no venue is not found, no_venue"; "for each role and each place (Give opened with an unspent key), the answer is open exactly where `placesFor` allows, and not found, place_not_allowed, elsewhere" (the given page as place `give`, so a viewer cannot open it); "a plan id or a request key of the wrong shape is not found, malformed_id, and no statement runs" (`countStatements` is 0); "another venue's plan id and another venue's request key are not found, unknown_id, with the same answer as an id nobody used".
- "the one-plan page reconciles its plan and returns its detail; the given page returns the give's lines in request order"; "the given page, whose address has no ?key=, opens with its lines and is not moved" (7.1 step 6 runs on the Give page only).
- "Give with no key, or a wrong-shaped key, is moved to /app/venue/give?key=<a fresh key>" (a repeated `key` too; the fresh key has the request-key shape); "Give with an unspent key gets that key back"; "Give with a spent key is moved to /app/venue/given/<key>"; "Give with another venue's spent key is not moved and gets the key back"; "a person outside the venue or the role opening Give with no key is not found and is not moved"; "the review path ignores key and never moves" (D48).
- "in review every row of `REVIEW_ADDRESSES` opens with its state, and none touches the database" (the context's database throws on any call); "in review a request key other than `REVIEW_GIVEN_KEY`, or the given key outside the given state, is not found"; "in review the viewer's plans address is not found, place_not_allowed".
- "`venueEntryVisible` is false when the gate is off, even in review and with a scope; true in review; with the gate on, true exactly when a scope resolves, and false when resolving throws" (the critic's "canShowVenue is false when the gate is off"; P23 pins that `canShowVenue` is this function and nothing else).

**`erasure.test.ts`** (I6) and **`retention.test.ts`**.
- "the user references in the five tables are exactly the four that erasure handles" (`pragma_table_info` for every `organisation%` table).
- "no foreign key targets users and no trigger exists on the five tables".
- "erasing a sole owner succeeds with foreign keys on, keeps the venue, its plans and its record, and leaves no row that names the user" (through `eraseAccountData`, `src/server/account-erasure.ts:164`).
- "an erased member's entries stay and read A former member".
- "a couple's erasure changes no console row and writes no entry; the plan stays started" (with a plan row present, the row is identical column for column after `eraseAccountData` for the couple, and the issuance readback stays `claimed`; this case was in `src/server/venue-issuance/erasure.test.ts` in the first draft and lives here so that pinned file is not edited, decision 31).
- "a couple erased before the console looked reads started on the day the console first saw it, with the same keys as any started plan" (D35).
- "`removeTypedAddresses` nulls the address of plans started or withdrawn at or before the cut-off, and nothing else"; "it never touches an unstarted plan, whatever its age"; "it is safe to run twice and writes no entry"; "after removal the original request still replays".
- "`removeStaleInvitations` deletes only invitations that expired at or before the cut-off".
- "nothing outside the policy module and tests uses the recommended period" (source).

**`structure-server.test.ts`** and **`structure-ui.test.ts`** (D43). Both read source as text, in the manner of `src/lib/venue-console/flags.test.ts:47-78`, and share nothing but the method. "Console files" means every non-test file under `src/server/venue-console/`, `src/lib/venue-console/`, `src/app/app/venue/`, `src/components/app/venue/` and `src/server/actions/venue-console.ts`, except `test-support.ts`, which is a test helper (P18 keeps it out of production code) and is exempt from P7, P10 and P17 by name. `structure-server.test.ts` holds P1 to P13, P15 to P20 and P24, the custody pins, and is registered by WP-REGISTER, so CI enforces them from the end of the server build without waiting on any screen; its pins also cover page and screen files as soon as they exist, because the folders are in "console files". `structure-ui.test.ts` holds P14, P21, P22 and P23, which need the page and screen files, and is registered by WP-UI-INTEGRATE. (One file holding all of them, as the first form of this section had it, left every custody pin out of CI until the screens existed, which then waited on a look lock with no date; the founder has since locked the look, on 3 December 2026, and the split stands, because the screens still come after the server.) Each pin is its own subtest named by its id and half (for example "P10 plans", "P10 members", "P12 console", "P12 directory", "P20 directory", "P24 open"), and a pin with no halves (P17 among them) is one subtest named by its id, so a package can run only its own pins with `--test-name-pattern` (section 11.3).

| Pin | File | Rule |
|---|---|---|
| P1 | server | "the console never imports the request signer": no console file contains `signIssuanceRequest`, `signDirectoryRequest`, `venue-issuance/service-auth` or `venue-directory/service-auth` |
| P2 | server | Only `issue.ts` and `withdraw.ts` import `@/server/venue-issuance/store` |
| P3 | server | `readCode`, `readManifest` and `readback` are imported only by `code-custody.ts` (and the last two by `src/server/venue-directory/store.ts`) |
| P4 | server | `readCanonicalVenueClaim` appears in no console or directory file |
| P5 | server | `readCodeForDelivery` is imported only by `handover.ts` and `send.ts` |
| P6 | server | No file under `src/server/venue-console/` except `session.ts` imports the database singleton, `@/server/auth`, `@clerk/` or `next/` |
| P7 | server | "console code never touches project membership": no console file imports the schema tables `workspaces`, `workspaceMembers`, `pendingInvites`, `tasks`, `comments`, `attachments` or `shareLinks`, and no SQL string in a console file names `workspaces`, `workspace_members`, `pending_invites`, `tasks`, `comments`, `attachments` or `share_links` after `FROM`, `JOIN`, `INTO` or `UPDATE`. Reading a column of the console's own tables is allowed (the earlier word list would have failed on `comp_codes.notes`, which reconcile must read, and on the word "tasks" in a comment) |
| P8 | server | `console.` appears in no console file; `opLog` only in `failure.ts` |
| P9 | server | `organisationEvents` is inserted only in `events.ts`; no file but `src/server/account-erasure.ts` updates it; nothing deletes from it |
| P10 | server | `organisationPlans` is inserted only in `issue.ts`; `organisationMembers` is inserted only in `invitations.ts` and updated or deleted only in `members.ts` and `account-erasure.ts`; `organisations` is inserted or updated only in `src/server/venue-directory/store.ts` |
| P11 | server | The casts `as IssuePermit`, `as VenueScope` and `as OrganisationHandle` appear only in `policy.ts` and `scope.ts` |
| P12 | server | Two halves. "P12 console": nothing under `src/lib/venue-console/` imports `@/server`, `next`, `@clerk`, `drizzle-orm`, `node:crypto` or `server-only`. "P12 directory": nothing under `src/lib/venue-directory/` imports `@/server`, `next`, `@clerk`, `drizzle-orm` or `server-only`; `node:crypto` is allowed there, because `protocol.ts` (for `directoryCommandHash`) and `service-auth.ts` (HMAC, synchronous) use it, as their issuance counterparts do (section 3.4) |
| P13 | server | The directory's five files import nothing from authentication. `protocol.ts`, `service-auth.ts`, `store.ts` and `handler.ts` never mention `VENUE_CONSOLE_ENABLED`, `isVenueConsoleEnabled`, `resolveVenueConsoleGate` or `venue-console/flags`. `route.ts` imports `resolveVenueConsoleGate` and calls it exactly once, in the property `consoleOpen: resolveVenueConsoleGate(process.env).writesAllowed`, and never reads it for `enabled` or the 503 (section 3.4, 7.4) |
| P14 | ui | Every `page.tsx` under `src/app/app/venue/` contains `await requireAppAccessTasks();` and a call to `openVenuePage(`; none reads a venue, sponsor or organisation id from `params` or `searchParams`; the only query keys any page reads are `state`, `before`, `key`, `done` and `refused`, `key` only in `give/page.tsx` and only by passing the query to `openVenuePage`; the only path parameters are `planId` (passed as `{ planId }`) and `requestKey` (passed as `{ requestKey }`); `done` and `refused` are read only by passing the query to `resultNotice(`, and no page indexes `VENUE_SCREEN_TEXT` or `VENUE_REFUSAL_TEXT` with a query value (D57); no page passes `opened.scope` to a component; no page names `reviewGiven` (D47, D48); and `src/app/app/venue/error.tsx` contains "That may not have gone through. Check the page before you try again." and not "Nothing was changed" (section 7.1). Outside the folder, in `src/app/invite/[token]/page.tsx`, `searchParams` is read only inside the `isOrganisationInvitationToken` branch and only by passing it to `invitationNotice(`, and `refused` is the only query key that function reads (D61) |
| P15 | server | Every exported action in `src/server/actions/venue-console.ts` except `acceptVenueInvitationAction` calls `withVenueWrite(`; every exported action except `revealHandoverAction` and `acceptVenueInvitationAction` ends in `redirectWithResult(`, or, for `givePlansAction` only, in `giveRedirect(` (accept ends in a `redirect(` of its own); the source of `giveRedirect` contains `/app/venue/given/` and `&key=`; no action has a parameter named for a venue, a sponsor or an organisation; in `acceptVenueInvitationAction`, `getCurrentUser(` comes before `acceptInvitation(`, because that call provisions the person's own workspace, the membership row that lets venue-only staff through the `/app` gate (section 4.5, section 5.9 step 7; `src/app/app/layout.tsx:56`, `src/server/app-access.ts:53-67`), and no test signs in to prove it (D54); so `givePlansAction` redirects to `/app/venue/given/` on success and carries `key=` on a refusal through `giveRedirect` (D47, D48) |
| P16 | server | `read.ts` and `review-fixture.ts` return views only through the `toVenue...` builders. `reviewPlanHandover` returns a `VenueHandover`, the one exempt response of section 6.1 rule 2, which is not a view and has no builder, so P16 does not cover it |
| P17 | server | One subtest, "P17", with no halves: a negative scan, so it passes before the allowed files exist. No non-test file under `src/server/venue-console/`, nor `src/server/actions/venue-console.ts`, contains `recipientEmail` or `recipient_email`, except `issue.ts`, `send.ts` (which also holds `correctAddress`), `read.ts` and `retention.ts`; `test-support.ts` is exempt by name, as it is for P7 and P10. Under `src/lib/venue-console/`, the only files that may contain it are `view-model.ts` (`shownRecipient`, `VENUE_PLAN_DETAIL_KEYS`, `VenuePlanDetail`), `review-fixture.ts` and `model.ts`. Under `src/app/app/venue/` and `src/components/app/venue/`, `recipient_email` appears nowhere, and a screen or page reads `recipientEmail` only as the view key of a `VenuePlanDetail`; the column itself cannot be read there, because P12 and the import rules keep `drizzle-orm` and the schema out of lib and components. A scoped text scan, not a rule naming the qualified column, so a file that selects a whole plan row and then reads `row.recipientEmail` is caught too |
| P18 | server | `test-support.ts` is imported only by test files |
| P19 | server | `src/server/venue-issuance/store.ts` exports both `executeVenueIssuance` and `executeVenueIssuanceOnce` |
| P20 | server | `@/server/venue-console/session` is imported only by the four files in the import table of section 3.2; and, following imports transitively from each file under `src/server/venue-directory/` and `src/app/api/internal/venue-directory/`, no reached file imports `session`, `@/server/auth`, `@clerk/` or `next/headers` (the directory stays free of session code, `judge-correctness.md` advice 8) |
| P21 | ui | "nothing a couple is called reaches a URL or a title": no file under `src/app/app/venue/` or `src/components/app/venue/` contains `generateMetadata`, `document.title`, `history.pushState`, `history.replaceState`, `useSearchParams`, `method="get"` (any case), or `router.push(` or `router.replace(` with an argument that is not a string literal; every `page.tsx` there matches `export const metadata = { title: "<literal>" }` (section 7.3, rule 4). Two halves, "P21 pages" and "P21 components". "P21 components" also holds the attribute rule of section 7.3, rule 2 (D44): in each file under `src/components/app/venue/` that names `revealHandoverAction` or `VenueHandover`, no `id`, `className`, `aria-label`, `title`, `name`, `alt`, `type` or `data-*` attribute takes an expression in which `code` or `link` appears as a word, so the revealed code and link never name an element (a copy control's label is fixed text such as "Copy link", and a class for the link text is named without either word) |
| P22 | ui | In `src/components/app/venue/organisation-invitation.tsx`, the `resolveVenueConsoleGate()` check comes before `isDemoMode()` (section 7.1), so review and demo builds, the browser matrix included, show the invitation as unavailable when the console is off |
| P23 | ui | In `src/components/app/conversation-navigation-runtime.tsx`, `canShowVenue` is `cache(() => venueEntryVisible(...))` with the gate, review mode and `currentVenueScope` as its arguments, and the file holds no other check of the console switch or the scope for the venue row; so `open-page.test.ts` covers the sidebar's answer (D50) |
| P24 | server | The wiring of the two thin adapters, so `open-page.test.ts` and `roles.test.ts` test what runs (D50). "P24 open" counts uses, not words: in `src/app/app/venue/_lib/open.ts`, every `import ... from "...";` declaration is removed from the source before counting; what is left holds exactly one `scope: currentVenueScope` and exactly one `demo: isDemoMode()`, both inside the `resolveVenuePage(` call, whose context also has gate `resolveVenueConsoleGate()` (no argument), and no other `currentVenueScope` or `isDemoMode`; separately, the import of `currentVenueScope` comes from `"@/server/venue-console/session"`. The file contains `notFound()` and `redirect(`, and does not contain `entryVisible`, `VENUE_CONSOLE_ENABLED` or `placesFor`. "P24 write": in `src/server/actions/venue-console.ts`, `withVenueWrite`'s `runVenueWrite(` call passes `demo: isDemoMode()`, `writesAllowed: resolveVenueConsoleGate().writesAllowed` and `scope: currentVenueScope` |

**`registration.test.ts`** (written by WP-UI-INTEGRATE, last, section 9.6). "every venue test file is named in a script that a stage runs": every `*.test.*` file under `src/lib/venue-console/`, `src/server/venue-console/`, `src/lib/venue-directory/`, `src/server/venue-directory/` and `src/components/app/venue/`, `src/server/venue-issuance/store-once.test.ts`, `src/app/redeem/continue/redeem-handoff.test.ts` and `scripts/db/venue-console-migration.test.mjs`, appears in `test:venue-console`, `test:venue-directory`, `test:venue-issuance`, `db:contract`, or in a script of the form `node <path>.mjs` whose runner file names that test path as a literal (the rehearsal runner, `scripts/venue-console/run-rehearsal.mjs`, names `src/server/venue-console/rehearsal.test.ts`); and those scripts, with `test:venue-console:browser`, appear in `scripts/app-test-stages.json` or in `.github/workflows/design-quality.yml`.

### 9.2 Pure tests: `src/lib/venue-console/`

- **`policy.test.ts`** (new). "the allowance year starts on the joined day and renews on its anniversary" (the day before, the day itself, 29 February); "a plan counts in the year of its Irish creation day, and not once withdrawn" (a plan made at 23:30 UTC on the last summer day of a year belongs to the next); "what is left never goes below zero"; "the gate checks in its fixed order and the first failure wins"; "`issuingStatus` agrees with `decideIssue` for every combination of its facts"; "only cancelled closes giving, and cancelled refuses give, resend and reveal and permits withdraw" (`standingPermits`); "`PLAN_EMAIL_ALLOWED` is false in this build"; "the days to start are never negative: a plan made at 23:10 UTC and started at 23:20 UTC gives 0, and the median of any set is at least 0"; "`startedOnFromInstant(1812583817000)` is 2027-06-09"; "a label holding a code in lower case, mixed case or with a ligature (`VENUE-ABCDE-FGHJK` written with `ﬀ` or in lower case) is refused, and Ciara and Dónal, Venue hall is accepted"; "a label the 0048 CHECK would refuse is refused first" (`VENUE-ABCDE-FGHJ1`, `venue-hotel-suite`, `Venue-north-lawns`, `venue-ßabcd-efghi`; `Venue-Grand-Hall` accepted; added after the WP-RULES review, 14.6); "non-owners are shown active for payment due and pilot"; "each role has exactly its pages"; "the rate limit names when it opens"; "a start instant becomes its UTC day"; "a plan runs at least 548 days from its start, and days left never go below zero"; "the eligibility window includes its start and excludes its end"; "the eligibility reference parses for the widest sponsor id the protocol allows" (a manifest built with a 96-character sponsor id containing `_` and `-`, and with `s-` plus 16 hex as Studio mints them, passes `parseManifest` from `@/lib/venue-issuance/protocol`, a pure module; terms revisions 1 and 2,147,483,647); "use marks are off in this build" (`USE_MARKS_SHOWN === false`, so turning them on is a visible change to this test); "give input: a label with an address or a code in it is refused, twenty-six plans are refused, an email plan needs an address, a date must be a real day"; "the console's time zone is the venue time zone" (equality with `VENUE_TIME_ZONE`, `src/lib/account/instrumentation/call-site.ts:15`).
- **`view-model.test.ts`** (new). "each builder returns exactly its key list at every depth whatever it is handed" (an input with extra keys at the top and inside every nested object, one per type, through `assertExactShape`); "`VENUE_VIEW_SHAPES` names every exported view type and every nested key list".
- **`result.test.ts`** (new). "every reason has a sentence"; "each of the nine `done` kinds of section 7.3, `given`, `give_unavailable` and `give_invalid` is a key of `VENUE_SCREEN_TEXT`"; "`VENUE_DONE_KINDS` is exactly the nine kinds"; for `resultNotice` (D57): "`?done=given`, `?done=give_unavailable`, `?done=give_invalid`, `?refused=constructor` and `?refused=__proto__` each give null", "a repeated or absent value gives null", "(give, unavailable) gives `give_unavailable`", "(give, invalid) gives `give_invalid`", "(plans, unavailable) and (plans, invalid) give the ordinary sentences", and "each done kind and each reason gives its own sentence"; for `invitationNotice` (D61): "`?refused=wrong_address` gives its sentence", "`?refused=last_owner`, `?refused=__proto__` and `?done=invited` each give null", "a repeated or absent value gives null", and "each of the six accepted reasons gives its own sentence"; "no sentence holds `<time>` except `cooldown`" (section 5.14, D52); "no sentence in either table, and no record phrase, matches `/marked|highlighted|below|above/i`" (section 5.14); "no sentence has an exclamation mark, a dash used as punctuation, a price, or a promise about the length of a plan"; "no sentence in `VENUE_REFUSAL_TEXT` or `VENUE_SCREEN_TEXT`, and no record phrase, matches the shared ban list, `/Signal Studio will|in touch|will reply|arrange/i`, `/Sent by/i`, `/€|discount|reduced rate/i`, `/\bVAT\b/`, `/licen[cs]e/i` and `/GDPR|complian/i` (section 3.1, D52), or `already given` or `still work`" (record phrases added after the WP-RULES review, 14.6); added after the same review: "`limit_reached` and `allowance_reached` state the count only and say nothing of asking"; "`moreAllowanceNotice`: an owner can ask, an owner who has asked is told the day, a coordinator or viewer is told an owner can, also at the fixture's limit-reached state"; "the `invited` sentence says nothing of sending"; "a finished action names the reader, and a sentence every role reads names the venue"; "`give_uses` reads correctly with one plan left"; "no sentence or record phrase (`view-model.ts`) says three months, ended, delivered or a sender's name"; "no sentence or record phrase uses a word on the first-contact lists". The last case reads `scripts/check-first-contact-language.mjs` as text and takes the `DISCIPLINE` and `TECHNICAL` arrays from it with a regex (`:24-37`), because that script exports nothing and scans `.tsx` only (`:43`); copying the lists would let them drift (`judge-buildability.md`). The same five-line parse is repeated, not shared, in `plan-email.test.ts` (WP-PLANS) and `invitations.test.ts` (WP-STAFF) for the email texts, so no test file depends on another package's file; each of those two also holds the six patterns of the shared ban list against its email's subject, text and HTML (D52).
- **`invitation-token.test.ts`** (new). "a project invite token is not an organisation token, and the reverse"; "an organisation token's path survives `inviteReturnPath`" (`src/lib/auth/invite-intent.ts:2-6`).
- **`model.test.ts`** (extend, `:123-135` are the suppression cases today). "a rate that describes fewer than three couples is withheld" (`venueRate(2, 10)`); "the six new entry kinds have payload lists, and none allows an address"; "the shared timeline is null on every plan view".
- **`flags.test.ts`** (extend). "with no explicit setting the console is on only outside production, with no TASKS_AUTH_TOKEN and with a file or absent TASKS_DATABASE_URL" (one case per condition, and one where an explicit setting wins either way); "the issuance switch is on only for exactly true and a known environment"; "`canVenueConsoleIssue` agrees with the switch"; the list at `:50-60` gains `app/redeem/[code]/page.tsx`, `server/account-erasure.ts` and `server/projects/project-deletion-rows.ts`; "the switch and the signed route agree: off answers 503, on with no signature answers 401".
- **`review-fixture.test.ts`** (rewrite, `:10-75` today). The same payload checks over every review state and every section 6 type; "the fixture's allowance is 80" (replacing the null pinned at `:69-73`); "a start is a day in every state"; "a viewer's fixture has no plan, staff address, invitation or record"; "every state the lab draws has data to draw it"; "the fixture is invented: example addresses only, and codes only in the separate handover read". Added for D46 and D47: "the shown standing is `payment_due` in the payment-due state, `cancelled` in the cancelled state and `pilot` in the pilot state, each with the owner persona"; "the resting state's `emailAvailable` equals `PLAN_EMAIL_ALLOWED`, and only the email-held state sets it to true"; "`p-07` carries `sendUnconfirmed` and the owner's team carries an expired invitation"; "`given` is set in the given state only, and `REVIEW_GIVEN_KEY` has the request-key shape"; "every line in `reviewVenueConsole("given").given` has an id that is a key of `reviewVenueConsole("resting").details`, and the lines are `p-10` alone"; "every given line has delivery `code`, state `ready` and the same `madeAt`" (a give writes one made time and, in this build, no email line; D47); "`reviewPlanHandover` returns a handover only for plans waiting in the resting state, and null for the started `p-05` and for an unknown id" (D62); "outside `email-held`, `canResend` and `canCorrectAddress` are false on every plan detail; in `email-held` they are true on `p-09`"; "each row of `REVIEW_ADDRESSES` has a path that is exactly the route for its place and target followed by its query, and every member of `REVIEW_STATES` appears in at least one row".

### 9.3 The directory: `src/lib/venue-directory/`, `src/server/venue-directory/`

- **`service-auth.test.ts`**. "a signed request verifies; a changed body, a wrong path, a query string, a stale time and a wrong epoch do not"; "a secret equal to any other service's secret is invalid"; "an issuance signature does not verify as a directory request, and the reverse"; "the golden vector signs to its recorded headers" (D53): `src/lib/venue-directory/golden-vector.json` holds one invented body, an invented 32-character test secret, an epoch, a time and the three expected headers; Studio's WP-HQ keeps a byte-identical copy and asserts that its own signer produces the same headers, so the two signers cannot drift. The secret in the file is a test value that signs nothing real.
- **`protocol.test.ts`**. "each command accepts exactly its keys"; "bounds: allowance 0 to 10,000, a window that ends after it starts, a revision of at least 1, a real address"; "a window instant that is not a safe integer, is 0 or less, or is over 8e15 is refused, and a revision over 2,147,483,647 or not an integer is refused"; property case: "every terms block parseDirectoryCommand accepts builds a manifest that parseManifest accepts".
- **`store.test.ts`**. "provision makes the venue, the owner invitation and the entry together, and sends one email"; "an identical provision writes nothing and sends nothing"; "the same sponsor with different content, and a taken slug, conflict"; "a provision for another environment is invalid"; "set_terms applies a higher revision, ignores an identical one, and refuses a lower or a changed one, so an old request replayed after a new one changes nothing"; "a standing change and a terms change each write their entry"; "invite_owner works only for a venue with no owner, and a replay inside the cooldown or with a live send claim sends nothing"; "invite_owner to an address that already holds a staff invitation replaces it"; "with the console's writes closed, provision and invite_owner write their rows, send nothing and read unsent; with them open the same calls send"; "with the console open and the mailer `createVenueMailer(spySend, true, {})`, which is unconfigured because `VENUE_STAFF_EMAIL_ENABLED` is unset, provision and invite_owner leave the spy uncalled and read unsent" (D49); "read_organisation counts members by role and reports the first owner invitation as none, unsent, pending, expired or accepted"; "read_plans pages by fifty, and one damaged plan reads conflict alone"; "an operator's first page writes one HQ view entry however often the request is replayed; a reconcile read writes none"; "no readback holds a label, an address, a date, a code, a fingerprint, a hash, a user, a link or a start day" (sentinels); "the handler answers 503 when disabled, 413 when too large, 401 for a bad signature, 400 for an unknown command, 404, 409"; "the handler logs nothing".

### 9.4 The migration: `scripts/db/venue-console-migration.test.mjs`

Modelled on `scripts/db/project-drive-subfolders-migration.test.mjs:1-30` (apply the ledger up to the prior head with `runMigrations`, then up to this migration, then again) and on `spike-0048-sql.mjs` and `attack-probes/amend/checks.mjs` in the proof folder, whose refusals and acceptances it copies; the case-by-case comparison with both, and the cases it added, are recorded in `decisions.md` ("WP-DB: the migration test against its source probes"). One test, "0048 rehearses from the prior head with foreign keys on, proves its receipt, refuses what its checks exist to refuse, and replays as a no-op", with these named assertions inside it:

- applied is exactly `["0048_venue_console"]`; a second run applies nothing; every receipt proof returns its expected value; integrity is ok and the foreign-key check is empty, on the empty database and again after the rows below.
- "0048 applies to a populated database": before applying 0048, the test seeds, by plain SQL (the file runs under `node --test` with no TypeScript loader, as `db:contract` runs it), a user, a workspace, an operator comp code with free-text notes, a venue-shaped comp code with JSON notes, a `meta` receipt row and a grant; after applying, a dump of those rows is unchanged and every proof passes (from `design-operations.md`, 9.1).
- "the same person cannot be in two venues" (I1, decision 13).
- "a plaintext token cannot be stored" (I16).
- "a redeemed entry with a user id is refused by the table", "a redeemed entry written as a member is refused" (I10).
- "only a started entry carries a day": a `plan_sent` entry with `occurred_on` `2027-04-02` is refused by `organisation_event_day` (the spike's "a day on another kind"; the reverse, a started entry with no day, is in the redeemed-entry case above).
- "a start time cannot be stored in started_on", "a start day needs an observation" (I15).
- "a typed address can be removed from a started plan" (decision 10; the spike's "address removed later").
- "a code cannot be a plan id or sit in a label, in upper, lower or mixed case"; "an address cannot sit on a handed-over plan"; "two plans cannot share an issuance".
- "every id is its prefix and 24 lowercase hex, so a code cannot ride inside one": `op_VENUE-ABCDE-FGHJK0000000` is refused by `organisation_plan_id_shape` and `oe_VENUE-ABCDE-FGHJK0000000` by `organisation_event_id_shape`; a plan id of `op_` and 24 `g`s and one of 24 uppercase `A`s are refused; `org_`, `om_` and `oi_` ids with a tail that is not hex are refused by their own shape CHECKs.
- "a payload holds only the characters the writer makes: no address, code, token or hash, escaped or split" (I9): an address and `VENUE-ABCDE-FGHJK`, `venue-abcde-fghjk`, `Venue-AbCdE-FgHjK` and `venue-x` are refused; a code with escaped hyphens, a code with an escaped V, an address with an escaped `@` and a lone `A`, each built with `String.fromCharCode(92)`, each first shown to decode to the real value and to be 69 characters or fewer, are refused; the code's body without its prefix, a code split across two keys and an `org-` token of 43 characters are refused; a 64-character hash under a key is refused; a 66-character bare string and an array are refused by the object rule; 70- and 71-character objects by the length; a 67-character object (the writer's widest), a 69-character object, `{}`, `{"role":"coordinator"}` and `{"delivery":"email","batchSize":25}` are accepted.
- "a slug with a leading, trailing or doubled hyphen is refused" (`-bad--slug`, `a-`, `a--b`, `-a`), and `the-orchard` and the one-letter `a` are accepted.
- "a window instant or a terms revision stored as a real is refused" (and a window start written as text digits is accepted and stored as an integer); "a window end over 8e15 and a revision of 0 or over 2,147,483,647 are refused".
- "the proofs that stay continuous are the twelve in continuousProofIds": after 0048, a test-only later migration that adds a nullable column to `organisation_plans` leaves the migration status current; one that drops `organisation_members_user_unique` fails it.
- The test reads its migration number from the id (`0048_venue_console`), so a renumber (section 2.5) changes one string.
- "an entry cannot point at another venue's plan" (foreign keys on).
- "a started plan's row cannot also be withdrawn".
- "the erasure statements are accepted: an actor nulled, a sole owner deleted" (I6).

### 9.5 Existing tests that gain cases

| File (where it runs) | Cases added |
|---|---|
| `src/server/account-erasure.test.ts` (`scripts/app-test-stages.json:215`, and `test:project-drive`, `package.json:59`) | The seed gains two venues with the target as sole owner of one, a bystander in each, an invitation the target sent, entries with the target as actor and as subject, and a plan with a label and a typed address. Residuals: no member row, no entry or invitation naming the user. Survivors: both venues, every entry, the plan, the bystanders, the invitation with a null inviter. New test: "a sole owner's erasure goes through and leaves the venue with no owner" |
| `src/server/account-unified-erasure.test.ts` (`test:project-drive` only, `package.json:59`) | The same rows are gone through the unified path and the bystander's are intact |
| `src/server/account-export.test.ts`, `src/server/account-unified-export.test.ts` (`scripts/app-test-stages.json:216-217`, from the proof) | "the venueStaff section has exactly its keys"; "no key in it matches VENUE_FORBIDDEN_KEY_PATTERN"; "it holds no organisation id, member id, invited address, label, typed address, licence code id, token hash or other member" (sentinels); "a couple's export has the section with empty arrays" |
| `src/server/venue-never-a-collaborator.test.ts` (stage 23, `scripts/app-test-stages.json:150`, which runs it with `node --import tsx --test` and no `register-server-only`) | "a venue member row creates no project membership and opens no project" (raw SQL on `memory-test-db`); "an organisation token never reaches the project invite lookup, and a project token never reaches the venue component" (source read with `readFileSync`, plus `invitation-token`). These cases import nothing that starts with `import "server-only"`; the behavioural version is in `invitations.test.ts` |
| `src/server/venue-issuance/store.test.ts` (`test:venue-issuance`, `package.json:79`) | Not edited. Every existing case passes against the split store |
| `src/server/venue-issuance/store-once.test.ts` (new, added to `test:venue-issuance`) | "the single-attempt entry joins a caller's transaction: an outer failure undoes the code and the receipt"; "inside a caller's transaction it opens a savepoint: a refused issue leaves the caller's earlier writes in place until the caller decides"; "on a bare database it behaves as one attempt of executeVenueIssuance: same readback, same receipt" |
| `src/lib/sentry-scrub.test.ts` (`scripts/app-test-stages.json:197`) | "a bare venue code in a message is redacted"; "a venue code inside a URL-encoded redirect_url is redacted" (`/sign-in?redirect_url=%2Fredeem%2FVENUE-ABCDE-FGHJK`); "an organisation invitation token, bare and inside an encoded redirect_url, is redacted, and an organisation id (`org_` + 24 hex) is left alone"; "a transaction named /redeem/VENUE-ABCDE-FGHJK is scrubbed by beforeSendTransaction"; "a transaction whose request.url carries the encoded redirect_url is scrubbed"; "a span whose data holds http.target with a code is scrubbed by beforeSendSpan"; "a transaction whose spans[] and contexts.trace.data hold a code is scrubbed by beforeSendTransaction, span by span"; "the Node and edge inits each set beforeSend, beforeSendTransaction and beforeSendSpan" (source); "the client init sets beforeSend and beforeSendTransaction, both async and importing the scrubber lazily, sets no beforeSendSpan, and has no static import of sentry-scrub" (source, D44); "the client init drops ui.interaction standalone spans: it sets `ignoreSpans` with `{ op: /^ui\.interaction\./ }`" (source, D44, after the second closure review); "an existing credential case is unchanged" |
| `src/server/public-surface-analytics-contract.test.mjs` | The excluded routes go from four to six (`/redeem`, `/invite`); both carry the public-surface analytics headers and `Referrer-Policy: no-referrer` |
| `src/app/redeem/continue/redeem-handoff.test.ts` (new, WP-PROOFS) | Calls the two pure helpers, the route handler and the default `proxy()` directly (decision 38, D45). `redeemHandoff`: "a document GET for /redeem/<code> answers a cookie holding the code and a Location of /redeem/continue, which holds no VENUE-"; "an older, shorter code is handed off the same way"; "it answers null for a method other than GET, for a request that is not a document, for /redeem with no segment or with two, for a decoded segment over 128 characters, and for /redeem/continue"; "a request carrying the pass marker is passed once and the marker is cleared"; "the cookie is httpOnly, Secure, SameSite=Lax, Path=/redeem and expires in about thirty minutes, and the marker has the same attributes and about a minute". `redeemContinueAnswer`: "signed out at /redeem/continue it redirects to /sign-up?redirect_url=%2Fredeem%2Fcontinue and does not set or overwrite the cookie"; "signed in, or on any other path, it answers null". The route: "continue's GET clears the code cookie, sets the pass marker and answers 303 to /redeem/<code>" (`GET` called with a `Request` whose `Cookie` header holds it); "continue with no cookie answers 303 to /app". The proxy: "a code visit is handed off before Clerk with a Location that holds no code": the default `proxy()`, imported after invented key-shaped Clerk values are set in `process.env`, given GET /redeem/<code> with `sec-fetch-dest: document`, a `__client_uat` above 0, an expired `__session` and a cross-origin Referer, answers 303 to /redeem/continue with no code in the Location and no handshake. Source: "`redeemHandoff(` runs in `proxy()` before `productionProxy` is called"; "`redeemContinueAnswer(` runs inside `productionProxy` after `await auth()` and before `isPublicRoute(`"; "the redeem page's signed-out branch builds a `redirect_url` that holds no code" |
| `src/server/venue-console/mailer.test.ts` (new, WP-BASE) | "a development send id is not accepted"; "a BCC copy address set in the environment makes both mailers unconfigured"; "a send that never answers resolves as timed out after MAILER_TIMEOUT_MS"; "the plan mailer is unconfigured while PLAN_EMAIL_ALLOWED is false"; "the staff mailer is unconfigured unless VENUE_STAFF_EMAIL_ENABLED is exactly true: unset, `1`, `yes` and `TRUE` all leave it unconfigured, and the plan mailer's answer does not change with it" (D49); "an unconfigured mailer never calls send", for both factories, each given a spy `send`, `configured` true, and an env with no `VENUE_STAFF_EMAIL_ENABLED` or with `RESEND_BCC_DEV` set: the answer is `{ accepted: false, timedOut: false }` and the spy is never called (D49) |
| `src/server/db/reconcile-entitlements.ts` (pinned, `experience/critical-fixtures.json:3488`; its one console call is counted at `src/server/operational-log-contract.test.mjs:97`) | No new test file: `operational-log-contract.test.mjs` keeps its count of one console call, and `log-custody.test.ts` gains the source case "the entitlement sweep's failure line passes the error's name and never the error itself" (D51). The line becomes `console.warn(\`[reconcile-entitlements] row id=${row.id} failed: ${err instanceof Error ? err.name : "unknown"}\`)`; `row.id` is the entitlement row's id, not a code |
| `src/server/tenant-scope-rules.test.mjs` (`scripts/app-test-stages.json:74`, from the proof) | "the venue surface governs the five console tables with its own scope rule and weak tokens off"; "a read through inOrganisation is scoped, and so are the two named lookups"; "a column-to-column join on the tenant key is not scope: in an inner join, in the where, or through the members table"; "a scope call that restricts nothing is not scope" (inside `or(` or `notInArray(`, only in a left join or an `orderBy`, with a column as the handle, on a column that is not the tenant key, a membership lookup compared with a column, a sponsor lookup from another table, a user id other than the membership lookup); "with weak tokens off, a read by id, by token hash, or scoped only inside a left join is not"; "a surface with no scopeRule or weakTokens key behaves as before"; "drift catches an ungoverned table with organisation_id and a governed name missing from the schema" (the third and fourth added after the WP-DB review, section 14.5) |
| `src/server/tenant-scope.test.mjs` | No new body: its loops pick up the new surface. It must stay green |
| `src/components/shell/shell-nav.test.ts` (`test:suite-url-and-switcher`, `package.json:64`) | "the venue destination owns /app/venue, gives it a breadcrumb, and is in none of the pinned lists" |
| `src/lib/auth/invite-intent.test.ts` (`test:invite-arrival`, `package.json:74`) | "an organisation token's invite path survives the sign-in round trip" |

### 9.6 Registration

`package.json` and `scripts/app-test-stages.json` are shared, so they have exactly one owner at a time, in strict sequence (section 11.1): WP-BASE adds the interim package runner, then WP-REGISTER replaces it with the explicit lists, then WP-UI-INTEGRATE adds the browser script.

0. **WP-BASE, interim.** A script `test:venue-console-packages` that runs `scripts/venue-console/run-package-tests.mjs` (WP-BASE owns the runner). The runner finds every `*.test.ts` under `src/lib/venue-console/`, `src/server/venue-console/`, `src/lib/venue-directory/` and `src/server/venue-directory/`, plus `src/server/venue-issuance/store-once.test.ts` and `src/app/redeem/continue/redeem-handoff.test.ts`, leaves out `structure-server.test.ts`, `structure-ui.test.ts`, `registration.test.ts` and `rehearsal.test.ts`, and runs the rest with the hook and `--test-concurrency=1`. It also runs `scripts/db/venue-console-migration.test.mjs` with plain `node --test`, as `db:contract` will (WP-REGISTER still moves it into `db:contract`, item 4); runs `structure-server.test.ts` with the global pins only, `--test-name-pattern="^P(1|4|6|7|8|11|12|18)\b"`, which are prohibitions over whatever exists and pass at any head; and runs `node scripts/venue-console/run-rehearsal.mjs` when that file exists, so WP-PROOFS' rehearsal runs at its own head. Its stage goes right after the venue-console stage (`scripts/app-test-stages.json:340-343`). This gives every package from WP-BASE onward a Linux CI run at its own head on its draft PR before registration, with no package editing a shared file; running only the global pins, and leaving `structure-ui.test.ts` out, keeps the expected red pins (pins whose files a later package writes) from blocking the stage. The runner does not try to pick pins by whether their subject files exist: a name pattern cannot express that, and the set changes from head to head. Narrowed after the closure review (D58), because not every package can have that run at its own head. WP-DB and WP-RULES come before WP-BASE: they close on WP-BASE's first green Linux CI run of `test:venue-console-packages`, which runs their files, and WP-DB's `tenant-scope-rules.test.mjs` and `tenant-scope.test.mjs` already run in existing stages (`scripts/app-test-stages.json:74`, `:113`) at WP-DB's own head. The runner finds only `.test.ts` files under the four console and directory folders, so WP-SCREENS' `src/components/app/venue/copy.test.ts` and the `structure-ui.test.ts` pins of WP-SCREENS and WP-PAGES first run on Linux CI at WP-UI-INTEGRATE's head, which registers them and cites that run in its receipt; their files that sit in existing stages run at their own heads. The third exception: each server package's own `structure-server.test.ts` halves (the pins its entry names beyond the global pins, and WP-BASE's P9) first run on Linux CI at WP-REGISTER's head, which registers the file and cites that run in its receipt (D58, after the second closure review). **CI wall time (D56).** The verify job has `timeout-minutes: 30` (`.github/workflows/verify.yml:20`) and nobody has measured it with the console's stages. WP-BASE records the verify job's duration on its first draft pull request, with the interim stage in it, and names it in its receipt. If the margin under thirty minutes is less than five, WP-BASE moves the console's stages (the interim stage now, and the stages WP-REGISTER adds later) into a job of their own in `verify.yml`, with the same setup steps, rather than raising the timeout.
1. **WP-REGISTER.** `package.json:80`, `test:venue-console`: add `--test-concurrency=1` (the script has none today; `test:venue-issuance` at `:79` shows the form) and name every lib and server test file in 9.1, 9.2 and 9.5 that is new (`mailer.test.ts`, `open-page.test.ts`, `structure-server.test.ts` and `src/app/redeem/continue/redeem-handoff.test.ts` among them), except `structure-ui.test.ts` and `registration.test.ts`, which WP-UI-INTEGRATE adds (item 5). Reason: the custody pins in `structure-server.test.ts` (P1 to P13, P15 to P20 and P24) need only server files, which exist by now, so CI enforces them from the end of the build (D43); pins P14, P21, P22 and P23 need the page and screen files, which exist only after WP-SCREENS and WP-PAGES, and a pin may not pass on nothing; and `registration.test.ts` would fail while `structure-ui.test.ts` is unnamed. `package.json:79`, `test:venue-issuance`: append `src/server/venue-issuance/store-once.test.ts`.
2. **WP-REGISTER.** A new script `test:venue-directory` naming the three files in 9.3, and a new stage `["pnpm", "test:venue-directory"]` after the venue-console stage.
3. **WP-REGISTER.** A new script `test:venue-console-rehearsal` (`node scripts/venue-console/run-rehearsal.mjs`, section 10) and its stage beside it. The runner names `src/server/venue-console/rehearsal.test.ts` as a literal, which is how `registration.test.ts` finds it.
4. **WP-REGISTER.** `package.json:49`, `db:contract`: append `scripts/db/venue-console-migration.test.mjs` to the list of files it runs. Then it deletes `test:venue-console-packages`, its runner and its stage, and names in its receipt each package's interim run at its own head from WP-BASE onward, and for WP-DB and WP-RULES, WP-BASE's interim run plus the existing-stage runs at WP-DB's head; and it cites the Linux CI run at its own head as the first run of each server package's own `structure-server.test.ts` halves and of WP-BASE's P9 (D58).
5. **WP-UI-INTEGRATE.** Appends `structure-ui.test.ts`, `registration.test.ts` and `src/components/app/venue/copy.test.ts` to `test:venue-console`. Adds `"test:venue-console:browser": "node experience/venue-console/venue.mjs"` beside `test:home-overview:browser` (`package.json:96`), and a step in `.github/workflows/design-quality.yml` after "Install the deterministic browser" (`:63-64`): `name: Verify the venue console screens in review mode`, `run: pnpm test:venue-console:browser`, with `experience/output/venue-console` added to the upload paths (`:112-129`). The workflow runs on every pull request, so the console's draft PRs get the rendered check. Decision 30 is unchanged: the Playwright matrix keeps the console off, and this runner renders components against the review fixture.

Do not run the whole `pnpm test` on the Windows workstation to prove these: it takes over half an hour, and single-file runs there hit the same libSQL teardown fault that ends stage 6, because each interactive transaction leaves a native handle open (`node_modules/@libsql/client/lib-cjs/sqlite3.js:154-158`, cited by the review). **The Windows acceptance rule.** A Windows single-file run counts only when the TAP output shows every subtest `ok` and `# fail 1`, and that one failure is the file-level entry with exit code 3221225477 reported after the last subtest. It is recorded as "N of N assertions passed; process exit 3221225477 at libSQL teardown", never as "passed". Any `not ok` subtest, any other exit code, or a crash before the last subtest is a failure. A package closes only when the same files pass on Linux CI at the same head (the interim stage in item 0), with the three exceptions item 0 names (D58): WP-DB and WP-RULES close on WP-BASE's first green interim run; the screen packages' `copy.test.ts` and `structure-ui.test.ts` pins first run at WP-UI-INTEGRATE's head; and each server package's own `structure-server.test.ts` halves, and WP-BASE's P9, first run at WP-REGISTER's head. **One more rule.** A file already named in a stage is proved with that stage's exact command, not the generic one: `src/server/venue-never-a-collaborator.test.ts` with `node --import tsx --test` and no hook (stage 23), `account-export.test.ts` and `account-unified-export.test.ts` likewise with the command of the stage that names them.

---

## 10. The scripted rehearsal on isolated databases

ADR-009's release gate requires it: "the scripted rehearsal passes on isolated databases" before any console route may be reachable in production (Studio `docs/architecture/ADR-009-venue-console.md`, "Release gate").

**What it is.** `scripts/venue-console/run-rehearsal.mjs`, modelled on `scripts/sponsored-use/run-venue-rehearsal.mjs:1-19`: it starts one Node process with an explicit environment (`NODE_ENV=test` and the operating system's own path and temp variables, nothing inherited, so no provider key, database address or Clerk secret can be present) and runs `src/server/venue-console/rehearsal.test.ts` with `--test-concurrency=1`. Unlike the existing venue rehearsal it needs no Studio checkout: HQ's side is played by requests the test signs itself with `signDirectoryRequest` (the only importers of the signer are tests and this file, pin P1). Staff actions are driven through `runVenueWrite` (section 5.0) with `demo: false`, `writesAllowed` from the run's environment and a scope from `resolveVenueScope`, which is what `withVenueWrite` does apart from `revalidatePath`; the rehearsal never imports Next, Clerk or the session module. Acceptance of an invitation calls `acceptInvitation` with the invented user id and the verified address the step names.

**Its databases.** Two, both temporary files it creates and removes. Database A is built by the real migration runner from an empty file (`runMigrations` with the validated ledger, the call shape at `scripts/db/project-drive-subfolders-migration.test.mjs:8-17`) up to 0047, populated with the same pre-existing rows the migration test seeds (an operator comp code with free-text notes among them, so the reconcile hint meets one), then taken to 0048, then given `PRAGMA foreign_keys=ON` and WAL: the walk runs on the schema as a release would create it, on a database that was not empty, with foreign keys enforced throughout. Database B is `freshFileDb()` with `PRAGMA journal_mode=WAL` (asserted, because step 13 runs two removals at the same moment) and foreign keys kept off on purpose: before every step the script runs `PRAGMA foreign_keys = OFF` through B's client and asserts that `PRAGMA foreign_keys` reads 0. That is needed because libSQL hands the current connection to each interactive transaction and the next connection opens with foreign keys on (section 2.1 notes); a transaction takes whichever connection is current, so re-setting before each step keeps each step's transactions off (`skeptic-c4-reoff.mjs`, cited by the review, not re-run, and not among the files WP-RECORDS commits). The same walk is run on B. Passing on both shows the behaviour does not lean on a foreign key; the comparison between A and B is about foreign keys only. That `runMigrations` takes a file-backed client is already done in CI: `scripts/db/verify-january-rehearsal-worker.mjs:8-10` creates a client on a `file:` URL and runs the migrations on it, in the "Isolated January migration rehearsal" step of `.github/workflows/verify.yml` (`:42-43`), and that step will apply 0048 as well (read on 3 December 2026). The earlier fallback for database A is deleted (D55).

**Its cast.** Invented only: Glenmara House and Second House; staff Róisín, Dara and Pauline with `glenmara.example` addresses; couples with `example.com` addresses; codes minted during the run on the temporary database. A mailer that appends to an array. A clock the script advances. One environment object: `VENUE_CONSOLE_ENABLED=true`, `VENUE_ISSUANCE_ENABLED=true`, `VENUE_ISSUANCE_ENVIRONMENT=internal_test`, `VENUE_DIRECTORY_ENABLED=true`, and a `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` generated for the run and discarded with it (without the directory switch and its secret, step 1 would answer 503; decision 9 and section 5.13). Every result, every directory response body and every line written to `console.error` or `console.warn` is appended to a transcript.

**The walk, and what each step asserts.**

1. **HQ provisions Glenmara House** (allowance 30) through `handleVenueDirectory`. First, once: `createVenueMailer()`, the real factory, built with the run's environment, which has no `VENUE_STAFF_EMAIL_ENABLED`, is unconfigured (D49); the walk then uses the capturing mailer. With the console's writes closed: 200, the readback says no owner and an `unsent` first invitation, and no email was captured. The console is opened, and HQ sends `invite_owner` once through `createVenueMailer(spy, true, runEnv)`, the real factory with a spy `send`: 200, the spy was never called, and the readback still says `unsent` (D49). Then the walk switches to the capturing mailer and HQ sends `invite_owner` again: 200, the readback says `pending`. One email was captured, to the owner's address, holding an `/invite/org-` link. The response holds no link. The same signed request again: 200, no second email, no new row. The same sponsor with another name: 409. No signature: 401. The service disabled: 503. Then HQ provisions Second House.
2. **The owner accepts.** The token is taken from the captured email, the only place it exists. A wrong address is refused first. Then: a member with role owner, no invitation row, a `staff_joined` entry, the directory reports one owner and "accepted", and no project membership or project invitation was written.
3. **The owner invites a coordinator and a viewer**, and both accept. The viewer trying to give: `not_allowed`. A signed-in person in no venue: `not_found`.
4. **The coordinator gives one plan by email.** The rehearsal's capturing mailer stands in for `createPlanMailer`, which is unconfigured in this build (decision 39); the same give through the real factory answers `email_unavailable`, asserted once first. The line says `sent`. One email was captured whose text holds a `/redeem/VENUE-` link. The database holds one code row, one manifest and receipt, one plan, a `plan_issued` and a `plan_sent` entry. The result holds no code.
5. **The same request again.** `replayed: true`, equal plans, no new row, no second email.
6. **A batch of twenty-five by hand.** Twenty-five plans, twenty-five code rows, twenty-five single-code manifests. The allowance shows 26 given and 4 left.
7. **The limit and the rate.** A batch of five: `limit_reached` with 4 left of 30, nothing written. HQ raises the allowance to 200 (`set_terms`, revision 2). A batch of twenty-five now: `rate_limited` with a time, nothing written. The clock moves an hour and it succeeds.
8. **Reveal.** For one handed-over plan: a code and a link; the `plan_handover_read` entry exists; the code equals the code row. The viewer's reveal: `not_allowed`.
9. **A couple starts.** Couple A redeems the emailed plan through `claimCompEntitlement` with the code from the captured email. After the next reconcile the plan reads `redeemed`, with the UTC day of the start (read as milliseconds from the Drizzle `Date`) as `startedOn` and that day plus 548 as `runsUntilAtLeast`; there is one `plan_redeemed` entry with no actor and a day. Two page loads reconciling at once still leave one entry. The plan's detail now has `recipientEmail: null` (decision 10). No response holds the couple's user, project or address.
10. **Withdraw.** An unstarted plan: withdrawn, its code no longer redeems, and one more plan is left in the allowance. The started plan: `already_started`. The withdrawn one again: `already_withdrawn`. A plan HQ withdrew through the signed issuance route: `already_withdrawn`, and the record holds exactly one `plan_withdrawn` entry for it. A reveal of a withdrawn plan: `already_withdrawn`, and no `plan_handover_read` entry.
11. **Email trouble.** A second emailed plan with the mailer set to refuse: `send_failed`. Correct the address, send: `sent`. Send again at once: `cooldown` with a time. A send whose mailer never answers: after `MAILER_TIMEOUT_MS` the action answers `unconfirmed`; while its claim is live, correct, send and withdraw are refused; once the clock passes `SEND_CLAIM_STALE_MS` the line reads `sendUnconfirmed: true`.
12. **Tenant isolation.** Second House's owner uses Glenmara's plan id, member reference and invitation reference in every action: each answer is `not_found` and equals the answer for a random id; Glenmara's rows are unchanged. Second House gives a plan with a request key Glenmara used: a new plan in Second House.
13. **Staff.** The coordinator is made an owner. The two owners remove each other at the same moment: exactly one owner remains. That owner cannot step down: `last_owner`. The removed person's next action: `not_found`.
14. **Standing.** HQ sets cancelled (revision 3). Give: `standing_closed`. Reveal and resend: `standing_closed`, and no `plan_handover_read` entry is written. Withdraw still works. Couple B redeems a plan given before the cancellation. A replay of the revision 2 request: 409 and nothing changes.
15. **HQ reads.** `read_plans` as an operator: plans with their states, one `hq_view` entry; the same signed request again: still one; as reconcile: none added. `read_organisation` shows the counts. No body holds a label, an address or a code.
16. **More plans.** The owner asks: the directory shows the day. Asks again: `already_asked`.
17. **Erasure.** The viewer's account is erased through `eraseAccountData`: their member row is gone and nothing names them. The sole owner's account is erased: it succeeds, the venue has no owner, the directory says so, and `invite_owner` sends a new invitation. Two repairs: (a) sent to the coordinator, who is already on the team, acceptance promotes them to owner in the same transaction (an `hq` actor on the `staff_role_changed` entry); (b) sent to a new address, acceptance adds an owner. An acceptance started after an erasure began finds nothing. Couple A's account is erased: their plan row is identical before and after, the plan still reads `redeemed`, no entry was written. A couple who starts and is erased before the next reconcile reads started on the UTC day the console first saw it, with the same keys as any started plan (D35).
18. **Address removal.** `removeTypedAddresses` with a cut-off of now: the started and the withdrawn emailed plans lose their address, unstarted ones keep theirs, and the request from step 4 still replays to the same plan.
19. **The console off.** With `VENUE_CONSOLE_ENABLED=false`: every action answers `switched_off`, invitation acceptance included (the invitation row is kept); an unstarted plan still redeems; the signed issuance route still reads back; the directory still answers, and a provision made now sends no email and reads `unsent`.

**What it asserts over the whole run.**

- The transcript holds no forbidden key and none of the sentinels: no code or fingerprint outside the reveal results and the mail outbox, no manifest hash, no user id or Clerk id, no project id, no couple's account address, no invitation token outside the mail outbox.
- No captured log line holds a code, a label, an address or a token.
- The count of `organisation_events` never fell between steps, and no payload holds an `@` or `VENUE-`.
- There is exactly one code row and one manifest for each plan.
- The counts of `workspace_members` and `pending_invites` changed only where the script itself created a couple.
- The mail outbox holds only invented addresses, and nothing left the process: the mailer is the array, and no provider key is in the environment.
- `PRAGMA integrity_check` is ok and `PRAGMA foreign_key_check` is empty on both databases.

The rehearsal proves the server. It does not prove a screen: rendered checks are the fixture runner's job (WP-SCREENS, registered as `test:venue-console:browser` by WP-UI-INTEGRATE). Nor does it sign anyone in: it never imports Next, Clerk or `session.ts`, and every test runs outside production mode, where the `/app` gate returns at once (`src/server/app-access.ts:39`). So the seams that exist only in a signed-in production build (venue-only staff passing the `/app` gate because acceptance provisions their own workspace, the invitation's sign-up round trip, the proxy's redeem handoff, the actions' redirects) are proved here by pins and pure tests only: P15, `redeem-handoff.test.ts` and `open-page.test.ts`. A signed-in walk of those seams on a hosted test environment with invented data, which needs Clerk test keys and a hosted database, is a founder-gated release step (F25, D54).

**Two rehearsals, two commands.** This rehearsal is `node scripts/venue-console/run-rehearsal.mjs` (`test:venue-console-rehearsal`) and needs no Studio checkout. The existing `test:venue-rehearsal` is a different, paired rehearsal: its runner throws at once without `--studio-root` and a Studio checkout that holds `src/lib/account/instrumentation/usage-fixture.cjs` (`scripts/sponsored-use/run-venue-rehearsal.mjs:7-10`, read in this session). CI runs it against Studio at the pinned ref `4ed9be64be4f351c5a3e7aa2b396e92d9be570bf` (`.github/workflows/verify.yml:55`, `:70-73`, read in this session). A package that must show it unaffected either makes a detached Studio checkout at that ref (`git -C <studio repo> worktree add --detach <path> 4ed9be64be4f351c5a3e7aa2b396e92d9be570bf`, then `corepack pnpm --dir <path> install --frozen-lockfile`, then from the App root `corepack pnpm test:venue-rehearsal --studio-root <path>`), or, when storage or memory does not allow it, cites that step of `verify.yml` on its draft PR head. The current Studio main checkout is not a stand-in for the pinned ref (cited by the review, not re-read). This rehearsal is not added to `test:venue-console`.

---

## 11. Work packages

Sixteen packages: fifteen in the App and one, `WP-HQ`, in Studio (added after the completeness critic, D53). `WP-RECORDS` goes first and touches no code: it commits this design and the build plan into the App, so the only copy never sits in a machine's temporary folder. `WP-DB` and `WP-RULES` start at once and touch nothing in common. `WP-BASE` follows both. `WP-PLANS`, `WP-STAFF`, `WP-READS` and `WP-ERASE` then run at the same time; `WP-DIR` joins them once `WP-STAFF` has delivered two functions. `WP-ACTIONS` (session, actions, the page opener) follows `WP-BASE` and imports no screen. `WP-PROOFS` follows the five service packages. `WP-REGISTER` registers every server test, `structure-server.test.ts` included, and refreshes the server pins; it needs no screen, so the whole server side, its custody pins included, reaches a green CI run without waiting on any screen. `WP-HQ` builds HQ's side in Studio (the signed caller, the HQ screen and a golden-vector test against the App's signer) once `WP-DIR` has fixed the protocol; without it no venue can exist outside tests.

**The founder's look lock is recorded: Ink. Only three packages build on it.** On 3 December 2026 the founder picked Ink in chat: "Also, we are going to go with ink, the recommendation. So let's make sure that's locked in, and any more kind of work gets done to that one. That's my chosen one." (quote 14, `lock.md:173-175`). Commit `c44f4918` on the App branch `design/venue-console-directions` recorded it: `lock.md` in `docs/design/labs/venue-console-2026-12/` gained "The founder's pick of the look: Ink", its section "The mechanical lock" now reads "Locked to Ink on 3 December 2026" (`:248-264`), and `elevate.config.json` was switched to Ink's measured lock in the same commit. `WP-SCREENS` cites that hash. The screens build to the lab's `visual/SPEC.md` on Ink (unchanged since `9410aff4`, so binding as it stands at `c44f4918`) together with `visual/LANGUAGE.md`, never copied from the treatment `visual/k8.html` (`lock.md:179-182`). The venue console is dark throughout; the rest of the App is unchanged (`:183-186`). Every other start condition of `WP-SCREENS` stays (its row below, and 11.3). `WP-PAGES` imports screen components and `WP-UI-INTEGRATE` registers them, so both follow it. Every other package never waited on the look. No provisional `organisation-invitation.tsx` is written before `WP-SCREENS`: it is a screen. Now that the lock has landed, risk 16 and decisions 22, 27 and 33 are re-read against the master rebuilt on Ink (under way on that branch; its first part is `0fef0c13`) before `WP-SCREENS` is claimed, and any changed departure goes to the design owner. Only the founder reopens the look; the questions the lock leaves open (days waiting on unstarted plans, what Needs you lists, and `visual/SPEC.md` 14.5; `lock.md:191-195`) stay his, and the screens take their running defaults without presenting them as decided.

No file is owned by two packages at the same time; `package.json` and `scripts/app-test-stages.json` have three owners in strict sequence (section 11.1). Until registration, each package proves itself by running its own files with the single-file command from section 9, under the Windows acceptance rule in section 9.6, and closes on the Linux CI run of the interim package stage at its own head, with the three exceptions of section 9.6 item 0 (D58): WP-DB and WP-RULES, which come before that stage exists, close on WP-BASE's first green run of it; the screen packages' `copy.test.ts` and `structure-ui.test.ts` pins first run on Linux CI at WP-UI-INTEGRATE's head; and each server package's own `structure-server.test.ts` halves (the pins its entry names beyond the global pins, and WP-BASE's P9) first run on Linux CI at WP-REGISTER's head, which registers the file and cites that run in its receipt:

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>
```

A file already named in a stage is proved with that stage's command instead (section 9.6).

This split replaces the first draft's single foundation package, which every other package waited on (`judge-buildability.md`, which advised the split), and the twelve-package plan the adversarial review checked, whose routes and integration packages put the founder's look lock on the server's critical path (section 14, buildability-1 and buildability-2).

| Package | Starts after | Runs beside |
|---|---|---|
| WP-RECORDS | nothing | everything |
| WP-DB | WP-RECORDS | WP-RULES |
| WP-RULES | WP-RECORDS | WP-DB |
| WP-BASE | WP-DB, WP-RULES | nothing |
| WP-PLANS | WP-BASE | the other service packages, WP-ACTIONS |
| WP-STAFF | WP-BASE | the other service packages, WP-ACTIONS |
| WP-READS | WP-BASE | the other service packages, WP-ACTIONS |
| WP-ERASE | WP-DB, WP-BASE | the other service packages, WP-ACTIONS |
| WP-DIR | WP-BASE; `writeOwnerInvitation` and `sendInvitationEmail` from WP-STAFF | the other service packages, WP-ACTIONS |
| WP-ACTIONS | WP-RULES, WP-BASE; typechecks in full once WP-PLANS, WP-STAFF and WP-READS land | the service packages |
| WP-PROOFS | WP-PLANS, WP-STAFF, WP-DIR, WP-READS, WP-ERASE (its telemetry and redeem handoff half needs nothing and can land first) | WP-ACTIONS |
| WP-REGISTER | WP-PROOFS, WP-ACTIONS | nothing |
| WP-SCREENS | WP-RULES, WP-ACTIONS (action names), WP-STAFF (`previewInvitation`), the paper review of the plain-form default (section 7.3, part (a), D48), and the re-read of risk 16 and decisions 22, 27 and 33 against the master rebuilt on Ink. **The founder's look lock is recorded** (Ink, `c44f4918`): the screens build to the lab's `visual/SPEC.md` | WP-REGISTER |
| WP-PAGES | WP-SCREENS, WP-ACTIONS | nothing |
| WP-UI-INTEGRATE | WP-PAGES, WP-REGISTER | nothing |
| WP-HQ (Studio) | WP-DIR (the protocol, the signer and `golden-vector.json`) | everything after WP-DIR; it edits no App file |

**Release order, named once.** 0048 travels to `main` first as a migration-only candidate under `DEPLOY.md` section 4 (section 2.5); no console runtime code reaches `main` until a production readback shows 0048 applied; that application is a founder action (F17). No real venue sees the console until all of these hold: the amending record of Studio's commercial terms, drafted on the Studio draft branch `feat/venue-allowance-terms`, is reviewed by the founder and merged (F21, answered 3 December 2026: "Yes, 80 replaces it"); HQ's side is built (WP-HQ) and the founder has provisioned `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments (F26); the founder has set `VENUE_STAFF_EMAIL_ENABLED` after checking Resend's click tracking (F22); the founder has confirmed that Clerk's sign-up configuration admits invited venue staff (F24); and the founder-gated signed-in walk on a hosted test environment has passed (F25). Apart from building WP-HQ, none of this is part of any package: every package targets the console's task or integration branch, never `main`, and every other item above is a founder action on production, an account, a secret or a hosted environment.

### 11.1 Shared files and their one owner

| Shared file | Owner | What the others need from the owner |
|---|---|---|
| App `docs/projects/venue-console/DESIGN.md`, `BUILD-PLAN.md`, `decisions.md` and the proof folder `docs/projects/venue-console/evidence/` | WP-RECORDS | The design and plan as committed, before any package starts, with the text evidence they cite (D59), after a public-repository content check. `decisions.md` follows `docs/projects/project-conversation/decisions.md` and holds section 13 in full, every row labelled a delegated decision or an open founder question, never a founder approval, with its recommendation, running default and code place. It changes in the same commit as any change to a pinned policy constant |
| `src/server/db/schema.ts` | WP-DB | All five tables declared exactly as section 2.3. Nobody else edits it |
| `src/server/tenant-scope-rules.mjs` and `tenant-scope-rules.test.mjs` | WP-DB | The fourth surface and strong tokens (section 8.3) before any package writes a read of a console table |
| `drizzle/migration-ledger.json`, `drizzle/meta/_journal.json` | WP-DB | Nothing |
| `src/lib/venue-console/model.ts`, `flags.ts`, `policy.ts`, `view-model.ts`, `result.ts`, `invitation-token.ts`, `review-fixture.ts` and their tests | WP-RULES | Every exported name in section 3.1 and 6.2, with the signatures given. Nobody else edits these files |
| `src/server/venue-console/test-support.ts`, `scripts/venue-console/run-package-tests.mjs` | WP-BASE | The fixture API in section 3.2, and the interim package runner (section 9.6, item 0). A package that needs another helper writes it inside its own test file |
| `src/server/venue-console/structure-server.test.ts`, `src/server/venue-console/structure-ui.test.ts` | WP-BASE | Every pin of section 9.1 as its own subtest, named by id and half, in the file its row names (D43). A pin found wrong against section 9.1 is a design repair, made by WP-BASE's owner (or by WP-REGISTER once WP-BASE is closed) in a separate commit before the blocked package claims done; the blocked package does not edit the file |
| `src/server/venue-issuance/store.ts` | WP-PLANS | `executeVenueIssuanceOnce` (section 3.3) |
| `src/server/account-erasure.ts`, `src/server/account-export.ts` and their four tests | WP-ERASE | Nothing |
| `src/server/venue-console/session.ts`, `src/server/venue-console/open-page.ts`, `src/server/actions/venue-console.ts`, `src/app/app/venue/_lib/open.ts` | WP-ACTIONS | The action names and result types in section 7.3, `openVenuePage` with its `target`, `resolveVenuePage` and `venueEntryVisible` (D50), before the lock |
| `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, the shell and path files, and (only if `test:invite-arrival` needs a stub for the venue accept island) `src/test/register-invite-arrival.mjs` and `src/test/invite-arrival-boundaries.cjs`, and `src/server/invite-arrival.test.ts` if it is edited | WP-PAGES | Nothing; these import WP-SCREENS components, so they land after the lock |
| `src/lib/sentry-scrub.ts` and its test, `src/instrumentation-client.ts`, `src/instrumentation.ts`, `src/proxy.ts`, `src/lib/redeem-handoff.ts`, `src/app/redeem/[code]/page.tsx`, `src/lib/public-analytics-boundary.ts`, `src/server/public-surface-analytics-contract.test.mjs`, `next.config.ts`, `src/server/db/reconcile-entitlements.ts` | WP-PROOFS | Nothing (decisions 28 and 38, D44, D45, D51) |
| `package.json`, `scripts/app-test-stages.json` | WP-BASE, then WP-REGISTER, then WP-UI-INTEGRATE, in strict sequence, never two at once | WP-BASE: the interim `test:venue-console-packages` script and stage. WP-REGISTER: every server test file named in section 9.6, items 1 to 4, `structure-server.test.ts` among them, and the interim script removed. WP-UI-INTEGRATE: `structure-ui.test.ts`, `registration.test.ts`, `copy.test.ts` and `test:venue-console:browser` (item 5) |
| `.github/workflows/verify.yml` | WP-BASE, only if the measured margin needs it (section 9.6, D56) | The console's stages in a job of their own, with the same setup steps; the timeout is not raised, and the workflow's own contract test step (`verify.yml:29-30`) stays green |
| Studio: the HQ caller of `venue-directory`, the HQ screen, its tests and its copy of `golden-vector.json` | WP-HQ | Nothing from the App beyond WP-DIR's protocol, signer and vector file. Secrets and their values are never in either repository |
| `.github/workflows/experience-candidate-capture.yml` | WP-REGISTER | The head branches of WP-REGISTER's and WP-UI-INTEGRATE's draft PRs added to the `capture-candidate` job's allowlist (`:19`, read in this session), as `9b14aa34` did (cited by the review) |
| `.github/workflows/design-quality.yml` | WP-UI-INTEGRATE | The venue screens step and its upload path (section 9.6, item 5) |
| `experience/critical-fixtures.json`, `experience/evidence-runs/`, the 18 materiality receipts under `experience/reviews/2026-11-30-design-council-quick-wins-materiality/receipts/` and their `materialityReview` blocks in `experience/registry.json` | WP-REGISTER for the server pins, then WP-UI-INTEGRATE for the UI pins | Each refresh followed by the evidence step in 11.2 |
| `experience/registry.json` (the twelve console entries) | WP-UI-INTEGRATE | Twelve registry entries, one for each `page`, `loading`, `error` and `not-found` file in section 7.1, the given page (`tasks.page.app-venue-given-by-request-key`, D47) among them. The directory's `route.ts` and `src/app/redeem/continue/route.ts` need none: `scripts/experience/validate.mjs:21-26` derives ids only from those four file names. The error entry keeps route `/app/venue`; the not-found entry has no `route` and carries `trigger` instead, because both take surfaceType `error` and a second entry with the same route key is refused (`validate.mjs:196-198`, `:422`, `:444-447`; section 7.1, D60). (The first draft said twelve before the tree had twelve such files; the amended tree had eleven until the given page was added) |
| `.env.example` | WP-REGISTER | The new variable names, `VENUE_DIRECTORY_ENABLED`, `VENUE_DIRECTORY_SECRET`, `VENUE_DIRECTORY_KEY_EPOCH`, `VENUE_USE_COUNTED_FROM` and `VENUE_STAFF_EMAIL_ENABLED` (D49), with empty values and one comment each; never a value |
| `CHANGELOG.md` | WP-UI-INTEGRATE | One changelog entry |

### 11.2 Pinned files this design edits

Twenty-eight files the packages edit are listed in `renderedSourceInputs` in `experience/critical-fixtures.json`, and `pnpm experience:fixtures` fails the moment any of them changes (`scripts/experience/critical-fixtures.mjs:473-478`). Up to three more are pinned if WP-PAGES has to edit the invitation-arrival test hooks. Line numbers re-read in this session:

| Package that edits it | Pinned file (line in `critical-fixtures.json`) | Refreshed by |
|---|---|---|
| WP-DB | `src/server/db/schema.ts` (3492), `src/server/tenant-scope-rules.mjs` (3668), `src/server/tenant-scope-rules.test.mjs` (3669) | WP-REGISTER |
| WP-PLANS | `src/server/venue-issuance/store.ts` (3680) | WP-REGISTER |
| WP-STAFF | `src/server/venue-never-a-collaborator.test.ts` (3681) | WP-REGISTER |
| WP-ERASE | `src/server/account-erasure.ts` (3247), `account-erasure.test.ts` (3246), `account-unified-erasure.test.ts` (3252), `account-export.ts` (3250), `account-export.test.ts` (3249), `account-unified-export.test.ts` (3254) | WP-REGISTER |
| WP-PROOFS | `src/lib/sentry-scrub.ts` (2972), `src/lib/sentry-scrub.test.ts` (2971), `src/instrumentation-client.ts` (2754), `src/instrumentation.ts` (2755), `src/proxy.ts` (3241), `src/app/redeem/[code]/page.tsx` (1935), `src/lib/public-analytics-boundary.ts` (2958), `src/server/public-surface-analytics-contract.test.mjs` (3627), `src/server/db/reconcile-entitlements.ts` (3488, D51) | WP-REGISTER |
| WP-PAGES | `src/app/invite/[token]/page.tsx` (1910), `src/lib/product-urls.ts` (2903), `src/components/shell/shell-nav.ts` (2654), `shell-nav.test.ts` (2653), `src/components/app/conversation-navigation-runtime.tsx` (1993), `src/components/shell/app-sidebar.tsx` (2638), `src/lib/auth/app-return.ts` (2772), `src/lib/auth/invite-intent.test.ts` (2773); only if edited, `src/test/register-invite-arrival.mjs` (3688), `src/test/invite-arrival-boundaries.cjs` (3686), `src/server/invite-arrival.test.ts` (3524) | WP-UI-INTEGRATE |

Not edited, though pinned: `src/server/venue-issuance/store.test.ts` (3679) and `erasure.test.ts` (3675) (decision 31); `src/server/email.ts` (decision 37). Not pinned (checked in this session): the migration files, `model.ts`, `flags.ts`, `review-fixture.ts` and their tests, `next.config.ts`, the new `src/app/redeem/continue/route.ts`, `package.json`, `scripts/app-test-stages.json`, `experience/registry.json`, `experience/playwright.config.ts`, the workflows, `.env.example` and `CHANGELOG.md`.

**How a pin is refreshed.** By hand. `pnpm experience:fixtures:write` (`package.json:21`) writes only `experience/registry.json` (`critical-fixtures.mjs:589-590`), and it exits on a stale pin before it writes anything (`:580-586`). The pinned value of a text file is the SHA-256 hex of the file read as UTF-8 with CRLF and CR turned into LF, and no byte-order mark is stripped (`:477`). This command, run from the App root, reproduced the current pins of `schema.ts`, `store.ts` and the invitation page exactly when the first draft was checked:

```
node -e "const c=require('node:crypto'),f=require('node:fs');for(const p of process.argv.slice(1))console.log(c.createHash('sha256').update(f.readFileSync(p,'utf8').replace(/\r\n?/g,'\n')).digest('hex'),p)" <pinned file> ...
```

WP-REGISTER runs it on the twenty server files, and WP-UI-INTEGRATE on the eight (or up to eleven) page files, once their owners are done; each writes every value at its line, then runs `pnpm experience:fixtures` to confirm. Until then a package's own gate does not include `experience:fixtures`, and every branch built from the earlier packages is red on that one check by design.

**Registry hashes are a second, separate step.** Each of the twelve console registry entries carries a `materialityHash`: the first 16 hex characters of the same LF-normalised SHA-256 (`scripts/experience/validate.mjs:136-146`, read in this session). Run the command above on the twelve route files and keep the first 16 characters of each value. Do this only after the page files are final: any later edit drifts the hash. `experience:fixtures:write` never fills or refreshes a core entry (`critical-fixtures.mjs:330-333`, read in this session: it writes the hash only for mapped critical fixtures), so WP-UI-INTEGRATE writes the twelve entries by hand, from the template in 11.3.

**The evidence step, after every change to `critical-fixtures.json`.** Changing any pin changes that file's normalised hash, which every one of the 18 materiality receipts attests, so `experience:validate` in `design-quality.yml` fails until they are relinked (cited by the review; the receipts were not re-read). So WP-REGISTER, after its pins, and WP-UI-INTEGRATE, after its pins, each:

1. Has the Playwright capture and `attest-playwright.mjs --write-record` run in CI by the `capture-candidate` job of `.github/workflows/experience-candidate-capture.yml`, for which its draft PR's head branch is on the allowlist (11.1). It is run in CI by someone permitted, never on the workstation.
2. Commits the new record from that run's artifact as `experience/evidence-runs/tasks-playwright-<run>.json`. The run's raw `critical-evidence.json` is placed at `experience/output/` locally and stays uncommitted.
3. Relinks each of the 18 receipts with `corepack pnpm experience:review --id <id> --evidence <existing receipt path> --attestation experience/evidence-runs/<new record>.json`. The reviewer, change and decision carry over from the previous receipt. The hashes are never edited by hand.

Its done-when adds: `corepack pnpm experience:validate` reports no failure, and `node scripts/experience/attest-playwright.mjs --verify-receipts` passes against the CI run's artifact (equivalently, the `experience:test` step of `design-quality.yml` is green). Any later edit to `critical-fixtures.json`, `browser-contract.json`, `experience/playwright.config.ts` or `critical-experiences.spec.ts` repeats the three steps.

### 11.3 The packages

Every package that writes TypeScript has `corepack pnpm typecheck` and `corepack pnpm lint` in its done-when, because `verify.yml` runs both before the tests. Every package that writes a non-test file under `src/server` or `src/app` also runs `node --test src/server/tenant-scope.test.mjs`, with the `// isolation-ok:` waivers section 8.3 lists present. Every package runs its own pins with `--test-name-pattern`: the **global pins** `^P(1|4|6|7|8|11|12|18)\b` (prohibitions over whatever exists), plus the halves named in its entry. Pins run from `structure-server.test.ts`, except P14, P21, P22 and P23, which run from `structure-ui.test.ts` (D43). Each package's files also close on the Linux CI run of `test:venue-console-packages` at its own head (section 9.6), which also runs the global pins and, from WP-PROOFS' head, the rehearsal, except that WP-DB and WP-RULES close on WP-BASE's first green run of it, the screen packages' `copy.test.ts` and `structure-ui.test.ts` pins first run on Linux CI at WP-UI-INTEGRATE's head, and each server package's own `structure-server.test.ts` halves (the pins its entry names beyond the global pins, and WP-BASE's P9) first run on Linux CI at WP-REGISTER's head, which registers the file and cites that run in its receipt (D58). For WP-DB and WP-RULES, "done" in the order table means their done-when list; the CI close comes with WP-BASE.

**WP-RECORDS. The records.** No code.
- Creates, in the App on `feat/venue-console`: `docs/projects/venue-console/DESIGN.md` and `BUILD-PLAN.md` (these two documents, as they stand), and `docs/projects/venue-console/decisions.md` (section 13 in full, after `docs/projects/project-conversation/decisions.md`; every row a delegated decision or an open founder question, never a founder approval).
- Creates the proof folder `docs/projects/venue-console/evidence/`, text evidence only (D59): the seven `prove-*.md` reports, the `judge-*.md` reports, the three `design-*.md` drafts, `critic-gaps.json`, `venue-map/*.md` (the map reports, committed as `evidence/venue-map/`), `attack-probes/last-reader/`, `attack-probes/amend/`, `attack-probes/gates/skeptic-gates-6-rebuild.mjs` with its `.out.txt`, `spike-sequential-savepoints.mjs`, `spike-0048-sql.mjs`, `_work/probe-json-hint.mjs`, `_work/probe-json-use.mjs`, `_work/judge-ref-probe.ts` and `judge-probes/apply-design-sql.mjs`. Not committed: any `*.db` file and the `spike-db-*` folders (generated), and the earlier drafts of these two documents (section 14 records what changed). Before the commit, a public-repository content check over every file: addresses only at `example.com`, `example.test`, `glenmara.example` or `hello@signalstudio.ie`; no key, token or secret; no real personal data and nothing from any real venue list; and every local absolute path rewritten as a path relative to the App root or to the folder. A file that fails the check is fixed or left out, and the omission is listed in the commit message. Status on 3 December 2026: the three documents and every proof file except the three `design-*.md` drafts are committed. The nine `venue-map/*.md` reports were read in full and committed after cleaning (local paths rewritten as checkout names; in `venue-map/email.md` the address quoted from `src/server/operational-log.ts:57` now reads `glenmara.example`). The three drafts followed in a second pass the same day, after each was read in full and cleaned (the founder's name removed in three places, and the App worktree named as `<App checkout>` in two; `evidence/README.md` lists each change, section 14.7). WP-RECORDS is now complete for them.
- Also: records "App migration ordinal 0048 claimed by the venue console" in the console's Delivery issue when the task is admitted (section 2.5). Asks the Studio owner of `docs/venue-console-records` (Studio PR 301), or a follow-up draft PR, to bring ADR-009 and the HQ decision into line, as a draft and marked delegated and still open: ADR-009 line 60 (allowance NOT NULL, 0 to 10,000, never null meaning no limit), line 66 (the code is also read to send the couple's email, decision 14), line 74 (the console calls `executeVenueIssuanceOnce`, decision 1), line 120 and the HQ decision lines 100-101 (weeks are yes or no marks, shown to no venue while `USE_MARKS_SHOWN` is false), and both founder-question lists (F10 to F26 with their recommendations). ADR-009's release gate (line 143) gains the commercial-terms precondition (F21: the founder confirmed on 3 December 2026 that his 80 a year replaces D-020's terms, so the precondition is now that the amending record drafted on the Studio draft branch `feat/venue-allowance-terms` is reviewed by him and merged) and the preconditions F22, F24, F25 and F26, with WP-HQ built. The Studio line numbers are cited by the review and not re-read here.
- Depends on: nothing. Every other package starts after it.
- Done when: the three files and the proof folder are committed and pushed on the App branch, after the content check passes on every committed file. The Studio readbacks are part of WP-UI-INTEGRATE's done-when.

**WP-DB. Database.** Migration 0048, its receipt and ledger entries, the Drizzle declarations and the tenant gate.
- Creates: `drizzle/0048_venue_console.sql` (section 2.1); `drizzle/receipts/venue-console-2026-12-02.json` (2.4); `scripts/db/venue-console-migration.test.mjs` (9.4, with its migration number read from the id, and the later-migration status cases).
- Edits: `drizzle/migration-ledger.json` (with `continuousProofIds`), `drizzle/meta/_journal.json` (2.5); `src/server/db/schema.ts` (2.3); `src/server/tenant-scope-rules.mjs`, `src/server/tenant-scope-rules.test.mjs` (8.3, 9.5).
- Depends on: WP-RECORDS.
- Done when: `corepack pnpm db:contract` passes; `node --test scripts/db/venue-console-migration.test.mjs` passes; `node --test src/server/tenant-scope-rules.test.mjs src/server/tenant-scope.test.mjs` passes; `corepack pnpm typecheck` and `corepack pnpm lint` pass. The four data files go in one commit of their own (2.5). That commit is for local and CI use only; the release follows "Release order" in 2.5. The two tenant-scope tests already run in existing stages (`scripts/app-test-stages.json:74`, `:113`), so they run on Linux CI at this package's head; the migration test first runs on Linux CI in WP-BASE's interim stage, and the package closes on that stage's first green run (section 9.6 item 0, D58).

**WP-RULES. The pure rules.** Everything in `src/lib/venue-console/`.
- Creates: `policy.ts`, `policy.test.ts`, `result.ts` (with `VENUE_REFUSAL_TEXT` and `VENUE_SCREEN_TEXT`), `result.test.ts`, `view-model.ts` (with the nested key lists, `VENUE_VIEW_SHAPES` and `assertExactShape`), `view-model.test.ts`, `invitation-token.ts`, `invitation-token.test.ts`.
- Edits: `model.ts`, `model.test.ts`, `flags.ts` (the new default, section 7.4), `flags.test.ts` (the scan list and the switch cases; section 9.2), `review-fixture.ts`, `review-fixture.test.ts` (the rewrite in 7.5: `REVIEW_STATES` with `pilot` and `email-held`, the owner persona for payment due, cancelled and pilot, the resting email following `PLAN_EMAIL_ALLOWED`, `given` as lines, `REVIEW_GIVEN_KEY` and `REVIEW_ADDRESSES`; D46, D47).
- `result.ts` holds `give_unavailable` and `give_invalid` in `VENUE_SCREEN_TEXT`, no sentence but `cooldown` holds `<time>`, and no sentence promises a mark or a field (`invalid` reads "Something in that could not be accepted. Check what you entered and try again."); it exports `VENUE_DONE_KINDS`, `resultNotice(place, query)` and `invitationNotice(query)` (section 7.3, D57, D61); `result.test.ts` holds the shared ban list of section 3.1, `/licen[cs]e/i`, `/GDPR|complian/i` and the case-sensitive `/\bVAT\b/` included (D48, D52), the `/marked|highlighted|below|above/i` case, and the `resultNotice` and `invitationNotice` cases of section 9.2.
- `review-fixture.ts` sets the given state's one line to `p-10` (delivery code, state ready), offers email actions only in `email-held`, with every plan line keeping its delivery and state (section 7.5), and keeps `reviewPlanHandover(planId)` (D62); `review-fixture.test.ts` holds the cases of section 9.2 that check this.
- Depends on: WP-RECORDS.
- Done when: each of the seven test files passes with the single-file command; `corepack pnpm typecheck` and `corepack pnpm lint` pass. The Linux CI close comes with WP-BASE's first green run of `test:venue-console-packages` (section 9.6 item 0, D58).

**WP-BASE. The server's foundation.** Scope, refusals, ids, the record writer, the mailers, the write wrapper's logic, the test fixture, the pins and the interim package stage.
- Creates, in `src/server/venue-console/`: `scope.ts`, `failure.ts`, `ids.ts`, `events.ts`, `mailer.ts` (`createVenueMailer`, which also requires `VENUE_STAFF_EMAIL_ENABLED === "true"` (D49), `createPlanMailer`, `MAILER_TIMEOUT_MS`; both refuse to call `send` when unconfigured, section 3.2), `write.ts`, `test-support.ts`, `structure-server.test.ts`, `structure-ui.test.ts`, `roles.test.ts`, `events.test.ts`, `mailer.test.ts`; and `scripts/venue-console/run-package-tests.mjs` (which also runs `src/app/redeem/continue/redeem-handoff.test.ts`, runs `scripts/db/venue-console-migration.test.mjs` with plain `node --test`, runs `structure-server.test.ts` with the global pins only, runs `node scripts/venue-console/run-rehearsal.mjs` when that file exists, and leaves out `structure-ui.test.ts`, section 9.6 item 0).
- Edits: `package.json` and `scripts/app-test-stages.json`, for the interim `test:venue-console-packages` script and stage only (section 9.6, item 0; the first of three owners in sequence); `.github/workflows/verify.yml` only if the measured margin needs it (D56).
- Depends on: WP-DB, WP-RULES.
- Done when: `roles.test.ts`, `events.test.ts` and `mailer.test.ts` pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes; the two structure files are written in full, with all twenty-four pins of section 9.1 between them, each in the file its row names and each its own subtest named by id and half ("P3 code-custody", "P3 directory", "P10 plans", "P10 members", "P10 organisations", "P12 console", "P12 directory", "P20 session", "P20 directory", "P21 pages", "P21 components", "P24 open", "P24 write"; P17 is one subtest named "P17", a negative scan with no halves). A pin whose subject files are not written yet fails rather than passing on nothing (P14, for example, requires the twelve files of section 7.1 to exist). WP-BASE's own pins pass: `--test-name-pattern="^P(1|4|6|7|8|9|11|12|18)\b"` on `structure-server.test.ts`. The interim stage runs on Linux CI at WP-BASE's head, and the receipt names the verify job's duration on that run and the margin under its thirty-minute timeout (D56). That first green run is also the Linux CI close of WP-DB and WP-RULES, and the receipt says so (D58).

**WP-PLANS. Plans.** Give, withdraw, reveal, send, reconcile, plan edits, and the store's split.
- Creates, in `src/server/venue-console/`: `code-custody.ts`, `issue.ts`, `withdraw.ts`, `handover.ts`, `send.ts`, `plan-email.ts`, `reconcile.ts`, `plan-edits.ts`, and the tests `issue-gate.test.ts`, `issue-atomicity.test.ts`, `idempotent-retry.test.ts`, `withdraw.test.ts`, `send.test.ts`, `plan-email.test.ts`, `handover.test.ts`, `reconcile.test.ts`, `plan-edits.test.ts`; and `src/server/venue-issuance/store-once.test.ts`.
- Edits: `src/server/venue-issuance/store.ts` (3.3), in its own commit.
- Depends on: WP-BASE.
- `plan-email.test.ts` holds the shared ban list of section 3.1 against the email (D52).
- Done when: its ten test files pass; the global pins and `--test-name-pattern="^P(2|5|19)\b|^P3 code-custody|^P10 plans|^P17\b"` pass in `structure-server.test.ts`; `corepack pnpm test:venue-issuance` passes with `store.test.ts` unchanged; `src/lib/venue-console/flags.test.ts` still passes (the store gained no console string); `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes with the `entitlements` read in `code-custody.ts` waived as section 8.3 says.

**WP-STAFF. Staff.** Members, invitations, asking for more plans.
- Creates, in `src/server/venue-console/`: `members.ts`, `invitation-secret.ts`, `invitations.ts`, `staff-email.ts`, `more-plans.ts`, `last-owner.test.ts`, `invitations.test.ts`, `more-plans.test.ts`.
- Edits: `src/server/venue-never-a-collaborator.test.ts` (9.5). Cases added there use only `freshMemoryDb` or `freshFileDb` from `./db/memory-test-db`, raw SQL on the 0048 tables, source reads with `readFileSync`, and `@/lib/venue-console/invitation-token` (which P12 keeps free of `server-only`); they import nothing from `src/server/venue-console/`, `src/components/app/venue/`, `next` or `@clerk`, because stage 23 runs the file with no `register-server-only` hook. "A project token never reaches the venue component" is a source read of `src/app/invite/[token]/page.tsx` checking that the `isOrganisationInvitationToken` branch comes before `loadInvitePreview`. The behavioural proof (acceptance writes no `workspace_members` or `pending_invites` row, and an organisation token is refused by the project lookup) is in `invitations.test.ts`.
- `invitations.test.ts` holds the shared ban list of section 3.1 against the invitation email (D52), and `inviteStaff` built with the real `createVenueMailer()` and no `VENUE_STAFF_EMAIL_ENABLED` answers `email_unavailable` and mints nothing (D49).
- Depends on: WP-BASE. It delivers `writeOwnerInvitation` and `sendInvitationEmail` first, because WP-DIR calls them.
- Done when: its three test files pass with the single-file command; the edited collaborator test passes with stage 23's exact command, `node --import tsx --test src/server/venue-never-a-collaborator.test.ts`; the global pins and `--test-name-pattern="^P10 members"` pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes with the token-hash lookups in `previewInvitation` and `acceptInvitation` waived as section 8.3 says.

**WP-DIR. HQ's directory.**
- Creates: `src/lib/venue-directory/protocol.ts`, `protocol.test.ts`, `service-auth.ts`, `service-auth.test.ts`, `golden-vector.json` (invented test values only, section 9.3, D53); `src/server/venue-directory/store.ts`, `handler.ts`, `store.test.ts`; `src/app/api/internal/venue-directory/route.ts`.
- Edits: nothing.
- `protocol.ts` and `service-auth.ts` import `node:crypto`, which "P12 directory" allows and "P12 console" still forbids. `route.ts` is the one directory file that names the console switch: it imports `resolveVenueConsoleGate` and calls it once, for `consoleOpen` (P13); the other four never mention it. `invite_owner` sends only when `consoleOpen` and `deps.mailer.configured` (section 5.13).
- Depends on: WP-BASE; `writeOwnerInvitation` and `sendInvitationEmail` from WP-STAFF. It can start on the protocol, the signature and the handler at once.
- Done when: its three test files pass; `src/lib/venue-console/flags.test.ts` passes (the issuance files are untouched); the global pins and `--test-name-pattern="^P13\b|^P3 directory|^P10 organisations|^P20 directory"` pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes.

**WP-READS. Reads and insights.**
- Creates, in `src/server/venue-console/`: `read.ts` (with `loadGiven`, D47), `insights.ts`, `use-read.ts`, `read.test.ts`, `suppression.test.ts`, `use-read.boundary.test.ts`.
- Edits: nothing.
- Depends on: WP-BASE. Its tests seed rows through `test-support.ts`, so it does not wait for WP-PLANS.
- Done when: its three test files pass; `node --test src/server/tenant-scope.test.mjs` passes with its reads in place; the global pins and `--test-name-pattern="^P16\b|^P17\b"` pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass.

**WP-ERASE. Erasure, export and retention.**
- Creates, in `src/server/venue-console/`: `retention.ts`, `retention.test.ts`, `erasure.test.ts`.
- Edits: `src/server/account-erasure.ts`, `src/server/account-erasure.test.ts`, `src/server/account-unified-erasure.test.ts`, `src/server/account-export.ts`, `src/server/account-export.test.ts`, `src/server/account-unified-export.test.ts` (8.1, 8.2, 9.5).
- Depends on: WP-DB for the two edited server files; WP-BASE for the three new files. Its `erasure.test.ts` issues a plan through `executeVenueIssuance` and `seedPlanRow`, so it does not wait for WP-PLANS.
- Done when: its six test files pass (`retention.test.ts`, `erasure.test.ts`, `account-erasure.test.ts`, `account-unified-erasure.test.ts`, `account-export.test.ts`, `account-unified-export.test.ts`), the two new ones with the single-file command and the four existing ones with the commands of the stages that name them; `src/lib/venue-console/flags.test.ts` passes (the scan now includes `account-erasure.ts`, which imports only schema tables); the global pins and `--test-name-pattern="^P17\b"` pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes; the paired `test:venue-rehearsal` is unaffected, shown with the detached Studio checkout or by the `verify.yml` step on the draft PR head (section 10, "Two rehearsals, two commands"). The erasure and export edits need 0048 wherever they run (I6, section 2.5).

**WP-ACTIONS. Session, actions and the page opener.** Nothing here imports a screen component, so it never waited on the look lock.
- Creates: `src/server/venue-console/session.ts`; `src/server/venue-console/open-page.ts` (`resolveVenuePage`, `venueEntryVisible`, D50) and `open-page.test.ts` (section 9.1); `src/server/actions/venue-console.ts` (every action in section 7.3, plain-form actions ending in a fixed-vocabulary redirect through `redirectWithResult`, `givePlansAction` ending in `giveRedirect`, which lands on `/app/venue/given/<requestKey>` and carries `key=` on a refusal only when the bound key has the request-key shape (D47, D48), `acceptVenueInvitationAction` calling `getCurrentUser()` before `acceptInvitation` (P15, D54), and `revealHandoverAction` returning its result; every bound argument checked as client input); `src/app/app/venue/_lib/open.ts` (`openVenuePage`, wiring only, performing the `moved` answer of 7.1 step 6 with `redirect()`).
- Edits: nothing.
- Depends on: WP-RULES (types and the review fixture, `REVIEW_ADDRESSES` and `REVIEW_GIVEN_KEY`) and WP-BASE (`scope.ts`, `write.ts`). It calls functions from WP-PLANS, WP-STAFF and WP-READS by the signatures in section 3, and typechecks in full once those three land; `open-page.test.ts` needs `reconcile.ts` (WP-PLANS) and `read.ts` (WP-READS), so it passes once both land.
- Done when: `open-page.test.ts` passes with the single-file command; `corepack pnpm typecheck` and `corepack pnpm lint` pass; the global pins and `--test-name-pattern="^P15\b|^P20 session|^P24\b"` pass on `structure-server.test.ts`; `node --test src/server/tenant-scope.test.mjs` passes.

**WP-PAGES. Pages and the way in.** Everything that imports a WP-SCREENS component or draws the entry point. After WP-SCREENS, so on the founder's Ink lock.
- Creates, under `src/app/app/venue/`: `page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `give/page.tsx`, `plans/page.tsx`, `plans/[planId]/page.tsx`, `given/[requestKey]/page.tsx` (D47), `insights/page.tsx`, `team/page.tsx`, `team/record/page.tsx`, `account/page.tsx`: twelve files. Each page exports a constant `metadata` with a literal title. The one-plan page calls `openVenuePage("plans", query, { planId })` and renders `opened.plan`, plus `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}` in review (D62), the given page `openVenuePage("give", query, { requestKey })`, and the Give page binds `opened.requestKey` into its form; no page has a review-only given branch, and no page has any review-only branch but the loading one and that one-plan prop. Home, Give, One plan, Team and Account pass `notice = resultNotice(place, query)` to their screen (D57). `error.tsx` shows "That may not have gone through. Check the page before you try again." (section 7.1, P14).
- In `src/app/invite/[token]/page.tsx`, the page takes `searchParams`, and the venue branch alone passes `notice={invitationNotice((await searchParams) ?? {})}` to `OrganisationInvitation`; the project-invite branch reads no query (section 7.1, P14, D61).
- In `conversation-navigation-runtime.tsx`, `canShowVenue` is `venueEntryVisible` behind `cache()` and nothing else (section 7.1, P23, D50).
- Edits: `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, `src/components/shell/shell-nav.ts`, `src/components/shell/shell-nav.test.ts`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/shell/app-sidebar.tsx`, `src/lib/auth/app-return.ts`, `src/lib/auth/invite-intent.test.ts`; and, only if `test:invite-arrival` needs a stub for the venue accept island, `src/test/register-invite-arrival.mjs` and `src/test/invite-arrival-boundaries.cjs` (and `src/server/invite-arrival.test.ts` if it is edited; all three are pinned, 11.2).
- Depends on: WP-SCREENS (built on the founder's Ink lock, `c44f4918`) and WP-ACTIONS. Its rendered checks see the console on Ink, dark throughout, in both of the App's themes.
- Done when: `corepack pnpm typecheck` and `corepack pnpm lint` pass; the global pins pass on `structure-server.test.ts` and `--test-name-pattern="^P14\b|^P21 pages|^P23\b"` passes on `structure-ui.test.ts`; `node --test src/server/tenant-scope.test.mjs` passes; `corepack pnpm test:suite-url-and-switcher` and `corepack pnpm test:invite-arrival` pass; `node --test src/server/app-gate-parity.test.mjs` passes; each route renders in review mode at every address in `REVIEW_ADDRESSES` (section 7.5) in the review development server (`NEXT_PUBLIC_SIGNAL_ACCESS_MODE=review corepack pnpm dev` on a task-owned port, as `.claude/launch.json` `tasks-review` does, where the switch defaults on; plain `next dev` is development mode and does not read `?state=`) with no framework overlay and no console error (a rendered check, by whoever is permitted to run a server); on the same server, part (b) of the experience review (section 7.3): `/app/venue/give` refuses a press with `preview` and comes back as a fresh form, with the key the form posted carried in the address as `&key=` (this checks `giveRedirect`'s address only; in review the re-rendered form binds a fresh key by design, 7.1 step 2, so the walk does not show reuse, which `open-page.test.ts` "Give with an unspent key gets that key back" and P15's `&key=` source check prove, and part (c) walks), `/app/venue/give?refused=unavailable` shows the `give_unavailable` sentence, and the batch form is checked at every width; and `corepack pnpm build` then `corepack pnpm perf:budgets` pass on this first build that holds both WP-PAGES and WP-SCREENS (section 7.3).

**WP-SCREENS. Screens.** The components the pages render, from the founder's recorded look lock: Ink, `lock.md` in `docs/design/labs/venue-console-2026-12/` on `design/venue-console-directions` at `c44f4918`, the commit that replaced "The mechanical lock" with Ink's and switched `elevate.config.json` to Ink's measured lock. The screens build to the lab's `visual/SPEC.md` and `visual/LANGUAGE.md` on Ink: the venue console is dark throughout, whichever theme a person has chosen for the rest of the App, which is unchanged. The lock is recorded, so this package waits only for its other start conditions below.
- Creates: everything under `src/components/app/venue/` (including `organisation-invitation.tsx` and one stylesheet) and a fixture runner under `experience/venue-console/` modelled on `experience/home-overview/` (`harness.mjs`, a fixture `.tsx`, `fixture.css`; run as `node experience/venue-console/venue.mjs`, the way `test:home-overview:browser` runs `experience/home-overview/home.mjs`, `package.json:96`).
- Exports, with these props, from `src/components/app/venue/`: `VenueHome { frame, waiting: VenuePlanLine[] | null, insights: VenueInsightsView | null, notice: string | null }`, `VenueGive { frame, requestKey, notice: string | null }`, `VenueGiven { frame, lines: VenuePlanLine[] }` (the given page, one plan or a batch, D47; there is no `reviewGiven`), `VenuePlans { frame, lines }`, `VenuePlan { frame, plan: VenuePlanDetail, reviewHandover?: VenueHandover, notice: string | null }`, `VenueInsights { frame, insights }`, `VenueTeam { frame, team, notice: string | null }`, `VenueRecord { frame, page: VenueRecordPage }`, `VenueAccount { frame, account, notice: string | null }`, `VenueLoading {}`, `VenueNotFound {}`, `OrganisationInvitation { token, notice: string | null }`. `notice` is the sentence `resultNotice` returned, already filled, and a screen shows it as given (D57); for `OrganisationInvitation` it is what `invitationNotice` returned, shown above the accept form, and the component reads no query itself (D61). Home carries one because a demoted owner's `role_changed` lands there (section 7.3, rule 3); the record page carries none, because no action returns to it.
- Also creates `src/components/app/venue/copy.test.ts`, so a sentence typed straight into a component is caught. It scans only the `.ts` and `.tsx` files under `src/components/app/venue/`, leaving out every `*.test.ts` (itself among them, since it holds the ban patterns literally) and the stylesheet. It parses each file with the TypeScript compiler API (`ts.createSourceFile`) and applies the bans only to the text a person can see: `JsxText`, `StringLiteral`, `NoSubstitutionTemplateLiteral`, and the head, middle and tail text of templates. It skips import and export specifiers, the values of `className`, `style`, `data-*` and `key` attributes, identifiers and comments, which are not copy. On that text it fails on the bans of `result.test.ts`: no exclamation mark, no dash used as punctuation, no price, no term promise, no "three months", no "delivered", no sender name, and the shared ban list of section 3.1 (`/Signal Studio will|in touch|will reply|arrange/i`, `/Sent by/i`, `/€|discount|reduced rate/i`, the case-sensitive `/\bVAT\b/`, `/licen[cs]e/i` and `/GDPR|complian/i`, D52). Reason: read as raw text, the folder fails before any copy is written, because `/VAT/i` matches "elevated" in the App's `--bg-elevated` token, "private" and "avatar", `!` matches `!==`, and the dash rule meets `calc(a - b)` (the second closure review). A self-test case checks that the scanner passes on a fixture source holding `style={{ width: "calc(a - b)", background: "var(--bg-elevated)" }}`, `a !== b` and `className="avatar private"`, and fails on a fixture source whose JSX text holds a banned word. Every venue-facing sentence about standing, the allowance and more plans, the email preview and the give result comes from `VENUE_SCREEN_TEXT` (section 3.1), never a literal in a component. The runner's own banned list starts from `BANNED` in `experience/home-overview/harness.mjs:28` and adds the `DISCIPLINE` and `TECHNICAL` terms of `scripts/check-first-contact-language.mjs:24-39`, because that checker scans only `src/**/*.tsx` and the rendered check is the one that sees copy composed in `.ts` files (cited by the review, not re-read).
- **Do not port from the lab.** These lines of the lab's `master.html` (line numbers cited by the review, not re-read) do not reach a component:

| Lab line | What it says | What the App does instead | Why |
|---|---|---|---|
| `:1017`, `:1449` | "nothing changes for your couples"; "Signal Studio will be in touch about the payment" | The `VENUE_SCREEN_TEXT` standing sentence | Founder question F20; decision 7 |
| `:1451`, `:1695` | "Signal Studio will reply to <name>" | "You asked on <day>." | Section 5.12; nothing promises a reply |
| `:1458` | "Ask, and Signal Studio will arrange it with you" | "You can ask for more plans." | F20 |
| `:918`, `:1009`, `:1458` | "More plans are available at a reduced rate" | Nothing | No price or rate in the App (section 12.3); F20 |
| `:1108` | "Sent by Signal Studio for <venue>" | No sender line in the preview; To and Subject only | Decision 37, F11 |
| The cancelled line | Withdraw, resend and reveal all switched off | Withdraw stays; resend and reveal answer `standing_closed` | Decisions 7 and 27 |
| Any "three months" line | A term tied to the wedding | Nothing | D20, ADR-009 section 5 not approved |
| The loading plan sheet | A skeleton of the plan list | The role-neutral loading screen | Decision 26 |
| Week bars with counts | Numbers per week | Yes or no marks, shown to no venue in this build | Decisions 12 and 25 |
| "Added a date"; the shared timeline section | Figures nobody has | Nothing | Decision 12; HQ question 8 |
| Link and code on load | The handover shown on arrival | Shown only after a press | Decision 15 |

- Edits: nothing outside its folders.
- Depends on: the founder's look lock, recorded (Ink, `c44f4918`, above); part (a) of the experience review of the plain-form default, the paper review (section 7.3, D48), recorded in `decisions.md` or in a draft pull request of this package opened before it is claimed; WP-RULES (types, `isOrganisationInvitationToken`, `VENUE_SCREEN_TEXT` and the review fixture); the action names and result types in section 7.3 (written by WP-ACTIONS); for `organisation-invitation.tsx` only, `previewInvitation` from WP-STAFF, and `acceptVenueInvitationAction` and `currentVenueScope` (`session.ts`, the import the table in section 3.2 allows this file) from WP-ACTIONS. It also uses two existing functions: Clerk's `currentUser`, imported as `clerkCurrentUser` the way the invitation page does (`src/app/invite/[token]/page.tsx:3`, `:106`), and `inviteAuthUrl` (`src/lib/auth/invite-intent.ts:8-12`). The lock has landed, so risk 16 and decisions 22, 27 and 33 are re-read against the master rebuilt on Ink before the package is claimed (section 11).
- Done when: the fixture runner passes at its four sizes under both of the App's themes, light and dark, with the console drawn on Ink in both (dark throughout, `lock.md:183-186`), for every state in section 7.5, the given state drawn by `VenueGiven`; `copy.test.ts` passes; the global pins pass on `structure-server.test.ts` and `--test-name-pattern="^P22\b|^P21 components"` passes on `structure-ui.test.ts`; `corepack pnpm first-contact:language`, `corepack pnpm typecheck` and `corepack pnpm lint` pass. `copy.test.ts` and this package's `structure-ui.test.ts` pins first run on Linux CI at WP-UI-INTEGRATE's head, which registers them (section 9.6 item 0, D58). The client JavaScript budget is measured in WP-PAGES, on the first build that holds both packages, because no route imports a screen before then; the total counts every chunk (`contracts/venue-surface-performance-budgets.v1.json`, `total_client_js`). A failure there comes back to this package to trim (pending-state islands go first). Otherwise the founder answers F16 with a raise, recorded with its reason and scope in the contract note (risk 1); there is no other route to a raise.

**WP-PROOFS. Cross-cutting proofs, the rehearsal, the telemetry backstop and the redeem handoff.**
- Creates, in `src/server/venue-console/`: `tenant-isolation.test.ts`, `payload-allowlist.test.ts`, `log-custody.test.ts`, `flag-off.test.ts`, `rehearsal.test.ts`; `scripts/venue-console/run-rehearsal.mjs`; `src/lib/redeem-handoff.ts` (the pure helpers `redeemHandoff({ pathname, method, isDocument, passMarker })` and `redeemContinueAnswer(pathname, signedIn)`, and the cookie reader the continue route uses, D45), `src/app/redeem/continue/route.ts` and `src/app/redeem/continue/redeem-handoff.test.ts` (decision 38).
- Edits: `src/lib/sentry-scrub.ts`, `src/lib/sentry-scrub.test.ts`, `src/instrumentation.ts` (both hooks on the Node and edge inits), `src/instrumentation-client.ts` (`beforeSendTransaction` only, async and lazy; no `beforeSendSpan`; `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, D44) (decision 28); `src/proxy.ts` (one call to `redeemHandoff` in `proxy()` just before `productionProxy` is called, so the handoff runs before Clerk, and one call to `redeemContinueAnswer` in `productionProxy` after `auth()` and before `isPublicRoute`), `src/app/redeem/[code]/page.tsx`, `src/lib/public-analytics-boundary.ts`, `src/server/public-surface-analytics-contract.test.mjs`, `next.config.ts` (decision 38); `src/server/db/reconcile-entitlements.ts` (the failure line at `:89-92` logs the error's name only, D51). These edits depend on nothing and can land first.
- Depends on: WP-PLANS, WP-STAFF, WP-DIR, WP-READS, WP-ERASE.
- Done when: the five console test files and `redeem-handoff.test.ts` pass; `node scripts/venue-console/run-rehearsal.mjs` passes on both of its databases; `src/lib/sentry-scrub.test.ts` and `src/server/public-surface-analytics-contract.test.mjs` pass with the commands of the stages that name them (`scripts/app-test-stages.json:197`, with the `register-server-only` hook, and `:130`, plain `node --test`); `node --test src/server/operational-log-contract.test.mjs` passes with the sweep's count still one; the global pins pass; `corepack pnpm typecheck` and `corepack pnpm lint` pass; `node --test src/server/tenant-scope.test.mjs` passes; `corepack pnpm build && corepack pnpm perf:budgets` pass, because `src/instrumentation-client.ts` is loaded by every route (D44). The interim stage runs `run-rehearsal.mjs` on Linux CI at this package's head, because the runner runs it once the file exists (section 9.6 item 0); this package's own `structure-server.test.ts` run is the global pins, and its files hold no pin half. No rendered check of the handoff is claimed here: a local server has no signed-out state without Clerk keys (`src/server/auth.ts:66-73`), so the helpers' tests and the one proxy-level case with invented key-shaped Clerk values are the proof, and the walk of a signed-out redeem and of a signed-in one with a lapsed session, checking every hop for the code, is part of F25 (D45, D54).

**WP-REGISTER. Server registration.** Needs no screen, so it never waited on the look lock.
- Creates: nothing but the evidence record (11.2).
- Edits: `package.json` and `scripts/app-test-stages.json` (section 9.6, items 1 to 4; the second owner in sequence); `.github/workflows/experience-candidate-capture.yml` (its own and WP-UI-INTEGRATE's draft PR head branches on the allowlist); `experience/critical-fixtures.json` (the twenty server pins in 11.2, `reconcile-entitlements.ts` at 3488 among them, refreshed by hand); the 18 materiality receipts and their `materialityReview` blocks through `corepack pnpm experience:review` (11.2); `.env.example` (the names `VENUE_DIRECTORY_ENABLED`, `VENUE_DIRECTORY_SECRET`, `VENUE_DIRECTORY_KEY_EPOCH`, `VENUE_USE_COUNTED_FROM` and `VENUE_STAFF_EMAIL_ENABLED` (D49) with empty values and one comment each; never a value).
- Depends on: WP-PROOFS and WP-ACTIONS, so every server package.
- Done when: `corepack pnpm db:contract`, `corepack pnpm test:venue-console` (with `structure-server.test.ts`, every pin in it passing, D43), `corepack pnpm test:venue-directory`, `corepack pnpm test:venue-issuance`, `corepack pnpm test:venue-console-rehearsal`, `corepack pnpm typecheck` and `corepack pnpm lint` pass; `corepack pnpm experience:fixtures` passes for the server pins; the evidence step's two checks pass (11.2); then CI runs the whole of `pnpm test` on the draft PR. Its receipt names each server package's interim run of `test:venue-console-packages` at its own head from WP-BASE onward, and for WP-DB and WP-RULES, WP-BASE's interim run plus the existing-stage runs at WP-DB's head; and it cites the Linux CI run at its own head as the first run of each server package's own `structure-server.test.ts` halves and of WP-BASE's P9, which this package registers (D58).

**WP-UI-INTEGRATE. UI integration.** Last, after WP-PAGES, so on the founder's Ink lock.
- Creates: `src/server/venue-console/registration.test.ts` (section 9.1).
- Edits: `package.json` (section 9.6, item 5; the third owner in sequence); `.github/workflows/design-quality.yml` (the venue screens step and its upload path); `experience/registry.json` (the twelve entries, written by hand from the template below, with `materialityHash` as in 11.2; the given page is `tasks.page.app-venue-given-by-request-key`, route `/app/venue/given/[requestKey]`, archetype `detail-or-record-view`, roles owner and coordinator); `experience/critical-fixtures.json` (the page pins in 11.2) and the evidence step again; `CHANGELOG.md`.
- The registry entry template, for `plans/[planId]` (the id follows `validate.mjs:164-170`, read in this session: `[planId]` becomes `by-plan-id`):

```
{"id":"tasks.page.app-venue-plans-by-plan-id","product":"tasks","surfaceType":"page","route":"/app/venue/plans/[planId]","source":"tasks/src/app/app/venue/plans/[planId]/page.tsx","parentJourney":"venue-console","archetype":"detail-or-record-view","primaryJob":"See one plan and what can be done with it.","primaryAction":"Resend, copy the link or withdraw the plan.","roles":["owner","coordinator","viewer"],"requiredStates":["default","loading","error","restricted","keyboard-only","reduced-motion"],"requiredBreakpoints":["mobile","tablet","desktop","wide"],"componentDependencies":[],"patternDependencies":[],"reviewTier":"core","designOwner":"product-taste-design-integrity","engineeringOwner":"engineering-systems-architecture","implementationStatus":"preview","auditStatus":"registered","auditScore":null,"openFindingIds":[],"automatedTestCoverage":"none","screenshotCoverage":"none","accessibilityCoverage":"none","fixtureCoverage":"none","lastReviewedAt":null,"approvedBaselineReference":null,"intentionalExceptions":[],"materialityHash":"<first 16 hex>"}
```

  `roles` on each entry are the roles that can reach that place (`placesFor`, section 7.1). Archetypes: `dashboard-or-command-centre` for Home and Insights; `create-and-edit-form` for Give; `list-and-data-table` for Plans and Record; `detail-or-record-view` for one plan; `settings-and-administration` for Team and Account; `feedback-interruption-and-exception` for the loading, error and not-found files, with surfaceType `loading` for loading and `error` for error and not-found (`validate.mjs:21-26`). The error entry keeps route `/app/venue`; the not-found entry leaves out `route` and sets `trigger` to "Open a venue console address that is switched off, outside the person's venue or role, or unknown", because a second `error` entry with route `/app/venue` would repeat the route key the validator refuses (`validate.mjs:196-198`, `:422`, `:444-447`; section 7.1, D60). The field set matches the existing core entry `tasks.page.app-my-tasks` (read in this session).
- Depends on: WP-PAGES and WP-REGISTER.
- Done when: `corepack pnpm test:venue-console` (now with `structure-ui.test.ts` beside `structure-server.test.ts`, every pin of both passing, `registration.test.ts` and `copy.test.ts`), `corepack pnpm test:venue-console:browser`, `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm experience:fixtures`, `corepack pnpm experience:validate`, `corepack pnpm first-contact:language` and `corepack pnpm build` pass, then `corepack pnpm perf:budgets` on that build; the evidence step's two checks pass; the readbacks of ADR-009 and the HQ decision show the WP-RECORDS changes as drafts marked delegated; then CI runs the whole of `pnpm test`. The receipt cites the Linux CI run at this package's head as the first run of `copy.test.ts` and of the `structure-ui.test.ts` pins of WP-SCREENS and WP-PAGES (section 9.6 item 0, D58). The branch targets the console's task or integration branch, never `main` (decision 21).

**WP-HQ. HQ's side, in Studio (D53).** Without it no venue can exist outside tests: `signDirectoryRequest` is for tests and the rehearsal only, ADR-009 line 91 keeps creating a venue in HQ, and `prove-studio-side.md:348` says the Studio caller is not built. Read Studio's own `AGENTS.md` and repository commands before starting; this entry names the outcome, not Studio's file layout, which this design did not read.
- Creates, in Studio on its own task branch: the HQ caller of `venue-directory` (signing with Studio's copy of the directory signer, which follows the issuance pattern of byte-identical pairs, section 3.4); the HQ screen that provisions a venue, sets its terms and standing, invites its owner, and reads `read_organisation` and `read_plans`; their tests; and a golden-vector test over a byte-identical copy of the App's `src/lib/venue-directory/golden-vector.json`, asserting that Studio's signer produces the recorded headers (section 9.3).
- Edits: nothing in the App.
- Depends on: WP-DIR (protocol, signer and vector file at a recorded App commit).
- Done when: Studio's own declared gate passes (`pnpm typecheck`, `pnpm test` and `pnpm build`, per the workspace contract), the golden-vector test passes against the vector file at that App commit, and the HQ screen renders in Studio's review or development mode against a stubbed directory answer with invented venues only (HQ's existing screen patterns; no new look is picked), with a rendered check by whoever is permitted to run a server. No secret is created, stored or set by the package: `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments are the founder's (F26). The package targets Studio's task or integration branch, never `main`.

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

Those counts are for the SQL as it stood before the adversarial review. Three more scripts, in `attack-probes/amend/` beside this document, check the amended SQL with the App's own `@libsql/client` on in-memory databases; their output is saved beside each script.

`apply-amended-sql.mjs` (section 2.1 as it now stands):

```
chunks 20
indexes 15
columns {"organisations":16,"organisation_members":5,"organisation_invitations":11,"organisation_plans":20,"organisation_events":10}
second plan_withdrawn: refused
```

`checks.mjs` (the amended CHECKs, each in a table of its own): slugs `-bad--slug`, `a-`, `a--b` and `-a` refused, `the-orchard` and `a` accepted; labels holding a code in lower case or mixed case refused, "Ciara and Dónal, Venue hall" and "Aoife and Liam" accepted; payloads: a bare 66-character string, an array, an object of 70 characters, an object holding a 64-character hash (72) and a lowercase `venue-` refused, objects of 67 (the writer's widest) and 69 characters accepted; a window instant of 1.5, an end above 8e15, revisions 0, 2,147,483,648 and 1.5 refused, and the text `'1'` accepted, because the column's integer affinity turns it into the integer 1 before the CHECK runs. A ligature cannot be tested here, because SQLite's `upper()` folds ASCII only; it is refused by the label rule in the policy module (`toUpperCase`).

`hint-plan.mjs` (decision 32 and section 5.6): on an unanalysed database the `CROSS JOIN` hint reads `SCAN c | SEARCH p USING INDEX organisation_plans_licence_code_unique`, while the same query as an `INNER JOIN` reads the venue's plans first (`SEARCH p USING INDEX idx_organisation_plans_organisation | SCAN c`); after `ANALYZE` both scan `comp_codes` first; the hint ran with a free-text note present.

What these do not prove: the split of `store.ts` itself (it is specified in section 3.3 and typechecked only in `prove-atomicity.md`'s dry run), any service in section 5, the statement counts in section 5.2 (counted from the code, not run), or anything rendered.

### 12.2 Risks

1. **Client JavaScript budget.** About 1.1 to 1.4 KiB of headroom under the ceiling by `venue-map/ui-shell.md` section 7.2; 2.5 KB on the total and none on the largest chunk by the measurement in `prove-critic-followups.md` section 3 (build provenance inferred, CI not measured). The two disagree; section 7.3 plans for the smaller. Plain forms are the default and reveal is the one island (section 7.3), so the console starts with as little client code as it can. The budget is first measured in WP-PAGES, on the first build that holds both the pages and the screens. Before that, WP-PROOFS edits `src/instrumentation-client.ts`, which every route loads, and runs `build` and `perf:budgets` in its done-when; the browser init gains only `beforeSendTransaction` with a lazy import, so the scrubber (about 1.4 KB gzipped) stays out of the page bundle (decision 28, D44). A raise is founder question F16 and nothing else.
2. **0048 cannot reach `main` until it is authorised, applied, received on `main` and read back** (decision 21, `DEPLOY.md` section 4, cited by the review). Applying it to production is a founder action (F17). The console lives on its task and integration branches until then.
3. **Pinned hashes, the registry and the evidence receipts.** Editing any of the twenty-eight pinned files in section 11.2 fails `pnpm experience:fixtures` until its line in `experience/critical-fixtures.json` is refreshed by hand (the method is in section 11.2 and was checked against three current pins), and adding a page fails `experience:validate` until `experience/registry.json` has its entry. Refreshing a pin then invalidates all 18 materiality receipts, which attest the fixtures file's hash, until a CI capture is recorded and the receipts are relinked (the evidence step in 11.2). WP-REGISTER does this for the server pins and WP-UI-INTEGRATE for the page pins; until each, the branches before it are red on those checks by design.
4. **The flag is off under production builds, and on hosted previews.** `next build && next start` (the browser matrix) runs with production `NODE_ENV`, so the console is not found there unless `VENUE_CONSOLE_ENABLED` is set in that environment (`venue-map/ui-shell.md` section 11). The same is true of hosted previews, which run in review or demo mode with production `NODE_ENV`: a reviewer on a hosted preview sees not found, and the venue invitation reads unavailable (P22), unless `VENUE_CONSOLE_ENABLED=true` is set on that preview, which is a hosting change outside this work. Under the new default (decision 9), a development build pointed at a remote database is off too.
5. **Reconcile cost.** Each Home, Plans and Insights load runs one statement that reads every used or withdrawn code row in the deployment. That is small today. If it grows, the answer is an indexed generated column on `comp_codes`, which is a migration to a table this work does not alter. Reconcile also runs only when someone opens the console.
6. **A plan given by HQ through the signed issuance route for the same sponsor has no plan row**, so it is not in the venue's list or its allowance. Plans given by the console are, in turn, invisible to Studio's own records until Studio reads the directory. Which of the two HQ uses for a venue that has a console should be one or the other, and that is HQ's to settle.
7. **One venue per person.** Someone who works for two venues needs two accounts (decision 13).
8. **A venue can be left with no owner** by erasure, or by an erasure racing a demotion. Coordinators carry on; nobody can manage staff until HQ sends `invite_owner`, which now works for an address already on the team (acceptance promotes that member, section 5.9) and replaces any staff invitation to the same address (section 5.13).
9. **Allowance is NOT NULL**, against ADR-009 line 56 and the existing fixture test (decision 6). WP-RECORDS asks the Studio owner to correct the ADR text, as a draft.
10. **Email.** "Sent" means accepted for sending: there is no bounce signal. A send that never answers times out after `MAILER_TIMEOUT_MS`, and a send whose outcome is unknown answers `unconfirmed` and later shows `sendUnconfirmed` (section 5.3). The sender name is the App's global one ("Signal Tasks", `src/server/email.ts:8`), which is not what the locked design draws (decision 37; F11). Couple email is built and held: `PLAN_EMAIL_ALLOWED` is false (decision 39, F18), so no couple is written to by this build. A development preview of the body exists in `sendEmail` (`email.ts:38-48`); the console never reaches it, because it does not call `sendEmail` when email is not set up, and the link sits past the previewed characters in any case. **`RESEND_BCC_DEV` copies every message** sent through `sendEmail` to that address when it is set (`email.ts:9`, `:59`), and a plan email carries the couple's code and link, an invitation email its token. The console's mailers are therefore unconfigured whenever the variable is set (`createVenueMailer` and `createPlanMailer`, section 3.2), and an unconfigured mailer never calls `send`, even for a caller that forgot to check `configured` (D49, after the closure review: before it, the directory's `invite_owner` checked only `consoleOpen` and would have sent through an unconfigured staff mailer), so the copy cannot happen through the console; `mailer.test.ts` and the directory's `store.test.ts` pin it. Not verified: whether it is set in any hosted environment (with this rule, it would only switch console email off there). **Staff invitation email is real email wherever `RESEND_API_KEY` is set**, local development included, because `sendEmail` sends whenever the key exists in any `NODE_ENV` (`email.ts:7-12`, `:52-60`) and both models share one env file per repository. So `createVenueMailer` also requires `VENUE_STAFF_EMAIL_ENABLED === "true"`, unset everywhere (D49): no staff email leaves any environment until the founder sets it (F22). Before setting it, the founder checks Resend's click tracking for the sending domain, an account setting that would rewrite `/invite` links, and later `/redeem` links, into tracking URLs that carry the token or code through a third party.
11. **Custody on two existing public routes.** `/redeem/<code>` and `/invite/<token>` carry a bearer value in the path. After decision 38 no redeem visit carries the code in `redirect_url` or in a Clerk handshake URL: every document GET for `/redeem/<code>` is handed off before Clerk runs, and the code travels in a short-lived httpOnly cookie to the code-free `/redeem/continue`, where any sign-in or handshake happens. Residual of the bounce: the one passed request back to `/redeem/<code>` goes through Clerk with the code in its path; a handshake there would need the session just refreshed at `/redeem/continue` to lapse inside the redirect, and its Referer is same-origin (decision 38). `/redeem` and `/invite` leave page analytics and send no referrer. Sentry: the path rule already redacts both paths in error events (`sentry-scrub.ts:72-75`); decision 28 adds the code shape and the organisation token shape to `CREDENTIAL_SHAPE`, `beforeSendTransaction` and `beforeSendSpan` to the Node and edge inits, and `beforeSendTransaction` to the browser init, so transaction names, `request.url`, the `Referer` header and span data are scrubbed too (WP-PROOFS, with its tests). A standalone browser span passes only `ignoreSpans` and `beforeSendSpan` (`envelope.js:117-136`); the browser init sets no `beforeSendSpan`, because it is synchronous and would put the scrubber in every page's bundle, and instead sets `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which drops the interaction spans, the one standalone browser span the App's options send, at no bundle cost. With that, and with the code and link never put in an element attribute whose value names such a span (section 7.3, rule 2, P21), no browser span carries a code to Sentry (D44; the earlier text accepted one as a residual, which the brief does not allow). The cost: interaction timing (INP) leaves the App's browser tracing on every route; whether anyone reads it in Sentry is not verified, and if it is wanted the alternative is a synchronous `beforeSendSpan` that runs only the venue-code and organisation-token patterns, with no import of the scrubber. `/redeem` and `/invite` leave page analytics, so the browser init does not start on them once decision 38 lands. The hosting platform's own request logs record the path of every request, so `/redeem/<code>` is recorded there, and now twice on every handed-off visit, signed in or not (the first visit, and the 303 from `/redeem/continue` back to it); that is a residual of the platform, not of this code, and its retention is the founder's account setting (not verified). Outside the console, the daily entitlement sweep (`src/app/api/cron/digest/route.ts:153-163`) mirrors every comp grant into the shared entitlements database with `sourceRef` `comp:<CODE>` (`src/server/db/reconcile-entitlements.ts:74-80`), so a started plan's spent code is copied there and shown on HQ's entitlements screen; its failure line no longer logs the raw error (D51), and whether the spent code may stay in the shared database and on that screen is founder question F23. What stays outside the console's codes: a bare project invitation token, which predates the console and has no fixed shape the scrubber can match without also matching ordinary text (it expires in seven days and is single use); and the signed-out invitation round trip, where the organisation token still rides in `redirect_url` on the sign-in and sign-up pages, which page analytics may record. Sentry scrubs it there by its shape. It is not a code or a fingerprint, it expires in seven days and is single use; a cookie handoff like the redeem one would remove it and is a follow-up, not part of this build. These routes predate the console; the console adds traffic to them.
12. **A staff address can outlive its use.** An expired invitation keeps the invited address until an owner cancels or re-invites, because nothing schedules `removeStaleInvitations`. Erasure does not match on an address.
13. **The label is personal data with no decided retention.** It is the venue's words for a couple and stays on the plan row and in the record's text for as long as the venue does. No founder question covers it.
14. **Use marks can change after the fact.** A couple who opts out or is erased can turn a past day off (computed on read; `prove-use-source.md` section 2). Shown to no venue in this build (`USE_MARKS_SHOWN = false`, decision 12); whether they are ever shown is founder question F10 in section 13.
15. **The top bar offers "New task" on venue pages**, and the command palette has no venue entry (section 7.1).
16. **Departures from the locked design**, each for the design owner, to be re-read against the master rebuilt on Ink now that the founder has locked the look (3 December 2026, `c44f4918`; section 11), before WP-SCREENS is claimed: weeks as marks and not bars with counts; a role-neutral loading screen; withdraw stays available when cancelled while send again and reveal answer `standing_closed`, and the `standing_closed` sentence promises nothing about unstarted plans (decisions 7 and 27); no "three months after the day" line anywhere; the email preview shows To and Subject only, with no sender line (decision 37); no "added a date" figure; no shared timeline section; "You asked on <day>." with no promise of a reply; a plan card that shows its link and code only after the coordinator asks (decision 15); a plan line can read "not sent yet" or `sendUnconfirmed`, which the lab does not draw; the `pilot`, `payment_due` and `cancelled` standings need words on Account (F20).
17. **This document makes no compliance claim**, and none should be read into "erasure", "retention" or "suppression" here.
18. **The allowance and its limit are not yet commercial terms in force.** The console shows 80 a year to every role (the frame and Account) and refuses the 81st plan (D3). Studio's terms in force say every booked couple, unlimited, notify and never block (`contracts/commercial-terms.v2.json:96-98`, `:108`, D-020, read in this session), and Studio's `venue-edition.ts` follows them (cited by the review). The HQ decision makes a founder-owned amending record a precondition before any venue sees this (`venue-console-2026-12-02.md:73-79`, cited by the review). On 3 December 2026 the founder answered that his 80 replaces those terms ("Yes, 80 replaces it", F21), and the amending record is drafted for his review on the Studio draft branch `feat/venue-allowance-terms` (at `b8306482`: D-033, the HQ record `venue-allowance-2026-12-03.md`, `contracts/commercial-terms.v3.json` as a draft not in force with nine details unresolved, and `venue-edition.ts`; not merged and not in force). Until that record is reviewed by him and merged, no real venue may see the console (F21).
19. **A 25-plan give holds the write lock for about 283 round trips.** On a hosted database every statement is a separate request, and the immediate transaction holds the database-wide write lock throughout (section 5.2). Redemption's lock retry gives up after about 775 ms of backoff, and interactive transactions on the hosted provider are recorded as timing out at five seconds (both cited by the review, not re-read). None of this has been measured. Before the console is reachable in production, a 25-plan give is timed against a hosted test database with invented data, with the founder's go-ahead because it uses a hosted environment. The budget is well under five seconds, with the lock held for less than redemption's retry window. If it fails: lower the batch size, take the two cuts named in section 5.2, or commit in fixed chunks under the same request key (the `request_ordinal` index keeps a retry idempotent) and record the atomicity trade-off against ADR-009 line 39 as a delegated decision. `issue-atomicity.test.ts` pins a ceiling of 285 statements so the count cannot grow unnoticed.
20. **The development database can refuse an overlapping write.** On the default `file:tasks.db` (rollback journal), two console writes that overlap in one development server can come back `unavailable` until the garbage collector releases a contended connection; the same exposure applies to every App transaction there (`src/server/recovery-lock-retry.ts:5-6`, cited by the review). `src/server/db/index.ts` is shared infrastructure and is not edited. If the builder wants the console immune, `withLockRetry` can be wrapped in a per-database queue keyed by the database object, as `withRecoveryTransaction` does (`recovery-lock-retry.ts:9-20`), which is scheduling only. Every test fixture runs WAL, so tests are not exposed. Reconcile writes only when a plan has been claimed or withdrawn and not yet settled, not on every page load.
21. **The signed-in seams are proved by pins and pure tests, not by a walk.** No test signs in or runs in production mode, where alone the `/app` gate checks a membership row (`src/server/app-access.ts:39`). Venue-only staff pass that gate only because acceptance calls `getCurrentUser()`, which provisions their own workspace (section 5.9, step 7); P15 pins the order. The invitation's sign-up round trip, the proxy's redeem handoff and the actions' redirects are proved by `redeem-handoff.test.ts` (with its one proxy-level case on invented key-shaped Clerk values, which exercises Clerk's middleware code but not a real Clerk instance), `open-page.test.ts`, P15 and P24 only. A signed-in walk on a hosted test environment with invented data, Clerk test keys and a hosted database is a founder-gated release step (F25, D54); it walks a signed-out redeem and a signed-in one with a lapsed session, checking every hop for the code, an invitation accepted while signed in with another address (the `wrong_address` sentence, D61), and the experience review's part (c): the double presses, the lost-answer walk and a refused give that comes back bound to the same key (section 7.3).
22. **No venue can exist outside tests until HQ's side is built and its secret is set.** `signDirectoryRequest` signs for tests and the rehearsal only. WP-HQ builds the Studio caller and screen, with a golden-vector test that keeps the two signers equal (D53); `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments are the founder's (F26). Until then `askForMorePlans` writes an entry nobody at HQ reads (section 5.12). Separately, `src/lib/access-allowlist.ts:4-8` records that Clerk's sign-up mode is Restricted, and no code creates Clerk invitations or allowlist entries, so an owner HQ invites who has no account may not be able to sign up from `inviteAuthUrl("sign-up", ...)`; confirming the dashboard setting admits invited venue staff is the founder's (F24, no code).
23. **CI wall time.** The verify job's timeout is thirty minutes (`.github/workflows/verify.yml:20`) and the console adds several stages; nobody has measured the job with them. WP-BASE records the duration on its first draft pull request and moves the console's stages to a job of their own when the margin is under five minutes (D56).

Not verified, gathered in one place: the consumer of `STATIC_APP_PATHS`; `.github/workflows/db-migration-drift.yml` (cited from the proof); the line numbers cited in Studio's `ADR-009-venue-console.md` and the HQ decision (taken from the parts and the review, and not re-read); the client JavaScript headroom on the CI runner, and which of the two headroom figures in section 7.3 is current; whether capture or its cron is on in any hosted environment; whether `RESEND_BCC_DEV` is set in any hosted environment; Resend's click-tracking setting, Clerk's sign-up configuration and the platform's request-log retention (account settings, F22, F24, risk 11); the verify job's duration with the console's stages (risk 23); Studio's file layout for WP-HQ; the timing of a 25-plan give on a hosted database (risk 19); the lab `master.html` line numbers in the WP-SCREENS table; the 18 materiality receipts and `attest-playwright.mjs` (cited by the review). (Environment names are documented in `.env.example`, which holds no `VENUE_` name today and is not pinned; WP-REGISTER adds them.) Nothing in this document was rendered in a browser, and no service in section 5 has been written or run.

### 12.3 Deliberately not built, because the founder has not decided it

The founder questions are the union of ADR-009's list and the HQ decision record's list (section 13.2 maps one onto the other). Each delegated default below lives in `src/lib/venue-console/policy.ts` unless stated, and each is a delegated decision, not a founder approval. Section 13 gives each a recommendation and adds the questions this design raised (F10 to F26).

| Question | What this design does | Where a later answer lands |
|---|---|---|
| 2. Does each venue need approval before it can give? | Provisioning in HQ is the approval. No self sign-up exists | One more fact and one more check in `decideIssue` |
| 3. What may a venue do while payment is due, and after cancelling? Can unstarted plans still be started after a venue cancels? (HQ question 4) | Payment due gives. Cancelled refuses give, resend and reveal with `standing_closed` and permits withdraw, so a cancelled venue cannot hand out a code it still holds. A couple who already holds a code can still start. No screen says what happens to unstarted plans after cancellation | `standingPermits` in policy. Stopping unstarted plans would be an HQ action through the signed issuance route, not console code |
| 4. Is the term opened so the venue's wedding date protects the couple (ADR-009 section 5)? | **Not built.** Every manifest says 548 days. The venue's date changes nothing about the term, and no screen or email promises "three months after the day" | `runsUntilAtLeast`, the manifest built in `issue.ts`, and a paired protocol change in Studio |
| 5. How long is a typed address kept? | **Not decided.** The removal function and its test exist. Nothing schedules it and no screen states a period. 30 days is a recommendation only | `RECOMMENDED_ADDRESS_RETENTION_DAYS` and a scheduled caller |
| 6. Withhold a total when what is left over is under three? | **Not built.** Withholding runs one way (decision 23) | `shownInsights` |
| 7. When does the year of 80 start? | The day the venue joined, renewing on the anniversary | `allowanceYear` |
| 8. Does a plan withdrawn before it starts go back into the 80? | Yes. A started plan always counts | `countedInYear` |
| 9. What happens at the 81st plan? | Giving is refused with a typed reason, the number left and a way to ask. Nothing already given changes. HQ raises the number through the directory. Shown and enforced on isolated test data only until the amending record of the commercial terms is reviewed by the founder and merged (F21) | The limit check in `decideIssue` |
| HQ 2. Staff seats | **No seat limit.** The 50-member and 20-open-invitation numbers are abuse guards, refused as `member_cap` and `invitation_cap`, not seats | `MAX_MEMBERS`, `MAX_PENDING_INVITATIONS` in policy, and a later billing package if seats are ever sold |
| HQ 3. Card or invoice, a free first month, Founding 25 | **Not built.** The console has no billing mechanism, no free month and no Founding 25 rule. HQ sets the standing and passes the eligibility kind (`standard`, `founding` or `pilot`) through unchanged | HQ, and a later billing package; not `policy.ts` |
| HQ 8. The shared timeline in production on 1 March | **Not built**, so off for 1 March. The field stays null and nothing is wired until a couple consent model is built and reviewed | A later package with its own consent model |
| F18. The lawful basis for writing to a couple at an address the venue typed | **Built and held; open.** `PLAN_EMAIL_ALLOWED` is false, so giving by email and sending answer `email_unavailable` everywhere. On 3 December 2026 the founder answered "Yes, link only for now" to "Until you settle the legal basis, should couples get their plans by link only?": couples get their plans by link and code until F18 is settled, which this answer does not do | `PLAN_EMAIL_ALLOWED` in policy |
| F19. What a venue may see when a couple's grant is erased before the console saw the start | The plan reads as an ordinary start on the day the console first saw it (D35) | The `startedOn` fill in `view-model.ts` and the entry write in `reconcile.ts` |
| F20. The venue-facing words for standing, more plans and the screen | Neutral delegated words in `VENUE_SCREEN_TEXT` and `VENUE_REFUSAL_TEXT`, with no promise, no price and no sender | `src/lib/venue-console/result.ts` |
| F21. The founder decided 80 plans a year, more at a reduced rate (chat, 2 December 2026); does that supersede D-020 in Studio's commercial terms, and will the founder own the amending record? **Answered** (chat, 3 December 2026): "Yes, 80 replaces it". What waits is the record, not the decision | Shown and enforced on isolated test data only until the amending record, drafted on the Studio draft branch `feat/venue-allowance-terms`, is reviewed by the founder and merged; a release precondition | The amending record of the commercial terms in Studio, reviewed by the founder and merged; then no console change |
| F22. Setting `VENUE_STAFF_EMAIL_ENABLED`, after checking Resend's click tracking | **Built and held.** The staff mailer is unconfigured everywhere, so staff invitations answer `email_unavailable` and HQ's owner invitations read `unsent` | The variable in a deployment's settings (D49); no code change |
| F23. May a started plan's spent code stay in the shared entitlements database and on HQ's entitlements screen? | Unchanged: the daily sweep copies it as `sourceRef` `comp:<CODE>`, as it does for every comp grant today; only its failure line changed (D51) | The sweep in `src/server/db/reconcile-entitlements.ts` and HQ's screen, outside the console |
| F24. Does Clerk's sign-up configuration admit invited venue staff? | No code. Invited people with no account follow `inviteAuthUrl("sign-up", ...)`; whether Restricted mode admits them is not verified | The Clerk dashboard; a release precondition |

Also not built, and not to be promised:

- A price, a checkout or a payment for more plans. The founder said "more at a reduced rate" and gave no price, so no price appears anywhere.
- A production schedule for removing addresses or stale invitations.
- The shared timeline: no consent model exists, the field stays null and nothing is wired.
- A couple-facing notice and control for use totals. Until one exists, use marks are not shown to any venue: `USE_MARKS_SHOWN` is false in the policy module, so no server setting can turn them on, and the use statement does not run (decision 12, F10).
- A year of weekly use, or any stored aggregate (the reporting engine is out of scope).
- A staff seat limit (HQ question 2 is open). Abuse guards of 50 members and 20 open invitations exist in policy.
- Sending any couple an email in this build (F18), sending it in the venue's name, a reply address, or bounce handling.
- Venue self sign-up, marketing pages, phone apps, a schools screen, a couple-side redesign.
- One person in several venues.
- A venue export.
- HQ ending a started plan from the App, and any scheduled reconcile.
- Real email, live billing, a production migration, a production flag. Nothing in this design touches production, real data or a secret. Couple email is built and held by `PLAN_EMAIL_ALLOWED` (D34); staff invitation email is built and sends only where email is configured, the console's writes are open, `RESEND_BCC_DEV` is unset and `VENUE_STAFF_EMAIL_ENABLED` is exactly `true`, which is unset everywhere until the founder sets it (D49, F22).
- A signed-in walk of the console, and HQ's provisioning of a real venue: both wait on founder steps (F25, F26).

---

## 13. Delegated decisions and open founder questions

Every choice below was made by an agent under the programme's delegation. Each is a **delegated decision**, not a founder approval, and the founder may overturn any of them. Each names the place, or the few places, in the code where a different answer is written. Paths are App paths; "policy" means `src/lib/venue-console/policy.ts`. This register is committed into the App as `docs/projects/venue-console/decisions.md` by WP-RECORDS before any code is written, and changes in the same commit as any change to a pinned policy constant (section 11.1).

### 13.1 Delegated decisions

| # | Decision | The one place it changes |
|---|---|---|
| D1 | The allowance year starts on the venue's joined day and renews on its anniversary (founder question 7) | `allowanceYear` in policy |
| D2 | A plan withdrawn before it starts goes back into the year's count; a started plan always counts (question 8) | `countedInYear` in policy |
| D3 | At the limit, a give is refused whole with `limit_reached`, the number left and a way to ask; nothing given changes; HQ raises the number through the directory (question 9) | The limit step of `decideIssue` in policy |
| D4 | Provisioning by HQ is the approval to give; there is no second approval step (question 2) | `decideIssue` in policy (one more fact and one more check) |
| D5 | `pilot` and `payment_due` keep giving; `cancelled` refuses give, resend and reveal with `standing_closed` and permits withdraw; no standing blocks withdraw, staff changes or redemption (question 3 and HQ question 4, decisions 7 and 27). Reopening resend and reveal later is a one-line change; a plan started in the meantime could not be taken back | `standingPermits(action, standing)` in policy, called from `decideIssue`, the resend path and reveal |
| D6 | Coordinators and viewers see `active` for `payment_due` and `pilot`; only owners see the real standing | `standingShownTo` in policy |
| D7 | HQ sets an eligibility window that outlasts a missed payment, so standing, not the window, is what pauses giving (`prove-studio-side.md` section 3, consequence 3) | `eligibilityOpen` in policy, and the window HQ sends in `set_terms` |
| D8 | Per-venue rate limits: 50 plans, 60 plan emails, 120 reveals and 20 invitations in any rolling hour | `RATE_MAX_PLANS`, `SEND_MAX_PER_HOUR`, `REVEAL_MAX_PER_HOUR`, `INVITE_MAX_PER_HOUR` in policy |
| D9 | 30 days is the recommended retention for a typed address; nothing schedules removal and no screen states a period (question 5) | `RECOMMENDED_ADDRESS_RETENTION_DAYS` in policy, plus a scheduled caller of `removeTypedAddresses` in `src/server/venue-console/retention.ts` |
| D10 | A typed address is shown to staff only until the plan starts or is withdrawn | `shownRecipient` in `src/lib/venue-console/view-model.ts` |
| D11 | Invitations last seven days, a resend rotates the token, with a one-hour cooldown | `INVITATION_TTL_MS`, `INVITATION_RESEND_COOLDOWN_MS` in policy |
| D12 | Abuse guards, not a seat limit (HQ question 2 is open): at most 50 members (`member_cap`) and 20 open invitations (`invitation_cap`) per venue | `MAX_MEMBERS`, `MAX_PENDING_INVITATIONS` in policy |
| D13 | One venue per person | The unique index `organisation_members_user_unique` in `drizzle/0048_venue_console.sql` (a later migration to change) |
| D14 | Use marks are built and tested but shown to no venue (founder question F10) | `USE_MARKS_SHOWN` in policy |
| D15 | Use is counted only from three couples on a day and five started plans; weeks are yes or no | `USE_DAY_COUPLES_MIN`, `USE_STARTED_PLANS_MIN` in policy; the shape in `shownUse` in `src/server/venue-console/insights.ts` |
| D16 | Withholding runs in pairs and one way: a rate is withheld when fewer than five plans are in it (its denominator) or it describes fewer than three couples (its numerator); `waiting` is withheld whenever `started` is; the two delivery splits are shown together or not at all; founder question 6 (withholding a total because what is left is under three) is not built | `venueRate` in `src/lib/venue-console/model.ts`; `shownInsights` in `insights.ts` |
| D17 | The typical days to start is a median shown from five started plans | `TYPICAL_DAYS_MIN_SAMPLE` in policy |
| D18 | The code and link are read only when a coordinator presses reveal, or by the send; never on a page load | `revealHandoverAction` in `src/server/actions/venue-console.ts` and `readCodeForDelivery` in `src/server/venue-console/code-custody.ts` |
| D19 | `started_on` is the UTC calendar day of the start instant, read as milliseconds from the Drizzle `Date`; "today" for days left is the Irish day; the days to start clamp at 0 | `startedOnFromInstant`, `daysLeftAtLeast` and `daysToStart` in policy |
| D20 | The term stays 548 days from the start, never tied to the wedding day (question 4, not built) | `runsUntilAtLeast` in policy, which reads `VENUE_EDITION_COUPLE_ACCESS_DAYS` (`src/lib/venue-access-term.ts:40`) |
| D21 | The eligibility reference is `venue-console:v1:<sponsorId>:r<revision>` | `eligibilityReference` in policy |
| D22 | The couple's email comes from the App's one sender, the venue named in the body; the preview shows To and Subject only (founder question F11 and HQ question 5) | The App-wide default sender is `src/server/email.ts:8`, a pinned shared file this build does not edit; a console sender needs a pinned edit there so the mailer can pass a `from`, a follow-up once F11 is answered. The console's body is `buildPlanEmail` in `src/server/venue-console/plan-email.ts` |
| D23 | A member with no name reads "A team member" with their initials | `staffDisplayName` in `view-model.ts` |
| D24 | Coordinators read Team (names and roles) and Account (read only); viewers have Home and Insights and no couple | `placesFor` in policy |
| D25 | Reconcile confirms at most 25 plans per page load, oldest first | `RECONCILE_CONFIRM_MAX` in policy |
| D26 | HQ's support view is recorded once per operator `read_plans` request from its first page | The `read_plans` handler in `src/server/venue-directory/store.ts` |
| D27 | A sole owner's erasure goes through and leaves the venue with no owner until HQ sends `invite_owner` | The organisation section of `src/server/account-erasure.ts` |
| D28 | The staff member's export holds the venue's name, the role and dates, and no identifier | The `venueStaff` builder in `src/server/account-export.ts` |
| D29 | No venue export in v1 | Not built; a new read in `src/server/venue-console/read.ts` and a route if answered otherwise |
| D30 | A bare venue code and an organisation invitation token are redacted in telemetry, with no word boundary, in errors, transactions and spans; the browser's standalone interaction spans are dropped, not sent (D44) | `CREDENTIAL_SHAPE` in `src/lib/sentry-scrub.ts`; `beforeSendTransaction` and `beforeSendSpan` in `src/instrumentation.ts`; `beforeSendTransaction` and `ignoreSpans` in `src/instrumentation-client.ts` (D44) |
| D31 | The browser matrix keeps the console off | `experience/playwright.config.ts` (not edited) |
| D32 | The loading screen is role-neutral | `src/app/app/venue/loading.tsx` |
| D33 | Allowance is required (0 to 10,000), never null meaning "no limit"; shown and enforced on isolated test data only until the amending record of Studio's commercial terms is reviewed by the founder and merged (F21, answered 3 December 2026; the record is drafted on Studio branch `feat/venue-allowance-terms`) | The CHECK on `organisations.allowance` in `drizzle/0048_venue_console.sql` (a later migration to change) |
| D34 | Couple email is built and held: giving by email and sending answer `email_unavailable` everywhere until the founder answers F18. On 3 December 2026 he confirmed link only for now ("Yes, link only for now"), which keeps this hold; F18 stays open | `PLAN_EMAIL_ALLOWED` in policy, read by `createPlanMailer` in `src/server/venue-console/mailer.ts` |
| D35 | A plan whose grant was erased before the console saw the start reads as an ordinary start on the UTC day of `start_observed_at`, with the same keys as any start; the row's `started_on` stays null and `daysToStart` excludes it (F19). Cost: the shown day can be later than the real start, and `runsUntil` can name a day past a term that no longer exists | The `startedOn` fill in `src/lib/venue-console/view-model.ts`; the `occurredOn` of the `plan_redeemed` entry in `src/server/venue-console/reconcile.ts` |
| D36 | The Home shelf (made, given, started, waiting, ready, sent, not delivered, withdrawn) is sent unsuppressed to roles holding `plans.view`, because it counts only the plan lines that reader is already sent; a viewer receives `shelf: null` (decision 24). A delegated reading of ADR-009 section 4 and the brief's "aggregates under suppression" | The shelf builder in `src/lib/venue-console/view-model.ts` |
| D37 | The couple's arrival pages, `/redeem` and `/invite`, are outside page analytics and send no referrer, and every redeem visit is handed off before Clerk, so the code travels in a short-lived httpOnly cookie, never in `redirect_url` or a Clerk handshake URL (decision 38; replaces the earlier F12, because the brief already rules that codes never reach analytics or another URL) | `ANALYTICS_EXCLUDED_ROOTS` in `src/lib/public-analytics-boundary.ts`; `redeemHandoff` and `redeemContinueAnswer` in `src/lib/redeem-handoff.ts` (D45), called from `src/proxy.ts`; `src/app/redeem/continue/route.ts`; the headers in `next.config.ts` |
| D38 | `/app/venue` stays under the App's page analytics like the rest of `/app`; nothing that identifies a couple reaches a URL or a page title (section 7.3, rule 4) | Pins P14 and P21 in `structure-ui.test.ts`; `public-analytics-boundary.ts` unchanged |
| D39 | With no explicit `VENUE_CONSOLE_ENABLED`, the console is on only when `NODE_ENV` is not `production`, `TASKS_AUTH_TOKEN` is unset and `TASKS_DATABASE_URL` is unset or starts with `file:` (decision 9) | `resolveVenueConsoleGate` in `src/lib/venue-console/flags.ts` |
| D40 | While the console's writes are closed, the directory still provisions and `invite_owner` still writes, but no email is sent (the invitation reads `unsent`), and an invitation cannot be accepted (`switched_off`); the row is kept and the seven days keep running. The directory route is the one directory file that reads the switch, once, for `consoleOpen` (P13) | `consoleOpen` in `VenueDirectoryService` (the directory route); step 2 of `acceptInvitation` |
| D41 | Every console action except reveal is a plain form ending in a fixed-vocabulary redirect; reveal is the one client island. Pending-state islands only if the measured build has room (section 7.3) | `src/server/actions/venue-console.ts` and the WP-SCREENS components |
| D42 | A give that commits but whose email then fails reports each such line as not sent yet, derived from the plan's send state, never as "nothing was changed" (section 5.2) | `givePlans` in `src/server/venue-console/issue.ts`; the line builder in `view-model.ts` |
| D43 | The structure pins are two files: `structure-server.test.ts` (P1 to P13, P15 to P20 and P24), registered by WP-REGISTER so CI enforces the custody pins from the end of the server build without waiting on any screen, and `structure-ui.test.ts` (P14, P21, P22, P23), registered by WP-UI-INTEGRATE (section 9.1, 9.6) | `test:venue-console` in `package.json` and the two files in `src/server/venue-console/` |
| D44 | The browser Sentry init gains `beforeSendTransaction` only, async with a lazy import of the scrubber, and `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which drops the standalone interaction (INP) spans at no bundle cost; `beforeSendSpan`, which is synchronous in `@sentry/core` 10.51.0, is set on the Node and edge inits only. The code and link of a reveal never go into an element attribute (section 7.3, rule 2; "P21 components"). No browser span reaches Sentry unscrubbed: amended after the second closure review, because the earlier text accepted a standalone browser span as a residual, which the brief's rule that codes never appear in Sentry does not allow. If interaction timing is wanted later, the alternative is a synchronous `beforeSendSpan` that runs only the venue-code and organisation-token patterns, with no import of the scrubber. WP-PROOFS runs `build` and `perf:budgets` (decision 28, risk 11) | `src/instrumentation-client.ts`, `src/instrumentation.ts`; P21 |
| D45 | The redeem handoff runs before Clerk and is two pure exported helpers (corrected after the closure review: a handoff after `auth()` let a Clerk handshake carry the code first). `redeemHandoff({ pathname, method, isDocument, passMarker })`, called in `proxy()` just before `productionProxy`, hands off every document GET for `/redeem/<one segment>` to `/redeem/continue`, passes once a request that carries the one-time marker, and answers null for another method, a request that is not a document, `/redeem/continue`, any path that is not one segment, and a segment over 128 characters; `redeemContinueAnswer(pathname, signedIn)`, called in `productionProxy` after `auth()` and before `isPublicRoute`, sends a signed-out `/redeem/continue` to sign up. Neither narrows to today's code shape. The continue route then sets the marker and bounces to the redeem link, so redemption keeps one page (decision 38) | `src/lib/redeem-handoff.ts`; the two calls in `src/proxy.ts`; `src/app/redeem/continue/route.ts` |
| D46 | Each review address renders the state it is named for: payment due, cancelled and pilot use the owner persona; the resting state's email follows `PLAN_EMAIL_ALLOWED`, and `email-held` is the one state where email actions are offered (the email choice, the preview, resend and address correction), while plan lines keep their delivery and state in every state, as the lab draws them; `REVIEW_ADDRESSES` lists every address, the lab's sixteen and the server states the lab has not drawn (section 7.5) | `REVIEW_STATES`, `REVIEW_ADDRESSES` and the state builders in `src/lib/venue-console/review-fixture.ts` |
| D47 | One live given page, `/app/venue/given/<request key>`, for one plan and for a batch, reading the plans made under that key for the server-resolved venue, so another venue's key is not found; the review `given` state renders that same page from the fixture, with the one line `p-10`, a resting plan given as a code and ready to hand over, because one give's lines share one made time and no give in this build is by email (amended after the second closure review; it was `p-10` then `p-11`); no `reviewGiven` (sections 5.1, 7.1, 7.3, 7.5) | `src/app/app/venue/given/[requestKey]/page.tsx`; `loadGiven` in `read.ts`; the success branch of `giveRedirect` in `src/server/actions/venue-console.ts` |
| D48 | The request key is in the address before the form is drawn: Give opened with no usable key is moved to `/app/venue/give?key=<a new key>`, so a reload or the error boundary's retry opens the same key. It survives a refused give: `giveRedirect` sends the refusal to Give with `key=<the same key>` (only when it has the request-key shape), the form binds it again, and a spent key sends Give to its given page; `refused=unavailable` on Give reads "That may not have gone through. Check Plans before you give again."; the venue `error.tsx` reads "That may not have gone through. Check the page before you try again."; the experience review of the plain-form default runs in three parts: a paper review before WP-SCREENS, a walk in WP-PAGES that checks the refusal's address only (the review form binds a fresh key by design), and the database walks in F25 or a local run, a refused give that comes back bound to the same key among them (amended after the second closure review) (sections 5.14, 7.1, 7.3) | `giveRedirect` in `src/server/actions/venue-console.ts`; step 6 of `resolveVenuePage`; `give_unavailable` in `VENUE_SCREEN_TEXT`; `src/app/app/venue/error.tsx` |
| D49 | Staff invitation email needs an explicit server switch, `VENUE_STAFF_EMAIL_ENABLED` exactly `"true"`, unset everywhere; setting it is the founder's (F22) (decision 39). Both mailers refuse to call `send` when unconfigured, and the directory's `invite_owner` sends only when `consoleOpen` and `deps.mailer.configured` (sections 3.2, 5.13) | `createVenueMailer` and `createPlanMailer` in `src/server/venue-console/mailer.ts`; `invite_owner` in `src/server/venue-directory/store.ts`; a deployment's settings |
| D50 | Page-level not found and the sidebar row are logic with injected facts, tested directly: `resolveVenuePage` and `venueEntryVisible` in `open-page.ts`, with one test case per not-found cause and every review address; `openVenuePage` and `canShowVenue` only wire them, and P24 and P23 pin that wiring, P24 also pinning `withVenueWrite`'s (sections 3.2, 7.1, 9.1; P23, P24) | `src/server/venue-console/open-page.ts`; `src/app/app/venue/_lib/open.ts` |
| D51 | The entitlement sweep's failure line logs the error's name only, never the raw error whose message can carry `comp:<CODE>` (section 9.1, `log-custody.test.ts`) | `src/server/db/reconcile-entitlements.ts:89-92` (pinned at `experience/critical-fixtures.json:3488`) |
| D52 | The shared ban list adds `/licen[cs]e/i` and `/GDPR\|complian/i` (the backslash only escapes the table's column mark) and is held by `result.test.ts`, `copy.test.ts`, `plan-email.test.ts` and the invitation email case of `invitations.test.ts`; `rate_limited` and `already_invited` say "Try again later." with no time, because `retryAt` never reaches the address. Amended after the second closure review: no sentence refers to a time, a field, a mark or a value the page cannot read again after the redirect, so `invalid` reads "Something in that could not be accepted. Check what you entered and try again.", Give shows `give_invalid` ("Something in that could not be accepted, so no plans were made. Enter them again.") because its refusal redraws an empty form, and `result.test.ts` refuses `/marked|highlighted|below|above/i`; and `VAT` moves out of the price pattern into the case-sensitive `/\bVAT\b/`, so the shared list does not match "private", "avatar" or "elevated" (sections 3.1, 5.14) | The four tests; `VENUE_REFUSAL_TEXT` and `VENUE_SCREEN_TEXT` in `result.ts` |
| D53 | HQ's side is a Studio package, WP-HQ: the signed caller, the HQ screen, and a golden-vector test against the App's signer over a byte-identical copy of `golden-vector.json`; the secret and key epoch in both deployments are the founder's (F26) (section 11.3) | Studio's HQ caller and screen; `src/lib/venue-directory/golden-vector.json` |
| D54 | The signed-in seams are pinned, not walked, inside the build: P15 requires `getCurrentUser()` before `acceptInvitation` in `acceptVenueInvitationAction`; a signed-in walk on a hosted test environment with invented data is a founder-gated release step (F25) (section 10, risk 21) | P15 in `structure-server.test.ts`; the release order in section 11 |
| D55 | The rehearsal's database A is built by `runMigrations` on a file-backed client, as CI's January migration rehearsal already does; the fallback is deleted (section 10) | `scripts/venue-console/run-rehearsal.mjs` |
| D56 | WP-BASE measures the verify job's duration on its first draft pull request and, when the margin under the thirty-minute timeout is under five minutes, moves the console's stages to a job of their own instead of raising the timeout (section 9.6, risk 23) | `.github/workflows/verify.yml` |
| D57 | One function reads `?done=` and `?refused=` for every page: `resultNotice(place, query)` accepts `done` only from `VENUE_DONE_KINDS` and `refused` only when `Object.hasOwn(VENUE_REFUSAL_TEXT, value)`, gives `give_unavailable` for `("give", "unavailable")` and `give_invalid` for `("give", "invalid")`, and gives null for anything else; Home, Give, One plan, Team and Account take its answer as `notice` (sections 3.1, 5.14, 7.3) | `resultNotice` and `VENUE_DONE_KINDS` in `src/lib/venue-console/result.ts`; P14 |
| D58 | A package closes on the Linux CI run of the interim stage at its own head, with three exceptions: WP-DB and WP-RULES, which come before the stage and close on WP-BASE's first green run of it (with WP-DB's two tenant-scope tests in existing stages at its own head); the screen packages' `copy.test.ts` and `structure-ui.test.ts` pins, which first run at WP-UI-INTEGRATE's head; and each server package's own `structure-server.test.ts` halves (the pins its entry names beyond the global pins, and WP-BASE's P9), which first run at WP-REGISTER's head, which registers the file and cites that run in its receipt (the third added after the second closure review). The interim runner also runs the migration test with plain `node --test`, `structure-server.test.ts` with the global pins only, and `run-rehearsal.mjs` once it exists, so WP-PROOFS' rehearsal runs at its own head (sections 9.6, 11, 11.3) | `scripts/venue-console/run-package-tests.mjs`; the WP-REGISTER and WP-UI-INTEGRATE receipts |
| D59 | The proof folder is committed to the App by WP-RECORDS as `docs/projects/venue-console/evidence/`, text evidence only, after a public-repository content check (invented addresses only, no key or token, no real personal data or real venue list, local paths made relative); databases, generated folders and the earlier drafts are not committed, and section 14 records what changed (section 11.3 WP-RECORDS) | `docs/projects/venue-console/evidence/` in the App |
| D60 | The not-found registry entry has no `route` and carries a `trigger`, because it shares surfaceType `error` and the folder with the error entry, which keeps route `/app/venue`, and the validator refuses a repeated route key (section 7.1, 11.1, 11.3 WP-UI-INTEGRATE) | `experience/registry.json` |
| D61 | A refused invitation acceptance shows its sentence: `invitationNotice(query)` in `result.ts` reads `refused` only, never `done`, and accepts only `wrong_address`, `unverified`, `already_member`, `member_cap`, `preview` and `unavailable` through `Object.hasOwn(VENUE_REFUSAL_TEXT, value)`; `OrganisationInvitation` takes the answer as `notice` and shows it above the accept form; the invitation page reads `searchParams` only in its venue branch and only through that function (P14). `switched_off`, `not_found` and `not_allowed` are left out because the component's own states show those cases (sections 3.1, 7.1, 7.3) | `invitationNotice` in `src/lib/venue-console/result.ts`; `src/components/app/venue/organisation-invitation.tsx`; the venue branch of `src/app/invite/[token]/page.tsx` |
| D62 | In review the one-plan page passes the fixture's invented handover as `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}`, the one review-only prop a page passes beyond the loading branch, so the reveal island can be drawn; `reviewPlanHandover` stays in `review-fixture.ts` and the handover is never part of `ReviewConsole` or `OpenedVenuePage`, which keeps a key named `code` off the general page result (sections 7.1, 7.5) | `reviewPlanHandover` in `src/lib/venue-console/review-fixture.ts`; `src/app/app/venue/plans/[planId]/page.tsx` |

### 13.2 Open founder questions

The open founder questions are the union of two lists that differ: ADR-009's questions 2 to 9 (Studio `docs/architecture/ADR-009-venue-console.md:147-155`) and the HQ decision record's eight (Studio `content/hq/decisions/venue-console-2026-12-02.md:105-119`; both cited by the review and not re-read). They map as follows: HQ 1 is ADR 7 to 9; HQ 4 is ADR 3; HQ 5 is F11; HQ 6 is ADR 2; HQ 7 is ADR 5. HQ 2, HQ 3 and HQ 8 are not in ADR-009 and have rows of their own below. Every question runs on the delegated default named. Only F21 is answered, by the founder in chat on 3 December 2026, in his words in its row; none of the others is presented as answered. WP-RECORDS asks the Studio owner to add the questions this design raised to both lists, as a draft.

| # | Question | Recommendation | Default running now |
|---|---|---|---|
| 2 (HQ 6) | Does each venue need approval before it can give? | No separate step. Provisioning in HQ already is a deliberate act by Signal, and no self sign-up exists | D4 |
| HQ 2 | How many staff seats does a venue get? | No seat limit in v1. The 50-member and 20-open-invitation numbers are abuse guards, far above a plausible venue team | D12; no seat limit |
| HQ 3 | Card or invoice; a free first month; Founding 25 | Settle it in HQ and a later billing package. The console needs only the standing and the eligibility kind HQ already sends | Not built. HQ sets the standing and passes `standard`, `founding` or `pilot` through unchanged |
| 3 (HQ 4) | What may a venue do while payment is due, and after cancelling? Can unstarted plans still be started after a venue cancels? And does the eligibility window follow the paid month (ADR-009, "follows the paid period")? | Keep giving while payment is due; on cancel, stop new plans and stop handing out codes (resend and reveal) but allow withdrawal; let every plan a couple already holds stay redeemable, since the couple did nothing wrong; set the window to the allowance year, not the paid month, so a late payment does not silently stop giving | D5, D6, D7 |
| 4 | Is the term opened so the venue's wedding date protects the couple? (ADR-009 section 5, not approved) | Keep 548 days from the start for launch. A wedding-date term needs a protocol change in Studio and the App together; decide it with evidence from real venues | D20 |
| 5 (HQ 7) | How long is a typed address kept? | 30 days after the plan starts or is withdrawn, with a scheduled removal in place before any real venue sends by email | D9 |
| 6 | Withhold a total when what is left over is under three? | Leave it unbuilt for v1. Owners and coordinators already see every line, so it protects nothing from them; revisit if viewers or any cross-venue figure appear. The Home shelf rests on the same reasoning (D36), so the two are decided together | D16, D36 |
| 7 (HQ 1) | When does the year of 80 start? | The joined day, renewing on its anniversary | D1 |
| 8 (HQ 1) | Does a plan withdrawn before it starts go back into the 80? | Yes | D2 |
| 9 (HQ 1) | What happens at the 81st plan? | Refuse with the number left and a way to ask; HQ raises the number; no price in the App | D3 |
| HQ 8 | Is the shared timeline in production on 1 March? | Not on 1 March. Build it only with a couple consent model, reviewed first | Not built, so off for 1 March; the field stays null and nothing is wired |
| F10 | May real venues ever see use marks (days or weeks when three or more of their couples used Signal)? | Not at launch. Only after a couple-facing notice and a way to opt out exist and have been reviewed | D14 |
| F11 (HQ 5) | Whom does the couple's email appear to come from? | Signal Studio, from a Signal-owned address, with the venue named in the subject and the opening line. A venue name as the sender, from a Signal domain, reads as impersonation to mail filters and to couples, and the venue has not approved it. Applying either answer needs a pinned edit to `src/server/email.ts` so the console's mailer can pass a `from` | D22; couple email is held anyway (D34) |
| F12 | Retired. The brief already rules that codes never reach analytics or any URL but the redeem link, so this is built, not asked: D37 and decision 38 (since the closure review, the handoff runs before Clerk, so a Clerk handshake URL never carries a code either) | | |
| F13 | How long is a plan's label kept? | For as long as the venue is a customer, removed with the venue, and the Give form asks for a first-name-style label | Kept with the plan (risk 13) |
| F14 | May HQ end a started plan from the App? | No. A started plan belongs to the couple | Not built |
| F15 | For a venue that has a console, does HQ still give plans through the signed issuance route? | No. Once a venue has a console, HQ gives that venue's plans only through it, so the venue's list, allowance and HQ's counts agree (risk 6) | Both routes work; HQ's issuance counts exclude console plans |
| F16 | May the client JavaScript ceiling be raised for the console? | No raise up front. Plain forms are the default and reveal the one island (D41); measure on CI on the first build with the pages and screens, and raise only against a measured need. This question is the only route to a raise: the repository disagrees on who may raise it (`.github/workflows/verify.yml:98` against the note in `contracts/venue-surface-performance-budgets.v1.json`), so this design names one authority | The current ceiling (risk 1) |
| F17 | When may 0048 reach `main`, and who applies it to production? | Only as part of the 21 January 2027 release gate, following `DEPLOY.md` section 4: a migration-only candidate reviewed at its exact SHA, production authority recorded, a fresh verified backup, the founder applying it (production data and backup custody are founder gates), then received on `main` and read back. Until then the console stays on its task and integration branches | Off `main` (decision 21); not applied anywhere but local isolated databases |
| F18 | On what lawful basis may Signal write to a couple at an address a venue typed, carrying a bearer link and code? | Decide it before any couple is written to, with Studio's GDPR role map row 3 (`E03.01`, line 315) and its section 12 question 2 (line 1120), both unresolved (cited by the review, not re-read). Until then, venues hand codes over themselves. Founder, 3 December 2026, asked "Until you settle the legal basis, should couples get their plans by link only?": "Yes, link only for now". Still open | D34: couple email built and switched off; `email_unavailable` everywhere; link only for now (founder, 3 December 2026) |
| F19 | When a couple starts and then erases their account before the venue's console next loads, what may the venue see? (a) Started with no start day and no "started" entry, a combination only erasure produces, so it tells the venue the couple's grant was erased; or (b) an ordinary start on the day the console first saw it | (b). The cost: the shown day can be later than the real start, and `runsUntil` can name a day past a term that no longer exists. Plans erased after the console saw the start already read as started today | D35 runs (b); choosing (a) changes one line in the view builder and the entry write |
| F20 | What do venues read about their standing (pilot, payment due, cancelled), about more plans, and in the give result? | Neutral words that promise nothing: no payment process, no reply, no price or rate, no sender line. "You asked on <day>." for more plans | `VENUE_SCREEN_TEXT` and `VENUE_REFUSAL_TEXT` in `result.ts`, held to the bans in `result.test.ts` and `copy.test.ts`; the lab lines in the WP-SCREENS table are not ported |
| F21 | **Answered, 3 December 2026.** The founder decided "80 plans a year, more can be bought at a reduced rate" in chat on 2 December 2026, and that decision is not in question. Studio's commercial terms record (D-020: every booked couple, unlimited, notify and never block) said otherwise. Does the founder confirm that his 80 a year supersedes D-020, and will he own the amending record (the terms and `venue-edition.ts`)? His answer (chat, 3 December 2026), asked "Does your 80 plans a year replace Studio's 'every booked couple, unlimited' terms?": "Yes, 80 replaces it" | Recorded as he answered. The amending record is drafted for his review on the Studio draft branch `feat/venue-allowance-terms` (at `b8306482`). Release precondition, beside F17: that record reviewed by him and merged in Studio. ADR-009's release gate should name it | D33: 80 shown and enforced on isolated test data only until that record is merged (risk 18) |
| F22 | May staff invitation email be switched on, by setting `VENUE_STAFF_EMAIL_ENABLED=true` in a deployment, after checking that Resend's click tracking is off for the sending domain? (A founder step beside F18: real email and an account setting.) | Check click tracking first, because it would rewrite `/invite` links, and later `/redeem` links, into tracking URLs; then set the switch on a hosted test environment before production | D49: the switch is unset everywhere; staff invitations answer `email_unavailable` and HQ's owner invitations read `unsent` |
| F23 | The daily entitlement sweep copies every comp grant, a started console plan's included, into the shared entitlements database with `sourceRef` `comp:<CODE>`, and HQ's entitlements screen shows it. May a spent venue code stay there? | Replace the code in `sourceRef` with a non-bearer reference (the licence code id or a fingerprint) in a follow-up outside the console, and decide what HQ's screen shows; even spent, it is a code held in a second database and shown on a screen, which the brief's custody rule does not foresee | Unchanged; only the sweep's failure line is cut to the error's name (D51) |
| F24 | Does Clerk's sign-up configuration admit invited venue staff? `src/lib/access-allowlist.ts:4-8` records that sign-up is Restricted, and no code creates Clerk invitations or allowlist entries | Confirm in the Clerk dashboard (no code) before any real owner is invited; a release precondition | Not verified; no code change |
| F25 | May a signed-in walk of the console run on a hosted test environment with invented data (Clerk test keys and a hosted database), before release? | Yes, once per release candidate: invitation sign-up and acceptance by venue-only staff, and one acceptance while signed in with another address, which reads the `wrong_address` sentence (D61); a signed-out redeem and a signed-in one with a lapsed session, each hop checked for the code (the address bar, every redirect's Location and the Clerk handshake, if any); every action's redirect; and part (c) of the experience review (a double press on withdraw and send, the lost-answer walk on Give, and a refused give that comes back bound to the same key, section 7.3); a release precondition | Not run; the seams are proved by P15, P24, `redeem-handoff.test.ts` and `open-page.test.ts` (D54) |
| F26 | Will the founder provision `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments once WP-HQ is built? | Yes, after WP-HQ's golden-vector test passes; a release precondition beside F17 and F21 | Not provisioned; the directory route answers 503 while `VENUE_DIRECTORY_ENABLED` is unset (D53) |

None of these is answered by building. A later answer lands in the place named in 13.1, and a change to a policy constant changes a test that pins it (section 9.2). Nothing past a question is built beyond its stated default: couple email stays held (F18), staff email stays held (F22), the screens build only to the founder's Ink lock (`c44f4918`, `visual/SPEC.md`) once their other start conditions hold, and no real venue sees the console before F17, F22, F24, F25 and F26 are done, the amending record of Studio's commercial terms is reviewed by the founder and merged (F21), and WP-HQ is built (the release order in section 11).

---

## 14. Changes after the adversarial review and the completeness critic

Six lenses (privacy, correctness, release, gates, concurrency, buildability) checked the first full design, and a skeptic tried to refute each finding. 58 findings survived: 36 confirmed and 22 partly confirmed. Each was checked once more against the App at `feat-venue-console` before its change was made, and the skeptic's corrected fix was used wherever it differed from the finder's. One refuted finding is listed at the end. Every change is a delegated decision or an open founder question, never a founder approval. `BUILD-PLAN.md` was corrected to match in the same pass.

Probes for this amendment, under `attack-probes/amend/`, re-run on the final text on 3 December 2026 against the App's installed `@libsql/client`: `apply-amended-sql.mjs` (section 2.1 applies as 20 chunks; fifteen indexes; 16, 5, 11, 20 and 10 columns; a second `plan_withdrawn` for one plan is refused), `checks.mjs` (the slug, label, payload and window CHECK results quoted in 12.1), `hint-plan.mjs` (the `CROSS JOIN` hint keeps `comp_codes` outer before and after `ANALYZE`; the `INNER JOIN` form starts from `organisation_plans` before `ANALYZE`). The stage commands named in section 9 were read from `scripts/app-test-stages.json` (`:130`, `:197`, `:215-217`) and `package.json:59` in this pass.

### 14.1 One line per finding

**Privacy**
- **privacy-1** (blocker). Taken as the skeptic corrected it: built under the brief's rule, not asked. Decision 38 (the cookie handoff through `src/proxy.ts` and the new `src/app/redeem/continue/route.ts`; `/redeem` and `/invite` in `ANALYTICS_EXCLUDED_ROOTS`; no-referrer headers), decision 28 corrected (`beforeSendTransaction` and `beforeSendSpan` on all three inits; narrowed in 14.4, gap 1, to both on Node and edge and `beforeSendTransaction` only in the browser), D37, F12 retired. Sections 3.6, 9.5, 11.1, 11.2 (six more pins), WP-PROOFS; risk 11 rewritten.
- **privacy-2**. Taken as corrected: every nested object in 6.2 has its own exported key list, with `VENUE_VIEW_SHAPES` and `assertExactShape` in `view-model.ts` (3.1, 6.1, 6.2); `view-model.test.ts` and `payload-allowlist.test.ts` check every depth (9.1, 9.2); WP-RULES exports.
- **privacy-3**. Taken as corrected: the record pages by an `oe_` id (`older`), never an integer time; it reads one entry more than a page to know if another exists, and a malformed `before` reads the first page (6.2 `VenueRecordPage`, 6.6, `read.test.ts`, P14, WP-READS `loadRecord`).
- **privacy-4**. Merged with gates-1, the same defect. Taken: F18 in 13.2 and D34; couple email is built and held by `PLAN_EMAIL_ALLOWED = false` and `createPlanMailer` (decision 39, 3.1, 3.2, 7.3, risk 10, 12.3).
- **privacy-5**. Taken, renumbered F19 and D35 (the finding's F18 and D34 were already used). Running default (b): an erased start reads as an ordinary start on the day the console first saw it (5.6, 6.3, 6.4, `erasure.test.ts`, rehearsal step 17, 13.1, 13.2).
- **privacy-6**. Taken: the label and payload CHECKs use `upper(...) NOT GLOB` (2.1, 2.3). SQLite's `upper()` folds ASCII only, so the policy check folds compatibility forms first and `policy.test.ts` has the ligature case (3.1, 9.2). Probe `checks.mjs`.
- **privacy-7**. Taken as corrected: both mailers are unconfigured while `RESEND_BCC_DEV` is set (3.2 `mailer.ts`, decision 39); new `mailer.test.ts` (9.5, WP-BASE); risk 10.
- **privacy-8**. Taken as corrected: `/app/venue` stays measured (D38), and nothing that identifies a couple reaches a URL or a title: rule 4 in 7.3, constant `metadata`, P14 and P21 extended (9.1).

**Correctness**
- **correctness-1**. Taken: the payload CHECK adds `json_type(payload)='object'` and `length(payload) <= 69` (2.1, 2.3, the `event-checks` proof in 2.4, 9.4). Probe: a bare 64-hex string (66 characters) refused, a 69-character object accepted, 70 refused.
- **correctness-2**. Taken as corrected: `started_on` stays the UTC day of the start and the column is unchanged; the lost rules (`daysToStart`, the closed use day) are restored in policy (decision 4, 3.1, 6.3, D19).
- **correctness-3**. Taken: the reconcile hint is one complete statement, `CROSS JOIN` with `ORDER BY p.created_at, p.id LIMIT 25` (5.6 step 1). Probe `hint-plan.mjs`.
- **correctness-4**. Taken, option (a): the foreign-keys note in 2.1 is rewritten (a backstop only, off in a test database only until its first interactive transaction); rehearsal database B runs WAL and asserts `PRAGMA foreign_keys = OFF` before every step (section 10).
- **correctness-5**. Taken: `countStatements` also wraps the transaction's client, and a self-check fails when a known transaction counts zero (3.2, 9.1, WP-BASE).
- **correctness-6**. Merged with concurrency-3: 281 statements for a 25-plan give, about 283 with `BEGIN` and `COMMIT`, ceiling test 285 (5.1, 9.1, WP-PLANS).
- **correctness-7**. Taken: `parseDirectoryCommand` bounds the window as the issuance protocol does, and the CHECK adds `typeof(...)='integer'` and the upper bound (2.1, 2.3, 3.4, `protocol.test.ts`). Probe: a fraction, an over-range end and a zero revision refused. Integer affinity still turns the text `'1'` into 1 in SQL; the parser refuses text before SQL.
- **correctness-8**. Taken: the slug CHECK refuses leading, trailing and doubled hyphens (2.1, 2.3, 9.4). Probe.
- **correctness-9**. Taken: the `org-` token shape joins `CREDENTIAL_SHAPE` with no leading boundary (3.6, decisions 11 and 28, 9.5). The residual is named in risk 11: the sign-in page URL still holds the token; Sentry scrubs it; a cookie handoff for invitations is a follow-up.
- **correctness-10**. Taken: the start instant is milliseconds everywhere (`startedAtMs` in `readCanonicalState`, `startedOnFromInstant(startedAtMs)`; 3.1, 3.2, 5.6, WP-RULES, WP-PLANS).

**Release**
- **release-1**. Taken as corrected: rollback is forward only (switch the console off, keep the tables), and the receipt copies that text (2.6, 2.4).
- **release-2**. Taken: the 0048 ledger entry carries an explicit `continuousProofIds`, after 0017 and 0024; shape proofs run at first apply only (2.4, 2.5, 9.4 status cases, WP-DB).
- **release-3**. Taken as corrected: a "Release order" paragraph points to `DEPLOY.md` section 4 rather than copying it (2.5, section 11, WP-DB, the plan's order section). F17 now includes the founder applying 0048.
- **release-4**. Taken as corrected, in full: with the console's writes closed, the directory still provisions and `invite_owner` still writes, but sends no email (`unsent`), and acceptance answers `switched_off` (D40, 5.13, 7.4, `store.test.ts`, rehearsal steps 1 and 19).
- **release-5**. Taken as corrected: `OrganisationInvitation` checks the switch before review mode (7.1, P22); hosted review previews keep the console off unless it is set (risk 4).
- **release-6**. Taken as corrected: with no explicit setting the console is on only outside production builds, with no `TASKS_AUTH_TOKEN` and a local or absent `TASKS_DATABASE_URL` (decision 9, 3.1, 7.4, D39, `flags.test.ts`).
- **release-7**. Taken as corrected: an "If 0048 is taken" paragraph in 2.5 states the renumber rule; the migration test reads its number from the id (9.4); WP-RECORDS records the claim in the Delivery issue.

**Gates**
- **gates-1** (blocker). Taken: F18 (lawful basis for couple email) in 13.2 with a recommendation and a running default; the email path is built and held (D34, decision 39) and nothing is built past it.
- **gates-2** (blocker). Taken as corrected: the `standing_closed` sentence promises nothing about unstarted plans; for a cancelled venue resend and reveal answer `standing_closed` and withdraw stays (`standingPermits`, 3.1, 5.3, 5.4, 5.14, decisions 7 and 27, 12.3 row 3, HQ question 4). "Plans already given still work" is removed from `issuing_unavailable` too.
- **gates-3**. Taken, renumbered F20 (the finding's F18 was used): `VENUE_SCREEN_TEXT` in `result.ts`, `copy.test.ts`, and the "Do not port from the lab" table in WP-SCREENS (3.1, 9.2, 11.3, 13.2).
- **gates-4**. Taken: the founder questions are the union of ADR-009's list and the HQ record's, mapped in 13.2; HQ questions 2, 3 and 8 added (12.3, 13.2).
- **gates-5**. Taken in its minimal form: decision 37 governs; the preview shows To and Subject only, with no sender line (decision 37, risk 16, D22, the WP-SCREENS table). The pinned `email.ts` edit was not taken, because couple email is held (D34); F11 (HQ question 5) records that a sender change needs that pinned edit.
- **gates-7**. Taken: new package WP-RECORDS commits this design, the plan and `decisions.md` into the App before any code (section 11, 11.1, 11.3, the 13 preamble).
- **gates-8**. Taken: D5, D12, D16 (denominator under five, numerator under three), D19, D22, D30 and D33 corrected; D36 added for the unsuppressed shelf, renumbered from the finding's D34 (13.1).
- **gates-9**. Taken with concurrency-1: the `unavailable` sentence no longer says nothing was changed, a post-commit send failure reads as not sent yet (D42), and an unknown outcome answers `unconfirmed` (5.1, 5.3, 5.14).
- **gates-10**. Taken: the receipt's `authorizedBy` names the founder's build brief as the authority and ADR-009 as context; it states production is not authorised (2.4).
- **gates-11**. Taken as corrected, and not attached to F17: decision 6 names the conflict with the commercial terms; F21, risk 18 and the ADR-009 release-gate ask in WP-RECORDS (1.2, 12.2, 12.3, 13.2).

**Concurrency**
- **concurrency-1**. Taken as corrected: `givePlans` never throws after its transaction commits; each send runs in its own catch and a refused line reads as not sent yet, derived from its send state (5.1, 5.2, D42, 9.1, WP-PLANS).
- **concurrency-2**. Taken as corrected: an HQ owner invitation accepted by a current member of that venue promotes them (`promoteToOwnerFromHq`), and `invite_owner` replaces a live owner invitation (3.2, 5.9, 5.13, `invitations.test.ts`, `store.test.ts`, rehearsal step 17, risk 8).
- **concurrency-3**. Merged with correctness-6. Also risk 19: a 25-plan give holds the write lock for about 283 round trips (estimated 775 ms against a 5 s busy timeout on a hosted database; measured only with the founder's go-ahead, because it needs a hosted database).
- **concurrency-4**. Taken as corrected: the hourly send count includes live claims, read inside the claim transaction (3.1 `recentSends`, 5.1, 5.3, `send.test.ts`).
- **concurrency-5**. Taken: reconcile writes `plan_withdrawn` only when one row changed, and the partial unique index `organisation_events_withdrawn_unique` backs it (2.1, 5.6 step 4, 9.4). Probe: a second `plan_withdrawn` refused.
- **concurrency-6**. Taken as corrected: `acceptInvitation` takes `clerkId` and reads the account-deletion fence inside its transaction (3.2, 5.9, `invitations.test.ts`).
- **concurrency-7**. Taken as corrected: a repeated accept by someone already a member of that venue finishes with `{ next }` and no write (5.9, `invitations.test.ts`).
- **concurrency-8**. Taken as corrected: reveal's state check, code read and entry run in one immediate transaction (5.4, `handover.test.ts`).
- **concurrency-9**. Taken: correcting an address is refused while a send claim is live, clears the claim in the same statement, and a send's settle matches `recipient_email` (5.3, 5.12, `send.test.ts`, `plan-edits.test.ts`).
- **concurrency-10**. Taken as corrected: invitations get a send claim (`send_claimed_at`, eleven columns) and de-duplicate on it; additive, because 0048 creates the table (2.1, 2.3, 2.4, 5.7, 5.13, `invitations.test.ts`).
- **concurrency-11**. Taken as corrected: `consoleFixture` always runs WAL and asserts it, and `secondConnection` serves every concurrent case (3.2, WP-BASE); risk 20 covers the development database's lock.

**Buildability**
- **buildability-1** (blocker). Taken: the founder's recorded look lock is a start condition for WP-SCREENS; `lock.md:112` and `:215` (read in this session) say the look is reopened (section 11, its order table, WP-SCREENS). Superseded on 3 December 2026: the founder locked the look to Ink, recorded by `c44f4918` (section 14.7).
- **buildability-2**. Taken with one deviation. WP-ROUTES is split into WP-ACTIONS (before the lock) and WP-PAGES (after); WP-INTEGRATE into WP-REGISTER (server, before the lock) and WP-UI-INTEGRATE (after). The skeptic gave `registration.test.ts` to WP-REGISTER; it goes to WP-UI-INTEGRATE with `structure.test.ts` and `copy.test.ts`, because P14 and P21 need the pages, a pin may not pass on nothing, and `registration.test.ts` would fail while `structure.test.ts` is unnamed (9.6 items 1 and 5, 11.1, 11.3). Superseded in part by 14.4, gap 0: that file is now two, and `structure-server.test.ts` is registered by WP-REGISTER.
- **buildability-3**. Taken: after each pin refresh, the evidence step (CI capture, the committed record, the 18 receipts relinked through `experience:review --attestation`), done by WP-REGISTER and then WP-UI-INTEGRATE; WP-REGISTER owns the capture allowlist (11.1, 11.2).
- **buildability-4**. Taken: WP-STAFF runs the collaborator test with stage 23's exact command, and its new cases import nothing that needs the hook (9.5, 9.6, WP-STAFF).
- **buildability-5**. Taken as corrected: P7 guards table imports and table names after `FROM`, `JOIN`, `INTO` and `UPDATE`, not words; `test-support.ts` is exempt from P7 and P10; every pin is a subtest named by id and half (9.1).
- **buildability-6**. Taken: `test:venue-console:browser` and its `design-quality.yml` step, owned by WP-UI-INTEGRATE (9.6 item 5, 11.1).
- **buildability-7**. Taken: the Windows acceptance rule (9, 9.6), and WP-BASE's interim `test:venue-console-packages` runner gives each package a Linux CI run at its own head (9.6 item 0). Narrowed in 14.4 (the closure review, D58): WP-DB and WP-RULES close on WP-BASE's first green run, and the screen packages' `copy.test.ts` and `structure-ui.test.ts` pins first run at WP-UI-INTEGRATE's head.
- **buildability-8**. Taken: plain forms are the one default (D41), reveal the one island, and F16 the only route to a raise, with the `verify.yml:98` conflict named (7.3, risk 1, 13.2). In this pass the action signatures in 7.3, 5.x and WP-ACTIONS were rewritten to match (bound arguments plus `FormData`, `Promise<never>`, `redirectWithResult`, ten `done` kinds, nine since 14.4, gap 4), P14 and P15 updated, and the budget measured in WP-PAGES, the first build that holds the screens; the first amendment had left the island signatures in place.
- **buildability-9**. Taken: `registration.test.ts` accepts a `node <path>.mjs` runner that names the test literally (9.1, 9.6 item 3).
- **buildability-10**. Taken: the id is `tasks.page.app-venue-plans-by-plan-id`, with a full registry template and the archetypes (7.1, WP-UI-INTEGRATE).
- **buildability-11**. Taken as corrected: `test:venue-rehearsal` runs against a detached Studio checkout at the CI-pinned ref, or the `verify.yml:70-73` step is cited (section 10, WP-ERASE).
- **buildability-12**. Taken: lint and typecheck in every TypeScript package, `tenant-scope.test.mjs` with its waivers, and each package's pin pattern (11.3).

**Refuted, not taken**
- **gates-6**. Declined. The skeptic refuted it with its own probe (`attack-probes/gates/skeptic-gates-6-rebuild.mjs`, not re-run here): a rebuild through `client.migrate` keeps the child foreign keys (the 0036 precedent), the additive rule binds 0048 only, and the value-set CHECKs freeze nothing the shipped protocol has not already fixed.

### 14.2 Conflicts between findings, and the choice

- privacy-4 and gates-1 are one defect: F18 and D34.
- correctness-6 and concurrency-3 both counted 11 statements per plan plus 5 per request (280, or about 282 with `BEGIN` and `COMMIT`). This design counts 6 per request, because the hourly send count is read in the give transaction (concurrency-4): 281, about 283 with them (5.1).
- gates-9 and concurrency-1 both rewrite the post-commit path: concurrency-1's mechanism with gates-9's sentences.
- gates-5 and D34: the minimal form, because a held email needs no sender change now.
- privacy-1 and privacy-8 do not conflict: the couple's arrival pages leave analytics, the signed-in staff pages stay measured with nothing identifying in the URL or title.
- buildability-8 against the first islands default: plain forms, with F16 the only authority for a raise.
- buildability-2 against the ordering of the pins: `registration.test.ts` moves to WP-UI-INTEGRATE (above).

Renumbered from the findings' proposals, because the numbers were taken: gates-3's F18 is F20; privacy-5's F18 and D34 are F19 and D35; gates-11's F18 is F21; gates-8's D34 is D36; privacy-8's delegated decision is D38; privacy-1's retirement of F12 is D37.

### 14.3 What this amendment did not check

Studio's ADR-009 and HQ record line numbers (cited by the review; WP-RECORDS re-reads them); the lab's `master.html` lines in the WP-SCREENS table; the 18 materiality receipts and `attest-playwright.mjs`; any hosted timing or Turso behaviour (risk 19); the E03.01 lines behind F18; the skeptic probe `skeptic-c4-reoff.mjs` (cited, not re-run); `venue-edition.ts`; the redeem-flow Sentry internals the review cited; the Next.js server action and `redirect` guide in `node_modules/next/dist/docs/` (WP-ACTIONS reads it first). Studio's commercial terms were read for F21. No typecheck, test suite, build, server or browser was run, by rule.

### 14.4 Changes after the completeness critic

On 3 December 2026 a completeness critic read this design and `BUILD-PLAN.md` against the App and found fifteen gaps (`critic-gaps.json` in the proof folder); eight blocked the build. Each was checked against the App at `86971d49` before its change was made. Every change is a delegated decision (D43 to D56) or an open founder question (F21 reworded, F22 to F26), never a founder approval. `BUILD-PLAN.md` was corrected to match in the same pass. The list below records what changed; the earlier drafts are not committed (D59).

- **Gap 0** (blocker: the server pins left CI at WP-REGISTER). Taken. The pins are two files: `structure-server.test.ts` (P1 to P13, P15 to P20; P24 joined it after the closure review), named in `test:venue-console` by WP-REGISTER, and `structure-ui.test.ts` (P14, P21, P22, P23), named by WP-UI-INTEGRATE. D43; I12 row in 1.1; 3.2; 9.1; 9.6 items 0, 1 and 5; 11.1; 11.3 (WP-BASE, every package's pin command, WP-REGISTER, WP-UI-INTEGRATE).
- **Gap 1** (blocker: the browser cannot take `beforeSendSpan` without the scrubber in every bundle). Taken. The browser init sets `beforeSendTransaction` only, async with the lazy import; the Node and edge inits set both hooks; the 9.5 case is split to match; WP-PROOFS' done-when runs `build` and `perf:budgets`. Standalone browser spans are named in risk 11. D44; I2 row; decision 28; 3.6; 9.5; 11.3 WP-PROOFS; risks 1 and 11; D30.
- **Gap 2** (blocker: the proxy handoff had no seam a test could reach). Taken; the placement below was replaced after the closure review, because a Clerk handshake carries the code before a handler placed after `auth()` runs: the handoff now runs in `proxy()` before Clerk, with `redeemContinueAnswer` after `auth()` (decision 38, D45, and the closure review block at the end of this section). As first taken: the pure helper `redeemHandoff(pathname, signedIn)` in `src/lib/redeem-handoff.ts`, called by `productionProxy` after `auth()` and before `isPublicRoute`; it answers null for `/redeem/continue`, so a signed-out visit there neither sets nor overwrites the cookie. The continue route reads the `Cookie` header and is tested by calling `GET`. It does not narrow to today's code shape, because redemption accepts older codes (`comp-code.ts:79-84`). The rendered signed-out check is dropped from WP-PROOFS: a local server has no signed-out state without Clerk keys. D45; decision 38; 3.6; 9.5; 11.1; 11.3 WP-PROOFS; D37.
- **Gap 3** (blocker: three review addresses rendered the wrong state). Taken. Payment due, cancelled and pilot use the owner persona; a `pilot` state; the resting state's email follows `PLAN_EMAIL_ALLOWED`, and an `email-held` state draws the held look; `review-fixture.test.ts` asserts each shown standing; `REVIEW_ADDRESSES` lists twenty-seven addresses, the owner's Account under each standing among them. D46; 1.3; decision 33; 7.5; 9.2; 11.3 WP-RULES.
- **Gap 4** (blocker: the given screen existed only in review). Taken, as the live given page `/app/venue/given/<request key>`, which `loadGiven` reads for the server-resolved venue, so another venue's key is not found. One plan and a batch both land there; the review `given` state renders the same page from the fixture; `reviewGiven` is gone; `done=given` is gone (nine `done` kinds). D47; 1.2 decision 33; 3.2 `read.ts`; 4.2; 5.1; 7.1; 7.3; 7.5; 9.1 (`tenant-isolation`, `read.test.ts`, `open-page.test.ts`, P14, P15); 9.2; 11.1 (twelve registry entries); 11.2; 11.3 WP-READS, WP-ACTIONS, WP-PAGES, WP-SCREENS (`VenueGiven`), WP-UI-INTEGRATE.
- **Gap 5** (blocker: a retry after a refusal carried a new key). Taken. A refused give returns to `/app/venue/give?refused=<reason>&key=<the same key>`, the form binds that key again, and Give with a spent key moves to its given page; P14 allows `key` on Give only. Give shows "That may not have gone through. Check Plans before you give again." for `refused=unavailable` (`give_unavailable`). An experience review of the plain-form default (typed rows lost on a refusal, double presses, no pending state) runs before WP-SCREENS and is a start condition of it. D48; 3.1; 5.14; 7.1; 7.3 (rule 1, rule 4, the default); 9.1; 11.3 WP-RULES, WP-ACTIONS, WP-SCREENS.
- **Gap 6** (blocker: staff email was real wherever the provider key is set). Taken. `createVenueMailer` also requires `VENUE_STAFF_EMAIL_ENABLED === "true"`, unset everywhere, with a `mailer.test.ts` case and a real-factory assertion in the rehearsal and `invitations.test.ts`; setting it, after checking Resend's click tracking, is founder step F22, beside F18. D49; decisions 9 and 39; 3.2; 7.4; 9.5; 10; 11.1 (`.env.example`); 11.3 WP-BASE, WP-STAFF, WP-REGISTER; risk 10; 12.3; 13.2.
- **Gap 7** (blocker: page-level not found rested on a manual run). Taken. `resolveVenuePage` and `venueEntryVisible` in `src/server/venue-console/open-page.ts` take the gate, review mode, the database and the scope as arguments; `open-page.test.ts` has one case per cause (off, no venue, each role and place, malformed id, another venue's id or key), every review address, the spent-key move, and the entry hidden when the gate is off; `openVenuePage` and `canShowVenue` only wire them, and P23 pins the second (P24, added after the closure review, pins the first and `withVenueWrite`). D50; 3.2 (and the `createPlanMailer` importer row corrected: `_lib/open.ts`, not `read.ts`); 3.5; 7.1; 7.4; 7.5; 9.1; 11.1; 11.3 WP-ACTIONS, WP-PAGES.
- **Gap 8** (a path outside the console logs codes). Taken. The entitlement sweep's failure line logs the error's name only, with a source case in `log-custody.test.ts`; its pin (`critical-fixtures.json:3488`) is refreshed by WP-REGISTER (twenty server pins, twenty-eight in all). Founder question F23 for the spent code in the shared database and on HQ's screen; the platform's request logs of `/redeem/<code>`, now twice on a signed-out visit (on every handed-off visit after the closure review), are named in risk 11. D51; I2 row; 3.6; 9.1; 9.5; 11.1; 11.2; 11.3 WP-PROOFS, WP-REGISTER; risk 3; 12.3; 13.2.
- **Gap 9** (HQ's side was built by no package). Taken. WP-HQ in Studio: the signed caller, the HQ screen and a golden-vector test over a byte-identical copy of the App's new `golden-vector.json`; the secret and key epoch in both deployments are founder step F26, a release precondition beside F17 and F21. D53; 9.3; 11 (intro, order, release order); 11.1; 11.3 WP-DIR, WP-HQ; risk 22; 13.2.
- **Gap 10** (Clerk's sign-up mode). Taken as founder question F24 and a release precondition; dashboard only, no code. Risk 22; 12.3; 13.2; release order in 11.
- **Gap 11** (no signed-in walk). Taken. P15 also requires `getCurrentUser()` before `acceptInvitation` in `acceptVenueInvitationAction`; a signed-in walk on a hosted test environment with invented data, Clerk test keys and a hosted database is founder-gated release step F25. D54; 9.1 P15; 10; 11 release order; 11.3 WP-ACTIONS; risk 21; 13.2.
- **Gap 12** (two copy rules had no test). Taken. `/licen[cs]e/i` and `/GDPR|complian/i` join the shared ban list held by `result.test.ts`, `copy.test.ts`, `plan-email.test.ts` and the invitation email case of `invitations.test.ts`. D52; 3.1; 9.1; 9.2; 11.3 WP-RULES, WP-PLANS, WP-STAFF, WP-SCREENS.
- **Gap 13** (small repairs). (a) BUILD-PLAN's WP-DB line now says a 66-character bare string and an array are refused by the object rule, 70 and 71 characters by the length, and 67 and 69 are accepted, as 9.4 says. (b) `already_invited` and `rate_limited` hold no time; the 7.3 sentence on `retryAt` and the 5.14 note say what each placeholder is recomputed from (D52). (c) The database-A fallback is deleted: CI's January migration rehearsal already runs `runMigrations` on a file-backed client (`verify-january-rehearsal-worker.mjs:8-10`, `verify.yml:42-43`) (D55; section 10; 12.2 not-verified list). (d) WP-BASE records the verify job's duration and moves the console's stages to their own job if the margin under thirty minutes is less than five (D56; 9.6 item 0; 11.1; 11.3 WP-BASE; risk 23).
- **Gap 14** (what the critic did not check). Nothing to build. The account checks it names (hosted environment variables, Clerk, Resend and the platform's settings) are the founder's, and F22, F24 and risk 11 name them.
- **F21 reworded.** The founder decided 80 plans a year, more at a reduced rate, in chat on 2 December 2026. What stays open is that Studio's commercial terms record (D-020) still says otherwise, so the founder confirms that his decision supersedes it and owns the amending record. The running default is unchanged: the allowance is shown and enforced on isolated test data only, and the record is a release precondition. (The founder answered F21 on 3 December 2026, "Yes, 80 replaces it"; section 14.7.) Decision 6; 12.3; 13.2.

What this pass did not check: Studio's file layout for WP-HQ (not read); Resend's click-tracking setting, Clerk's sign-up configuration and the platform's request-log retention (account settings); the verify job's current duration; `@sentry/browser`'s own handling of standalone spans beyond `@sentry/core` 10.51.0; the Next.js `redirect` behaviour inside a server action (WP-ACTIONS reads it first). No typecheck, test suite, build, server or browser was run, by rule.

**Closure review, 3 December 2026.** A closure review read this design and `BUILD-PLAN.md` again after the critic's changes and confirmed fifteen findings. Each change below is a delegated decision (D57 to D60 new; D37, D40, D43, D45 to D50 amended), never a founder approval, and `BUILD-PLAN.md` was corrected to match in the same pass. No founder gate moved: the look was not locked when this was written (the founder locked it to Ink on 3 December 2026, section 14.7), ADR-009 section 5 is not approved, and every hosted walk stays in F25.

- **closure-r1-gap4-5-redirect-helper.** Taken. `givePlansAction` ends in its own non-exported `giveRedirect(requestKey, result)`: success goes to `/app/venue/given/<requestKey>` with no `done` key; a refusal goes to `/app/venue/give?refused=<reason>`, with `&key=` and the encoded key appended only when the key matches the request-key shape, otherwise left out so the Give page mints a new one. The "nothing else reaches the address" rule names this one exception. P15 now reads: every exported action except `revealHandoverAction` and `acceptVenueInvitationAction` ends in `redirectWithResult(`, or for `givePlansAction` only `giveRedirect(`, whose source must contain `/app/venue/given/` and `&key=`. Arguments given to `.bind` are client input (Next encrypts only closed-over variables, `server-actions.md:85`). 3.5; 7.3; 9.1 P15; 11.3 WP-ACTIONS; D47; D48.
- **closure-r1-gap5-review-sequencing.** Taken. The experience review of the plain-form default is three parts: (a) a paper review before WP-SCREENS is claimed, against 5.1, 5.14, 7.3, `REVIEW_ADDRESSES` and the lab's give and batch forms (field order and batch size only), recorded in `decisions.md` or a draft WP-SCREENS pull request, because the fixture runner it once named is created by WP-SCREENS itself; (b) a WP-PAGES done-when walk of `/app/venue/give` on the review dev server; (c) the double press and the lost-answer walk, with a database, in F25 or a local run, never claimed from the review server. 7.3; 11 order table; 11.3 WP-SCREENS, WP-PAGES; F25; D48.
- **closure-r1-gap5-error-boundary-retry.** Taken. Give with no key, more than one, or a wrong-shaped key now answers `moved` to `/app/venue/give?key=<a new key>` after steps 4 and 5, performed with `redirect()`, which replaces the history entry outside an action (`redirect.md:29-31`), so the key is in the address before the form is drawn and a retry after a lost answer opens the same key. Review mode ignores `key` and never moves. The venue `error.tsx` says "That may not have gone through. Check the page before you try again." instead of "Nothing was changed. Try again in a moment.", and P14 holds that. `open-page.test.ts` gains the move, unspent, spent and review cases. 3.2 (`OpenedVenuePage.requestKey`, `PageAnswer`); 7.1 step 6 and the error bullet; 7.3 rule 1; 9.1; D48.
- **closure-r1-gap5-give-unavailable-p14.** Taken. `result.ts` exports `VENUE_DONE_KINDS` and `resultNotice(place, query)`, the one reader of `done` and `refused`: `done` only from the nine kinds, `refused` only through `Object.hasOwn`, `give_unavailable` for Give's `unavailable`, null for anything else, so `?refused=constructor` and `?refused=__proto__` show nothing. Home, Give, One plan, Team and Account take `notice: string | null`; Home replaces the record page in that list because a demoted owner's `role_changed` lands on `/app/venue`, and no action returns to the record. P14 and rule 4 now say pages reach `done` and `refused` only through `resultNotice`. New `result.test.ts` cases. 3.1; 5.14; 7.1; 7.3; 9.1 P14; 9.2; 11.3 WP-RULES, WP-PAGES, WP-SCREENS; D57.
- **closure-r1-gap3-email-lines-resting.** Taken as wording, with the fixture's delivery unchanged: `email-held` is the one state where email actions are offered (the email choice, the preview, resend and correction on `p-07` and `p-09`); plan lines keep their delivery and state in every state, as the lab's `fixture.js` draws them, so the resting list shows `p-09` as `send_failed` and `p-07` with `sendUnconfirmed`, with nothing offered. A `review-fixture.test.ts` case checks `canResend` and `canCorrectAddress`. 7.5; 9.2; D46.
- **closure-r1-gap4-review-given-line-ids.** Taken. The given state's lines are `p-10` (the lab's `justGivenId`) then `p-11`, both resting plans; `review-fixture.test.ts` checks every given line's id is a key of the resting state's details. A line's link opens in the resting state on review, which is not a defect. 7.5; 9.2; 11.3 WP-RULES; D47. (Changed in the second round to `p-10` alone: closure-r2-F4 below.)
- **closure-r1-gap7-open-wiring-unpinned.** Taken as P24 in `structure-server.test.ts`. "P24 open" pins `open.ts`'s `resolveVenuePage(` call to `resolveVenueConsoleGate()`, `isDemoMode()` and `currentVenueScope`, requires `notFound()` and `redirect(`, and refuses `entryVisible`, `VENUE_CONSOLE_ENABLED`, `placesFor` and a second read of review mode or the scope. "P24 write" pins `withVenueWrite`'s `runVenueWrite(` arguments. Twenty-four pins; the server file holds P1 to P13, P15 to P20 and P24; WP-ACTIONS runs `^P24\b`. 3.5; 7.1; 9.1; 9.6; 11.3 WP-BASE, WP-ACTIONS; D43; D50; Gap 0 and Gap 7 above.
- **consistency-r1-A.** Taken. P12 has two halves: "P12 console" still bans `node:crypto` under `src/lib/venue-console/`; "P12 directory" allows it under `src/lib/venue-directory/`, where `protocol.ts` and `service-auth.ts` need it. 3.4; 9.1; 11.3 WP-BASE, WP-DIR.
- **consistency-r1-B.** Taken. P13 now says four directory files never mention the console switch, and `route.ts` reads it exactly once, for `consoleOpen`, never for `enabled` or the 503. The 7.4 row lists the directory route under "Read by" for `consoleOpen` only, and its "off" column says provision and `invite_owner` still write but send nothing and read `unsent`. 3.4; 7.4; 9.1 P13; 11.3 WP-DIR; D40.
- **consistency-r1-C.** Taken. The not-found registry entry leaves out `route` and carries a `trigger`; the error entry keeps route `/app/venue`, because both are surfaceType `error` in one folder and the validator refuses a repeated route key (`validate.mjs:196-198`, `:422`, `:444-447`, read in this pass). 7.1; 11.1; 11.3 WP-UI-INTEGRATE; D60.
- **consistency-r1-D.** Taken. WP-DB and WP-RULES come before the interim stage, so they close on WP-BASE's first green run of it (WP-DB's tenant-scope tests already run in existing stages, `app-test-stages.json:74` and `:113`); the runner also runs the migration test with plain `node --test`, and WP-REGISTER still moves it into `db:contract`. WP-SCREENS' `copy.test.ts` and the `structure-ui.test.ts` pins of WP-SCREENS and WP-PAGES first run on Linux CI at WP-UI-INTEGRATE's head, which its receipt cites. WP-REGISTER's receipt names each package's interim run from WP-BASE onward, and WP-BASE's run plus the existing-stage runs for WP-DB and WP-RULES. 9.6 item 0, item 4 and the Windows rule; 11 intro; 11.3; 14.1 buildability-7; D58.
- **consistency-r1-E.** Taken. The CI workflow contract step is `verify.yml:29-30` (read in this pass), not `:28-29`. 11.1.
- **gates-r1-F1.** Taken. The redeem handoff runs in `proxy()` before Clerk: every document GET for `/redeem/<code>` gets the code cookie and a 303 to `/redeem/continue`, so no Clerk handshake URL carries a code. `redeemContinueAnswer` sends a signed-out `/redeem/continue` to sign up after `auth()`; the continue route clears the cookie, sets a one-minute pass marker and bounces to the redeem link, which passes once. `redeem-handoff.test.ts` gains helper, route, one proxy-level case with invented key-shaped Clerk values, and two source checks. Platform logs now record `/redeem/<code>` twice on every handed-off visit. Decision 38; I2 row; 3.6; 9.5; 11.3 WP-PROOFS; risks 11 and 21; F12; F25; D37; D45; Gap 2 above.
- **gates-r1-F2.** Taken. Both mailers answer `{ accepted: false, timedOut: false }` without calling `send` when unconfigured, and `invite_owner` sends only when `consoleOpen` and `deps.mailer.configured`, otherwise clearing the claim and reading `unsent`. New `mailer.test.ts` and directory `store.test.ts` cases; the rehearsal's step 1 sends `invite_owner` once through the real factory with a spy before switching to the capturing mailer. 3.2; 5.13; 9.3; 9.5; 10 step 1; risk 10; D49.
- **gates-r1-F3.** Taken. The 5.14 rule says "no promise about plans not yet started"; the `standing_closed` sentence stays. The optional extra copy ban was not taken. 5.14.
- **gates-r1-F4.** Taken. WP-RECORDS commits the proof folder as `docs/projects/venue-console/evidence/`, text evidence only, after a public-repository content check; databases and `spike-db-*` are left out, and so are the earlier drafts, which this section no longer cites. `skeptic-c4-reoff.mjs` is cited, not re-run and not committed. Line 5; 10; 11.1; 11.3 WP-RECORDS; 14.4 preamble; D59.

Seen in this pass and not changed: `OrganisationInvitation { token }` cannot show an accept refusal sentence either, because the invitation page passes it no query, so `?refused=<reason>` on `/invite/<token>` is read by nothing. It is left for WP-SCREENS and WP-PAGES to settle inside their own files, or for a later pass. (Settled in the second round, across WP-RULES, WP-SCREENS and WP-PAGES: closure-r2-F9 below.)

What this pass did not check: the Clerk sources the closure review cited for the handshake (`clerkMiddleware.js`, `chunk-MZVAUZ44.mjs`), which were not re-read (the Next guides `server-actions.md:85` and `redirect.md:29-31` were); whether the proof folder passes the content check (WP-RECORDS runs it). No typecheck, test suite, build, server or browser was run, by rule.

**Second closure review, 3 December 2026.** A second closure review read this design and `BUILD-PLAN.md` after the first round and confirmed fourteen findings: nine on closure, four on consistency between the two documents, and one on a gate. Each change below is a delegated decision (D61 and D62 new; D30, D44, D47, D48, D52, D57 and D58 amended), never a founder approval, and `BUILD-PLAN.md` was corrected to match in the same pass. No founder gate moved: the look was not locked when this was written (the founder locked it to Ink on 3 December 2026, section 14.7), ADR-009 section 5 is not approved, the term stays 548 days, and every hosted walk stays in F25. No console file exists at `86971d49` (section 3), so each repair is to the design; a pin repair that lands after WP-BASE has written `structure-server.test.ts` is a separate design-repair commit by WP-BASE's owner (`BUILD-PLAN.md` rule 5).

- **closure-r2-F1.** Taken. P17 could not pass as worded: `recipientEmail` belongs in `view-model.ts`, `review-fixture.ts` and `model.ts`, and the plan screen shows it. P17 is now one negative scan named "P17", with no halves, so it passes before the allowed files exist: no non-test file under `src/server/venue-console/`, nor `src/server/actions/venue-console.ts`, contains `recipientEmail` or `recipient_email` except `issue.ts`, `send.ts`, `read.ts` and `retention.ts` (`test-support.ts` exempt by name); under `src/lib/venue-console/` only `view-model.ts`, `review-fixture.ts` and `model.ts`; screens and pages read it only as a view key and never name `recipient_email`. The four halves are gone from WP-BASE's list, and WP-PLANS, WP-READS and WP-ERASE run `^P17\b`. 9.1 (the console-files paragraph and P17); 11.3 WP-BASE, WP-PLANS, WP-READS, WP-ERASE.
- **closure-r2-F2.** Taken. 7.1 step 6 runs on the Give page only (place `give` and no `target`); the given page passes `target.requestKey`, never reads `query.key` and skips the step; in review only the Give page gets a fresh key, and the given page's `requestKey` is null. New `open-page.test.ts` case: "the given page, whose address has no ?key=, opens with its lines and is not moved"; the role-by-place case opens Give with an unspent key. 3.2 (`OpenedVenuePage.requestKey`, `PageAnswer`); 7.1 steps 2 and 6; 9.1.
- **closure-r2-F3.** Taken, with the narrowing the finding offered. Closure has a third exception: each server package's own `structure-server.test.ts` halves, and WP-BASE's P9, first run on Linux CI at WP-REGISTER's head, which registers the file and cites that run in its receipt. The interim runner also runs `structure-server.test.ts` with the global pins only, and `run-rehearsal.mjs` once that file exists, so the global pins run at every head from WP-BASE onward and WP-PROOFS' rehearsal runs at its own head. The runner does not pick pins by whether their files exist. 9.6 item 0, item 4 and the Windows rule; 11 intro; 11.3 shared rules, WP-BASE, WP-PROOFS, WP-REGISTER; D58.
- **closure-r2-F4.** Taken in its simplest form. The review given state draws `p-10` alone (a code plan, ready to hand over), as the lab's given state does; `p-10` then `p-11` was a batch no give can make, with two made times and one line by email. `review-fixture.test.ts` adds that every given line has delivery `code`, state `ready` and one `madeAt`. The batch layout now has no review address; `loadGiven` is still tested on a batch of three. 7.5 (the paragraph and the address table); 9.2; 11.3 WP-RULES; D47.
- **closure-r2-F5.** Taken. `copy.test.ts` scans `.ts` and `.tsx` files only, never a test or the stylesheet, and applies the bans only to the text a person sees, found with the TypeScript compiler API; a self-test case guards against false failures. `VAT` leaves the price pattern for the case-sensitive `/\bVAT\b/` across the shared list, which is now six patterns held by all four tests (the `plan-email.test.ts` case in 9.1 says six). 3.1; 9.1; 9.2; 11.3 WP-RULES, WP-SCREENS; D52.
- **closure-r2-F6.** Taken. "P24 open" counts uses outside the imports: exactly one `scope: currentVenueScope` and one `demo: isDemoMode()` inside the `resolveVenuePage(` call, no other use of either, and the import of `currentVenueScope` from `"@/server/venue-console/session"`. 7.1; 9.1 P24.
- **closure-r2-F7.** Taken. `invalid` reads "Something in that could not be accepted. Check what you entered and try again." Give shows `give_invalid`, "Something in that could not be accepted, so no plans were made. Enter them again.", chosen by `resultNotice("give", query)`, because a refused give redraws an empty form. A key reused with different content never shows it: Give moves to the earlier give's given page. The 5.14 rule now covers every claim, not only times, and `result.test.ts` refuses `/marked|highlighted|below|above/i`. The words stay the founder's to replace (F20). 3.1; 5.14; 7.3; 9.2; 11.3 WP-RULES; D52; D57.
- **closure-r2-F8.** Taken, the first option only. Walk (b) checks the refusal's address only; reuse on the live path is proved by `open-page.test.ts` and P15's `&key=` check, and part (c) adds a refused give that comes back bound to the same key. The review Give page does not honour `query.key`. 7.3 (b) and (c); 11.3 WP-PAGES; risk 21; F25; D48.
- **closure-r2-F9.** Taken, split across the three packages that own the pieces. WP-RULES: `invitationNotice(query)`, which reads `refused` only and accepts six reasons. WP-SCREENS: `OrganisationInvitation { token, notice }`. WP-PAGES: the invitation page takes `searchParams` and passes `notice` in its venue branch only, which P14 now pins. F25 adds an acceptance while signed in with another address. 3.1; 7.1; 7.3; 9.1 P14; 9.2; 11.3 WP-RULES, WP-SCREENS, WP-PAGES; risk 21; F25; D61.
- **consistency-r2-X1.** Taken. `reviewPlanHandover` is kept, and listed in the 7.5 rewrite and in WP-RULES' exports. The one-plan page passes `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}`, named as the one exception to the page rule; it looks the handover up by the opened plan's id, not the path parameter, so P14's rule on `planId` still holds. P16 notes that `VenueHandover` has no builder, and `review-fixture.test.ts` gains a case. The handover is not added to `OpenedVenuePage`, which would put a key named `code` on the general page result. 7.1 (the page rule and the page table); 7.5; 9.1 P16; 9.2; 11.3 WP-RULES, WP-PAGES; D62.
- **consistency-r2-X2.** Taken. `RECONCILE_HINT_SQL` is in the `reconcile.ts` exports of 3.2 and of WP-PLANS in `BUILD-PLAN.md`.
- **consistency-r2-X3.** Taken in `BUILD-PLAN.md`: WP-ACTIONS' `open-page.test.ts` list is introduced as every case of 9.1 and gains the cases it left out.
- **consistency-r2-X4.** Taken. The shared-file owner row names `src/server/invite-arrival.test.ts`, if it is edited, as the third conditional file. 11.1.
- **gates-r2-custody-1.** Taken, closed in WP-PROOFS rather than accepted or asked. The browser init sets `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which drops the interaction spans whose names carry element attributes, at no bundle cost; rule 2 of 7.3 keeps the code and link out of element attributes, and "P21 components" pins it; `sentry-scrub.test.ts` gains a source case. Decision 28, the I2 row, risk 11, D30 and D44 no longer record an accepted Sentry residual. The cost, interaction timing gone from the App's browser tracing on every route, is named in risk 11 with its alternative. F12 is unchanged, because it covers analytics and URLs, not Sentry. Decision 28; I2 row; 3.6; 7.3; 9.1 P21; 9.5; 11.3 WP-PROOFS; risk 11; D30; D44.

The amendment notes at the head of this design and of `BUILD-PLAN.md` now name both closure reviews.

What this pass did not check: the `@sentry/nextjs`, `@sentry/core` and `@sentry-internal/browser-utils` sources the gates finding cites (how `ignoreSpans` is merged and applied to standalone spans, and that the interaction span is the one standalone browser span under the App's options; cited, not re-read); whether anyone reads interaction timing in Sentry; the App's `review-fixture.ts` lines for `p-10`, `p-11` and `reviewPlanHandover`, and the lab's `master.html` (cited by the findings, not re-read). The invitation page's copy scan (`src/server/venue-never-a-collaborator.test.ts:264-291`) was read. No typecheck, test suite, build, server or browser was run, by rule.

### 14.5 Changes after the WP-DB review (3 December 2026)

A review of WP-DB at `889c3b68` confirmed four findings, each re-checked against the code before its change. Every change is a delegated decision, never a founder approval.

- **WP-DB-tenancy-F1** (the payload CHECK read the raw text). Taken. A JSON `\u` escape stored a code or an address that every JSON reader decodes, and an `org-` token passed. The payload CHECK is now a character allowlist, `payload NOT GLOB '*[^a-zA-Z0-9_{}":,]*'`, which is everything the writer can produce. The claims are narrowed to what a CHECK can guarantee: a code, a token or an address in its usual written form cannot be stored; the CHECK is a tripwire for whole-value leaks, not a defence against deliberately re-encoded data (a code's body lowercased is ten letters). I9; the 1.3 row; 2.1 and its notes; 2.2; 2.3; 2.4 `risk` and the receipt; 9.4.
- **WP-DB-tenancy-F2** (the id CHECKs tested only prefix and length). Taken as hardening. Every id CHECK now requires its prefix and 24 lowercase hex characters, which every generator in 3.2 emits. The request key is not given a table rule: it arrives in `?key=` before any insert, so the table cannot keep a code out of that URL. Refusing a code-shaped key in the app-layer key check (`validateGiveInput`, the `?key=` check and `giveRedirect`) was offered by the review as optional and is not taken here; it would belong to WP-RULES and WP-ACTIONS. 2.1 notes; 2.3; 9.4.
- **WP-DB-tenancy-F3** (the tenant gate counted `organisationId` in an inner join's column-to-column ON clause). Taken, as the review's alternative: the console surface has its own `scopeRule`, and the shared strong and weak lists do not apply to it. Added beyond the review: a scope call or lookup enclosed by `or(` or any `not…(` call does not count, and `inOrganisation(organisations.id, scope)` is accepted for the venue's own row. The account export's invitations and record reads now carry written waivers. The tasks, notes and timeline surfaces are unchanged. 8.2; 8.3; 9.5.
- **WP-DB-evidence-WPDB-EV-1** (WP-DB started before WP-RECORDS was done, and its test was copied from evidence only in a temporary folder). Partly taken. The migration test was compared case by case with `spike-0048-sql.mjs` and `attack-probes/amend/checks.mjs`, and the comparison is recorded in `decisions.md`; it found two dropped cases ("a day on another kind" and "address removed later") and four small ones from the probe (the one-letter slug, a revision of 0, a window start as text digits, `venue-x` in a payload), all now in the test. The two source probes and the amended-SQL probe are committed in `evidence/` after the public-repository content check, with their local absolute paths rewritten. The rest of the proof folder is still WP-RECORDS' to commit, and WP-RECORDS is not done until it is. 9.4.

What this pass did not check: Linux CI at the new head (WP-DB still closes on WP-BASE's first green interim run, D58); the `experience/critical-fixtures.json` pins of `schema.ts`, `tenant-scope-rules.mjs` and its test, which WP-REGISTER refreshes (they were already stale on this branch by design).

### 14.6 Changes after the WP-RULES review (3 December 2026)

A review of WP-RULES at `6dd67a44` confirmed eleven findings, two of them found twice, each re-checked against the code before its change. Every change is a delegated decision, never a founder approval. The changed sentences are F20 delegated edits: the founder may replace any of them.

- **WP-RULES-contract-RULES-1 and WP-RULES-evidence-F1** (the label validator was narrower than the 0048 CHECK). Taken; a named design repair to 3.1. The 3.1 regex matched the code alphabet only, but the CHECK's `?` is any one character, so "venue-hotel-suite", "Venue-north-lawns" and "VENUE-ABCDE-FGHJ1" passed the validator and would have failed the one insert of a give (5.1 step 7), answering `unavailable` instead of `invalid`, on every retry. `validateGiveInput` now also mirrors the CHECK: ASCII-only upper case, as SQLite's `upper()`, then `/VENUE-[\s\S]{5}-[\s\S]{5}/u`, one code point per `?`. JavaScript's `toUpperCase()` is not used for the mirror, because it turns "ß" into "SS" and moves the positions. The strict alphabet is no longer the whole rule; the validator refuses everything the CHECK refuses. A probe on in-memory libSQL with the CHECK's exact text agreed with the validator on all fourteen test labels, "venue-ßabcd-efghi" and "VENUE-ÑÑÑÑÑ-ÑÑÑÑÑ" among them. Narrowing the pinned 0048 CHECK instead was rejected: no safety gain. 2.1 notes; the 2.2 `label` row; 3.1; 9.2.
- **WP-RULES-contract-RULES-2 and WP-RULES-evidence-F2** (the "@" test did not fold compatibility forms). Taken as hardening that only refuses more: a label whose NFKC form holds "@" is refused, so a full-width or small "@" (U+FF20, U+FE6B) is caught. An address spelled out in words is still not caught. The CHECK is unchanged, because SQLite cannot apply NFKC. The 2.2 `label` row; 3.1.
- **WP-RULES-privacy-COPY-1** (a coordinator was told "You can ask for more"). Taken. `limit_reached` and `allowance_reached` now state the count only. The new pure helper `moreAllowanceNotice({ role, askedOn })` in `result.ts` chooses the follow-on sentence from the reader's role: `more_plans_owner_only` unless the role holds `billing.manage`; for an owner, `more_plans_asked_on` when an ask exists this allowance year, else `more_plans_can_ask`. It takes the role rather than the Account view's `canAsk`, because `canAsk` is also false for an owner who has asked, and Give has no Account view. D3's "a way to ask" is still met, because the screen adds the sentence. 3.1; the 5.14 row; 9.2.
- **WP-RULES-privacy-COPY-2** (`invited` said "The invitation was sent." when the email may not have been accepted). Taken: "The invitation is on the team list.", true either way, since the invitation is kept (5.7 step 5) and its line says pending or unsent. `VENUE_DONE_KINDS` stays the nine kinds.
- **WP-RULES-privacy-COPY-3 and WP-RULES-evidence-F3** (`give_uses` read "1 plans"). Taken, as COPY-3 proposed: "Each couple uses one plan. You have <left> of your <limit> plans left this year.", matching `allowance_left`; the page fills both marks. The awkward "1 of your 1 plans" at an allowance of one is left for the next F20 revision.
- **WP-RULES-privacy-COPY-4** (passive drafts). Taken in `VENUE_SCREEN_TEXT` only; the 5.14 refusal sentences are unchanged. A finished action names the reader ("You changed the address.", "You added the wedding date.", "You withdrew the plan.", "You cancelled the invitation.", "You changed the role."); "You give plans as a link and a code for now."; sentences any role reads make the venue the subject, never "you" ("This venue can give plans.", "This venue is on a pilot. It can give plans.", "A payment is due. This venue can still give plans.", "This venue has given all <limit> of this year's plans."); "The couple gets this email." names no sender (decision 37). `sent`, `give_invalid` and the `given` heading keep a passive on purpose, and the header of `result.ts` now says so.
- **WP-RULES-privacy-COPY-5** (the record phrases were not held to the shared ban list). Taken, the preferred fix: the shared-ban and mark cases in `result.test.ts` now run over the record phrases too, and the comment on `VENUE_RECORD_PHRASES` names the bans that apply. This goes beyond the earlier 9.2 scope, which is updated to match. All twenty phrases pass.
- **WP-RULES-evidence-F4** (the builder's list of exports beyond 3.1 was incomplete). Taken; no code change. That list lived only in the build report, so the corrected policy line is recorded here: `irishDay`, `StandingAction`, `medianDays`, `REQUEST_KEY_SHAPE`, `PlanOfferFacts`, `PlanOffers`, `planOffers`, `planNext`. `VENUE_CONSOLE_TIME_ZONE` is in 3.1 and was wrongly counted. `moreAllowanceNotice` is new and is now in 3.1.

What this pass did not check: Linux CI at the new head (WP-RULES still closes on WP-BASE's first green interim run, D58); any rendered screen, since none exists on this branch yet.

### 14.7 The founder's answers of 3 December 2026, and the proof folder

The founder gave three answers in chat on 3 December 2026 and sent design input for the gift moment. They are recorded in his words in `decisions.md` ("What the founder decided"). Nothing else in this pass is a founder decision: every other change below is a delegated decision or a reading of the record, and no other open founder question moved.

- **F21 answered: "Yes, 80 replaces it".** His 80 plans a year, more at a reduced rate, replace D-020's terms in Studio's commercial terms record. The amending record is drafted on the Studio draft branch `feat/venue-allowance-terms` (D-033 in the venue edition decisions, an HQ decision record and a draft of the next commercial terms file marked as not in force). The release precondition is now that this record is reviewed by the founder and merged. Until then the allowance stays shown and enforced on isolated test data only. Changed: decision 6, D33 and the F21 row (13.1, 13.2, 12.3), risk 18, the release order in 11, WP-RECORDS "Also", and the matching lines in `BUILD-PLAN.md` and `decisions.md`. No price, no VAT and no new figure is written anywhere.
- **The look is locked: Ink.** His words are quote 14 of `lock.md` on the App branch `design/venue-console-directions`, recorded by `c44f4918` with `elevate.config.json` ("The mechanical lock", `lock.md:248-264`). The screens are built to the lab's `visual/SPEC.md` on Ink, not copied from a picture (`lock.md:179-182`), and the venue console is dark throughout (`lock.md:183-186`). Only the founder reopens the look (`lock.md:198`). The questions the lock leaves open (`lock.md:191-195`) are not recorded as answered. Changed: section 11's lock paragraph and order table, the start conditions of WP-SCREENS, WP-PAGES and WP-UI-INTEGRATE (every other start condition stays, the paper review of part (a) included), WP-ACTIONS, WP-REGISTER, risk 16, the 12.3 row for question 9, D43, and the historical notes in 14.1 and 14.4, which now say they were written before the lock.
- **Link only for now (F18 stays open).** Asked "Until you settle the legal basis, should couples get their plans by link only?", he answered "Yes, link only for now". This answers how plans reach couples until F18 is settled; it does not settle F18, which stays open. Couple email stays built and switched off (`PLAN_EMAIL_ALLOWED = false`, D34); a plan is given as a link and a code, and `email_unavailable` stays the answer everywhere. Changed: the F18 lines in 12.3 and 13.2, D34, the opening founder paragraph, and the F18 row in `decisions.md`. No code changes: this is what the build already does.
- **Design input for the gift moment, not a pick.** He asked for the gift to feel like a Signal Studio card, ticket or invitation, with world-class animation, across the venue's give, the couple's email and the redeem page. It is being explored in the design lab on the App branch `design/venue-console-gift`. The couple's email and the redeem page are now in the design study beside the give; redemption behaviour does not change (the redeem route, its checks and its answers stay as they are). No direction has been picked and none is recorded here; the Ink lock above still holds for the console.
- **A reading, recorded as a delegated decision, not a founder answer.** The App lets each person choose a light or a dark theme, and its experience runners shoot both. "Dark throughout" is read as: the console is drawn on Ink under both App themes, and the rest of the App is unchanged (`lock.md:183-186`). WP-SCREENS' done-when shoots four sizes under both App themes with the console on Ink in both. If the founder reads it otherwise, only the runner's theme list and that line change.
- **Re-read before WP-SCREENS starts.** Risk 16 and decisions 22, 27 and 33 were written against the master before it was rebuilt on Ink (the rebuild's first part is `0fef0c13`). They are re-read against the rebuilt master before WP-SCREENS starts. This pass did not re-read them.

**The proof folder.** WP-RECORDS committed `docs/projects/venue-console/evidence/` in this pass, apart from the three files below. Every committed file was read in full and checked for real venue names or lists, real codes, real addresses, secrets, prices, private material and machine paths. What was cleaned:

- local absolute paths in the reports, rewritten as checkout names or proof-folder paths;
- the import and path lines of the copied scripts, rewritten so each finds the App from its place in the folder (each carries a header saying so). The scripts were not run again after the copy;
- the saved output of `skeptic-gates-6-rebuild.mjs`, cut after its last printed result: the cleanup stack trace that followed (an `EBUSY` from removing its temporary folder on Windows) is not proof, and a closing line says it was cut;
- one sentence in `critic-gaps.json` that spoke of a real venue list, which now reads "any real venue list", with Glenmara House marked as invented;
- in `venue-map/email.md`, the address quoted from the example log line in `src/server/operational-log.ts:57`, which now reads `glenmara.example`;
- two probes carry a one-line ESLint header for that file only, so the App's lint stays clean without changing the probe: `attack-probes/last-reader/scrub-size.cjs` (`@typescript-eslint/no-require-imports`, it loads modules with `require`) and `use-source-probes/use-query-check.mjs` (`react-hooks/rules-of-hooks`, its query helper `useByPeriod` is not a React hook).

The three candidate designs, `design-invariants.md`, `design-journeys.md` and `design-operations.md`, were left out of this pass because they had not been read in full. A second pass the same day read each in full, an independent audit read each again, and they were committed with three changes: in `design-invariants.md` the founder's name in the planned receipt text (section 2.4) now reads "Founder"; in `design-journeys.md` his first name in two rows of the journey table (section 7.1) now reads "An operator" and "The operator"; in `design-operations.md` the App worktree path and the line that sends proof commands to the worktree now read `<App checkout>`. WP-RECORDS is now complete for them. Not committed by design: the test files and type-checked scratch the reports name (a `.ts` file in the folder is picked up by the App's typecheck, so they were left out rather than adapted; the one committed `.ts` probe, `_work/judge-ref-probe.ts`, had its import rewritten so it type-checks), `skeptic-c4-reoff.mjs`, `attack-survived.json`, databases and drafts. `evidence/README.md` lists every file in each group.

What this pass did not check: the probes, run from the folder; the founder's review of the Studio draft branch, which is his; any design from the gift study.
