# App front end · directions · 2026-12

Design exploration only. Branch `design/app-front-end-pass`, no PR, no deploy. Lab
`docs/design/labs/app-front-end-2026-12/`. Reference "before": today's App, photographed from the running build at
the same 24 frames (`reference/today/`, blind copy `shots/d3-*`, see `reference/today/MAP.md`). Artboards: `d1.html` ·
`d2.html` · `d4.html`, each over the one sample world (`shared/world.js` through `shared/derive.js`), in Geist and
Geist Mono, with all 24 brief states resolved and driven by hand.

Blind keys, revealed 3 December 2026 after scoring: **d1 · Instrument**, **d2 · Sheet**, **d3 · Today's app (the
hidden control)**, **d4 · Countdown**. Scores are in `judging/scores.json`, every refuter verdict in
`judging/verdicts.json`, each seat's full answer in `judging/seat-*.json`, and the art director's reading in
`RECOMMENDATION.md`.

---

## The brief all directions answer

A coordinator at a small events business, not technical, runs six live projects and opens Signal several times a day
to see what is next and keep every couple and client on track. Every direction had to make the Master 4 timeline (its
marks, countdown and rail) the spine of the whole signed-in app, not one page guests read once. They had to do it
inside the Signal tokens (weights 400 and 600, indigo for next and focus only, ink fill for the one main button, grey
for done, amber for late or at risk, green only on the presence dot), keep the floor and sheet, follow the decided
sidebar exactly, and make every count agree because every fact comes from one accessor. None of them could drop: the
next big day as a Master 4 countdown on Home, four KPI cards with trends, Needs a look and the year of activity; the
Tasks progress bar split by status that grows when a card lands in Done; Projects as an overview with a timeline peek
that grows out of a project (a bottom sheet on the phone); Timeline opening on countdowns with the calendar
secondary; the plan as the coordinator's Master 4 with editing in place; and the exact guest page. On 3 December the
founder retired Inbox, My tasks and Notes from the sidebar and the app; all three directions removed them everywhere.

| Job | d1 · Instrument | d2 · Sheet | d4 · Countdown | d3 · Today's app |
|---|---|---|---|---|
| Next big day on Home | The first readout of a strip: 79 at 64px in a tile spanning two rows, beside the four KPIs | One 272px numeral alone on the sheet, a thin label-free rail across the top | An ink stage: names, 79 at 288px, the date column and a labelled rail, then "After that" (85, 100) | A "Next big day" card naming the project, not the couple |
| Four KPI cards | Mono figures with 8-week lines and the change in words, one baseline | One hairline card of four figures with trend lines, starting at y 783 | Four figures with 8 weeks of bars, ending whole at y 880 | Four start cards, no KPIs |
| Needs a look | Starts at y 788, inline Done on each late task | Beside Coming up, below the fold | Beside Coming up, below the fold (y 1169) | Not present as a list |
| Year of activity | Kept, captioned, today ringed | Kept, 53 weeks of ink squares | Kept, a field of days | Kept |
| Tasks progress bar | One cell per task grouped by status, labels in place or one plain line | Column order, a count in each segment, no legend, the card flies into Done | An ink band: "5 of 13 done", Done first filling from the left, Undo toast | A stat line, no bar |
| Projects overview | One table: name, standing, tasks, shared Gantt with one today rule | An index ordered by big day, right-aligned 56px numerals | A wall of countdown cards, the soonest leading across two columns | One project listed |
| The peek | Grows in the table under its row, pushes rows down, same axis | Shared-element morph from the row (rail and numeral grow) | Grows sideways over its neighbours at the card's height, the wall dims | A record panel, no timeline |
| Timeline countdowns | Rows on one shared date axis | A stack of six full Master 4 rails under 56px numerals, "Six big days ahead" | A vertical date spine with "6 days later" gaps and a small stage per project | No countdowns view (stand-in) |
| Calendar | The same axis with weeks and a week scrubber | Marks only, Today ruled, range switch | Marks only, Next named on hover | The Gantt (the default today) |
| The plan | 176px mono numeral, a six-cell stat grid, interactive rail | Master 4's two-column hero, full rail with months, each fact once | Master 4 on an ink stage, numeral at 192, rail with owners and task states | Header, runway, milestone list, live "What guests see" phone preview |
| Editing in place | A strip in the Milestones panel with a stem from the mark, the fullest fields | A band in the page flow under the rail with a caret, a month grid | A row inside the stage under the rail with a caret and a day stepper | A side panel |
| Guest page | Master 4 untouched under a slim bar | Master 4 untouched under a slim bar | Master 4 untouched under a floor bar | Under the App's preview bar |
| Inbox, My tasks, Notes | Removed everywhere | Removed everywhere | Removed everywhere | Still present (today) |

---

## d1 · Instrument

**Thesis.** Orla runs six projects and should never open six things to know where they stand. d1 is an instrument
panel: everything at once, every number aligned, nothing decorative. Its signature is one shared time axis. Every
Master 4 rail on Home's Coming up, Projects and Timeline sits on the same axis with today as one vertical line, so
"which big day is next, what is each project's next step, how far away is it" reads as one picture, and the peek
opens a project's full rail on that same axis under the row it grew from.

**What it deliberately sacrifices.**
- Air and emotion. Home is dense, and the countdown is the first readout of a strip, not a stage. The panel's lowest
  seat for d1 is product taste (6.7): "nothing in d1 makes you feel anything".
- Master 4's even spacing in working views. Stacks place marks by date so projects compare; close dates crowd and
  labels collide (confirmed on Timeline, the plan and the peek).
- Distinct jobs per surface. Home, Projects and Timeline show the same six-row chart (confirmed: UX and information
  design, product taste).
- Fidelity to Master 4's voice: the countdown is set in Geist Mono 400, where Master 4 uses Geist 600 (fidelity 5.9,
  the lowest lens score among the three directions).

**Where it breaks a standing decision.**
1. Master 4's dose in working views. Marks keep their meaning and size but are placed by date, and each row adds an
   indigo run-up from today to the Next mark. The argument: it makes six rails comparable at a glance. The panel
   accepted the comparison value and rejected the cost: Countdowns became a Gantt, which the brief moved to the
   secondary calendar (confirmed twice, Measured evidence and Fidelity).
2. The countdown as a figure among figures on Home, not a hero stage. The argument: a working front door across six
   projects. The refuters agreed Home's 79 still dominates its strip (d1-home-no-dominant was refuted).
3. Board progress labels give way to one plain line when segments are too narrow to hold their words.

**Proposed token changes (additive, named).** None. Every colour is a role, or a role at an alpha through
`color-mix()` (ink washes at 4, 7 and 11%, the run-up at accent 60%, the warn tint at 14%).

**Candidate delight moments.**

| Moment | Verdict |
|---|---|
| Figures tick: changed digits roll, 400ms, only on a change; one move updates the board, the sidebar's Tasks 24 to 23, Home and the pinned ring together | Animate |
| The board's Done group gains a cell; Home's week bar re-weights, 400ms | Animate |
| Changing range glides today, marks and run-ups together, 400ms | Animate |
| The peek grows out of its row, its rail draws left to right, Next pulses twice | Animate; fades when switching rows; still on load |
| Neighbours make room when a milestone is added or moved, 400ms | Animate |
| The hero numeral changes when the big day moves | Animate, only on change |
| 13 of 13: cells close into one bar, "Nothing left to do" | Animate once |
| The active marker glides between sidebar rows, 220ms | Animate |
| The calendar's week scrubber lights every milestone in that week and rewrites the header | Animate (follows at 140ms) |
| Next pulse on mini rails and stacks | Stay still |
| The trial ring | Stay still |

---

## d2 · Sheet

**Thesis.** A coordinator lives in Signal all day, so the app should feel like a calm, well-set page, not a control
panel. The floor and the sidebar are furniture; the sheet is the product, set with the confidence of an editorial
page: one 64px headline, one sentence, real air, hairlines instead of boxes, and one indigo moment per view. Home's
next big day is one 272px numeral alone on the sheet. Full Master 4 rails appear only where time is the subject (the
plan, the peek, the countdowns); everywhere else time is a thin spine or a figure.

**What it deliberately sacrifices.**
- Density. Sidebar rows are 32px and sheet rows 56px or more. Countdowns fit 2.5 projects per screen (confirmed,
  UX and information design).
- Data richness on Home. One project's poster leads; the other five wait below the fold (confirmed, UX and
  information design).
- Colour. The sheet carries almost no colour; project colours are 8px swatches and rings.
- A figure in the sidebar. Pinned projects show their ring only (confirmed, product taste: "the sidebar says
  nothing").

**Where it breaks a standing decision.**
1. Master 4's full rail is not on Home. Home carries a thin label-free spine across the top, apart from the
   countdown. The panel confirmed this breaks Master 4's own composition (d2-home-empty-quadrant): the rail sits
   above the greeting, away from its numeral, with a 480 by 370px void beside the 79.
2. Coming up drops Master 4's indigo first row, to keep one indigo moment per view. The shared guest page keeps it.
3. Six indigo Next marks on Projects, countdowns and the calendar, one per project, reduced by size rather than
   recoloured. Recorded knowingly as the one place "one indigo per view" bends.
4. Upgrade is a hairline button and the workspace tile an ink monogram, to protect the colour budget.

**Proposed token changes (additive, named).** None.

**Candidate delight moments.**

| Moment | Verdict |
|---|---|
| The active marker glides between rows, 220ms | Animate |
| The sheet rises 10px on page change, 220ms | Animate |
| A pose change (opening the peek, an edit) | Stay still |
| The trial ring fills once per visit | Animate, once |
| The numeral | Stay still: its size is the moment |
| Next on a full rail pulses twice and holds | Master 4's own |
| The card flies from its column into Done while the count rolls and the Done segment grows | Animate (the panel's most praised interaction; the 1200ms landing glow is off the duration ladder, confirmed) |
| 13 of 13: the gaps close into one ink line | Animate, once |
| The peek as a shared element: the row's rail and 79 grow into the peek's | Animate; reduced motion cross-fades |
| A milestone is added: neighbours make room, the new mark drops in | Animate |
| Editing in place: a band opens under the rail with a caret; the ghost ring glides as the date changes | Animate, quietly |

---

## d4 · Countdown

**Thesis.** Every project in this app is a countdown to a day that matters to real people, so time is the
interface. Master 4 is not a page the coordinator sends and forgets; it grows into the working tool. Home opens on the
next big day as a stage (names, a 288px numeral, the date panel and the full rail), Projects is a wall of countdown
cards, Timeline's countdowns hang on a spine of dates, the peek is a miniature stage grown out of its card, and the
plan is Master 4 with the coordinator's hands on it. The same grammar repeats at every scale: pinned projects in the
sidebar carry their marks and days, the palette lists projects by days away, the week is seven stops on a line.

**What it deliberately sacrifices.**
- Density. Home spends its first 650px on one stage; Projects shows two cards above the fold. Working views spend
  200 to 250px on display headers, so two countdown cards fit per screen where a coordinator needs four to six (UI
  composition flags this as a founder decision).
- The risk of sameness: every surface a countdown. The hard rule against it: working views (Tasks, editing) never
  set a numeral above 64. Two seats asked for stricter numeral tiering (hero size on Home and the plan only); the
  refuters judged the broader claim of "numeral inflation" taste, not a defect.
- Light theme calm. The stage stays ink in light, a dark slab on white paper (an open founder call; the refuters
  held it was an argued choice, not a defect).

**Where it breaks a standing decision.**
1. The floor and sheet stay, but Home and the plan place an ink stage inside the sheet as an object (radius 12,
   inset 10px, edged with `--shadow-float`), and every countdown surface is a small stage of the same ink. The
   argument: in dark the floor sits about 3% under the sheet, so the signature object vanished in the theme most
   people use. The sheet's edge, top bar and geometry are untouched.
2. Rail labels keep Master 4's own uppercase (NEXT, FOR GUESTS, TODAY); every section label is sentence case. The
   panel confirmed one cost: "TODAY 16 JUL" sits 8 to 9px from "NEXT" and reads as one label on four surfaces.
3. The plan's rail names every mark (labels stagger to a second row with leaders rather than drop), where Master 4
   drops labels it cannot fit. Confirmed as a reading cost on the Projects lead card's narrower rail.

**Proposed token changes (additive, named).**
- `--stage-ground` (dark only) `#0e0e12`, in `d4/tokens-add.json`. An existing Signal value (v3 `--on-accent`,
  dark) used as a ground; light keeps `--floor`. `--ink-3` on it is 6.0:1. The gate passes with it declared as the
  one proposal. Fidelity asks for it to be adopted under the plan and peek in whichever direction is built.

**Candidate delight moments.**

| Moment | Verdict |
|---|---|
| The numeral changes on a new day: changed digits roll, once per real day, one step per day, three at most | Animate, once per day; still on a first visit or same-day return |
| The rail draws in left to right | Animate, once per view per session |
| Next pulses twice and holds | Animate (Master 4's own) |
| The peek grows sideways out of its card at the card's height; the wall dims to 40% | Animate, only on intent (250ms of hover, or Space) |
| The plan's inline editor unfolds under the rail and folds back on Escape | Animate, short |
| The peek closing | Restrained: a 140ms fade |
| A card lands in Done: its segment grows while the figure ticks; "Moved to Done · Undo" | Animate |
| 13 of 13: the bar closes into one line, "All done · 79 days to spare" | Animate, once |
| Saving a moved milestone: marks glide, countdowns re-order | Animate, 220ms |
| Card numerals on the wall on a new day | Stay still: the roll belongs to Home and the plan |
| The trial ring | Stay still |
| Hover and press | Restrained: a 5% wash, a 0.98 press |

---

## d3 · Today's app (the hidden control)

Today's App at `9b14aa34`, photographed in review mode on 3 December 2026. Thirteen of its 24 frames are true
equivalents, eight are partial and three are stand-ins (timeline at desktop and phone, because there is no countdowns
view, and switcher, because there is no workspace switcher). Its sample data disagrees with itself (Home says 6 active
projects, Projects lists 1, Timeline shows 7), and it still carries what the brief removes ("Demo operator", More,
Development, Teacher and Student hubs, "Coming soon"). It is in this record as the floor the directions are measured
against, not as a direction. What the panel would keep from it: the live "What guests see" phone preview beside the
plan.

---

## Zones, for reactions

Numbered so a reply in chat can name one without describing it.

| # | Zone | What is in it | d1 · Instrument | d2 · Sheet | d4 · Countdown |
|---|---|---|---|---|---|
| 1 | Shell and sidebar | Floor and sheet, switcher, Search, Home, Work, pinned projects, Chat, trial card, profile and menus, collapsed rail, phone drawer, top bar | Live counts on Work rows (Tasks 24 to 23), pinned rings with days, today in the top bar | A floating panel on the floor, rings only, a skip link, the cleanest outer geometry | Pinned projects as tiny Master 4 dot strips with days to go, today in the top bar |
| 2 | Home | Next big day, the one sentence and two actions, four KPI cards, the week, Needs a look, Coming up, year of activity | The whole portfolio above the fold, KPI strip, shared-axis Coming up | One 272px numeral, a spine across the top, the work below the fold | A stage with the 79, a labelled rail and "After that"; KPI row whole above the fold |
| 3 | Tasks progress | The board header, the bar split by status, moving a card to Done | Cells per task, live agreement across every surface | Column order with counts, the card flies into Done | An ink band, Done first from the left, Undo toast |
| 4 | Projects and peek | The overview of every project and the timeline peek, on desk and as a phone sheet | A table on one today rule; the peek pushes rows down | An index with right-aligned numerals; a shared-element peek that scrolls the page | A wall of countdown cards; a sideways peek with a dead zone inside |
| 5 | Timeline countdowns and calendar | All projects as countdowns, the secondary calendar | Countdowns on a shared axis (reads as a Gantt); week scrubber | Six full Master 4 rails, "Six big days ahead" | The vertical date spine with "6 days later" gaps |
| 6 | The plan and editing | The coordinator's Master 4, editing and adding in place, the guest page | A stat-grid hero, the fullest edit fields, a stem from the mark | Master 4's hero, each fact once, a "Saved." confirmation | Master 4 on a stage, owners and task states on the rail, a caret-anchored editor |
| 7 | Type and colour | Scale, tracking, mono discipline, colour budget, light theme | The most systematic scale; mono creeps into words; mono countdowns | The most confident display setting; mono greeting | Mono at one size for figures only; about 20 sizes to collapse; the stage ground |
| 8 | Motion | Arrival, completion, peek, editing, day change, reduced motion | Ticking figures, gliding today line | The card's flight into Done; some durations off the ladder | The once-a-day numeral roll; the sideways peek |

The comparison page (`review/`, built from `review/review.json`) carries a like, dislike and note control per zone
per direction and produces a copyable digest.
