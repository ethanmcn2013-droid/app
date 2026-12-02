# Venue console master · builder's notes

`master.html`, written 2 December 2026 on the lock in `lock.md`. Invented venue
and couples only. Nothing here is committed, pushed or published.

**Status.** The founder has seen the frames and judged the look "very
underwhelming" and "not world class". The visual register is reopened in a
separate effort. Read this file as the description of a structural and
behavioural base: the states, the data flow, the hooks, the rules it obeys and
the checks it passes. The look described below is not approved and is not
defended here.

## What exists

One file, `master.html` (1,871 lines), over `foundation.css`, `fixture.js` and
`lib.js`. One `<style>`, one inline `<script>` (a single IIFE renderer). The
body is `#app`, a skip link and a polite live region (`[data-live]`).
`lib.js`, `fixture.js`, `foundation.css`, `elevate.config.json`, `lock.md` and
`interaction-check.mjs` were not edited by the builder. **No helper was added
to `lib.js`.**

### Sixteen states

Each is an entry in `SCEN` inside the script: who is looking, which view, and
what differs. `reset(name)` clones the fixture, so every state starts clean.

| State | Who | View | What differs |
|---|---|---|---|
| `home` | Dara, coordinator | home | the counter (or the sheet) and the register's first lines |
| `give` | Dara | give | the form with the fixture's draft, email chosen |
| `noemail` | Dara | give | email is not set up, so every plan is handed over |
| `given` | Dara | given | the moment after a plan is made, by hand |
| `plans` | Dara | plans | the whole register, filters, find |
| `plan` | Dara | plans | a waiting plan open in the panel (`F.openPlanId`) |
| `started` | Dara | plans | a started plan open in the panel (`F.startedPlanId`) |
| `insights` | Dara | insights | use across all couples, with small numbers withheld |
| `team` | Róisín, owner | team | people, roles, one open invitation, the invite form |
| `account` | Róisín | account | standing, the allowance, more plans, who manages |
| `first` | Róisín | home | nothing given yet: 80 ready, how it goes, an empty register |
| `loading` | Dara | home | skeleton, `aria-busy`, "Loading your plans" said once |
| `due` | Róisín | home | payment due: amber notice, giving continues |
| `cancelled` | Róisín | home | giving closed, started plans kept, no next steps |
| `unavailable` | Dara | home | plans cannot be made right now: the ask is disabled |
| `viewer` | Pauline, viewer | totals | one place, totals and insights, no couple |

### Two rooms

Three decisions sit on the root as `data-front`, `data-allowance` and
`data-density`. A room is a preset of the three (`PRESETS`), chosen by `?v=`.

| Room | `front` | `allowance` | `density` |
|---|---|---|---|
| `counter` (default) | `counter` | `shelf` | `regular` |
| `register` | `register` | `line` | `compact` |

- `front` changes what Home leads with and is read in script (`homeHtml`,
  `loadingHtml`), because the two fronts are different markup.
- `allowance` is CSS only: selectors start with `[data-allowance="…"]` and show
  the shelf of 80 marks or the rule.
- `density` is CSS only and changes a line's height from 1240px up, where a
  line is one row of columns. Below that every line is two stacked rows and
  density has no effect.

### Address bar

`?state=` (one of the sixteen), `?v=counter|register`, optional `?front=`,
`?allowance=`, `?density=`, `?nav=1` (a strip of lab links to every state).
Moving about pushes only `state`, the kept decisions and, when a plan other
than the state's usual one is open, `plan=<id>` such as `plan=p-22`. Names,
addresses and codes never enter the address bar. Inside the Design Console
(`.deck`) nothing is pushed and the decisions are read from the deck.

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
`position: fixed`. The page never scrolls: `.main` and `.panel` scroll inside
the shell.

### Hooks

Places and movement

| Hook | On | Meaning |
|---|---|---|
| `[data-nav="home|plans|insights|team|account|totals"]` | sidebar and phone tabs | a place; `aria-current="page"` marks the current one |
| `[data-go="<place>"]` | links in the page | move to a place without a reload |
| `[data-head]` | the heading of every view (`tabindex="-1"`) | where focus lands after a move |
| `[data-lab="<state>"]` | the `?nav=1` strip | lab links, not product |
| `#main` | `<main class="main">` | the skip link's target; `aria-busy` while loading; `inert` while a plan covers the page |
| `[data-live]` | body | everything said aloud (`say()`) |

The register

| Hook | On | Meaning |
|---|---|---|
| `[data-sheet]` | the register body | repainted alone by find and filters |
| `[data-group="waiting|started|withdrawn"]` | group `<section>` | who has not started sits first |
| `[data-group-rows]` | the group's `<ul>` | |
| `li.row[data-row="<id>"]` | a line | also `data-new="true"` (just written), `data-open="true"`, `data-withdrawn` |
| `a.line[data-plan-row="<id>"]` | the anchor inside the line | opens the plan; the next step is its sibling, not its child |
| `button[data-filter="all|waiting|started|withdrawn"]` | filters | `aria-pressed` |
| `#find` | find a couple | filters by name as typed, keeps focus |
| `[data-empty]` on the sheet's message | nothing matches | with `clear-find` |

The allowance

| Hook | Meaning |
|---|---|
| `[data-allowance-figure]` | the sentence: "23 of 80 given this year. 57 left." |
| `[data-shelf]` with 80 `[data-slot]` | one mark for each plan (`slot--started`, `--waiting`, `--failed`, `--left`) |

Giving

| Hook | Meaning |
|---|---|
| `form[data-form="ask"]` | the one field on Home, `#names` |
| `form[data-form="give"]` | `#names`, `#wedding`, radios `name="how"` (`email`, `hand`), `#email` inside `[data-email-field]` |
| `form[data-form="several"]` | `#several` (one couple a line, up to 25, by hand only), `#several-sum` |
| `[data-preview="email|card"]`, `[data-preview-tab]` | what they receive, switched in place |
| `[data-names]`, `[data-date]`, `[data-wedding-echo]`, `[data-email-echo]` | text that follows the fields as they are typed |
| `#<field>-error` | the sentence for a bad field, linked by `aria-describedby`; the field gets `aria-invalid="true"` |

The plan's panel

| Hook | Meaning |
|---|---|
| `[data-panel="plan"]`, `#panel-h` | the panel and its heading |
| `[data-scrim]` | the cover behind it where the panel overlays the page |
| `form[data-form="address"]` (`#address`), `form[data-form="date"]` (`#date`) | fix the address, add their date |
| `#confirm-h` | heading of the withdraw confirmation |
| `[data-printhost]` | the card laid out for `window.print()` |

Team

| Hook | Meaning |
|---|---|
| `[data-person="<id>"]`, `select[data-role-for="<id>"]` | a person and their role |
| `[data-invitation]` | an invitation not yet accepted |
| `form[data-form="invite"]` | `#invite-email`, radios `name="role"`, `[data-owner-note]` |

Actions: every button that does something carries `data-action`, some with
`data-plan` or `data-id`.
`give`, `several`, `single`, `send`, `cancel`, `done`, `give-another`,
`copy-link`, `copy-code`, `print`, `resend`, `fix-address`, `send-address`,
`add-date`, `save-date`, `cancel-edit`, `withdraw`, `confirm-withdraw`, `keep`,
`close`, `open-timeline`, `show-all`, `clear-find`, `ask-more`, `invite`,
`cancel-invitation`, `remove-person`, `confirm-remove`, `keep-person`.
A button that has just answered carries `data-done="true|false|bad"` for a
moment ("Copied").

### Behaviour that is in

- **Validation.** Give, several, invite, address and date: the bad field gets
  `aria-invalid`, its sentence is linked, focus moves to the first bad field,
  the sentences are said in the live region, nothing is made and the state
  does not change.
- **Place-keeping.** Focus is never left on `<body>`. After a move it is on
  the view's heading; after sending, on the given moment's heading; after
  withdraw it stays in the panel; after Escape or Close it returns to the row
  that opened the panel. Filters and find keep focus. Both panes keep their
  scroll through a re-render, and a plan opened from a deep link is scrolled
  into view.
- **The panel.** Beside the register from 1024px, over the page (with a scrim,
  `inert` behind it and Tab kept inside) at 768, the whole page with "All
  plans" on a phone. Escape steps back: confirmation, then edit, then close.
- **Roles.** `VC.can(role, action)` decides what is drawn. A viewer's `#app`
  holds no couple's name, address or code, in text or attributes.
- **Privacy.** Addresses appear only in the give form and inside a plan's
  panel. A started plan shows no code and cannot be withdrawn. Starts are
  days, never hours. Insights name no couple; rates under 5 and counts under 3
  are replaced by words.
- **Numbers.** Every count comes from `VC.counts()` and `VC.term()`. Giving
  takes one from the allowance; withdrawing an unstarted plan gives it back.
- **Motion.** Two keyframes only: `settle` (the card landing on the given
  moment) and `written` (a new line appearing with an indigo tint). Both use
  the `--m-*` tokens, and `foundation.css` turns them off for reduced motion.

### Layout constants added (`--x-`)

| Constant | Value | Used for |
|---|---|---|
| `--x-gut` | 32px | page gutter at desk sizes |
| `--x-measure` | 1160px | the counter's measure (the one narrow exception) |
| `--x-row` | 60px | a regular line in the register |
| `--x-next` | 136px | the next-step column |
| `--x-panel` | 440px | the plan's panel |
| `--x-control` | 44px | fields and buttons |
| `--x-control-xl` | 56px | the counter's field and button |
| `--x-card-ratio` | 105 / 148 | the card (A6) |
| `--x-lead-display` | 1.1 | leading of the 40px display line |
| `--x-track` | 0.08em | tracking of small capitals |
| `--x-hang` | 12px | the hanging mark at the start of a line |

### The words for where a plan stands

"Not delivered", "Sent, not started", "Ready to hand over", "Started 4 Mar",
"Withdrawn 26 Mar". Given: "By email, 6 Apr", "By hand, 13 Apr". Runs until:
"2 Sep 2028 · 16 months left" once started, "18 months from their start"
before, "Back on the shelf" when withdrawn.

### What came from each direction

- **From A, Register:** the continuous ruled sheet, its columns, grouping with
  who has not started first, state said in words before fill or hue.
- **From B, Compliments:** the question "Who is it for?", the card, the email
  preview that follows the fields, the email-or-hand choice, and the 1160px
  measure inside the counter only.
- **From C, Season:** only the order among waiting plans (failed delivery
  first, then soonest wedding).

### Moments, and whether they move

| Moment | Verdict |
|---|---|
| Names appear on the card and in the email as they are typed | restrained: instant, no animation |
| The card lands on the given moment | animate: `settle`, 0.32s, the soft curve |
| The new line is written into the register | animate: `written`, a fade and an indigo tint |
| The shelf of 80 | restrained: static |
| "Copied" on a copy button | restrained: a word swap, no motion |

## Unfinished, or known to be wrong

1. **The look is not approved.** See Status. Nothing visual should be treated
   as locked beyond `lock.md`'s mechanical lock.
2. **`interaction-check.mjs` fails "no silently clipped text"** wherever the
   page has a visually hidden label (`label.sr`, and `p.sr` in `loading`). The
   check exempts `.sr` in its "invisible" test but not in this one. The
   builder judged the assertion wrong about the design and left the design
   alone. One line fixes the gate, inside that loop:
   `if (el.closest(".sr, .skip")) continue;`
3. **`@media print`** exists for "Print the card". The file contract allowed
   only single `min-width` or `max-width` queries. The measured gate does not
   object. Decide whether print stays.
4. **"Open their timeline" is a stub.** The button answers "Not drawn in this
   master" and says so in the live region.
5. **The loading skeleton uses inline `style` widths**, and its control widths
   (137px, 109px, 410px) are hand-matched to the real controls.
6. **On a phone a line has no next-step link.** "Fix the address", "Send
   again" and "Copy link" are reached by opening the line. Deliberate, not
   tested with anyone.
7. **Compact density does nothing below 1240px.**
8. **Frames are slightly stale for `loading`.** `shots/` was last written
   before three small skeleton edits (button widths, the wider line, the phone
   overflow fix). Every other frame matches the final file. Frames were not
   re-shot, on instruction.
9. **Not looked at in a frame:** the register room's `account`, `viewer`,
   `noemail` and `team` (same pages as the counter room, which were looked
   at); `?allowance=shelf` in the register front; `?density=compact` in the
   counter front; full-height phone views of the long pages after the last
   fixes. Eighteen behaviours were driven at 1440 and 390 and checked by
   state, focus, live message and address bar; their screenshots were not
   reviewed.
10. **Print was not exercised** beyond the call to `window.print()`.

## Assumptions made

- The allowance year runs from the day the venue joined; a plan withdrawn
  before it starts goes back on the shelf (both delegated in `lock.md`).
- The shelf draws sent and ready plans alike as "given, not started". For a
  viewer the failed delivery is drawn as waiting, so the shelf tells a viewer
  nothing about one couple.
- "Give several at once" is by hand only, up to 25, one couple a line.
- Opening a line from Home or from the given moment moves to Plans with the
  panel open.
- Withdraw sits in its own "Take it back" section under the record of what
  happened, and asks once. Started plans have no withdraw control; a sentence
  says why.
- "Send to this address" is ink (`.btn--solid`), so indigo stays the one
  action of the page.
- Cancelling an invitation acts at once. Removing a person asks once, inline.
- Cancelled hides the allowance on Home (Account still shows it) and removes
  next steps from waiting lines. The wording promises nothing about plans not
  yet started.
- A first visit does not say "Need more?".
- Clicking "Give a plan" on Home with no names opens the form with focus in
  the names field, without an error.

## Two sentences that are not true yet

Carried from `lock.md`, both still on screen: "their plan runs until three
months after the day" (ADR-009 section 5), and "Sent by Signal Studio for
Glenmara House" (open question 5).

## Checks, as actually run on the final file

All run on 2 December 2026 after the last edit to `master.html`.

| Check | Command | Result |
|---|---|---|
| Every state loads | a load loop: 16 states, both rooms, 390, 768, 1280 and 1440 | 128 loads, 0 with a console error, a page error or sideways scroll (document, `.main`, `.panel`) |
| Measured gate, desk | `audit.mjs --lab=<lab>` | exit 0. 16 states, 9 checks each, 144 of 144 pass. Totals: colours 0, weights 0, families 0, contrast 0, targets 0, radii 0, motion 0, ramp 0, leading 0 |
| Measured gate, phone | `audit.mjs --lab=<lab> --viewport=390x844` | exit 0. 144 of 144 pass, same totals |
| Behaviour gate, full | `node interaction-check.mjs` | **exit 1. 402 assertions, 384 pass, 18 fail** |

The 18 failures are one assertion, "no silently clipped text", at 390x844 and
1440x900 in nine states: `home`, `plans`, `plan`, `started`, `first`, `due`,
`unavailable` (one `label.sr` each), `team` (four `label.sr`) and `loading`
(`p.sr`). Cause and the one-line gate fix are item 2 above. Every other
assertion in floor, privacy, numbers and flows passes.

The shooter last ran before the final three skeleton edits: 64 frames for the
counter room and 64 for the register room, exit 0 each.
