# Elevation brief · venue-console · 2026-12

Written from Ethan's build brief of 2 December 2026 ("Venue console v1").
Door: **explore**, then **full** from the pick. The founder picked a hybrid of
A · Register and B · Compliments on 2 December 2026; the lock is `lock.md`,
and where this brief and the lock differ, the lock is later and wins. The
passages marked "at the lock" below were added then.

## Target

The venue side of the Signal Studio app: a signed-in place where a wedding
venue's staff give a private plan to each couple they book, then see and
manage those plans. No venue screen exists today; codes are minted by hand.
The single job: a coordinator gives a couple their plan, and can always see
that every couple is accounted for.

## Audience

A wedding coordinator at a venue who has never used project software, visits
perhaps once or twice a week after a booking meeting, and must give a couple
their plan unaided in under a minute.

## Fixture

Invented, and stated as invented wherever it could be mistaken for real. The
App repo is public: no real venue, couple, address or code appears anywhere.

- Venue: **Glenmara House** (the invented venue the App's own tests and labs
  already use). Standing: active.
- Staff: Róisín Kehoe (owner), Dara Flynn (coordinator), Pauline Hayes
  (viewer), one invitation waiting.
- Eleven plans across every state: started, sent, not delivered, ready to
  hand over, withdrawn. One couple has chosen to share their timeline.
- Pinned clock: **Wednesday 14 April 2027, 10:40**.
- Source: `data.js` in this lab. Addresses use `example.com`; codes are
  shaped like real ones and are fixtures, never minted.
- **At the lock:** the master renders `fixture.js`, the same invented venue
  six weeks in: twenty-four plans (sixteen started, seven waiting, one
  withdrawn), a second owner, an allowance of 80 a year, and use across all
  couples together. `data.js` stays frozen with the explore frames. Every
  count comes from `lib.js`, so none is typed twice.

## States

Ten, folded from the build brief's state list. Every direction resolves all
ten at all four sizes.

| State | What it shows | What is folded into it |
|---|---|---|
| `home` | The resting console with plans in every state, standing and usage | |
| `give` | Giving one plan, sent by email | The batch entry point (built in full after the pick) |
| `given` | A plan just made as a code and link to copy or print | "Copy the link" |
| `plan` | One plan open: sent, resend cooling down, withdraw, what the venue can and cannot see | "Code already used": a started plan cannot be withdrawn |
| `first` | The owner's first arrival | Empty: the first-run surface is the empty surface |
| `loading` | Honest skeleton of `home` | |
| `due` | Payment due | Cancelled: same slot, different words, noted in the direction |
| `unavailable` | New plans cannot be made right now | Email not configured: same slot, code and link still work |
| `viewer` | A viewer's console: totals only | Wrong role, small-number privacy, reporting incomplete |
| `team` | Staff, roles, an invitation, the activity record | Audit trail, HQ support view |

390px is not a state: every state is shot at 390 × 844.

**At the lock: sixteen states for the master**, the ten above unfolded and
the founder's additions drawn in full.

| State | What it shows |
|---|---|
| `home` | The counter, the allowance, who is waiting, who started lately, one line of insight |
| `give` | Giving one plan by email, with what the couple receives beside it |
| `noemail` | The same, where email is not set up: hand over still works |
| `given` | A plan just made to hand over: link, code, card, and the new line in the register |
| `plans` | The register: a line for every plan, with search and filters |
| `plan` | One plan open, not started: send again cooling down, withdraw |
| `started` | One plan open, started: how long it has left, the shared timeline, the used code |
| `insights` | Use across all couples together, with small numbers withheld and reporting incomplete |
| `team` | People, roles, an invitation, inviting another owner, the activity record |
| `account` | Standing, the 80 a year, more plans, who can manage |
| `first` | The owner's first visit |
| `loading` | An honest skeleton of Home |
| `due` | Payment due |
| `cancelled` | The subscription has ended |
| `unavailable` | New plans cannot be made right now |
| `viewer` | A viewer: totals only, no couple |

## Register and materials

**Ink, locked by the founder on 3 December 2026** (`lock.md`, quote 14). The
decks' lock (ink, indigo, white and indigo on ink) with the design system's
neutrals and three status colours; Geist and Geist Mono at 400 and 600; the
radii, durations, curves and type sizes in `elevate.config.json`. The roles
and the argument are in `visual/SPEC.md` section 2. The venue console is dark
throughout; the rest of the App stays light.

Before the lock this section read: the App's v3 token layer (`src/ds/v3.css`,
24 September 2026), light theme, copied into `foundation.css`, with dark
theme out of scope until the lock. That is the register of the first build,
kept as its record.

## The gate

9.5, unanimous, seven standard seats. The loop opens once the master is on
the lock and both gates are green.

## Decided: inherit, do not re-explore

- The interface says **plan**. "Code" appears only where a couple types one.
- Roles: owner, coordinator, viewer. A venue always keeps one owner.
- Plan states: ready, sent, send failed, redeemed (with date), withdrawn. The
  words on screen are each direction's to choose.
- A redeemed plan cannot be withdrawn by the venue.
- Venue membership never grants project membership.
- The privacy boundary below.

**At the lock, also decided** (`lock.md` has the argument for each):

- The direction is a hybrid of Register and Compliments. Giving a plan is
  the counter: one question, one field, and beside it the card and the email
  the couple will receive, filled in as the names are typed. Keeping plans is
  the register: one ruled sheet, a line for every plan, who has not started
  above who has, state said in words first.
- The App's shell: the ink sidebar at 1024px and wider, with Home, Plans,
  Insights, Team and Account. Below that, an ink top bar and a row of the
  same five places. No bottom tab bar, no drawer.
- A plan opens beside the register as a panel carrying the couple's card, and
  as the whole page on a phone.
- The allowance is on screen: 80 plans a year, given and left, drawn as a
  shelf of 80 small squares (or, in the second room, a sentence and a rule).
  There is a route to more plans and no price anywhere.
- Each started plan says how long it runs, as "at least", from the day the
  couple started and the date the venue entered. Nothing finer.
- Insights describe all the venue's couples together. A day counts when
  three or more couples used their plans. A count under 3 and a rate out of
  fewer than 5 are withheld and said to be withheld, in words.
- An owner can invite a coordinator, a viewer or another owner. A venue
  always keeps one owner.
- A viewer has one place, Totals, and sees no couple.
- Hue roles: withdrawn as rules on 2 December 2026 and set again by Ink on
  3 December 2026. Indigo has one meaning, the plan being given, and each
  status colour has one job, always beside words (`visual/SPEC.md` 2.3, 2.4).
- Two rooms from three named decisions: `front` (counter or register),
  `allowance` (shelf or line), `density` (regular or compact). The panel
  grades the Counter room. The Register room must hold the same floor.

## Protected: elevate with a scalpel, never re-imagine

Nothing. This is greenfield.

## Drive

How to operate the master, `master.html`, which is a working prototype on
invented data. Nothing persists across a reload, and nothing is sent anywhere.

- Open `master.html?state=<name>`. The sixteen states are listed above.
  `?v=register` opens the second room. `?nav=1` adds a small state switcher
  for a person reviewing by hand.
- The five places in the sidebar (or the row under the top bar on small
  screens) are real links that change state without a reload.
- **Giving a plan, the primary gesture.** On Home, type two names into the
  field: the card beside it fills in as you type. Enter, or "Give a plan",
  opens the form with the names carried. Choose how it reaches them: "Email
  it to them" asks for an address and shows the email they will get; "Hand it
  over yourself" shows the card and makes a link and a code. "Send plan" or
  "Make plan" lands on the given moment, with the new line at the head of the
  register and one fewer plan left. Bad or missing input makes nothing, marks
  the field, explains in words and moves focus to it.
- **The register.** On Plans, "Find a couple" narrows the sheet as you type,
  and the four filters combine with it. A line opens with a click or with
  Enter; Escape closes the panel and returns focus to the line.
- **One plan.** In the panel: Copy link and Copy code answer "Copied". Send
  again is closed while the hour's cooldown runs and says how long is left.
  Withdraw asks first, inside the panel, and says it cannot be undone. A plan
  that has started cannot be withdrawn and says why.
- **Team.** As the owner: invite someone with a role, change a role, cancel
  an invitation. With one owner left, that owner's role cannot be changed.
- Everything is operable by keyboard alone. The first Tab reaches a skip
  link. One polite live region announces each action in a sentence.
- Decisions the panel should argue with if it disagrees, but not report as
  oversights: there is no price anywhere, including for extra plans; a
  couple's start is a day and never an hour; the daily picture
  shows no numbers; the email's sender line and the "three months after the
  day" sentence are worded as recommended, not as decided (`lock.md`).

## Open: closed at the lock

These were the questions the three directions answered. The lock answers
them; they are kept as the record of what was explored.

- What the front door is: the record of plans, the act of giving, or the
  venue's calendar.
- How giving a plan feels and how little it asks.
- How plan states read at a glance without a legend.
- Where standing, usage, staff and the activity record live.
- The chrome: the console is not a couple's project and should not look like
  one, but it lives in the same signed-in app.

## What binds

- **Privacy boundary** (build brief, consistent with approved Phase A). A
  venue may see what it entered (label, date, the address it typed), each
  plan's state and redemption date, totals under the suppression rules
  (behaviour withheld under 3 couples, rates under 5), and a couple's shared
  timeline only if the couple chooses to share it. Never: tasks, notes,
  guests, budgets, files, chat, collaborators, the redeeming account's
  address, last-active times, per-couple activity or rankings.
- **Never show a cap the terms do not state.** The allowance appears only
  when it is a number. **At the lock:** the founder stated it, 80 plans a
  year with more available at a reduced rate, so the master's fixture carries
  80. A venue whose record carries no number still sees none.
- **Voice**: `studio/BRAND.md`. Plain, active, sentence case, no exclamation
  marks, no em dashes.
- **Tokens**: Ink's lock in `elevate.config.json` only; additive proposals
  are named, never silently added.
- **URL and naming contract**: `docs/SUITE_URL_AND_NAMING_CONTRACT.md`. No
  retired route names in copy.
- **First contact**: a surface that needs explaining is not done.
- No GDPR compliance claims anywhere in copy.

## What is out of scope

Native apps, venue self-sign-up, marketing pages, live payments, real email,
the reporting engine, couple-side redesign, schools UI, a dark theme for the
rest of the App, and price
and VAT copy (a founder question, including the price of extra plans). The
allowance was a founder question and was answered at the lock.

## Delivery

Branch `design/venue-console-directions` · lab
`docs/design/labs/venue-console-2026-12/` · comparison surface published as
"Venue console · three directions". At the pick: the lock document here, the
build on `feat/venue-console`, and the matching Studio records.
