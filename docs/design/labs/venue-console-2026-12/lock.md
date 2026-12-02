# Venue console · direction locked · Register and Compliments, together

**Picked by the founder, 2 December 2026.** Branch
`design/venue-console-directions`. Still exploration: a design master on
invented data. No merge, no deploy, no real venue.

## What was chosen

**A hybrid of A · Register and B · Compliments**, from the three directions in
`DIRECTIONS.md`. Compliments is how a plan is given. Register is how every
plan is kept. One sentence holds it: *the register is a book of gifts, and
each line is something the venue gave.*

This is what every round from here treats as settled, and what no seat is
asked to reopen:

- **Giving is the counter, from B.** One question, "Who is it for?", one
  field, and beside it the real thing the couple will receive. The names
  appear on the card and in the email as they are typed. Before anything is
  made the coordinator chooses how it reaches the couple: emailed to them, or
  handed over as a link and a code to copy, text or print.
- **Keeping is the register, from A.** One continuous ruled sheet with a line
  for every plan: who it was given to, their wedding, how it was given, where
  it stands, how long it runs, and the next step. Who has not started sits
  above who has. State is said in words first, then in fill, and in hue only
  for the few things that are hue's job.
- **The allowance is on screen.** Eighty plans a year: how many are given and
  how many are left, drawn as the venue's shelf of plans and said as a
  sentence. A route to more plans sits beside it, with no price.
- **Each started plan says how long it has left.** A date and a plain
  measure of time, computed only from what the venue already knows.
- **Insights are about all the venue's couples together.** Whether couples
  are using their plans, by day and by week, how many have started and how
  quickly. Never one couple, never a time of day, and small numbers are not
  shown.
- **Owners share the keys.** An owner can invite a coordinator, a viewer or
  another owner, and can make someone an owner. A venue always keeps one.
- **The App's own shell.** The ink sidebar at desk sizes, with Home, Plans,
  Insights, Team and Account. Below 1024px the same five places sit in a
  second row under a top bar. No bottom tab bar, no drawer.
- **A plan opens beside the register,** as a panel that carries the couple's
  card, and as its own page on a phone.

## What was rejected with it

- **C · Season.** Not chosen. The diary as the front door is gone. One thing
  is kept from it: among couples who have not started, the soonest wedding
  comes first, and anything that could not be delivered sits above them all.
- **A's and B's own front doors, as the only front door.** Home leads with the
  counter and continues into the register. The other balance (the sheet
  first, the counter as its head line) is kept as a second room in the master,
  so the blend can be felt and not just argued.
- **B's shell.** The light 64px bar, the centred 1160px column on every page
  and the missing sidebar are not carried over. B's measure survives only
  where it was earned: inside the counter, where the form and the card are
  two sides of one object.
- **A's silence about the couple's side.** The register now shows what the
  couple receives, on every plan.

Frames and arguments for all three remain in the lab. Nothing is deleted.

## What the founder asked for

Recorded in the founder's words, because every round is judged against them.

1. "I think I want a hybrid of like a register and compliments."
2. "This needs to be like a world-class product as well. It needs to feel
   premium, world-class design, world-class user experience."
3. "They need to know that they have 80 licenses and they've used 20 of them
   or whatever, and they have so many left."
4. "Maybe just like a line of details, like a row for each of the gifts or
   whatever. So like, yeah, given to Orla or whatever. Maybe how long Orla has
   left on her thing. Yeah, like how long Orla has left, how long each
   individual has left."
5. "I do like the whole thing, like, are you sending it by email or copying a
   link or whatever? I like that."
6. "I also like the idea of having some sort of details on usage, like how
   much are these being used by their users, so they have insights on that.
   Like, oh, are their users like using it daily or whatever?"
7. "Maybe even some sort of like an analytics sort of a thing where you're
   like, oh yeah, your clients have used this every day this week, or like
   every week this year."
8. "Let's say that someone in the hotel gets it and they have the
   administrator access, they can share the administrator access."
9. "It should be like a beautiful experience. It should feel like a
   world-class, really thoughtful, world-class designed product, kind of on
   brand, have great utility, feel beautiful, delightful."
10. On the allowance, asked whether it is 80 and over what period: "Yes, it
    is 80. Annually, and 80 annually, and they'll have the ability to
    purchase more at a discounted rate."

## Decisions this lock supersedes

| Standing decision | Status after the lock |
|---|---|
| No price, allowance or cap appears anywhere (`DIRECTIONS.md`, point 5) | **Superseded in part by the founder.** The allowance is shown: 80 plans a year. Price still appears nowhere, including for extra plans, until the founder names one. |
| Unlimited couples per venue (HQ decision D-020) | **Superseded by the founder, 2 December 2026:** 80 a year, more available to buy at a reduced rate. This agrees with "up to 80 couples included" on the decks and the live site. The HQ record is updated in Studio PR 301. |
| The v3 app shell: ink sidebar, 48px top bar | **Stands.** B's three breaks are not carried over. |
| Full-width page column (12 October 2026) | **Stands**, with one narrow exception argued in the master: the counter is a two-sided object on a measure, inside a full-width page. |
| What a venue may see (the build brief's privacy boundary) | **Stands, unchanged.** Two things are added inside it, not beyond it: a "runs until" date computed from the day the couple started and the date the venue itself entered; and use across all couples together under the existing suppression rules. No per-couple activity, no last-used time, no ranking. |
| A couple's start is shown by its day, never its hour | **Stands.** |
| Payment due does not pause giving; cancelled does | **Stands.** What happens to plans not yet started when a venue cancels is still open, and the cancelled wording promises neither. |
| Venues do not sign themselves up (build brief, out of scope) | **Stands.** The founder's "let's say the venue sign up" is read as setting the scene, not as a change of scope. To confirm. |
| Phase A: venues cannot make or withdraw plans themselves | **Amendment still waiting on the founder** in Studio PR 301. Unchanged by this lock. |

## Delegated decisions

Made under the programme's delegation, recorded as delegated, and the
founder's to overturn:

1. **The allowance year runs from the day the venue joined.** Glenmara House
   joined on 1 March 2027, so its 80 renew on 1 March 2028.
2. **A plan withdrawn before the couple starts goes back on the shelf.** A
   started plan always counts.
3. **"How long is left" is said as "at least".** The console works it out
   from the start day and the venue's own date. A couple who enters a later
   date of their own gets longer, and the console is never told.
4. **A day counts as "planning" when three or more couples used their plans
   that day.** That keeps every mark on the week inside the rule that small
   numbers are not shown, and it means the daily picture needs no new privacy
   decision.
5. **More plans has no price and no checkout.** It is a sentence and a way to
   ask. Live payments are out of scope for v1.
6. **A viewer sees totals and insights, and no couple.** Unchanged from the
   brief, and the reason a viewer's console has one place.

## Two sentences that are not true yet

1. **"Add the wedding date and their plan runs until three months after the
   day."** True today only when the couple enters the date. Making it true
   from the venue's side is the paired protocol change in ADR-009 section 5.
   The master shows it (one fixture couple marries in 2029, and the date sets
   the length of their plan). If section 5 is refused, that line and that row
   fall back to eighteen months from the start.
2. **"Sent by Signal Studio for Glenmara House."** Who sends the couple's
   email is open question 5. The master words it this way because that is the
   recommendation, not because it is decided.

## The mechanical lock

Enforced by the measured gate from this moment, from `elevate.config.json`:

- **Colour.** The App's v3 light tokens and its dark sidebar values, copied
  unedited: 22 values, of which three are hues. Indigo is the one action in a
  view and the mark for now. Red is something that failed or cannot be
  undone. Amber is money standing and nothing else. There is no green:
  "started" is said in words and in solid ink.
- **Type.** Geist and Geist Mono, 400 and 600. Eight sizes, the App's own:
  11, 12, 13, 14, 15, 20, 24, 40. No ninth step. Every text element declares
  its leading.
- **Corners.** 0, 2, 4, 6, 8, 12, 16 and the pill.
- **Motion.** Three durations (0.12s, 0.2s, 0.32s) and two curves: the App's
  ease for anything that answers a press, and the brand's soft settle for the
  one object that lands.

## The master

`master.html`, over `fixture.js` (the same invented venue six weeks in:
twenty-four plans, sixteen started) and `lib.js` (the rules and the
arithmetic, so no count is typed twice).

Sixteen states at four sizes: `home`, `give`, `noemail`, `given`, `plans`,
`plan`, `started`, `insights`, `team`, `account`, `first`, `loading`, `due`,
`cancelled`, `unavailable`, `viewer`.

Two rooms, as presets of three named decisions the file itself reads:

| Decision | Values | What it changes |
|---|---|---|
| `front` | `counter` · `register` | What Home leads with: the question and the card, or the sheet with the counter as its head line |
| `allowance` | `shelf` · `line` | How the 80 are drawn: one small card for each plan, or a sentence and a rule |
| `density` | `regular` · `compact` | The height of a line in the register |

- **Counter** (the default, and the room the panel grades): `counter`,
  `shelf`, `regular`.
- **Register**: `register`, `line`, `compact`.

## What happens next

The master on the lock, both gates green, the Design Console and the
Elevation Log live, then the loop toward 9.5 from every seat.
