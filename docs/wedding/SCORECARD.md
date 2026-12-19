# Wedding tools scorecard

Rubric: `RUBRIC.md` in this folder (fixed). Target: 8.5 or higher on every dimension for every tool.
Each cell is the mean of the seats that scored that dimension (seats in brackets).

## Round 1 baseline, 14 Dec 2026 (after the first fix pass)

Seats: 1 first-time couple (sonnet, frames), 2 visual craft (opus, frames), 3 live use, measured (opus, Playwright), 4 sceptical buyer (opus, frames).

| # | Dimension (seats) | Guests | Money | Seating |
|---|---|---|---|---|
| 1 | First glance (1, 4) | 7.9 | 8.0 | 7.3 |
| 2 | Core task (1, 3) | 7.9 | 7.9 | 7.5 |
| 3 | Visual craft (2) | 7.5 | 8.0 | 7.1 |
| 4 | Family (2) | 7.6 | 7.6 | 7.0 |
| 5 | Words (1, 4) | 7.8 | 7.6 | 7.4 |
| 6 | Phone (2, 3) | 6.6 | 7.9 | 7.5 |
| 7 | States and feedback (1, 3, 4) | 7.8 | 7.1 | 7.4 |
| 8 | Access (3) | 6.5 | 6.5 | 7.0 |
| 9 | Delight (2, 4) | 6.3 | 5.8 | 7.9 |
| | **Mean of nine** | **7.3** | **7.4** | **7.3** |
| | Lowest dimension | 6.3 Delight | 5.8 Delight | 7.0 Family, Access |

Per-seat overall: seat 1: 8.0 / 7.7 / 7.1; seat 2: 6.9 / 7.3 / 7.4; seat 3: 7.3 / 7.4 / 7.5; seat 4: 7.2 / 7.1 / 7.5.

## Hard metrics (seat 3, measured; re-measure every round with the a11y-*.mjs scripts here)

| Metric | Guests | Money | Seating | Target |
|---|---|---|---|---|
| Tap targets under 44px at 390 wide (tool content) | 35 | 17 | 22 | 0 on core-task controls |
| Tab presses to reach the core task by keyboard | 38 | 27 | 33 | under 10 (skip link works) |
| Focus lost to page body after close or action | yes | yes | yes | never |
| Horizontal overflow at 390 (20 states) | 0 | 0 | 0 | 0 |
| Clipped content at 390 | 2 (add popover, Numbers table) | 0 | 0 | 0 |
| Undo restores state and headline (tested) | 4 of 4 | 4 of 4 | 2 of 2 | all |
| Lowest text contrast | 4.47 (selected row, dark) | 3.45 (note placeholder, light) | n/a | 4.5 |
| Lowest mark contrast | 3.04 (green, light) | 1.14 (Under budget swatch, light) | 3.30 (free place, light) | 3.0 |
| Console errors | 0 | 0 | 0 | 0 |
| Clicks for core task (desktop) | 2 | 2 | 1 drag | hold |
| Double-click safety | n/a | fails: pays two bills | n/a | pass |
| Numbers agree across tools | no: "2 places free" ignores the couple | n/a | no: three different "no reply" and "of 18" bases | yes |

Not measured by anyone: touch hold-to-drag, screen reader output, the quote comparison and the caterer and venue previews (no frames).

## Actions, ranked by expected lift

### A. Trust and correctness (do first; these cap every other score)
1. One set of numbers across tools: count the couple in dinner places (Guests says 2 free, the room is full); Seating headline states its basis ("of 18 coming to dinner", "plus the two of you", "2 seated waiting on a reply"); rail and headline use the same "no reply" count; warn in Seating setup when places exceed what the venue seats. (First glance, Words: Guests, Seating)
2. Money: double click on Mark as paid pays two different bills. Hold the row in place or ignore clicks for 400ms. (States: Money)
3. Dinner cost reads live guest numbers and shows its sum in the row ("28 x €89 if everyone says yes"). (Words: Money)
4. Guest sign: "Conor's guest" until named; option to leave unconfirmed people off the sign. (States: Seating)

### B. Phone (Guests 6.6 is the lowest non-delight score)
5. Guests Numbers at 390: stack rows so "At most 28 of 30" is never clipped; lead with "Tell the venue 28".
6. Guests "Add a household" popover: keep inside the viewport, close on Escape and outside tap.
7. 44px controls on phone for every core-task button (Guests panel buttons are 32px; Undo in the toast is 31x19); one toast at a time.
8. Phone primaries one height (44px); shorten or hide the "Sample wedding" pill under 640px.

### C. Access (6.5 to 7.0 everywhere)
9. Skip link target (#app-main-content) exists, so the core task is under 10 Tabs.
10. Focus returns to the row, table or button that opened a panel or dialog; after Mark as paid, Choose this one and Move to, focus goes to the next sensible control.
11. Contrast: Under budget swatch gets an outline; note placeholder token; light-theme green and amber marks one step darker; selected-row secondary text one step lighter.

### D. Family (7.0 to 7.6)
12. Panels start at the same row and share one title style (18px/600 plus 13px meta).
13. Seating: headline grammar "15 seated of 18"; Room/List on the same underline tab row as the other tools.
14. One sheet primitive (padding 20px, grab handle) for all bottom sheets and dialogs on phone; guest reply preview and share dialog use it. Removes the Seating :has() restyle of the shared dialog.
15. Native selects in Guests restyled to match the segmented control.

### E. Delight (Guests 6.3, Money 5.8)
16. Guest reply page as an invitation, not a form: the sign's ivory and serif Classic treatment, venue and time, one line from the couple, sticky Send reply, thank-you that names the guests ("See you on 3 October, Gráinne and Tadhg").
17. Money: marking paid fills the row's bar and says "Photography, all paid"; one line on Payments: "€13,000 arrived, €5,580 spent: the next €1,200 is covered"; Music row shows "Finn's parents are covering this".
18. First visit, all three: the couple's names and date in the sign's serif above the question.
19. Seating: searching a guest highlights their table in the room ("Kevin Nolan: not seated yet" or "Table 2, Hazel"); "Clear this table"; room fits when the panel opens, label collisions fixed, tables centred.

### F. Words and small states
20. Money legend terms explained; the editable budget has a visible "change"; headline caveat when estimates are large ("if the estimates hold").
21. Guests: "Copy a message to send" / "I've sent it"; panel confirms "Lynch household: all 4 coming".
22. Seating share: say how the venue gets it in the real product (a disabled "Download PDF" with the sample note separate); hide the keep-apart check line when no pairs exist.
23. Money: "Compare 2 quotes" on the row; Add cost says what is missing rather than staying disabled.

### Needs Ethan (not design-pass work)
- The tools sit inside business chrome (Analytics, Tasks, "+ New task", "The Orchard, events" chip). Seat 4 costs it 0.5 on First glance. Changing the shell for wedding projects is a product call.
- Meals are diet types, not menu choices (beef or salmon). Caterers need the second. Scope call.
- Reply link on the couple's own name (maraandfinn.ie/lynch). Product and domain call.

## Must not change (agreed by all four seats)
Headlines with their basis; "about" on estimates and the five-part bar; Undo on every change; the household panel with Coming / Not coming per person and "All coming"; Replies with owner and Copy a reminder; "Due in the next 30 days"; the short-of-places choice; Move to; Finish and share checks; the Classic sign and tree table names; one-question first visits; the single accent; light theme.

## Round 2 scores, 14 Dec 2026 (after round one fixes: trust, phone, access)

Same four seats, blind to the baseline. 43 frames (added quote comparison, dinner working, caterer and venue copies).

| # | Dimension | Guests | Money | Seating | Change (G / M / S) |
|---|---|---|---|---|---|
| 1 | First glance | 7.7 | 8.0 | 7.4 | -0.2 / 0 / +0.1 |
| 2 | Core task | 8.1 | 8.1 | 7.9 | +0.2 / +0.2 / +0.4 |
| 3 | Visual craft | 7.6 | 7.8 | 7.0 | +0.1 / -0.2 / -0.1 |
| 4 | Family | 7.6 | 7.7 | 7.0 | 0 / +0.1 / 0 |
| 5 | Words | 7.7 | 7.6 | 7.1 | -0.1 / 0 / -0.3 |
| 6 | Phone | 7.4 | 8.2 | 8.1 | +0.8 / +0.3 / +0.6 |
| 7 | States and feedback | 6.8 | 7.0 | 7.7 | -1.0 / -0.1 / +0.3 |
| 8 | Access | 7.0 | 7.8 | 8.0 | +0.5 / +1.3 / +1.0 |
| 9 | Delight | 6.7 | 6.6 | 7.9 | +0.4 / +0.8 / 0 |
| | **Mean of nine** | **7.4** | **7.6** | **7.6** | +0.1 / +0.2 / +0.3 |

Reading: seat-to-seat noise is about 0.3, so only Phone and Access moved for certain. Guests States fell because seat 3 found a real bug (an older Undo also reverts later changes; same in Money). Seating Words fell because the header now carries five figures.

Hard metrics now (seat 3): targets under 44px at 390: Guests 13 (was 35), Money 1 (17), Seating 0 (22). Tabs to core task after skip link: Guests 14, Money 5, Seating 9 (were 38, 27, 33). Focus to body: only after Guests "All coming", Money toast Undo, Seating mouse drop. Overflow 0 in 32 states. Double and triple click on Mark as paid: 1 payment. Text contrast: no failures except Money panel "about" 4.47 dark. Marks under 3:1: Money row progress bars 2.10 light. Numbers agree across tools; one mismatch: Guests "12 no reply yet" includes 2 not invited yet.

Carried into round two: stale Undo (Guests, Money); focus and confirmation after "All coming"; not-invited counted apart; one way of saying the dinner numbers in all three; one name for an unnamed plus-one; Next payment as a button; copy a reminder marks reminded; share copies open with the same basis line; panels, dialogs and headlines on one pattern; Seating room framing.

## Round 3 scores, 14 Dec 2026 (after round two: family and words)

Seats 1, 2 and 4 re-scored from 43 fresh frames. Seat 3 (live measurement) was not re-run this round: Access and its share of Core task and Phone are carried from round 2 and get re-measured after round three.

| # | Dimension | Guests | Money | Seating | Seats |
|---|---|---|---|---|---|
| 1 | First glance | 8.1 | 8.2 | 7.6 | 1, 4 |
| 2 | Core task | 8.2 | 8.1 | 8.0 | 1 new, 3 carried |
| 3 | Visual craft | 7.6 | 8.0 | 7.1 | 2 |
| 4 | Family | 7.7 | 7.5 | 7.3 | 2 |
| 5 | Words | 7.7 | 7.5 | 7.3 | 1, 4 |
| 6 | Phone | 7.3 | 8.0 | 7.9 | 2 new, 3 carried |
| 7 | States and feedback | 7.9 | 7.6 | 7.3 | 1, 4 |
| 8 | Access | 7.0 | 7.8 | 8.0 | 3 carried |
| 9 | Delight | 6.7 | 7.0 | 7.8 | 2, 4 |
| | **Mean of nine** | **7.6** | **7.7** | **7.6** | |

Reading: Guests First glance and States rose (header rewrite, per-change Undo, one-step reminders). Seating gained little: names in the room still collide and disappear when a table is open, and supplier copies still say "the two of you". Delight is the lowest dimension in Guests and Money; the guest reply page in these frames predates its redesign.

Carried into round three: reply page as an invitation (built, not yet scored); Money "in hand" sentence, paid moment, contributions linked to costs; Seating names on a ring and kept while editing, finished moment, Copy a link, supplier copies on paper in third person, not-invited split everywhere; first visits same width; one link style under headlines.

## Round 4 scores, 14 Dec 2026 (after round three: delight). All four seats.

| # | Dimension | Guests | Money | Seating | Baseline (G / M / S) |
|---|---|---|---|---|---|
| 1 | First glance | 7.9 | 8.1 | 7.5 | 7.9 / 8.0 / 7.3 |
| 2 | Core task | 8.4 | 8.5 | 7.9 | 7.9 / 7.9 / 7.5 |
| 3 | Visual craft | 7.6 | 7.8 | 7.1 | 7.5 / 8.0 / 7.1 |
| 4 | Family | 7.8 | 7.6 | 7.0 | 7.6 / 7.6 / 7.0 |
| 5 | Words | 7.7 | 7.6 | 7.3 | 7.8 / 7.6 / 7.4 |
| 6 | Phone | 7.7 | 7.7 | 8.0 | 6.6 / 7.9 / 7.5 |
| 7 | States and feedback | 7.5 | 8.0 | 7.9 | 7.8 / 7.1 / 7.4 |
| 8 | Access | 7.7 | 8.7 | 7.9 | 6.5 / 6.5 / 7.0 |
| 9 | Delight | 7.9 | 6.7 | 7.5 | 6.3 / 5.8 / 7.9 |
| | **Mean of nine** | **7.8** | **7.8** | **7.5** | 7.3 / 7.4 / 7.3 |

Seat spread is wide: the live-measurement seat scores its four dimensions 8.4 to 9.0 on Money and Seating; the frame seats score Craft, Family and Words 7.0 to 7.8. The gap to 8.5 is now in what the frames show (craft, family, words), not in how it behaves.

Hard metrics (seat 3): targets under 44px at 390: Guests 3, Money 1, Seating 1 (the shared toast Undo in each). Overflow 0 in 43 states. Older Undo correct in Money and Seating and for Guests adds; Guests replies showed the wrong household's Undo in the panel (fixed after scoring, not re-measured). Focus on body: three Guests cases (fixed after scoring, not re-measured). Console clean. Numbers agree across tools and supplier copies.

What stands between here and 8.5, by how many seats raised it:
1. Shared toast (3 seats): stacks, says "DONE", covers the row or table just changed, Undo 31x19. Needs a change to the app's shared toast or a suite-own confirmation.
2. Seating room (3 seats): mostly empty canvas, small tables and names, disc edges 1.5:1, panel floats where the other tools dock.
3. One meaning of "no reply yet" (3 seats): Numbers table still folds the 2 not invited into it; give it its own column.
4. Phone header height (1 seat): first row starts at y 490 to 660; compress basis lines and legend.
5. Money has no crafted object (2 seats) to match the invitation and the sign; "under budget" should say "about" when estimates exceed the margin.
6. Seating header basis still four numbers; supplier copies use "17" for two things.
7. First visits follow three patterns; section headings three sizes.
8. App chrome (all seats, unranked, Ethan's call).

## Round 5 scores, 14 Dec 2026 (after round four: one confirmation line, Seating room, Money statement, Guests counts). All four seats.

| # | Dimension | Guests | Money | Seating | Previous (G / M / S) |
|---|---|---|---|---|---|
| 1 | First glance | 8.0 | 8.2 | 8.1 | 7.9 / 8.1 / 7.5 |
| 2 | Core task | 8.5 | 8.3 | 8.5 | 8.4 / 8.5 / 7.9 |
| 3 | Visual craft | 7.6 | 7.0 | 7.2 | 7.6 / 7.8 / 7.1 |
| 4 | Family | 7.6 | 7.0 | 7.3 | 7.8 / 7.6 / 7.0 |
| 5 | Words | 7.7 | 7.8 | 7.5 | 7.7 / 7.6 / 7.3 |
| 6 | Phone | 7.9 | 7.8 | 8.1 | 7.7 / 7.7 / 8.0 |
| 7 | States and feedback | 8.1 | 8.3 | 8.3 | 7.5 / 8.0 / 7.9 |
| 8 | Access | 8.4 | 8.2 | 8.5 | 7.7 / 8.7 / 7.9 |
| 9 | Delight | 7.9 | 7.7 | 7.9 | 7.9 / 6.7 / 7.5 |
| | **Mean of nine** | **8.0** | **7.8** | **7.9** | 7.8 / 7.8 / 7.5 |

Money's Craft and Family fell because seat 2 scored two frames (r5m-statement-page-d/m) that are a capture artefact: an element screenshot of the statement with the dialog footer and page behind it. The statement renders correctly in the app (r5m-statement-d). Remove those two frames before the next scoring.

Seven of nine dimensions are at 7.9 or above on at least two tools. Visual craft (7.0 to 7.6) and Family (7.0 to 7.6) are the only dimensions that have not moved since the baseline; both are scored by seat 2 alone.

Hard metrics (seat 3): effective targets under 44px at 390: 0 / 0 / 0. Overflow 0. First content row y at 390: 468 / 438 / 462. Focus on body: once (Guests foot-line Undo after Add). Text contrast failures: Guests dark rowSub 4.44. Marks under 3:1: Money "under budget" bar segment 1.22 / 1.14. Numbers agree across tools, statement and copies. Console clean.

Open after round four, ranked:
1. Seating room with a panel open still clips the top table's end and hides Rowan (seat 2).
2. Caterer copy gives three dinner numbers (30, 19, 17): count meals from confirmed replies, "20 meals confirmed, up to 30" (seat 4).
3. Money header is taller and less like the family: no dimmed half in the headline, three meta lines, tabs at y 354 vs 233 (seat 2).
4. Money: foot line goes stale after a row Undo; no way to unmark a payment after switching tab; statement "Still to pay" includes the held-back €1,000; three date styles (seats 3, 4).
5. Foot line should hide while a sheet is open; echo Guests "All coming" on it; Seating has no way back to an older change (seat 3).
6. Guests phone filter row still runs off the edge; Numbers headers wrap on phone (seat 2).
7. One dialog footer pattern, one scrim, one first-visit eyebrow, one label for "Looking after it" / "Who's handling this" (seat 2).
8. Words: "18 for dinner" beside "Tell the venue 30"; Seating's "coming" means dinner only; rail helper lines (seats 1, 4).
9. Money "How to pay" line per supplier (seat 1, a feature).
10. App chrome (all seats, unranked, Ethan's call).

## Round 6 scores, 14 Dec 2026 (after round five: craft and family). All four seats.

| # | Dimension | Guests | Money | Seating | Previous (G / M / S) |
|---|---|---|---|---|---|
| 1 | First glance | 7.8 | 8.3 | 7.6 | 8.0 / 8.2 / 8.1 |
| 2 | Core task | 8.4 | 8.5 | 7.9 | 8.5 / 8.3 / 8.5 |
| 3 | Visual craft | 8.0 | 7.7 | 7.8 | 7.6 / 7.0 / 7.2 |
| 4 | Family | 7.8 | 7.9 | 7.8 | 7.6 / 7.0 / 7.3 |
| 5 | Words | 7.8 | 7.8 | 7.5 | 7.7 / 7.8 / 7.5 |
| 6 | Phone | 8.3 | 8.0 | 8.1 | 7.9 / 7.8 / 8.1 |
| 7 | States and feedback | 7.9 | 8.4 | 8.1 | 8.1 / 8.3 / 8.3 |
| 8 | Access | 8.2 | 8.7 | 8.6 | 8.4 / 8.2 / 8.5 |
| 9 | Delight | 8.3 | 8.1 | 7.8 | 7.9 / 7.7 / 7.9 |
| | **Mean of nine** | **8.0** | **8.1** | **7.9** | 8.0 / 7.8 / 7.9 |

Craft and Family rose 0.2 to 0.9 on every tool (seat 2). Seating's First glance and Core task fell because seat 1 (sonnet, read 30 of 76 frames, no live page) scored Core 7.0 where seat 3 measured 8.8; seat-to-seat spread there is 1.8, well over the 0.3 noise. Treat Seating as flat to slightly up.

Hard metrics (seat 3): targets under 44px at 390: 0 / 0 / 0. Overflow 0. First row y at 390: 468 / 434 / 534 (Seating up from 462). Focus on body: never. Contrast failure: Guests hovered row secondary text 4.44. Numbers agree everywhere. Double click, triple click, double Enter pay once. Console: no errors.

Open after round five, ranked:
1. Guests: panel Undo leaves the foot line stale; Enter twice on All coming reverses it (focus lands on Undo) (seat 3).
2. Foot line never leaves while the pointer rests on it; it shows over the Seating table sheet and Money Add a cost sheet on a phone (seat 3).
3. Caterer copy needs a dietary needs and allergies block at the top; a severe nut allergy is only in a table row (seat 4).
4. Money statement shows every contributor's amount to anyone it is sent to (seat 4).
5. Guests venue list is a dark table; Seating and Money documents are ivory sheets. One sheet, one footer (seat 2).
6. Money phone: legend explains 3 of 5 bar segments, loose rows, summary runs into the month; Change and Next hit areas overlap (seats 2, 3).
7. Seating: headline needs its footnote; finished plan flat; sign half empty with no table numbers; 1280 with panel open looks crushed; first row y 534 on phone (seats 1, 2, 4).
8. Guests: "Replied on their link" on every row; reply preview buried on Replies; long household name parsing; thank-you card shows "Back to Guests" (seats 3, 4).
9. Polish: Guests totals row, Money first-visit legend squares, share dialog button styles, panel title pattern (seat 2).
10. App chrome (all seats, unranked, Ethan's call).

## Round 7 scores, 14 Dec 2026 (after round six: what gets sent to other people). All four seats.

| # | Dimension | Guests | Money | Seating | Previous (G / M / S) |
|---|---|---|---|---|---|
| 1 | First glance | 8.4 | 8.2 | 7.8 | 7.8 / 8.3 / 7.6 |
| 2 | Core task | 8.5 | 8.6 | 8.3 | 8.4 / 8.5 / 7.9 |
| 3 | Visual craft | 7.8 | 7.9 | 7.6 | 8.0 / 7.7 / 7.8 |
| 4 | Family | 7.2 | 7.6 | 7.4 | 7.8 / 7.9 / 7.8 |
| 5 | Words | 8.1 | 7.7 | 7.8 | 7.8 / 7.8 / 7.5 |
| 6 | Phone | 7.6 | 8.4 | 7.9 | 8.3 / 8.0 / 8.1 |
| 7 | States and feedback | 8.0 | 8.3 | 8.1 | 7.9 / 8.4 / 8.1 |
| 8 | Access | 7.9 | 8.2 | 8.3 | 8.2 / 8.7 / 8.6 |
| 9 | Delight | 8.0 | 7.7 | 7.9 | 8.3 / 8.1 / 7.8 |
| | **Mean of nine** | **7.9** | **8.1** | **7.9** | 8.0 / 8.1 / 7.9 |

The loop has plateaued at about 8.0. Three rounds running the means have moved by 0.1 or less while individual dimensions swing 0.3 to 0.6 in both directions: each round's fixes are confirmed, and the seats then find the next layer down. Guests Family (7.2) and Craft are understated: seat 2 scored r7g-list-d.png, a frame taken before the header fix (tabs measured at 212 in all three tools by seat 3).

Hard metrics (seat 3): targets under 44px at 390: 0 / 0 / 0. First row y at 390: 468 / 469 / 465. Tab bar y at 1440: 212 / 212 / 212. Focus on body: never. Enter twice on All coming keeps the change. Foot line life 6.5s, 10s under the pointer. Pays once on repeated clicks. Numbers agree across tools, statement modes and copies. Console: 0 errors.

Fixed after scoring: Guests venue table stacked on phone (was clipped); foot line moves to the top over any phone sheet; venue list carries the full date and venue.

Open, ranked:
1. Seating legend claims "dietary or access need" but only access needs are marked; allergies need their own mark (seat 4).
2. Guests: a leading "The" becomes a person; foot-line Undo after a later panel change reverts both (seat 3).
3. Money statement for a parent reads like an invoice: say what the gift pays for, thank them (seat 4).
4. Finish and share opens with three amber warnings; does not question two people at a table for eight (seats 1, 4).
5. Documents: one frame, one inset, one phone footer across the three tools; Seating share rows use four looks (seat 2).
6. Seating basis line runs three ideas together (seat 1).
7. Money: "the account" undefined; "Their €3,000" unnamed; two "Mark as not paid" buttons share a name; Payments table header (seats 1, 2, 3).
8. Guests: rows give no sign they open; Rian / Rían; Replies badge 5 vs chips 6; phone sheet does not trap focus (seats 1, 3).
9. Dark text at 4.44:1 in three places (seat 3).
10. App chrome (all seats, unranked, Ethan's call).

## Round log
| Round | Date | Guests | Money | Seating | Notes |
|---|---|---|---|---|---|
| 0 | 14 Dec 2026 | 8 | 8 | 6.5 | One seat, before first fix pass, different rubric (not comparable) |
| 1 | 14 Dec 2026 | 7.3 | 7.4 | 7.3 | Four seats, this rubric: the baseline |
| 2 | 14 Dec 2026 | 7.4 | 7.6 | 7.6 | After round one (trust, phone, access) |
| 3 | 14 Dec 2026 | 7.6 | 7.7 | 7.6 | After round two (family and words); seat 3 carried |
| 4 | 14 Dec 2026 | 7.8 | 7.8 | 7.5 | After round three (delight); all four seats |
| 5 | 14 Dec 2026 | 8.0 | 7.8 | 7.9 | After round four; all four seats |
| 6 | 14 Dec 2026 | 8.0 | 8.1 | 7.9 | After round five; all four seats |
| 7 | 14 Dec 2026 | 7.9 | 8.1 | 7.9 | After round six; all four seats; plateau |
