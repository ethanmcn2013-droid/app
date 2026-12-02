# Venue console · directions · 2026-12

Design exploration only. Branch `design/venue-console-directions`, no deploy.
There is no "before": no venue screen exists. Artboards: `direction-a.html` ·
`direction-b.html` · `direction-c.html`. Every direction is built over the one
invented fixture (`data.js`), in the App's own type and v3 tokens
(`foundation.css`), with all ten brief-listed states resolved at four sizes.

- Frames: `shots/<a|b|c>-<state>--<WxH>.png`, 120 in all, from `node shoot.mjs`.
  The shoot fails on a console error, a page error or sideways scroll. The last
  full run exited 0.
- Comparison surface: `compare/index.html`, built by `node build-compare.mjs`
  and checked by `node check-compare.mjs`. Published privately as
  "Venue console · three directions":
  https://claude.ai/artifact/PGgG3mFwZoji55e87cUFGZ
- Each direction's full notes: `notes-a.md`, `notes-b.md`, `notes-c.md`. This
  file is the summary a pick is made from; the notes hold the token tables,
  the delight verdicts, the plan-state words and every assumption.

**The pick was made on 2 December 2026: a hybrid of A · Register and
B · Compliments.** C · Season was not chosen. The lock, with the founder's
words, is `lock.md`. Everything below is the record the pick was made from
and is not edited after it. So point 5 under "For the founder's eye" (no
allowance anywhere) describes the three artboards and not the master: the
founder has since set the allowance at 80 plans a year.

---

## The brief all directions answer

A wedding coordinator who has never used project software, visiting once or
twice a week after a booking meeting, gives a couple their plan unaided in
under a minute, and can always see that every couple is accounted for. No
direction may drop a job in the table below. What differs is where each job
lives, and what the front door is.

| Job | A · Register | B · Compliments | C · Season |
|---|---|---|---|
| The front door | The record of plans | The act of giving | The venue's calendar |
| Give one plan | A field at the head of the sheet that opens in place | One question on home, then the form on the left and what the couple receives on the right | "Add a wedding": who and when before how, with the date marked on the ribbon as it is typed |
| Give several at once | A link inside the give form | A link under the field | A switch at the top of the form |
| See every plan | The sheet itself: not started yet, started, withdrawn | Two short lists on home, and an "All plans" page that is not drawn yet | The months, a "Waiting on" line above them and a "No date yet" tray |
| One plan | Opens in place on its line | Its own page, with the couple's card beside it | Its own page |
| Standing and usage | A strip in the page head | A "Plans given" column on home and one notice slot under the bar | The page head, beside the action |
| Team and the activity record | Team, in the sidebar | Team, in the bar; the record is the owner's alone | Team, with the record beside the people it names |
| A viewer | A page named Totals, two places only | One place, Totals | Season as totals, with weddings per month |
| Chrome | The App's ink sidebar, slimmed to three places | One light bar, no sidebar, a centred column | One light bar and a year ribbon; bottom tabs on a phone |

---

## A · Register

**Thesis.** The console is a record. A coordinator trusts it because every
couple is accounted for on one continuous white sheet of ruled lines, with
nothing behind a tab or inside a card. Who has not started sits above who has.
Giving a plan is writing the next line in the book: a field at the head of the
sheet that opens in place. A plan opens in place too. State is said in words
first, then in fill, and in hue only twice. Indigo is spent once per view.

**What it deliberately sacrifices.**
- Warmth. This is a ledger, and a plan is a gift. A venue that wants to feel
  generous will find it correct and a little cool.
- A sense of occasion at the moment of giving. The form is a line with four
  fields, not a card with the couple's names set large.
- Any picture of the couple's side. The console never shows what they will see.
- On a phone the next-step column is gone: send again, copy link and withdraw
  are reached only by opening a plan.

**Where it breaks a standing decision.** None. It keeps the App's ink sidebar.
Three narrow readings to confirm: a viewer is not offered Team; the activity
record shows a couple starting by its day and never its hour; payment due does
not pause giving.

**Proposed token changes (additive, named).** No new colour, radius, shadow or
easing. Layout constants (`--x-row`, `--x-pad`, `--x-gap`, `--x-cols`), the
App's type sizes given names, and the App's own dark sidebar values named as
`--x-spine-*` because `foundation.css` carries only the light theme. Proposal:
move those into the shared foundation. Full table in `notes-a.md`.

**Candidate delight moments.** The line being written (animate: the new row
opens and holds a tint for two seconds). A plan opening in place (animate).
"Copied" on the copy buttons (animate, minimal). The mark filling when a couple
starts, the first-run empty book and loading are restrained.

---

## B · Compliments

**Thesis.** The plan is a present with the venue's name on it, and the console
is the counter where it is handed over. The front door is the act of giving:
one question, "Who is it for?", one field, and beside it the real thing the
couple will receive. As the coordinator types, the names appear on the card and
in the email, so nothing is sent that has not been seen. The counter is sunken
ground and whatever is being given sits on it as a white object. Work is on the
left; what the couple receives is on the right.

**What it deliberately sacrifices.**
- Density. Home shows ten plans in two short lists. A venue with sixty needs
  the full searchable record, a second page that is not drawn.
- Glanceable state on arrival. The first thing seen is the question. The plan
  that was not delivered is a red third row, not a banner.
- Bulk work. Giving several at once is a link under the field.
- Navigation headroom. Four places fit a bar. A fifth or sixth would not.
- Sortable columns. The lists are sentences with a small mark, not a table.

**Where it breaks a standing decision.**
1. The v3 app shell. No ink sidebar and no 48px top bar. Argument: a sidebar
   says "an application with places to go", and a coordinator has one thing to
   do here.
2. The full-width page column (12 October 2026). Pages sit on one centred
   1160px measure. Argument: the counter is a two-sided object and stops
   reading as one when its sides drift apart on a wide screen.
3. Bar height: 64px against the App's 48px.

**Proposed token changes (additive, named).** `--x-card-ratio` (A6 portrait),
`--x-measure`, `--x-gutter`, `--x-lead-display`, `--x-display`, `--x-bar-h`,
`--x-control-xl`. No new colour, radius, shadow or easing. Table in
`notes-b.md`.

**Candidate delight moments.** The card arriving on "Ready to hand over"
(animate: one short settle onto the stack, not built in the lab). The names
appearing on the card as they are typed, the card printing at its true size and
the second sheet behind the card are restrained: the delight is that they are
true.

---

## C · Season

**Thesis.** A venue thinks in dates, so the console is its diary. The front
door is the months ahead from today, each wedding on its day, each one carrying
the state of its plan. A coordinator does not look up a couple in a list. They
look at August and see that August is fine. Time is the layout: the ribbon and
the planner are the same months from two distances. Weight means still open: a
couple who has not started is in full ink and one who has recedes. Indigo means
now, never a status.

**What it deliberately sacrifices.**
- Undated plans are second class. They wait in a "No date yet" tray. A venue
  that rarely enters dates would find most of its plans there.
- The first run is nearly empty: twelve blank months.
- "What needs me today" is less direct. The "Waiting on" line repairs it, at
  the cost that every open couple appears twice on the page.
- Density. Eleven plans leave a third of the cells empty; eighty weddings need
  a tighter month that is not designed here.
- No search and no sort. Past weddings are out of sight.

**Where it breaks a standing decision.** None of the brief's decided items
outright. To weigh: no sidebar; a bottom tab bar on phones, which would be the
App's first; the action is "Add a wedding", so "plan" becomes the word on the
line beneath; and a viewer sees a count of weddings per month, which may be
more than "totals only" intends. That last point is a privacy reading for the
founder, not a design preference: see "For the founder's eye" below.

**Proposed token changes (additive, named).** Layout only: `--x-gutter`,
`--x-ribbon-h`, `--x-phone-input`. Table in `notes-c.md`.

**Candidate delight moments.** A new wedding landing on the ribbon (animate).
The hollow tick following the date as it is typed (animate). A row leaving the
tray for its month when a date is added (animate). A month settling, the today
line and the resend countdown are restrained.

---

## For the founder's eye, in every direction

1. **One sentence is not true yet.** All three tell the coordinator that adding
   the wedding date makes the couple's plan last until three months after the
   day. Today that holds only when the couple enters the date: a plan's length
   is fixed at 548 days when it is made. Making it true from the venue's side is
   the paired protocol change in ADR-009 section 5. Without it the sentence
   comes out of whichever direction is picked.
2. **Payment due does not pause giving** in any direction. Cancelled does. What
   happens to plans not yet started when a venue cancels is undecided, and each
   direction's cancelled wording avoids promising either way.
3. **A couple's start is shown by its day, never its hour**, including in the
   activity record, although the fixture event carries a time.
4. **Season's viewer sees weddings per month.** The frame shows a count per
   month and no plan state, with ribbon ticks spaced evenly so no date can be
   read. These are the venue's own bookings and nothing a couple did, but most
   months hold one wedding, so it is a finer picture than "totals only" strictly
   needs. If C is picked, confirm a viewer may see it.
5. **No price, allowance or cap appears anywhere.** The fixture carries no
   allowance and none is implied.

---

## Zones, for reactions

Numbered so a reply in chat can name one without describing it:

| # | Zone | What is in it |
|---|---|---|
| 1 | Chrome and navigation | The frame around everything, and how you move |
| 2 | Giving a plan | The form, its words, and the just-given moment |
| 3 | The plans at rest | How eleven couples read at a glance |
| 4 | One plan | Send again, withdraw, and what the venue can see |
| 5 | Standing and usage | Subscription, this month, in total |
| 6 | Team and record | Staff, roles, the invitation, the activity record |
| 7 | Type and colour | Scale, weight, where indigo and red are spent |
| 8 | Motion | Described in the notes, not yet built |

The comparison surface carries a keep / drop / note control per zone per
direction, a pick, and a copyable digest.

## Delegated recommendation

Recorded as a delegated recommendation, not a pick. **B as the base, with A's
register as its "All plans" page.** B answers the brief's own test most
directly: one field starts the job, and the coordinator sees what the couple
gets before it goes. Its weak point is the record at scale, and A is the
strongest answer to exactly that. From C, take the ordering: the waiting list
sorted by wedding date, soonest first, with the plan that was not delivered at
the top. C is the most distinctive of the three, and the one whose unsolved
parts (no date, density, search) land on a 1 March build.
