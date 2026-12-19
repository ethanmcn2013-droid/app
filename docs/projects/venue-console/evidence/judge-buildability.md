# Judge: buildability and proof

Lens: can each design be built as written, in disjoint packages, with tests that fail on the defect they guard, and will it pass typecheck, lint, the first-contact language check, the performance budgets and the migration contract as the repository actually enforces them.

Source read: the three designs in full (`design-invariants.md` 2256 lines, `design-journeys.md` 1878 lines, `design-operations.md` 1458 lines). Code read in the App's `feat-venue-console` checkout at HEAD `86971d49`, clean. Lab states read from `lock.md:204-206` in `docs/design/labs/venue-console-2026-12/` on the App branch `design/venue-console-directions`, as it stood on 2 December 2026. (Proof-folder copy: only local absolute paths were rewritten.)

Run in this session (local, in-memory, no network, nothing installed):

1. A libSQL in-memory probe from the App worktree: one venue code with JSON notes and one operator code with free-text notes. The unguarded join `JOIN comp_codes c ON json_extract(c.notes, '$.venue_issuance.licenseCodeId') = p.licence_code_id` returned `SQLITE_ERROR: malformed JSON`. The guarded form `CASE WHEN json_valid(c.notes) THEN json_extract(...) END` returned the plan.
2. `parseManifest` from `src/lib/venue-issuance/protocol.ts`, imported through tsx (`_work/judge-ref-probe.ts`), with the reference `venue-console:v1:<sponsorId>:r1` for the sponsor ids `org_0123456789abcdef01234567`, `glenmara_house` and `org-` plus 32 hex. All three were accepted.

Everything else below is read, not run. Nothing was built, typechecked or linted; those outcomes are predictions and are marked as such.

---

## 1. Facts from the code that decide the scores

| # | Fact | Where |
|---|---|---|
| F1 | The eligibility reference pattern is `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/`. The class contains `.`, `_`, `:`, `/` and `-`, so an underscore is allowed. Confirmed by running `parseManifest` (run 2). | `src/lib/venue-issuance/protocol.ts:76` |
| F2 | The sponsor id pattern is `/^[A-Za-z0-9_-]{1,96}$/`. The longest composed reference is 17 + 96 + 2 + the revision digits, under the 160 limit. | `protocol.ts:71` |
| F3 | `VenueTotal` is `{ withheld: true } \| { withheld: false; count }`; `VenueRate` is `{ withheld: true } \| { withheld: false; numerator; denominator; percent }`. | `src/lib/venue-console/model.ts:238-241` |
| F4 | `model.test.ts` pins `venueRate(5, 10)` to `{ withheld: false, numerator: 5, denominator: 10, percent: 50 }` and `venueRate(6, 5)` to withheld ("an impossible rate is not shown"). | `src/lib/venue-console/model.test.ts:131-134` |
| F5 | `toVenuePlanView` and `VenuePlanView` are used by the review fixture, not only by tests. | `src/lib/venue-console/review-fixture.ts:21`, `:41`, `:58-60` |
| F6 | `safeVenueEventPayload` keeps integers 0 to 25 and strings matching `/^[a-z_]{1,24}$/`. The widest current payload is two 24-character values (`staff_role_changed` or `standing_changed`), which serialises to 67 characters. | `model.ts:296-318` |
| F7 | `flags.test.ts` reads raw source (comments included) of the redemption and issuance files and every non-test `.ts` under `src/server/venue-issuance/`, and fails on the text `VENUE_CONSOLE_ENABLED` or any match of `/venue-console/`. | `src/lib/venue-console/flags.test.ts:47-66` |
| F8 | `readback` makes at least four reads per code in the manifest (code row, grants, erased consumption, withdrawal receipt) and throws `conflict` for the whole manifest if any one code fails. The store calls it after every issue, read and withdraw, inside the immediate transaction. | `src/server/venue-issuance/canonical.ts:56-80`, `store.ts:15`, `:56-57` |
| F9 | Operator comp codes store free-typed notes. | `src/server/actions/comp.ts:73` |
| F10 | Critical fixture pins are the sha256 of the file text with CR and CRLF normalised to LF. `--write` rewrites only the registry; a stale pin is an error that exits before it. | `scripts/experience/critical-fixtures.mjs:477`, `:580-590` |
| F11 | Pinned files that the designs touch: `schema.ts` 3492, `email.ts` 3518, `sentry-scrub.ts` 2972, `store.ts` 3680, `store.test.ts` 3679, `erasure.test.ts` 3675, `account-erasure.ts` 3247, `account-export.ts` 3250, `tenant-scope-rules.mjs` 3668 and its test 3669, `venue-never-a-collaborator.test.ts` 3681, `invite/[token]/page.tsx` 1910, `product-urls.ts` 2903, `shell-nav.ts` 2654, `app-sidebar.tsx` 2638, `app-return.ts` 2772, `conversation-navigation-runtime.tsx` 1993, `invite-intent.ts` 2774. | `experience/critical-fixtures.json` at those lines |
| F12 | The first-contact language check scans `src/**/*.tsx` only, excluding tests. It flags `null`, `undefined`, `config`, `schema`, `payload` and the discipline words in any prose-like quoted string. | `scripts/check-first-contact-language.mjs:23-44`, `:173` |
| F13 | The performance contract's `total_client_js` is every chunk under `.next/static/chunks`, gzipped, ceiling 1198 KB. CI runs `pnpm perf:budgets`. | `contracts/venue-surface-performance-budgets.v1.json` (the `total_client_js` block), `.github/workflows/verify.yml:109-111` |
| F14 | The Playwright web server runs `next build && next start` with no `VENUE_CONSOLE_ENABLED`, so `isVenueConsoleEnabled` falls back to off under production mode. | `experience/playwright.config.ts:59-79`, `src/lib/venue-console/flags.ts:38` |
| F15 | In production mode the `/app` gate admits an allowlisted address or a holder of a `workspace_members` row, and otherwise redirects to `/waitlist`. | `src/server/app-access.ts:35-71` |
| F16 | The parity test refuses any call or import of `requireAppAccess()` under `src/app/app` and `src/components/app`. Lines 40-45 are the list of scanned folders. It does not require every page to call `requireAppAccessTasks()`. | `src/server/app-gate-parity.test.mjs:40-45`, `:99-124` |
| F17 | Receipt proofs must be a single `SELECT` or `PRAGMA` with no semicolon; the atomic guard wraps each in `SELECT value FROM (<proof>) LIMIT 1` and compares it as text. | `scripts/db/migrate.mjs:79`, `:276-280` |
| F18 | Existing `check()` declarations in `schema.ts` use the `sql` template with column references, not `sql.raw`. | `src/server/db/schema.ts:63-90` |
| F19 | The invite return path accepts `/invite/` plus `[A-Za-z0-9_-]{1,128}`. `org-`, `org_` and `vs_` prefixed 43-character secrets all fit. `/invite/(.*)` and `/api/internal/(.*)` are already public in the proxy. | `src/lib/auth/invite-intent.ts:4`, `src/proxy.ts:163`, `:180` |
| F20 | The sixteen lab states: `home`, `give`, `noemail`, `given`, `plans`, `plan`, `started`, `insights`, `team`, `account`, `first`, `loading`, `due`, `cancelled`, `unavailable`, `viewer`. Current `REVIEW_STATES` has eight values. | `lock.md:204-206`, `review-fixture.ts:138-140` |

---

## 2. Design: invariants

**Score: 8 / 10.**

### Smallest thing that meets the brief

Not the smallest. It builds a record page (`team/record`), use insights with a counted-from switch, and a five-operation directory service, beside the core give, withdraw, reveal, send and team flows. The lock asks for insights by day and week and for the five places, so most of this is in the brief; the separate record page is the one item a merge could defer. Everything it builds is specified to the statement.

### Disjoint packages

The ownership table names a single owner for every shared file and a pin table of 21 lines whose numbers I checked against F11; all match. The weakness is WP0: migration, receipt, schema, model, flags, policy, result, view model, invitation token, review fixture, tenant rules, scope, ids, events, mailer, write and three test files. Every other package waits on it. That is the longest serial step in any of the three designs.

### Test precision

The best of the three. Tests are named by behaviour and most would fail on the defect they guard: the reconcile case seeds a free-text comp note (the defect in F9 and run 1), the payload case tries an address, a code and a 64-character hash, the structure pins P1 to P19 read source the way `flags.test.ts` does, and a registration test stops a test file that never runs. One test needs sharpening: "the eligibility reference fits the protocol's pattern" only guards anything if it calls `parseManifest` with a 96-character sponsor id containing `_` and `-`.

### Review mode

Fourteen of sixteen states have a URL. `loading` is rendered by the fixture runner, which is reasonable. `given` is "after a sample give (the island shows its result state from a review prop)", but every action answers `preview` first in review mode (design line 957), so the route cannot reach `given`; only the component harness can. Not a full route map.

### Gates, as predicted

- Typecheck: the shapes it writes match F3. No predicted failure. Not run.
- Lint: not predicted to fail. Not run.
- First-contact language: copy lives in `result.ts` (`VENUE_REFUSAL_TEXT`), which F12 does not scan. The design does not say so and has no substitute check. The check will pass while not covering that copy.
- Performance: names the conflict between the map's 1.1 to 1.4 KiB and the critic's 2.5 KB with no room on the largest chunk, plans for the smaller, and offers a no-island fallback. Good. It does not say that F13 counts every chunk, so new route segments and the required client `error.tsx` count too.
- Contract gate: the SQL was run in a spike; the 70-character payload CHECK fits today's worst case of 67 (F6). The hand-hash command matches F10 exactly.

### Claims checked

| Claim | Verdict |
|---|---|
| The reference `venue-console:v1:<sponsorId>:r<rev>` fits `protocol.ts:54-79` (line 44) | True (F1, run 2) |
| `--write` writes only the registry; a stale pin exits (`critical-fixtures.mjs:580-590`) | True (F10) |
| The unguarded `json_extract` fails on free-text notes (line 1046) | True (run 1, F9) |
| The parity test does not require the wide gate on each page (line 1470) | True (F16) |
| `/invite/(.*)` public at `proxy.ts:163`; `/api/internal/(.*)` at `:180` | True (F19) |
| The 21 pin line numbers | True (F11) |

No false claims found in what I checked.

### Fatal flaws

None. Two risks a builder will hit: the WP0 bottleneck, and the Playwright production build leaving the console off (F14), which the design does not name.

### Ideas to keep

The B2 seam with the store body unchanged; the `json_valid` guard and its free-text test; the exact pin table and hash command; structure pins and the registration test; branded `VenueScope`; the 70-character payload CHECK (with the test advised in section 5); the delegated-decision framing; the explicit budget fallback.

---

## 3. Design: journeys

**Score: 6 / 10.**

### Smallest thing that meets the brief

About the same size as invariants: thirteen packages plus a decision package, with address correction, wedding date edits, address removal, retention and the directory. It also edits two pinned shared files (`src/server/email.ts`, `src/lib/sentry-scrub.ts`) that the other designs leave alone; invariants shows the `/invite/<token>` path is already covered (design line 50, F19), so the Sentry edit looks unnecessary.

### Disjoint packages

File ownership is disjoint as listed at lines 1752-1829, with one vague entry: package K owns "the launcher catalogue file" without naming it. The edits to `email.ts` and `sentry-scrub.ts` widen the pin refresh in package M.

### Test precision

Mostly precise, with two problems. Migration test case 7 (line 594) compares `sqlite_master` text with "the SQL Drizzle would create from `schema.ts`". `drizzle-orm` does not emit DDL; `drizzle-kit/api` does, but it quotes identifiers and orders constraints differently from the hand-written unquoted style (`drizzle/0047_conversation_chat_attachments.sql:2-12`), so whitespace normalisation will not make them equal, and using the generator brushes against the repository's rule against `drizzle-kit generate`. The design leans on that case to settle an open question (line 501). Predicted to fail as written; not run. Second, `words.test.ts` checks `.ts` copy against copies of the first-contact word lists: a good idea, but copies drift; it should import or parse the script's lists.

### Review mode

The best of the three. All sixteen lab states are in a table with a URL each: `given` is `/app/venue/plans/<ref>?given=1`, `loading` is `?state=loading` (`REVIEW_STATES` at line 754-755 includes it). It also names the Playwright switch-off (line 1395).

### Gates, as predicted

- Typecheck: removing `VenuePlanView` and `toVenuePlanView` breaks `review-fixture.ts:21`, `:41`, `:58-60` until package B rewrites it. B owns both files, so this is ordering, not a conflict.
- First-contact: names the `.tsx`-only scope (line 747), the only design that does, and adds a check.
- Performance: server-first, measures before keeping a client piece. Good.
- Contract gate: case 7 as above.

### Claims checked

| Claim | Verdict |
|---|---|
| `VenuePlanView`, `VENUE_PLAN_VIEW_KEYS`, `toVenuePlanView` "have no caller outside tests" (line 694) | False: `review-fixture.ts:21`, `:41`, `:58-60` (F5) |
| "every `/app` page calls `requireAppAccessTasks()`" per `app-gate-parity.test.mjs:40-45` (line 1321) | False as cited: lines 40-45 list the scanned folders and the test does not require the wide gate on each page (F16) |
| The reconcile read (lines 996-1002) works on the deployment's `comp_codes` | False: one free-text note raises `malformed JSON` for the whole statement (run 1, F9) |
| `/invite/org_<secret>` fits `invite-intent.ts:4` | True (F19) |
| The reference fits the protocol pattern (D5) | True (F1) |

### Fatal flaws

1. The reconcile statement at lines 996-1002 uses unguarded `json_extract` on `comp_codes.notes`. Run 1 shows it fails as soon as any operator code with typed notes exists. Reconcile is wrapped in `try`/`catch` "so a failure never breaks a page" (line 990), so every venue's plans silently never show a start day. A one-line fix, but as written it is wrong and no listed test seeds a free-text note.
2. Migration test case 7 cannot pass as specified.

### Ideas to keep

The sixteen-state URL table with `?given=1` and `?state=loading`; the `words.test.ts` idea (importing the real word lists); naming the Playwright switch-off; the risk note that venue staff pass the `/app` gate only because a personal workspace is provisioned (line 1846, F15); the derived `hqViewEventId` so a replayed operator read is one row.

---

## 4. Design: operations

**Score: 6.5 / 10.**

### Smallest thing that meets the brief

Similar size. It adds bounded reconcile, a read-cost test and a send-failure split, which are operational strength rather than scope creep.

### Disjoint packages

Clean rules (line 1383): one owner per file, WP1 alone edits `package.json` and `app-test-stages.json`, WP11 alone edits the fixture pins and registry. `once.test.ts` as a new file keeps `store.test.ts` byte-identical so only one pin moves (line 685). Email templates stay out of pinned `email.ts`.

### Test precision

`read-cost.test.ts` and the bounded reconcile are the best operational tests in any design. The receipt proofs that use `WHERE` on `pragma_foreign_key_list(...)` are marked unverified; under F17 they are acceptable if each aliases its scalar as `value`. Plausible, not run.

### Review mode

Incomplete. `REVIEW_STATES` grows by eight names (line 1152) but there is no table from the sixteen lab names to addresses, and `given` depends on a client keeping its change after a `preview` answer, so it needs a click rather than a URL. It does set `VENUE_CONSOLE_ENABLED=true` for the Playwright build (line 1154), the only design that fixes F14 at source.

### Gates, as predicted

- Typecheck: the `venueRate` and `typicalDays` bodies at lines 1010-1024 return `{ withheld: false, value }`, which matches neither `VenueRate` nor `VenueTotal` (F3). Object literals with an unknown property fail excess-property checks. The design admits it did not reopen the types (line 1029), but the code as written fails. Not run.
- Tests: the replacement `venueRate` drops the integer and `numerator > denominator` guards, so `venueRate(6, 5)` would be shown, contrary to `model.test.ts:133` (F4).
- First-contact: notes `reasons.ts` is not scanned and needs a human read. No automated substitute.
- Performance and contract: as the others.

### Claims checked

| Claim | Verdict |
|---|---|
| The reference pattern "has no underscore" and `venue-console:v1:<sponsorId>:...` "fails `parseManifest` for any sponsor id containing an underscore" (decision 6, line 25) | False: `protocol.ts:76` allows `_`; run 2 accepted three such references (F1) |
| The `venueRate` and `typicalDays` shapes (lines 1010-1024) | False against `model.ts:238-241` (F3) |
| `store.test.ts` can stay unchanged with a new `once.test.ts` | True; only `store.ts` pin moves (F11) |
| Copy in `.ts` is not scanned by the language check | True (F12) |
| The Playwright build has the console off unless set | True (F14) |

### Fatal flaws

1. One manifest per request. A withdraw of one plan runs `readback` over every code in its request, four or more reads each, inside the immediate write lock (F8); for a batch of 25 that is about a hundred reads to withdraw one plan. A single damaged code throws `conflict` for the whole manifest, so one bad row hides up to 24 healthy plans from the console and from HQ's read. Per-plan manifests (the other two designs) cost about six reads per withdraw and confine a fault to one plan.
2. The rate and total code fails typecheck as written and regresses the impossible-rate guard.

The reference "correction" is harmless to the build but it moves the reference from HQ's sponsor id to the App's internal organisation id, which HQ cannot resolve, and it rests on a misreading.

### Ideas to keep

Bounded reconcile (25 a load, five-minute spacing) with `start_checked_at`; `read-cost.test.ts`; `once.test.ts` as a new file; email templates outside pinned `email.ts`; dynamic imports so review mode never evaluates the database module, pinned by a structure test (line 1125); `VENUE_CONSOLE_ENABLED=true` in the Playwright env; the `address_refused` / `not_sent` split; nulling `request_hash` on removal.

---

## 5. Advice for the engineer who merges

Take invariants as the spine. Its SQL ran, its shapes match the code, its pins and hash command match the checker, and it found the one defect that would have failed silently in production.

From journeys, take the review-mode table, so all sixteen lab states have a URL (`?given=1`, `?state=loading`), and the copy check for `.ts` files, written to import or parse the word lists from `scripts/check-first-contact-language.mjs` rather than copy them.

From operations, take bounded reconcile with `start_checked_at` and `read-cost.test.ts`; `once.test.ts` as a new file so `store.test.ts` keeps its pin; email templates in their own file, not pinned `email.ts`; dynamic imports in pages; and `VENUE_CONSOLE_ENABLED=true` in `experience/playwright.config.ts` for the console specs only.

Do not take:
- journeys' unguarded `json_extract` (use invariants' `CASE WHEN json_valid(...)` and its free-text test);
- journeys' migration test case 7;
- journeys' edits to `email.ts` and `sentry-scrub.ts` unless a concrete leak is shown;
- operations' one manifest per request;
- operations' `venueRate` and `typicalDays` bodies (keep `model.ts:259-263` and add only the numerator-under-3 rule, keeping the guards pinned at `model.test.ts:131-134`);
- operations' organisation-id reference (the sponsor-id reference is valid, F1).

Restructure the packages:
- Split invariants' WP0 into WP0a (migration, receipt, ledger, journal, `schema.ts`, migration test, `db:contract`) and WP0b (pure rules in `src/lib/venue-console/`, review fixture, structure pins). Server work starts after WP0a and screen work after WP0b.
- Keep one owner each for `package.json`, `app-test-stages.json`, `critical-fixtures.json` and `registry.json`.
- Refresh pins with the hash command, not `--write` (F10).

Add these tests:
- For every event kind, the longest payload `safeVenueEventPayload` can produce is 70 characters or fewer. Today's worst case is 67 (F6), so one more key would make the database refuse the event and roll back the whole write.
- The eligibility reference test calls `parseManifest` with a 96-character sponsor id containing `_` and `-`.

Measure the client budget as soon as the first route and `error.tsx` land, not at the end. F13 counts every chunk, not only islands.

### What will take longest

1. The screens: sixteen states at four sizes in light and dark through a component harness, plus a real rendered route check.
2. The directory service, with its Studio pair and signed-auth tests.
3. The rehearsal.
4. The final pin refresh across about twenty pinned files, which must be last and serial.

### What will surprise the builders

1. `flags.test.ts` matches raw text, comments included (F7). Once `account-erasure.ts`, the redeem page and `project-deletion-rows.ts` join the scan (all three designs add them), those files may not import from any path containing `venue-console`. The erasure statements must import tables from `schema.ts` only.
2. Pins are not refreshed by `--write` (F10).
3. The language check ignores `.ts` and flags `null`, `config` and `schema` in `.tsx` prose (F12).
4. The Playwright matrix runs with the console off (F14).
5. Venue staff pass `/app` only because `getCurrentUser()` provisions a personal workspace (F15). If that changes, they land on `/waitlist`.
6. One typed operator note breaks any unguarded `json_extract` over `comp_codes` (F9, run 1).
7. The store's readback cost scales with manifest size (F8).
