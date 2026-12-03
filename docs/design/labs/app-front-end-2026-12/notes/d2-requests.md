# d2 · requests and notes for stage 3

Written by stage 2 (Tasks, Projects and the peek). Other stage-2 agents add their own headings below; never delete
another heading. Stage 3 folds the decisions into `notes/d2.md` and acts on the requests.

## Stage 2 · Tasks and Projects

Files: `d2/tasks.js`, `d2/tasks.css`, `d2/projects.js`, `d2/projects.css`. No other file edited.

### Requests for the shell (stage 3)

1. **Keep the sidebar's figures live.** The shell draws the sidebar once, so a card moved on the board left My tasks
   and the pinned rings stale. `d2/tasks.js` now registers one `Lab.derive.onChange` listener at load
   (`Lab.d2.syncSidebar`) that rewrites My tasks' count, aria-label and tip, and each pinned project's ring offset,
   percentage, aria-label and tip from `D.sidebarCounts()` and `D.progress()`. It works from any view. Please move it
   into `shell.js` (it belongs there) and delete it from `tasks.js`; the ring's transition rule
   (`.d2-ring circle { transition: stroke-dashoffset … }`) sits at the end of the desk section of `tasks.css` for the
   same reason and should move to `system.css`.
2. **A quiet redraw for `projects` and `peek`.** Closing the peek that the URL opened (`?state=peek`) sets the state
   back to `projects` with `kit.setState`, which redraws the view and plays the sheet's entrance. `projects.js` keeps
   the scroll and focus and removes `.is-entering` in a microtask so nothing visibly moves. A cleaner contract: let a
   view ask for no entrance (`ctx.quiet()`), or let `render()` skip the entrance when `ROUTES[prev].view ===
   ROUTES[next].view` and the project is unchanged.
3. **Optional:** a `Lab.derive` portfolio call for the Projects summary. The view counts "need a look" as
   `D.needsALook()` filtered to `kind: 'project'` (2 today: Ashgrove off track, Nora & Cian at risk). It is derive's list,
   not a recount, but a named call (`D.portfolio() → { active, needsALook, nextBigDay }`) would make Home, Projects and
   Timeline share one sentence.

### A bug in the shared rail (for the shared foundation's owner)

`shared/rail.js` decides whether every label fits with `widthOf()`, which measures titles at weight 600 and wraps
them to two lines; a done milestone's title is drawn at 400 on one line, so it can be wider than the check believed.
Maureen's 60th at the peek's width (about 1000px) drew "Date and room booked" (left-pinned) into "Menu chosen". The
peek now measures the drawn titles after render (`guardLabels` in `projects.js`) and falls back to `labels: 'key'` if
any two touch. Fix in `widthOf`: measure with the weight the label will use (`strong` only for Next, for-you and the
final) and do not assume a wrap the browser will not make.

### Tasks: decisions

- **The bar is the board folded into one line.** Segments sit in the columns' own order (To do, In progress, To
  check, Waiting, Done), so the Done segment sits at the right, over the Done column, and grows leftward when a card
  lands there. Tones step from faint to full as work nears done: To do `--line-2`, In progress ink at 36%, To check ink
  at 62%, Waiting hatched ink (blocked, not slow), Done solid `--ink`. On the bar, Done is the figure, so it takes the
  ink rather than Master 4's grey for done marks; the cards in the Done column keep Master 4's grey done mark. No
  indigo on the bar.
- **The figure** is derive's label set editorially: "5" at 64px, then "of 13 done · 8 to go". The full label is the
  section's screen-reader text. Hover a segment for its name and count (a tip below the bar, so it never covers the
  figure); the other segments step back to 32%. Click a segment, or its key in the legend (the keyboard route), to
  jump: the column's heading flashes, the column takes focus and its count is announced.
- **Cards**: title; the milestone it serves with Master 4's own mark for that milestone's state (only two Mara & Finn
  tasks serve one); "Waiting on …" for waiting cards; the assignee's initials (full name for screen readers); one due
  grammar from `D.dueLabel` (Due today and Due tomorrow in ink, late in amber with a dot, the rest ink-3); a "Move to"
  button. Done cards carry Master 4's grey done mark and "Done 16 Jul". Columns are sorted by due date; Done by the
  day it was done, newest first, so a card that lands appears at the top.
- **The one indigo moment**: "Next" on the card whose milestone is Mara & Finn's next one (Menu tasting), with
  Master 4's indigo next mark. Nothing else on the board is indigo.
- **Moving**: drag with mouse or pen (a 5px threshold, the card lifts as a tilted surface ghost, the target column
  takes a wash and a hairline, the sheet scrolls near its edges, Escape cancels) or the card's "Move to" menu (arrow
  keys, Enter, Escape; focus starts on Done, or To do for a done card). The world changes through
  `D.setTaskStatus`; on every change the bar and the board redraw in place, scroll and focus are kept, cards FLIP to
  their new places, the landed card glows once, and "Moved … to Done. 6 of 13 done · 7 to go." is announced.
- **Board switcher**: the headline is a button (Mara & Finn with up and down chevrons, the founder's switcher idiom)
  listing every project's board with its done count. Home's "Needs a look" lands on the right board through
  `?project=`.
- **Phone**: the figure and bar stick to the top of the sheet; the legend becomes pill tabs that scroll sideways; the
  board is one column at a time with the next one peeking at the right edge, swiped with scroll-snap. The tab follows
  the swipe; a tab or a segment swipes to its column. Touch does not drag (it scrolls); "Move to" is the phone's way
  to move a card. It opens on the first column with work in it.

### Tasks: delight verdicts

| Moment | Verdict | How |
|---|---|---|
| The count ticks over | **Animate** | The done figure rolls: the old number slides up and fades, the new one rises in, 220ms ease-out. Reduced motion: it changes in place. |
| The Done segment grows | **Animate** | `flex-grow` over 400ms ease-out as its neighbour shrinks, so the bar visibly hands width to Done. Reduced motion: it jumps. |
| A card lands | **Animate** | The card travels from where it was dropped (or where it was) to its new place in 400ms (FLIP), then its fill glows once and fades over 1.2s. Reduced motion: it appears in place. |
| 13 of 13 | **Animate, once** | The gaps between segments close so the bar becomes one ink line, a soft light passes along it once (1.1s), the figure lifts 4px and settles, and the words change to "of 13 done · Nothing left to do". Screen readers hear "All 13 done · nothing left to do". It never repeats unless the board leaves and re-enters 13 of 13. Reduced motion: the line closes and the words change; nothing passes or lifts. |
| Hovering a segment | **Animate, quietly** | The others dim (140ms) and a tip rises 4px. |

### Projects: decisions

- **An index, not a grid.** One line per project, ordered by its next big day: name and swatch, kind and owner,
  standing (amber dot and "3 tasks late" only when late or at risk, an outlined dot for on track, grey for wrapped);
  Master 4's rail at compact size, marks only (no words, no flags, no pulse), with "Next · Menu tasting at The Orchard ·
  Sat 1 Aug" under it; the board's status bar in miniature (the same five tones as Tasks) with "5 of 13 tasks"; and
  the countdown at 56px. Read down the right edge, the countdowns run 79, 85, 100, 112, 275, 429: the bold move on this
  page is that column of figures, like a departures board.
- **Summary** under the 60px headline, from derive: "6 active · 2 need a look · next big day in 79 days".
- **One filter earns its place**: All active (6) or Needs a look (2), as a radio pair (arrow keys). The wrapped open
  day sits in its own "Wrapped" section at the foot, findable by scrolling and by search.
- **Indigo**: each line's rail carries Master 4's indigo Next. That is six indigo marks, one per project, all saying
  the same thing (next); Master 4's marks are protected, so the dose is reduced by size (compact, no flag, no pulse,
  no word in indigo) rather than recoloured. The page's one indigo moment is the peek's pulsing Next.
- **Every line** is one link to the plan (Enter opens it) with a full spoken name (standing, countdown, tasks, next)
  and the hint "Press Space to preview the timeline, Enter to open it".

### The peek: decisions and verdicts

- **Choreography (Animate)**: after about 250ms of hover (140ms if a peek is already open), or Space on a focused
  line, the line lifts onto `--surface` with a hairline and its own small rail fades back; the panel grows out of its
  bottom edge (a clip that opens downward, 220ms ease-out); the numeral block, the full rail and the dates rise 6px in
  sequence (40ms apart); Master 4's rail draws left to right, its marks land, and Next pulses twice and holds (the
  shared rail's draw, replayed per peek). The numeral stays still (Home's verdict: its size is the moment).
- **Content, in the brief's order**: the countdown (120px numeral, "days until the wedding day", date, time, place),
  Open tasks and Open timeline (hairline buttons, the bar keeps the one ink fill), the full rail with every label that
  fits, months and today, then "The next 3 dates" as three columns (days, name, status, date).
- **Placement**: below the line when it fits; above only when it would cover lines already read and never the
  page's own headings; otherwise the sheet scrolls just enough (settling on the section heading when that is in view,
  so no headline is left cut in half). It never covers the line it came from.
- **Closing**: moving away from the line and its panel (180ms grace), Escape (focus returns to the line), Space
  again, or focus leaving the line and its panel. It folds up and fades in 140ms. Opening another line switches
  directly.
- **Keyboard and announcement**: the panel follows its line in the tab order (Open tasks, Open timeline, the rail's
  marks as one stop with tips); the line carries `aria-expanded` and `aria-controls`; opening announces "Mara & Finn
  timeline. 79 days until the wedding day. Next: Menu tasting at The Orchard, Sat 1 Aug."
- **Reduced motion (Fade)**: no clip, rise or draw; the panel and the phone sheet fade in over 180ms (the only
  animation allowed past the base reset, by a class-level `!important`).
- **State `peek`**: opens Mara & Finn's peek on arrival without hover and scrolls the index so the line and its
  whole panel are in view. Closing it returns the URL to `projects` (see request 2).
- **Phone (bottom sheet)**: a tap on a line (or Space) opens the same content as a modal sheet over a scrim: grab
  bar, swatch and name with Close, the numeral at 96px, the full rail with Master 4's key labels, the next three dates
  as rows, and Open tasks and Open timeline pinned at the foot within thumb reach. It rises over 400ms; Escape, the
  scrim, Close or pulling the grab bar down 90px closes it and focus returns to the line. Focus is trapped inside.

### Checks (3 December 2026)

See the stage-2 report for the run log; the frames are `shots/d2-tasks--*`, `shots/d2-projects--*` and
`shots/d2-peek--*`.

## Stage 3 · what happened to the requests

1. **Done.** `syncSidebar` now lives in `d2/shell.js` and is registered on `Lab.derive.onChange` at boot. The ring's
   transition moved to `d2/system.css`, and both have been removed from Tasks.
2. **Done.** `render()` skips the sheet's entrance when the pose changes on the same page, project and device:
   projects to peek and back, or plan to edit and back. Views get `ctx.quiet`.
3. **Done, as a shell helper.** Shared derive is not d2's to edit, so `ctx.portfolio()` returns `{ active, needsIds,
   needsALook, nextBigDay }` from derive, and Projects uses it.
4. **Shared rail bug.** This is logged in `notes/d2-shared-defects.md`. `guardLabels` stays as the workaround.
