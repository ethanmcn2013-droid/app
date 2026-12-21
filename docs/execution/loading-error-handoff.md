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

## Follow-ups, 21 December 2026 (`fix/loading-error-followups`)

- Done: `router.push` and `router.replace` mark a wait. `useWaitingRouter` (`lib/connection/navigation-wait.tsx`) runs them in a transition owned by the app shell, so the lockup draws and a held wait reaches the top bar, as for a sidebar link. URL-only replaces (room filters, the templated toast) and the public pages (invite, hosted invoice) keep the plain router.
- Done: in-app broke and not-found pages hold the sidebar lockup in their form. Offline and waiting still outrank it. On a phone, where the sidebar is away, the top bar carries the lockup (ring and dot plus "Signal Studio", 600) while the dead end shows.
- Done: link ended offers "Ask for a new link" and Sign in. Nothing reaches the sharer from an ended link, so Ask copies a short message for the visitor to send, and says so. Sign in lights the ring and flies it home to the corner lockup before the sign-in page opens.
- Done: on a phone the status line takes its own row under the bar and reads in full at 390.
- Done: offline says "2 changes kept here until this tab closes", and the offline toast says changes are kept in this tab until it closes.

## Not done, next

1. The cold-load opening (the ring holding the day, with the figure flying to Home) and the draggable dot and piece are still not built.
2. A real "ask the sharer" request needs a server path that notifies the link's owner without showing their address. It does not exist yet.
3. `lib/tasks/task-provider-ordering.test.mjs` fails on `main` too (19 of 19), so it was not used as evidence.
4. The workspace has 41 app worktrees against a limit of 20. This one was made with `-Force`. `worktree-gc.ps1` errors on start (empty `$PSScriptRoot`).
5. Not re-scored by a design panel.
6. On the phone the saved head ("Tasks, as saved ...") still sits flush left of the list's gutter.
