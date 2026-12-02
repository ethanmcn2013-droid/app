# Direction B · Compliments

Artboard: `direction-b.html`. Frames: `shots/b-<state>--<WxH>.png`, 40 in all.
Fixture: `data.js`, invented. Glenmara House and every couple, address and code in it are made up.

## Thesis

The plan is a present with the venue's name on it, and the console is the counter where it is handed over. So the front door is not a list of what has been given. It is the act of giving: one question, "Who is it for?", one field, and beside it the real thing the couple will receive, with the compliments of Glenmara House. As the coordinator types, the names appear on the card and in the email, so nothing is sent that has not been seen. One rule organises every screen. The counter is sunken ground, and whatever is being given sits on it as a white object: the field, the card, the email. The record is white paper: plans already given, the team, the totals. Work is on the left and what the couple receives is on the right. On a phone that becomes: write first, then see it.

## Chrome

- No sidebar. One light bar, 64px, with the venue's name as the identity, then Give a plan, All plans, Team, Account, and the signed-in person with their role at the right.
- Signal Studio appears as its dot beside the venue's name, as the last line of the card, and in the foot. Nowhere else. The place is the venue's.
- The page you are on is marked in ink. Indigo is kept for one object per screen: the next thing to press.
- A viewer's bar holds one item, Totals. Nothing they cannot open is shown to them as a dead link.
- One notice slot sits directly under the bar for the few things that change what can be done today (payment due, giving paused). It is a sentence, not an alarm.
- At 390 the bar becomes two rows: the venue's name, then the four places across the full width at 44px.
- A foot with Signal Studio and Help sits at the bottom of the window on short pages.

## What it deliberately sacrifices

- Density. Home shows ten plans in two short lists and one withdrawn plan. A venue with sixty plans needs the full searchable record, which this direction makes a second view (All plans) and does not draw.
- Glanceable state on arrival. The first thing seen is the question, not the plans that need attention. The plan that was not delivered is the third row of a list below the counter, marked in red, and not a banner.
- Bulk work. Giving several plans at once is a link under the field, never the front door.
- Navigation at a glance. Four places fit a bar. A fifth or sixth would not, and a sidebar would be the honest answer then.
- Screen space on the phone at rest. Half a card sits between the composer and the list. It earns its place only if the card is the thing a coordinator remembers.
- Sortable columns. The lists are sentences with a small mark, not a table.

## Where it breaks a standing decision

1. The v3 app shell. The App's signed-in chrome is the ink sidebar (`--v3-chrome`, `--v3-sidebar-w`) with a 48px top bar. This direction uses neither. Argument: a sidebar says "an application with places to go", and a coordinator has one thing to do here. If the venue console must live inside the same shell as a couple's plan, this is the decision to overturn or to keep.
2. The full-width page column (12 October 2026). Pages here sit on one centred 1160px measure. Argument: the counter is a two-sided object, writing on the left and the card on the right, and it stops reading as one object when the two sides drift apart on a wide screen.
3. Bar height. 64px against `--v3-topbar-h` at 48px. Declared as `--x-bar-h`.

Nothing else. Colour, radius, shadow, easing, type family and weights are all v3 values, unedited.

## Proposed token changes

All additive, all declared at the top of the style block in `direction-b.html`.

| Token | Value | Why |
| --- | --- | --- |
| `--x-card-ratio` | `105 / 148` | A6 portrait. The card is a real object for a welcome pack, so its proportion is a paper size. |
| `--x-measure` | `1160px` | One measure for the bar, the counter and the record, so they share their edges at any width. |
| `--x-gutter` | `40px`, `32px` at 1000 and below, `16px` at 600 and below | The page margin that goes with the measure. |
| `--x-lead-display` | `1.1` | The four App leadings stop at 1.2. The 40px question and the names on the card are one or two short lines that sit tighter. |
| `--x-display` | `40px`, `32px` at 600 and below | The one display size, with its phone correction. |
| `--x-bar-h` | `64px` | The bar is the only chrome and is reached by finger at a front desk. |
| `--x-control-xl` | `56px` | One field and one button are larger than the 44px tap height: the ones that ask who the plan is for. |

Not tokens, but worth naming: `--card-w` is a local sizing variable on the card (400px on the counter, 340px at rest, 105mm in print), and everything inside the card is sized in em from a thirtieth of it. The skeleton pulse is 1.4s on `--v3-ease`.

## Candidate delight moments

| Moment | Verdict | Note |
| --- | --- | --- |
| The names appear on the card and in the email as they are typed | Restrained | Instant, no transition. The delight is that it is true. Any easing would make the preview feel like a picture of the card and not the card. |
| The card rises from the counter at rest, with a ruled line where the names go | Restrained | Static. It is cut by the band's lower edge on purpose, and it does not move on hover. |
| The card arrives on "Ready to hand over" | Animate | The one moment that has earned motion: a short settle of the top sheet onto the stack (about 240ms, `--v3-ease`, a few pixels and under a degree), once, on arrival. With reduced motion it is simply there. Not built in the lab; frames are shot with motion reduced. |
| "Copy link" says "Copied" for a moment | Restrained | A label change for 1.6 seconds. No toast, no tick, no motion. |
| The card prints at its true size | Restrained | The print stylesheet prints only the card, at 105mm on an A6 page. The delight is in the hand, not on the screen. |
| The second sheet behind the card, a couple of degrees off | Restrained | Static. Cards live in a stack on a counter. It never fans or shuffles. |
| The state mark is a small card: outlined, dashed, filled, struck through | Restrained | A change of state changes the mark without a transition. |

## Plan-state words

Each one says what the coordinator should expect next, and none needs a legend.

| State | Words | Why |
| --- | --- | --- |
| ready | Ready to hand over | It names the next act, and whose it is. "Made" would be true and would not say that somebody still has to do something. |
| sent | Sent today, 09:58 · Sent 6 Apr | A fact with its time. "Waiting" is the group's name, so the row does not repeat it. |
| send failed | Not delivered · check the address | What happened in the venue's terms, then the one thing to do. It is the only red on the page. "Failed" and "bounced" are our words, not theirs. |
| started | Started 17 Mar | The couple's word, used everywhere for the same event. The day only, never a time of day. |
| withdrawn | Withdrawn 26 Mar | The venue's own act, named plainly. "Cancelled" is kept for the subscription so the two are never confused. |

Groups on home: Waiting to start (ready, sent and not delivered together, because all three are plans a couple has not yet picked up), Started, Withdrawn. Mara & Finn carry one extra line, "They share their timeline with you", written as their act.

## What `due` and `unavailable` read in their other forms

`due`, as drawn (payment due): a warm strip under the bar. "Payment for Glenmara House is due. Plans you have given keep working. Róisín Kehoe can sort this out in Account." The composer stays live, and the slip repeats "Payment for Glenmara House is due."

`due`, when the subscription is cancelled: the same slot, the plain strip, not the warm one, because nothing is pending any longer. "Glenmara House's subscription has ended. You cannot give new plans. Plans couples have started keep working." The field and button are unavailable, the field reads "Giving plans has ended", and the slip reads "Glenmara House's subscription has ended." Everything in the record stays readable.

`unavailable`, as drawn (plans cannot be made): the plain strip. "New plans cannot be made right now. The problem is on our side and we are fixing it. Every plan you have given still works, and you can still send one again, copy its link or withdraw it." The field reads "Giving plans is paused for now" and the button is unavailable.

`unavailable`, when only email is down: no strip on home, because giving still works. The composer stays live. On the give screen, "Email it to them" is unavailable with the line "We cannot send email right now. You can still make a plan as a code and link and hand it over yourself.", and "Hand it over yourself" is chosen. On a plan, "Send again" is unavailable with "We cannot send email right now." in place of the countdown.

## Assumptions

- Payment due does not stop giving. Only a cancelled subscription or an outage does.
- A coordinator sees Account in the bar although payment is the owner's. It could be hidden from coordinators; it is shown so the notice has somewhere to point.
- "All plans" is an anchor on home in the lab. In the product it is its own page, with search by name or date.
- The resend wait is one hour, taken from the fixture (sent 09:58, available 10:58, read at 10:40 as 18 minutes).
- The wedding date is a plain text field in the lab. The real control is not designed here.
- The email's wording, and its line "Yours for eighteen months, or until three months after your wedding, whichever is later.", paraphrase the ratified term. The exact sentence needs the founder's wording.
- "Give up to 25 plans at once" assumes a batch limit of 25.
- The link on the card and in the copy box is the real link, so it carries the product's own path. The word in that path is never used as copy.
- The venue's name on the card and the email is set in capitals with letter spacing. That is a way of setting a name as a letterhead, not a change to sentence case.
- The address shown on a plan is the one the venue typed when sending. Nothing about the account that started the plan appears anywhere.
- Totals follow the fixture's rule: a rate needs 5 couples and a behaviour needs 3. The withheld number is drawn as a closed shutter at the size of a number, so it reads as kept back on purpose.
- The record of activity is the owner's alone. It shows who and when, never an address or a code, and a couple starting their plan appears with its day only.
- The shared timeline is not a link on home. It is reached from the couple's plan, which keeps one target per row on a phone.
- The link and the code on "Ready to hand over" are values to read and copy, so they are not drawn as fields and they wrap on a phone.
- The field's long placeholder is used only where it fits. At 1000px and below it reads "Their names".
- The lab's forms do not save. "Give a plan" moves between the lab's states, and choosing "Hand it over yourself" leads to the printed card.
- Fixture note: plans waiting are counted from the plans themselves (5), so the lists and the counts cannot disagree.
