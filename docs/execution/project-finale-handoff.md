# Project Finale: handoff

Branch `feat/project-finale`, stacked on PR 369 (`feat/completion-moment`). Draft PR 370. Plan: `file-share/finale/PLAN.md`.

## Done (one commit each)

1. Board ladder, small and medium: `src/components/tasks/board-ladder-model.ts` (10 tests), `board-ladder.ts`, wired in `board-view.tsx`.
2. Eligibility and the "You've done it" bar: `src/lib/projects/completion-eligibility.ts` (8 tests), `src/components/tasks/finished-bar.tsx`. The old archive dialog is deleted. `nameForSentence` fixes the comma headline.
3. Migration **0048** `project_completions` plus `workspaces.completed_at`. Service `src/server/projects/completion.ts`, actions `src/server/actions/project-completion.ts`, demo store `src/server/demo/completion-demo.ts`.
4. The finale: `src/components/finale/finale-overlay.tsx`, `src/components/tasks/project-finale.tsx`.
5. **Act one fixed.** Dots start from every done task the page shows (board cards, compact Done rows via `data-done-row`, ticked list rows) and, for done tasks the Done column holds but does not show, from inside that column (`data-done-lane` on a folded Done). Sampled to 120 (`src/components/finale/gather-model.ts`, 7 tests). They meet at the measured centre of the mark; the record is laid out hidden from the first frame so the mark never moves. Proof: `experience/project-finale/act-one.mjs` (timed strip at `?slow=4`, within 1 px at 1920 and 390, dark and light).
6. **Slice 5, Completed group.** The catalog reads `completed_at`; `ProjectSummary.completedAt` is optional. Projects shows a Completed group (above Archived) with See the summary and Reopen for owners. Owners keep `canManage` on a completed board so Reopen shows there too (`tasks/page.tsx`, `tasks/capabilities.ts`, `hybrid-workspace.tsx`).
7. **Slice 6, Summary.** `/app/projects/[id]/summary` (`src/server/projects/completion-summary.ts`, `src/components/app/project/summary/`). Download PDF is `/print/summary` through the shared print gate; it opens the print dialog once (`?print=0` skips it).
8. **Slice 7, end to end.** `experience/project-finale/journey.mjs` (demo, browser) and the "whole path" test in `completion.persistence.test.ts` (real database, includes the member-refused case, which demo mode cannot run).

## Running the checks

Dev server for checks: `SIGNAL_ACTIVE_PROJECT_V3_ENABLED=true NEXT_PUBLIC_SIGNAL_ACCESS_MODE=review SIGNAL_ACCESS_MODE=review pnpm dev --port <free port>`. The flag is needed for the Projects index (and so the Completed group); it is off in `.env.local`.

- `node experience/project-finale/check.mjs http://localhost:<port> --capture` (26 checks)
- `node experience/project-finale/act-one.mjs http://localhost:<port> <scratch dir> [--theme=light]`
- `node experience/project-finale/journey.mjs http://localhost:<port> [--capture]`

Demo completions live in server memory, so counts grow across runs; the journey checks "two more than before".

## Not done

- The four-seat review (plan slice 7, second half) has not run.
- The drop strip in `check.mjs` still ticks rather than drags.
- On a phone the Done column is usually off screen, so most dots rise from the foot of the page.
- The Projects empty state still says "No active projects. Start one with New project." when every project is completed.
- Migration 0048 clashes with PR 367 (and `feat/invoices`, `feat/venue-console`); whichever merges second renumbers.
