# Started day: where and when to write it

Step key: started-day. Read-only research and proof. Nothing in the App checkout was edited by this step.

App checkout: the App's `feat-venue-console` checkout, HEAD `86971d494d2eac46d8ba2acd4b09cb8dd3840418`. App paths below are relative to it. "Lab" means `docs/design/labs/venue-console-2026-12/` in the App's `design-venue-console-directions` checkout. "Studio records" means the Studio `docs-venue-console-records` checkout. (Proof-folder copy: only local absolute paths were rewritten.)

## 0. The answer in short

1. **No neutral record carries the claim time.** The only copy is `entitlements.started_at`. A claim writes one other timed row, a template receipt keyed by the couple's own project, holding the couple's date, stamped by wall clock and deleted with the project. So the claim path stays untouched and nothing it already emits can be used (proof P5).
2. **Where:** one console-side function in `src/server/venue-console/` (working name `reconcileStartedPlans`) is the only writer of `organisation_plans.started_on`, of an observation mark on the same row (working name `start_observed_at`) and of the `plan_redeemed` event.
3. **When:** the first time any console code sees the readback say `claimed` for a plan that has no observation mark. That is on every list or detail load, and inside every plan action. It is lazy and idempotent. No scheduled job in version 1.
4. **How:** read `entitlements.started_at` through the confirmed read path, outside the write. Then one immediate transaction: a guarded update that only succeeds while the mark is null, and the event insert. A failed write never fails the page.
5. **Which day:** the UTC calendar day of `started_at`. UTC day plus 548 is always the day the 548-day floor ends. The Irish day plus 548 names a day after the plan has ended for 1.72% of possible claim instants (proof P2b).
6. **Time left:** the console may say "at least until `started_on` plus 548 days" and nothing stronger. The real `expires_at` is the couple's own date plus 90 days whenever that is later, and it moves when they move the date (proof P3).
7. **Erasure:** the readback still says `claimed`, the start instant is gone, and the console tables are not touched. Safe default: the console shows no change. `started_on`, the label and the venue-typed date stay. The typed address is removable by a tested function with no schedule.
8. **Residual limit that cannot be closed without editing the claim path:** a plan started and then erased before any console read or write sees it has no day, ever. The view model already allows a started plan with a null day (`src/lib/venue-console/model.ts:186-187`).

## 1. What was read and what was run

Read in full: `src/server/venue-issuance/canonical.ts`, `erasure.ts`, `store.ts`; `src/server/db/comp-redemption.ts`; `src/lib/venue-console/model.ts`, `flags.ts`, `flags.test.ts`, `review-fixture.ts`; `src/lib/venue-access-term.ts`; `src/server/db/couple-access-term.ts`, `sponsored-wedding-date.ts`, `apply-template.ts`; all five routes under `src/app/api/cron/`; `vercel.json`; ADR-009 and the 2 December decision record in the Studio records; lab `lib.js`, `fixture.js`, `lock.md`; the map `redemption-entitlement.md`. Read in part: `schema.ts`, `account-erasure.ts`, `project-deletion-rows.ts`, `DEPLOY.md`, the Next.js docs shipped in `node_modules/next/dist/docs`.

Run, all from the App checkout with the single-file form the brief allows:

| Command | Result |
| --- | --- |
| `node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 "<proof folder>/_work/started-day-proof.test.ts"` | 8 of 8 pass, 91.9 s |
| same form, `.../_work/started-day-fk-probe.test.ts` | prints `fileDb foreign_keys: start=0 afterTx=1 afterExplicitOff=0 afterSecondTx=1` |
| same form, `src/lib/venue-console/model.test.ts`, `flags.test.ts`, `review-fixture.test.ts` | 30 of 30 pass |
| same form, `src/server/venue-issuance/canonical.test.ts`, `erasure.test.ts` | 14 of 14 pass |

The proof file uses the App's own in-memory database helper, the real `executeVenueIssuance`, the real `claimCompEntitlement` and the real `eraseAccountData`, with invented ids only. No network, no install, no migration tool.

Not run: `pnpm test`, `pnpm db:contract`, typecheck, lint, build, any dev server.

## 2. The read path, confirmed

The sketch in `redemption-entitlement.md` section 3 is correct. Exact signatures:

| Step | Signature | Where |
| --- | --- | --- |
| types | `export type VenueIssuanceDb = LibSQLDatabase<typeof schema>;` and `type Reader = Pick<VenueIssuanceDb, "select">;` (not exported) | `src/server/venue-issuance/canonical.ts:11-12` |
| manifest | `export async function readManifest(reader: Reader, issuanceId: string): Promise<IssuanceManifest>` | `canonical.ts:39-48` |
| code row | `export async function readCode(reader: Reader, manifest: IssuanceManifest, expected: IssuanceManifest["codes"][number])` | `canonical.ts:49-55` |
| state | `export async function readback(reader: Reader, manifest: IssuanceManifest, now: number): Promise<IssuanceReadback>` | `canonical.ts:56-83` |
| erased? | `export async function readErasedConsumption(reader: Reader, manifest: IssuanceManifest, code: IssuanceManifest["codes"][number]): Promise<boolean>` | `canonical.ts:21-32` |

The chain for one plan is: plan row holds `(issuanceId, licenseCodeId)`; `readManifest` gives the manifest; find the entry with that `licenseCodeId`; `readCode` gives the `comp_codes` row; then

```ts
db.select({ startedAt: entitlements.startedAt }).from(entitlements)
  .where(and(eq(entitlements.source, "comp"), eq(entitlements.notes, "comp:" + row.code)))
```

Proof P1 runs exactly this against a real issuance and claim. What it established:

- The start instant is stored at whole seconds. A claim at `2027-06-09T23:30:17.900Z` reads back `2027-06-09T23:30:17.000Z`. The column is `integer(..., { mode: "timestamp" })` at `src/server/db/schema.ts:982-984`; the claim writes `startedAt: now` at `src/server/db/comp-redemption.ts:74`.
- The readback carries no time of the claim. Its return value has only `version, issuanceId, manifestHash, checkedAt, codes` (`canonical.ts:82`), the grants query inside it projects only `id` (`canonical.ts:63-64`), and the state is one of `available | claimed | withdrawn` (`canonical.ts:80`).
- `comp_codes` has no redeemed-at column (`schema.ts:950-961`). P1 asserts its keys are `code, createdAt, durationDays, expiresAt, notes, quantity, redeemed, tier`.

Three things the build must respect on this path:

1. **The read is cross-tenant** and needs an `isolation-ok:` comment for the tenant-scope gate. Precedents: `canonical.ts:60`, `:95`, `:113`, and `src/app/api/internal/partner-stats/route.ts:97-103`, which projects only `startedAt` and `reachedBoardAt` (`:104-112`).
2. **`readCode` returns the whole row, including the bearer code.** The console-side function holds it in one local variable, only to build the `notes` match. It must never be returned, logged or put in a payload.
3. **A failed query can carry the code in its message.** `node_modules/drizzle-orm/errors.js:10-19` builds `Failed query: <sql> params: <params>`. The reconcile must catch with a bare `catch {` and log a fixed string, as `src/server/db/venue-welcome.ts:134-138` does. Whether the libSQL session throws this class for this query was not run.

Optional hardening, not proven here: add one neutral reader beside `readCanonicalVenueClaim` in `canonical.ts` that returns only `Date | null`, so the code never leaves the issuance module. It would be a read helper in the issuance module, not an edit to the claim, and it must not mention the console because every non-test file in that folder is scanned (`src/lib/venue-console/flags.test.ts:47-66`). The zero-edit composition above is what P1 proved and is enough.

## 3. Every realistic mechanism

### (d) A neutral hook already emitted by the claim: none exists

Proof P5 diffs the database before and after one venue claim. Besides the grant and the counter, the claim adds exactly one `meta` row:

- key `board:<projectId>:template-application:<64 hex>` (`src/server/db/apply-template.ts:83`), so it is keyed by the couple's own project;
- its JSON holds `fingerprint, anchorDate, taskCount`, and `anchorDate` is the couple's date (`apply-template.ts:128-130`);
- its time is the wall clock rounded to the second (`apply-template.ts:104`), not the claim's `now` (`comp-redemption.ts:39`);
- it is deleted with the project (`src/server/account-erasure.ts:944`, `src/server/projects/project-deletion-rows.ts:125`).

The task rows and activity rows the template writes are also the couple's project content. `comp_codes` only increments `redeemed` (`comp-redemption.ts:68-69`). `reached_board_at` is a later time on the same grant row and goes with it (`src/server/db/venue-welcome.ts:114-140`).

Decision: rejected. There is no console-agnostic record of the time, and the one timed row is the couple's own and carries their date. Under the brief's rule, this means the claim path is not edited.

### (a) Reconcile on a console write, or a dedicated server action

Precedent: Server Actions are POST and are where the Next.js docs put mutations (`node_modules/next/dist/docs/01-app/02-guides/data-security.md:601`). The issuance store already tells a writer about a start: withdraw returns `already_claimed` (`src/server/venue-issuance/store.ts:44`, `:51`).

Cost if it is the only mechanism: the state on screen is still right, because it is derived live from the readback (`src/lib/venue-console/model.ts:100-106`), but the day stays empty until somebody happens to act on a plan. The window in which an erasure can destroy the only copy is the longest of all options.

A dedicated action fired by the client on mount would fix the timing but adds client code and a second round trip on every load. One grep found no on-mount server action in the App. Not exhaustive.

Decision: keep as a second call site (every plan action runs the reconcile for the plans it touches), not as the only one.

### (b) Reconcile during a page load

What the docs say: "Mutations (e.g. logging out users, updating databases, invalidating caches) should never be a side-effect, either in Server or Client Components" (`data-security.md:567-569`). The same passage says what Next.js actually blocks in render: setting cookies and cache revalidation. A plain database write is not blocked.

What the App does today, four render-time writes:

| Where | What it writes during render |
| --- | --- |
| `src/app/redeem/[code]/page.tsx:52-54` | the claim itself |
| `src/app/app/tasks/page.tsx:60-63` | `markVenueEntitlementReached`, idempotent on `reached_board_at IS NULL`, errors swallowed (`src/server/db/venue-welcome.ts:114-140`) |
| `src/app/welcome/page.tsx:41`, `src/app/welcome/plan/page.tsx:30` | `ensureUserProvisioned` |
| `src/app/welcome/page.tsx:98-100` | `persistOnboardingSubmission`, with a comment that the action form "is illegal during route render" because it revalidates |

The redeem page is the weakest precedent to lean on: it changes state from a bearer link on a GET. The closest is `markVenueEntitlementReached`: a first-observation mark, guarded on null, derived from stored facts, not from anything in the request, and silent on failure. The reconcile has the same shape.

Why the usual objections do not bite here:

- **Repeat or stray GETs.** The write is idempotent and takes no input from the request beyond the organisation the session already authorises. A second load writes nothing.
- **Prefetch.** A dynamic route is skipped by prefetch unless it has a `loading.js` boundary, and then only the shell down to that boundary is fetched (`node_modules/next/dist/docs/01-app/02-guides/prefetching.md:31`, table `:33-37`). Read, not run against this route.
- **Caching.** `next.config.ts` has no `cacheComponents`. If the console page is ever cached, the reconcile runs less often. That is slower, not wrong.

Cost: it is a deliberate exception to the framework's guidance and must be written as a pure database helper with no cookies, no `revalidatePath`, no redirect, awaited inside a `try` with a bare `catch`.

`after()` from `next/server` may be called in a Server Component and runs after the response (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md:6-8`). The App uses it only for diagnostics (`src/server/diagnostics/identity-outbound.ts`, `identity-timing.ts`, `task-timing.ts`, `src/server/ping/assistant/runtime.ts:54`). It would move the write off the response path, at the price of a silent, harder to test write. Kept as a later refinement, not the first build.

Decision: accepted as the main call site.

### (c) A scheduled reconcile

Every route under `src/app/api/cron/`:

| Route | Method and auth | Scheduled in `vercel.json`? |
| --- | --- | --- |
| `digest/route.ts` | GET, `CRON_SECRET` bearer, padded timing-safe compare (`:41-91`) | yes, `/api/cron/digest?send=1` at `0 9 * * *` |
| `project-drive-grant-repair/route.ts` (+ `route-handler.ts`) | `CRON_SECRET` (`route-handler.ts:105-110`), four flags (`:163-180`), `maxDuration = 300`, heartbeat wrapper (`route.ts:10-13`) | yes, `15 3 * * *` |
| `outbox/route.ts` | POST with a GET alias (`:36`, `:92-94`), `CRON_SECRET` (`:12-19`) plus two more secrets (`:38-42`) | no |
| `sponsored-use/route.ts` | POST only (`:7-10`), `CRON_SECRET` | no |
| `weekly-digest/route.ts` | GET, plain string inequality compare, not timing-safe (`:52`), needs `?workspace=` (`:60-67`), described as not auto-scheduled | no |

The third `vercel.json` cron is `/api/timeline/reminders` at `0 9 * * *`, outside the cron folder.

How schedules are declared: only the `crons` array in `vercel.json` schedules anything. Two cron routes exist in code and are not scheduled, which shows that code alone schedules nothing. `docs/SPONSORED_USE_DELIVERY.md:39` says the same in words for the sponsored-use worker: "no Vercel or workflow changes were made here". `/api/cron/(.*)` is public at the proxy and relies on the bearer (`src/proxy.ts:170`). `DEPLOY.md` section 5 (`:395-405`) says the Hobby plan allows only daily jobs (`:402`) and asks for the entries to be confirmed in the Vercel settings after the first deploy.

So a scheduled reconcile is code and deployment configuration: a route and its test, a `vercel.json` entry, a `DEPLOY.md` update, `CRON_SECRET` present in the target environment, and a human check in Vercel. It runs daily at best. The programme does not authorise production changes, so this is a deployment decision, not a build detail.

It would also not close the gap. A couple who starts and erases within the same day is still missed.

Do not piggyback on the digest cron. Its entitlement reconcile sits after an early return for the scheduled, impersonal shape (`src/app/api/cron/digest/route.ts:108-114` before `:153-164`), so in the scheduled shape that piggyback does not run. Read, not run.

Decision: not in version 1. Shape `reconcileStartedPlans` so a cron route, or a manual trigger like `src/app/api/internal/reconcile-entitlements/route.ts`, can call it later without change.

### Two others considered and rejected

- **A database trigger on `entitlements`.** ADR-009 says "no trigger" (Studio records `docs/architecture/ADR-009-venue-console.md:68`). A trigger would also run inside the claim transaction and tie the claim to console tables.
- **A call after the claim, in the redeem page or the redeem action.** `src/server/actions/comp.ts` is scanned by the structural test. The redeem page is not in the scan list (`flags.test.ts:47-66`), so a call there would pass the test while defeating its purpose, and it would miss the second caller of the action (`src/components/app/settings/sections/billing.tsx:165`).

## 4. The write

**Columns on `organisation_plans` (in 0048, the tables are new there):**

- `started_on` text, `YYYY-MM-DD`, nullable.
- `start_observed_at` integer timestamp, nullable. The console's own clock at the moment it first saw `claimed`. Never the claim instant. Never shown.

Why the mark as well as the day: a plan first seen after the couple's erasure has no day, and without a mark it would be re-read on every load for ever. The mark also makes the guard a single-column test.

**The function, in order:**

1. Outside any write transaction: for each plan in scope whose readback state is `claimed` and whose mark is null, read `started_at` through the path in section 2.
2. Cut the day with the one policy function (section 5). If no grant row came back, the day is null.
3. One transaction with `{ behavior: "immediate" }`, as the claim uses: `UPDATE organisation_plans SET started_on = ?, start_observed_at = ? WHERE id = ? AND organisation_id = ? AND start_observed_at IS NULL`, and check that one row changed (row count as `src/server/venue-issuance/store.ts:49-51` does, or `RETURNING`). Only if a row changed, insert the event.
4. Return the day to the caller so the page can show it even if step 3 failed. Next load retries.

**The event:** kind `plan_redeemed` (`model.ts:273`), payload `{}` because its allowed keys are empty (`model.ts:293`), actor null and never the couple's user id, `created_at` the console clock. Add a partial unique index for one `plan_redeemed` per plan as a second guard. Partial unique indexes already exist in `drizzle/0014_current_schema_baseline.sql:278` and `drizzle/0031_event_purchase_designations.sql:26`.

**The activity record shows a start by its day, never its hour.** The event's `created_at` is when the console noticed, which can be seconds after the claim if a coordinator has the page open. The view must render `plan_redeemed` from `started_on` and sort by it. The lab already models this (`fixture.js:190-191`, `:198` with `dayOnly: true`); `src/lib/venue-console/review-fixture.ts:106` does not (section 8).

**Two staff load at once:** both read `claimed` with no mark, one update changes a row and writes the event, the other changes none and writes nothing. Busy handling inside the transaction belongs to the atomicity step; this step did not test it.

**Import direction:** console code imports the issuance read helpers. Nothing in the issuance folder or the claim path imports console code, so the structural test keeps passing.

**When the console is read-only:** `writesAllowed` is documented as covering "a new plan, a resend, a withdrawal or a staff change" (`src/lib/venue-console/flags.ts:31`). The reconcile is none of those. Recommended default: it runs whenever a console read runs, including while writes are off, because otherwise switching writes off silently widens the erasure window.

## 5. Which calendar day

**Precedents in the App.** The house helpers for a day are UTC: `normaliseWeddingDateMs` returns UTC midnight (`src/lib/venue-access-term.ts:56-70`) and `weddingDateLabel` is "The UTC calendar day of an instant" (`:74-77`). A zone-aware helper also exists: `calendarDateInTimeZone(instant, timeZone)` (`src/lib/planning/dates.ts:67`), with `calendarDaysBetween` (`:58`). The pinned review frame is `Europe/Dublin` (`src/lib/calendar-frame.ts:72-77`). The couple's own expiry date is formatted in `Europe/London` (`src/components/redeem/redeem-expiry-date.ts:1-9`).

**What the lab assumes.** `lib.js:20-25` says day strings are "read as UTC and never shifted" and instants are read in Irish time; `today` and `dayOf` are Irish (`lib.js:28-40`). `fixture.js:24-25` sets `now` in Irish time and `fixture.js:64-65` says "redeemed is a day, never a time". The App's review fixture matches: `REVIEW_NOW = "2027-04-14T10:40:00+01:00"` (`review-fixture.ts:25-26`) and `startedOn` values are typed days. So both fixtures hand the interface a day that is already cut. Neither one says which zone cut it, and neither would fail under either choice. The choice is the server's.

**The decision: store the UTC day of `started_at`.** Proof P2, for a claim at `2027-06-09T23:30:17Z`:

| | UTC cut | Irish cut |
| --- | --- | --- |
| start day | 2027-06-09 | 2027-06-10 |
| start day + 548 | 2028-12-08 | 2028-12-09 |
| the 548-day floor really ends | `2028-12-08T23:30:17Z`, which is 23:30 on 8 December on an Irish clock, and "8 December 2028" on the couple's own screen | same |

Proof P2b sweeps every ten minutes of 2027 and 2028, 105,264 instants:

- UTC day + 548 equals the UTC day the floor ends on, every time, and is never after the Irish day it ends on: 0 overstatements.
- Irish day + 548 is after the Irish day the floor ends on 1,806 times, 1.72%. Every case is a claim between 23:00 and 24:00 UTC, which is midnight to 1 a.m. on an Irish summer clock. By arithmetic, not asserted in the test, these are summer-time claims whose end falls in winter time.

Why not store both cuts: in that window the two days would differ by 547 instead of 548, which tells a reader the couple started between midnight and 1 a.m. That is an hour, and the lock says a start is shown "by its day, never its hour" (lab `lock.md:101`). One stored day, one cut.

**What it costs.** For a start in that same hour the console shows the day before the Irish wall-calendar day. A plan made at 00:10 Irish summer time and started twenty minutes later would read "made 10 June, started 9 June". So:

- "Today" for counting days left is the Irish day. Ireland is never behind UTC, so an Irish today can only make days left smaller, never larger.
- Any count between two days must cut both the same way and clamp at zero. Lab `lib.js:146-152` (`typicalDaysToStart`) mixes an Irish-cut made day with the typed start day; the App version must not.

All of this goes in the single policy module as three small pure functions: instant to start day, start day to floor day, and days left from today.

## 6. Erasure

**What the readback says.** `claimed`, unchanged. Proof P4 runs the real `eraseAccountData` after a claim: the grant read returns no rows, `readCanonicalVenueClaim` returns null, and the readback states are still `["claimed", "available"]`. The existing test asserts the same (`src/server/venue-issuance/erasure.test.ts:80`).

**What is left in the canonical tables.** The code row with its counter, the manifest receipt, and the erased-consumption receipt. The receipt's JSON has exactly four keys, `version, manifestHash, codeFingerprint, reason` (`canonical.ts:16-18`), with the comment "Capacity history only: contains no recipient, project, grant or bearer" (`:19-20`). P4 asserts it contains no clerk id, project id, entitlement id or code. Nothing there identifies the couple.

One thing is left that the console must never read: the receipt's `meta` row has `updated_at`, which defaults to `unixepoch()` (`schema.ts:902`) and is not set by the insert (`src/server/venue-issuance/erasure.ts:41-44`). It is the moment the couple was erased. P4 printed it.

**What would be left in the new tables.** Only what the venue typed or the console observed: label, venue-typed wedding date, typed address, `started_on`, and events with empty or allowlisted payloads. These identify the couple because the venue named them. No account id, project id, grant id or code may be stored there (`VENUE_FORBIDDEN_KEY_PATTERN`, `model.ts:218-219`), so account erasure has nothing in them to chase.

**What the code does today for comparable fields.**

- `workspace_sponsorships` (`schema.ts:415-452`) holds a sponsor-facing label and date the couple consented to, keyed by the couple's project. Project deletion removes it by an explicit statement (`src/server/projects/project-deletion-rows.ts:120-121`, events at `:117-118`). Account erasure has no statement for it: it goes only through the foreign key cascade when the project row is deleted (`src/server/account-erasure.ts:953`). Proof P6: with foreign keys enforced, 0 rows left; with them really off, 1 row left.
- The erased-consumption receipt keeps the venue's capacity fact and drops the person.

So the house pattern is: what lives in the couple's scope goes with the couple; what is the venue's own count stays, without the person.

**What follows for the new tables.**

1. They are venue-scoped. `eraseEntitlementsInTransaction(transaction: Transaction, scope: SQL): Promise<void>` (`erasure.ts:14`) returns nothing and may not import console code, so nothing can be removed from console tables at the moment of erasure without changing it. Do not change it.
2. Do not rely on cascades for cleanup. Account erasure's own header says it does not (`account-erasure.ts:139-149`), and the test harness cannot be trusted to catch a missing statement (section 8). Give the new tables' staff columns no foreign key to `users` that a couple's erasure could trip, and write explicit statements for staff erasure.
3. `started_on`, the label and the venue-typed date may remain. They are the venue's own record of a gift it gave. Blanking them when a couple erases would itself tell the venue the couple erased, which is per-couple activity the privacy boundary bars.
4. The typed address is the one field with no purpose once the plan has started or been withdrawn. This is founder question 5 (ADR-009 `:151`, open). Safe by default, as the brief sets it: nullable, removable, removed by one function driven only by venue-held facts, with a test, and no production schedule. The 30 days in the brief is a recommendation, not a decision, and lives as one constant in the policy module.
5. The same function may also clear the address when a console-side read sees the erased-consumption receipt through `readErasedConsumption`. Server-side, removal only, never displayed.
6. So that removal is not itself a signal, recommend the view does not show the address on a started plan at all.

No legal or compliance claim is made here.

## 7. Time left

**What the console can truthfully show for a started plan, from venue-held facts only:**

> at least until `started_on` + 548 days

with 548 imported as `VENUE_EDITION_COUPLE_ACCESS_DAYS` (`src/lib/venue-access-term.ts:40`), never retyped, and "days left" counted from the Irish today and clamped at zero.

Why this is true: the grant's end is the later of the claim instant plus the minted term and the couple's own date plus 90 days (`venue-access-term.ts:92-113`, floor at `:109`, max at `:112`), and every console-issued manifest has `durationDays: 548` (`src/server/venue-issuance/store.ts:30`). The floor is all the venue's facts can support.

Three limits on the wording:

1. **After that day the console cannot say "Ended".** A couple's own later date extends the plan and the venue is not told. Lab `lib.js:80` returns "Ended"; the App must not.
2. **"At least" describes the gift, not a guarantee the couple still holds it.** After an erasure the readback still says `claimed`, and epoch zero is a revocation value (`src/server/db/sponsored-wedding-date.ts:28`, `store.ts:49`). The console knows about neither.
3. **The venue-typed wedding date is not an input today.** ADR-009 section 4 (`:119`) and lab `lib.js:60-77` compute the date from it. The code does not honour it: the manifest is fixed at 548 and the grant is computed from the couple's own project date (`comp-redemption.ts:64-67`, `src/server/db/couple-access-term.ts:95-114`). That is section 5 of the ADR, not approved. Lab `lock.md:127-134` already says the line falls back to eighteen months from the start. No screen may promise three months after the day.

**Showing the real `expires_at` would disclose the couple's own date.** Proof P3: a couple whose own project date is 2029-06-09 gets `expires_at = 2029-09-07T00:00:00.000Z`. Subtract `VENUE_EDITION_WEDDING_GRACE_DAYS` (`venue-access-term.ts:43`) and the result is 2029-06-09. When the couple moves the date to 2029-08-18 through `updateSponsoredWeddingDate` (`sponsored-wedding-date.ts:53-86`, write at `:78-81`), the grant becomes `2029-11-16T00:00:00.000Z`, so the value also reports each change. Proof P3b: with no couple date, `expires_at` is the claim instant plus 548 days to the second, so it would disclose the time of day the couple started.

`VENUE_PLAN_VIEW_KEYS` has no term key (`model.ts:158-171`). If the build adds one it should be a day derived from `started_on` by the policy function, and the allowlist test should be extended with it.

## 8. Conflicts between documents and code

| # | Conflict | Current truth |
| --- | --- | --- |
| 1 | ADR-009 section 4 (`:119`), the decision record and lab `lib.js:60-77` compute "how long a plan runs" from the venue-typed wedding date. | The code uses 548 days and the couple's own date. Until section 5 is approved the figure is start day + 548 only. |
| 2 | `review-fixture.ts:106` gives a `plan_redeemed` event an hour (`at: "2027-03-17T19:44:00+00:00"`). | Lab `lock.md:101` and `fixture.js:190-191` say a start is a day, never an hour. The fixture and the event view need a day-only form. |
| 3 | Lab `lib.js:80` says "Ended" after the term. | Not knowable from venue-held facts. |
| 4 | Comments in `src/server/db/memory-test-db.ts:16-17` and the maps say tests run with foreign keys off. | `freshFileDb` sets the pragma once (`:82`), but the probe shows it reads 1 after the first interactive transaction and again after each later one. A cascade-only cleanup can pass in tests. |
| 5 | The digest cron is described as also reconciling entitlements. | In the scheduled shape it returns before that code (`digest/route.ts:108-114`, `:153-164`). Read, not run. |
| 6 | The structural test is meant to keep console code off the claim path. | It does not scan `src/app/redeem/[code]/page.tsx`, `src/server/account-erasure.ts` or `src/server/projects/project-deletion-rows.ts` (`flags.test.ts:47-66`). Add them. |

## 9. Delegated decisions made here

These are agent choices under the approved delegation. None is a founder approval.

1. One console-side writer, called lazily from console reads and console writes. No scheduled job in version 1.
2. `started_on` is the UTC calendar day of `entitlements.started_at`.
3. "Today" for counting days left is the Irish day; counts clamp at zero.
4. Time left is "at least until start day + 548 days", with the constant imported. No "Ended", no promise tied to the wedding day.
5. The `plan_redeemed` event has no actor and an empty payload, and is shown and sorted by the start day.
6. A plan first seen after the couple's erasure is marked observed with no day. The interface shows it as started and does not explain the missing day.
7. On erasure the console shows no change. `started_on`, label and venue-typed date remain. The typed address is removable by a tested function; no schedule and no retention period is set.
8. The reconcile runs while the console is visible even when writes are off.

Still the founder's: question 5 (how long the typed address is kept) and question 4 (opening the 548-day term).

## 10. Tests the build should add

1. Reconcile writes the day, the mark and one event for a claimed plan; a second run writes nothing.
2. Two concurrent runs produce one event (the unique index holds).
3. Claim at 23:30 UTC in June: stored day is the UTC day, and day + 548 equals the day the floor ends.
4. Erased before first observation: mark set, day null, one event, no throw.
5. Erased after observation: day unchanged, view unchanged.
6. A failing write does not fail the page loader and logs no code and no error message.
7. No venue response or export contains `expires_at`, any instant for a start, or the receipt's `updated_at`.
8. Days left uses the Irish today and never goes below zero; a made-to-started gap is never negative.
9. The address removal function clears the address for started and withdrawn plans and touches nothing else.
10. The structural scan list includes the redeem page and both erasure files.

## 11. Not verified

- The reconcile function does not exist. Section 4 is a design; only its read half was run (P1).
- Busy and lock behaviour of the write transaction: left to the atomicity step.
- That Vercel calls cron routes by GET, and any plan limits beyond what `DEPLOY.md:402` says.
- Whether production enforces foreign keys.
- Whether a new cron route must be registered in `experience/critical-fixtures.json` (`:1787-1793` hashes existing ones) or the route manifest check.
- Whether `after()` work is kept alive on the hosting platform.
- Prefetch behaviour for the console route: read from the docs, not run.
- Whether the libSQL driver raises `DrizzleQueryError` for the entitlements read: the class was read, no failure was provoked.
- That no App writer revokes a venue grant other than `store.ts:49`: one grep for `new Date(0)` (also `stripe-access.ts:126`, `:201`), not exhaustive.
- No on-mount server action precedent: one grep, not exhaustive.
- The audit-inside-transaction convention at `settings.ts:655-682` comes from the audit map, not from a direct read.
- Whether the shared entitlements mirror (`src/server/db/reconcile-entitlements.ts`) is cleaned when a couple is erased, and what Studio or HQ keep.
- `pnpm db:contract`, typecheck, lint, build and the full suite were not run. No screen was rendered.

## Files

- This report: `prove-started-day.md` in the proof folder.
- Proof: `_work/started-day-proof.test.ts`. Not committed to the proof folder (see its README.md): a `.test.ts` file there would be picked up by the App's typecheck.
- Foreign key probe: `_work/started-day-fk-probe.test.ts`. Not committed, for the same reason.
