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

The App's v3 token layer (`src/ds/v3.css`, 24 September 2026), light theme,
values copied unedited into `foundation.css`. Geist 400 and 600, Geist Mono
400. One accent, indigo `#4f46e5`. Status by ink density and fill before hue;
the v3 danger, warning and success tones are available for the states that
are genuinely those things. Any new token is additive and declared in the
direction that proposes it. Dark theme is out of scope until the lock.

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

## Protected: elevate with a scalpel, never re-imagine

Nothing. This is greenfield.

## Open: the actual exploration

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
- **Tokens**: v3 only; additive proposals are named, never silently added.
- **URL and naming contract**: `docs/SUITE_URL_AND_NAMING_CONTRACT.md`. No
  retired route names in copy.
- **First contact**: a surface that needs explaining is not done.
- No GDPR compliance claims anywhere in copy.

## What is out of scope

Native apps, venue self-sign-up, marketing pages, live payments, real email,
the reporting engine, couple-side redesign, schools UI, dark theme, and price
and VAT copy (a founder question, including the price of extra plans). The
allowance was a founder question and was answered at the lock.

## Delivery

Branch `design/venue-console-directions` · lab
`docs/design/labs/venue-console-2026-12/` · comparison surface published as
"Venue console · three directions". At the pick: the lock document here, the
build on `feat/venue-console`, and the matching Studio records.
