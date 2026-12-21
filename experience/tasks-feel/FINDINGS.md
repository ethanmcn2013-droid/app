# Board feel: findings, 21 December 2026

> **Locked (21 December, third pass):** Expressive is the board's one feel, called "c" in `feel.ts`. A and B are removed. The last section of this note is the current state; earlier sections are the record of how it got there.
>
> **Second pass (later on 21 December):** Ethan picked Expressive. It is now the development and lab default, tuned against the ten interaction principles below. Production still runs baseline until the pick is locked. The B recommendation further down records the first pass.

Local exploration only. Nothing is committed. Baseline is still the default, so the board behaves as before unless a feel is switched on.

## How to try it

- Lab: run `node experience/tasks-feel/serve.mjs` and open http://127.0.0.1:3218. It shows the real board over the 48-task fixture and rebuilds on every reload. Switch feels with the bar at the bottom or Alt+0 to Alt+3.
- App (`pnpm dev`): add `?feel=a`, `?feel=b` or `?feel=c` to the Tasks URL. The choice is remembered in localStorage, and `?feel=baseline` turns it off. This only works in development; a production build ignores it.
- Checks: `node experience/tasks-feel/check.mjs <chromium path>` while the lab runs (147 checks).
- Film: `node experience/tasks-feel/film.mjs <chromium path> <out dir> baseline b`.

## What the board did before (assessment)

The base was good. The drag has no dependencies and writes one transform per frame from a cache measured at lift, siblings make room in the source and target columns only, and the completion flight is distance-scaled. The weaknesses were all at the joins between phases:

1. **Lift was instant.** The ghost appeared at 1.02 scale in one frame: a measured 5.2px jump on a 246px card.
2. **Drop shrank in one frame.** The ghost at 1.02 was swapped for a flight copy at 1.0 sized to the ghost's bounding box, which then snapped to the real card.
3. **Every landing blinked.** When the flight copy was removed, the real card faded in from opacity 0 over its 140ms opacity transition. This was a real defect, and it hit completions too. It is now fixed for every feel, baseline included.
4. **No press state.** Nothing answered until the 4px drag threshold.
5. **Velocity tilt on by default.** It was at odds with the brief's "no rotation by default".
6. **Completion had no landing.** `data-just-done` was set but nothing styled it.
7. **Pre-existing harness break, not from this work.** `experience/tasks-views/run.mjs` could not bundle on this branch because two stubs were missing (`archiveProjectAction`, `useAuthoritativeTaskVersions`). With those added, it still fails on the in-progress header: the progress bar is missing on phone, the list view is not marked current, and the light-theme progress text fails contrast.

## The variants

| | Baseline | A Minimal | B Refined | C Expressive |
|---|---|---|---|---|
| Press scale | none | 0.995 / 70ms | 0.988 / 80ms | 0.978 / 90ms |
| Pickup scale | 1.02, instant | 1.008 over 120ms | 1.014 over 160ms | 1.028 over 200ms |
| Lift shadow | pop token, instant | barely off the board | softened pop, eased | full pop plus a long shadow |
| Tilt | on | off | off | 0.8° |
| Siblings make room | 160ms standard | 150ms settle | 180ms settle | 220ms spring |
| Settle on release | old flight, 220–460ms | 170ms, no overshoot | 220ms, about 1.5% overshoot | 280ms, about 5% overshoot |
| Release to settled (measured) | 327ms | 246ms | 281ms | 364ms |
| Column change | nothing | nothing | status glyph answers | glyph plus accent wash |
| Completion | tick draws | tick and a short success wash | disc fills, tick draws out of it, wash, glyph answers | same as B |
| Hover | shadow | shadow | shadow | shadow plus 1px rise |

These apply to all three variants:

- The ghost grows from the pressed size, so the press and the lift are one movement.
- It scales about the point that was grabbed, so that point stays under the pointer.
- On release the landing copy starts exactly as the card was held (same scale, origin and shadow) and comes down as it travels. Measured frame by frame, there is no size jump at any handoff.
- The lift is part of the per-frame transform write, not a CSS transition, so the card never trails the pointer.

## Recommendation

**B Refined.** It is the only variant where every phase reads as one object, and it lands about 46ms sooner than today. The press and the glyph answering the new status do the work; nothing calls attention to itself. A is close but too quiet to notice: in a blind A/B against baseline, most people would not feel the difference, which fails the brief's final test. C confirms the ceiling. The overshoot and tilt look good once and get tiring by the tenth drag, and the 364ms settle is slower than today.

Two refinements I would test before locking B:

- The drop slot (7% accent fill, 1.5px ring and a 2px rule above it) is now the loudest thing in a drag. Try the rule alone, or a 4% fill.
- The press also runs on a plain click that opens the task. At 0.988 this is fine, but if the detail panel feels late it is the first thing to lighten (A's 0.995).

## Scores for B (my own read, not a blind panel)

| Perspective | Score | Strongest point | Weakness |
|---|---|---|---|
| Principal product designer | 8.5 | One continuous object from press to landing; the glyph says what changed | Slot styling outweighs the motion; creation, deletion and the detail panel are untouched |
| Senior frontend engineer | 8.5 | One table of numbers, read at event time; no React state, no dependency, the per-frame cost is unchanged | Each drop still drops one 40–60ms frame while the board re-renders (also true of baseline); the feel CSS relies on `html[data-feel]` globals |
| Daily power user | 8 | Faster than today, no tilt, no overshoot you can see, ten rapid drags in a row leave nothing behind | A press scale on every click is a small recurring cost |
| Accessibility specialist | 8.5 | Reduced motion removes press, lift, settle and every answer; keyboard carry unchanged; "done" is only confirmed for a task that is now done (un-ticking does not wash) | Reduced motion was checked in automated runs only, not by eye |

## Performance and accessibility findings

- **Per frame during a drag:** still one transform write and no layout reads. Lift adds one multiply. Shadows only change via a CSS transition on the ghost, never per frame.
- **Release:** a 40–60ms gap at release in every feel, baseline included. That is the board re-rendering on `move()` with 48 tasks, not the motion. It is the next real performance gain: memoise the cards or defer the re-render past the first settle frame.
- **Reduced motion:** no press mark, the ghost stays at scale 1, the old instant landing path is used, and all feel CSS sits under `prefers-reduced-motion: no-preference`.
- **Interruption:** Escape mid-drag, ten back-to-back drags 40ms apart and click-without-drag all leave no ghosts, pressed marks, inline transforms or hidden cards (checked after each one).
- **Console:** clean in every feel, motion on and off.

## Files

All uncommitted, in `worktrees/app/design-board-header-tidy`:

- `src/components/tasks/feel.ts` (new): the feel table, `feel()`, `setFeel()`, and the development-only `initFeel()`.
- `src/components/tasks/use-board-drag.ts`: press mark, eased lift from the press scale about the grab point, feel-driven sibling timing, a hand-off of how the card was held, feel-driven settle back.
- `src/components/tasks/use-tasks-flight.ts`: a drop continues the held card (scale, origin, shadow, settle curve); the landing blink is fixed; a column-change mark; "done" is only marked when the task is done.
- `src/components/tasks/board-view.tsx`: passes the held state through; `initFeel()` in development.
- `src/components/tasks/board.module.css` and `atoms.module.css`: ghost shadow lift and landing, press, glyph answer, completion wash, tick progression, all gated by `html[data-feel]` and motion preference.
- `experience/tasks-views/run.mjs`: the two missing stubs.
- `experience/tasks-feel/` (new): the lab, its server, checks, film script and this note.
- Workspace `.claude/launch.json`: a `board-feel-lab` entry.

## Adopting it

- If B is picked, make it the default by deleting the baseline row and the switch, keeping `feel.ts` as the board's motion constants.
- The same press, lift and settle grammar fits list-view row drag, column drag (`use-column-drag.ts`) and the calendar tray. Do them as a second pass, from the same table.
- Not explored yet: card creation (the 1200ms `arrive` animation is long for a daily action), deletion, and the detail panel opening.

## Second pass: Expressive, tuned, and the ten principles

### What changed in Expressive (C)

| | First pass | Tuned | Why |
|---|---|---|---|
| Hover | 1px rise | shadow only | Hover is the most frequent event on the board (principle 07) |
| Lift | 200ms | 180ms | Starts on every drag |
| Siblings make room | 220ms | 190ms | Scrubbing through a column must not feel sticky |
| Settle | 280ms | 220ms, same 5% spring | Lands no slower than today: 284ms against 294ms in the same run |
| Focus staging | none | other columns at 0.7 while carrying | Principle 06 |
| Held over nowhere | none | the lift drops to a quarter, 0.86 opacity | Principles 04 and 06, without lag |
| Composer | appears | opens out of its "Add a task" row | Principles 02 and 05 (B and C) |
| Card meta controls | 14px and 22px targets | invisible 24px minimum | Principle 08, WCAG 2.2 2.5.8 (every feel) |

Kept from the first pass: the 0.978 press, the 1.028 lift about the grab point, the 0.8° tilt, the spring settle, the glyph and wash when a card changes column, and the completion wash.

### The ten principles

| # | Principle | Classification | What was done, and why |
|---|---|---|---|
| 01 | Pulse to confirm | Recommended, implemented | A column change pulses the status icon (the thing that actually changed) and washes the card. A completion washes success and pulses the tick. Creation already had the `arrive` wash. A move shows the wash only after the store has accepted it, and the existing undo toast is the way back. |
| 02 | Expand the same element | Composer: implemented. Card to detail: worth exploring, not built | The composer now grows out of the row that opened it. A card morphing into the docked sheet is the bigger prize, but opening a task is frequent, the sheet already slides in beside the board, and the card keeps a ring while it is open. That already gives continuity. The sheet is mounted app-wide (`detail-panel/`) and is not in the lab, so a shared-element transition needs its own pass in the app. |
| 03 | Crossfade icons with blur | Already satisfied; blur rejected | The tick fills its disc, then draws its mark, and the status icon pulses when it changes. Blur on 14–16px icons smears more than it explains, and a filter on every card is a paint cost. |
| 04 | Rubber-band resistance | Rejected for the drag; adapted | Resistance means the card leaves the pointer, which breaks precise dragging. Instead the card loses its lift when nothing below can take it, so the hand knows before letting go. Horizontal board scroll is native, and fighting it would be worse. |
| 05 | Reveal with masks | Recommended, implemented on the composer | A clip from its bottom edge, so the reveal's direction says where it came from. Not used on cards: a mask on content you have already read only slows reading. |
| 06 | Stage the focus | Recommended, implemented (C) | While carrying, columns other than the one under the card step back to 0.7. Nothing is covered and titles stay about 6:1. Over nowhere, every column steps back. Menus and the sheet were left alone: the docked sheet keeps the board usable on purpose. |
| 07 | Frequency sets the animation | Applied as the tuning rule | Continuous (hover, pointer): immediate, no movement. Frequent (press, drag, drop): under 300ms, never blocking. Occasional (column change, composer): one small answer. Rare (project complete): the existing richer moment. |
| 08 | Fitts's law | Recommended, implemented | The tick already has a 44px target. The priority mark was 14×14 (19 on a busy board) and the faces 22×22, both under 24px. Both now get an invisible target of at least 24px. The card menu is 26px, the lane grip 20×28 (rare, and the whole header also drags). |
| 09 | Hick's law | Already satisfied | Cards show only their data; the card menu and column tools appear on hover; Filter and Display sit behind two buttons. Nothing worth removing. |
| 10 | Doherty threshold | Already satisfied; one opportunity | Measured: press 4–7ms, drop committed 27–43ms, composer 22ms, tick committed 34–155ms. The tick spends up to 148ms re-rendering the whole board, but its own press shows at once. Memoising cards is the next speed gain. |

### Checks (second pass)

- 149 checks pass across all four feels, motion on and reduced. New: the live column leads and the others step back during a drag (C, motion on), there is no staging under reduced motion, and no card is left dimmed afterwards.
- Typecheck clean. Console clean.
- The composer reveal ends with no clip, so its accent ring and shadow stay whole.

## Third pass: locked, with a final review

Ethan locked Expressive and gave the final say on the details to this review. Nothing is committed.

### What changed

| Change | Why |
|---|---|
| Expressive is the only feel. A and B are deleted. | Locked. `initFeel()` puts it in force everywhere; `?feel=baseline` and the lab switch still bring the old board back in development for comparison. Production has no switch. |
| Completion travels as the card you ticked. | Before, the card vanished on the first frame and a see-through copy of the Done row, stretched to card size, flew across the board. Now the card takes its tick and a success tint where it stands (150ms), then travels and folds into its row as the row fades up under it. The change is already saved and undoable when the tick lands, so nothing waits on the motion. |
| The same morph runs for a drag into Done and for un-ticking. | Any move where the card changes shape (card to row, row to card) carries the old shape and crossfades at the end. |
| The next card no longer looks ticked. | After a completion the next card slides under the resting pointer and showed the green hover tick. The preview now waits until the pointer actually moves. A click without moving still ticks it. |
| The drop slot is a quiet well. | It was an accent fill, a 1.5px accent ring and a 2px accent rule: louder than the card being carried. Now a 5% neutral fill with a 1px 30% accent edge. The column ring drops to 1px at 26%, since staging already says which column is live. |
| Staging holds under reduced motion. | It is information, not movement. Only the fade is dropped. |

### Vetoes and choices against the briefs

- **The 150ms hold on completion** goes against "no artificial delays" read literally. Kept: it is choreography on a change that has already happened, not a wait before it. Remove `hold` in `use-tasks-flight.ts` if it ever feels slow.
- **Tilt stays** (0.8° at full speed), against "no rotation by default". It is what makes the carried card feel held rather than attached to the pointer, and it is zero when the hand is still.
- **Rubber-banding, icon blur, hover movement, backdrop dimming:** all rejected, for the reasons in the second pass.
- **Card to detail-panel morph:** still not built. It needs the real app, not the lab.

### Not done, and worth doing next

1. **Re-render cost.** Every card reads the whole surface context and store, so each drop or tick re-renders all 48 cards (40 to 150ms). Fixing it means splitting that context or passing cards stable props. It is a refactor of `surface.tsx` and `board-view.tsx`, not a motion change, and it is the largest remaining gain.
2. **The existing harness** (`experience/tasks-views/run.mjs`) still fails on the unfinished header work.
3. **Card creation** (the 1200ms `arrive`), deletion and the detail panel are untouched.
4. **List view, column drag and the calendar tray** should take the same numbers from `feel.ts`.

### Checks (third pass)

- 75 checks pass (two feels, motion on and reduced), including staging under reduced motion. Typecheck clean.
- Release to settled: 286 to 302ms locked, against 277 to 294ms before, across runs. Level with the old board.
- Film: `experience/output/tasks-feel/board-feel-before-vs-locked.mp4` and a one-third-speed copy.

## Fourth pass: re-renders (21 December)

Every card read the whole board state, so any drop, tick or selection re-rendered all 48.

### What changed (`board-view.tsx`)

- Cards and Done rows no longer subscribe to the surface or the store. They take plain props plus one `acts` object whose identity never changes; each method reads the latest board state when it is called.
- `TaskCard` and `DoneRow` are memoised, comparing the small objects the board rebuilds each render (time, column, people) by value.
- A card's time words are cached per task, so the board stops redoing date conversions for 48 cards on every render.

### Measured (lab board, 4x CPU slowdown, main thread blocked per action)

| Action | Before | After (range over four runs) |
|---|---|---|
| Drop | 171ms | 134 to 151ms |
| Tick | 172ms | 131 to 147ms |
| Select | 87ms | 62 to 80ms |

Roughly 15 to 25% less, and noisy between runs. A profile of six ticks after the change shows the cards themselves cost about 4ms in total. What is left is not card rendering:

- browser style, layout and paint (the largest share);
- the board and its two providers re-rendering (`BoardView`, `TasksSurfaceProvider`);
- the flight measuring every card before and after a change.

The next gains are there, and they are smaller and riskier than this one: measuring only the two columns a move touches, and splitting the surface provider. At normal CPU speed these actions already commit in roughly 30 to 45ms, so I would stop here unless a much larger board shows a problem.

### Checks

- 75 interaction checks pass; `check-actions.mjs` covers what the refactor touched (range select, card menu, picker, rename in place, Done row select). Typecheck and lint clean.
- Not tested: a board much larger than 48 tasks, and the real app's store (the lab uses the in-memory one).

## Fifth pass: Ethan's corrections after the demo (21 December)

Ethan tried the lab and overruled three of the third-pass choices. These are his decisions and they stand:

| Reverted | Now |
|---|---|
| The quiet drop slot and lighter column ring | The original indigo slot (7% accent fill, 1.5px ring, 2px rule) and the original column highlight |
| Springier, slower cards making room (190ms) | The original 160ms standard curve. He found the slower one sluggish when scrubbing a card along a column |
| Dimming the other columns while carrying, and the held-over-nowhere state | Removed entirely. Nothing dims or fades during a drag |

Kept: press, eased lift about the grab point, tilt, the spring settle, the landing blink fix, the column-change glyph and wash, completion as one object, the hover-tick fix, the composer reveal, the 24px hit areas and the re-render work.

Checks after the reverts: 73 interaction checks and the card-action check pass; typecheck and lint clean. Release to settled is 278ms against 279ms before.

Anywhere earlier in this note that recommends the quiet slot, staging or the 190ms shift is superseded by this section.
