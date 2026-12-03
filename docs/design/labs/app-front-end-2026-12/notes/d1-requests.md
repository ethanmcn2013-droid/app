# d1 · requests and notes for stage 3

Written by the stage 2 agent that built Tasks and Projects (with the peek). Stage 3 owns `d1/shell.js`,
`d1/system.css` and `notes/d1.md`; these are the changes and verdicts to fold in.

## Shell and system requests

1. **The rail stack with `name: false` and `end: false` misplaces its track.** The row then holds only
   `.d1-st-track`, and grid auto-placement drops it into the first column, which is `--st-name: 0px`, so every
   mark lands at 0. Fix in `system.css`: `.d1-st-track { grid-column: 2; }` (desk rule only; the phone rule
   already makes the track absolute). Projects works around it today with
   `.pj-peek-stack .d1-st-track { grid-column: 2; }` in `d1/projects.css`; remove that line once the system has the
   fix. The Timeline agent will hit the same thing if it follows CONTRACT.md's peek recipe.
2. **`stack.update()` keeps the project list it was born with.** A project added at run time (New project) does
   not appear until the view is drawn again. Projects re-navigates after creating one; a `stack.setProjects(list)`
   would let it update in place.
3. **`Lab.derive` has no `addTask` or `addProject`.** Tasks' New task and Projects' New project push into
   `Lab.world` and then emit through `setTaskStatus` (tasks) and `addMilestone` (projects) so every view hears the
   change. Shared derive owners may want real `addTask` and `addProject`; until then the workaround is contained
   in the two composers.
4. **A count Projects computes from a derive list:** "2 need a look" is
   `D.needsALook().filter(kind === "project").length`. A `D.projectsNeedingALook()` (or a count on
   `needsALook`) would keep it in derive.
5. **Search's task results** link to `tasks?project=&task=`. Tasks honours both: it opens that project's board,
   scrolls the card into view and rings it with the focus colour. `filter=late` without a project opens the board
   of the project with the most overdue task (Ashgrove today) with the Late filter on. `compose=1` opens the
   in-place composer at the top of To do; New project's `compose=1` opens an in-place form above the stack.

## Decisions behind Tasks

- **Head:** eyebrow (Board · kind · big day · days away; on the phone also "Today Thu 16 Jul"), the board name as a
  switcher (tile, name, up and down chevrons, a menu of every board with done/total), standing in words, and one
  segmented filter: All tasks, Mine (count), Late (count, amber when not zero).
- **The progress instrument (decided form):** "5 of 13 done · 8 to go" set as figures (done at 40px, to go at
  22px), the percent quietly at the right, then the bar: **one cell per task**, grouped by status and read from
  done outwards (done, to check, in progress, waiting, to do), carved by a sheet-coloured hairline so every task can
  be counted. Each group is labelled in place under its own cells (count, then the word); when a label would not
  fit, the labels give way to one plain line ("5 done · 1 to check · ..."). Hover a group for its count; click it
  (or Enter) to jump to its column, which flashes once and takes focus. Beside the bar, four readouts for this
  board: Done this week, Due this week, Late, Next milestone (with its Master 4 mark, links to the plan).
- **Cards:** title; the milestone it serves, with that milestone's Master 4 mark (only where a task is linked to
  one: the menu tasting and the invitations today; nothing is invented for the rest); "Waiting on Mara's reply"
  where the world says so; the person's initials; the due date in derive's one grammar (`Due today` in ink,
  `2 days late` in amber with a warning mark, `Done 14 Jul` on done cards, which also carry Master 4's done mark);
  and Move (a 28px button: the word shows when the card is hovered or focused on the desk, always on the phone).
- **Done is a column like the others**, visible, newest first.
- **Moving:** drag with a mouse or pen (the card lifts, the target column lights, the card settles into its new
  place), or Move to (a menu of the five columns with their counts, arrows, Home, End, Escape). Landing in Done
  calls `Lab.derive.setTaskStatus`, so the bar's done group grows a cell, the figures tick (here, the sidebar's My
  tasks and the pinned ring, Home's strip), and focus returns to the moved card's Move button. Scroll is kept.
- **Phone:** the instrument folds into a sticky strip at the top of the sheet: the figure line, the bar and the
  column tabs with counts. Columns swipe (scroll snap), the tabs follow the swipe, and a tab jumps to its column.

## Decisions behind Projects

- **Summary from derive:** "6 active · 2 need a look · next big day in 79 days" (figures in mono, the look count
  amber).
- **One instrument:** every active project as a row of the rail stack, soonest big day first: tile and name, kind
  and owner, standing in words (with its reason, "3 late tasks", "A date passed"), tasks done as a figure and a
  segmented bar, the Master 4 marks on the shared axis with Next named, and the big day's countdown on the right.
  The range control (3 months, 6 months, This year, All dates) earns its place because the axis is the point; no
  other filters. Rows open the plan.
- **Wrapped** sits below as its own small panel (Summer open day, its all-grey rail, 5/5 milestones, 5/5 tasks,
  Wrapped Sun 12 Jul), findable without a filter.
- **The peek** grows out of the row (desk): after 250ms of rest on a row, or Space on a focused row (focus alone
  does not open it). It sits under the row on the same axis as the stack (the same columns, the same today line),
  and opens above the row when there is no room below. Left: the event, the numeral, "days until the wedding day",
  date, time, place, standing and guests following, Open timeline and Open tasks (outline buttons; the ink fill
  stays the view's New project). Middle: the project's full Master 4 rail (full marks, every label that fits) and
  the next three dates as cards with their marks. Right: a ring of tasks done in the project's colour and the
  done counts. Escape closes and returns focus to the row; moving away closes after 180ms; moving to another row
  switches after 250ms; it is a labelled region, the row says `aria-expanded`, and opening is announced through
  the live region. The URL reads `state=peek` while it is open.
- **Phone:** tapping a row opens the same content as a bottom sheet (dialog, focus trapped, scrim, Escape and Close).

## Delight moments and verdicts (stage 2)

| Moment | Verdict | Why |
|---|---|---|
| A card lands in Done | **Animate**: the done group grows one cell (400ms), the figures tick, the card settles in its new column (400ms) | The board's progress is the point of the board; the change should be seen where it happened and in the bar. |
| Drag | **Animate**: the card lifts (shadow, a slight tilt), the ghost settles into the card's new place (220ms) | Spatial honesty: you see where it went. Touch uses Move instead of drag, so swiping columns never fights a drag. |
| Segment jump | **Animate**: the column's edge flashes once (900ms fade) and takes focus | Tells you where you landed without moving anything else. |
| **13 of 13** (the earned moment) | **Animate once**: the cells close into one bar, a single band of light passes along it, "Nothing left to do" rises in place of "to go"; announced. **Still** under reduced motion (the state alone). | Finishing a board is rare and earned; one pass of light marks it and then the bar holds, like an instrument settling. No confetti, no colour: done stays grey. |
| Peek opens | **Animate**: grows out of the row (400ms), the rail draws left to right (640ms, starting at 120ms), the numeral and the next three dates settle in, Next pulses twice (Master 4). **Fades** (140ms) under reduced motion. **Still** when the page loads on `state=peek` (nothing enters on load). | The peek is the surface's memorable moment; the draw shows the time axis being read. |
| Peek switches rows | **Fade** (140ms) | A second grow would be noise when you are scanning. |
| Bottom sheet | **Animate**: rises (400ms); still on load and under reduced motion | The phone's equivalent of growing out of the row. |

## Additive tokens

None. Every colour is a role or a role at an alpha.

## Checks run by stage 2 (3 December 2026)

- `node shoot.mjs --key=d1 --only=tasks,projects,peek`: 7 frames, no problems; every frame read at 1440 and 390.
- `node gate.mjs --key=d1`: tasks, projects and peek pass in desk, phone and light. The run still fails overall on
  `desk edit`: palette 4, `select.tl-input` border `rgb(133, 133, 133)` (the Timeline stage's control, not Tasks or
  Projects). Earlier in stage 2 the bar's groups failed hit targets (16px); fixed with a `-7px` inset expander.
- Driven (`drive.mjs`, throwaway script): Move to by keyboard (Enter, End, Enter) moved "Build the wedding-day
  run-sheet" to Done: the bar went 5 to 6 of 13, the done group grew to 6 cells, the sidebar's My tasks ticked 9 to
  8, focus returned to the card's Move button. A mouse drag moved "Agree the band's load-in time" to Done (7 of 13).
  Hovering a group showed "2 in progress"; clicking it focused the In progress column. Finishing the board gave
  `is-complete is-earned` and "13 of 13 done". Home then read Done this week 16, Open 16, "3 due this week, 3 late".
  Peek: nothing at 120ms, open after 250ms of hover (Ashgrove, `state=peek`, marks placed, Next pulsing); moving
  away closed it (`state=projects`); focus alone did not open it; Space opened Mara & Finn with focus in the peek
  and the announcement in the live region; Tab reached Open timeline; Escape closed it and returned focus to the
  row. Reduced motion: no grow, no draw. Phone: tapping Saltbox opened the bottom sheet (dialog, focus on Close),
  Escape closed it; the Done tab scrolled the board to Done. No console errors.

---

# Timeline (countdowns, calendar, plan, edit, guest) · stage 2

Written by the stage 2 agent that built Timeline (`d1/timeline.js`, `d1/timeline.css`). The `desk edit` palette
failure noted above (`select.tl-input` border) is fixed: the gate now passes in full.

## Shell and system requests

1. **`ctx.top.setAction()` resets the crumbs** (it goes through `setTop` with default crumbs). The plan's editor
   wants to demote the view's ink-filled action while the editor's own Save is the main act. Today Timeline does it
   in CSS: `html[data-state="edit"] #d1-action .d1-btn--main` is drawn as an outline button. A `setAction` that
   keeps crumbs (or a `top.demote(true)`) would let stage 3 drop that rule.
2. **`d1.navigate()` should drop `milestone` and `add` too.** Timeline passes `?milestone=<id>` (open the editor on
   one mark) and `?add=next` (open the add editor after Next, used by the Timeline action's project picker). They
   are not in the known-param list, so they can survive a later navigate to another view.
3. **Pinned rows' days do not refresh.** `refreshCounts` updates rings and counts on `D.onChange`, but the "79d"
   beside a pinned project stays when its big day moves (driven: moving the wedding to 10 Oct made the hero 86, the
   sidebar still said 79d). Recompute `D.countdown(p).days` for pinned rows on change.
4. **Optional derive helpers.** Timeline's summary computes two figures from derive lists: guests following across
   live shared pages (sum of `D.share(p).following` where `live`) and off-course projects
   (`D.needsALook().filter(kind === "project")`, the same count Projects uses). A `D.followingTotal()` and
   `D.projectsNeedingALook()` would keep both in derive.

## Decisions behind Timeline

- **Countdowns (state `timeline`, default):** head (Timeline, "Your 6 projects, soonest big day first. Today is
  Thursday 16 July."), a Countdowns / Calendar switch, a four-cell summary (Next big day, Next milestone, Off
  course, Following along), then one panel: a row per active project in `D.timelineOrder()`. Each row: swatch,
  name, standing in words, the countdown as a figure ("79 days until the wedding day", date and time), the Master
  4 marks on the shared axis with the run-up from today to Next, NEXT and FOR GUESTS flags, labelled marks
  (name, date, "in 16 days"), and progress at the right (milestones as one pixel per milestone; tasks done against
  to go). Today is one ink line with its chip. No legend: every mark is labelled or tipped. Rows open the plan.
- **Label placement:** by priority (Next, then the big day, then For you, then upcoming, then past), never
  colliding, and never across the today line; a past label that cannot fit stays quiet (its tip names it).
- **Calendar (state `calendar`):** the same axis with months across and Monday week numbers, an "Every project"
  row of pixels per week in project colours, then one line per project with one-line labels. Pointing at a week
  lights the week and lists what lands in it. The range control (3 months, 6 months, This year, All dates) is
  shared by both modes and remembered while you switch (`TL.range` is module state, not URL).
- **The main action on Timeline** is Add milestone (key M): a project picker (menu, arrows, Home, End, Escape),
  then the plan with the add editor open (`state=edit&project=<id>&add=next`).
- **One plan (state `plan`, Mara & Finn):** the hero keeps Master 4's emotion (names at display size, the numeral
  at 176px, "days until the wedding day") and puts the tool's clarity beside it (the day, date, time and place,
  then six readouts: milestones, tasks, late, following, next email, team, and See it as a guest). Then the full
  interactive Master 4 rail, Coming up (days, mark, name and tags, note, linked task on its own line, date), done
  folded behind Show, Not going ahead, and Sharing (Live, the link with Copy, following, the next update email and
  what it is about, the rule for when guests hear, See it as a guest). Plan action: Add milestone (key M).
- **Editing in place (state `edit`):** click or Enter on a mark opens an editor anchored to it with a caret (Name,
  Date with a plain hint, Guests see it, Linked task; Mark done, Esc, Cancel, Save). Between two marks a "+" shows
  on hover or focus and opens New milestone with a default date halfway between. Empty names are refused in
  words. Saving writes through `D.setMilestone` / `D.addMilestone`; the hero numeral, dates, readouts, Coming up,
  the next email and the rail all follow, and focus returns to the mark. Arrows move along the rail, Escape
  cancels. On the phone the editor is a bottom sheet with a scrim.
- **Guest (state `guest`):** `chrome: "none"`; a slim floor-coloured bar ("Guest view", who sees it and at which
  address, Esc, Back to editing), then `Lab.m4.renderGuest` exactly, with no `onExit`, so there is one way back.
- **Phone:** countdown rows stack (name and figure, then the track); the Next label wins over the big day (the row
  already names the big day). The plan uses Master 4's vertical rail, done folded behind Show, no Coming up, and
  Sharing and Not going ahead below.

## Delight moments and verdicts (Timeline)

| Moment | Verdict | Why |
|---|---|---|
| Range change | **Animate**: today line, marks, run-ups, labels and grid glide together, 400ms | The axis changes, not the facts. Month labels change without motion. |
| Countdowns to Calendar | **Fade** 140ms | Same data, a different reading; motion would suggest something moved. Still under reduced motion. |
| Neighbours make room | **Animate**: marks and track FLIP to their new places, 400ms ease-out; the new milestone drops in 22px and fades up | The memorable moment of editing: you see where it landed. Still under reduced motion. |
| Hero numeral | **Animate** only on change: digits tick, 400ms | Moving the big day should be felt in the biggest figure. Never counts up on load. |
| Next pulse | **Animate** on the plan's full rail (Master 4: twice, then hold); **still** in lanes | Six pulsing rows would be noise. |
| Editor | **Animate**: rises 220ms; Escape closes at once | Spatially honest, quick. |
| Coming up fresh row | **Animate**: a wash fades out over 1.2s | Shows which row the save touched. |
| Calendar week hover | **Animate**: band fades in, 140ms | Feedback, not decoration. |

## Additive tokens

None. Every colour is a role or a role at an alpha.

## Checks run by the Timeline stage (3 December 2026)

- `node shoot.mjs --key=d1 --only=timeline,calendar,plan,edit,guest`: 9 frames, no problems; every frame read.
- `node gate.mjs --key=d1`: PASS (all totals 0).
- Driven (`drive.mjs`, throwaway script), no console or page errors: click a mark opens the editor anchored to it
  (caret x equals mark x); changing the date and saving moved "Send the invitations" to 26 Aug in the world, the
  rail order and Coming up; neighbours glide (computed transforms mid-flight); ArrowRight moves, Enter opens,
  Escape cancels without change and returns focus; "+" shows on hover; empty name refused; adding "Florist call"
  drops in (opacity mid-flight) and moves 2 of 9 to 2 of 10 in derive, the panel and the readout; moving the
  wedding to 10 Oct ticks the hero to 86; See it as a guest shows the Master 4 page with the bar, Escape and Back
  to editing return to the plan; range glide moves today 10.7% to 53.8%; Countdowns to Calendar works after a
  range change; no label crosses today in either mode; the week tip lists the week; Back returns to Countdowns; a
  row opens its plan; M opens the picker and Enter lands in Ashgrove's add editor; phone: Next label visible,
  vertical rail, done folded, tap opens the bottom sheet.
