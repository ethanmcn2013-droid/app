# Direction C · Season

File: `direction-c.html`. Frames: `shots/c-<state>--<WxH>.png`, forty of them.

## Thesis

A venue thinks in dates, so the console is its diary. The front door is the
months ahead from today, each wedding on its day, each one carrying the state
of its plan. A coordinator does not look up a couple in a list. They look at
August and see that August is fine.

Three rules hold the direction together.

1. **Time is the layout.** The ribbon under the bar and the planner below it
   are the same months seen from two distances. There is no other imagery.
   The weddings are the decoration.
2. **Weight means still open.** A couple who has not started is drawn in full
   ink and 600 with an ink stripe. A couple who has started recedes to a grey
   stripe and 400. A settled month looks settled and an open one stands out,
   with no legend. Red appears for one thing only: an email that was not
   delivered.
3. **Indigo means now.** It marks today on the ribbon, the one next action on
   the page, and the wedding being added at this moment. It is never a status.

Giving starts from time too. The action is "Add a wedding", the form asks who
and when before it asks how, and the ribbon shows a hollow tick on the date as
it is typed. After a hand-over plan is made, the page shows the couple sitting
in their month before it shows anything else.

## Chrome

- A light top bar, 48px: Signal Studio, the venue's name, the pages, and the
  signed-in person with their role. No sidebar. The venue's name is the
  identity here, so the console does not look like a couple's project.
- The year ribbon sits under the bar on every page, 64px tall. One tick per
  wedding, a line for today, a rule where the year turns. It is drawn from the
  plans and nothing else.
- Pages by role. Owner: Season, Team, Account. Coordinator: Season, Team.
  Viewer: Season only, and their Season is totals.
- Standing and usage live in the page head beside the action: plans this
  month, plans in total, account standing. No allowance is shown because the
  terms state none.
- The activity record lives on Team, beside the people it names.
- At 390 the planner becomes one column in date order, empty months fold to a
  single line, the ribbon labels become one letter, and the pages move to a
  bottom tab bar under the thumb. Nothing scrolls sideways.
- Print sends only the hand-over card to paper.

## What it deliberately sacrifices

- **Undated plans are second class.** A plan with no wedding date has no
  place in a calendar. It waits in a "No date yet" tray at the end of the
  planner with the prompt that adding the date makes the plan last until three
  months after the day. A venue that rarely enters dates would find most of
  its plans in the tray.
- **The first run is nearly empty.** A new venue sees twelve blank months.
  The frame leans on a welcome line and three steps to carry it. The planner
  only earns its space once a few weddings are on it.
- **"What needs me today" is less direct.** A list sorted by urgency answers
  that in one glance. A calendar answers "when". The short "Waiting on" line
  above the planner is the repair: every couple who has not started, the
  undelivered one first. It means each open couple appears twice on the page,
  once in the line and once in their month. That repetition is the cost.
- **Density.** Eleven plans across fifteen months leaves about a third of the
  cells empty at 1440. A venue with eighty weddings would need a tighter cell
  or a month that opens. That is not designed here.
- **No search and no sort.** Finding a couple by name means knowing roughly
  when they marry. The build would need a find box.
- **Past weddings are out of sight.** The season looks ahead. Where a wedding
  goes the day after it happens is not drawn.

## Where it breaks a standing decision

None of the items under "Decided" in the brief.

Two things to weigh that are open in the brief and still depart from the rest
of the signed-in app:

- The app's v3 layer carries a 248px sidebar and a dark chrome colour. This
  direction uses neither. The brief leaves chrome open, so this is a proposal
  and not a break.
- Phones get a bottom tab bar. If the app has no bottom bar anywhere else,
  the console would be the first.

## Proposed token changes

All additive, all layout. This direction adds no colour, radius, shadow or
type size.

| Token | Value | Why |
| --- | --- | --- |
| `--x-gutter` | 32px, 24px at 1099 and below, 16px at 699 and below | One side edge shared by the bar, the ribbon and the page, so a tick on the ribbon lines up with the page under it. |
| `--x-ribbon-h` | 64px, 52px at 699 and below | A label row plus room for the tallest tick. |
| `--x-phone-input` | 16px | Text in a field on a phone. Anything smaller makes iOS zoom the page on focus. |

## Candidate delight moments

| Moment | Verdict | How |
| --- | --- | --- |
| A new wedding lands on the ribbon after it is added | Animate | The tick rises into place once, about 240ms, in indigo, and settles to ink when the page is left. With reduced motion it is simply there. |
| The hollow tick follows the date as it is typed in "Add a wedding" | Animate | It slides to the new date in about 160ms. No bounce. It is the form answering back. |
| Adding a date to an undated plan | Animate | The row leaves the tray and takes its place in its month, about 280ms. The movement explains where it went. |
| A month settles when its last couple starts | Restrained | The words "1 not started" become a quiet tick. Nobody is watching when it happens, so the calm month is the reward. |
| The today line moving along the ribbon | Restrained | It moves a day at a time. No pulse and no glow. |
| The wait before a plan can be sent again | Restrained | The sentence counts down by the minute. No ring and no bar. |
| Printing the hand-over card | Restrained | Paper gets the card and nothing else. That is the whole moment. |

## The plan-state words

| State | On screen | Why |
| --- | --- | --- |
| ready | Ready to hand over | Says what the venue does next. "Ready" by itself invites "ready for what". |
| sent | Sent 6 Apr · not started yet | Two facts in order: the venue has done its part, the couple has not yet done theirs. |
| send failed | Not delivered | What happened, from where the venue stands. "Failed" is the system talking and sounds like blame. |
| started | Started 4 Mar | What the couple did, in a word a coordinator would use. The day only, never a time. |
| withdrawn | Withdrawn 26 Mar | The venue's own verb for its own act. The name is struck through and the row goes quiet. |

Around them: a month reads "1 not started", "1 not delivered" or a tick. The
tray reads "1 to add". The line above the planner is "Waiting on".

A couple who shares their timeline reads "Started 4 Mar · shares their
timeline". That is the only thing about a couple's plan the console ever says.

## Two readings the frames do not show

**`due` when the account is cancelled.** The frame shows payment due, which
does not pause anything: the notice says every plan keeps working and names
the owner. For a cancelled account the same slot would read: "This account
has ended. Plans that couples have started keep working. New plans can't be
made." The account figure reads "Ended", "Add a wedding" is switched off with
the reason beside it, and the owner is pointed to Account. The copy says
nothing about plans that have not started, because what happens to them on
cancellation has not been decided.

**`unavailable` when only email is down.** The frame shows everything paused.
When only email is down the same slot would read: "Email is not being sent
right now. You can still add a wedding and hand the plan over yourself, as a
code and link." "Add a wedding" stays on. In the form "Email it to them" is
switched off with "Not available right now" and "Hand it over yourself" is
chosen. "Send again" is switched off on sent plans for the same reason.
"Copy link" keeps working.

## Assumptions

- A coordinator can open Team and read the activity record. Only the owner
  changes roles, removes people and sees Account.
- A viewer may see how many weddings fall in each month. These are the
  venue's own bookings, not anything a couple did. The viewer's ribbon spaces
  its ticks evenly inside each month so no single date can be read from it.
- Payment due does not stop a venue adding weddings. A cancelled account does.
- A couple's start is shown by day, never by time, including in the activity
  record.
- The card labels the code "Their code" and the steps say "open the link, or
  type the code". The lab does not claim a separate page for typing a code,
  because none was confirmed.
- "Their plan lasts until three months after the day" is taken from the
  direction brief as given.
- The planner runs from this month for at least twelve months and stretches
  to the last wedding. Every month shows its year, because a month name can
  appear twice.
- "Several at once, up to 25" is a switch at the top of the form. The batch
  form itself is not one of the ten states and is not drawn.
- The wedding date is typed as text and the weekday is echoed back. No date
  picker is drawn.
- The wait before sending again is one hour, as in the fixture.
- "Withdraw the plan" sits under the rule that governs it, apart from the two
  everyday actions.
- Account is a destination in the bar for the owner. The page is not one of
  the ten states and is not drawn.

## Verification

`node shoot.mjs --v=c` exits 0 with 40 frames, no console errors, no page
errors and no sideways scroll. Read by eye: home, give, plan, viewer and team
at 1440x900 and 390x844; first, given and loading at 1440x900; home at
1280x800 and 768x1024.
