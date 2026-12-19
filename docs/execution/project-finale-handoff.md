# Project Finale: handoff

Branch `feat/project-finale`, stacked on PR 369 (`feat/completion-moment`). Plan: `file-share/finale/PLAN.md`.

## Done (one commit each)

1. Board ladder, small and medium: `src/components/tasks/board-ladder-model.ts` (10 tests), `board-ladder.ts`, wired in `board-view.tsx`.
2. Eligibility and the "You've done it" bar: `src/lib/projects/completion-eligibility.ts` (8 tests), `src/components/tasks/finished-bar.tsx`. The old archive dialog (`project-completion.*`) is deleted. The comma headline is fixed by `nameForSentence` in `completion-moment-model.ts` (tested).
3. Migration **0048** `project_completions` plus `workspaces.completed_at`. It is not 0028, because 0028 to 0047 already exist on main. Ledger, journal and receipt are included; it was applied to a local file database only. Service: `src/server/projects/completion.ts`. Actions: `src/server/actions/project-completion.ts`. Demo store: `src/server/demo/completion-demo.ts`. Tests: `completion.persistence.test.ts` (real database, 5), `project-completion-contract.test.mjs` (6), capabilities, metrics (5).
4. The finale: `src/components/finale/finale-overlay.tsx` and `src/components/tasks/project-finale.tsx`. Gate: `node experience/project-finale/check.mjs http://localhost:<port> --capture`, which ran all green (26 checks) in demo mode at 1920 and 390.

## Known defects in slice 4, fix these first

- **Act one shows no dots.** On the board, done cards sit in the compact Done list (`DoneRow`), which the selector in `doneCardOrigins()` does not match (`[data-done-row]` does not exist). Fix: add `data-done-row` to `DoneRow` in `board-view.tsx`, and fall back to the Done lane's rect when no cards are visible. Evidence: `docs/guides/evidence/project-finale/finale-desktop-1100ms.png` is blank.
- **The mark is not where the dots meet.** Dots aim at 32% of the height, but `.content` is centred by `place-items`, so the mark sits about 490 px down at 1920x1080. Fix: aim at `ring.current.getBoundingClientRect()` centre, measured after layout.
- The drop strip (`drop-*.png`) was captured on a tick rather than a drag. Add a pointer drag to the Done lane in the check.
- Captures were taken in the dark theme. Add a light-theme pass.

## Next slice: 5, the Completed group in Projects

- `src/server/projects/catalog.ts`: select `completedAt` (around line 568) and add a `completed` kind beside `archived` (lines 74, 137, 157, 381, 471). Pass `completed: row.completedAt !== null` to `projectCapabilities` (line 345).
- Mirror this in `route-authz.ts` (line 126) and `demoProjectSummary` (use `demoCompletedAt()`).
- Render a "Completed" group in Projects, with Reopen for owners through `reopenProjectAction`.
- After that: slice 6 (`/app/projects/[id]/summary`, which the finale already links to and which does not exist yet) and slice 7 (end-to-end: extend `experience/project-finale/check.mjs` to the summary and Projects).

## Gates as last run

- Typecheck and lint pass on every changed file.
- Every new unit and persistence test passes.
- `pnpm db:contract`: 150 of 151 pass. `notes-signal-migrate` crashes with the Windows libSQL 0xC0000005 error, and passes 48 of 48 when run alone.
- `pnpm build` and the full `pnpm test` have NOT been run.
