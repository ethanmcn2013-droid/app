# Wedding tools live: handoff

Branch `feat/wedding-tools-live`, worktree `worktrees/app/feat-wedding-tools-live`, draft PR 371 against `main`. Decisions are binding and come from the 14 Dec 2026 strategy record; none are reopened here.

## Done

1. **Guests list, persisted** (slice 1). Every change and its Undo is one diff through `syncGuestListAction` and `runWeddingWrite`.
2. **Money, persisted** (slice 2). Budget, costs, payments, quotes, who's paying.
3. **Guest reply page** (slice 3, 19 Dec 2026).
   - `/reply/<secret>` (`src/app/reply/[token]/`), public in `src/proxy.ts`. Since 24 Dec 2026 a document of its own (`route.ts`), made by `wedding-tools/reply` out of the demo's parts: GET is the page, the plan as JSON or the day for a calendar, POST is an answer (`src/server/wedding/tools/reply.ts`). `ReplyPage` in `suite/reply-page.tsx` is only the couple's old "What guests see" preview now.
   - The secret is 256 bits; only its sha256 is stored (`wedding_households.reply_token_hash`), as share links are. So a link can be shown only on the visit it is made. The couple make, copy, replace ("Make a new link" turns the old one off) and turn off links from the household panel; "Copy a reminder" makes a fresh link when none is held this visit.
   - Since 24 Dec 2026 this list and the new tools make and turn off links by the same rules (`src/server/wedding/tools/links.ts`): a new one ends every older one, and with the key set a link can be shown again. `src/server/wedding/reply.ts` is gone.
   - What a guest gets and sends (`tools/answer.ts`, `tools/reply.ts`): one household's people and the day only; idempotent (an unchanged reply writes nothing); limited per address and per link (`reply-limits.ts`, Redis; only a spent limit refuses a guest, an outage lets them through); archived or deleting Projects close their links.
   - A small "What their link says" form in Guests, Numbers (venue, place, times, reply-by).
   - Contract tests: `src/server/wedding/reply.contract.test.ts` (this list's two buttons, a stranger, whose wedding a guest reads) and in `src/server/wedding/tools/` `reply.contract`, `links` and `answer` (forged, turned off, replaced, archived, another household's ids, no other names or money in the page, idempotent, limiter first).
4. **Seating** (slice 4). Runs on real guests and partners; the whole plan saves 450 ms after each change via `saveSeatingAction` (`src/server/wedding/seating.ts`, replace inside the guard). Rules menu per guest (seat with, keep apart, stop), conflicts said at once and in the share check. "Finish and share" downloads caterer CSV, venue CSV and the sign as a printable HTML page (no PDF dependency). Add a table; long tables to 40 places. Sidebar shows Seating once a wedding has a guest. `seating.contract.test.ts` includes 150 dinner guests (save 19 ms, read 14 ms).
5. **Home card** (slice 5). `WeddingCard` on Home for the open wedding Project: countdown plus up to three steps (payment due, replies, invitations, seating).

Migration **0049_wedding_tools** is amended in place (not merged anywhere): `reply_token_hash`, `reply_link_at`, `reply_note` replace `reply_code`; `wedding_seats` is keyed by `(workspace_id, person_id)` with `position` and no guest reference (the couple sit as `couple:<user id>`); `wedding_tables.one_side`. Ledger and receipt hashes updated. Run locally only.

## Last gaps closed (19 Dec 2026)

6. **Sidebar.** The Wedding hub group lists Guests, Money and Seating in real mode too, the same names as demo (`weddingHubRows` in `shell-nav.ts`, tested in `shell-nav.test.ts`). The wedding is the open Project, else the Project the route boundary proves (`loadSidebarWeddingAction`, for when the active-Project flag is off and the Projects list is not read), else the first wedding listed. Seating still waits for the first guest (14 Dec decision). With no wedding the group is one "Guests" row to the hub.
7. **Home "Next big day".** A Project with no target date counts down to its primary date (the wedding date). With no tasks to chart yet, the tile shows the plain countdown instead of "No target dates yet" (`withPrimaryDates`, `bigDayFacts`, `nextBigDay`; test in `home-bento-read.test.ts`).
8. **Budget.** Costs are grouped by `budgetGroups` (`src/lib/wedding/budget.ts`); any category outside the five lists under "Other". `totals` moved there too; `budget.test.ts` proves the list adds up to what the totals count.
9. **Payment reminders on the Calendar.** Each unpaid, dated payment is a read-only entry on its day (week, month, day pane, agenda), derived from `wedding_payments`: no table, no tasks, no reminder system (`src/server/wedding/calendar.ts`, `src/lib/wedding/calendar-payments.ts`, `loadCalendarPaymentsAction`). Dashed with a note icon, not counted as due work, not draggable; it links to `/app/wedding/money?cost=<id>`, which opens that cost. The read proves the `open` capability and that the Project is a wedding first; `calendar.contract.test.ts` covers member, stranger, another couple, malformed id and a Project that is not a wedding.

## Not done yet

- Rendered checks are done (19 Dec 2026): `docs/guides/evidence/wedding-tools/rendered-checks.txt` and the captures beside it. App pages timed out because the scripts waited for `networkidle`, which never comes in dev (HMR websocket, hanging Clerk bot-protect requests); they now wait for `load` and a visible element. Demo mode needs both `SIGNAL_ACCESS_MODE=demo` and `NEXT_PUBLIC_SIGNAL_ACCESS_MODE=demo`, or the client shell throws a Clerk `useUser` error. Demo data is the Orchard events project (58 dinner guests), so the 150-guest Seating capture is from the local database.
- Seating saves the whole plan. Since 21 Dec 2026 (`fix/seating-stale-save`, migration 0051) each save names the plan's revision (`wedding_settings.seating_revision`); a save from an older revision is refused and the screen shows the latest plan with "<partner> changed the plan. Showing the latest." and an Undo that puts the change back on top (`src/lib/wedding/seating-rebase.ts`). No realtime: a partner sees the other's change when they next save or open the page.
- Old `guest-list.tsx` and `guest-dialogs.tsx` stay until a fixture refresh.
- Wedding tools are listed once, in the Wedding hub group; the nested list under the Project row is gone (it doubled them with the active-Project flag on). The sidebar fixture checks this.
- Home keeps one countdown: when the wedding is the only big day and there is no chart, Next big day is hidden (`bigDayBesideWedding`). A wedding with tasks still shows its burn-up chart, which also counts down.
- The repo's Playwright (1.61) wants browser build 1228; this machine has 1248. The sidebar fixture ran with `PLAYWRIGHT_BROWSERS_PATH` pointing at junctions to the 1248 builds, nothing downloaded.
- `pnpm db:seed` still fails on main (`incomplete_task_comment`). Local checks use `docs/guides/evidence/wedding-tools/seed-local.mts`.

## How to check locally

```
node --import tsx docs/guides/evidence/wedding-tools/seed-local.mts <scratch>/wedding-local.db   # prints a reply secret
TASKS_DATABASE_URL=file:<scratch>/wedding-local.db SIGNAL_ACCESS_MODE=development npx next dev -p 3241
node docs/guides/evidence/wedding-tools/shoot-slices.mjs real http://localhost:3241 <out> <secret>
```
