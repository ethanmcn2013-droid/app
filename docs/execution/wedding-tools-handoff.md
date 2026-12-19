# Wedding tools live: handoff

Branch `feat/wedding-tools-live`, worktree `worktrees/app/feat-wedding-tools-live`, draft PR 371 against `main`. Decisions are binding and come from the 14 Dec 2026 strategy record; none are reopened here.

## Done

1. **Guests list, persisted** (slice 1). Every change and its Undo is one diff through `syncGuestListAction` and `runWeddingWrite`.
2. **Money, persisted** (slice 2). Budget, costs, payments, quotes, who's paying.
3. **Guest reply page** (slice 3, 19 Dec 2026).
   - `/reply/<secret>` (`src/app/reply/[token]/`), public in `src/proxy.ts`. Drawn in the Timeline page's Master 4 frame; `ReplyPage` in `suite/reply-page.tsx` is also the couple's "What guests see" preview.
   - The secret is 256 bits; only its sha256 is stored (`wedding_households.reply_token_hash`), as share links are. So a link can be shown only on the visit it is made. The couple make, copy, replace ("Make a new link" turns the old one off) and turn off links from the household panel; "Copy a reminder" makes a fresh link when none is held this visit.
   - `src/server/wedding/reply.ts`: one household's people and the day only; all-or-nothing submit; idempotent (an unchanged reply writes nothing); limited per address and per link (`reply-limits.ts`, Redis, fails closed in production); archived or deleting Projects close their links.
   - A small "What their link says" form in Guests, Numbers (venue, place, times, reply-by).
   - Contract tests: `src/server/wedding/reply.contract.test.ts` (forged, turned off, replaced, stranger, another household's ids, no other names or money in the page, idempotent, limiter first, meals off, archived).
4. **Seating** (slice 4). Runs on real guests and partners; the whole plan saves 450 ms after each change via `saveSeatingAction` (`src/server/wedding/seating.ts`, replace inside the guard). Rules menu per guest (seat with, keep apart, stop), conflicts said at once and in the share check. "Finish and share" downloads caterer CSV, venue CSV and the sign as a printable HTML page (no PDF dependency). Add a table; long tables to 40 places. Sidebar shows Seating once a wedding has a guest. `seating.contract.test.ts` includes 150 dinner guests (save 19 ms, read 14 ms).
5. **Home card** (slice 5). `WeddingCard` on Home for the open wedding Project: countdown plus up to three steps (payment due, replies, invitations, seating).

Migration **0049_wedding_tools** is amended in place (not merged anywhere): `reply_token_hash`, `reply_link_at`, `reply_note` replace `reply_code`; `wedding_seats` is keyed by `(workspace_id, person_id)` with `position` and no guest reference (the couple sit as `couple:<user id>`); `wedding_tables.one_side`. Ledger and receipt hashes updated. Run locally only.

## Payment reminders in Calendar: not built, and why

The Calendar (`src/components/tasks/calendar-view.tsx`) renders only tasks from the hybrid task store. A payment would need either a new entry kind threaded through the store, adapter, week, month, agenda, tray counts, drag rules and print, or payments copied into real tasks with a sync to keep them in step. Both are a new system, so per the brief it is left. The Home line is built: the card's first step is the next unpaid payment with a due date.

## Not done yet

- Rendered checks are done (19 Dec 2026): `docs/guides/evidence/wedding-tools/rendered-checks.txt` and the captures beside it. App pages timed out because the scripts waited for `networkidle`, which never comes in dev (HMR websocket, hanging Clerk bot-protect requests); they now wait for `load` and a visible element. Demo mode needs both `SIGNAL_ACCESS_MODE=demo` and `NEXT_PUBLIC_SIGNAL_ACCESS_MODE=demo`, or the client shell throws a Clerk `useUser` error. Demo data is the Orchard events project (58 dinner guests), so the 150-guest Seating capture is from the local database.
- Seating saves the whole plan, so if two partners edit the plan at the same moment, the last save wins.
- Old `guest-list.tsx` and `guest-dialogs.tsx` stay until a fixture refresh; the sidebar's "Wedding hub, Guest list" label is unchanged.
- `pnpm db:seed` still fails on main (`incomplete_task_comment`). Local checks use `docs/guides/evidence/wedding-tools/seed-local.mts`.

## How to check locally

```
node --import tsx docs/guides/evidence/wedding-tools/seed-local.mts <scratch>/wedding-local.db   # prints a reply secret
TASKS_DATABASE_URL=file:<scratch>/wedding-local.db SIGNAL_ACCESS_MODE=development npx next dev -p 3241
node docs/guides/evidence/wedding-tools/shoot-slices.mjs real http://localhost:3241 <out> <secret>
```
