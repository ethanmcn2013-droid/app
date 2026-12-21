# Board feel: handoff, 21 December 2026

For the session taking over the Kanban design. This worktree's header, toolbar and shell are an older work in progress: **do not take them**. Take only the board interaction work below.

Nothing here is committed. It lives as uncommitted changes in `worktrees/app/design-board-header-tidy` (branch `design/board-header-tidy`, on top of commit `1f0a1f43`).

## What to bring across

`experience/tasks-feel/board-feel.patch` is the diff of `src/components/tasks/` against that commit. The base differs from yours, so port by reading it rather than applying it blind.

| File | What it carries |
|---|---|
| `src/components/tasks/feel.ts` (new) | Every number for the feel, `feel()`, `setFeel()`, `initFeel()`. "c" is the locked feel; "baseline" exists only for comparison in development |
| `use-board-drag.ts` | Press mark, eased lift from the pressed size about the grab point, tilt, the hand-off of how the card was held |
| `use-tasks-flight.ts` | Drop continues the held card; landing blink fix; completion travels as the ticked card and folds into its Done row; column-change mark; hover-rest after a completion |
| `board-view.tsx` | `initFeel()`; cards and Done rows memoised with one stable `acts` object; time words cached per task |
| `board.module.css`, `atoms.module.css` | Press, ghost shadow lift, landing wash and glyph answer, completion tint, composer reveal, tick progression, 24px invisible hit areas on the priority mark and faces, hover-tick rule |

Only the feel sections of the two CSS files matter (search for `data-feel`, `feelG`, `feelW`, `feelD`, `feelC`, `data-hover-rest`, and the "Fitts" comment). Leave the header and toolbar styles behind.

## Decisions that are locked (Ethan, 21 December)

- **Expressive is the board's feel.** Press 0.978, lift to 1.028 over 180ms, 0.8 degree tilt, 220ms spring settle.
- **Keep the prominent indigo** drop slot and column highlight exactly as the original board had them.
- **Cards making room stay at the original speed**: 160ms, standard curve.
- **Nothing dims during a drag.** No focus staging, no fading of other columns.
- No hover movement, no rubber-banding, no icon blur, no sound.

## How to see and check it

- Lab: `node experience/tasks-feel/serve.mjs`, then http://127.0.0.1:3218. Alt+0 is the board before, Alt+1 the locked feel.
- `node experience/tasks-feel/check.mjs <chromium path>` (73 checks) and `check-actions.mjs` while the lab runs. `perf.mjs` measures render cost.
- Film: `experience/output/tasks-feel/board-feel-before-vs-locked.mp4`. It predates the fifth-pass reverts, so the slot and dimming in it are out of date; the motion is current.

## Known gaps

- Card opening into the detail panel is not built.
- Creation (`arrive`, 1200ms) and deletion are untouched.
- List view, column drag and the calendar tray do not use `feel.ts` yet.
- Not tested on a board much larger than 48 tasks, or against the real app's store.
- `experience/tasks-views/run.mjs` fails on this branch's unfinished header; that is this branch's problem, not the feel's.

Full record and reasoning: `FINDINGS.md` in this folder. Its fifth pass is the current state.
