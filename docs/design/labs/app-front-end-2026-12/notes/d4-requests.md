# d4 requests and notes for stage 3

**Status (stage 3):** integrated. Shell requests 3, 4 and Timeline's 1, 2 are done in `d4/shell.js` and its callers;
request 5 stays as Tasks chose (the board switcher in the view, the phone bar says Tasks); 6 and 7 hold; Timeline's 3
and 4 hold as designed; the shared items (1, 2 and Timeline's 5, 6) are recorded in `notes/d4-shared-defects.md`. The
notes below are folded into `notes/d4.md`.

Written by stage 2 (Tasks and Projects, with the peek). Stage 2 did not touch `d4.html`, `d4/system.css`,
`d4/shell.js`, Home or Timeline. Fold the "Notes" section into `notes/d4.md` when integrating; the requests below are
small and none blocks a frame.

## Requests

1. **Shared: `Lab.derive.addTask` and `Lab.derive.addProject`.** Tasks' composer and Projects' "New project" push into
   `Lab.world.tasks` / `Lab.world.projects` and then make derive tell every view with a no-op change
   (`setTaskStatus(id, "todo")`, `setMilestone(id, finalId, {})`). It works and every count stays derive's, but it is a
   workaround; two setters in `derive.js` would make it honest. (Owner: the shared foundation, not d4.)
2. **Shared: a derive call for "projects that need a look".** Projects' summary ("6 active · 2 need a look · next big
   day in 79 days") partitions `D.needsALook()` by `kind === "project"`, the same way Home partitions derive's lists for
   its week strip, so Home's Needs a look and Projects always name the same projects. A `D.projectsNeedingALook()` would
   remove the last count a view makes.
3. **Shell: `Lab.d4.openMenu` should return the menu element** (or `{ el, close }`). Tasks' Move to and board switcher,
   and nothing else, find their menu with `document.querySelector('.menu[aria-label="Move to"]')`.
4. **Shell: `[data-tip]` is the collapsed rail's tooltip attribute.** Anything under `.app` with `data-tip` gets an
   empty tooltip on hover when the sidebar is collapsed. Tasks uses `data-bartip` for its segment tip for that reason;
   consider scoping the rule to `.side [data-tip]`.
5. **Shell: the phone bar title.** On the phone, Tasks hides its h1 (the phone bar already says "Tasks") and shows the
   board switcher instead. If the shell wants the board in the phone bar ("Tasks · Mara & Finn"), make `title` a
   function there; Tasks' `title` is a plain string today.
6. **Timeline / plan.** Projects' cards, the peek's "Open timeline" and the wrapped row navigate to `plan` with
   `project=<id>`; "Open tasks" goes to `tasks` with the same. A project made with New project has one milestone (its
   big day, `final: true`) and no tasks; the plan view should accept that.
7. **The peek and `?project=`.** A hover peek writes `project=` while it is open (so `?state=peek` is shareable) and
   restores the previous value when it closes, so a glance never changes which board the sidebar's Tasks row opens.

## Notes (stage 2: Tasks, Projects, the peek)

### Tasks

- A working view, so crisp first: the board switcher (tile, name, up and down chevrons, a menu of every board with its
  "N of M done · K to go"), `t-title` "Tasks", and one line of time (Next: the next milestone and its date · milestones
  done). No numeral above 64.
- The board's progress is one object on an ink stage band (`data-ground="floor"`): the figure at 64 ("5"), "of 13 done",
  "8 to go · 79 days until the wedding day", and a 20px bar split by status, done first so it grows from the left:
  Done (ink), To check (ink 46%), Waiting (hatched), In progress (ink 26%), To do (a ringed wash). No indigo: indigo is
  next and focus only. Hover a segment for its count ("In progress · 3 tasks"), the others dim; click a segment or its
  key to jump to the column (the column rings once and its heading takes focus, announced). Every figure is
  `D.boardProgress`.
- The five real columns in the App's order (To do, In progress, To check, Waiting, Done). Done is visible, newest first.
  Each card: a Master 4 mark as its check (an upcoming ring that shows a tick on hover; done is Master 4's 14px grey
  tick), the title, "Waiting on Mara’s reply" where it applies, who (initials and first name), the due date in derive's
  one grammar (`dueLabel`: "Due Fri 24 Jul", "Due today", "2 days late" in amber, "Done 14 Jul"), and the milestone it
  serves with that milestone's own Master 4 mark and date.
- Moving: drag a card to a column (HTML drag and drop, the target column rings), press its check, or open "Move to"
  (up and down chevrons on the card; a real menu, arrow keys, Escape). Every move goes through
  `D.setTaskStatus`; the board redraws in place, keeping scroll and focus (focus follows the card), the segment grows
  over 400ms on the ease-out curve while the figure ticks over (old digit up and out, new up and in, never counting),
  the sidebar's My tasks count and Home's figures follow, a polite announcement says where it went and the new count,
  and an Undo toast holds for six seconds.
- New task (the view's one main action, and Home's "New task" through `compose=1`) opens an inline field at the top
  of To do; Enter adds it to the world, Escape cancels.
- Phone: the band on top, the keys become a row of pills that also act as column tabs (the one in view is filled), and
  the columns swipe with scroll snap, 86% wide so the next column shows at the edge.

### Projects

- "Projects", then derive's summary line: "6 active · 2 need a look · next big day in 79 days". "1 wrapped" links down
  to the Wrapped section (Summer open day as a row with Master 4's filled final mark), and "By next big day" says the
  order. No views or filters: six projects do not earn them, and search already finds any project.
- A wall of countdown cards, each a small ink stage (`stage--card`): colour tile, name, kind and owner; the numeral at
  128 with "days until the wedding day" and the date; the project's Master 4 rail (mini); the standing as a tag with
  either the next milestone and its distance or, when at risk or off track, derive's reason; and the board's progress
  as the same split bar Tasks uses, small. The card is one link to the plan, named with every fact on it.
- New project (the main action, and the palette's) opens a form above the wall: name, kind, the big day. It joins the
  wall in date order with a countdown of its own and focus moves to it.

### The peek

- Desk: hover a card for 250ms (a brush shorter than that does nothing), or focus it and press Space. The peek is a
  miniature stage two cards wide, inserted after its card in the DOM (so Tab moves through it naturally) and grown
  from the card's own rectangle with a clip (400ms, ease-out). Grown from the card's corner, its head and numeral sit
  exactly where the card's were, so only the new parts rise in: the date panel ("The wedding day · Saturday", 3 October
  2026, 2pm · place, standing and milestones done, Open timeline and Open tasks), Master 4's rail drawing left to
  right with two-line labels where Next pulses twice and holds, and the next three dates (mark, name, status, date,
  distance). Grown the other way (a right-hand card grows left; a lower card grows up when there is no room below), the
  slab opens first and the content follows.
- It covers neighbouring cards only because you asked for it, and goes when you leave: moving the pointer off it (160ms
  grace), Escape (focus returns to the card), the close button, focus moving to another card, or scrolling it out of
  view. It is a non-modal dialog labelled with the project's name, the card says aria-expanded, and opening announces
  "Mara & Finn timeline. 79 days until the wedding day. Next: Menu tasting at The Orchard, Sat 1 Aug." Space from the
  keyboard puts focus on Open timeline.
- Reduced motion: no clip, no rise, no draw, no pulse; the peek fades in over 140ms (scripted, so it survives the
  global zero) and fades out.
- Phone: each card carries a timeline button (44px); it opens the same content as a bottom sheet (the shell's
  `openSheet`): a small stage with the numeral, the date panel and the rail, then the next three dates and the two
  actions. `?state=peek` opens Mara & Finn's at both sizes.

### Delight moments and verdicts

| Moment | Verdict |
|---|---|
| A card lands in Done: the segment grows 400ms on the ease-out curve while the figure ticks over | **Animate.** It is the reward for the work, and it is short enough to repeat all day |
| The landed card settles in its new column (a 6px drop and a ring that fades, 400ms) | **Animate**, so the eye finds where it went |
| 13 of 13: the gaps close into one ink line, the bar rings out once, the line reads "All done · 79 days to spare" and is announced | **Animate, once**, when the last card lands. It is earned, so it is the only time the bar moves on its own; under reduced motion the gaps close and the words change, nothing rings |
| Hover a segment: the others dim, a tip gives the count | **Animate**, 140ms; it answers the pointer |
| Jump from the bar: the column rings once and takes focus | **Animate**, one ring that fades |
| The peek grows out of its card (clip 400ms), the rail draws, Next pulses twice and holds | **Animate.** It is the surface's one memorable moment; it only happens when asked for (250ms of intent, or Space) |
| The peek closing | **Restrained**: a 140ms fade. Leaving should be quicker than arriving |
| Cards on the wall rise on first arrival (30ms apart, settled by 400ms) and their mini rails draw | **Animate, first arrival only** |
| Card numerals rolling on a new day | **Stay still** on the wall; the roll belongs to Home's one numeral, so it stays news |
| The Undo toast rising | **Animate**, 220ms |

### Facts and arithmetic

Every figure is `Lab.derive`: `boardProgress`, `tasks`, `dueLabel`, `isLate`, `milestone`, `milestoneState`,
`milestoneStatus`, `columnName`, `countdown`, `standing`, `nextMilestone`, `milestoneProgress`, `rail`, `timelineOrder`,
`wrappedProjects`, `needsALook`, `nextBigDay`, `sidebarCounts` (through the shell). Views arrange derive's lists
without counting: Done is sorted newest first by `doneOn`, the peek's next three dates are `D.rail(p)` without its done
and passed entries, the first three, and Projects' "need a look" is `needsALook()` partitioned by kind (request 2).

## Requests from stage 2 (Timeline: countdowns, calendar, plan, edit, guest)

Written by the Timeline agent. It touched only `d4/timeline.js` and `d4/timeline.css`.

1. **Shell: the sidebar's pinned rows should repaint on `D.onChange`.** Move Mara & Finn's wedding day a week later
   in the plan, and the plan, Coming up, Sharing, the guest page, the countdown list and the calendar all say 86. The
   sidebar row still says "79d", and its marks keep their old order, until the next full render. The shell updates
   counts on change but not `.prow__days` or the mark line.
2. **Shell: `Lab.d4.openMenu` should return the menu element** (as Tasks asked in request 3 above), and take a
   `maxHeight`. The plan's linked-task picker lists 14 tasks. Timeline finds the menu with
   `.menu[aria-label="Linked task"]` today.
3. **Shell: the edit state hides the top bar action.** `action` returns null for `edit` and `guest`, so Save stays the
   only ink button while the editor is open. Keep that if the shell starts drawing the action from a cache.
4. **Shell: `ctx.first` is per view, not per state.** Timeline keeps its own record of first arrivals for timeline,
   calendar and plan (`seen`), so each sub-view's rail draws once. A per-state `first` would remove that.
5. **Shared rail: on a vertical rail with nothing done, Today sits below Next.** A new project that holds only
   "Book the boat" (18 Sep) and its big day (20 Nov) draws Book the boat above "Today · Thu 16 Jul" on the phone.
   Mara & Finn, which has done milestones, places Today correctly. The bug is in the shared `rail.js`, which is not
   d4's file.
6. **Shared rail: one milestone sits in the centre.** A project with only its big day draws a single mark centred
   on the rail. The plan's hint then says "New milestone adds the first step", and the first new milestone defaults to
   halfway between today and the big day. Stage 3 may want the single mark pinned right, like every other final.
