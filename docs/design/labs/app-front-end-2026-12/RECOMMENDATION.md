# App front end · Round 1 · the art director's recommendation

3 December 2026. Round 1 of the App front-end pass: three whole-app directions and today's App, scored blind by seven
craft seats and a separate fidelity lens (Master 4 and the Signal tokens), with every top finding put to an
adversarial refuter. Keys revealed after scoring: **d1 · Instrument**, **d2 · Sheet**, **d3 · Today's app (the hidden
control)**, **d4 · Countdown**. Sources: `judging/scores.json`, `judging/verdicts.json`, `judging/seat-*.json`,
`DIRECTIONS.md`, the frames in `shots/`.

**The pick is the founder's.** This document recommends; it does not decide. Nothing is locked until `lock.md`
records the founder's choice in their own words.

---

## 1 · The honest reading of the panel

The gate's measure is the floor: the lowest of the seven craft seats. Averages hide the weakest seat, so the floor
leads.

| Key | Direction | Floor | Lowest seat | Mean | Fidelity lens | Seats that ship it | Findings confirmed / refuted |
|---|---|---|---|---|---|---|---|
| d4 | Countdown | **7.6** | UI composition | 7.7 | 7.3 | **6 of 8** | 28 / 12 |
| d2 | Sheet | 7.0 | UI composition | 7.2 | **7.5** | 1 (Fidelity) | 24 / 16 |
| d1 | Instrument | 6.7 | Product taste and emotional resonance | 7.2 | 5.9 | 1 (UX and information design) | 32 / 8 |
| d3 | Today's app | 3.1 | Brand and copy | 4.3 | 3.0 | 0 | not refuted |

What this says:

- **Nothing is near the gate.** The best floor is 7.6, 1.9 points under 9.5. Round 1 chooses a direction; it does
  not pass anything.
- **d4 is ahead on every reading that matters, but not by a wide margin.** It has the highest floor, the highest
  mean, the most ships, and leads on six of the seven surfaces (shell 7.9, home 7.8, tasks 7.7, projects 7.2,
  timeline 8.0, plan 7.9; phone 7.4, tied with d2). Its seats sit in a tight band (7.6 to 7.8), so no seat is
  carrying it and none is dragging it.
- **d2 is the closest to Master 4** (fidelity 7.5) and has the best single plan composition and the best typography
  after d4, but its peek scrolls the page on hover and its Home spends the first screen on one project. It also had
  the most findings refuted (16 of 40), so its critics overreached more often than d4's.
- **d1 is the best working tool and the weakest product.** The UX seat ships it because the whole system visibly
  agrees with itself (one move updates the board, Home, the sidebar and the live region at once). Its critiques held
  the most often (32 of 40 confirmed), its countdowns became a Gantt, its countdown numeral is retyped in mono, and
  the taste seat found nothing in it that makes you feel anything.
- **Today's app landed at a floor of 3.1 (Brand and copy), a mean of 4.3 and fidelity 3.0.** Every direction beats it
  on every seat by at least 2.1 points. Three of its frames are stand-ins and eight are partial (see
  `reference/today/MAP.md`), so part of its timeline and projects scores measures states that do not exist yet. Even
  on its true equivalents it trails: the plan at 5.1 and Home at 4.7, against 7.0 to 7.9 for the directions. The one
  thing the panel would keep from it is the live "What guests see" phone preview beside the plan.
- **Two dissents are worth taking seriously.** The UX seat prefers d1 for working density; the fidelity lens prefers
  d2 for Master 4's dose. Both are answered below by grafting, not by changing base, because both seats also say the
  gap is polish and build on top of a direction, not a new direction.

Every direction passed its own measured gate (`node gate.mjs`, all totals 0; d4 with one declared token proposal) and
its behaviour drive on the final state (d1 14 of 14, d2 31 of 31, d4 40 of 40), as reported by each direction's
polish pass. Those are lab checks on artboards, not the real App.

---

## 2 · Build on d4 · Countdown

**Why.** d4 is the only direction where Master 4 stops being a page guests read once and becomes the spine of the
whole tool, which is the brief's target, and it does it without losing the working day: the KPI row ends whole above
the fold, the Tasks band answers "how far along" in one figure, and editing happens in place on the plan's own stage.
Its weakest seat (UI composition, 7.6) fails on fixable geometry (a 10px stepped edge, a dead zone in the peek, holes
in the Projects wall, label ladders), not on concept, and every seat that ranked it puts the remaining gap at polish
plus one build. It also owns the round's most cited moment: the Timeline's vertical date spine, with the wrapped
project above Today and "6 days later" between big days, named as the memorable moment by seven of the eight seats.

What d4 must take from the others is mostly the working density d1 proves and the Master 4 discipline d2 proves. The
grafts below are that list.

---

## 3 · What to graft, by zone and frame

Zones are the numbered zones in `DIRECTIONS.md`. Each graft names its source key, the frame that shows it, and the
seats that asked for it. Choices among conflicting seats are recorded as **delegated decisions**, not founder picks.

### Zone 1 · Shell and sidebar (`home`, `collapsed`, `drawer`)
- **From d1:** live counts on the Work rows (Projects 6, Tasks 24, which became 23 when a card landed in Done), set as
  right-aligned tabular mono figures. d1-home, d1-tasks. (Brand and copy, Measured evidence, Product taste,
  Typography.)
- **From d2:** a skip link as the first Tab stop. d2-home. (Interaction and states, Measured evidence.) The refuters
  did not count its absence as a defect in d4; it is in because it is cheap and correct.
- **Keep from d4:** pinned projects as miniature Master 4 dot strips with days to go, and today in the top bar.

### Zone 2 · Home (`home`, `home` 1440x1600)
- **From d1:** an inline Done on each late item in Needs a look. d1-home. (Product taste.)
- **From d2:** single-number restraint: the hero numeral is the only display figure; no 38px date or 56px "After
  that" numerals competing beside it, and one KPI numeral size. d2-home. (Typography; confirms `hero-size-competition`.)
- **Pending a founder call** (section 6, question 4): how much of the first screen the stage may take while five
  other projects wait below it.

### Zone 3 · Tasks progress (`tasks`, phone `tasks`)
- **From d2:** a count printed in every segment wide enough to hold it, and the header as a sentence ("On track. 79
  days until the wedding day."). d2-tasks. (UI composition, Brand and copy.)
- **From d2:** visible "Due" and "Done" verbs on cards. d2-tasks. (Brand and copy.)
- **From d2:** roving tabindex on the board, so reaching the first Done card costs about 12 Tab presses, not 44.
  d2-tasks. (Interaction and states.)
- **From d1:** the move menu opens focused on the next sensible column, and phone cards carry a labelled "Move".
  The move control gets its own space on the card so it never paints over the title. d1-tasks, phone d1-tasks. (Interaction and states, Measured evidence; fixes the
  confirmed `hover-control-over-title` and `d4-move-button-covers-title`.)
- **Delegated decision, bar order:** keep d4's Done first, filling from the left. Three seats asked for column order
  and the fidelity lens asked for Done first; the refuters rejected the column-order finding in both d4
  (`d4-bar-order-vs-columns`) and d2 (`d2-progress-fills-backwards`, `d2-progress-bar-reads-backwards`), on the
  grounds that a bar headed "5 of 13 done" reads as progress filling from the left. The legend swatches must match the
  columns' own.

### Zone 4 · Projects and peek (`projects`, `peek`, phone `projects`, phone `peek`)
- **From d1:** below the lead, replace d4's uneven bento with d1's table: name, standing, tasks and a shared Gantt,
  with the today rule running unbroken through the rows. d1-projects. (UI composition; fixes `d4-projects-bento-holes`.)
- **From d2:** set the table's countdown column as large right-aligned tabular numerals, so the list reads 79, 85,
  100, 112. d2-projects. (Product taste.)
- **From d1:** the "2 earlier" fold of done milestones in the peek. d1-peek. (Fidelity.)
- **Rebuild the peek** as a short card that grows from its row, with its actions directly under the content they act
  on and no dead band. Delegated decision on flow: the peek grows downward in the list's flow on an explicit open
  (Space, Enter, click), never scrolls the page on hover, and never moves the row under the pointer. d1's in-flow peek
  and d4's zero-shift overlay were each praised by one seat and faulted by another; growing downward from the row is
  the form the refuter specified for d2's confirmed `d2-peek-covers-and-scrolls`, and it removes d4's confirmed
  `d4-peek-void`, `d4-peek-void-and-overlay` and `d4-peek-adds-little`.

### Zone 5 · Timeline countdowns and calendar (`timeline`, `calendar`, phone `timeline`)
- **Keep from d4:** the vertical date spine. It is the round's signature.
- **From d1:** the calendar's week scrubber, which lights every milestone in the pointed week and rewrites the header
  ("17 to 23 Aug · 2 dates · Mara & Finn, Maureen's 60th"). d1-calendar. (Interaction and states.)
- **From d1:** the "Every project, milestones each week" strip that shows clashes across projects. d1-calendar. (UX
  and information design.)
- **From d2:** the lede that names the first and the furthest big day in one plain paragraph, with non-breaking
  spaces inside couple names and `text-wrap: pretty`. d2-timeline. (Brand and copy, Typography.)

### Zone 6 · The plan and editing (`plan`, `edit`, `guest`, phone `plan`)
- **From d2:** one row of two-line rail labels under the marks, the month axis beneath, and only status tags (NEXT,
  FOR GUESTS) above the line; applied everywhere d4 stacks labels in tiers (the Projects lead, the peek). d2-plan.
  (UI composition, UX and information design, Product taste; fixes `d4-featured-card-label-ladder`,
  `staggered-rail-labels`.)
- **From d2:** each fact stated once (one "See it as a guest", one "2 of 9 milestones done"), and a visible "Saved.
  Final dress fitting with Mara, Sat 22 Aug." after an edit. d2-plan, d2-edit. (UX and information design, Product
  taste; fixes `d4-plan-duplicates`.)
- **From d2:** a visible "+" between marks, "Esc cancel" and "Save Enter" hints in the editor, and "16 days from
  today" under the date. d2-edit. (Measured evidence, Product taste.)
- **From d1:** the fuller edit fields (optional time, "Guests need to do this", "Show on the guest page") and, when
  the editor sits far below the rail, the vertical connector from the selected mark beside d4's caret. d1-edit.
  (Fidelity, UX and information design, UI composition; fixes `d4-edit-name-cramped` once Name gets the widest field.)
- **From d3 (today's app):** the live "What guests see" phone preview beside the plan, so the coordinator watches the
  guest page change while editing. d3-plan. (Product taste.)

### Zone 7 · Type and colour (every frame)
- **From d1:** the monotonic tracking curve (one letter-spacing per size, tightening steadily) and the
  grey-denominator fraction (2/9, 5/13) for progress counts. d1-home, d1-tasks. (Typography.)
- **From d1:** the 12-hour clock ("9:10am") to match every event time ("2pm"). d1 top bar. (Brand and copy; fixes
  `d4-clock-and-device-grammar`.)
- **Collapse d4's scale** to about nine text steps plus two countdown sizes, one rail-label token, one tracking per
  size. (Typography.)
- **Keep from d4:** Geist Mono at one size, for figures, dates, counts and keys only.

### Zone 8 · Motion (described in the notes; driven in the lab)
- **From d2:** the card's flight into Done with the numeral ticking and the bar reflowing, as the signature motion for
  finishing work: under 300ms, a crossfade under reduced motion. d2-tasks. (Product taste.) d2's 1200ms landing glow
  stays out; it is off the duration ladder (`d2-motion-off-ladder`).
- **Keep from d4:** the once-a-day numeral roll, Next's two pulses then hold, and the Undo toast.

---

## 4 · The confirmed findings the build must fix first

All from d4, each confirmed by a refuter at the code and the frame. Ids are in `judging/verdicts.json`.

1. **Rail labels.** "TODAY 16 JUL" sits 8 to 9px from "NEXT" and reads as one label on four surfaces
   (`today-next-collision`, `d4-today-next-collide`, `d4-peek-void-and-today-label`; Typography, Fidelity, Measured
   evidence). Labels climb three tiers with leaders on the Projects lead card (`d4-projects-bento-holes`,
   `d4-featured-card-label-ladder`, `staggered-rail-labels`). Fix with Master 4's own rule: draw the bare tick when
   the label cannot clear the flags, and one label row under the line.
2. **Projects and the peek.** A dead zone of about 290 by 260px inside the peek with its actions 160px below their
   content (`d4-peek-void`); the peek overlays and dims its neighbour rather than growing from its card
   (`d4-peek-void-and-overlay`); the lead card already shows what the peek adds, and its date appears twice
   (`d4-peek-adds-little`); an empty band of about 150px in the Ashgrove card (`d4-projects-bento-holes`). Peek
   focus order skips cards (`peek-tab-order-skips-cards`).
3. **Geometry.** Stage content starts 10px right of the sections below it on Home and the plan
   (`d4-stage-edge-offset`); one KPI label sits 8px higher than the other three (`d4-kpi-label-misalign`); Home at
   1024 overlaps "the wedding day" with the next line (`d4-home-1024-collision`).
4. **One name per place.** Tasks and "the board", Timeline and "the plan" (`d4-board-vs-tasks-naming`,
   `d4-two-names-per-place`); "See it as a guest", "Open the board" and "2 of 9 milestones done" each twice on the
   plan (`d4-plan-duplicates`).
5. **Type.** Four display sizes in one hero and two near-identical KPI numeral sizes (`hero-size-competition`);
   widows and numbers broken from their units (`widows-and-unit-breaks`); names under 30 characters truncated at 1440
   (`d4-truncated-names`); the move control painted over card titles (`hover-control-over-title`,
   `d4-move-button-covers-title`); the Name field the narrowest in the editor (`d4-edit-name-cramped`).
6. **Master 4 fidelity.** Rings on the stage filled with the sheet colour, not the stage ground
   (`d4-rings-filled-sheet`); a selected, not-next milestone turning indigo and competing with Next
   (`d4-selection-accent`).
7. **Grammar and devices.** A 24-hour clock beside 12-hour event times, today stated twice in one view, mouse and
   keyboard hints on a phone (`d4-clock-and-device-grammar`).
8. **Home density.** The stage takes 650 of 836px for one project and the late tasks appear only as a count
   (`d4-hero-crowds-the-other-five`). The fix depends on question 4 below.
9. **One event, two names.** "Final guest numbers" on the rail and a reminder for an "RSVP deadline" on the same
   screen (`d4-one-event-two-names`). The fix depends on question 5 below.

Refuted findings stay recorded but are not Round 1 build work: among them numeral inflation, the light stage as a
slab, the menu focus wash and the bar order, each judged taste, already handled, or a fix that would make the work
worse. Two refuted items (no designed loading frame, the move control hidden at rest) return later as states work
and interaction depth, because the seats' distance estimates include them.

---

## 5 · The honest distance to 9.5

The seats agree d4 is 1.7 to 1.9 points from 9.5 and that no change of direction is needed. The gap has three parts.

- **Polish, about 2 to 3 days, worth about 0.6 to 0.8.** The geometry, label, naming, clock and type items in
  section 4, the skip link, the move control's own space on the card, and one tracking curve.
- **One build, about 1 week, worth about 0.6 to 0.7.** Projects and the peek rebuilt (d1's table, a short peek that
  grows from its row), one label discipline everywhere, numeral tiering, and the motion pass (the card's flight into
  Done, the saved toast, the two pulses confirmed).
- **States and widths, about 1 to 2 weeks, worth about 0.4 to 0.6.** Every artboard shows only the happy sample
  world at 1440 and 390. A top-studio bar needs empty, loading, error and very long content (40-character names, a
  15-milestone plan, a project with no big day, 15 projects), a 1024 to 1280 container system applying Master 4's own
  single-column rule, and a keyboard model as deep as the best tools (j and k across cards, single-key actions). The
  measured-evidence seat is plain that without failure states the panel cannot score past about 8.5, and that the
  last step has to be judged in the real Next.js App driven through the same probes, not in the lab.

So the honest path is two polish rounds and one or two build weeks after the pick, then the build waves in the real
App, each through the measured and behaviour gates and the panel. The lab alone cannot reach 9.5.

---

## 6 · What the founder is asked to decide

1. **The pick.** Recommended: **d4 · Countdown**, with the grafts in section 3. The honest alternatives: **d2 ·
   Sheet** if Master 4's exact dose and a calmer page matter more than the time-as-interface idea (highest fidelity,
   floor 0.6 lower); **d1 · Instrument** if working density across six projects matters more than feeling (best UX
   seat, lowest floor and fidelity). Please say it in your own words; `lock.md` records them.
2. **The stage ground.** Accept `--stage-ground` (`#0e0e12`, dark only, an existing Signal value used as a ground) as
   an additive Signal token, so the plan, the peek and the guest page share Master 4's ground. Without it the stage
   all but vanishes in dark.
3. **The light theme stage.** Keep the stage ink in light (always night, the countdown as an object on white paper),
   or design a light counterpart. The refuters held the ink stage was an argued choice; two seats asked for a
   deliberate verdict either way.
4. **Density on working views.** Timeline and Tasks spend 200 to 250px on display headers, so two countdown cards fit
   per screen; a coordinator who opens this several times a day may want four to six. Choose: keep the display scale
   on working views, or compact working views and keep display scale for Home and the plan.
5. **A guest-facing name for a milestone.** May a milestone carry a different name for guests ("Final guest numbers"
   for the team, "RSVP deadline" for guests)? If yes, the edit form shows both. If no, one name everywhere. This is
   product scope.

Everything else in this document (the grafts, the bar order, the peek's flow, the type scale) is ordinary design work
under the programme's standing delegation and will be recorded as delegated decisions in the build, not as founder
picks.

## After the pick

`lock.md` records the choice and the founder's words, including anything called out as not yet good enough. The
palette, families, weights and ladders (with `ladders.typeRamp` filled) move into `elevate.config.json` and the
measured gate enforces them. Then the grafts and the section 4 fixes run as polish rounds in the lab against the panel,
and the build waves start on `design/app-front-end-pass`: shell and sidebar with the Tasks progress bar, then
Timeline, then Projects, then Home, each through the measured and behaviour gates and the panel to 9.5.
