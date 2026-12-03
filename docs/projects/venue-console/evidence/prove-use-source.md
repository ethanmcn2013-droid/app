# Venue console: is there a venue-safe source for "couples used their plans"

Read-only investigation for the venue console build (ADR-009 option 1). Nothing in any repository was changed. Probe scripts are in `use-source-probes/` beside this file. (Proof-folder copy: the four checkout paths below were rewritten as checkout names, and the probe folder, first called `use-source-scratch/`, was renamed; nothing else changed.) All seeded data is invented.

Paths used below:

- APP = the App's `feat-venue-console` checkout (branch `feat/venue-console`, HEAD `86971d49`). `git status` was clean when I re-ran the checks. At 20:50 on 2 December an untracked `src/server/venue-console/__spike__/` appeared there. I did not create it and did not read or touch it; it looks like another agent's work in the same run.
- LAB = `docs/design/labs/venue-console-2026-12` in the App's `design-venue-console-directions` checkout (HEAD `c64cb535`)
- REC = the Studio `docs-venue-console-records` checkout
- FUL = the Studio `feat-january-venue-fulfilment` checkout (HEAD `1f77d0e0`)

## Short answer

There is exactly one source in the App that can honestly feed "couples used their plans, by day": the sponsored-use receipt table `sponsored_use_intents`. It records one row each time a member of a venue-sponsored project creates a task, tied to the grant, and it is the only store that checks the couple's measurement choice before it writes. Every other candidate is either couple content, a page view, an invitation log, or a one-off stamp.

Three limits decide what the console can show:

1. **Capture is off.** The table is written only when `SPONSOR_USAGE_EVENTS=1` and a salt is set (APP `src/server/sponsored-use/capture.ts:15-18, 42`). The repo documents this as off by default and not activated (APP `docs/SPONSORED_USE_DELIVERY.md:21, 39`). Where it is off the table is empty, so the honest rendering is "not counted yet", never an unmarked day.
2. **It holds 35 days.** Rows older than 35 days are deleted (APP `src/lib/sponsored-use/service-auth.ts:11`, `src/server/sponsored-use/erasure.ts:53-54`). The last seven days and the last four whole weeks can be computed. "Every week since you joined" cannot.
3. **Couples cannot see or reach the choice.** The opt-out exists as a column, a server action and an API route. I found no screen that shows it and no couple-facing text that says a venue will see use totals. So this figure should not reach a real venue until that step exists. I make no compliance claim either way.

Inside those limits the per-venue daily count can be computed in one SQL statement that never touches a couple's project, tasks or activity, and returns only a label and a count. I ran it. No new aggregate table is needed in 0048.

"Added a date" has no venue-safe source and needs a new consent step. It should be dropped.

## 1. Which sources exist, at what grain, with what choice attached

| Source | What it records | Grain | Choice or consent attached | Venue-safe |
|---|---|---|---|---|
| `sponsored_use_intents`, kind `event` | A task was created in a project that has exactly one active canonical venue grant | One row per creation, keyed to `entitlement_id`, `created_at` in milliseconds, kept 35 days | Yes. Not written if the acting member or the gift's recipient has `sponsor_measurement_enabled = false` | Yes, as a per-venue count only |
| `tasks.completed_at` and other `tasks` columns | The couple's own work. Home's "year of activity" reads this | Per task, to the millisecond, and by hour of day | None. Governed by project membership | No |
| `activities` | The project activity feed | Per action | None. Governed by project membership | No |
| `workspace_events` | Invitations sent and accepted | Per invitation | None | No. It is relationship data, not use |
| `entitlements.started_at` | The moment the plan was started | One stamp per grant | Not needed. The start day is on the allowed list | Yes, as the start day only |
| `entitlements.reached_board_at` | First render of the board after redeeming | One stamp per grant | None. Not gated by the measurement choice | No. It is a page view |
| `workspace_sponsorships` | A label and a date the couple agreed to share | Per project | Opt-in, field by field | It confers nothing about use, and a venue redemption does not write it |
| `sponsored_use_subjects`, `sponsored_use_project_links` | Hash links kept to carry an erasure | `updated_at` per actor or per recipient | Same gate as capture | No. `updated_at` is a last-used time per couple |
| Notes, Timeline and task state call sites | Nothing. They go to a no-op sink | n/a | n/a | No data exists |
| Studio `sponsor_usage_daily` | The reporting engine's rollup | Sponsor per day | Phase A rules | Out of scope |

Evidence, source by source.

**`sponsored_use_intents`.** Schema at APP `src/server/sponsored-use/schema.ts:3-14`: "Private receipt, not a general outbox. No task text or raw actor/Project ids." Columns are `id, kind, actor_key, entitlement_id, epoch, payload, created_at, delivered_at`. Written by `captureTaskCreated` (APP `src/server/sponsored-use/capture.ts:40-76`):

- returns at once unless enabled and the salt is at least 16 characters (line 42);
- attributes the creation to the project's sole active comp grant, and requires the canonical venue claim to match the project and the time to be inside the grant (lines 47-51);
- reads the measurement choice of both the acting member and the recipient, and writes nothing if either is false (lines 55-57);
- stores `entitlementId: grant.id` and `createdAt: config.now` (lines 66-67).

The choice is `user_preferences.sponsor_measurement_enabled`, on by default (APP `drizzle/0040_sponsored_measurement_choice.sql:1`, APP `src/server/db/schema.ts:1050-1051`: "Controls sponsored-use measurement only; access is independent."). It can only be turned off: the server action is "One-way measurement withdrawal. The gift and all app capabilities remain." (APP `src/server/actions/preferences.ts:51-63`), and the route accepts only `{"enabled": false}` (APP `src/app/api/settings/sponsor-measurement/route.ts:18-30`).

**What "used" means in this source.** It means "someone who is a member of the couple's project created a task". It does not mean opened, viewed, edited a note or changed the timeline. It includes a collaborator the couple invited, because the row is attributed to the project's gift, not to the couple as people (capture.ts:45-47).

**Where the document and the code disagree.** APP `docs/SPONSORED_USE_DELIVERY.md:3` says the slice "captures only deliberate `addTaskAction` calls". The code has four call sites: APP `src/server/actions/tasks.ts:659`, `src/server/conversations/work-links.ts:293`, `src/server/ping/assistant/task-batch.ts:40` and `src/server/ping/command-service.ts:258`. The code wins. A task made from a conversation, or through Ping, also counts. I did not read those three call sites in depth, so whether each one is a deliberate act by a person is not verified.

**Home's year of activity.** APP `src/app/app/home/page.tsx:13`. It reads `tasks.completedAt` for done top-level tasks in the reader's own projects (APP `src/server/home/home-bento-read.ts:7-14, 92-96, 126`) and buckets finish moments by day and by hour (APP `src/lib/home/home-bento.ts:14, 259-300, 310`). It is the couple's own content, shown to the couple. ADR-007 says the portal never queries product content (FUL and REC `docs/architecture/ADR-007-venue-portal-phase-a.md:41-45`). It must not be reused for a venue.

**`reached_board_at`.** Set once on the first board render (APP `src/server/db/venue-welcome.ts:114` onward). It is exposed today only to HQ through partner-stats, which carries no suppression floor and says so: "NOT venue-facing" (APP `src/app/api/internal/partner-stats/route.ts:31-49, 97-112, 127-132`). It is not a per-day source and should not be shown to a venue.

**No last-seen column exists on users.** APP `src/server/db/schema.ts:230-246`.

**No couple-facing control or notice was found.** The venue welcome card says nothing about measurement (APP `src/components/welcome/venue-welcome-card.tsx:72-78`). A search for venue, sponsor, measur, usage and analytic in APP `src/components/app/settings/sections/privacy.tsx` and `src/components/settings/profile/data-privacy.tsx` found nothing. A `git grep` for `settings/sponsor` and `optOutOfSponsoredMeasurement` across `src`, `experience` and `scripts` found only the route, the action, a proxy test and a fixtures hash. The Studio privacy page on the fulfilment branch mentions entitlement, invitation and activation records for sponsors and does not mention use totals shown to a sponsor (FUL `src/app/privacy/page.tsx:17`).

## 2. Can a per-venue daily count of distinct couples be computed inside the existing boundary

Yes, narrowly, and not by the path the question names.

**Do not join through the workspace or the activity feed.** The safe path is:

`sponsored_use_intents` -> `entitlements` (by primary key) -> `comp_codes` (by primary key, from the grant's `comp:<code>` note) -> `organisation_plans` (by licence code id and issuance id).

It never reads `workspaces`, `tasks`, `activities` or `users`. It reads no column that says who the couple is. The code string is used only as a join key inside the database and is never selected.

Why this is inside the boundary:

- ADR-009 section 4 allows use by day and by week for all couples together, with a day marked only at three or more (REC `docs/architecture/ADR-009-venue-console.md:116-122`; decision record REC `content/hq/decisions/venue-console-2026-12-02.md:98-101`).
- It is the same purpose the rows were collected for. The rows exist to tell a sponsor, in total, whether its couples use their plans (ADR-007 lines 35-39).
- It honours the couple's choice at write time and again at read time.

**What an honest version must exclude.**

| Excluded | Why | How |
|---|---|---|
| A couple whose recipient has declined | The opt-out deletes only the opting-out person's own rows (APP `src/server/sponsored-use/erasure.ts:48`). A partner's rows under the same gift can stay for up to 35 days | Check the recipient's choice at read time: `COALESCE(up.sponsor_measurement_enabled, 1) = 1` |
| A member who has declined | Their rows are deleted at opt-out and none are written after (erasure.ts:48, capture.ts:55-57) | Nothing to do |
| An erased couple, a deleted account, a deleted project | The grant row is removed (APP `src/server/account-erasure.ts:937, 987`, `src/server/projects/project-deletion-rows.ts:112`) | The inner join on `entitlements` drops them |
| Events outside the grant's own interval | A grant that ended must stop counting | Compare `created_at` to `started_at` and `expires_at` |
| Erasure control rows | They are not use | `kind = 'event'` |
| Other venues | Tenancy | The organisation id comes from the server session, never from the request |
| Anything older than 35 days | The sweep only runs when the cron route is called (APP `src/server/sponsored-use/delivery.ts:52`). A late sweep must not let old rows show | Clamp the read to `now - RETENTION_MS` itself |
| Today | An open day changes under the reader and a mark appearing at 14:10 is a time of day | Closed Irish days only, through yesterday |

**What must never leave the server.** The count behind a day mark. The number of couples who are countable. The number who declined. Any hour or minute. Any per-plan flag. The response is a list of days with a yes or no, and week figures.

**Three things that keep this from being ready for a real venue.**

1. Capture has not been switched on, and that switch is a production flag this work does not open.
2. No couple-facing notice or visible control exists (section 1). Stated plainly: day and week use can be built and rehearsed on test data now, but it should not be shown to a real venue without a step that tells couples and lets them turn it off somewhere they can find. That step is new work and a founder matter. It is not in the venue console scope I was given.
3. The small-venue problem, which is founder question 6 and is not built (ADR-009 line 152). The venue knows exactly which couples have started. With three started couples, a marked day means all three named couples created a task that day. The lab's own numbers show the same gap by week. Recomputed from LAB `fixture.js` (`node -e` over the fixture, 2 December 2026):

| Week from | Couples shown | Started by week end | Remainder |
|---|---|---|---|
| 1 March | 6 | 6 | 0 |
| 8 March | 9 | 10 | 1 |
| 15 March | 9 | 12 | 3 |
| 22 March | 11 | 13 | 2 |
| 29 March | 10 | 15 | 5 |
| 5 April | 12 | 16 | 4 |

Three of the six bars leave a remainder under three. The first says every started couple used their plan that week.

**A known limit of computing on read.** If a couple opts out or is erased, a past mark can turn off. A venue that kept a copy of the earlier screen would learn that the count that day was exactly three and that somebody has since left the count. It does not say who when the venue has five or more started couples. Freezing past marks would avoid this, but it needs stored aggregates, which is the reporting engine.

## 3. The exact query shape, its cost, and isolation

**Shape.** One statement. Day and week edges are worked out in the server process in Irish time and passed in as rows, because SQLite has no time zone data (`VENUE_TIME_ZONE = "Europe/Dublin"`, APP `src/lib/account/instrumentation/call-site.ts:15`).

```sql
WITH period(label, from_ms, to_ms) AS (VALUES (?,?,?), ...),
used AS (
  SELECT DISTINCT period.label AS label, p.id AS plan_ref
  FROM sponsored_use_intents i
  JOIN period ON i.created_at >= period.from_ms AND i.created_at < period.to_ms
  JOIN entitlements e ON e.id = i.entitlement_id
  JOIN comp_codes c ON c.code = substr(e.notes, 6)
  JOIN organisation_plans p
    ON p.licence_code_id = json_extract(c.notes, '$.venue_issuance.licenseCodeId')
   AND p.issuance_id = json_extract(c.notes, '$.venue_issuance.issuanceId')
  LEFT JOIN user_preferences up ON up.user_id = e.user_id
  WHERE i.kind = 'event'
    AND p.organisation_id = ?
    AND e.source = 'comp' AND e.tier = 'wedding' AND e.notes LIKE 'comp:%'
    AND json_valid(c.notes)
    AND COALESCE(up.sponsor_measurement_enabled, 1) = 1
    AND i.created_at >= e.started_at * 1000
    AND (e.expires_at IS NULL OR i.created_at < e.expires_at * 1000)
)
SELECT label, COUNT(*) AS couples FROM used GROUP BY label ORDER BY label
```

`entitlements.started_at` and `expires_at` are stored in seconds (APP `src/server/db/schema.ts:982, 985`, `mode: "timestamp"`), and `sponsored_use_intents.created_at` in milliseconds (schema.ts of sponsored-use, line 11), hence the `* 1000`. The same join from grant to code already exists in the codebase (APP `src/server/sponsored-use/provenance.ts:85-89`).

Only `(label, couples)` leaves the database. The server then turns each day into `count >= 3` and discards the count. The production version must also clamp every period to `now - 35 days`.

**Proof it does what it says.** `use-source-probes/use-query-check.mjs` builds an in-memory database from the App's own migrations through `freshMemoryDb` (APP `src/server/db/memory-test-db.ts:27-67`), adds a scratch `organisation_plans` table, seeds two invented venues and runs the statement. Run from APP with `node --import tsx --import ./src/test/register-server-only.mjs <file>`. Re-run on the final state, all assertions passed:

- Venue A by Irish day: 6 April 3, 7 April 2, 8 April 2, 9 April 2, 10 April 2, 11 April 3, 12 April 3. Marks on 6, 11 and 12 April only.
- Venue B: 10 April 3. Venue B's couples did not lift venue A's 10 April above 2.
- The couple whose recipient declined (8 April) was not counted. The erased couple (9 April) was not counted.
- One couple with ten events on a day counted once.
- An event at 23:30 UTC on 11 April landed on 12 April, the Irish day.
- An unknown organisation id returned nothing.

The scratch `organisation_plans` table is not the 0048 design. It has only the columns this read needs.

**Cost.** Query plan from the same run (SQLite 3.45.1):

```
SCAN i
SEARCH e USING INDEX sqlite_autoindex_entitlements_1 (id=?)
SEARCH c USING INDEX sqlite_autoindex_comp_codes_1 (code=?)
SEARCH p USING INDEX organisation_plans_licence_code (licence_code_id=?)
SCAN period
SEARCH up USING INDEX sqlite_autoindex_user_preferences_1 (user_id=?) LEFT-JOIN
USE TEMP B-TREE FOR DISTINCT
USE TEMP B-TREE FOR GROUP BY
```

- One scan of `sponsored_use_intents`. That table holds at most 35 days of events for every venue, plus pending erasure rows. Each row then costs three primary-key or unique-index lookups and two JSON extracts.
- It starts from the events on purpose. Starting from the venue's plans would need to find a code by its notes, and `comp_codes` has no index for that. `organisation_plans` must not hold the code (ADR-009 line 63), so there is no shortcut.
- It needs a unique index on `organisation_plans.licence_code_id`. That is a new table, so the index belongs in 0048. No index on any existing table is required. An index on `sponsored_use_intents (created_at)` would turn the scan into a range read and can be added later, additively, if the table grows.
- Cost at real scale was not measured. Only the plan on an in-memory database was read.

**Isolation.** This is a cross-tenant read of `entitlements`, a governed table (APP `src/server/tenant-scope-rules.mjs:153-205`). It needs a written `isolation-ok` justification in the form already used at APP `src/server/venue-issuance/canonical.ts:60-62` and APP `src/app/api/internal/partner-stats/route.ts:97-103`.

The static gate will not ask for it. `classifyRead` only recognises a Drizzle chain that starts `.from(<governed table>)` (tenant-scope-rules.mjs:318-320). `use-source-probes/gate-check.mjs` ran the App's own `classifyRead` over four ways of writing this read:

| Shape | Gate result |
|---|---|
| Chain starting at the usage table, grant joined | `null`. The gate does not see it |
| Chain starting `.from(entitlements)`, no marker | `scoped: false, waived: false`. Fails |
| The same with an `isolation-ok` comment | `waived: true`. Passes |
| Raw SQL through `client.execute` | `null`. The gate does not see it |

The existing census read in `provenance.ts` passes on a weak token, `.id (in .where)`, not on a justification.

So the comment is required by the contract but the gate cannot enforce it for the two natural shapes. The protection has to be tests:

- a source-inspection boundary test in the partner-stats idiom (APP `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs:34-129, 151-164`): allowed tables only, a two-column projection, no identity column, the organisation never taken from the caller;
- behavioural tests: another venue's id returns nothing; a declined recipient and an erased couple are not counted; sentinel values (a code, a user id, a project id) never appear in the response;
- the existing key rule: every response key must pass `VENUE_FORBIDDEN_KEY_PATTERN` (APP `src/lib/venue-console/model.ts:218-219`), which bans `activity` and `task` among others. Checked with `node -e`: `use`, `days`, `weeks`, `inUse`, `couples`, `countedThrough`, `planning` and `withheld` pass. `activity` and `tasksCreated` fail.

## 4. Which lab figures have a real source today

| Lab figure | Source today | Verdict |
|---|---|---|
| Started count | Canonical readback state `claimed` (APP `src/server/venue-issuance/canonical.ts:56-83`) | Real. Show it |
| Start rate by delivery | Needs `organisation_plans.delivery` from 0048, plus plan state | Real once 0048 exists. Withhold under a base of five |
| Typical days to start | Needs the made time and the start day on the plan row | Real once 0048 stores the start day. Withhold under five couples |
| Days in use, last seven | `sponsored_use_intents` | Source exists in code, empty where capture is off. Render "not counted yet" when off; marks for closed days when on |
| Weeks in use | Same source, last four whole weeks only (sometimes five) | The lab's six weeks cannot be served. Older weeks are dropped or "not counted yet" |
| "Added a date" count | None that is venue-safe | Drop. Needs a new consent step |
| `activeThisMonth` (review fixture) | Same events over the last 30 closed days | Computable when capture is on. Subject to the open complement question |
| `sharedTimeline` (review fixture) | None. No consent model | Stays unwired, as already decided |

Notes on each.

**Started.** The lab says "A couple starts when they open their plan for the first time" (LAB `master.html:1338`). In the code a plan is started when the code is redeemed. The wording is fine only in that sense. It must not be backed by `reached_board_at`.

**Rates.** The lab's `rate()` withholds when the base is under five or the numerator is under three (LAB `lib.js:130-133`). The code's `venueRate` withholds only on the base (APP `src/lib/venue-console/model.ts:259-263`). They disagree. The code is the record, and the stricter lab rule never shows more, so the policy module should adopt one rule on purpose. This is a delegated decision to record, not a founder approval.

**Typical days to start.** The lab uses a floor of three (LAB `lib.js:146-152`). Phase A says medians and rates under five are withheld (FUL `docs/venue-portal/PRIVACY_AND_RETENTION.md:99-107`). Use five. The start day must be copied to the plan row when the plan is started, because `entitlements.started_at` is the only record of it and it goes when a couple is erased.

**Days in use.** The lab says the last two days are "still being counted" (LAB `fixture.js:162-163`, `master.html:1347`). That wording comes from the Studio rollup, which closes after 06:00. Computed on read in the App, yesterday is complete at midnight Irish time. The honest line is "Counted to the end of yesterday". Where capture is off, "still being counted" would be untrue: nothing is being counted. It must say "not counted yet".

A further gap: a day before capture was switched on would render as an unmarked day, which reads as "fewer than three couples". The decision record says missing figures are shown as missing, never as zero (REC `venue-console-2026-12-02.md:45-46`). The read therefore needs a "counted from" day. I found no record of a switch-on time in `src` or `drizzle` (`grep` for likely names, no hits). It has to come from policy or configuration.

**The model needs a third state.** `VenueTotal` is either withheld or a count (APP `src/lib/venue-console/model.ts:238`). Use figures need "not counted" as well, as Studio already has: value, withheld, unavailable (FUL `src/lib/account/instrumentation/suppression.ts:18-21`).

**"Added a date".** The only store is the couple's own `workspaces.primary_date`. It is not one of the allowlisted measured actions (APP `src/lib/account/instrumentation/event-schema.ts:17-33`). The measurement opt-out would not cover it. Phase A says events do not contain wedding dates (FUL `PRIVACY_AND_RETENTION.md:39`). A running count beside per-plan start days also lets a venue pin each increase on a couple. It cannot be shown without a new couple-facing consent step. The shape for that exists in `workspace_sponsorships` (APP `src/server/db/schema.ts:410-452`) but a venue redemption does not write it. Drop the figure from the lab (LAB `fixture.js:187`, `master.html:1343`) and from the review fixture (APP `src/lib/venue-console/review-fixture.ts:124`).

## 5. A new aggregate table in 0048, or compute on read

Compute on read. No aggregate table in 0048.

- The seven-day strip, the last whole weeks and a 30-day figure all fit inside the 35 days the source keeps, and one statement serves them.
- 0048 needs only what the read joins to: `organisation_plans` with a unique index on the licence code id, the organisation id, the delivery and made time, and a start day.
- A year of weeks cannot come from a 35-day source. It needs closed aggregates written before the rows expire. That is the reporting engine and is out of scope. It can arrive in a later additive migration.
- The timing that matters: that decision is needed before capture is switched on for real venues, not before 0048. Every week not closed into an aggregate is gone after 35 days.
- A future table would need its own weekly rows. A weekly count of distinct couples cannot be rebuilt from daily marks or daily counts.

## Delegated decisions this implies

These are delegated decisions for the one policy module. None is a founder approval.

1. The venue's day is the Irish calendar day.
2. Only closed days and closed weeks are shown. Today is never shown.
3. The use read is scoped to the venue's own `organisation_plans`, not to every code that carries the sponsor id.
4. The read reuses the sponsored-use receipt table for the purpose it was collected for, and checks the recipient's choice again at read time.
5. Use figures carry a third state, "not counted", and a "counted from" day.
6. Medians and rates use a floor of five.

## Recommendation

Build the day and week read on `sponsored_use_intents` with the statement above, behind the tests in section 3, computed on read, with no aggregate table in 0048. Render it as "not counted yet" wherever capture is off.

Three things should go to the founder, clearly as open matters and not as defaults:

1. **A couple-facing notice and visible control** is needed before any real venue sees use marks. It does not exist.
2. **Small venues and question 6.** Until question 6 is answered, the safer rendering is: show no day or week use until the venue has at least five started plans (a number the venue already sees, so the floor itself reveals nothing), and show weeks as marks, not numbers. A mark says "three or more of at least five" and names nobody. A weekly number can leave a remainder under three, as the lab's own bars do. This changes a drawn element of the locked design, so it belongs to whoever owns the design step.
3. **"Added a date"** should be dropped, and the lab's six weeks of history cut to what the source holds.

## Not verified

- Whether `SPONSOR_USAGE_EVENTS` is set in any hosted environment. Only the documents say it is off. I read no environment.
- Whether the sponsored-use cron is scheduled anywhere. No entry was found by a search of `vercel.json` in APP.
- The cost of the query at production scale.
- That a partner's rows survive the recipient's opt-out. This is read from `erasure.ts:48`, not run.
- What each of the three capture call sites outside `tasks.ts` counts as a deliberate act.
- Whether a couple-facing measurement control exists on another branch or outside `src/` of this checkout.
- The Studio privacy page on Studio main. I read it on `feat/january-venue-fulfilment` only.
- How Studio ingests or rolls up a plan issued from the console. No ingest route exists in the Studio worktree I read.
- The real 0048 column design.
- The windows between an account-deletion or project-deletion tombstone and the sweep.
- The full test suite was not run. No Next.js documentation page was read, because nothing here specifies a route, layout, server action or route handler.
- `critic.md` in the map folder does not exist.
