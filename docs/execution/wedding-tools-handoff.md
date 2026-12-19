# Wedding tools live: handoff

Branch `feat/wedding-tools-live`, worktree `worktrees/app/feat-wedding-tools-live`, draft PR against `main`. Decisions are binding and come from the 14 Dec 2026 strategy record; none are reopened here.

## Done

1. **Guests list, persisted.** The designed Guests screen (`src/components/app/wedding/suite/guests-suite.tsx`) now runs on the real list. Every change and its Undo is one diff (`src/lib/wedding/guest-sync.ts`) saved through `syncGuestListAction`. Households, guests, dietary needs (always asked), meal choices (off by default, saved in `wedding_settings`), evening guests, who looks after a household, last reminder and how a reply came. Partners are the Project's own members (`readWeddingPartnersWith`), each with their own login. First real visit opens on the first-visit screen. The venue list downloads the caterer's spreadsheet.
2. **Money, persisted.** Budget, cost lines (a set-aside is an ordinary line), supplier details behind a line, payments, quotes and who's paying (`src/lib/wedding/money-sync.ts`, `src/server/wedding/money.ts`, `syncMoneyAction`). "Under budget" or "over budget" comes from the existing model. Currency is euro or pound from `wedding_settings.currency`, threaded through every Money screen by `useMoneyView`. Who's paying gained a small add form. Money shows in the sidebar for every wedding.

Migration **0049_wedding_tools** (0048 is claimed by PRs 335, 367 and 370) adds settings, money and seating tables and five household columns, including a unique `reply_code`. SQL, journal, ledger and receipt are in place; run locally only.

Every write goes through `runWeddingWrite` (`src/server/wedding/write-guard.ts`): project-authz `authorizeStoredProject` with `createOrEditTasks`, archive and deletion fences, and the wedding check, inside one immediate transaction. Contract tests call it as a member and as a stranger: `src/server/wedding/wedding-guard.contract.test.ts`.

## Next slice: the guest reply page (slice 3)

Exactly this, in order:

1. Public route `src/app/reply/[code]/page.tsx`, outside `/app`, allowed in the proxy (`src/proxy.ts`) the way `/share/*` is. Look up the household by `wedding_households.reply_code` only. Show the couple's first names, the date, venue and times from `wedding_settings`, and that household's own people. Never another guest's name, never money, never contact details.
2. Reuse the preview body from `GuestReplyDialog` in `guests-suite.tsx`: lift it into `src/components/app/wedding/suite/reply-page.tsx` so the preview and the real page are the same component. Match the Timeline page frame (Master 4).
3. A server action `submitReplyAction(code, answers)` that rate-limits by code, accepts only that household's guest ids, writes rsvp, meal (only when meals are on) and dietary, and sets `reply_via = 'link'` and `replied_at`. Tests: a code changes only its household; a forged guest id from another household is refused; the page HTML holds no other household's names.
4. Replies and Numbers tabs already exist in the suite; check them against real replies, and record by hand stays first class.

Then slice 4 (Seating: tables, seats and rules already exist in 0049; build `seating-sync` the same way, test at 150 dinner guests) and slice 5 (Home card: countdown plus up to three next steps; `readUpcomingPaymentsWith` in `money.ts` is ready for the payment line).

## Not done yet

- Payment reminders as Calendar entries. The Calendar is the hybrid Tasks runtime; feed unpaid payments with a due date into it, plus the Home line in slice 5.
- Venue, place, ceremony and evening times have columns but no editing control yet; the reply page needs them, so add a small "The day" form in Guests, Numbers.
- The old `guest-list.tsx` and `guest-dialogs.tsx` are no longer rendered. They stay because `experience/critical-fixtures.json` hashes them; retire them with a fixture refresh.
- The sidebar's "Wedding hub, Guest list" group still points to the old label.
- `pnpm db:seed` fails on main (`incomplete_task_comment`), unrelated to this branch. Local checks used a hand-made database.

## How it was checked

`docs/guides/evidence/wedding-tools/` holds captures at 1920x1080 and 390x844 (phone runs with reduced motion), demo and real local database, and `shoot.mjs`, the script that made them. Real flow: two households added, reloaded and read back; a budget saved and read back; no console errors; no horizontal overflow; visible focus ring.
