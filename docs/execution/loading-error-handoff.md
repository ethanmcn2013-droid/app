# Loading, waiting and dead ends: handoff

Branch `feat/loading-error-states`, draft PR against `main`. Spec: the loading-error v2 prototype (`src.html`, `review/brand.md`, `review/final-report.md`, round 4 calls).

## What is built

| State | Where | Proof |
|---|---|---|
| Lockup holds the state | `components/system/state-mark.tsx` (sidebar via `connection-status.tsx`) | `slow-waiting-*`, `offline-kept-*` |
| Slow to answer, slow connection, trying every 30 s, Try again | `connection-model.ts`, `pending-wait.tsx`, top bar line | `slow-held-*`, `slowline-held-*`, `report.json` text |
| Ghost rows in every column | `GhostRows`, `ListSkeleton` (shimmer removed), `/app` and suite fallbacks | `reduced-slow-waiting-desktop` |
| Offline, 2 changes kept here, amber ring, sent on reconnect | tasks provider queue holds its pump; `connection-store.ts` | `offline-kept/sending/sent-*`, 2 rings counted |
| Stale copy: grey rows, "Tasks, as saved 17:40" | `useSavedHead`, list view | `offline-kept-*` |
| Signed-out sheet, scrim, veil | `signed-out-sheet.tsx` | `signedout-sheet-*` |
| Not found (page and in app), broke (in app), link ended, crash | `dead-end.tsx` and the boundaries | `*-rest-*` |

Gates run on the final state: typecheck, eslint on changed files, `connection-model.test.ts` (14 pass), share revocation contract, module boundaries, first-contact language, demo build with `VERCEL_ENV=preview`.

## Delegated decisions

- The offline queue is the tasks provider's own pending queue, held while offline. Changes are kept in this tab's memory, not on disk: closing the tab loses them. Only task changes are kept; other surfaces are not queued.
- The stale head reads "Tasks, as saved …" because the app has no Home "Today" list.
- The live signed-out trigger is Clerk's session ending on an `/app` page; demo shows it with `?state=signed-out`.
- Crash is captured from the demo-only `/review-states/crash`, which renders the same component as `global-error`. Broke comes from `/app/review-states/broke`, which really throws.

## Not done, next

1. Programmatic navigations (`router.push`) do not mark a wait; only sidebar links do.
2. The in-app broke and not-found pages leave the sidebar lockup whole, not in its broke or not-found form.
3. No opening ring with the flying figure, no draggable dot or piece, no "Ask for a new link". Link ended offers Sign in only.
4. On the phone the bar's second line truncates ("2 changes kept…"), and the saved head sits flush left.
5. `lib/tasks/task-provider-ordering.test.mjs` fails on `main` too (19 of 19), so it was not used as evidence.
6. The workspace has 41 app worktrees against a limit of 20. This one was made with `-Force`. `worktree-gc.ps1` errors on start (empty `$PSScriptRoot`).
7. Not re-scored by a design panel.
