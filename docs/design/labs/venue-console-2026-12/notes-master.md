# Venue console master · builder's notes

`master.html`, rebuilt on Ink in two parts on 3 December 2026: part 1 (the
shell, Home, give, given, plans, plan, started, insights and the motion
system) and part 2 (the other seven states, the register room in every state,
tablet, laptop and phone for every state, and the SPEC 13.2 checks). Invented
venue and couples only.

**Status.** Ink is the founder's pick and is locked (`lock.md`,
`elevate.config.json`). Every colour, weight, family, radius, duration, curve
and font size in this file is on that lock. The drawing follows
`visual/SPEC.md`. Further work happens on this file and on Ink only.

## What exists

One file, `master.html` (3,110 lines), over `foundation.css`, `fixture.js` and
`lib.js`. One `<style>`, one inline `<script>` (a single IIFE renderer). The
body is `#app`, a skip link and a polite live region (`[data-live]`). Fonts
are the local Geist and Geist Mono at 400 and 600; nothing is fetched from
the network. Part 2 did not edit `lib.js`, `fixture.js` or `foundation.css`.

### Sixteen states

Each is an entry in `SCEN` inside the script: who is looking, which view, and
what differs. `reset(name)` clones the fixture, so every state starts clean.

| State | Who | View | What differs |
|---|---|---|---|
| `home` | Dara, coordinator | home | the question, the card beside it, the year's 80, Needs you, the register's first lines |
| `give` | Dara | give | the form with the fixture's draft, email chosen, the card and email stacked |
| `noemail` | Dara | give | email is not set up, so the plan is handed over as a link and a code |
| `given` | Dara | given | the moment after a plan is made by hand: the card lands, the count rolls |
| `plans` | Dara | plans | the whole register, filters, find, the season ahead |
| `plan` | Dara | plans | a waiting plan open in the panel: hand it over first |
| `started` | Dara | plans | a started plan open in the panel: time left first |
| `insights` | Dara | insights | the week across all couples, small numbers withheld and said to be |
| `team` | Róisín, owner | team | people as lines, roles, the last owner kept, one invitation, invite beside the record |
| `account` | Róisín | account | fact lines: standing, this year's plans, more plans, who manages it |
| `first` | Róisín | home | nothing given yet: "Who gets the first one?", 80 ready, three steps |
| `loading` | Dara | home | a still trace of the page's objects, `aria-busy`, said once |
| `due` | Róisín | home | a payment is due: it leads Needs you, giving carries on |
| `cancelled` | Róisín | home | "Giving has ended.": what stays, the register, no way to give |
| `unavailable` | Dara | home | plans cannot be made right now: the ask stays, marked off, and says why |
| `viewer` | Pauline, viewer | totals | one place: totals and the week, no couple anywhere in `#app` |

### Two rooms

Three decisions sit on the root as `data-front`, `data-allowance` and
`data-density`. A room is a preset of the three (`PRESETS`), chosen by `?v=`.

| Room | `front` | `allowance` | `density` |
|---|---|---|---|
| `counter` (default) | `counter` | `shelf` | `regular` |
| `register` | `register` | `line` | `compact` |

- `front` changes what Home leads with and is read in script (`homeHtml`,
  `loadingHome`), because the two fronts are different markup. The counter
  is the question beside the year (SPEC 6 home). The register is a 5/3/4 head
  band, the question, the small card and the count with its line, then Needs
  you as a strip and the sheet (SPEC 7).
- `allowance` is CSS only: `:root[data-allowance="line"] .is-shelf` and
  `:root[data-allowance="shelf"] .is-line` are hidden, so every place that
  draws the 80 carries both the shelf and the line of 80 ticks.
- `density` is CSS only and changes a line's height in the register.

### Address bar

`?state=` (one of the sixteen), `?v=counter|register`, optional `?front=`,
`?allowance=`, `?density=`, `?nav=1` (a strip of lab links to every state),
`?motion=off` (no motion at all, for checks and frames) and `?opening=1`
(play the first-Home-of-the-day opening again; without it the opening plays
once a day). Moving about pushes only `state`, the kept parameters and, when
a plan other than the state's usual one is open, `plan=<id>` such as
`plan=p-22`. Names, addresses and codes never enter the address bar. Inside
the Design Console (`.deck`) nothing is pushed and the decisions are read from
the deck.

### The contract the tools read

```js
window.__elevate = {
  states,      // VC.STATES from lib.js: [key, label] pairs
  controls,    // the three decisions, each { key, label, options: [[value, label, hint]] }
  presets,     // { counter: {front, allowance, density}, register: {…} }
  presetCopy,  // a sentence for each room
  setState(name),  // reset to a state and re-render, no reload, no URL push
  mount(),         // render into #app (resets to home if nothing is set)
};
```

`const root = document.querySelector(".deck") || document.documentElement;`
carries `data-state`, `data-role`, `data-front`, `data-allowance`,
`data-density`. Decision selectors start with the attribute. No
`position: fixed`. The page never scrolls sideways at 390, 768, 1280 or 1440.

### Hooks

Places and movement

| Hook | On | Meaning |
|---|---|---|
| `[data-nav="home|plans|insights|team|account|totals"]` | rail and phone tabs | a place; `aria-current="page"` marks the current one |
| `a[data-nav-home]` | the wordmark | Home, or Totals for a viewer |
| `[data-go="<place>"]` | links in the page | move to a place without a reload |
| `[data-head]` | the heading of every view (`tabindex="-1"`) | where focus lands after a move |
| `[data-lab="<state>"]` | the `?nav=1` strip | lab links, not product |
| `#main` | `<main class="main">` | the skip link's target; `aria-busy` while loading; `inert` while a plan covers the page |
| `[data-live]` | body | everything said aloud (`say()`) |
| `[data-rail-count]` | the rail's Plans line | the number given, updated when a plan is made |

Home

| Hook | Meaning |
|---|---|
| `form[data-form="ask"]`, `#names` | the one field and Give a plan |
| `#ask-closed` | the checkpoint note when giving is unavailable; the field and button point to it with `aria-describedby` and carry `aria-disabled="true"` |
| `[data-numeral]` with `.dg[data-digit]` cells | the count of plans left; each digit rolls on its own when a plan is made |
| `[data-shelf]` with 80 `.seat[data-slot][data-seat="<n>"]` | the shelf, one seat for each plan (`is-started`, `is-given`, `is-failed`, `is-left`, `is-next`); `data-only` while filtered |
| `button[data-shelf-filter="started|waiting"]` | the legend's counts; one press filters the register and fades the other seats, `aria-pressed`, focus kept |
| `[data-line]` with 80 `[data-tick="<n>"]` | the line of 80 ticks (`t-started`, `t-given`, `t-failed`, `t-left`, `t-next`) |
| `[data-year-ruler]` | the plan year, today and the day the 80 renew (`role="img"` with the sentence) |
| `[data-allowance-figure]` | the sentence: "23 of 80 given this year. 57 left." |
| `[data-needs]`, `#needs-h` | Needs you: the payment first when due, then failed plans, at most three |
| `[data-reg]` | the register's first lines on Home, repainted alone by the shelf filter |
| `[data-getting]` | "Getting your plans", shown 400ms into loading |
| `[data-in]` | parts that arrive in the opening, each with its own `--d` delay |

The register

| Hook | Meaning |
|---|---|
| `[data-sheet]` | the register body, repainted alone by find, filters and the season |
| `[data-group="waiting|started|withdrawn"]`, `[data-group-rows]` | groups, who has not started first |
| `li.row[data-row="<id>"]` | a line; `data-open="true"` when its plan is open; `is-pending` then `is-new` when just written |
| `a.line[data-plan-row="<id>"]` | the anchor inside the line; the next step is its sibling |
| `button[data-filter="all|waiting|started|withdrawn"]` | filters, `aria-pressed` |
| `#find` | find a couple, filters as typed, keeps focus; `clear-find` when nothing matches |
| `#season`, `[data-sn-cap]` | the season ahead: a range of four-week windows, its caption; Escape shows every plan again |

Giving

| Hook | Meaning |
|---|---|
| `form[data-form="give"]` | `#names`, `#wedding`, radios `name="how"` (`email`, `code`), `#email` inside `[data-email-field]` |
| `form[data-form="several"]` | `#several` (one couple a line, by hand only), `#several-sum` |
| `[data-stack]`, `[data-preview="email|card"]`, `[data-preview-tab]` | the card and the email, stacked; arrows bring either to the front |
| `[data-live-card]`, `[data-gram]`, `[data-mail-names]`, `[data-names]`, `[data-date]`, `[data-wedding-echo]`, `[data-email-echo]` | what follows the fields as they are typed |
| `[data-give-head]`, `[data-how-hint]`, `[data-prev-cap]` | the heading, the delivery sentence and the preview caption, rewritten in place |
| `[data-receipt]` | the card on the given moment |
| `[data-fly-layer]` | the layer the card flies across when a plan is made |
| `#<field>-error` | the sentence for a bad field, linked by `aria-describedby`; the field gets `aria-invalid="true"` |

The plan's panel

| Hook | Meaning |
|---|---|
| `[data-panel="plan"]`, `#panel-h` | the panel and its heading |
| `[data-scrim]` | the cover behind it where the panel overlays the page |
| `.pp-sec.is-hand` | Fix the address and Hand it over; first for a waiting plan, and first under 768 |
| `form[data-form="address"]` (`#address`), `form[data-form="date"]` (`#date`) | fix the address, add their date |
| `#confirm-h` | heading of the withdraw confirmation |
| `[data-printhost]` | the card laid out for `window.print()` |

Team

| Hook | Meaning |
|---|---|
| `[data-person="<id>"]`, `select[data-role-for="<id>"]` | a person and their role; the last owner's select is disabled and points to `#one-owner` |
| `[data-invitation]` | an invitation not yet accepted |
| `form[data-form="invite"]` | `#invite-email`, radios `name="role"`, `[data-owner-note]` |
| `[data-flash]` | the confirmation after inviting or cancelling an invitation: a checkpoint rule, a green check gone by 1400ms, one sentence that stays |

Actions: every button that does something carries `data-action`, some with
`data-plan` or `data-id`: `give`, `several`, `single`, `send`, `cancel`,
`done`, `give-another`, `copy-link`, `copy-code`, `print`, `resend`,
`fix-address`, `send-address`, `add-date`, `save-date`, `cancel-edit`,
`withdraw`, `confirm-withdraw`, `keep`, `close`, `open-timeline`, `show-all`,
`clear-find`, `ask-more`, `invite`, `cancel-invitation`, `remove-person`,
`confirm-remove`, `keep-person`. A copy button that has just answered reads
"Copied" for a moment (`is-done`).

### Behaviour that is in

- **Validation.** Give, several, invite, address and date: the bad field gets
  `aria-invalid`, its sentence is linked, focus moves to the first bad field,
  the sentences are said in the live region, nothing is made.
- **Place-keeping.** Focus is never left on `<body>`. After a move it is on
  the view's heading; after sending, on the given moment's heading; after
  withdraw it stays in the panel; after Escape or Close it returns to the row
  that opened the panel. Filters, find, the shelf filter and the season keep
  focus.
- **The panel.** Beside the register from 1024px, over the page at 768 (a
  scrim, `inert` behind it, Tab kept inside), the whole page with "All plans"
  on a phone. Sections follow SPEC 6's order by standing. Under 768, Hand it
  over comes before the card and its facts (SPEC 8), so the link and the code
  are in the first screen.
- **Roles.** `VC.can(role, action)` decides what is drawn. A viewer's `#app`
  holds no couple's name, address or code, in text or attributes.
- **Privacy.** Addresses appear only in the give form and inside a plan's
  panel. A started plan shows no code and cannot be withdrawn. Starts are
  days, never hours. Insights name no couple; counts under 3 and rates under
  5 are withheld and said to be, and a split is withheld when either side is.
  The foot of every page says what a couple plans stays theirs.
- **Numbers.** Every count comes from `VC.counts()` and `VC.term()`. Giving
  takes one from the allowance; withdrawing an unstarted plan gives it back.
  The term is `VC.TERM_DAYS` (548) days from the day a couple starts.
- **Unavailable.** The field and Give a plan stay in place with
  `aria-disabled`, so a keyboard meets them and hears why. Enter opens
  nothing and says the note again. Everything already given still works.
- **Cancelled.** No field, no give action, no card, no numeral, no shelf.
  The right zone says how many have started and draws only the started
  seats, with no legend, so nothing reads as plans still to come. The
  register keeps its lines without next steps; the waiting group is titled
  "Not started", with no note, and each line says the day it was given.
- **Loading.** A still trace of the page's objects (field, button, card,
  numeral box, seats, rows), no text blocks and no loop. `#main` is
  `aria-busy`, "Loading your plans" is said once, "Getting your plans" shows
  after 400ms.

### Motion (SPEC 9)

Motion lives under `html.anim`, added only when reduced motion is off and
`?motion=off` is absent. Any key but Tab, a pointer press or a wheel lands
whatever is moving, and navigation never waits on motion.

| Moment | Verdict |
|---|---|
| The opening: the first Home of the day | animate: `[data-in]` parts rise in order, 360ms, the soft curve; once a day |
| Names appear on the card and in the email as typed | restrained: instant |
| The card flies to the given moment and lands | animate: `[data-fly-layer]`, the travel curve |
| The count rolls, digit by digit | animate: 220ms, only the digits that change |
| The seat or tick fills | animate: the tick pings (`scaleY`), 500ms |
| A new line is written into the register | animate: `written`, 360ms |
| The confirmation's check | animate: shown, then gone by 1400ms; the sentence stays |
| The shelf at rest, the year ruler, loading | still |

## Gate corrections in `interaction-check.mjs`

Each sits beside the assertion it changes, with a comment.

1. **Clipped text (this file's former item 2).** The "no silently clipped
   text" loop now skips `.sr` and `.skip`. Text hidden on purpose for screen
   readers is clipped by design. The check already exempted `.sr` from its
   "invisible" test.
2. **The started share by route.** "14 of 19 emailed plans have started" is
   replaced by "insights withhold the started share by route, in words". By
   hand is 4, so the email side would give it away (SPEC 5.11).
3. **The give action's words.** "Make plan" and "Send plan" become "Make
   their plan" and "Send their plan" (SPEC 5.10).
4. **Giving closed.** The field and button pass when `disabled` or
   `aria-disabled="true"` (SPEC 6 unavailable).

A fifth section, `spec`, holds the SPEC 13.2 assertions: the shelf filter,
the season scrub by keyboard, the delivery switch and the stack by arrow key,
the SPEC 4.5 first-screen table (Home at 1440, 1280 and 390; Give, Given,
Plans, the plan panel and Insights at 1440; the plan at 390), no text under a
transform scale and no `position: fixed` in any state in either room at 1440
and 390, the viewer's `#app` holding no couple in either room at either size,
and the unavailable, cancelled, due, loading, first and team states.

## Unfinished, or known to be wrong

1. **The plan under 768 is to SPEC 8, with one gap.** The standing's action
   sits full width under the standing sentence, then Hand it over with each
   copy button full width under its well, then the card and facts. A ready
   plan does not repeat "Copy link" as a standing button, because two
   controls with the same action on one screen would say the same thing
   twice; its Copy link is the first full-width button on the page.
2. **Print has no print styles.** "Print the card" lays the card into
   `[data-printhost]` and calls `window.print()`; the printed page was not
   looked at.
3. **"Open their timeline" is a stub.** It answers that the timeline opens in
   the couple's own plan and is not drawn here.
4. **The phone ask is 48 tall.** SPEC 8 asks for a 44 button beside the
   field; the field and button are both 48 so they line up.
5. **The laptop year zone is held at 480** (1280 to 1439) so the legend stays
   on one line and Needs you's first line is in the first screen at 1280 x
   800. The line of 80 ticks keeps 480 and narrows with its container below
   that.
6. **Not looked at in a frame:** `?allowance=shelf` in the register front,
   `?density=compact` in the counter front, and the long pages below their
   first screen at 1280.
7. **The tablet counter band** (768) keeps its round-1 layout; the craft
   note on it was judged a nit and left.
8. **The register's compact "where it stands" column** can end in an
   ellipsis at 1440 for "By hand, yesterday"; the full words are in the
   line's open plan.

## Assumptions made

- The allowance year runs from the day the venue joined; a plan withdrawn
  before it starts goes back on the shelf (both delegated in `lock.md`).
- For a viewer the shelf draws failed delivery as waiting, so it tells a
  viewer nothing about one couple.
- "Give several at once" is by hand only, one couple a line.
- Cancelling an invitation acts at once and confirms in the page. Removing a
  person asks once, inline. The last owner cannot be changed or removed.
- Cancelled says what stays and promises nothing about plans not yet
  started.
- A first visit does not say "Need more?".

## Sentences that are not settled

"Sent by Signal Studio for Glenmara House" in the email and "Signal Studio
sends it for Glenmara House" in the give form both answer open question 5
(who sends). Nothing on screen promises "three months after the day"; the
term is said as 18 months, or 548 days, from the day a couple starts.

## Checks, as actually run on the final file

All run on 3 December 2026 after the last edit to `master.html`, through the
shared heavy queue.

| Check | Command | Result |
|---|---|---|
| Behaviour gate, full | `node interaction-check.mjs` | exit 0. 448 assertions, 0 failing (floor, privacy, numbers, flows, spec) |
| Measured gate, desk, counter | `audit.mjs --lab=<lab>` | exit 0. 16 states, 144 of 144 pass. Totals all 0 |
| Measured gate, desk, register | `audit.mjs --lab=<lab> --v=register` | exit 0. 144 of 144 pass. Totals all 0 |
| Measured gate, phone, counter | `audit.mjs --lab=<lab> --viewport=390x844` | exit 0. 144 of 144 pass. Totals all 0 |
| Measured gate, phone, register | `audit.mjs --lab=<lab> --viewport=390x844 --v=register` | exit 0. 144 of 144 pass. Totals all 0 |
| Every state loads | a frame loop: 16 states, both rooms, 1440, 1280, 768 and 390 | exit 0. 128 frames, none with a console error, a request off the file system or sideways scroll |

### Round 1 gates, at the four sizes

Run on 3 December 2026 against `c2e744dc` (master, `lib.js`, `fixture.js`
and the lab CSS unchanged since), one at a time through the shared heavy
queue. Each measured run covers all sixteen states. No finding, so no fix and
no gate correction.

| Check | Command | Result |
|---|---|---|
| Measured, 1440 x 900, counter | `audit.mjs --lab=<lab> --json --viewport=1440x900` | exit 0. Totals all 0 |
| Measured, 1440 x 900, register | the same with `--v=register` | exit 0. Totals all 0 |
| Measured, 1280 x 800, counter | `--viewport=1280x800` | exit 0. Totals all 0 |
| Measured, 1280 x 800, register | `--viewport=1280x800 --v=register` | exit 0. Totals all 0 |
| Measured, 768 x 1024, counter | `--viewport=768x1024` | exit 0. Totals all 0 |
| Measured, 768 x 1024, register | `--viewport=768x1024 --v=register` | exit 0. Totals all 0 |
| Measured, 390 x 844, counter | `--viewport=390x844` | exit 0. Totals all 0 |
| Measured, 390 x 844, register | `--viewport=390x844 --v=register` | exit 0. Totals all 0 |
| Behaviour gate, full | `node interaction-check.mjs` | exit 0. 448 assertions, 0 failing |

The audit totals are colours, weights, families, contrast, targets, radii,
motion, ramp and leading. Frames were read back at every size for Home, and
at the sizes that changed for the other states. They are working files and
are not committed.

## Round 2: the Ink master

The founder chose Ink, the recommendation. This round applies the confirmed
critique findings to it (fidelity F1 to F14, craft F1 to F12, utility U1 to
U4, truth T1 to T5, access A1) and brings both gates to green again.

### What changed

- **Frames are settled.** The elevate `shots.mjs` now asks for reduced motion
  and waits at least 600ms (or `shots.settle`) after fonts, so no state frame
  catches the opening half way or loading before it speaks (F1, craft F1,
  U1). That file lives in the shared skills, outside this repository, and is not
  part of this commit.
- **The season ahead** is redrawn: a 110 tall ruler inset by half the thumb,
  the four-week band visible at rest, marks stacked in up to three rows
  where they would touch, month labels dropped where they would meet TODAY
  or RENEWS, and a 26 square thumb. On the phone it scrolls sideways in its
  own row at 720 wide (F5, F7, craft F2, U2). It is fitted again once fonts
  load.
- **The register beside the panel** keeps a four-column line from a 560
  container (1440 with the panel open), and the open line is scrolled into
  view after fonts load. From 1240 with no panel the lines are compact, with
  a short "Email, 12 Apr" under the standing (craft F3, T2).
- **The rail** puts the red dot straight after "Plans", apart from the
  counter; while loading, the counter and the as-of are still fills and the
  dot is not drawn (U4, T5).
- **The year ruler's so-far bar** sits on the baseline (F13, craft F10).
- **Copy rows.** The link breaks only after a slash; the copy buttons are a
  fixed 124 at desk and full width on the phone (F11, craft F7, F6).
- **The plan on the phone** follows SPEC 8: the standing's action full width
  under the standing sentence, then Hand it over, then the card and facts
  (F6).
- **How long it runs / Time left** follow SPEC 5.9: the dashed line then the
  17/24 sentence; "16 months left" as the 38 figure with its words inline
  (F11, craft F11).
- **The wedding date fact** says it sits beside their names and does not
  change how long their plan runs (F9).
- **Given** says "Given · by hand" or "Given · by email", the spec's body for
  each, "Given today", and text actions (F4, T4, craft F9).
- **The plans foot** counts the register honestly: "24 plans in your register
  since 1 March 2027: 23 given, 1 withdrawn and back on the shelf." (T1).
- **Cancelled** draws only started seats and titles the waiting group "Not
  started", each line with its given date (F2, T3).
- **Insights.** The partial week says "Still being counted. Shown when the
  week ends."; day tiles are square across the band with the date at the
  head; the phone shows the three-letter weekday only; started against
  waiting is two rows of squares (F3, F10, craft F6, craft F8).
- **The viewer's left zone** carries this week's seven tiles under its
  sentence, so it is not empty beside the shelf (craft F5).
- **Legends** put a hidden comma between label and count for screen readers
  (A1). **The line** of 80 ticks has a still key under it (U3).
- **Give and Given right zone** centre the stack and its captions from 1024;
  the email's From line spans the head and is never broken (F14, craft F4).

### Recorded deviation (F8)

The started panel shows SHARED WITH YOU, with Mara & Finn's shared timeline,
because the brief's fixture has one couple who chose to share. SPEC 5.9 and
12 did not list it; both are amended in this round to say a venue sees a
timeline only when its couple has chosen to share it.

### SPEC amended in this round

5.1 (the dot after the Plans label; loading fills), 5.4 (the line's key),
5.9 (SHARED WITH YOU), 6 `plans` (the foot sentence) and `viewer` (this
week in the left zone), 8 (three-letter weekdays on phone tiles, square
tiles) and 12 (the shared timeline exception).

### Round 2 gates, at the four sizes

Run on 3 December 2026, one at a time through the shared heavy queue, each
measured run covering all sixteen states. No gate, config or assertion was
changed.

Pass 1 found two failures in the behaviour gate, both from this round's
edits: the time-left figure and its words were flex items, so the panel's
text read "16" and "months left" apart; and the phone plan put the card
before Hand it over, pushing both copy buttons below 844. The figure is now
inline, and Hand it over is ordered before the card as SPEC 8 says. Pass 1's
eight measured runs were all green.

Pass 2, on the final file:

| Check | Command | Result |
|---|---|---|
| Measured, 1440 x 900, counter | `audit.mjs --lab=<lab> --json --viewport=1440x900` | exit 0. Totals all 0 |
| Measured, 1440 x 900, register | the same with `--v=register` | exit 0. Totals all 0 |
| Measured, 1280 x 800, counter | `--viewport=1280x800` | exit 0. Totals all 0 |
| Measured, 1280 x 800, register | `--viewport=1280x800 --v=register` | exit 0. Totals all 0 |
| Measured, 768 x 1024, counter | `--viewport=768x1024` | exit 0. Totals all 0 |
| Measured, 768 x 1024, register | `--viewport=768x1024 --v=register` | exit 0. Totals all 0 |
| Measured, 390 x 844, counter | `--viewport=390x844` | exit 0. Totals all 0 |
| Measured, 390 x 844, register | `--viewport=390x844 --v=register` | exit 0. Totals all 0 |
| Behaviour gate, full | `node interaction-check.mjs` | exit 0. 448 assertions, 0 failing |

Frames were read back for every change at the sizes it touches. They are
working files and are not committed.

## Round 3: the recorded runs

SPEC 13 item 3 asks for a recorded run of the gift and the first-of-day
opening at 1440, watched before round one. Both were recorded with
Playwright's `recordVideo` at 1440 x 900, motion on, in a fresh context so
the opening plays as the first Home of the day without `?opening=1`. The
gift types "Orla & Conor" into Home's field, gives by hand and lands on the
given moment. Stills were cut from each video at 20 to 50ms steps and read
back. The videos are working files and are not committed.

### What the first recording showed, and what changed

- **The card dipped under the cross-fade (SPEC 9.3, "the card does not
  move").** The copy of the give view laid over the page for the cross-fade
  still carried the give view's arrival class, so it replayed its 140ms fade
  in from nothing over an opaque ground. For about 140ms the whole page,
  card included, went dark grey before the given moment showed. The copy now
  drops the arrival class; the card stays solid white from the press to the
  given moment, and only the form and the words change.
- **The flight left the screen (SPEC 9.3, the arc).** From the card's place
  at 1440 the apex (30% of the distance) took the top of the flying copy
  above the shell, where the flight layer clipped it. The arc is now held so
  the copy's top edge turns at least 16px inside the shell. At 1440 that is
  an apex of 180px, inside the spec's 120 to 640. SPEC 9.3 says so.
- **The card's caption arrived alone (SPEC 9.2).** "The next one is plan 24
  of 80." sat outside the card's arriving wrapper, so it showed at full
  strength on an empty page before anything else, then the card rose over
  it. It now travels with the card. SPEC 9.2 says so.

### What the second recording shows

The opening: kickers, then the headline and the 57, the ask, the card and
its caption rising, the started squares filling in order, the given
outlines and Needs you, then the indigo ring closing on plan 24 and one
ripple leaving it; still before 1.4 seconds. The gift: the press, the form
fading while the card holds, the given words, the copy lifting and arcing
inside the shell to square 24, the square taking it, the next ring closing,
57 rolling to 56, then Orla & Conor written into the register. The live
region says "Plan made for Orla & Conor. It is ready to hand over. 56 plans
left this year." and focus is on the headline. No console error, no request
off the file system.

### Round 3 gates, at the four sizes

Run on 3 December 2026 on the final file, one at a time through the shared
heavy queue, each measured run covering all sixteen states. No gate, config
or assertion was changed.

| Check | Command | Result |
|---|---|---|
| Measured, 1440 x 900, counter | `audit.mjs --lab=<lab> --viewport=1440x900` | exit 0. Totals all 0 |
| Measured, 1440 x 900, register | the same with `--v=register` | exit 0. Totals all 0 |
| Measured, 1280 x 800, counter | `--viewport=1280x800` | exit 0. Totals all 0 |
| Measured, 1280 x 800, register | `--viewport=1280x800 --v=register` | exit 0. Totals all 0 |
| Measured, 768 x 1024, counter | `--viewport=768x1024` | exit 0. Totals all 0 |
| Measured, 768 x 1024, register | `--viewport=768x1024 --v=register` | exit 0. Totals all 0 |
| Measured, 390 x 844, counter | `--viewport=390x844` | exit 0. Totals all 0 |
| Measured, 390 x 844, register | `--viewport=390x844 --v=register` | exit 0. Totals all 0 |
| Behaviour gate, full | `node interaction-check.mjs` | exit 0. 448 assertions, 0 failing |

The frames in `shots/` were shot again after these changes (`shots.mjs`, 64
frames: sixteen states at four sizes in the counter room). The Design
Console and the Elevation Log were built from this file and checked
(`verify-console.mjs`, `verify-artifact.mjs` in light, dark and phone); they
are build output, published by the lead, and not committed.
