# Venue console: build plan

Section 11 of `DESIGN.md` (in this folder), written out so each builder can work from one package entry. Where this file and `DESIGN.md` disagree, `DESIGN.md` wins and this file is the one to repair. Written 2 December 2026 against the App at `feat-venue-console`, `86971d49`. App paths below are relative to that checkout.

Every choice here is a delegated decision under the programme's delegation, not a founder approval. Nothing in this plan touches production, real data, a secret, real email or live billing. No price appears anywhere. The term stays 548 days. The shared timeline stays null. Founder question 6 is not built. Couple email is built and held (`PLAN_EMAIL_ALLOWED = false`, founder question F18, still open; on 3 December 2026 the founder answered "Yes, link only for now", so couples get their plans by link and code until F18 is settled), and staff invitation email is held too (`VENUE_STAFF_EMAIL_ENABLED` unset everywhere, F22). The founder locked the look to Ink on 3 December 2026 (recorded by `c44f4918` on `design/venue-console-directions`); the screens build to the lab's `visual/SPEC.md` on Ink, dark throughout, once their other start conditions hold. No real venue may see the console until all of these hold: 0048 is applied by the founder and read back (F17); the amending record of Studio's commercial terms is reviewed by the founder and merged, since he answered on 3 December 2026 that his 80 plans a year replaces Studio's "every booked couple, unlimited" terms ("Yes, 80 replaces it"; the record is drafted on the Studio draft branch `feat/venue-allowance-terms`; F21, risk 18); WP-HQ is built and the founder has provisioned the directory secret and key epoch (F26); the founder has set the staff email switch after checking Resend's click tracking (F22), confirmed Clerk's sign-up configuration (F24), and passed the signed-in walk on a hosted test environment (F25). This plan was amended after an adversarial review, again after a completeness critic, and again after each of two closure reviews; `DESIGN.md` section 14 lists every change, and 14.4 the second, third and fourth passes.

## How to use this plan

1. Sixteen packages: fifteen in the App and WP-HQ in Studio (D53). No file is owned by two packages at the same time; `package.json` and `scripts/app-test-stages.json` have three owners in strict sequence (WP-BASE, then WP-REGISTER, then WP-UI-INTEGRATE).
2. A package starts when everything in its "Starts after" row is done. For WP-DB and WP-RULES, "done" here means their Done-when list; their Linux CI close comes with WP-BASE's first green interim run (rule 3, D58). "Typechecks in full once" means it can be written before those land, against the signatures copied below.
3. Until registration, a package proves itself by running each of its test files alone, from the App root:

   ```
   node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>
   ```

   A file already named in a stage of `scripts/app-test-stages.json` is proved with that stage's exact command instead: `src/server/venue-never-a-collaborator.test.ts` with `node --import tsx --test` and no hook (stage 23), and the account export tests with their stage's command.

   **Windows acceptance rule.** Single-file runs on the Windows workstation hit the same libSQL teardown fault that ends stage 6, because each interactive transaction leaves a native handle open. A Windows run counts only when the TAP output shows every subtest `ok` and `# fail 1`, and that one failure is the file-level entry with exit code 3221225477 after the last subtest. Record it as "N of N assertions passed; process exit 3221225477 at libSQL teardown", never as "passed". Any `not ok` subtest, any other exit code, or a crash before the last subtest is a failure. A package closes only when the same files pass on Linux CI at the same head, through the interim `test:venue-console-packages` stage that WP-BASE adds, with three exceptions (`DESIGN.md` 9.6 item 0, D58). WP-DB and WP-RULES come before that stage exists: for them "done" in rule 2 means their Done-when list, and their Linux CI close is WP-BASE's first green run of the stage (WP-DB's two tenant-scope tests also run in existing stages at its own head, `scripts/app-test-stages.json:74` and `:113`). WP-SCREENS' `copy.test.ts` and the `structure-ui.test.ts` pins of WP-SCREENS and WP-PAGES are not found by the runner and first run on Linux CI at WP-UI-INTEGRATE's head, which cites that run in its receipt. Each server package's own `structure-server.test.ts` halves, and WP-BASE's P9, first run on Linux CI at WP-REGISTER's head, which registers the file and cites that run in its receipt; until then the runner runs that file with the global pins only (WP-BASE below). Do not run the whole `pnpm test` on the workstation: it takes over half an hour. CI runs the stages.
4. Every package that writes TypeScript runs `corepack pnpm typecheck` and `corepack pnpm lint`, because `verify.yml` runs both before the tests. Every package that writes a non-test file under `src/server` or `src/app` runs `node --test src/server/tenant-scope.test.mjs`, with the `// isolation-ok:` waivers of `DESIGN.md` section 8.3 present.
5. The pins are two files, both written by WP-BASE, with twenty-four pins between them, each its own subtest named by id and half (D43). `src/server/venue-console/structure-server.test.ts` holds P1 to P13, P15 to P20 and P24; WP-REGISTER registers it, so CI enforces the custody pins from the end of the server build without waiting on any screen. `src/server/venue-console/structure-ui.test.ts` holds P14, P21, P22 and P23; WP-UI-INTEGRATE registers it. A pin over a file that does not exist yet fails. Every package runs the **global pins**, `--test-name-pattern="^P(1|4|6|7|8|11|12|18)\b"` on `structure-server.test.ts`, plus its own halves, given in its entry with the file they run from. A pin found wrong against `DESIGN.md` 9.1 is a design repair made by WP-BASE's owner (or WP-REGISTER once WP-BASE is closed) in a separate commit; the blocked package does not edit either file.
6. Only WP-REGISTER and WP-UI-INTEGRATE run `experience:fixtures` or `experience:validate` as a gate. Twenty-eight pinned files change across the packages (thirty-one if WP-PAGES must edit the invitation-arrival test hooks); every branch before each of those two is red on those checks by design.
7. Every rendered check (development server, fixture runner, browser) is run only by someone permitted to start a server. None was run for this plan.
8. **The founder's look lock is recorded: Ink.** The founder picked Ink on 3 December 2026 (quote 14 in `lock.md`), and commit `c44f4918` on the App branch `design/venue-console-directions` recorded it: `lock.md` in `docs/design/labs/venue-console-2026-12/` replaced its section "The mechanical lock" with Ink's, and `elevate.config.json` was switched to Ink's measured lock in the same commit. The screens build to the lab's `visual/SPEC.md` on Ink; the venue console is dark throughout. Only WP-SCREENS, WP-PAGES and WP-UI-INTEGRATE build on it, and only the founder reopens the look. WP-SCREENS still waits for the re-read of risk 16 and decisions 22, 27 and 33 against the master rebuilt on Ink (WP-SCREENS below), and for part (a) of the experience review of the plain-form default, the paper review (`DESIGN.md` 7.3, D48), recorded in `decisions.md` or in a draft WP-SCREENS pull request opened before the package is claimed. Part (b) is a WP-PAGES done-when item, and part (c) runs in F25 or a local run with a database, never on the review server.
9. **WP-HQ is in Studio.** It follows Studio's own `AGENTS.md`, commands and gate, edits no App file, and targets Studio's task or integration branch. It needs only WP-DIR's protocol, signer and `golden-vector.json` at a recorded App commit.

## Order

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
| WP-PROOFS | WP-PLANS, WP-STAFF, WP-DIR, WP-READS, WP-ERASE (its telemetry and redeem handoff half needs nothing) | WP-ACTIONS |
| WP-REGISTER | WP-PROOFS, WP-ACTIONS | nothing |
| WP-SCREENS | WP-RULES, WP-ACTIONS, WP-STAFF (`previewInvitation`), the paper review of the plain-form default (`DESIGN.md` 7.3, part (a), D48), and the re-read of risk 16 and decisions 22, 27 and 33 against the master rebuilt on Ink. **The founder's look lock is recorded** (Ink, `c44f4918`): the screens build to the lab's `visual/SPEC.md` | WP-REGISTER |
| WP-PAGES | WP-SCREENS, WP-ACTIONS | nothing |
| WP-UI-INTEGRATE | WP-PAGES, WP-REGISTER | nothing |
| WP-HQ (Studio) | WP-DIR (the protocol, the signer and `golden-vector.json`) | everything after WP-DIR; it edits no App file |

**Release order.** Not a package. 0048 goes to `main` first as a migration-only candidate under `DEPLOY.md` section 4 (`DESIGN.md` 2.5); no console runtime code reaches `main` until a production readback shows 0048 applied, which is a founder action (F17). No real venue sees the console until all of these hold: the amending record of Studio's commercial terms, drafted on the Studio draft branch `feat/venue-allowance-terms`, is reviewed by the founder and merged (F21, answered 3 December 2026: "Yes, 80 replaces it"); WP-HQ is built and the founder has provisioned `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments (F26); the founder has set `VENUE_STAFF_EMAIL_ENABLED` after checking Resend's click tracking (F22); the founder has confirmed that Clerk's sign-up configuration admits invited venue staff (F24); and the founder-gated signed-in walk on a hosted test environment has passed (F25). Apart from building WP-HQ, none of this is part of any package. Every App package targets the console's task or integration branch, and WP-HQ Studio's, never `main`.

## Shared files and their one owner

| Shared file | Owner | What the others need from the owner |
|---|---|---|
| App `docs/projects/venue-console/DESIGN.md`, `BUILD-PLAN.md`, `decisions.md` and the proof folder `docs/projects/venue-console/evidence/` | WP-RECORDS | The design, the plan, the register of delegated decisions and open founder questions, and the text evidence they cite (D59), committed before any package starts. `decisions.md` changes in the same commit as any change to a pinned policy constant |
| `src/server/db/schema.ts` | WP-DB | All five tables declared exactly as `DESIGN.md` section 2.3 |
| `src/server/tenant-scope-rules.mjs` and its test | WP-DB | The fourth surface, its scope rule and the strong tokens (section 8.3) before any package writes a read of a console table |
| `drizzle/migration-ledger.json`, `drizzle/meta/_journal.json` | WP-DB | Nothing |
| `src/lib/venue-console/*` (model, flags, policy, view-model, result, invitation-token, review-fixture, and tests) | WP-RULES | Every exported name in sections 3.1 and 6.2 |
| `src/server/venue-console/test-support.ts`, `scripts/venue-console/run-package-tests.mjs` | WP-BASE | The fixture API below; the interim package runner. A package that needs another helper writes it inside its own test file |
| `src/server/venue-console/structure-server.test.ts`, `src/server/venue-console/structure-ui.test.ts` | WP-BASE | Every pin of `DESIGN.md` 9.1 as its own subtest, named by id and half, in the file its row names (D43) |
| `src/server/venue-issuance/store.ts` | WP-PLANS | `executeVenueIssuanceOnce` |
| `src/server/account-erasure.ts`, `src/server/account-export.ts` and their four tests | WP-ERASE | Nothing |
| `src/server/venue-console/session.ts`, `src/server/venue-console/open-page.ts`, `src/server/actions/venue-console.ts`, `src/app/app/venue/_lib/open.ts` | WP-ACTIONS | The action names and result types of section 7.3, `openVenuePage` with its `target`, `resolveVenuePage` and `venueEntryVisible` (D50), before the lock |
| `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, the shell and path files, and (only if needed) `src/test/register-invite-arrival.mjs`, `src/test/invite-arrival-boundaries.cjs` and `src/server/invite-arrival.test.ts` | WP-PAGES | Nothing |
| `src/lib/sentry-scrub.ts` and its test, `src/instrumentation-client.ts`, `src/instrumentation.ts`, `src/proxy.ts`, `src/lib/redeem-handoff.ts`, `src/app/redeem/[code]/page.tsx`, `src/lib/public-analytics-boundary.ts`, `src/server/public-surface-analytics-contract.test.mjs`, `next.config.ts`, `src/server/db/reconcile-entitlements.ts` | WP-PROOFS | Nothing (D44, D45, D51) |
| `package.json`, `scripts/app-test-stages.json` | WP-BASE, then WP-REGISTER, then WP-UI-INTEGRATE, never two at once | `DESIGN.md` 9.6: item 0 (WP-BASE), items 1 to 4 with `structure-server.test.ts` (WP-REGISTER), item 5 with `structure-ui.test.ts` (WP-UI-INTEGRATE) |
| `.github/workflows/verify.yml` | WP-BASE, only if the measured margin needs it (D56) | The console's stages in a job of their own, with the same setup steps; the timeout is not raised, and the workflow's own contract test step (`verify.yml:29-30`) stays green |
| Studio: the HQ caller of `venue-directory`, the HQ screen, its tests and its copy of `golden-vector.json` | WP-HQ | Nothing from the App beyond WP-DIR's protocol, signer and vector file. Secrets and their values are never in either repository |
| `.github/workflows/experience-candidate-capture.yml` | WP-REGISTER | The two integration packages' draft PR head branches on the `capture-candidate` allowlist (`:19`) |
| `.github/workflows/design-quality.yml` | WP-UI-INTEGRATE | The venue screens step and its upload path |
| `experience/critical-fixtures.json`, `experience/evidence-runs/`, the 18 materiality receipts and their `materialityReview` blocks | WP-REGISTER (server pins), then WP-UI-INTEGRATE (page pins) | Each refresh followed by the evidence step (WP-REGISTER below) |
| `experience/registry.json` (the twelve console entries, the given page among them) | WP-UI-INTEGRATE | Written by hand from the template in WP-UI-INTEGRATE |
| `.env.example` | WP-REGISTER | Variable names with empty values, `VENUE_STAFF_EMAIL_ENABLED` among them (D49) |
| `CHANGELOG.md` | WP-UI-INTEGRATE | One changelog entry |

## Pinned files, by the package that edits them

`pnpm experience:fixtures` fails the moment any of these changes (`scripts/experience/critical-fixtures.mjs:473-478`). Lines are in `experience/critical-fixtures.json`, re-read on 3 December 2026.

| Package | Pinned file (line) | Refreshed by |
|---|---|---|
| WP-DB | `src/server/db/schema.ts` (3492), `src/server/tenant-scope-rules.mjs` (3668), `src/server/tenant-scope-rules.test.mjs` (3669) | WP-REGISTER |
| WP-PLANS | `src/server/venue-issuance/store.ts` (3680) | WP-REGISTER |
| WP-STAFF | `src/server/venue-never-a-collaborator.test.ts` (3681) | WP-REGISTER |
| WP-ERASE | `src/server/account-erasure.ts` (3247), `account-erasure.test.ts` (3246), `account-unified-erasure.test.ts` (3252), `account-export.ts` (3250), `account-export.test.ts` (3249), `account-unified-export.test.ts` (3254) | WP-REGISTER |
| WP-PROOFS | `src/lib/sentry-scrub.ts` (2972), `src/lib/sentry-scrub.test.ts` (2971), `src/instrumentation-client.ts` (2754), `src/instrumentation.ts` (2755), `src/proxy.ts` (3241), `src/app/redeem/[code]/page.tsx` (1935), `src/lib/public-analytics-boundary.ts` (2958), `src/server/public-surface-analytics-contract.test.mjs` (3627), `src/server/db/reconcile-entitlements.ts` (3488, D51) | WP-REGISTER |
| WP-PAGES | `src/app/invite/[token]/page.tsx` (1910), `src/lib/product-urls.ts` (2903), `src/components/shell/shell-nav.ts` (2654), `shell-nav.test.ts` (2653), `src/components/app/conversation-navigation-runtime.tsx` (1993), `src/components/shell/app-sidebar.tsx` (2638), `src/lib/auth/app-return.ts` (2772), `src/lib/auth/invite-intent.test.ts` (2773); only if edited, `src/test/register-invite-arrival.mjs` (3688), `src/test/invite-arrival-boundaries.cjs` (3686), `src/server/invite-arrival.test.ts` (3524) | WP-UI-INTEGRATE |

Twenty-eight pinned files in all: twenty server files, refreshed by WP-REGISTER, and eight page files (up to eleven), refreshed by WP-UI-INTEGRATE. Pinned and not edited: `src/server/venue-issuance/store.test.ts` (3679), `src/server/venue-issuance/erasure.test.ts` (3675), `src/server/email.ts`. Not pinned: `flags.ts`, `next.config.ts`, `src/lib/redeem-handoff.ts`, `src/app/redeem/continue/route.ts`, the workflows.

---

## WP-RECORDS. The records

**Purpose.** Put the design, this plan and the register of delegated decisions in the App before any code, so the only copy never sits in a machine's temporary folder, and ask Studio to bring its records into line.

**Files owned.**
- Creates, in the App on `feat/venue-console`: `docs/projects/venue-console/DESIGN.md`, `docs/projects/venue-console/BUILD-PLAN.md`, `docs/projects/venue-console/decisions.md` (`DESIGN.md` section 13 in full, after `docs/projects/project-conversation/decisions.md`; every row a delegated decision or an open founder question, never a founder approval, with its recommendation, running default and code place).
- Creates the proof folder `docs/projects/venue-console/evidence/`, text evidence only (D59): the seven `prove-*.md` reports; the `judge-*.md` reports; the three `design-*.md` drafts; `critic-gaps.json`; `venue-map/*.md` (the map reports, committed as `evidence/venue-map/`); `attack-probes/last-reader/`; `attack-probes/amend/`; `attack-probes/gates/skeptic-gates-6-rebuild.mjs` with its `.out.txt`; `spike-sequential-savepoints.mjs`; `spike-0048-sql.mjs`; `_work/probe-json-hint.mjs`; `_work/probe-json-use.mjs`; `_work/judge-ref-probe.ts`; and `judge-probes/apply-design-sql.mjs`. Not committed: any `*.db` file, the `spike-db-*` folders, and the earlier drafts of `DESIGN.md` and this plan (`DESIGN.md` section 14 records what changed). `skeptic-c4-reoff.mjs` is cited by `DESIGN.md` section 10 but is not in this list: it stays cited, not re-run.

**Public-repository content check, before the commit.** Over every file in the three documents and the proof folder: addresses only at `example.com`, `example.test`, `glenmara.example` or `hello@signalstudio.ie`; no key, token or secret; no real personal data and nothing from any real venue list; every local absolute path rewritten as a path relative to the App root or the folder. A file that fails is fixed or left out, and the commit message lists what was left out.

**Status, 3 December 2026.** The three documents and the proof folder are committed. The nine `venue-map/*.md` reports were read in full, cleaned (the address in `venue-map/email.md` now reads `glenmara.example`) and committed. The three `design-*.md` drafts followed in a second pass the same day, after each was read in full and cleaned (the founder's name removed in three places, and the App worktree named as `<App checkout>` in two). `evidence/README.md` lists every committed file, what was cleaned and what is left out (`DESIGN.md` 14.7). WP-RECORDS is now complete for the three drafts. The founder's answers of 3 December 2026 (F21, the Ink lock, and link only for now with F18 still open) and his design input for the gift moment, explored on `design/venue-console-gift` with no pick, are in `decisions.md`; none changes the order of work.

**Also.** Records "App migration ordinal 0048 claimed by the venue console" in the console's Delivery issue when the task is admitted. Asks the Studio owner of `docs/venue-console-records` (Studio PR 301), or a follow-up draft PR, to update, as a draft marked delegated and still open: ADR-009 line 60 (allowance NOT NULL, 0 to 10,000), line 66 (the code is also read to send the couple's email), line 74 (the console calls `executeVenueIssuanceOnce`), line 120 and HQ decision lines 100-101 (weeks are yes or no marks, shown to no venue), both founder-question lists (F10 to F26, with their recommendations), and ADR-009's release gate (line 143) with the commercial-terms precondition (F21: the founder confirmed on 3 December 2026 that his 80 a year replaces D-020's terms, so the precondition is now that the amending record drafted on the Studio draft branch `feat/venue-allowance-terms` is reviewed by him and merged) and the preconditions F22, F24, F25 and F26, with WP-HQ built.

**Depends on.** Nothing. Every other package starts after it.

**Done when.** The three files and the proof folder are committed and pushed on the App branch, after the content check passes on every committed file. The Studio readbacks are checked in WP-UI-INTEGRATE.

---

## WP-DB. Database

**Purpose.** Migration 0048 (five tables, fifteen indexes, CHECKs, no foreign key to users, no triggers, no cascades), its receipt, ledger and journal entries (with `continuousProofIds`), the Drizzle declarations and the static tenant gate.

**Files owned.**
- Creates: `drizzle/0048_venue_console.sql` (section 2.1); `drizzle/receipts/venue-console-2026-12-02.json` (2.4); `scripts/db/venue-console-migration.test.mjs` (9.4).
- Edits: `drizzle/migration-ledger.json`, `drizzle/meta/_journal.json` (2.5); `src/server/db/schema.ts` (2.3); `src/server/tenant-scope-rules.mjs`, `src/server/tenant-scope-rules.test.mjs` (8.3, 9.5).

**Depends on.** WP-RECORDS.

**Before writing the files.** Read the ledger tail on `main` and on `release/january-2027`. If another entry already holds 48, that entry stays and the console takes the next free ordinal; `DESIGN.md` 2.5, "If 0048 is taken", lists every string a renumber touches. Do it again at the candidate step.

**Exports.** From `src/server/db/schema.ts`, declared exactly as section 2.3: `organisations`, `organisationMembers`, `organisationInvitations`, `organisationPlans`, `organisationEvents`. From `tenant-scope-rules.mjs`: the fourth governed surface keyed on `organisation_id`, with strong tokens, the weak-token override and its own scope rule, under which a console read is scoped only by `inOrganisation(` on the tenant key or by the membership or sponsor lookup (section 8.3, amended after the WP-DB review, `DESIGN.md` 14.5). The migration is applied by the receipt runner as one `client.batch` (section 2.1).

**Consumes.** Nothing new. The ledger hash form is `canonicalFileSha256` (`scripts/db/migration-ledger.mjs:62-72`).

**Done when.**
```
corepack pnpm db:contract
node --test scripts/db/venue-console-migration.test.mjs
node --test src/server/tenant-scope-rules.test.mjs src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
On Linux CI, the two tenant-scope tests run in existing stages (`scripts/app-test-stages.json:74`, `:113`) at this package's head; the migration test first runs in WP-BASE's interim stage, and this package closes on that stage's first green run (rule 3, D58). The four data files (SQL, receipt, ledger, journal) go in one commit of their own (2.5). The migration test seeds a populated database at 0047 by plain SQL before applying 0048, reads its migration number from the id `0048_venue_console`, and covers the cases of `DESIGN.md` 9.4 (a 66-character bare string and an array refused by the object rule, 70- and 71-character objects refused by the length, 67- and 69-character objects accepted, codes in any ASCII case refused in labels and payloads, escaped, split and token payloads refused, ids that are not their prefix and 24 lowercase hex refused, a day on any entry but a start refused, bad slugs refused, real and over-bound windows and revisions refused, the withdrawn unique index, and the later-migration status cases for `continuousProofIds`).

**Release order.** The data commit built here is for local and CI use only. To release, the four data files are rebuilt byte for byte as a migration-only candidate whose sole parent is the current `main` revision recorded as its base, leaving out `schema.ts`, the migration test and `package.json`, and `DEPLOY.md` section 4 is followed exactly (`DESIGN.md` 2.5). Applying it to production is a founder action (F17). After `main` receives 0048, `main` is merged into the console branch and main's received data files are taken byte for byte; the SQL, the receipt and their hashes are never regenerated, and if the branch's own data commit differs it is dropped rather than resolved by hand.

---

## WP-RULES. The pure rules

**Purpose.** Every delegated default, every view type and its key allowlist, every result shape and the review fixture, in `src/lib/venue-console/`, importing nothing from the server.

**Files owned.**
- Creates: `policy.ts`, `policy.test.ts`, `result.ts`, `result.test.ts`, `view-model.ts`, `view-model.test.ts`, `invitation-token.ts`, `invitation-token.test.ts`.
- Edits: `model.ts`, `model.test.ts`, `flags.ts` (the new console default and `resolveVenueIssuanceSwitch`), `flags.test.ts` (scan list and switch cases, 9.2), `review-fixture.ts`, `review-fixture.test.ts` (the rewrite in 7.5: `REVIEW_STATES` with `pilot` and `email-held`; the owner persona for payment due, cancelled and pilot, with the shown standing of each asserted; the resting email following `PLAN_EMAIL_ALLOWED`, and `email-held` the one state where email actions are offered, while every plan line keeps its delivery and state in every state; `given` as lines, `p-10` alone (delivery code, state ready); `REVIEW_GIVEN_KEY`; `reviewPlanHandover(planId)` kept (D62); and `REVIEW_ADDRESSES`, the twenty-seven rows of `DESIGN.md` 7.5, each checked against its place, target and query, with every state in at least one row; D46, D47).
- `result.ts` holds `give_unavailable` ("That may not have gone through. Check Plans before you give again.") and `give_invalid` ("Something in that could not be accepted, so no plans were made. Enter them again.") in `VENUE_SCREEN_TEXT`, and `rate_limited` and `already_invited` say "Try again later." with no time; no sentence but `cooldown` holds `<time>`, and no sentence promises a mark or a field: `invalid` reads "Something in that could not be accepted. Check what you entered and try again." (D48, D52). It also exports `VENUE_DONE_KINDS`, `resultNotice(place, query)`, the one reader of `done` and `refused` for the console's pages (D57), `invitationNotice(query)`, the invitation page's reader of `refused` (D61), and `moreAllowanceNotice({ role, askedOn })`, which picks who is told they can ask for more plans (`DESIGN.md` 14.6). `limit_reached` and `allowance_reached` state the count only. `result.test.ts` holds the shared ban list of `DESIGN.md` 3.1, `/licen[cs]e/i`, `/GDPR|complian/i` and the case-sensitive `/\bVAT\b/` included, the `/marked|highlighted|below|above/i` case, and the `resultNotice` and `invitationNotice` cases of `DESIGN.md` 9.2.

**Depends on.** WP-RECORDS.

**Import rule (pin "P12 console").** May import each other, `@/lib/planning/dates`, `@/lib/venue-access-term`, `@/lib/venue-issuance/protocol` (types only). May not import `@/server/*`, `next/*`, `@clerk/*`, `drizzle-orm`, `node:crypto`, `server-only`. ("P12 directory", for `src/lib/venue-directory/`, allows `node:crypto`; see WP-DIR.)

**Exports (copied from section 3.1).**

```ts
// policy.ts
export const VENUE_CONSOLE_TIME_ZONE = "Europe/Dublin";
export type AllowanceYear = Readonly<{ start: string; renews: string }>;
export function allowanceYear(joinedOn: string, today: string): AllowanceYear;
export function countedInYear(plans: ReadonlyArray<{ createdAt: number; withdrawn: boolean }>, year: AllowanceYear): number;
export function allowanceLeft(allowance: number, counted: number): number;
export function standingPermits(action: "give" | "resend" | "reveal" | "withdraw", standing: VenueStanding): boolean;
                                                                                          // "cancelled" refuses give, resend and reveal and permits withdraw
export function standingShownTo(role: VenueRole, standing: VenueStanding): VenueStanding; // non-owners see "active" for "payment_due" and "pilot"
export const PLAN_EMAIL_ALLOWED = false;                                                 // D34; the one place a founder answer to F18 lands
export function placesFor(role: VenueRole): readonly VenuePlace[];
export const RATE_WINDOW_MS = 3_600_000;  export const RATE_MAX_PLANS = 50;  export const SEND_MAX_PER_HOUR = 60;
export const REVEAL_MAX_PER_HOUR = 120;   export const INVITE_MAX_PER_HOUR = 20;
export const SEND_CLAIM_STALE_MS = 120_000;
export const RECONCILE_CONFIRM_MAX = 25;
export const INVITATION_TTL_MS = 7 * 86_400_000;  export const INVITATION_RESEND_COOLDOWN_MS = 3_600_000;
export const MAX_MEMBERS = 50;  export const MAX_PENDING_INVITATIONS = 20;              // abuse guards, not seats (HQ question 2 open)
export function rateRetryAt(recentCreatedAt: ReadonlyArray<number>, wanted: number, now: number): number;
export function startedOnFromInstant(startedAtMs: number): string;                       // UTC calendar day; caller passes row.startedAt.getTime(); 1812583817000 -> "2027-06-09"
export function runsUntilAtLeast(startedOn: string): string;                             // startedOn + 548 (venue-access-term.ts:40)
export function daysLeftAtLeast(startedOn: string, today: string): number;               // "today" is the Irish day
export function daysToStart(createdAtMs: number, startedOn: string): number;             // max(0, days from the UTC day of createdAtMs to startedOn)
export function eligibilityOpen(window: { startsAt: number; endsAt: number }, now: number): boolean;
export function eligibilityReference(sponsorId: string, termsRevision: number): string;  // "venue-console:v1:<sponsorId>:r<revision>"
export const RECOMMENDED_ADDRESS_RETENTION_DAYS = 30;                                    // NOT decided. Nothing calls retention with it.
export const USE_MARKS_SHOWN = false;
export const USE_WINDOW_DAYS = 35;  export const USE_DAY_COUPLES_MIN = 3;  export const USE_STARTED_PLANS_MIN = 5;  export const TYPICAL_DAYS_MIN_SAMPLE = 5;
export type GivePlanInput = Readonly<{ label: string; weddingDate: string | null; delivery: "email" | "code"; email: string | null }>;
export function validateGiveInput(raw: unknown): { ok: true; requestKey: string; plans: ReadonlyArray<GivePlanInput> } | { ok: false; field: string };
// a label is refused when it or its NFKC form holds "@"; when its upper case, or its NFKC form's, holds a venue code (catches
// lower case, mixed case, ligatures and full-width letters); or when the 0048 CHECK would refuse it (ASCII-only upper case, then
// /VENUE-[\s\S]{5}-[\s\S]{5}/u), so the validator refuses everything the CHECK refuses (DESIGN.md 3.1, 14.6)
declare const issuePermit: unique symbol;
export type IssuePermit = Readonly<{ [issuePermit]: true; count: number; environment: "internal_test" | "production" }>;
export type IssueFacts = Readonly<{
  role: VenueRole; consoleWritesAllowed: boolean;
  issuance: { on: false } | { on: true; environment: "internal_test" | "production" };
  organisationEnvironment: "internal_test" | "production"; standing: VenueStanding;
  eligibility: { startsAt: number; endsAt: number }; allowance: number; countedThisYear: number;
  recentCreatedAt: ReadonlyArray<number>; recentSends: number;                            // recentSends: settled sends plus live claims in the hour
  count: number; emailPlans: number; emailConfigured: boolean; now: number;               // emailConfigured is createPlanMailer().configured
}>;
export type IssueRefusal = "not_allowed" | "switched_off" | "issuing_unavailable" | "too_many" | "standing_closed" | "email_unavailable" | "limit_reached" | "rate_limited";
export function decideIssue(facts: IssueFacts):
  | { ok: true; permit: IssuePermit }
  | { ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number };
export function issuingStatus(facts: Omit<IssueFacts, "recentCreatedAt" | "recentSends" | "count" | "emailPlans" | "emailConfigured">):
  { available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" };

// flags.ts (added; canVenueConsoleIssue at :58-67 calls it)
export type VenueIssuanceSwitch = { on: false } | { on: true; environment: "internal_test" | "production" };
export function resolveVenueIssuanceSwitch(env: Readonly<Record<string, string | undefined>> = process.env): VenueIssuanceSwitch;
// isVenueConsoleEnabled (flags.ts:35-39) changes its default only: with no explicit VENUE_CONSOLE_ENABLED it is on when
// NODE_ENV !== "production", TASKS_AUTH_TOKEN is unset, and TASKS_DATABASE_URL is unset or starts with "file:" (D39)

// invitation-token.ts
export const ORGANISATION_INVITATION_TOKEN = /^org-[A-Za-z0-9_-]{43}$/;
export function isOrganisationInvitationToken(value: unknown): value is string;

// result.ts
export type VenueCommonReason = "preview" | "switched_off" | "not_found" | "not_allowed" | "invalid" | "rate_limited" | "unavailable";
export type VenueResult<T, R extends string = never> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: VenueCommonReason | R; text: string; field?: string; retryAt?: string; left?: number; limit?: number }>;
export const VENUE_REFUSAL_TEXT: Readonly<Record<string, string>>;
export const VENUE_SCREEN_TEXT: Readonly<Record<string, string>>;   // every other venue-facing sentence about standing, the allowance,
                                                                    // more plans, the email preview and the give result; screens import these.
                                                                    // Its keys include the nine `done` kinds of DESIGN.md 7.3 (sent, address_corrected,
                                                                    // date_added, withdrawn, invited, invitation_cancelled, role_changed, removed, asked),
                                                                    // `given` (the given page's heading, read by the page itself, never from the address),
                                                                    // `give_unavailable` and `give_invalid` (D48, D52)
export const VENUE_DONE_KINDS: readonly ["sent", "address_corrected", "date_added", "withdrawn", "invited", "invitation_cancelled",
  "role_changed", "removed", "asked"];                              // the only values ?done= may carry
export function resultNotice(place: VenuePlace, query: Readonly<Record<string, string | string[] | undefined>>): string | null;
// the one reader of ?done= and ?refused= (D57): done only from VENUE_DONE_KINDS; refused only when Object.hasOwn(VENUE_REFUSAL_TEXT, value);
// ("give", "unavailable") gives VENUE_SCREEN_TEXT.give_unavailable and ("give", "invalid") gives VENUE_SCREEN_TEXT.give_invalid;
// a value that is not one string gives null; anything else gives null.
// The page fills <left>, <limit>, <time> and <day>. result.test.ts: ?done=given, ?done=give_unavailable, ?done=give_invalid,
// ?refused=constructor and ?refused=__proto__ each give null; (give, unavailable) gives give_unavailable; (give, invalid) gives
// give_invalid; (plans, unavailable) and (plans, invalid) give the ordinary sentences
export function invitationNotice(query: Readonly<Record<string, string | string[] | undefined>>): string | null;
// the invitation page's reader of ?refused= (D61): never done; refused only when the value is one of wrong_address, unverified,
// already_member, member_cap, preview or unavailable and Object.hasOwn(VENUE_REFUSAL_TEXT, value); anything else gives null.
// switched_off, not_found and not_allowed are left out on purpose: the component's own states already show those cases.
// result.test.ts: ?refused=wrong_address gives its sentence; ?refused=last_owner, ?refused=__proto__ and ?done=invited each give null
export function moreAllowanceNotice(facts: Readonly<{ role: VenueRole; askedOn: string | null }>): string;
// the sentence after limit_reached, allowance_reached or the allowance (D3; DESIGN.md 3.1, 14.6): more_plans_owner_only unless
// the role holds billing.manage; for an owner, more_plans_asked_on with askedOn filled, else more_plans_can_ask
// result.test.ts bans, across both tables and the record phrases, the shared ban list: /Signal Studio will|in touch|will reply|arrange/i, /Sent by/i,
// /€|discount|reduced rate/i, the case-sensitive /\bVAT\b/, /licen[cs]e/i, /GDPR|complian/i (D52); also "already given" and
// "still work", exclamation marks, dashes as punctuation, prices and term promises; <time> in any sentence but cooldown; and
// /marked|highlighted|below|above/i, because the page cannot show a mark or a field after the redirect (DESIGN.md 5.14)

// view-model.ts: the section 6.2 types, key lists (top level and every nested object), VENUE_VIEW_SHAPES,
// assertExactShape, and the toVenue... builders, plus
export function staffDisplayName(name: string | null): string;
export function shownRecipient(plan: Readonly<{ recipientEmail: string | null; startObservedAt: number | null; withdrawnAt: number | null }>): string | null;
// Types and key lists (section 6.2): VenueDay, VenueInstant, VenuePlace, VenueAllowanceView, VenueShelfView, VenueConsoleFrame,
// VenuePlanLine, VenuePlanDetail, VenueDaysMeasure, VenueUseView, VenueInsightsView, VenueStaffLine, VenueInvitationLine,
// VenueTeamView, VenueAccountView, VenueRecordEntry, VenueRecordPage, GiveOutcome, VenueHandover, and the VENUE_*_KEYS for each.

// review-fixture.ts (section 7.5)
export const REVIEW_STATES = ["resting", "first-run", "owner", "payment-due", "cancelled", "pilot", "issuing-unavailable",
  "email-unavailable", "email-held", "limit-reached", "use-counted", "viewer", "given", "loading"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
export type ReviewConsole = Readonly<{ frame: VenueConsoleFrame; plans: readonly VenuePlanLine[];
  details: Readonly<Record<string, VenuePlanDetail>>; insights: VenueInsightsView;
  team: VenueTeamView | null; account: VenueAccountView | null; record: VenueRecordPage | null;
  given: ReadonlyArray<VenuePlanLine> | null }>;                    // the given page's lines, in request order; given state only:
                                                                    // p-10 alone (the lab's justGivenId, a code plan ready to hand over), a resting
                                                                    // plan, so its id is a key of reviewVenueConsole("resting").details; one line,
                                                                    // because a give writes one made time and no email line in this build (D47)
export const REVIEW_GIVEN_KEY = "review-given-sample-key";          // request-key shape; in review the given page opens for this key only
export type ReviewAddress = Readonly<{ path: string; lab: string | null; state: ReviewState; place: VenuePlace;
  target: Readonly<{ planId?: string; requestKey?: string }> | null; query: Readonly<Record<string, string>> }>;
export const REVIEW_ADDRESSES: ReadonlyArray<ReviewAddress>;        // the twenty-seven rows of DESIGN.md 7.5, in that order
export function reviewStateFrom(value: unknown): ReviewState;
export function reviewVenueConsole(state?: ReviewState): ReviewConsole;
export function reviewPlanHandover(planId: string): VenueHandover | null;   // the invented codes for the waiting plans p-07 to p-11, typed by
                                                                            // hand; never part of ReviewConsole. VenueHandover is the one exempt
                                                                            // response of DESIGN.md 6.1 rule 2, so it has no builder and P16 does not
                                                                            // cover it. The one-plan page passes it as reviewHandover (D62)
// No reviewGiven: the given state is the live given page at /app/venue/given/review-given-sample-key?state=given (D47).
// The batch layout has no review address; loadGiven is tested on a batch of three in read.test.ts. review-fixture.test.ts:
// the given lines are p-10 alone, and every given line has delivery code, state ready and the same madeAt; reviewPlanHandover answers for plans waiting
// in the resting state and null for the started p-05 and an unknown id (D62).
// payment-due, cancelled and pilot use the owner persona; resting's emailAvailable follows PLAN_EMAIL_ALLOWED; email-held
// sets it true and is the one state where email actions are offered (the email choice, the preview, resend and correction on
// p-07 and p-09). Plan lines keep their delivery and state in every state, as the lab's fixture.js draws them, so resting shows
// p-09 as send_failed and p-07 with sendUnconfirmed, with nothing offered. review-fixture.test.ts: outside email-held, canResend
// and canCorrectAddress are false on every plan detail; in email-held they are true on p-09 (D46)
```

`model.ts` edits: `VENUE_EVENT_KINDS` (`:267-280`) gains six kinds; `EVENT_PAYLOAD_KEYS` (`:287-300`) gains their keys; `VenuePlanView.sharedTimeline` becomes `null`; `venueRate` (`:259-263`) also withholds when the numerator is under three (body in section 6.3).

**Consumes.** Existing `model.ts` exports used as they are: `VenueRole`, `VenueAction`, `VenueStanding`, `VenueEventKind`, `venueRoleCan` (`model.ts:50`), `wouldLeaveNoOwner`, `deriveVenuePlanState`, `canWithdrawPlan`, `resendAvailableAtMs`, `normalisePlanLabel` (`:138-143`), `safeVenueEventPayload`, `collectKeys`, `VENUE_FORBIDDEN_KEY_PATTERN`, `MAX_PLANS_PER_REQUEST` (`:130`); `VENUE_EDITION_COUPLE_ACCESS_DAYS` (`src/lib/venue-access-term.ts:40`).

**Done when.** Each of the seven test files passes with the single-file command (`policy.test.ts`, `result.test.ts`, `view-model.test.ts`, `invitation-token.test.ts`, `model.test.ts`, `flags.test.ts`, `review-fixture.test.ts`), with the cases of `DESIGN.md` 9.2, then `corepack pnpm typecheck` and `corepack pnpm lint`. The Linux CI close is WP-BASE's first green run of `test:venue-console-packages` (rule 3, D58).

---

## WP-BASE. The server's foundation

**Purpose.** Scope and handles, refusals and the one lock retry, ids, the record writer, the two mailers, the write wrapper's logic, the shared test fixture, the structure pins, and the interim package stage that gives every package from WP-BASE onward a Linux CI run at its own head before registration (WP-DB and WP-RULES close on its first green run; rule 3).

**Files owned.** Creates, in `src/server/venue-console/`: `scope.ts`, `failure.ts`, `ids.ts`, `events.ts`, `mailer.ts`, `write.ts`, `test-support.ts`, `structure-server.test.ts`, `structure-ui.test.ts`, `roles.test.ts`, `events.test.ts`, `mailer.test.ts`; and `scripts/venue-console/run-package-tests.mjs`. Edits `package.json` and `scripts/app-test-stages.json` for the interim script and stage only (`DESIGN.md` 9.6, item 0): `test:venue-console-packages` runs the runner, which finds every `*.test.ts` under `src/lib/venue-console/`, `src/server/venue-console/`, `src/lib/venue-directory/` and `src/server/venue-directory/`, plus `src/server/venue-issuance/store-once.test.ts` and `src/app/redeem/continue/redeem-handoff.test.ts`, leaves out `structure-server.test.ts`, `structure-ui.test.ts`, `registration.test.ts` and `rehearsal.test.ts`, and runs the rest with the hook and `--test-concurrency=1`; it also runs `scripts/db/venue-console-migration.test.mjs` with plain `node --test` (WP-REGISTER still moves that file into `db:contract`), runs `structure-server.test.ts` with the global pins only (`--test-name-pattern="^P(1|4|6|7|8|11|12|18)\b"`, prohibitions that pass at any head), and runs `node scripts/venue-console/run-rehearsal.mjs` when that file exists, so WP-PROOFS' rehearsal runs at its own head. The runner does not pick pins by whether their files exist; each server package's own halves, and P9, first run at WP-REGISTER's head (rule 3, D58). Its stage goes right after the venue-console stage (`scripts/app-test-stages.json:340-343`). Its first green Linux CI run is also the CI close of WP-DB and WP-RULES, which come before it (rule 3, D58). Edits `.github/workflows/verify.yml` only if the measured margin needs it (D56, below).

**Depends on.** WP-DB, WP-RULES.

**Import rule (section 3.2).** Every file starts with `import "server-only"`. May import `@/lib/venue-console/*`, `@/server/db/schema`, `drizzle-orm` and what its row allows. May not import `@/server/db`, `@/server/auth`, `@clerk/*`, `next/*`, either `service-auth`, anything under `@/modules/`, or the tables `workspaces`, `workspaceMembers`, `pendingInvites`.

**Exports (copied from section 3.2).**

```ts
// scope.ts
export type VenueDb = LibSQLDatabase<typeof schema>;
export type VenueTx = Parameters<Parameters<VenueDb["transaction"]>[0]>[0];
export type VenueReader = Pick<VenueDb, "select">;
declare const organisationHandle: unique symbol;
export type OrganisationHandle = Readonly<{ [organisationHandle]: true; organisationId: string }>;
export type VenueScope = OrganisationHandle & Readonly<{ memberId: string; userId: string; role: VenueRole }>;
export async function resolveVenueScope(reader: VenueReader, userId: string): Promise<VenueScope | null>;
export async function reproveVenueScope(reader: VenueReader, scope: VenueScope, action: VenueAction): Promise<VenueScope>;
export async function resolveOrganisationBySponsor(reader: VenueReader, sponsorId: string): Promise<OrganisationHandle | null>;   // directory only
export function inOrganisation(column: SQLiteColumn, handle: OrganisationHandle, ...extra: Array<SQL | undefined>): SQL;

// failure.ts
export class VenueRefusal extends Error { readonly reason: string; readonly detail: Readonly<{ field?: string; retryAt?: number; left?: number; limit?: number }>; }
export function refuse(reason: string, detail?: VenueRefusal["detail"]): never;
export async function withLockRetry<T>(work: () => Promise<T>): Promise<T>;
export function logVenueFailure(area: string, error: unknown): void;

// ids.ts
export function newOrganisationId(): string;   // "org_" + 24 hex
export function newMemberId(): string;         // "om_"  + 24 hex
export function newInvitationId(): string;     // "oi_"  + 24 hex
export function newPlanId(): string;           // "op_"  + 24 hex
export function newEventId(): string;          // "oe_"  + 24 hex
export function derivedEventId(...parts: string[]): string;
export function newIssuanceId(): string;       // "vi-"  + 32 hex
export function newLicenceCodeId(): string;    // "vlc-" + 32 hex
export function newSendAttemptId(): string;    // 24 hex
export function newRequestKey(): string;       // 24 base64url characters

// events.ts
export type VenueActor = { kind: "member"; userId: string } | { kind: "hq" } | { kind: "system" } | { kind: "couple" };
export type VenueEventInput = Readonly<{ kind: VenueEventKind; actor: VenueActor; at: number; planId?: string; subjectUserId?: string;
  payload?: Readonly<Record<string, unknown>>; occurredOn?: string; id?: string }>;
export async function recordVenueEvent(tx: Pick<VenueDb, "insert">, organisation: OrganisationHandle, input: VenueEventInput): Promise<void>;

// mailer.ts
export type VenueMailer = Readonly<{ configured: boolean;
  send(args: { to: string; subject: string; html: string; text: string }): Promise<{ accepted: boolean; timedOut: boolean }> }>;
export const MAILER_TIMEOUT_MS = 30_000;
export function createVenueMailer(send = sendEmail, configured = emailConfigured, env = process.env): VenueMailer;
// staff invitation email; configured = configured && !env.RESEND_BCC_DEV && env.VENUE_STAFF_EMAIL_ENABLED === "true" (D49;
// unset everywhere, setting it is founder step F22); accepted = ok && id && id !== "dev-no-resend";
// send races a MAILER_TIMEOUT_MS timer and a timeout answers { accepted: false, timedOut: true }
export function createPlanMailer(send = sendEmail, configured = emailConfigured, env = process.env): VenueMailer;
// couple email: configured = PLAN_EMAIL_ALLOWED && configured && !env.RESEND_BCC_DEV (PLAN_EMAIL_ALLOWED is false in this
// build; the staff switch plays no part).
// Both factories: when the computed configured is false, send answers { accepted: false, timedOut: false } at once and never
// calls the injected send, so a caller that forgets to check configured still sends nothing (D49, after the closure review).
// mailer.test.ts: "an unconfigured mailer never calls send", for both factories, each with a spy send, configured true, and an
// env with no VENUE_STAFF_EMAIL_ENABLED or with RESEND_BCC_DEV set. Only the give and send actions and src/app/app/venue/_lib/open.ts (the frame's
// emailConfigured) use it; never read.ts, open-page.ts, invitations.ts, staff-email.ts or the directory

// write.ts
export type WriteContext = Readonly<{ demo: boolean; writesAllowed: boolean; scope: () => Promise<VenueScope | null> }>;
export async function runVenueWrite<T>(context: WriteContext, action: VenueAction, work: (scope: VenueScope) => Promise<T>): Promise<VenueResult<T, string>>;

// test-support.ts (imported by tests only, pin P18)
export type CapturingMailer = VenueMailer & Readonly<{ outbox: Array<{ to: string; subject: string; html: string; text: string }>;
  refuseNext(count?: number): void; setConfigured(configured: boolean): void }>;
export type FixtureVenue = Readonly<{ organisation: OrganisationHandle; sponsorId: string; owner: VenueScope; coordinator: VenueScope; viewer: VenueScope }>;
export type ConsoleFixture = Readonly<{ db: VenueDb; env: Record<string, string>; mailer: CapturingMailer;
  clock: { now(): number; advance(ms: number): void }; a: FixtureVenue; b: FixtureVenue; close(): Promise<void> }>;
export async function consoleFixture(options?: { allowance?: number }): Promise<ConsoleFixture>;
// always WAL, asserted; parents inserted before children (foreign keys may be on); ConsoleFixture also carries
// secondConnection(): Promise<VenueDb>, a second client on the same file for two-writer cases
export async function addUser(db: VenueDb, input: { email: string; name: string | null }): Promise<string>;
export async function addMember(db: VenueDb, organisation: OrganisationHandle, userId: string, role: VenueRole): Promise<VenueScope>;
export async function seedPlanRow(db: VenueDb, organisation: OrganisationHandle, row: Partial<typeof organisationPlans.$inferInsert>): Promise<string>;
export async function seedEventRow(db: VenueDb, organisation: OrganisationHandle, input: VenueEventInput): Promise<void>;
export async function claimAsCouple(db: VenueDb, code: string, couple: { email: string }): Promise<{ userId: string; projectId: string }>;
// creates the couple's user and an owned project through insertOwnedProjectInTransaction, then claimCompEntitlement;
// the one console file allowed to touch project tables, and only here (P7, P10 and P18 exempt it by name)
export async function snapshotTables(db: VenueDb): Promise<string>;
export async function countStatements<T>(db: VenueDb, work: () => Promise<T>): Promise<{ result: T; statements: number }>;
// wraps execute and batch on the client and also client.transaction, so statements inside each Transaction count;
// BEGIN, COMMIT and ROLLBACK are not counted; a self-check in events.test.ts expects 3 for a known three-statement transaction
```

**Consumes.** WP-DB's five tables; WP-RULES' types, `venueRoleCan`, `safeVenueEventPayload`, `VenueResult`, `VENUE_REFUSAL_TEXT`; existing `opLog` (`src/server/operational-log.ts:101-120`), `sendEmail` and `emailConfigured` (`src/server/email.ts:12`), `freshFileDb()` (`src/server/db/memory-test-db.ts:75`, returning `{ client, db, cleanup }` at `:89-92`), `byWorkspace` as the model for `inOrganisation` (`src/server/db/tenant.ts:28-43`), the retry loop at `src/server/venue-issuance/store.ts:59-67` (copied, as it is private).

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/roles.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/events.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/mailer.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|9|11|12|18)\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
The two structure files are written in full, with all twenty-four pins of `DESIGN.md` 9.1 between them, each in the file its row names and each its own subtest named by id and half ("P3 code-custody", "P3 directory", "P10 plans", "P10 members", "P10 organisations", "P12 console", "P12 directory", "P20 session", "P20 directory", "P21 pages", "P21 components", "P24 open", "P24 write"; a pin with no halves is one subtest named by its id): `structure-server.test.ts` holds P1 to P13, P15 to P20 and P24, and `structure-ui.test.ts` holds P14, P21, P22 and P23 (D43). "P12 console" bans `node:crypto` under `src/lib/venue-console/`; "P12 directory" allows it under `src/lib/venue-directory/`, where `protocol.ts` and `service-auth.ts` use it. The pins over files from later packages fail until those land (P19 among them; P14 requires the twelve files of `DESIGN.md` 7.1 to exist). P7 forbids importing the project tables and naming them in SQL after `FROM`, `JOIN`, `INTO` or `UPDATE`, not the word "notes"; `test-support.ts` is exempt from P7, P10 and P17 by name. P17 is one subtest named "P17", a negative scan with no halves, so it passes before the allowed files exist: no non-test file under `src/server/venue-console/`, nor `src/server/actions/venue-console.ts`, contains `recipientEmail` or `recipient_email` except `issue.ts`, `send.ts`, `read.ts` and `retention.ts`; under `src/lib/venue-console/` only `view-model.ts`, `review-fixture.ts` and `model.ts` may; pages and screens never contain `recipient_email` and read `recipientEmail` only as the view key of a `VenuePlanDetail` (`DESIGN.md` 9.1). `mailer.test.ts` holds "the staff mailer is unconfigured unless `VENUE_STAFF_EMAIL_ENABLED` is exactly `true`" and "an unconfigured mailer never calls send" beside its other cases (D49).

The interim stage passes on Linux CI at WP-BASE's head, and the receipt names the verify job's duration on that run and the margin under its thirty-minute timeout, and says that this first green run is the Linux CI close of WP-DB and WP-RULES (D58). When the margin is under five minutes, WP-BASE moves the console's stages into a job of their own in `.github/workflows/verify.yml`, with the same setup steps, instead of raising the timeout, and keeps the workflow's own contract test step (`verify.yml:29-30`) green (D56).

---

## WP-PLANS. Plans

**Purpose.** Give, withdraw, reveal, send, reconcile, plan edits, and the issuance store's split into a retrying and a single-attempt entry.

**Files owned.**
- Creates, in `src/server/venue-console/`: `code-custody.ts`, `issue.ts`, `withdraw.ts`, `handover.ts`, `send.ts`, `plan-email.ts`, `reconcile.ts`, `plan-edits.ts`, `issue-gate.test.ts`, `issue-atomicity.test.ts`, `idempotent-retry.test.ts`, `withdraw.test.ts`, `send.test.ts`, `plan-email.test.ts`, `handover.test.ts`, `reconcile.test.ts`, `plan-edits.test.ts`; and `src/server/venue-issuance/store-once.test.ts`.
- Edits: `src/server/venue-issuance/store.ts` (section 3.3), in its own commit.

**Depends on.** WP-BASE.

**Exports (copied from sections 3.2 and 3.3).**

```ts
// src/server/venue-issuance/store.ts (lines 16 to 56 unchanged)
export async function executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>;
export async function executeVenueIssuanceOnce(database: Pick<VenueIssuanceDb, "transaction">, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>;

// code-custody.ts
export async function readCodeForDelivery(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }, now: number): Promise<string>;
// called with the open transaction; refuses ("already_started" or "already_withdrawn") unless the code is still available
export async function readCanonicalState(reader: VenueReader, plan: { issuanceId: string; licenceCodeId: string }, now: number):
  Promise<{ capacity: PlanCapacity; startedAtMs: number | null }>;   // milliseconds from the Drizzle Date (row.startedAt.getTime()), never seconds
export async function readManifestFor(reader: VenueReader, issuanceId: string): Promise<{ manifestHash: string; environment: "internal_test" | "production" }>;

// issue.ts
export type GiveDeps = Readonly<{ env: Readonly<Record<string, string | undefined>>; mailer: VenueMailer; now: number }>;
export async function givePlans(database: VenueDb, scope: VenueScope, raw: unknown, deps: GiveDeps): Promise<GiveOutcome>;
// never throws after the commit: every send is caught on its own (DESIGN 5.2), so a committed batch always comes back whole;
// an email line whose sendState is still "none" is "not sent yet" on screen, derived from the line with no extra key.
// deps.mailer is createPlanMailer() from the action (unconfigured in this build, so email plans answer email_unavailable)

// withdraw.ts
export async function withdrawPlan(database: VenueDb, scope: VenueScope, planId: string, deps: { env: Readonly<Record<string, string | undefined>>; now: number }): Promise<VenuePlanLine>;

// handover.ts
export function redeemLink(code: string): string;
export async function revealHandover(database: VenueDb, scope: VenueScope, planId: string, deps: { now: number }): Promise<{ code: string; link: string }>;

// send.ts
export async function deliverPlanEmail(database: VenueDb, scope: VenueScope, planId: string, deps: { mailer: VenueMailer; now: number }): Promise<VenuePlanLine>;
export async function correctAddress(database: VenueDb, scope: VenueScope, planId: string, email: unknown, deps: { now: number }): Promise<VenuePlanLine>;

// plan-email.ts
export function buildPlanEmail(input: { label: string; venueName: string; link: string; code: string }): { subject: string; html: string; text: string };

// reconcile.ts
export async function reconcilePlans(database: VenueDb, scope: VenueScope, now: number): Promise<void>;        // never throws
export async function reconcilePlan(database: VenueDb, scope: VenueScope, planId: string, now: number): Promise<void>;   // never throws
export const RECONCILE_HINT_SQL: string;   // the hint of DESIGN.md 5.6: CROSS JOIN from comp_codes, LIMIT 25 pinned equal to RECONCILE_CONFIRM_MAX;
                                           // exported so reconcile.test.ts runs EXPLAIN QUERY PLAN on exactly what production runs

// plan-edits.ts
export async function addWeddingDate(database: VenueDb, scope: VenueScope, planId: string, weddingDate: unknown, deps: { now: number }): Promise<VenuePlanLine>;
```

**Consumes.** WP-BASE (`reproveVenueScope`, `inOrganisation`, `recordVenueEvent`, `withLockRetry`, `refuse`, ids, `VenueMailer`, the fixture); WP-RULES (`decideIssue`, `validateGiveInput`, `eligibilityReference`, `RECONCILE_CONFIRM_MAX`, the rate constants, the view builders); existing `readCode`, `readManifest`, `readback` (`src/server/venue-issuance/canonical.ts:39-83`, `code-custody.ts` only), `APP_ORIGIN` (`src/lib/product-urls.ts:12-15`), `claimCompEntitlement` in tests through `claimAsCouple`.

Constraints: the store's text may not contain `venue-console`, `VENUE_CONSOLE_ENABLED`, `@/server/auth`, `@clerk/`, `getCurrentUser`, `getActiveWorkspace` or `cookies()`, comments included (`src/lib/venue-console/flags.test.ts:47-78`). `store.test.ts` is not edited.

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <each of the ten test files above>
corepack pnpm test:venue-issuance
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-console/flags.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P(2|5|19)\b|^P3 code-custody|^P10 plans|^P17\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
`test:venue-issuance` runs the store's own tests unchanged; `store-once.test.ts` is added to that script by WP-REGISTER. The `entitlements` read in `code-custody.ts` carries the `// isolation-ok:` waiver of `DESIGN.md` 8.3. `issue-atomicity.test.ts` holds the ceiling case: a 25-plan give runs at most 285 statements (281 by `DESIGN.md` 5.2). The cases of `DESIGN.md` 9.1 for `send.test.ts`, `withdraw.test.ts`, `handover.test.ts` and `reconcile.test.ts` include the review's additions: the send claim counted in the hourly limit, the mailer timeout and `unconfirmed`, the correction that clears a claim, the HQ-withdrawn and claimed plans, reveal inside one transaction, the reconcile hint's `EXPLAIN` and the millisecond pin. `plan-email.test.ts` holds the shared ban list of `DESIGN.md` 3.1 against the email's subject, text and HTML, `/licen[cs]e/i` and `/GDPR|complian/i` included (D52).

---

## WP-STAFF. Staff

**Purpose.** Members, invitations (mint, hash, send, accept, cancel), and asking for more plans.

**Files owned.**
- Creates, in `src/server/venue-console/`: `members.ts`, `invitation-secret.ts`, `invitations.ts`, `staff-email.ts`, `more-plans.ts`, `last-owner.test.ts`, `invitations.test.ts`, `more-plans.test.ts`.
- Edits: `src/server/venue-never-a-collaborator.test.ts` (9.5).

**Depends on.** WP-BASE. Deliver `writeOwnerInvitation` and `sendInvitationEmail` first: WP-DIR calls them.

**Exports (copied from section 3.2).**

```ts
// members.ts
export async function changeMemberRole(database: VenueDb, scope: VenueScope, memberRef: string, role: unknown, deps: { now: number }): Promise<VenueStaffLine>;
export async function removeMember(database: VenueDb, scope: VenueScope, memberRef: string, deps: { now: number }): Promise<void>;
export async function promoteToOwnerFromHq(tx: VenueTx, organisation: OrganisationHandle, memberId: string, now: number): Promise<void>;
// accept only (DESIGN 5.9, step 8.3): an HQ owner invitation accepted by a current member makes that member an owner

// invitation-secret.ts
export function mintInvitationSecret(): { token: string; tokenHash: string };
export function hashInvitationToken(token: unknown): string | null;

// invitations.ts
export async function inviteStaff(database: VenueDb, scope: VenueScope, input: unknown, deps: { mailer: VenueMailer; now: number }): Promise<VenueInvitationLine>;
export async function cancelInvitation(database: VenueDb, scope: VenueScope, invitationRef: string, deps: { now: number }): Promise<void>;
export async function previewInvitation(reader: VenueReader, token: unknown, now: number): Promise<{ state: "open"; venueName: string; role: VenueRole } | { state: "gone" }>;
export async function acceptInvitation(database: VenueDb, input: { token: unknown; userId: string; clerkId: string; verifiedEmail: string }, deps: { now: number }): Promise<{ next: string }>;
// one immediate transaction; step 0 checks the account-deletion fence inside it; a repeated accept by the same member succeeds;
// refused with switched_off while the console's writes are closed (the row is kept)
export async function writeOwnerInvitation(tx: VenueTx, organisation: OrganisationHandle, email: string, now: number): Promise<{ token: string; invitationId: string }>;   // directory only

// staff-email.ts
export function buildInvitationEmail(input: { venueName: string; role: VenueRole; link: string }): { subject: string; html: string; text: string };
export async function sendInvitationEmail(database: VenueDb, organisation: OrganisationHandle, invitationId: string, to: string, token: string,
  venueName: string, role: VenueRole, deps: { mailer: VenueMailer; now: number }): Promise<boolean>;

// more-plans.ts
export async function askForMorePlans(database: VenueDb, scope: VenueScope, deps: { now: number }): Promise<{ askedOn: string }>;
```

**Consumes.** WP-BASE (`createVenueMailer` for staff email, never `createPlanMailer`); WP-RULES (`isOrganisationInvitationToken`, `INVITATION_TTL_MS`, `INVITATION_RESEND_COOLDOWN_MS`, `INVITE_MAX_PER_HOUR`, `MAX_MEMBERS`, `MAX_PENDING_INVITATIONS`, `wouldLeaveNoOwner`, `staffDisplayName`); existing `generateShareSecret()` (`src/server/share-token.ts:72-74`).

**Refusals.** The two abuse guards are separate reasons, not a team capacity: `member_cap` ("This venue has reached the most people the console allows. Remove someone first.") and `invitation_cap` ("There are 20 invitations waiting. Cancel one first."). HQ question 2 (seats) is open; there is no seat limit. The invitation send uses a send claim (`send_claimed_at`) so two invites of one address while the first email is in flight send once.

**Constraint on the collaborator test.** Stage 23 runs `src/server/venue-never-a-collaborator.test.ts` with `node --import tsx --test` and no `register-server-only` hook. Cases added there use only `freshMemoryDb` or `freshFileDb` from `./db/memory-test-db`, raw SQL on the 0048 tables, `readFileSync` source reads, and `@/lib/venue-console/invitation-token`; they import nothing from `src/server/venue-console/`, `src/components/app/venue/`, `next` or `@clerk`. "A project token never reaches the venue component" is a source read of `src/app/invite/[token]/page.tsx` checking that the `isOrganisationInvitationToken` branch comes before `loadInvitePreview`. The behavioural proof is in `invitations.test.ts`.

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/last-owner.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/invitations.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/more-plans.test.ts
node --import tsx --test src/server/venue-never-a-collaborator.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P10 members" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
The token-hash lookups in `previewInvitation` and `acceptInvitation` carry the `// isolation-ok:` waivers of `DESIGN.md` 8.3. `invitations.test.ts` holds the shared ban list of `DESIGN.md` 3.1 against the invitation email's subject, text and HTML (D52), and a case in which `inviteStaff`, built with the real `createVenueMailer()` and no `VENUE_STAFF_EMAIL_ENABLED`, answers `email_unavailable` and mints nothing (D49).

---

## WP-DIR. HQ's directory

**Purpose.** HQ's one signed route: provision a venue, set its terms, invite an owner, read the organisation and its plans. Copied from the issuance trio, never by editing it.

**Files owned.** Creates: `src/lib/venue-directory/protocol.ts`, `protocol.test.ts`, `service-auth.ts`, `service-auth.test.ts`, `golden-vector.json` (`DESIGN.md` 9.3, D53: one invented body, an invented 32-character test secret that signs nothing real, an epoch, a time and the three expected headers; `service-auth.test.ts` asserts "the golden vector signs to its recorded headers", and WP-HQ keeps a byte-identical copy in Studio); `src/server/venue-directory/store.ts`, `handler.ts`, `store.test.ts`; `src/app/api/internal/venue-directory/route.ts`. Edits nothing.

**Depends on.** WP-BASE; `writeOwnerInvitation` and `sendInvitationEmail` from WP-STAFF. The protocol, the signature and the handler can start at once.

**Exports (copied from section 3.4).**

```ts
// src/lib/venue-directory/protocol.ts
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
export function parseDirectoryCommand(value: unknown): DirectoryCommand;
// exact key sets; allowance an integer 0 to 10000; startsAt and endsAt through a local windowInstant (a safe integer, greater than 0,
// at most 8e15, copied from protocol.ts:47-48) with startsAt < endsAt; revision a safe integer from 1 to 2147483647,
// so every accepted terms block also passes parseManifest (property test)
export function directoryCommandHash(command: Extract<DirectoryCommand, { operation: "provision" }>): string;
// protocol.ts is pure apart from node:crypto (for directoryCommandHash), as src/lib/venue-issuance/protocol.ts is, and
// service-auth.ts uses node:crypto for its HMAC (synchronous; Web Crypto cannot stand in). Pin "P12 directory" allows node:crypto
// under src/lib/venue-directory/; "P12 console" still forbids it under src/lib/venue-console/ (DESIGN.md 3.4, 9.1)

// src/lib/venue-directory/service-auth.ts
export type DirectoryAuth = { secret: string; keyEpoch: string; otherSecrets: ReadonlyArray<string | undefined> };
export function validDirectoryAuth(config: DirectoryAuth): boolean;
export function signDirectoryRequest(body: string, config: DirectoryAuth, now?: number): Record<string, string>;   // tests and the rehearsal only
export function verifyDirectoryRequest(request: Request, body: string, config: DirectoryAuth, now?: number): boolean;

// src/server/venue-directory/store.ts
export type DirectoryDeps = Readonly<{ mailer: VenueMailer; now: number; signedAt: number }>;
export async function executeVenueDirectory(database: VenueDb, raw: DirectoryCommand, environment: IssuanceEnvironment, deps: DirectoryDeps): Promise<DirectoryOrganisation | DirectoryPlans>;

// src/server/venue-directory/handler.ts
export type VenueDirectoryService = { database: VenueDb; auth: DirectoryAuth; environment: IssuanceEnvironment; enabled: boolean; consoleOpen: boolean; mailer: VenueMailer; now?: () => number };
export async function handleVenueDirectory(request: Request, service: VenueDirectoryService): Promise<Response>;

// src/app/api/internal/venue-directory/route.ts: POST only, dynamic "force-dynamic", runtime "nodejs".
// enabled = VENUE_DIRECTORY_ENABLED === "true" && VENUE_ISSUANCE_ENVIRONMENT is "internal_test" or "production".
// consoleOpen = resolveVenueConsoleGate(env).writesAllowed, written as the one property
// consoleOpen: resolveVenueConsoleGate(process.env).writesAllowed; the route's only read of the console switch, never feeding
// enabled or the 503 (P13). The store sends only when consoleOpen && deps.mailer.configured; otherwise provision and
// invite_owner write their rows, clear the claim, send no email and read "unsent" (DESIGN.md 5.13). Once both hold,
// invite_owner replaces an unsent invitation and sends it with a rotated token.
// invite_owner to an address that holds a staff invitation replaces it; a replay inside the cooldown or with a live send claim sends nothing.
// mailer = createVenueMailer() (staff email), never createPlanMailer.
// auth = { secret: VENUE_DIRECTORY_SECRET, keyEpoch: VENUE_DIRECTORY_KEY_EPOCH, otherSecrets: [VENUE_ISSUANCE_SECRET, SPONSOR_USAGE_SERVICE_SECRET, SPONSOR_REPORT_ASSERTION_SECRET] }.
```

**Consumes.** WP-BASE (`resolveOrganisationBySponsor`, `recordVenueEvent`, `derivedEventId`, ids, `VenueMailer`); WP-STAFF (`writeOwnerInvitation`, `sendInvitationEmail`); WP-RULES (`allowanceYear`, `countedInYear`); existing parsers and patterns in `src/lib/venue-issuance/protocol.ts:71-73`, `readManifest` and `readback` (`canonical.ts`), and the check order of `src/server/venue-issuance/handler.ts:8-34`. No proxy change: `/api/internal/(.*)` is already public to Clerk (`src/proxy.ts:180`). The directory imports nothing from authentication and never reaches `session.ts` (P13, P20).

**Constraint (P13).** `protocol.ts`, `service-auth.ts`, `store.ts` and `handler.ts` never mention `VENUE_CONSOLE_ENABLED`, `isVenueConsoleEnabled`, `resolveVenueConsoleGate` or `venue-console/flags`. `route.ts` imports `resolveVenueConsoleGate` and calls it exactly once, in `consoleOpen: resolveVenueConsoleGate(process.env).writesAllowed`. `store.test.ts` also holds "with the console open and the mailer `createVenueMailer(spySend, true, {})`, provision and invite_owner leave the spy uncalled and read unsent" (D49).

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-directory/protocol.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-directory/service-auth.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-directory/store.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-console/flags.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P13\b|^P3 directory|^P10 organisations|^P20 directory" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```

---

## WP-READS. Reads and insights

**Purpose.** Every venue-facing read, the insights view with its withholding, and the use read (built and tested, shown to no venue while `USE_MARKS_SHOWN` is false).

**Files owned.** Creates, in `src/server/venue-console/`: `read.ts` (with `loadGiven`, D47), `insights.ts`, `use-read.ts`, `read.test.ts`, `suppression.test.ts`, `use-read.boundary.test.ts`. Edits nothing.

**Depends on.** WP-BASE. Its tests seed rows through `test-support.ts`, so it does not wait for WP-PLANS.

**Exports (copied from section 3.2).**

```ts
// read.ts
export async function loadFrame(database: VenueDb, scope: VenueScope, deps: { env: Readonly<Record<string, string | undefined>>; emailConfigured: boolean; now: number }): Promise<VenueConsoleFrame>;
export async function loadPlans(reader: VenueReader, scope: VenueScope, now: number): Promise<ReadonlyArray<VenuePlanLine>>;
export async function loadPlan(reader: VenueReader, scope: VenueScope, planId: string, now: number): Promise<VenuePlanDetail | null>;
export async function loadGiven(reader: VenueReader, scope: VenueScope, requestKey: string, now: number): Promise<ReadonlyArray<VenuePlanLine> | null>;
// the plans made under that request key in the scope's venue, in request order, built as loadPlans builds them;
// null for a key with no plans in this venue, so another venue's key reads exactly as a key nobody used (D47)
export async function loadTeam(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueTeamView>;
export async function loadAccount(reader: VenueReader, scope: VenueScope, now: number): Promise<VenueAccountView>;
export async function loadRecord(reader: VenueReader, scope: VenueScope, page: { before: string | null }): Promise<VenueRecordPage>;
// before is an oe_ id, accepted only when it matches /^oe_[0-9a-f]{24}$/ and resolves inside the scope, else the first page;
// ORDER BY created_at DESC, id DESC LIMIT 51; older is the id of the 50th entry shown, never a time

// insights.ts and use-read.ts
export async function loadInsights(reader: VenueReader, scope: VenueScope, deps: { env: Readonly<Record<string, string | undefined>>; now: number }): Promise<VenueInsightsView>;
export function shownInsights(counts: InsightCounts, use: VenueUseView): VenueInsightsView;
export function shownUse(input: ShownUseInput): VenueUseView;
export function useCaptureOn(env: Readonly<Record<string, string | undefined>>): boolean;
export function useCountedFrom(env: Readonly<Record<string, string | undefined>>): string | null;
export async function readUse(reader: VenueReader, scope: VenueScope, periods: ReadonlyArray<{ label: string; fromMs: number; toMs: number }>):
  Promise<ReadonlyArray<{ label: string; couples: number }>>;
```

**Consumes.** WP-BASE (`inOrganisation`, the fixture, `countStatements`); WP-RULES (view builders, `shownRecipient`, `staffDisplayName`, `issuingStatus`, `standingShownTo`, `placesFor`, `venueRate`, `USE_MARKS_SHOWN` and the use constants, `resolveVenueIssuanceSwitch`); existing capture conditions (`src/server/sponsored-use/capture.ts:15-18`, `:42`). The use statement guards its join with `CASE WHEN json_valid(c.notes) THEN json_extract(...) END` (section 6.3).

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/read.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/suppression.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/use-read.boundary.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P16\b|^P17\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
`read.test.ts` holds "loadGiven returns a give's lines in request order, the same lines `loadPlans` builds for them, and null for a key with no plans" (a batch of three and a give of one); `tenant-isolation.test.ts` (WP-PROOFS) adds "another venue's request key gives no given lines". The frame's `emailConfigured` is passed in by `src/app/app/venue/_lib/open.ts` from `createPlanMailer().configured` (false in this build); `read.ts` never imports `createPlanMailer`. A plan whose grant was erased before the console saw the start reads as started on the UTC day of `start_observed_at` (D35).

---

## WP-ERASE. Erasure, export and retention

**Purpose.** Account erasure clears a person from every console table without breaking a venue or a couple's plan; the staff member's own export gains an id-free `venueStaff` section; the retention functions exist, tested, and unscheduled.

**Files owned.**
- Creates, in `src/server/venue-console/`: `retention.ts`, `retention.test.ts`, `erasure.test.ts`.
- Edits: `src/server/account-erasure.ts`, `src/server/account-erasure.test.ts`, `src/server/account-unified-erasure.test.ts`, `src/server/account-export.ts`, `src/server/account-export.test.ts`, `src/server/account-unified-export.test.ts` (8.1, 8.2, 9.5).

**Depends on.** WP-DB for the two edited server files; WP-BASE for the three new files. `erasure.test.ts` issues a plan through the existing `executeVenueIssuance` plus `seedPlanRow`, so it does not wait for WP-PLANS.

**Exports (copied from section 3.2).**

```ts
// retention.ts: designed and tested; nothing schedules it.
export async function removeTypedAddresses(database: VenueDb, input: { cutoffMs: number }): Promise<{ removed: number }>;
export async function removeStaleInvitations(database: VenueDb, input: { cutoffMs: number }): Promise<{ removed: number }>;
```

`account-erasure.ts` gains four statements over the console tables (section 8.1); `account-export.ts` gains the `venueStaff` section of `{ venueName, role, joinedAt }`-style entries with no organisation id, member id, address, label, code id or token hash (section 8.2); its invitations and record reads, by the account's own user id, carry the `// isolation-ok:` waivers of `DESIGN.md` 8.3, and its memberships read is the gate's membership lookup.

**Consumes.** WP-DB's tables; WP-BASE's fixture (`seedPlanRow`, `claimAsCouple`, `snapshotTables`); existing `executeVenueIssuance` (`src/server/venue-issuance/store.ts:13`), `eraseAccountData` (`src/server/account-erasure.ts:164`).

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/retention.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/erasure.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test src/server/account-erasure.test.ts src/server/account-unified-erasure.test.ts src/server/account-export.test.ts src/server/account-unified-export.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/lib/venue-console/flags.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P17\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
```
Six test files in all: the two new ones and the four existing ones. The existing ones run as their own scripts run them, with the hook and without `--test-concurrency=1` (the stage at `scripts/app-test-stages.json:215-217` for three of them, `test:project-drive` at `package.json:59` for `account-unified-erasure.test.ts`, read on 3 December 2026). The paired `test:venue-rehearsal` must be unaffected. Its runner throws without `--studio-root` and a Studio checkout holding `src/lib/account/instrumentation/usage-fixture.cjs` (`scripts/sponsored-use/run-venue-rehearsal.mjs:7-10`), so either make a detached Studio checkout at the CI-pinned ref and run it:

```
git -C <studio repo> worktree add --detach <path> 4ed9be64be4f351c5a3e7aa2b396e92d9be570bf
corepack pnpm --dir <path> install --frozen-lockfile
corepack pnpm test:venue-rehearsal --studio-root <path>
```

or, if storage or memory does not allow it, cite the "Actual Venue payment-evidence to use and erasure rehearsal" step of `.github/workflows/verify.yml` (`:70-73`) on the draft PR head. The current Studio main checkout is not a stand-in for the pinned ref. The erasure and export edits need 0048 wherever they run: deployed to a database without it, every erasure and export fails and rolls back, which is why the release order in `DESIGN.md` 2.5 is binding. Erasure of a sole owner leaves the venue with no owner until HQ's `invite_owner`; a couple erased before the console saw the start reads as an ordinary start (D35).

---

## WP-ACTIONS. Session, actions and the page opener

**Purpose.** The session bridge, the one actions file and the page opener, with the opener's logic in a server module a test can drive directly (D50). Nothing here imports a screen component, so it never waited on the founder's look lock.

**Files owned.**
- Creates: `src/server/venue-console/session.ts`; `src/server/venue-console/open-page.ts` (`resolveVenuePage`, `venueEntryVisible`) and `src/server/venue-console/open-page.test.ts` (`DESIGN.md` 9.1); `src/server/actions/venue-console.ts`; `src/app/app/venue/_lib/open.ts`.
- Edits: nothing.

**Depends on.** WP-RULES (types, the review fixture with `REVIEW_ADDRESSES` and `REVIEW_GIVEN_KEY`, `VENUE_SCREEN_TEXT`, `VENUE_REFUSAL_TEXT`) and WP-BASE (`scope.ts`, `write.ts`, `mailer.ts`, `ids.ts`). Written against the signatures of WP-PLANS, WP-STAFF and WP-READS; typechecks in full once those three land. `open-page.test.ts` needs `reconcile.ts` (WP-PLANS) and `read.ts` (WP-READS), so it passes once both land.

**Exports (copied from `DESIGN.md` sections 3.2, 3.5 and 7.3).**

```ts
// session.ts: the one console file that may import @/server/auth and @/server/db.
export async function currentVenueScope(): Promise<VenueScope | null>;   // getCurrentUser() (auth.ts:57) then resolveVenueScope(db, userId); React cache()

// src/server/actions/venue-console.ts ("use server"). Not exported: withVenueWrite, redirectWithResult and giveRedirect.
async function withVenueWrite<T, R extends string>(action: VenueAction, work: (scope: VenueScope) => Promise<T>): Promise<VenueResult<T, R>>;
//   = runVenueWrite({ demo: isDemoMode(), writesAllowed: resolveVenueConsoleGate().writesAllowed, scope: currentVenueScope }, action, work),
//     then revalidatePath("/app", "layout") in try/catch on success (DESIGN.md 5.0); pin "P24 write" holds those three arguments
function redirectWithResult(place: string, done: string, result: VenueResult<unknown, string>): never;
//   ok: redirect(place + "?done=" + done); refused: redirect(place + "?refused=" + result.reason). Nothing else reaches the address:
//   no name, no address, no code, no field value, no retryAt, left or limit (the page recomputes those on the server). The one
//   exception is giveRedirect below, which goes to the given page or appends the give's own request key to a refusal.
function giveRedirect(requestKey: string, result: VenueResult<GiveOutcome, string>): never;
//   ok: redirect("/app/venue/given/" + requestKey), with no done key, because that page is the result (D47);
//   refused: redirect("/app/venue/give?refused=" + result.reason), with "&key=" + encodeURIComponent(requestKey) appended only when
//   requestKey matches /^[A-Za-z0-9_-]{16,128}$/; otherwise the key is left out and the Give page mints a new one (DESIGN.md 7.1 step 6)
// Arguments given to .bind are client input: Next encrypts only the variables an inline action closes over (server-actions.md:85),
// so every action checks the shape of its bound argument and resolves it through the venue scope, like any field.

// Plain form actions (decision 41): body = redirectWithResult(place, done, await withVenueWrite<T, R>(action, (scope) => service(...)));
//   givePlansAction alone: body = giveRedirect(requestKey, await withVenueWrite<GiveOutcome, R>(action, (scope) => givePlans(...)))
export async function givePlansAction(requestKey: string, form: FormData): Promise<never>;
//   fields: label, weddingDate, delivery, email, one set per row, at most 25 rows; zipped into rows and handed to givePlans as raw,
//   which validates them (a field count that differs across the four names is invalid)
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
//   field: role. T VenueStaffLine; R "last_owner"; done=role_changed; to /app/venue when the new role cannot open the team page (placesFor)
export async function removeStaffAction(memberRef: string, form: FormData): Promise<never>;              // T null; R "last_owner"; done=removed
//   the four staff actions return to /app/venue/team
export async function askForMorePlansAction(form: FormData): Promise<never>;                            // T { askedOn: string }; R "already_asked"; done=asked; to /app/venue/account
export async function acceptVenueInvitationAction(token: string, form: FormData): Promise<never>;
//   no withVenueWrite: the token is the proof. T { next: string }; R "wrong_address" | "unverified" | "already_member" | "member_cap"
//   calls getCurrentUser() before acceptInvitation (P15, D54), so the person's own workspace exists before the venue row;
//   success: redirect to next (/app/venue); refused: back to /invite/<token>?refused=<reason>,
//   where invitationNotice turns the reason into the sentence the component shows (DESIGN.md 7.1, D61)

// The one island (rule 2 of DESIGN.md 7.3): its result lives in component state, so it returns rather than redirects.
export async function revealHandoverAction(planId: string):
  Promise<VenueResult<{ code: string; link: string }, "already_started" | "already_withdrawn" | "standing_closed">>;

// src/server/venue-console/open-page.ts (DESIGN.md 3.2): the logic of openVenuePage, with no Next and no session (D50)
export type PageContext = Readonly<{ gate: VenueConsoleGate; demo: boolean; env: Readonly<Record<string, string | undefined>>;
  emailConfigured: boolean; now: number; database: VenueDb; scope: () => Promise<VenueScope | null> }>;
export type PageTarget = Readonly<{ planId?: string; requestKey?: string }>;   // the one-plan page passes planId; the given page passes requestKey
export type NotFoundCause = "switched_off" | "no_venue" | "place_not_allowed" | "malformed_id" | "unknown_id";
export type OpenedVenuePage = Readonly<{ frame: VenueConsoleFrame; nowMs: number; plan: VenuePlanDetail | null;
  given: ReadonlyArray<VenuePlanLine> | null;
  requestKey: string | null }> & (                         // the Give page only (place "give" and no target). Live: the ?key= value,
                                                           // with the request-key shape and unspent (any other Give page answers "moved").
                                                           // Review: newRequestKey(), key ignored. Null on the given page, which passes
                                                           // target.requestKey and never reads ?key=
  | Readonly<{ sample: true; review: ReviewConsole; state: ReviewState }>
  | Readonly<{ sample: false; scope: VenueScope }>);
export type PageAnswer =
  | Readonly<{ kind: "open"; page: OpenedVenuePage }>
  | Readonly<{ kind: "moved"; goTo: string }>              // the live Give page only (place "give" and no target; never the given page,
                                                           // never in review). A spent key: /app/venue/given/<that key>; no key,
                                                           // more than one, or a wrong shape: /app/venue/give?key=<newRequestKey()>, after
                                                           // steps 4 and 5 of DESIGN.md 7.1 (D48)
  | Readonly<{ kind: "not_found"; cause: NotFoundCause }>;
export async function resolveVenuePage(context: PageContext, place: VenuePlace, query: Record<string, string | string[] | undefined>,
  target?: PageTarget): Promise<PageAnswer>;               // the nine steps of DESIGN.md 7.1, in that order
export async function venueEntryVisible(context: Pick<PageContext, "gate" | "demo" | "scope">): Promise<boolean>;
// false when gate.entryVisible is false (in review too); true in review; otherwise true exactly when scope() answers a scope, false when it throws

// src/app/app/venue/_lib/open.ts: wiring only
export async function openVenuePage(place: VenuePlace, query: Record<string, string | string[] | undefined>, target?: PageTarget): Promise<OpenedVenuePage>;
// = resolveVenuePage({ gate: resolveVenueConsoleGate(), demo: isDemoMode(), env: process.env, emailConfigured: createPlanMailer().configured,
//     now: Date.now(), database: db, scope: currentVenueScope }, place, query, target);
//   kind "not_found" calls notFound(), kind "moved" calls redirect(goTo) (which replaces the history entry outside an action,
//   redirect.md:29-31), kind "open" returns the page. Pin "P24 open" counts uses, not words: every import declaration is removed
//   from the source before counting, and what is left holds exactly one `scope: currentVenueScope` and exactly one `demo: isDemoMode()`,
//   both inside the resolveVenuePage( call, whose gate is resolveVenueConsoleGate() with no argument, and no other use of either;
//   separately, currentVenueScope is imported from "@/server/venue-console/session"; notFound() and redirect( are present;
//   entryVisible, VENUE_CONSOLE_ENABLED and placesFor are absent
```

`givePlansAction` and `sendPlanAction` pass `createPlanMailer()`; `inviteStaffAction` passes `createVenueMailer()`. `done` takes only the nine kinds above (`sent`, `address_corrected`, `date_added`, `withdrawn`, `invited`, `invitation_cancelled`, `role_changed`, `removed`, `asked`), `VENUE_DONE_KINDS`, each a key of `VENUE_SCREEN_TEXT`; `refused` takes only a key of `VENUE_REFUSAL_TEXT`; pages read both only through `resultNotice(place, query)` (D57). A give lands on the given page, whose heading is the `given` key of `VENUE_SCREEN_TEXT`, read by the page itself and never from the address.

**Consumes.** WP-BASE (`runVenueWrite`, `resolveVenueScope`, `createVenueMailer`, `createPlanMailer`, `newRequestKey`); WP-RULES (`resolveVenueConsoleGate` at `flags.ts:46-51`, `reviewStateFrom`, `reviewVenueConsole`, `REVIEW_GIVEN_KEY`, `placesFor`); WP-PLANS (`givePlans`, `withdrawPlan`, `revealHandover`, `deliverPlanEmail`, `correctAddress`, `addWeddingDate`, `reconcilePlans`, `reconcilePlan`); WP-STAFF (`inviteStaff`, `cancelInvitation`, `changeMemberRole`, `removeMember`, `askForMorePlans`, `acceptInvitation`); WP-READS (`loadFrame`, `loadPlan`, `loadGiven`); existing `isDemoMode()` (`src/lib/access-mode.ts:71-84`), `getCurrentUser()` (`src/server/auth.ts:57`), `revalidatePath`, `redirect` and `notFound`.

**`open-page.test.ts`** drives `resolveVenuePage` and `venueEntryVisible` with injected facts, built from `consoleFixture`, and holds every case of `DESIGN.md` 9.1 for that file, among them:
- one case per not-found cause, each asserting the answer's `cause`: the gate off is not found, `switched_off`, in review too; a person in no venue is `no_venue`; for each role and each place (Give opened with an unspent key), the answer is open exactly where `placesFor` allows and `place_not_allowed` elsewhere (the given page as place `give`, so a viewer cannot open it); a plan id or request key of the wrong shape is `malformed_id` and no statement runs (`countStatements` is 0); another venue's plan id and another venue's request key are `unknown_id`, the same answer as an id nobody used;
- "the one-plan page reconciles its plan and returns its detail; the given page returns the give's lines in request order"; "the given page, whose address has no ?key=, opens with its lines and is not moved" (step 6 runs on the Give page only);
- "Give with no key, or a wrong-shaped key, is moved to /app/venue/give?key=<a fresh key>" (a repeated `key` too; the fresh key has the request-key shape); "Give with an unspent key gets that key back"; "Give with a spent key is moved to /app/venue/given/<key>"; "Give with another venue's spent key is not moved and gets the key back"; a person outside the venue or the role opening Give with no key is not found and not moved; "the review path ignores key and never moves";
- in review every row of `REVIEW_ADDRESSES` opens with its state and touches no database (the context's database throws on any call); in review a request key other than `REVIEW_GIVEN_KEY`, or the given key outside the given state, is not found; in review the viewer's plans address is `place_not_allowed`;
- `venueEntryVisible` is false when the gate is off, even in review and with a scope; true in review; with the gate on, true exactly when a scope resolves, and false when resolving throws.

**Before writing.** Read the server action and `redirect` guides in `node_modules/next/dist/docs/` (the App's `AGENTS.md` requires it). The behaviour `DESIGN.md` 7.3 relies on, a redirect from a server action that the browser follows with a fresh render, was not re-read for the amendment. Read in the closure review: `redirect()` pushes inside a server action and replaces everywhere else (`03-api-reference/04-functions/redirect.md:29-31`), and only closed-over variables are encrypted (`02-guides/server-actions.md:85`).

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/open-page.test.ts
corepack pnpm typecheck
corepack pnpm lint
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b|^P15\b|^P20 session|^P24\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
```
No unit test reaches the actions file: a `"use server"` file exports only actions, each is one `withVenueWrite` call and one redirect, and P15 pins that shape (every exported action except `revealHandoverAction` and `acceptVenueInvitationAction` ends in `redirectWithResult(`, or for `givePlansAction` only `giveRedirect(`, whose source holds `/app/venue/given/` and `&key=`) and the `getCurrentUser()` call before `acceptInvitation` in `acceptVenueInvitationAction` (D54). P24 pins the wiring of `withVenueWrite` and `open.ts`, so `roles.test.ts` and `open-page.test.ts` test what runs. The page-level logic is proved by `open-page.test.ts`; the services behind the actions by their own packages. The signed-in walk through these seams on a hosted test environment is founder step F25, not part of this package.

---

## WP-PAGES. Pages and the way in

**Purpose.** The pages under `/app/venue`, the sidebar entry and the venue branch of the invitation page: everything that imports a WP-SCREENS component or draws the entry point. After WP-SCREENS, so on the founder's Ink lock.

**Files owned.**
- Creates, under `src/app/app/venue/`: `page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `give/page.tsx`, `plans/page.tsx`, `plans/[planId]/page.tsx`, `given/[requestKey]/page.tsx` (D47), `insights/page.tsx`, `team/page.tsx`, `team/record/page.tsx`, `account/page.tsx`: twelve files. Each page exports a constant `metadata` with a literal title; none uses `generateMetadata`. The one-plan page calls `openVenuePage("plans", query, { planId })` and renders `opened.plan`, passing `reviewHandover={opened.sample && opened.plan ? reviewPlanHandover(opened.plan.id) : undefined}` (the opened plan's id, not the path parameter, so the `{ planId }` rule holds; D62); the given page calls `openVenuePage("give", query, { requestKey })` and renders `VenueGiven` from `opened.given`, live and in review alike; the Give page binds `opened.requestKey` into its form (`givePlansAction.bind(null, opened.requestKey)`). Home, Give, One plan, Team and Account pass `notice = resultNotice(place, query)` to their screen, which on Give is `give_unavailable` for `refused=unavailable` and `give_invalid` for `refused=invalid` (D57). In review every page first returns `<VenueLoading />` when `opened.state === "loading"`; no page has any other review-only branch except the one-plan page's `reviewHandover` prop, and none names `reviewGiven`.
- In `src/app/invite/[token]/page.tsx`, the page takes `searchParams`, and the venue branch alone passes `notice={invitationNotice((await searchParams) ?? {})}` to `OrganisationInvitation`; the project-invite branch reads no query. The page gains three imports (`OrganisationInvitation`, `isOrganisationInvitationToken`, `invitationNotice`) and that one line (`DESIGN.md` 7.1, P14, D61). `error.tsx` shows the fixed heading "That may not have gone through. Check the page before you try again." and never "Nothing was changed" (`DESIGN.md` 7.1, P14).
- In `src/components/app/conversation-navigation-runtime.tsx`, `canShowVenue` is `cache(() => venueEntryVisible({ gate: resolveVenueConsoleGate(), demo: isDemoMode(), scope: currentVenueScope }))` and nothing else (`DESIGN.md` 7.1, P23, D50).
- Edits: `src/app/invite/[token]/page.tsx`, `src/lib/product-urls.ts`, `src/components/shell/shell-nav.ts`, `src/components/shell/shell-nav.test.ts`, `src/components/app/conversation-navigation-runtime.tsx`, `src/components/shell/app-sidebar.tsx`, `src/lib/auth/app-return.ts`, `src/lib/auth/invite-intent.test.ts`; and, only if `test:invite-arrival` needs a stub for the venue accept form, `src/test/register-invite-arrival.mjs`, `src/test/invite-arrival-boundaries.cjs` and `src/server/invite-arrival.test.ts` (all three pinned; WP-UI-INTEGRATE refreshes them).

**Depends on.** WP-SCREENS (built on the founder's Ink lock, `c44f4918`) and WP-ACTIONS. Its rendered checks see the console on Ink, dark throughout, in both of the App's themes.

**Exports.**

```ts
// src/lib/product-urls.ts
export const VENUE_CONSOLE_APP_PATH = "/app/venue";
export const VENUE_CONSOLE_LABEL = "Venue";
// src/components/shell/shell-nav.ts
export const VENUE_DESTINATIONS: readonly ShellDestination[];
// src/components/shell/app-sidebar.tsx: new optional prop venueEnabled = false
// every page.tsx: export const metadata = { title: "<a literal>" }
```

**Consumes.** WP-ACTIONS (`openVenuePage` with its `target`, `venueEntryVisible`, `currentVenueScope`; the actions, bound into plain forms by the screens); WP-SCREENS (the twelve components, `VenueGiven` among them); WP-READS (`loadPlans`, `loadInsights`, `loadTeam`, `loadAccount`, `loadRecord`; `loadPlan` and `loadGiven` are called inside `resolveVenuePage`); WP-RULES (`resultNotice`, `invitationNotice`, `reviewPlanHandover`, `VENUE_SCREEN_TEXT`, `VENUE_REFUSAL_TEXT`, `isOrganisationInvitationToken`, `placesFor`, `resolveVenueConsoleGate`); existing `requireAppAccessTasks()` (`src/server/app-access.ts:35`) and `isDemoMode()`.

Rules the pages keep (pins P14, P21 and P23): each `page.tsx` calls `await requireAppAccessTasks();` and `openVenuePage(`; the only query keys read are `state`, `before`, `key`, `done` and `refused`, `key` only in `give/page.tsx` and only by passing the query to `openVenuePage`; the only path parameters are `planId` (passed as `{ planId }`) and `requestKey` (passed as `{ requestKey }`); `done` and `refused` read only by passing the query to `resultNotice(`, never by indexing `VENUE_SCREEN_TEXT` or `VENUE_REFUSAL_TEXT` with a query value, and never echoed; `error.tsx` holds "That may not have gone through. Check the page before you try again." and not "Nothing was changed"; no venue, sponsor or organisation id from `params` or `searchParams`; `opened.scope` is never passed to a component; no page names `reviewGiven`; no `document.title`, `history.pushState` or `replaceState`, `useSearchParams`, `method="get"`, or non-literal `router.push` or `router.replace`; `canShowVenue` is `venueEntryVisible` behind `cache()`. In the invitation page, the `isOrganisationInvitationToken` branch comes before `loadInvitePreview`, and the query is read only in that branch and only through `invitationNotice(`; the project-invite branch reads no query (P14).

**Done when.**
```
corepack pnpm typecheck
corepack pnpm lint
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b" src/server/venue-console/structure-server.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P14\b|^P21 pages|^P23\b" src/server/venue-console/structure-ui.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/open-page.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm test:suite-url-and-switcher
corepack pnpm test:invite-arrival
node --test src/server/app-gate-parity.test.mjs
corepack pnpm build && corepack pnpm perf:budgets
```
Rendered check, by whoever is permitted to run a server: each of the twenty-seven addresses in `REVIEW_ADDRESSES` (`DESIGN.md` 7.5), the given page at `/app/venue/given/review-given-sample-key?state=given` among them, renders in the review development server, `NEXT_PUBLIC_SIGNAL_ACCESS_MODE=review corepack pnpm dev` on a task-owned port (as `.claude/launch.json` `tasks-review` does, where the switch defaults on; plain `next dev` is development mode and does not read `?state=`), with no framework overlay and no console error. On the same server, part (b) of the experience review of the plain-form default (`DESIGN.md` 7.3, D48): open `/app/venue/give`, press give and see the `preview` refusal come back as a fresh form, with the key the form posted carried in the address as `&key=` (this checks `giveRedirect`'s address only: in review the re-rendered form binds a fresh key by design, `DESIGN.md` 7.1 step 2, so the walk does not show reuse, which `open-page.test.ts` "Give with an unspent key gets that key back" and P15's `&key=` source check prove, and part (c) walks); open `/app/venue/give?refused=unavailable` and read the `give_unavailable` sentence; and check the batch form at every width. The double press, the lost-answer walk and a refused give (for example `limit_reached`) that returns to Give bound to the same key (part (c)) need a database and are never claimed from this server; the review Give page does not honour `query.key` to stand in for them. The client JavaScript budget is measured on this first build that holds both WP-PAGES and WP-SCREENS; the total counts every chunk (`contracts/venue-surface-performance-budgets.v1.json`, `total_client_js`). If it fails, WP-SCREENS' owner trims the screens (islands for pending state go first; the plain-forms default is already the smallest variant). A raise is founder question F16 and nothing else.

---

## WP-SCREENS. Screens

**Start condition.** The founder's look lock is recorded: Ink. On 3 December 2026 he said "Also, we are going to go with ink, the recommendation. So let's make sure that's locked in, and any more kind of work gets done to that one. That's my chosen one." (quote 14, `lock.md:173-175`). Commit `c44f4918` on the App branch `design/venue-console-directions` recorded it in `docs/design/labs/venue-console-2026-12/lock.md` ("The mechanical lock" now reads "Locked to Ink on 3 December 2026", `:248-264`) and switched `elevate.config.json` to Ink's measured lock in the same commit. The package cites `c44f4918`. The screens build to the lab's `visual/SPEC.md` and `visual/LANGUAGE.md` on Ink, never copied from the treatment `visual/k8.html`; the venue console is dark throughout, whichever theme a person has chosen for the rest of the App, which is unchanged (`lock.md:179-186`). Only the founder reopens the look. The other start conditions stay: risk 16 and decisions 22, 27 and 33 of `DESIGN.md` are re-read against the master rebuilt on Ink (under way on that branch; its first part is `0fef0c13`) before the package is claimed, and any changed departure goes to the design owner; and part (a) of the experience review of the plain-form default, the paper review (below, D48). The questions the lock leaves open (days waiting on unstarted plans, what Needs you lists, `visual/SPEC.md` 14.5; `lock.md:191-195`) stay the founder's; the screens take their running defaults and never present them as decided.

**Purpose.** The components the pages render, from the locked look (Ink), and their fixture runner.

**Files owned.**
- Creates: everything under `src/components/app/venue/` (including `organisation-invitation.tsx`, one stylesheet and `copy.test.ts`); under `experience/venue-console/`: `harness.mjs`, a fixture `.tsx`, `fixture.css` and `venue.mjs`, modelled on `experience/home-overview/` (run as `node experience/venue-console/venue.mjs`, the way `test:home-overview:browser` runs `experience/home-overview/home.mjs`, `package.json:96`).
- Edits: nothing outside those folders.

**Depends on.** The look lock, recorded (Ink, `c44f4918`, above), and the re-read against the master rebuilt on Ink (above); part (a) of the experience review of the plain-form default (`DESIGN.md` 7.3, D48), a paper review recorded in `decisions.md` or in a draft pull request of this package opened before it is claimed. It reads `DESIGN.md` 5.1, 5.14 and 7.3, `REVIEW_ADDRESSES` and the lab's give and batch forms (the lab for field order and batch size only), and covers a refused batch losing its typed rows (only the request key survives), a double press on withdraw and send turning a success into a refusal (a double press on give replays to the same given page), and no sign that a press is in progress. The fixture runner cannot carry it, because this package creates the runner. Its findings come here as changes inside the plain-form default, or go to the founder under F16 when they need room in the budget; WP-RULES (types, `isOrganisationInvitationToken`, `VENUE_SCREEN_TEXT`, `VENUE_REFUSAL_TEXT`, the review fixture); WP-ACTIONS (the action names and signatures; `acceptVenueInvitationAction` and `currentVenueScope` in `organisation-invitation.tsx` only); WP-STAFF (`previewInvitation`, in `organisation-invitation.tsx` only).

**Exports.** From `src/components/app/venue/`:

```ts
VenueHome { frame, waiting: VenuePlanLine[] | null, insights: VenueInsightsView | null, notice: string | null }
VenueGive { frame, requestKey, notice: string | null }
VenueGiven { frame, lines: VenuePlanLine[] }     // the given page, one plan or a batch (D47); there is no reviewGiven
VenuePlans { frame, lines }
VenuePlan { frame, plan: VenuePlanDetail, reviewHandover?: VenueHandover, notice: string | null }
VenueInsights { frame, insights }
VenueTeam { frame, team, notice: string | null }
VenueRecord { frame, page: VenueRecordPage }     // no notice: no action returns to the record
VenueAccount { frame, account, notice: string | null }
// notice is what resultNotice(place, query) returned, already filled; the screen shows it as given (D57). Home carries one
// because a demoted owner's role_changed lands on /app/venue (DESIGN.md 7.3, rule 3)
VenueLoading {}
VenueNotFound {}
OrganisationInvitation { token, notice: string | null }   // async server component; notice is what invitationNotice returned,
                                                          // shown above the accept form; the component reads no query itself (D61)
```

**Consumes.** The above, plus existing Clerk `currentUser` imported as `clerkCurrentUser` (as `src/app/invite/[token]/page.tsx:3`, `:106`) and `inviteAuthUrl` (`src/lib/auth/invite-intent.ts:8-12`).

Rules the screens keep (`DESIGN.md` 7.3):
- Every action except reveal is a plain `<form action={...}>` with its fixed arguments bound (`sendPlanAction.bind(null, planId)`); the server redirects with `?done=` or `?refused=`, and a give to its given page. The request key comes from the server render (it is already in the address, `DESIGN.md` 7.1 step 6), is bound into the give form, survives a refusal (the refusal returns to Give with `key=` and the form binds the same key again), and is resent unchanged on a retry (D48).
- `VenueGiven` shows the lines of one give, each linking to its one-plan page, where the reveal press is; no code or link is part of its render (decision 15). Its heading is the `given` key of `VENUE_SCREEN_TEXT`. `VenueGive` shows its `notice`, which is `give_unavailable` for `refused=unavailable` and `give_invalid` for `refused=invalid`; no screen reads the query itself.
- Reveal is the one island. Its result lives only in component state, never a URL, cookie, storage, analytics event or log, nor an element attribute (`id`, `class`, `aria-label`, `title`, `name`, `alt`, `type` or any `data-*`, `data-sentry-*` among them), because Sentry's browser tracing names an interaction span after the element pressed and those attributes (decision 28, D44). A copy control's label is fixed text such as "Copy link". The link is text to copy, never an anchor. "P21 components" holds the attribute rule: in each file that names `revealHandoverAction` or `VenueHandover`, no `id`, `className`, `aria-label`, `title`, `name`, `alt`, `type` or `data-*` attribute takes an expression in which `code` or `link` appears as a word.
- Find and filter on the Plans page live in component state; if the find box cannot be a small island within the budget, it is left out, never built as a GET form.
- The give form uses the browser's own field checks (`required`, `maxlength="80"`, `type="email"`, `type="date"`).
- Every venue-facing sentence about standing, the allowance, more plans, the email preview and the give result comes from `VENUE_SCREEN_TEXT`; every refusal from `VENUE_REFUSAL_TEXT`. No such sentence is typed into a component.
- `organisation-invitation.tsx` calls `resolveVenueConsoleGate()` before `isDemoMode()` (P22), so review mode never shows a venue invitation where the console is off.

`copy.test.ts` scans only the `.ts` and `.tsx` files under `src/components/app/venue/`, leaving out every `*.test.ts` (itself among them, since it holds the ban patterns literally) and the stylesheet. It parses each file with the TypeScript compiler API (`ts.createSourceFile`) and applies the bans only to the text a person can see: `JsxText`, `StringLiteral`, `NoSubstitutionTemplateLiteral`, and the head, middle and tail text of templates. It skips import and export specifiers, the values of `className`, `style`, `data-*` and `key` attributes, identifiers and comments, which are not copy. On that text it fails on the bans of `result.test.ts`: no exclamation mark, no dash used as punctuation, no price, no term promise, no "three months", no "delivered", no sender name, and the shared ban list of `DESIGN.md` 3.1: `/Signal Studio will|in touch|will reply|arrange/i`, `/Sent by/i`, `/€|discount|reduced rate/i`, the case-sensitive `/\bVAT\b/`, `/licen[cs]e/i` and `/GDPR|complian/i` (D52). Reason: read as raw text, the folder fails before any copy is written, because `/VAT/i` matches "elevated" in the App's `--bg-elevated` token, "private" and "avatar", `!` matches `!==`, and the dash rule meets `calc(a - b)` (the second closure review). A self-test case checks that the scanner passes on a fixture source holding `style={{ width: "calc(a - b)", background: "var(--bg-elevated)" }}`, `a !== b` and `className="avatar private"`, and fails on a fixture source whose JSX text holds a banned word. The runner's own banned list starts from `BANNED` in `experience/home-overview/harness.mjs:28` and adds the `DISCIPLINE` and `TECHNICAL` terms of `scripts/check-first-contact-language.mjs:24-39`, because that checker scans only `src/**/*.tsx` (cited by the review, not re-read).

**Do not port from the lab.** These lines of the lab's `master.html` (line numbers cited by the review, not re-read) do not reach a component:

| Lab line | What it says | What the App does instead | Why |
|---|---|---|---|
| `:1017`, `:1449` | "nothing changes for your couples"; "Signal Studio will be in touch about the payment" | The `VENUE_SCREEN_TEXT` standing sentence | Founder question F20; decision 7 |
| `:1451`, `:1695` | "Signal Studio will reply to <name>" | "You asked on <day>." | `DESIGN.md` 5.12; nothing promises a reply |
| `:1458` | "Ask, and Signal Studio will arrange it with you" | "You can ask for more plans." | F20 |
| `:918`, `:1009`, `:1458` | "More plans are available at a reduced rate" | Nothing | No price or rate in the App; F20 |
| `:1108` | "Sent by Signal Studio for <venue>" | No sender line in the preview; To and Subject only | Decision 37, F11 |
| The cancelled line | Withdraw, resend and reveal all switched off | Withdraw stays; resend and reveal answer `standing_closed` | Decisions 7 and 27 |
| Any "three months" line | A term tied to the wedding | Nothing | D20; ADR-009 section 5 is not approved |
| The loading plan sheet | A skeleton of the plan list | The role-neutral loading screen | Decision 26 |
| Week bars with counts | Numbers per week | Yes or no marks, shown to no venue in this build | Decisions 12 and 25 |
| "Added a date"; the shared timeline section | Figures nobody has | Nothing | Decision 12; HQ question 8 |
| Link and code on load | The handover shown on arrival | Shown only after a press | Decision 15 |

**Done when.**
```
node experience/venue-console/venue.mjs        # four sizes, under the App's light and dark themes with the console on Ink in both, every state in DESIGN.md 7.5, the given state drawn by VenueGiven
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/components/app/venue/copy.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b" src/server/venue-console/structure-server.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P22\b|^P21 components" src/server/venue-console/structure-ui.test.ts
corepack pnpm first-contact:language
corepack pnpm typecheck
corepack pnpm lint
```
`copy.test.ts` and this package's `structure-ui.test.ts` pins first run on Linux CI at WP-UI-INTEGRATE's head, which registers them (rule 3, D58). The client JavaScript budget is measured in WP-PAGES, on the first build that holds both packages, because no route imports a screen before then. A failure there comes back to this package to trim; a raise is founder question F16 and nothing else.

---

## WP-PROOFS. Cross-cutting proofs, the rehearsal, the telemetry backstop and the redeem handoff

**Purpose.** Tests that span packages (tenant isolation, the payload allowlist, log custody, the console switched off), the scripted rehearsal on two isolated databases, the Sentry scrub over errors, transactions and spans, the redeem handoff that keeps a code out of every other URL, and the entitlement sweep's failure line.

**Files owned.**
- Creates, in `src/server/venue-console/`: `tenant-isolation.test.ts`, `payload-allowlist.test.ts`, `log-custody.test.ts`, `flag-off.test.ts`, `rehearsal.test.ts`; `scripts/venue-console/run-rehearsal.mjs`; `src/lib/redeem-handoff.ts` (the pure helpers `redeemHandoff({ pathname, method, isDocument, passMarker })` and `redeemContinueAnswer(pathname, signedIn)`, and the cookie reader the continue route uses, D45), `src/app/redeem/continue/route.ts` and `src/app/redeem/continue/redeem-handoff.test.ts` (decision 38).
- Edits: `src/lib/sentry-scrub.ts`, `src/lib/sentry-scrub.test.ts`, `src/instrumentation.ts` (both hooks on the Node and edge inits), `src/instrumentation-client.ts` (`beforeSendTransaction` only, async with a lazy import of the scrubber; no `beforeSendSpan`; `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, D44) (decision 28); `src/proxy.ts` (one call to `redeemHandoff` in `proxy()` just before `productionProxy` is called, so the handoff runs before Clerk, and one call to `redeemContinueAnswer` in `productionProxy` after `await auth()` and before `isPublicRoute`), `src/app/redeem/[code]/page.tsx`, `src/lib/public-analytics-boundary.ts`, `src/server/public-surface-analytics-contract.test.mjs`, `next.config.ts` (decision 38); `src/server/db/reconcile-entitlements.ts` (the failure line at `:89-92` logs the error's name only, D51). These edits depend on nothing and can land first.

**Depends on.** WP-PLANS, WP-STAFF, WP-DIR, WP-READS, WP-ERASE, for the five console test files and the rehearsal.

**Exports.**
- `scripts/venue-console/run-rehearsal.mjs`, modelled on `scripts/sponsored-use/run-venue-rehearsal.mjs:1-19`: one Node process with an explicit environment, running `rehearsal.test.ts` with `--test-concurrency=1`, naming that file as a literal (which is how `registration.test.ts` finds it). Database A is built by `runMigrations` on a file-backed client, as CI's January migration rehearsal already does; there is no fallback (D55). Step 1 first asserts that the real `createVenueMailer()`, built with the run's environment (no `VENUE_STAFF_EMAIL_ENABLED`), is unconfigured (D49); after the console opens, HQ sends `invite_owner` once through `createVenueMailer(spy, true, runEnv)`, the real factory with a spy `send`, and the step asserts the spy was never called and the readback says `unsent`; then it switches to the capturing mailer. Step 4 asserts that a give by email through the real `createPlanMailer()` answers `email_unavailable`; the walk then uses the capturing mailer.
- In `sentry-scrub.ts`, two top-level alternatives in `CREDENTIAL_SHAPE` (`:59-60`), outside the group that starts with `\b`, with no word boundary (in `%2Fredeem%2FVENUE-...` the `F` before `V` is a word character), and one comment line above (`:43-58`) naming both:

```
|VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}
|org-[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])
```

- In `src/instrumentation.ts`, the Node and edge inits (`:26`, `:36` today, each with `tracesSampleRate: 0.1`) gain `beforeSendTransaction`, scrubbing the transaction name, `request.url`, the `Referer` header, `contexts.trace.data` and every `spans[].description` and `spans[].data`, and `beforeSendSpan`, scrubbing one span the same way, both through the existing `scrubEvent` path.
- In `src/instrumentation-client.ts` (`:34` today), the browser init gains `beforeSendTransaction` only, async, importing the scrubber lazily as its `beforeSend` does (`:34-43`) and answering `null` if the import fails. No `beforeSendSpan`: it is synchronous in `@sentry/core` 10.51.0, so it would need a static import and put the scrubber in every route's bundle. Instead the browser init sets `ignoreSpans: [{ op: /^ui\.interaction\./ }]`, which drops the standalone interaction spans, the one standalone browser span the App's options send and the one whose name is built from the pressed element's attributes, at no bundle cost; with the attribute rule of `DESIGN.md` 7.3 rule 2 ("P21 components"), no browser span reaches Sentry unscrubbed (D44). The cost is that interaction timing leaves the App's browser tracing on every route (risk 11, with its alternative). `sentry-scrub.test.ts` gains the cases of `DESIGN.md` 9.5, among them the source checks "the Node and edge inits each set beforeSend, beforeSendTransaction and beforeSendSpan", "the client init sets beforeSend and beforeSendTransaction, both async and importing the scrubber lazily, sets no beforeSendSpan, and has no static import of sentry-scrub" and "the client init drops ui.interaction standalone spans: it sets `ignoreSpans` with `{ op: /^ui\.interaction\./ }`".
- The redeem handoff, before Clerk (decision 38, D45). Reason: `clerkMiddleware` authenticates before calling the handler and returns a handshake redirect whose `redirect_url` is the full current URL, so a handoff placed after `auth()` let the code ride in Clerk's URL first, in the ordinary case of a signed-in couple whose session token has lapsed (cited by the closure review: `@clerk/nextjs` 7.3.2 `clerkMiddleware.js:114-127`, `:222-229`; `@clerk/backend` 3.4.6 `chunk-MZVAUZ44.mjs:5526-5530`, `:6157`, `:6249-6256`, `:6144`, near `:6187`; not re-read). `src/lib/redeem-handoff.ts` exports two pure helpers and the cookie reader the continue route uses.
  - `redeemHandoff({ pathname, method, isDocument, passMarker })` answers a handoff (`{ cookie, location: "/redeem/continue" }`: the cookie holds the code, httpOnly, Secure, SameSite=Lax, Path=/redeem, about 30 minutes, and the 303 carries `Referrer-Policy: no-referrer`), a pass (`{ clearMarker: true }`, when the one-time marker is present) or null. Null for a method other than GET, a request that is not a document (`sec-fetch-dest` other than `document`, or without it an `Accept` that does not name `text/html`), any path that is not `/redeem/` and exactly one segment, the segment `continue`, and a decoded segment over 128 characters. It does not narrow to today's code shape, because redemption accepts older codes (`comp-code.ts:79-84`). `src/proxy.ts` calls it in `proxy()` on the branch that calls `productionProxy` (Clerk configured, outside review mode, `proxy.ts:270-293`), just before that call; it does not ask whether the person is signed in, because that is not known before Clerk runs.
  - `redeemContinueAnswer(pathname, signedIn)` acts on `/redeem/continue` only: signed out, a redirect to `/sign-up?redirect_url=%2Fredeem%2Fcontinue` that leaves the cookie as it is; otherwise null. `src/proxy.ts` calls it inside `productionProxy`, after `const { userId } = await auth();` and before `isPublicRoute(` (`proxy.ts:196-247`).
  - `src/app/redeem/continue/route.ts` (a static segment, so it wins over `[code]`) reads the code cookie from the `Cookie` header, clears it, sets the pass marker (the same attributes, about a minute) and answers 303 to `/redeem/<code>`; with no cookie it answers 303 to `/app`. The passed request goes through Clerk and the page, which redeems through `redeemCompCodeAction` as today, and the response clears the marker, so the bounce does not loop. Residual (risk 11): that one passed request carries the code in its path through Clerk; a handshake there needs the session refreshed a moment earlier to lapse inside the redirect, and its Referer is same-origin. Platform request logs now record `/redeem/<code>` twice on every handed-off visit. The page's signed-out branch (`src/app/redeem/[code]/page.tsx:46-49`) stops naming the code. `/redeem` and `/invite` join `ANALYTICS_EXCLUDED_ROOTS` (`src/lib/public-analytics-boundary.ts:15`), and `next.config.ts` gives both `publicSurfaceAnalyticsHeaders` plus `Referrer-Policy: no-referrer`. None of this imports console code.
- The entitlement sweep (D51): the failure line at `src/server/db/reconcile-entitlements.ts:89-92` becomes `` console.warn(`[reconcile-entitlements] row id=${row.id} failed: ${err instanceof Error ? err.name : "unknown"}`) ``. `row.id` is the entitlement row's id, not a code; the raw error is dropped because a Drizzle message carries the query's `params:`, which hold `comp:<CODE>`. `log-custody.test.ts` gains the source case "the entitlement sweep's failure line passes the error's name and never the error itself", and `src/server/operational-log-contract.test.mjs` keeps its count of one console call (`:97`). The spent code the sweep copies into the shared entitlements database is founder question F23, not this package.

**Consumes.** Every service export above; `runVenueWrite` with `demo: false` and a scope from `resolveVenueScope` (the rehearsal never imports Next, Clerk or `session.ts`); `signDirectoryRequest` and `handleVenueDirectory`; `eraseAccountData`; `runMigrations` (call shape at `scripts/db/project-drive-subfolders-migration.test.mjs:8-17`); `freshFileDb()` and `secondConnection` from `test-support.ts`.

**Done when.**
```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/tenant-isolation.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/payload-allowlist.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/log-custody.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/flag-off.test.ts
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/app/redeem/continue/redeem-handoff.test.ts
node scripts/venue-console/run-rehearsal.mjs        # both databases, DESIGN.md section 10
node --import tsx --import ./src/test/register-server-only.mjs --test src/lib/sentry-scrub.test.ts      # its stage's command (scripts/app-test-stages.json:197)
node --test src/server/public-surface-analytics-contract.test.mjs                                        # its stage's command (:130)
node --test src/server/operational-log-contract.test.mjs                                                 # the sweep's count still one
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 --test-name-pattern="^P(1|4|6|7|8|11|12|18)\b" src/server/venue-console/structure-server.test.ts
node --test src/server/tenant-scope.test.mjs
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm build && corepack pnpm perf:budgets                                                        # instrumentation-client.ts loads on every route (D44)
```
The interim stage runs `run-rehearsal.mjs` on Linux CI at this package's head, because the runner runs it once the file exists (`DESIGN.md` 9.6 item 0); this package's own `structure-server.test.ts` run is the global pins, and its files hold no pin half.

`redeem-handoff.test.ts` holds the cases of `DESIGN.md` 9.5: the `redeemHandoff` cases (a document GET handed off with a Location of `/redeem/continue` that holds no `VENUE-`; an older, shorter code; the null cases; the marker passed once and cleared; the cookie and marker attributes); the `redeemContinueAnswer` cases (signed out at `/redeem/continue` redirects to sign up and leaves the cookie; signed in or another path answers null); the route cases ("continue's GET clears the code cookie, sets the pass marker and answers 303 to /redeem/<code>"; with no cookie, 303 to `/app`); one proxy-level case, "a code visit is handed off before Clerk with a Location that holds no code", calling the default `proxy()` imported after invented key-shaped Clerk values are set in `process.env`, with GET `/redeem/<code>`, `sec-fetch-dest: document`, a `__client_uat` above 0, an expired `__session` and a cross-origin Referer, and asserting a 303 to `/redeem/continue` with no code and no handshake; and two source checks, "`redeemHandoff(` runs in `proxy()` before `productionProxy` is called" and "`redeemContinueAnswer(` runs inside `productionProxy` after `await auth()` and before `isPublicRoute(`". No rendered check of the handoff is claimed here: a local server has no signed-out state without Clerk keys (`src/server/auth.ts:66-73`), so these cases are the proof, and the walk of a signed-out redeem and a signed-in one with a lapsed session, checking every hop for the code, on a hosted test environment is founder step F25 (D45, D54).

---

## WP-REGISTER. Server registration

**Purpose.** Register every server test, `structure-server.test.ts` among them (D43), refresh the twenty server pins and relink the evidence, so the whole server side, its custody pins included, reaches a green CI run without waiting on any screen. Not part of any release: the branch targets the console's task or integration branch.

**Files owned.**
- Creates: the evidence record `experience/evidence-runs/tasks-playwright-<run>.json` (from CI, below).
- Edits: `package.json` and `scripts/app-test-stages.json` (`DESIGN.md` 9.6 items 1 to 4; the second owner in sequence): `test:venue-console` (`package.json:80`) gains `--test-concurrency=1` and every new lib and server test file of `DESIGN.md` 9.1, 9.2 and 9.5 (`structure-server.test.ts`, `open-page.test.ts`, `mailer.test.ts` and `src/app/redeem/continue/redeem-handoff.test.ts` among them) except `structure-ui.test.ts` and `registration.test.ts`; `test:venue-issuance` (`:79`) gains `store-once.test.ts`; new `test:venue-directory` (the three files of 9.3) and `test:venue-console-rehearsal` (`node scripts/venue-console/run-rehearsal.mjs`), each with a stage after the venue-console stage (`scripts/app-test-stages.json:340-343`); `db:contract` (`:49`) gains `scripts/db/venue-console-migration.test.mjs`. Then it deletes `test:venue-console-packages`, `scripts/venue-console/run-package-tests.mjs` and the interim stage.
- Edits: `.github/workflows/experience-candidate-capture.yml` (its own and WP-UI-INTEGRATE's draft PR head branches on the `capture-candidate` job's allowlist, `:19`, as `9b14aa34` did); `experience/critical-fixtures.json` (the twenty server pins in the table at the top, `src/server/db/reconcile-entitlements.ts` at 3488 among them, refreshed by hand); the 18 materiality receipts under `experience/reviews/2026-11-30-design-council-quick-wins-materiality/receipts/` and their `materialityReview` blocks in `experience/registry.json`, only through `corepack pnpm experience:review`; `.env.example` (`VENUE_DIRECTORY_ENABLED`, `VENUE_DIRECTORY_SECRET`, `VENUE_DIRECTORY_KEY_EPOCH`, `VENUE_USE_COUNTED_FROM` and `VENUE_STAFF_EMAIL_ENABLED` (D49), empty values and one comment each; never a value).

**Depends on.** WP-PROOFS and WP-ACTIONS, so every server package.

**Pin refresh.** By hand. `pnpm experience:fixtures:write` (`package.json:21`) writes only the registry (`critical-fixtures.mjs:589-590`) and exits on a stale pin first (`:580-586`). The pinned value is the SHA-256 hex of the file read as UTF-8 with CRLF and CR turned into LF, no byte-order mark stripped (`:477`). From the App root:

```
node -e "const c=require('node:crypto'),f=require('node:fs');for(const p of process.argv.slice(1))console.log(c.createHash('sha256').update(f.readFileSync(p,'utf8').replace(/\r\n?/g,'\n')).digest('hex'),p)" <pinned file> ...
```

Write each value at its line, then run `corepack pnpm experience:fixtures`.

**The evidence step, after the pins.** Changing any pin changes the normalised hash of `critical-fixtures.json`, which all 18 materiality receipts attest, so `experience:validate` fails until they are relinked:

1. The Playwright capture and `attest-playwright.mjs --write-record` run in CI in the `capture-candidate` job of `experience-candidate-capture.yml`, on this package's draft PR head (on the allowlist above), run by someone permitted, never on the workstation.
2. Commit the record from that run's artifact as `experience/evidence-runs/tasks-playwright-<run>.json`. The run's raw `critical-evidence.json` goes to `experience/output/` locally and stays uncommitted.
3. Relink each receipt: `corepack pnpm experience:review --id <id> --evidence <existing receipt path> --attestation experience/evidence-runs/<new record>.json`. The reviewer, change and decision carry over from the previous receipt. Never edit a hash by hand.

**Done when.**
```
corepack pnpm db:contract
corepack pnpm test:venue-console          # with structure-server.test.ts, every pin in it passing (D43)
corepack pnpm test:venue-directory
corepack pnpm test:venue-issuance
corepack pnpm test:venue-console-rehearsal
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm experience:fixtures
corepack pnpm experience:validate
node scripts/experience/attest-playwright.mjs --verify-receipts      # against the CI run's artifact; or the experience:test step of design-quality.yml green
```
Then CI runs the whole of `pnpm test` on the draft PR. The receipt names each server package's interim run of `test:venue-console-packages` at its own head from WP-BASE onward, and for WP-DB and WP-RULES, WP-BASE's interim run plus the existing-stage runs at WP-DB's head; and it cites the Linux CI run at its own head as the first run of each server package's own `structure-server.test.ts` halves and of WP-BASE's P9, the third exception of rule 3 (D58).

---

## WP-UI-INTEGRATE. UI integration

**Purpose.** Last, after WP-PAGES, so on the founder's Ink lock: register `structure-ui.test.ts`, the registration test and the copy test, add the browser runner to the stages and to CI, write the registry entries, refresh the page pins, relink the evidence again, and check the Studio records.

**Files owned.**
- Creates: `src/server/venue-console/registration.test.ts` (`DESIGN.md` 9.1).
- Edits: `package.json` (9.6 item 5; the third owner in sequence): `structure-ui.test.ts`, `registration.test.ts` and `src/components/app/venue/copy.test.ts` appended to `test:venue-console`, and `"test:venue-console:browser": "node experience/venue-console/venue.mjs"` beside `test:home-overview:browser` (`:96`); `.github/workflows/design-quality.yml`: a step after "Install the deterministic browser" (`:63-64`), `name: Verify the venue console screens in review mode`, `run: pnpm test:venue-console:browser`, with `experience/output/venue-console` added to the upload paths (`:112-129`); `experience/registry.json` (the twelve entries below); `experience/critical-fixtures.json` (the eight page pins, or up to eleven) and the evidence step again; `CHANGELOG.md` (one entry).

**Depends on.** WP-PAGES and WP-REGISTER.

**Registry entries.** Twelve, one for each `page`, `loading`, `error` and `not-found` file under `src/app/app/venue/`, the given page among them: id `tasks.page.app-venue-given-by-request-key`, route `/app/venue/given/[requestKey]`, archetype `detail-or-record-view`, roles owner and coordinator (the roles that reach the place `give`) (D47). The directory's `route.ts` and `src/app/redeem/continue/route.ts` need none (`scripts/experience/validate.mjs:21-26` derives ids only from those four names). Written by hand: `experience:fixtures:write` never fills or refreshes a core entry (`critical-fixtures.mjs:330-333`). The template, for `plans/[planId]` (`validate.mjs:164-170`: `[planId]` becomes `by-plan-id`):

```
{"id":"tasks.page.app-venue-plans-by-plan-id","product":"tasks","surfaceType":"page","route":"/app/venue/plans/[planId]","source":"tasks/src/app/app/venue/plans/[planId]/page.tsx","parentJourney":"venue-console","archetype":"detail-or-record-view","primaryJob":"See one plan and what can be done with it.","primaryAction":"Resend, copy the link or withdraw the plan.","roles":["owner","coordinator","viewer"],"requiredStates":["default","loading","error","restricted","keyboard-only","reduced-motion"],"requiredBreakpoints":["mobile","tablet","desktop","wide"],"componentDependencies":[],"patternDependencies":[],"reviewTier":"core","designOwner":"product-taste-design-integrity","engineeringOwner":"engineering-systems-architecture","implementationStatus":"preview","auditStatus":"registered","auditScore":null,"openFindingIds":[],"automatedTestCoverage":"none","screenshotCoverage":"none","accessibilityCoverage":"none","fixtureCoverage":"none","lastReviewedAt":null,"approvedBaselineReference":null,"intentionalExceptions":[],"materialityHash":"<first 16 hex>"}
```

`roles` are the roles that can reach that place (`placesFor`). Archetypes: `dashboard-or-command-centre` for Home and Insights; `create-and-edit-form` for Give; `list-and-data-table` for Plans and Record; `detail-or-record-view` for one plan; `settings-and-administration` for Team and Account; `feedback-interruption-and-exception` for the loading, error and not-found files, with surfaceType `loading` for loading and `error` for error and not-found. The error entry keeps route `/app/venue`. The not-found entry leaves out `route` and sets `trigger` to "Open a venue console address that is switched off, outside the person's venue or role, or unknown": the validator keys a registered route by `route|surfaceType|parallel context` (`validate.mjs:196-198`) and refuses a repeat (`:444-447`), and accepts a trigger in place of a route (`:422`) (D60). The field set matches the existing core entry `tasks.page.app-my-tasks`.

**`materialityHash`.** The first 16 hex characters of the same LF-normalised SHA-256 as the pin command in WP-REGISTER (`validate.mjs:136-146`), run on each of the twelve route files. Only after the page files are final: any later edit drifts it.

**Done when.**
```
corepack pnpm test:venue-console          # now with structure-ui.test.ts beside structure-server.test.ts (every pin of both passing), registration.test.ts and copy.test.ts
corepack pnpm test:venue-console:browser
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm experience:fixtures
corepack pnpm experience:validate
node scripts/experience/attest-playwright.mjs --verify-receipts      # against the CI run's artifact
corepack pnpm first-contact:language
corepack pnpm build
corepack pnpm perf:budgets
```
Then the readbacks of ADR-009 and the HQ decision in Studio show the WP-RECORDS changes as drafts marked delegated, and CI runs the whole of `pnpm test`. The receipt cites the Linux CI run at this package's head as the first run of `copy.test.ts` and of the `structure-ui.test.ts` pins of WP-SCREENS and WP-PAGES (rule 3, D58). The branch targets the console's task or integration branch, never `main`: 0048 reaches `main` first as a migration-only candidate, and no console runtime code follows until the founder has applied it and a production readback shows it (F17); no real venue sees the console before the rest of the release order holds (F21's amending record reviewed by the founder and merged, F22, F24, F25 and F26, with WP-HQ built; the order section above).

---

## WP-HQ. HQ's side, in Studio (D53)

**Purpose.** Without it no venue can exist outside tests: `signDirectoryRequest` is for tests and the rehearsal only, ADR-009 line 91 keeps creating a venue in HQ, and `evidence/prove-studio-side.md:348` says the Studio caller is not built. This package builds HQ's signed caller of `venue-directory`, the HQ screen, and a golden-vector test that keeps Studio's signer and the App's from drifting.

**Before starting.** Read Studio's own `AGENTS.md` and repository commands. This entry names the outcome, not Studio's file layout, which the design did not read.

**Files owned.** In Studio, on its own task branch:
- Creates: the HQ caller of `venue-directory`, signing with Studio's copy of the directory signer (byte-identical pairs, the issuance pattern of `DESIGN.md` 3.4); the HQ screen that provisions a venue, sets its terms and standing, invites its owner, and reads `read_organisation` and `read_plans`; their tests; a byte-identical copy of the App's `src/lib/venue-directory/golden-vector.json` at a recorded App commit, and a test asserting that Studio's signer produces its recorded headers (`DESIGN.md` 9.3).
- Edits: nothing in the App.

**Depends on.** WP-DIR: the protocol, the signer and `golden-vector.json` at a recorded App commit.

**Done when.** Studio's own declared gate passes (`pnpm typecheck`, `pnpm test` and `pnpm build`, per the workspace contract); the golden-vector test passes against the vector file at that App commit; and the HQ screen renders in Studio's review or development mode against a stubbed directory answer with invented venues only (HQ's existing screen patterns; no new look is picked), with a rendered check by whoever is permitted to run a server. No secret is created, stored or set by the package: `VENUE_DIRECTORY_SECRET` and `VENUE_DIRECTORY_KEY_EPOCH` in both deployments are the founder's (F26). The branch targets Studio's task or integration branch, never `main`.
