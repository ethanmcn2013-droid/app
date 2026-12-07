# W3 · Motion

Baseline: `gift/gift-h.html` at `89742348`. Every line number below is at that commit. W0, W1, W5a, W4 pass 0
and W2 land before the main passes of this workstream (PLAN.md section 5), so find each place by its
function name; the line number is a cross-check only. Review: `gift/review-r1/REVIEW.md`. Reviewer returns: `gift/review-r1/reviewers/motion.json`
and `rules.json`. In this spec "the builder" is whoever builds from it and "the reviewer" is whoever reviews
the build; files this workstream writes into the repository use those two words and never a model's name.

## 1. Outcome

Every large move in the piece has weight and every small one can be followed, and one table of limits
(4.1) says what that means in numbers for all six workstreams. On the desk the envelope rises over 900, the
square is in the air while the envelope forms, and it lands at the same 1000 ms contact as today; the
effects of the landing leave the seal in order of distance and are over inside 400. The phone mint has a
flight again and ends at 900. The turn is one continuous curve with no kink at edge-on and a first frame
that moves, it never enters the words at any size, and a second press slows the card before it comes back.
The start hand-off is a sheet of the object's own paper that keeps its proportion, corners and edge until
it is the page, with no blank frame, and the seal travels whole from the card to the next page. No ladder
value, curve or time budget changes, and the gate measures all of it.

## 2. Findings owned

| Review | Reviewer id | What | Where it is closed |
|---|---|---|---|
| 15 | MO-02 | Large moves snap: the envelope's rise at 4,595 px/s; the print sheet | 4.1, 4.3, 4.4, 4.10 |
| 15 (the fall) | MO-02 | The envelope's fall on the couple's page, reported at 4,880 px/s | W2 builds it; it must pass L1 in 4.1 |
| 16 | MO-03 | The square's flight cannot be followed; it hands over while drifting; it crosses a sentence | 4.3 |
| 26 (the phone's flight only; W1 owns the finding) | MO-05 | No flight on the phone | 4.4, on W1's compact shelf |
| 28 | MO-04 | The turn's two velocity kinks; a dead first 150 ms; no keyboard press answer | 4.6 |
| 4 (the turn's half only) | MO-06 | The turning card enters the words and controls | 4.6, "Room for the turn" |
| 7 (motion half) | MO-08 | Start is a flat white rectangle with a blank frame | 4.8 |
| 2 (one path only) | MO-07 | Start pressed in the middle of a turn jumps. Start pressed in the middle of the opening is ended by W2's tail (W2 4.12); this spec carries the seal across and holds the tail to L1 and L2 | 4.8 |
| 12 (turn, mint, start) | MO-09 | Reduced motion forms | 4.11 |
| minor | MO-10 | The reversal flips velocity in one frame | 4.7 |
| minor | MO-13 (the show view's half) | The view turned to the couple opens on empty ink | 4.9 |
| minor | MO-14, R07 (the seal's press only) | The seal's press animates box-shadow | 4.10 |
| minor | R04 | The phone mint ends at 940 against 900 | 4.4, 4.5 |

Ideas and decisions carried: idea E (a throw the eye can follow and one wave from the landing; no tumble and
no ghost trail). Idea B, across one border: the square travels whole from the couple's page to the sign-up
still (4.8). Decision 3 (no change to budgets or ladders; venue moments at 1400 or under).

Not owned, and named so nobody does them twice:

- MO-12, the email's image: W5b owns all of it, the seal's lift included (W5 4.13; PLAN.md section 8, J20).
  It must pass L2 and L5 of 4.1. Nothing in this spec touches `playEmail`.
- MO-13, the caption half: the handover no longer turns a card (W5 4.7), so the fault is designed away
  there. This spec builds nothing in that act and states no figure for it (4.9).
- MO-14 and R07 for buttons, the text link, the field, the Copy check and the `visibility` keyframe: W1
  (W1 4.11). The rule is read strictly: opacity and transform only, for animations and CSS transitions
  alike. This spec restores none of what W1 removes and does not touch `.chk-w`.
- MO-07 for a scroll or a touch during the opening, the tail that ends an opening when Start is pressed
  (W2 4.12), MO-11, and the redeem timeline: W2. Its moves are bound by 4.1.
- The seat's place and size on the card (W4), and the turn control's words and place in the page (W1 and
  W4). This spec lands on `__gift.sealSeat()` and presses `[data-turn]`, whatever they are.

## 3. Source map

| Function or rule | Lines | Today | Change |
|---|---|---|---|
| `LADDER`, `A()`, `fade()` | 865, 881 to 890, 891 to 897 | Every animation goes through these; `A()` throws off the ladder and uses one of two curves | New helpers `bezier()`, `TRAVEL_AT`, `sm3`, `sm5`, `byLength()`, `sampled()` and the list `SAMPLED` are added beside them and call `A()`. `A()` gains one guard: more than three keyframes without a listed path name throws (4.2) |
| `pauseAt()` | 920 to 922 | Pauses every animation in the document, free ones included | Unchanged. `at(ms)` therefore already reaches the turn |
| `still()` and its listeners | 925 to 933 | Any key but Tab, any press, any wheel settles the moment | Unchanged here. W2 makes it return on the couple's scenes |
| `SH` | 1432 to 1436 | Three box-shadow strings the seal's press animates between | Deleted by W4 pass 0 (W4 4.3 item 5), before this workstream's main passes. Nothing to do here (4.10) |
| `playMint()` | 1437 to 1502; `T` at 1441 to 1442, `hit` at 1443 | Desk: rise 560, flap 560 from 220, lift at 140, a dead hold, flight 560 from 420, hand-over at 920 while the flight ends at 980, contact 1000. Phone: rise 360, flap 360, land 460, ends 940 | Re-timed (4.3, 4.4, 4.5) |
| `flight()` | 1503 to 1531; early return at 1506; the ampersand at 1523 and 1530 | A quadratic path of 9 samples at even offsets on `--travel`; returns early when the seat is off screen | Rewritten: a path of even length, sampled every 10 ms and placed in time, an exact hand-over, a start that never pops (4.3, 4.4). The ampersand's animation is deleted |
| `sealHTML()`, CSS `.seal`, `.fly .seal` | 1181; 361 to 368 | One box-shadow per state | The shared seal structure with two shadow layers (4.10). W4 pass 0 builds it (plan step 9); this spec cross-fades its two layers and builds none of it |
| `seatKinds()`, `shelfHTML()` | 1291 to 1309 | One `[data-new-seat]`, one `[data-next-seat]`, each seat with `data-seat` counted from 0 | `shelfHTML(true)` marks the new seat's neighbours with `data-near` (4.5). There is always exactly one shelf (W1 4.9) |
| `playPress()` | 1588 to 1604 | Paints the pressed page, turns the card with `turnAnim`, kit rows at 80 plus 40 each | Untouched. It is W5a's (W5 4.7), which lands at plan step 7, before this workstream's passes A and B (4.9) |
| `openShow()` | 1606 to 1620; the animation at 1616 | Contents fade and rise over 400 on `--travel`, so the first 120 ms are empty | Opacity 140 on `--ease`; the rise stays 400 on `--travel`, as the brief has it (4.9) |
| `playPrint()` | 1669 to 1674 | The sheet travels its whole height in 900 | Starts half out (4.10) |
| CSS `.lift` | 172 | `perspective: 1600px` at every size | 2400 under 768 wide (4.6) |
| `turnAnim()` | 1832 to 1844 | Four keyframes, 76 deg at offset 0.28 and 104 deg at 0.72, under one `--travel` easing; the lift scales to 1.03 | Rewritten as a sampled angle path with companions that follow the angle; the lift no longer scales (4.6) |
| `reducedTurn()`, CSS reduced faces | 1845 to 1849; 192 to 194 | Both faces fade at once | The incoming face fades in over the opaque outgoing one; adds `.face.is-in { z-index: 1 }` (4.11) |
| `setHint()` | 1863 to 1873 | Swaps the two stacked hint sentences at a given time | Unchanged. It is called with the computed crossing time |
| `turn()` | 1874 to 1892; `half` at 1877; `reverse()` at 1881 | `TURN` is an array of animations; a second press calls `reverse()` on them | `TURN` becomes `{ anims, f, d }`. No `reverse()`. A second press starts a new path from the current angle and speed (4.7) |
| `startHTML()`, `playStart()` | 1898 to 1906, 1907 to 1935 | A white box scales unevenly from the card to the page in 560 from 140; the stand-in fades in at 700 | `playStart()` is rewritten (4.8). In `startHTML()` only the sheet, the ground and the hooks change; the stand-in's own markup is W5b's. W1's changes there (the leaving page inert, focus moved, `.su` in flow) and W2's three call sites (`leavingHTML()`, `paperSource()`, `tailOpen()`; W2 4.12) are kept |
| CSS `.su`, `.leave`, `.paper` | 549, 568, 569 | White stand-in; a flat white `.paper` with origin 0 0 | `.su` loses its own ground to `[data-su-bg]`; `.paper` becomes a sheet (4.8) |
| Card press answer | 2083 to 2095 | 80 ms give on pointer down only | Keyboard gets the same answer (4.6) |
| `play()`, `replay()`, `window.__gift`, boot | 2004 to 2013, 2014 to 2032, 2105 to 2112, 2114 to 2127 | `?at=` plays mint, redeem, print, email, gone | Adds `press()`, `start()`, `reverseAt()`, `motion` (keeping W2's `open` key in it), and `?at=` for flipped, handover and start (section 6) |

## 4. Design

### 4.1 The limits the gate enforces

This table is the single source for speed in the piece. `gift/gate/limits.json` holds these numbers under
W0's key names (W0 4.8; step 2 of section 5 confirms the values and adds the few keys that are new), W0's
speed and turn assertions read them, and W2's opening and W5's moves are built to them. Where another spec states a different speed, this table governs.

How they are measured. The moment is started, paused with `__gift.at(ms)` every 10 ms, and the element's
box or matrix is read. Speed is the movement of the box's centre between two neighbouring samples divided
by 0.01 s. An object's length along its travel is `E = (w * |vx| + h * |vy|) / |v|`, its box projected on
its direction of travel; for a vertical move that is its height. The gate reads each element's own size,
so the limits follow any size W1 or W4 change.

| Id | Limit | Reason, in one line |
|---|---|---|
| L1 | A translating object whose shorter side is 160 px or more never moves faster than `6 * E` px/s, and never faster than 3,200 px/s | At 60 Hz it is then redrawn within a tenth of itself each frame, so frames fuse into one moving sheet; past 53 px a frame a white edge on ink breaks into bars |
| L2 | An object whose shorter side is under 160 px never moves faster than 1,200 px/s, and never further in 16.7 ms than 0.6 of its own width at that moment | 1,200 px/s is about 30 degrees of visual angle a second at desk and phone distances, the ceiling of smooth pursuit; 0.6 keeps successive frames overlapping |
| L3 | A hinged part (a flap) never turns faster than 1,050 deg/s. The card's turn never faster than 300 deg/s; a reversal never faster than 320 | The mint's flap at 1,016 deg/s was read as a soft close; the couple's flap at about 1,400 was not seen at all |
| L4 | A sheet that grows to become the page keeps its proportion within 0.5 percent and never grows more than 15 percent in 16.7 ms. L1 does not apply to its edges; its centre obeys L1 | It must read as one sheet coming closer, never as a wipe or a stretched slab |
| L5 | A story move takes at least 160 ms between 10 and 90 percent of its change. A strike of 80 or less is exempt if the striking object is within a tenth of its path from the surface for the 80 ms before it | 160 ms is ten frames at 60 Hz and four in a 25 fps recording; under that the eye gets a before and an after and no move |
| L6 | Within a story move, between two neighbouring 10 ms samples the speed changes by no more than 20 percent of that move's peak, and it never reverses. The turn is held tighter: 20 deg/s. A reversal of the turn is the one move that may change sign, and its step is at most 110 deg/s | A step in speed is seen as a hitch; this is the measured form of "no velocity flips" |

Story moves, for L5 and L6: the envelope's rise, the flap, the square's flight, the turn, the hand-off
sheet, the seal's travel to the sign-up still, the print sheet, and on the couple's side (W2) the flap
opening, the card rising, the seal's travel to the card and the envelope leaving. Not story moves: a press,
a give, and any lift, arrival or nudge on `--ease` that moves its object 24 px or less. W2's seal lifting
10 px in 560 is therefore not one, and stands. The show view's 16 px rise stays on `--travel`, as the brief
has it; it is not a story move either, so L6 does not apply to it (4.9; PLAN.md section 8, J18).

L1 by viewport class, at the baseline sizes (the gate computes it from the box it finds):

| Width | Envelope | Card | Small objects |
|---|---|---|---|
| 1380 and wider (XL) | 542 long: 3,200 px/s | 496: 2,976 | 1,200 |
| 768 to 1379 (M) | 452: 2,712 | 418: 2,508 | 1,200 |
| under 768 | S, 305: 1,830 | S, 282: 1,692; the couple's M card: 2,508 | 1,200 |

What the two curves allow. `--travel` peaks at 4.95 times its average speed, at 48 percent of its time, and
covers 10 to 90 percent of its distance in 34 percent of its duration. `--ease` starts at 4.35 times its
average. So for a two-keyframe move on `--travel`:

| Duration | Small object, longest travel (L2) | Large object, longest travel (L1) | A hinge, most degrees (L3) | 10 to 90 percent takes | L5 | L6 step |
|---|---|---|---|---|---|---|
| 360 | 87 px | 0.44 E, at most 233 px | 76 | 123 ms | fails | 27 percent, fails |
| 560 | 136 px | 0.68 E, at most 362 px | 119 | 191 ms | passes | 18 percent |
| 900 | 218 px | 1.09 E, at most 582 px | 191 | 307 ms | passes | 11 percent |

Three consequences bind every workstream:

1. A large object that travels its own length takes 900.
2. A small object that must go further than this table allows travels on a sampled path (4.2), whose peak
   is exactly `1.875 * length / duration`: at most 230 px in 360, 256 px in 400, 358 px in 560, 576 px in
   900. Only the paths named in 4.2 may do this.
3. A move that fits no row does not travel. It is an opacity cross-fade of 220 between its two places.

For W2, worked from its own draft so nothing is left to interpret: the seal's 330 px to the card in 900 on
the plain curve peaks at 1,815 px/s and fails L2, so it is the sampled path `seal-home` (688 px/s). A flap
lying back 90 degrees takes 560 (796 deg/s), not 360 (1,238). Version B's flap and dip are W2 4.8's
(`hold-flap`, `hold-dip`): they are sampled in the exploration file `gift/explore/open-b.html` only, are
stated in pack 1 as B's cost, and join the list of 4.2 only if B is picked. The card's return in W2's tail
(W2 4.12) is the sampled path `card-home`, at most 230 px in 360. An envelope leaving may fall 1.09 of its
height in 900 (493 px for M, 332 for S) and the card may rise 0.68 of its height in 560 (284 for M, 192 for
S). No exception to L1 to L6 is granted to any version.

### 4.2 A path placed in time, and the closed list of them

The baseline already bends time with keyframes: the turn puts 76 degrees at offset 0.28, and the flight is
9 samples of a parabola. Both are rough, and the turn's roughness is finding 28. This spec keeps the
practice, makes it exact, and closes the list of where it may be used.

- A sampled path has one keyframe every 10 ms of its duration.
- The keyframe for time fraction tau (0 to 1) sits at offset `TRAVEL_AT(tau)`, the value of the `--travel`
  curve at tau. Under the `--travel` easing that keyframe is then reached at exactly tau. The animation
  still reports a ladder duration and the `--travel` curve, so `A()`'s guard and the ladder test hold.
- The path's delay is a multiple of 10, so `__gift.at(ms)` lands on keyframes.
- Every other move in the file has two keyframes, or three for a give that returns (exactly three only
  where the first and last are equal; PLAN.md section 8, J21), and runs on a plain curve.
- Between two neighbouring samples a sampled path is `linear`: `sampled()` sets `easing: "linear"` on every
  keyframe it builds, and the whole effect runs on `--travel`. MOT-15 allows `linear` between samples on an
  animation whose id is `path:<name>` (J21).

**The list.** `var SAMPLED = ["turn", "turn-back", "flight", "seal-home", "seal-start", "seal-in", "card-home"];`

| Name | The path | Owner | Duration |
|---|---|---|---|
| `turn` | The card's turn and its four companions | W3, 4.6 | 900 |
| `turn-back` | A second press, and the turn finishing under the hand-off sheet | W3, 4.7, 4.8 | 360, 560 or 900 |
| `flight` | The square from the shelf to the flap | W3, 4.3, 4.4 | 900; 400 under 768 |
| `seal-home` | The seal from the envelope to its place on the card | W2 4.7 row 10 | 900 in the kept form and 560 in the no-seat form |
| `seal-start` | The seal from the couple's page to the sign-up still | W3, 4.8 | 900 |
| `seal-in` | The square arriving inside the plan. Always sampled | W5b, W5 4.9 | 360 or 560 |
| `card-home` | The card's return to its place in W2's tail, when Start is pressed during the opening. At most 230 px | W2 4.12 | 360 |

These are the turn and the journeys of the one square, which are the brief's own examples for `--travel`,
and the card's one short return under W2's tail (PLAN.md section 8, J1 and J2). There are seven names and
one signature for every caller: `sampled(name, el, d, delay, fn, o)`. It throws on a name that is not on the
list. Each animation it makes carries
`id = "path:" + name`. `A()` throws on more than three keyframes unless `sampled()` called it. No other
path is added without a new row here and in section 10. Version B's `hold-flap` and `hold-dip` live only in
`gift/explore/open-b.html`, whose own list carries them; if the founder picks B at pack 1 they are added
here, to `SAMPLED` and to `paths.allowed`, before W2 B1 (J2).

Why this and nothing simpler: a two-keyframe turn of 180 degrees on `--travel` in 900 peaks at 990 deg/s
and passes 76 to 104 degrees in 28 ms; a 177 px flight on `--travel` in the phone's 400 ms peaks at 2,190
px/s. No ladder duration fixes either inside its budget. Checked against the code, the reviewer's "16 or
more keyframes" at even offsets would not work: `--travel` reaches offset 0.0625 only at 240 ms of 900, so
the first segment would still hold the dead start.

### 4.3 The mint on the desk and tablet (768 wide and over): 1400, contact at 1000

`T = { rise: 900, flapAt: 340, flapD: 560, flapFrom: 115, fly: 20, flyD: 900, land: 920, seat: 200, given: 280, ping: 400 }`,
`hit = land + 80 = 1000`. `W = { near: 16, ring: 32, roll: 72, row: 112 }` are the wave's delays after `hit`.

| # | Element | Property | From, to | Duration | Delay | Curve | Against baseline |
|---|---|---|---|---|---|---|---|
| 1 | `[data-made]` | opacity, translateY | 0 and 8 px, to 1 and 0 | 220 | 0 | ease | same |
| 2 | each layer of the envelope: `.o-body`, `.o-flap`, `.o-liner`, `.o-sealb` | translateY | stage height, to 0 | 900 | 0 | travel | was 560 |
| 3 | `.o-liner` | opacity | 0 to 1 | 140 | 80 | ease | same |
| 4 | `.of-hinge` | rotateX | 115 to 0 deg | 560 | 340 | travel | delay was 220 |
| 5 | `.ol-hinge` | rotateX | -65 to -180 deg | 560 | 340 | travel | delay was 220 |
| 6 | `.of-bands` | opacity | 0 to 1 | 140 | 760 | ease | same rule: flapAt + flapD - 140 |
| 7 | `[data-fly]` | opacity | 0 to 1 | 140 | 0 | ease, backwards fill | same |
| 8 | `.fly-x` | translate along the path | seat to seal | 900 | 20 | sampled, `flight` | was 560 from 420 |
| 9 | `.fly-l` | translateY, scale | lifted 6 px and 1.15 in the first fifth, home by the end | 900 | 20 | sampled, `flight` | was two animations |
| 10 | `.fly-s` | scale | seat size to 1.08 of seal size | 900 | 20 | sampled, `flight` | was 560 from 420 |
| 11 | `[data-fly]` | opacity | to 0 | 0 | 920 | forwards fill | same |
| 12 | `[data-new-seat] .was-next` | opacity | 1 to 0 | 140 | 200 | ease | delay was 280 |
| 13 | `[data-new-seat] > b` | opacity | 0 to 1 | 220 | 280 | ease | delay was 420 |
| 14 | `.seal.is-w` | opacity | 0 to 1 | 0 | 920 | | must not change |
| 15 | `.seal.is-w` | scale | 1.08 to 0.94 | 80 | 920 | travel | must not change; box-shadow removed from the keyframes |
| 16 | `.seal.is-w .seal-sh.is-up` | opacity | 1 to 0 | 80 | 920 | travel | new, replaces the shadow keyframes |
| 17 | `.seal.is-w` | scale | 0.94 to 1 | 140 | 1000 | ease, forwards fill | must not change |
| 18 | `.seal.is-w .seal-sh.is-rest` | opacity | 0 to 1 | 140 | 1000 | ease | new |
| 19 | `.ping` | opacity 0.9 to 0, scale 1 to 2.4 | | 400 | 1000 | ease, no fill | must not change |
| 20 | `.o-arr` | scale | 1 to 0.985 | 80 | 960 | travel | must not change |
| 21 | `.o-arr` | scale | 0.985 to 1 | 360 | 1040 | ease, forwards fill | must not change |
| 22 | `.obj-light`, `.obj-glow` | opacity | 0.55 to 1, 0.4 to 1 | 400, 360 | 1000 | ease | must not change |
| 23 | each `[data-near]` seat | scale | 1, the give at offset 0.3, 1 | 220 | 1016 | ease, no fill | new |
| 24 | `[data-next-seat]::after` | opacity 0 to 1, scale 1.4 to 1 | | 360 | 1032 | ease | delay was 1000 |
| 25 | `[data-roll]`, `.lg .lab b`, `.fig`: old up, new up | translateY | one line | 220 | 1072 | travel | delay was 1000 |
| 26 | `[data-old-n]`, `[data-new-n]` | opacity swap | | 0 | 1072 | | delay was 1000 |
| 27 | `[data-new-row]` | opacity, translateY | 0 and -12 px, to 1 and 0 | 220 | 1112 | ease | was 360 from 1016 |
| 28 | `[data-cap]` | opacity | 0 to 1 | 220 | 1000 | ease | same |

Rows 15, 17, 19 to 22, 25 and 28 keep the baseline's keyframe values exactly; read them from the file as it
stands and change only what the last column says. The ampersand's animation in `flight()` (1530) is deleted
here: W4 pass 0 took the glyph off every seal and left this one line for this pass (W4 4.3 item 5; PLAN.md
section 8, J4). Rows 16 and 18 are the two contact lines W4 pass 0 wrote on the baseline's times; this table
is their authority for the seal's shadow at contact, and pass A retimes them without rebuilding them; W4's
contract sets no fill mode on them (PLAN.md section 8, J36). Row 18 runs on `A()`'s default fill, not on
`forwards` alone, so the resting layer is at 0 until 1000. If the seal's two shadow layers are missing when
this workstream builds, it stops and reports (4.10).

The total, proved: the last to end are the give-back (1040 + 360 = 1400) and the ping (1000 + 400 = 1400).
The ring ends at 1392, the row at 1332, the digits at 1292, the neighbours at 1236, the flight at 920, the
flap at 900 (340 + 560) and the rise at 900.

What the eye gets, with the numbers at 1440 x 900 (seat centre 1196, 380; seal centre 868, 346; chord 330;
path 350):

- **0 to 220.** The words change. The square in the ringed seat turns solid and lifts. The pocket's top edge
  has crept 27 px.
- **285 to 592.** The pocket closes over the card from the bottom up: 10 to 90 percent of 542 px in 307 ms,
  peak 2,981 px/s at 429 ms (5.5 lengths a second; L1 allows 3,200). The card does not move.
- **242 to 698.** The square leaves along its own row and crosses in one low arc: 10 to 90 percent of its
  path in 456 ms, peak 729 px/s at 470 ms, 12 px a frame for a square then about 50 px wide. At 500 ms it is
  56 percent along its path and the envelope is 76 percent up: in the air while the envelope forms.
- **567 to 700.** The flap comes through edge-on at about 567 and swings shut, peak 1,016 deg/s; 13 degrees
  are left at 700 and none at 900. While it is open its point never rises above the envelope's own resting
  top edge (at 500 the envelope is still 128 px low and the point stands 63 px above the hinge).
- **700 to 920.** The square comes down the last 34 px onto the flap's point at 1.08, its shadow wide, while
  the envelope finishes under it. At 780 it is within 3 percent of its end. The flight ends at 920 exactly,
  at rest and on the seal's centre, so the hand-over at 920 moves nothing.
- **920 to 1000.** The press. **1000.** Contact, and the wave (4.5).

**The flight's path.** It leaves along the shelf's row and lands from above. With `dx, dy` from the seal's
centre to the seat's centre, the path is a cubic through four points, written relative to the seal:
`P0 = (dx, dy)`, `P1 = (0.6 * dx, dy)`, `P2 = (0.25 * dx, min(dy, 0) - rise)`, `P3 = (0, 0)`,
`rise = clamp(0.3 * |dx|, 24, 96)`. At 1440 that is a rise of 96 and an apex 35 px above the seal's centre.
Because it leaves level, the square is still on its own row while it is under the year's column: its top is
never above y 324 there, where "23 of 80 given" ends near 285. The baseline's arc crossed that sentence.

**Even length, then placed in time.** `byLength()` (section 5) measures the cubic in 200 steps so that the
square can be put at any share of the path's length. Progress along the length is `u = sm5(tau)`,
`sm5(x) = x*x*x*(x*(6*x - 15) + 10)`: zero speed and zero acceleration at both ends, and a peak of exactly
`1.875 * length / duration` at the middle. That is the peak this spec states and the gate checks.

**The lift.** `k = tau < 0.2 ? sm3(tau / 0.2) : 1 - sm3((tau - 0.2) / 0.8)`, `sm3(x) = x*x*(3 - 2*x)`,
drawn as `translateY(-6k px) scale(1 + 0.15k)`.

**The size.** `size = max(s0 + (1.08 - s0) * u, min(1.08, 2 * step / sealWidth))`, where
`s0 = seat width / seal width` and `step = length * 30 * tau^2 * (1 - tau)^2 * 16.7 / duration` is how far
the square moves in one frame at that moment. The second term is a floor: the square is never narrower
than twice what it moves in a frame, which is L2's second clause with room to spare. On the desk the floor
never binds (the square moves 12 px a frame at most and is never under 24 px wide). On a phone it does
(4.4).

**A path that would be too long.** `cap = 1200 * flyD / 1875` px (576 at 900, 256 at 400). If the path's
length is over `cap`, the square starts on the path at the point that leaves exactly `cap` to travel:
position at share `s1 + (1 - s1) * u`, `s1 = 1 - cap / length`, and `step` uses `cap` for `length`. Row 7
already fades it in over 140, so it appears in the air and never pops. The same rule covers a seat that a
visitor has scrolled far away. At every gated size the path is under the cap and the square starts on its
seat (W3-09).

**If the gate's collision test fails at a size** (W3-08: the flying square over a word), lower `rise` for
that width class in steps of 8, down to 24, and record the value in the notes. If it still fails at 24,
stop and report the measured overlap. Change nothing else, and never a time.

The reviewer's alternative for the rise, "halve the distance: the pocket rises half its height from behind a
clip while the card settles into it", was checked against the layout and is not adopted. The card on `give`
sits exactly where it sits inside the sealed envelope (`.co` pads 36 and `.co.is-give` pads 59 at XL, 36 and
53 at M; the difference is the envelope's margin round the card), and the pocket must start wholly below
the object's foot, so the relative travel is the envelope's height whatever is moved. Halving it needs a
second large object to move, or the envelope to appear half risen in the first frame. 900 on the ladder is
the review's other fix and is the one used.

### 4.4 The mint on a phone (under 768 wide): 900, contact at 500

`T = { rise: 0, flapAt: 0, flapD: 560, flapFrom: 90, fly: 20, flyD: 400, land: 420, seat: 100, given: 180, ping: 360 }`,
`hit = 500`. Contact moves from 540 to 500 so that the same wave fits inside 900 (R04).

| # | Element | Property | From, to | Duration | Delay | Curve |
|---|---|---|---|---|---|---|
| 1 | `[data-made]` | opacity, translateY | as desk | 220 | 0 | ease |
| 2 | `.o-cam` | opacity | 0 to 1 | 140 | 0 | ease |
| 2b | `.o-cam` | translateY | 24 px to 0 | 360 | 0 | ease |
| 4 | `.of-hinge` | rotateX | 90 to 0 deg | 560 | 0 | travel |
| 5 | `.ol-hinge` | rotateX | -90 to -180 deg | 560 | 0 | travel |
| 6 | `.of-bands` | opacity | 0 to 1 | 140 | 420 | ease |
| 7 | `[data-fly]` | opacity | 0 to 1 | 140 | 0 | ease, backwards fill |
| 8 to 10 | `.fly-x`, `.fly-l`, `.fly-s` | as desk | | 400 | 20 | sampled, `flight` |
| 11 | `[data-fly]` | opacity | to 0 | 0 | 420 | forwards fill |
| 12, 13 | seat ring, seat outline | as desk | | 140, 220 | 100, 180 | ease |
| 14 to 18 | the seal and its shadow layers | as desk | | 0, 80, 80, 140, 140 | 420, 420, 420, 500, 500 | as desk |
| 19 to 22 | ping, give, give-back, light and glow | as desk | | 360, 80, 360, 360 | 500, 460, 540, 500 | as desk |
| 23 to 27 | neighbours, ring, digits, count, row | as desk | | 220, 360, 220, 0, 220 | 516, 532, 572, 572, 612 | as desk |
| 28 | `[data-cap]`, if the phone draws one | opacity | 0 to 1 | 220 | 500 | ease |

There is no row 3: the liner is not seen on a phone before the flap covers it. Rows 2 and 2b are two
animations on one element with different properties (opacity, transform), which is allowed; two transform
animations on one element are not.

The total, proved: give-back 540 + 360 = 900. Ring 892, ping, light and glow 860, row 832, digits 792,
neighbours 736, flap 560, flight 420.

- The envelope does not rise on a phone. The card is in a different place on `give` there, so there is no
  card to close over, and a 305 px rise in the time before contact would break L1 at any ladder duration
  that fits (2,696 px/s in 560 against 1,830). The envelope arrives as one object in the way every object
  arrives, and its flap swings shut from edge-on, so nothing pokes above it into the words. No `is-clip` on
  a phone. The arrival is on `.o-cam`, never on `.o-arr`, which the give needs.
- The flap peaks at 796 deg/s, is within 3.9 degrees of shut at 420 and shut at 560. The seal sits on the
  hinge line, so at the hand-over it is under 1 px from its rest. This is accepted; do not shorten the flap
  to 360 (1,238 deg/s, L3).
- **The flight at 390.** The source is the one shelf's new seat, which W1 puts beside the envelope with 9 px
  squares (7 px under 390 wide). The path, the profile, the lift and the size rule are 4.3's with `flyD`
  400. From W1's predicted layout at 390 x 664 (seat centre about 288, 556; seal centre about 128, 518) the
  chord is 165 px, the path 177 px, and the peak `1.875 * 177 / 0.4` = 830 px/s at 220 ms. 10 to 90 percent
  takes 202 ms (120 to 322). For the last 80 ms before 420 the square is within 6 percent of its end. The
  size floor binds from about 80 to 280 ms: the square is 22 px wide by 140 ms and 29 px at its fastest,
  when it moves 14 px a frame, so it never moves more than 0.45 of its width in a frame (L2 allows 0.6).
  Without the floor a 9 px square would move 0.67 of its width. At 360 wide: path about 158 px, peak 740.
  The square is predicted to pass about 5 px clear of the unit's words; that figure comes from W1's
  predicted layout and W3-08 is what settles it.
- The path may be up to 256 px long before the cap of 4.3 shortens it. W1's layouts keep it under that at
  every gated size; W1 changes no time and this spec changes no layout.

### 4.5 The wave from contact

One cause, then its effects in order of distance from the seal. Each step between neighbours is 16 or 40.

| After contact | What | Where | Duration | Ends after contact |
|---|---|---|---|---|
| -40 | The envelope starts to give | on the seal | 80, then 360 back from +40 | +400 |
| 0 | The seal meets the paper and rebounds; one ring leaves it; the light warms | on the seal | 140; 400 (360 on a phone) | +400 |
| +16 | The nearest squares give | the shelf, beside the seat that emptied | 220 | +236 |
| +32 | The ring closes on the next square | the shelf | 360 | +392 |
| +72 | 57 rolls to 56; the legend, "24 of 80" and the rail count follow | the numeral | 220 | +292 |
| +112 | The register writes its line | the register | 220 | +332 |

- **The nearest squares.** `data-seat` counts from 0 and the shelf is ten wide (`shelfHTML`, 1301). For the
  new seat at index i, `shelfHTML(true)` writes `data-near` on the seats i - 1, i - 10 and i + 10 that
  exist, leaving out i - 1 when i is a multiple of 10. The seat i + 1 is always the next seat and is left
  out: its answer is the ring. With the fixture (i = 23) the three are 22, 13 and 33: one outlined, one
  solid, one empty. Each gives by 2 px and comes back: `scale(g)` with `g = clamp(1 - 2 / tile width, 0.75, 0.92)`,
  that is 0.92 at 24 px, 0.9 at 20, 0.83 at 12, 0.78 at 9 and 0.75 at 7. Nothing changes place and nothing
  changes state.
- There is exactly one shelf in the page at every width (W1 4.9), so `[data-near]`, `[data-new-seat]` and
  `[data-next-seat]` each resolve once; the wave never plays twice.
- The register's line takes 220 where it took 360, so that it can come last and still land inside the 400.
- Reduced motion: 4.11.

### 4.6 The turn

**Why it stutters today.** `turnAnim` (1832) gives the angle four keyframes at offsets 0, 0.28, 0.72 and 1
and sets one `--travel` easing on the whole animation. A keyframe offset is a point on the eased progress,
so the angle is a straight line in each segment with a slope of 271 degrees per unit of progress, then 64,
then 271. The speed is that slope times the curve's own speed. Where progress passes 0.28 (385 ms) the
slope falls by a factor of 4.3 inside one frame, and where it passes 0.72 (485 ms) it jumps back. A model of
the code gives 777, 414 and 246 deg/s at 375, 385 and 395 ms, then 208, 575 and 675 at 475, 485 and 495,
and angles of 2.2 at 100, 5.4 at 150, 80.0 at 400, 96.1 at 450 and 164.5 at 650: the review's measurements
to a tenth of a degree. The largest step between two 10 ms samples is 367 deg/s. The dead start is the
curve's own: `--travel` has covered 2 percent at 150 ms, and 2 percent of 271 is 5.4 degrees.

**The fix.** One angle path, sampled every 10 ms (4.2, `turn`), no plateau. In degrees towards the back (0
is the front, 180 is the back), with tau the time fraction and d the duration in ms:

`a(tau) = a1 + (a0 - a1) * (1 - sm3(tau)) + v * (d / 1000) * tau * (1 - tau)^n`

A fresh turn uses `a0 = 0, a1 = 180, v = 91.42, n = 3, d = 900` (to the front: `180, 0, -91.42`). The last
term gives the card its speed at the press and fades by the end; 91.42 is chosen so that edge-on falls at
431 ms, the midpoint of the `--travel` curve, where the baseline's faces already exchange.

| Time, ms | 0 | 17 | 50 | 100 | 150 | 200 | 300 | 400 | 431 | 500 | 650 | 735 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Angle, deg | 0 | 1.7 | 5.5 | 12.6 | 21.3 | 31.3 | 54.8 | 81.3 | 90 | 109.0 | 147.3 | 164.5 | 173.9 | 180 |
| Speed, deg/s | 91 | 104 | 126 | 159 | 188 | 214 | 253 | 274 | 277 | 274 | 227 | 173 | 116 | 0 |

- Speed rises without a break to one peak of 277 deg/s at 445 ms and falls without a break to rest. The
  largest step between two 10 ms samples is 13 deg/s (the baseline's is 367).
- The first frame turns 1.7 degrees; 12.6 degrees by 100 ms (the baseline: 2.2).
- 76 to 104 degrees, where the painted edge shows widest, takes 102 ms (381 to 483). That is the baseline's
  hold, now earned by an even turn and not by braking.
- The last 250 ms cover 33 degrees (the baseline: 15.5). 10 to 90 percent takes 589 ms (133 to 722).

**Companions follow the angle,** sampled at the same offsets under the same path name, with `k = sin(a)`:

| Element | Keyframe at each sample |
|---|---|
| `.turn` | `rotateY(a deg)` |
| `.lift` | `translateY(-12k px)`; under 768 wide `translateY(-4k px)`. No scale |
| `.rest-edge` | opacity `max(0, 1 - min(a, 180 - a) / 24)` |
| `.obj-light` | `scaleX(1 - 0.45k)`, opacity `1 - 0.4k` |
| `.obj-glow` | `scaleX(1 - 0.6k)` |

All five are `free: true, fill: "none"`, as today. While any of them runs, `.obj` carries the class
`is-turning`; it is removed when the path finishes or is replaced. W4 may flatten the card at rest outside
that class, and when W4 moves the 3D rules it prefixes these keyframes with its own `translateZ`; the angle
path, the samples and the names do not change.

**Room for the turn (MO-06).** Under `perspective`, the edge of the card that swings towards the eye is
drawn taller. At edge-on a card of width w under perspective P is taller by the factor `P / (P - w / 2)`.
With the baseline's lift (12 px and 1.03) the couple's M card on a phone reaches 40 px above its resting
top and 16 px below its foot, and the review saw it enter the words. W1 gives the card 24 px of air above
and 16 px under its face on a phone. The gate asks for 4 px clear (W3-26), so the turn may reach 20 above
and 12 below. Three changes make it fit, computed from the tokens and to be confirmed by W3-26:

| | Baseline | Now | Reaches above, below |
|---|---|---|---|
| Under 768 wide, M card (296 x 418) | perspective 1600, lift 12 px, scale 1.03: 40, 16 | `@media (max-width: 767px) { .lift { perspective: 2400px; } }`, lift 4 px, no scale | 18, 10 |
| 768 to 1379, M card | 1600, 12 px, 1.03: 40, 16 | 1600, 12 px, no scale | 33, 9 |
| 1380 and wider, XL card (352 x 496) | 1600, 12 px, 1.03: 51, 27 | 1600, 12 px, no scale | 43, 19 |

On the desk the hint sits 26 px under the card's face, and the baseline's 27 px reached it; 19 clears it by
7. On a phone the near edge is still 6.6 percent taller than the card at edge-on and the far edge 5.8
percent shorter, so the turn still reads as a turn in depth. If W3-26 fails at a size after this, lower
that size's lift to 0, then raise the phone's perspective in steps of 400 up to 3200, and record what was
used. If it still fails, stop and report the measured reach. W1's layout is not changed for it, and
`limits.json` keeps `fit.airAbove` 24 and `fit.airBelow` 16.

**The edge-on time** is computed, not typed: `crossing(f, d)` returns the ms at which the path passes 90
degrees, by straight interpolation between the two samples either side, or 0 if it does not pass. For a
fresh turn it is 431. `turn()`'s `half` becomes this value, so the hint's sentences exchange at the real
crossing (today they exchange at 450 while the faces exchange at 431).

**Press answer.** Pointer down gives the card to 0.985 in 80, as today (2083). A click that came from the
keyboard (`event.detail === 0`) on `[data-turn]` plays the same give and release on `.arrive` as one
animation of 220 on `--ease`: `none`, `scale(0.985)` at offset 0.36, `none`; `free`, no fill.

**Keyboard, screen reader, names off, long names.** Nothing in the contract changes: a real button with a
constant name, `aria-pressed` set at the press, `aria-controls="card"`, the hidden face `inert` and
`aria-hidden` at the press, the live sentence at the press, focus kept on the control, Enter and Space.
The control's place in the page and its words are W1's and W4's and are not touched. The path does not
read the card's content, so `?names=0` and the stress label turn identically.

### 4.7 A second press: the card changes its mind

`turn()` no longer calls `reverse()`. It must not: the new path leaves at 91 deg/s, so played backwards it
would arrive at 91 deg/s and stop dead. The reviewer's fix (a new 360 animation on `--ease` from the current
angle) was checked and is not adopted either: `--ease` starts at its top speed, so it would flip the
velocity harder, not softer.

On a press while a turn is running: read the running path's angle `a0` and speed `v` (deg/s, signed) at its
`currentTime`, cancel its animations, and start a new path (4.2, `turn-back`) to the other face with the
same formula:

- `a1` is 0 or 180; `dist = |a0 - a1|`.
- `d = 360` if `dist <= 60`, `560` if `dist <= 100`, else `900`.
- `n = round(d / 60) - 1`, that is 5, 8 or 14. The carry term then spends itself in about 60 ms whatever d is.
- Companions as 4.6. `setFace`, `aria-pressed` and the live sentence as today. The hint swaps at
  `crossing(f, d)`; a crossing of 0 swaps it at once, as today.

The card keeps its speed at the press, slows to a stop in about 60 ms having carried on by at most 5.3
degrees, and comes back. Over every press time from 5 to 895 ms: the carry is 0.1 to 5.3 degrees, the
largest step between 10 ms samples is 87 deg/s (the baseline's is about 1,120, a full flip), and the return
peaks at 300 deg/s or under. A third press is the same rule applied to the path then running.

### 4.8 The start hand-off: a sheet that stays a sheet. 900

W5 owns what it lands on. This owns how it travels, including the square.

**The sheet.** A sheet of the object's own paper starts exactly over the thing the couple is looking at and
comes towards them, keeping its proportion, until it covers the page.

- What the couple were looking at is read before the page is repainted: W2's state on `.cp-page`
  (`data-cp-open`: `sealed`, `pressing`, `opening`, `out`, `settled`, read through W2's `openStateNow()`),
  the card's `data-face`, and whether a turn is running.
- The leaving page is painted sealed if the state was `sealed` or `pressing`, and settled otherwise. W2
  owns that paint: `startHTML()` nests W2's `leavingHTML(state)`, which calls its `coupleHTML` (W2 4.12).
- The source is `#card .o-body` if the leaving page is sealed, else `.face-back` if the face is the back,
  else `.face-front`. W2's `paperSource(card)` returns exactly this and is the one lookup used.
- DOM, in place of today's `<i class="paper" data-paper>` (1905):
  `<div class="paper" data-paper aria-hidden="true"><div class="paper-in" data-paper-in><i class="paper-ink" data-paper-ink></i></div></div>`.
- `.paper`: absolute, z-index 15, no ground, opacity 1, `transform-origin: 50% 50%`, pointer-events none;
  its left, top, width and height are the source's box, placed against `#app` as lines 1920 to 1922 do today.
- `.paper-in`: absolute, `inset: 0`, `overflow: hidden`, the source's own computed radius (copy it from the
  source; never compute one), ground `#ffffff` with
  `linear-gradient(158deg, #ffffff 0%, #ffffff 46%, #fafafa 72%, #f4f4f5 100%)` (the front face's, line
  178), and
  `box-shadow: inset 0 0 0 1px rgba(17, 17, 17, 0.05), 0 24px 56px rgba(15, 15, 16, 0.55), 0 2px 6px rgba(15, 15, 16, 0.5)`
  (the open envelope's drop, line 330). Opacity 0 at rest.
- `.paper-ink`: absolute, `inset: 0`, the back face's own ground (copy the computed `background-color` and
  `background-image` of `.face-back` as it stands, so it follows W4's cover), opacity 0 at rest. It is
  used only when the source is the cover.
- The scale is uniform: `S = 1.04 * max(view width / source width, view height / source height)`. The
  translate takes the source's centre to the view's centre, measured in viewport coordinates. 1.04 puts
  the sheet's rounded corners off screen at the end. The radius is never animated and never restated; the
  transform scales it. The view is the visible viewport: `document.documentElement.clientWidth` by the
  height of W1's `#svh` probe.
- The stand-in loses its own ground: `.su` has no background; `<i class="su-bg" data-su-bg>` (absolute,
  `inset: 0`, `#ffffff`, behind the content) carries it. `.su-band` is marked `data-su-late`. The wordmark,
  the headline, the paragraph and `.su-form` are each marked `data-su-in` (and, until W5b removes it,
  `.su-edge`). The stand-in's seal is marked `data-su-seal` and is not inside any `[data-su-in]`: on the
  baseline that is `.su-seal`, and W5b draws its own square with the same hook, outside every `[data-su-in]`,
  when it rebuilds the still (PLAN.md section 8, J5). This spec changes only motion and hooks on the
  stand-in; its markup is W5b's. All
  of these rest at opacity 1; the full-motion animations hold them at 0 by backwards fill, which `A()`
  already applies.

| At | Element | Property | From, to | Duration | Curve |
|---|---|---|---|---|---|
| 0 | the address changes to `?scene=start` (navigation begins; it is set at the press, as today) | | | | |
| 0 | `[data-start]` | scale | 0.98 to 1 | 80 | ease |
| 0 | every part of the leaving page that does not hold the object, and `[data-open-cap]` | opacity | 1 to 0 | 140 | ease |
| 0 | `.obj-light`, `.obj-glow` | opacity | 1 to 0 | 360 | ease |
| 0 | `[data-paper]` | translate, scale | none, to the view's centre and S | 900 | travel |
| 0 | every seal in the leaving page is hidden; `[data-fly-su]` is painted exactly over the one that showed | | a 0 ms swap | | |
| 0 | `[data-fly-su] .fly-x`, `.fly-s` | translate along a straight line; scale 1 to target width / source width | source seal to `[data-su-seal]` | 900 | sampled, `seal-start` |
| 0 | the flying seal's `.seal-sh.is-rest`, `.seal-sh.is-up` | opacity | 1 to 0, 0 to 1 | 220 | ease |
| 80 | `[data-paper-in]` | opacity | 0 to 1 | 140 | ease |
| 300 | `[data-paper-ink]`, from the cover only (held at 1 until then) | opacity | 1 to 0 | 360 | ease |
| 480 at the earliest | each `[data-su-in]`, in order (rule below) | opacity, translateY | 0 and 12 px, to 1 and 0 | 220 | ease |
| 680 | the flying seal's `.seal-sh.is-up`, `.seal-sh.is-rest` | opacity | 1 to 0, 0 to 1 | 220 | ease |
| 760 | `[data-su-bg]`, each `[data-su-late]` | opacity | 0 to 1 | 140 | ease |
| 900 | `[data-su-seal]` | opacity | 0 to 1 | 0 | |
| 900 | the flying seal, the leaving page and the sheet are removed | | | | |

The total, proved: the sheet and the seal end at 900; 760 + 140 = 900; 680 + 220 = 900; the latest word may
start at 680 and 680 + 220 = 900. Focus is where W1 put it at the press (`#head` of the stand-in).

- **The square travels whole.** Before the repaint, read the box of the one painted seal on the couple's
  page: the seal on the sealed envelope, or the seal resting on the card's front (W4's seat,
  `__gift.sealSeat()`), or, in the middle of an opening, wherever it then is. After the repaint,
  `[data-fly-su]` is a `.fly` wrapper of the object's size class holding a clone of that seal, placed on
  that box, and every seal in the leaving page gets `opacity: 0`. It travels a straight line to the box of
  `[data-su-seal]` with progress `sm5(tau)`, its scale going from 1 to `target width / source width` on the
  same progress, and ends on that box within 0.5 px. Its peak is `1.875 * distance / 0.9`: about 910 px/s
  for the 437 px from the card's corner at 1440 x 900, about 640 from the sealed envelope. If the distance
  is over 576 px (a window much wider than any gated size) it starts 576 px from the end and fades in over
  140 from 80. If no seal was showing (the cover, or a turn in progress) it starts on the box of the
  showing face's own square (`[data-own-square]` on the cover once W4 pass 2 has drawn it; until then the front
  seat's box mirrored across the card's centre line) and fades in over 140 from 80. If the founder declined
  the seat at pack 1.2 there is no seat element, no kept seal, and `__gift.sealSeat()` returns null (PLAN.md
  section 8, J6 and J26). From the opened front there is then no seal to carry: no `[data-fly-su]` is built,
  and the still's square `[data-su-seal]` fades in over 140 (from 760, with `[data-su-bg]`, so it is whole at
  900). The flight from `[data-own-square]` applies only from the back, and only once W4 pass 2 has landed
  it; in the declined form before then, from the back or in a turn, the still's square fades in the same
  way and nothing flies. From a front that keeps its seal and from the sealed envelope exactly one seal is
  painted at every instant of the hand-off.
- **When each word arrives.** A word may not show before the sheet is under it. For each `[data-su-in]`
  find its ready time: the first of 480, 520, 560, 600, 640, 680 at which the sheet's box contains the
  item's box with 2 px to spare. An item's box is the union of its element children's boxes, or its own box
  if it has none, so a full-width wrapper around centred words counts as its words. Sort the items by ready
  time, DOM order breaking ties; the k-th to start (k from 0) starts at the later of its ready time and
  `480 + 40 * k`, and never later than 680. The sheet's box at time t is known without measuring: with
  `p = TRAVEL_AT(t / 900)`, its centre is the source's centre plus `p` times the translate and its size is
  the source's size times `1 + (S - 1) * p`. At 1440 x 900 the centred headline starts at 480; a wordmark
  near the left edge waits until 600 or 640. Something centred is always ready at 480, at every size.
- "Every part that does not hold the object" is found by walking down from the leaving `.cp-page`: a child
  that contains `#card` is entered, a child that does not is added to the list. The buttons therefore fade
  with the words, and no element is faded twice. The "Open it" caption sits inside the object, so it is
  named in the table.
- Nothing inside the source is faded. The sheet fades in over it from 80 and is opaque at 220, so the
  printing goes under paper in one cross-fade of two layers.
- At 1440 x 900 from the XL card, S is 4.25. The sheet is 1.13 times the card at 200 ms, 1.76 at 367, 3.31
  at 480, 3.85 at 570, 4.20 at 760. Its fastest growth is 12.5 percent in a frame (L4 allows 15). On a
  phone S is between about 1.65 and 2.1 and the fastest growth is 7 percent or under. At 1920 wide the
  growth is 14.5 percent. Past about 2,000 px of window width it passes 15 percent; no gated size is that
  wide, and it is recorded in the notes as a known limit.
- The two frames the review caught: at 367 the screen shows a rounded sheet of card stock, 1.76 times the
  card, its edge and gradient intact, covering about two fifths of the screen, on a page whose words and
  buttons are already gone, with the seal in the air beside it. At 570 the sheet covers 94 percent of the
  screen and the headline is on it at 0.9 opacity. No frame is blank.
- From the cover the sheet grows in the cover's indigo to about twice the card and is nine tenths paper by
  430, before any word arrives. The cover is honoured, then becomes the page. For about 140 ms in between
  the sheet is a lilac mix of the two layers; this is the frame put to the founder in section 9.
- **Start pressed in the middle of a turn.** The sheet is always flat; only the card turns in 3D, so the
  brief's "a 3D transform is allowed for the turn" needs no wider reading. Read the running path's angle
  and speed before the repaint. Paint the leaving card on the nearer face (front if the angle is under
  90), and give that card one `turn-back` path (4.7's rule for `d` and `n`) from that angle and speed to
  that face, so the card carries on and settles; it never jumps. Pressed at 300 ms that is 54.8 degrees to
  0 in 360, peak 266 deg/s; pressed at 431, 560 and a peak of 252. The sheet starts over the face's
  resting box as usual. The leaving card's `.o-card` then fades 1 to 0 over 140 from 220, when the sheet
  above it is opaque, so no corner of a still-turning card shows past the sheet's edge.
- **Start pressed in the middle of the opening** (W2's states `opening` and `out`). One design (PLAN.md
  section 8, J1). The opening is W2's, so W2's tail ends it: `readPose()` before the repaint and
  `tailOpen(pose)` once the sheet is placed (W2 4.12). Every part the opening was moving finishes its own
  move at rate 1 inside `opening.tailMaxMs` (360): the envelope's parts by 220, the card home on the
  sampled path `card-home` by 360. This spec builds no second mechanism for this case: no `freeze()`, no
  still copy, no ghost layer, no cross-fade of two objects, no `hurry()`, no playback rate and no jump of
  `currentTime`. The seal is not the tail's. Before the repaint, read the box of whichever seal is painted
  (the flying seal in `.os-x` before `LAND` at 2020, the kept seal after). After the repaint, hide every
  seal in the leaving page in the same frame and fly the one clone from that box, as the table above says;
  the tail leaves `.o-sealb` and `.seal.is-k` alone. The address is set at the press and the total is still
  900 from the press. The tail's moves are W2's to build and this spec's to judge: no element may pass L1 or
  L2 during it, and exactly one seal is painted in every sample (W3-38). A press while the state is
  `pressing` leaves as `sealed` does, with no tail (W2 4.12).
- On the couple's scenes a key, a wheel or a press on the page does not land the hand-off (W2 4.12:
  `still()` returns there). It ends by itself at 900. `__gift.settle()` still lands it at once.
- `?names=0` and long names change nothing: every number is measured from boxes.

### 4.9 The handover press, and the view turned to the couple

The handover's act is W5's (W5 4.7): the envelope stays sealed, nothing lifts out and nothing turns. This
spec builds nothing in that act and asserts nothing about its caption. It states one fact and gives one
thing.

- **The press is W5a's.** It keeps the brief's 360, under the one key `budget.pressMaxMs` (W5 4.7; PLAN.md
  section 8, J10). W5a lands at plan step 7, before this workstream's passes A and B at step 11, so
  `playPress()` is already W5a's when they start. This spec states no figure for the press, changes
  nothing in `playPress()`, and carries no fallback for a card that still turns there.
- **A press with no timer.** `__gift.press()` paints the state before the press and plays the press in the
  same call, by calling `playPress()` as W5a built it, and `?scene=handover&at=ms` plays and pauses it
  (section 6), so the gate can step whatever W5's act is.

**Show to the couple** (`openShow`, 1616). `[data-show-in]` gets opacity 0 to 1, 140, ease, and
`translateY(16px)` to none, 400, travel, as two animations on the one element; both `free`, no fill. The
rise stays on `--travel` because the brief puts a view sliding in on that curve; it moves 16 px, it is not
a story move, and L6 does not apply to it (PLAN.md section 8, J18). Only the opacity changes curve, which is
what closes MO-13. The view's contents are at 0.5 opacity after
20 ms and above 0.9 at 80. It opens in 400 and closes in 220, as the brief says. W5a changes what the view
holds (W5 4.8), not how it opens; if W5a has already rewritten line 1616 to these values, leave it.

### 4.10 Smaller repairs

- **The seal's shadow, by layers (R07, MO-14).** The seal is one shared structure, built by W4 in its pass 0
  (plan step 9; W4 4.3) before this workstream's main passes and cited here, never restated under other
  names: `.seal` holding `<i class="seal-sh is-rest">`, `<i class="seal-sh is-up">` and `.seal-face`. At rest
  `.is-rest` is at opacity 1 and `.is-up` at 0; in a flying copy (`.fly .seal`) the other way round. This
  spec's animations cross-fade those two layers and never animate `box-shadow`. At the 80 ms of contact
  both layers are at 0: a seal pressed into paper casts no shadow. The raised layer's one name is
  `.seal-sh.is-up` and the resting layer's is `.seal-sh.is-rest` (PLAN.md section 8, J3); `.is-lift` is
  never built.
  W4 pass 0 also took the `boxShadow` members out of the seal's press, wrote the two contact lines that
  rows 16 and 18 of 4.3 retime, and deleted `SH` (W4 4.3 item 5). This spec builds none of that structure
  and restates none of its shadow values. If the structure is missing when Pass A starts (search for `SH`
  at 1432: if it is still there, it is missing), stop and report it. Do not build it here.
- **Print (finding 15).** `playPrint` (1672): `translateY(-50%)` to `translateY(0)`, 900, travel. The first
  frame shows the sheet half out of the slot; check that the slot clips the half above it. At 1440 the
  sheet box is 831 px tall, so the peak falls from 4,570 to 2,285 px/s (L1 allows 3,200); at 390 it is
  506 px tall and peaks at 1,392. W5 rebuilds the sheet (W5 4.11) and keeps this.

### 4.11 Reduced motion

No `html.anim`; opacity only; nothing over 220; on `--ease`. Delays order the fades and are not durations.

| Moment | Reduced form |
|---|---|
| Mint | The settled frame at once. Its new parts fade in over 220 each, in the wave's order: the words and the seal at 0; the new seat's outline and the next seat's ring at 40; the changed digit at 80; the register's line and the caption at 120. Over by 340. No flight, no rise, no give |
| The turn | The incoming face takes the class `is-in` (z-index 1) and fades 0 to 1 over 220 above the outgoing face, which is held at opacity 1 for the same 220 and then hidden by the existing rule (194). One face is always fully opaque, so the page never shows through the card and the monogram never ghosts through the cover. The hint swaps at 110, as today |
| A second press during that fade | Finish the fade, then start the next one. No `reverse()` |
| Handover press | W5's (W5 4.15). This spec builds none of it |
| Start | The stand-in, as one layer with its ground and its seal, fades 0 to 1 over 140 above the leaving page, which is removed only after. No sheet and no flying seal. The page no longer drops to bare ink first. Pressed in the middle of W2's stills, W2's rule holds (W2 4.13; PLAN.md section 8, J24): the leaving copy is painted settled, no tail runs, and this reduced form takes over |
| Show to the couple | 220 fade, as today (1617) |
| Print | A 220 fade of the sheet, as today |

### 4.12 What does not move

`give` (typing is instant; a changed initial settles in 140), `gone`, Copy's 1400 revert and the email are
untouched by this workstream.

## 5. Build notes for Opus 5.5

Three passes. Run the gate after each. Read `gift/gift-h.notes.md`, "Motion engineering", first.

The order is PLAN.md section 5: Pass 0 is step 5, and Passes A and B and the repair pass are step 11. Each
numbered step below is one reviewable change. The builder commits nothing and pushes nothing; the reviewer
commits the pass as one commit once the gate is green. Red-first proof uses `--rev=<the commit the pass
started from>`. A builder never edits `GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
`gift/audit-h/elevate.config.json`; it lists in its report the stills, moments, states and sizes the
presentation needs, and Fable 5.2 applies them as W6 (PLAN.md section 8, J15). It may change `gift/gift-h.html`, its own rows in
`gift/gate/` by W0's procedure (W0 4.11), its own exploration file and its own section of
`gift/gift-h.notes.md`. Pass 0 is reviewed at `--stage=W3-0`; Passes A and B and the repair pass at
`--stage=W3`. New gate ids, roles and limit keys are the ones this spec and the pass brief fix; the builder
picks none.

**Pass 0: the kit. It is plan step 5: after W1 and before W2's explorations. About 70 lines, and nothing on
screen changes.** W2 needs the helpers for `seal-home` and `card-home` and the limits for its plan.

1. Add the helpers under `fade()`:

   ```js
   /* a CSS cubic-bezier evaluated: y at x, both 0 to 1 */
   function bezier(x1, y1, x2, y2) {
     var B = function (a, b, s) { var r = 1 - s; return 3 * r * r * s * a + 3 * r * s * s * b + s * s * s; };
     return function (x) {
       if (x <= 0) return 0; if (x >= 1) return 1;
       var lo = 0, hi = 1, m;
       for (var i = 0; i < 40; i++) { m = (lo + hi) / 2; if (B(x1, x2, m) < x) lo = m; else hi = m; }
       return B(y1, y2, (lo + hi) / 2);
     };
   }
   var TRAVEL_AT = bezier(0.77, 0, 0.175, 1);
   var sm3 = function (x) { return x * x * (3 - 2 * x); };
   var sm5 = function (x) { return x * x * x * (x * (6 * x - 15) + 10); };
   /* The only paths that may be placed in time (spec W3 4.2). */
   var SAMPLED = ["turn", "turn-back", "flight", "seal-home", "seal-start", "seal-in", "card-home"];
   /* fn(tau) is the keyframe wanted at tau of d. One every 10 ms, each at the
      offset the travel curve reaches at that time. */
   function sampled(name, el, d, delay, fn, o) {
     if (SAMPLED.indexOf(name) < 0) throw new Error("A path off the list: " + name);
     if (!el || !anim) return null;
     var n = d / 10, kf = [], last = -1;
     for (var i = 0; i <= n; i++) {
       var off = i === n ? 1 : +TRAVEL_AT(i / n).toFixed(6);
       if (off <= last) continue;
       last = off;
       var k = fn(i / n); k.offset = off; k.easing = "linear"; kf.push(k);   /* linear between samples (J21) */
     }
     o = o || {}; o.d = d; o.delay = delay || 0; o.e = "travel"; o.path = name;
     var a = A(el, kf, o);
     if (a) a.id = "path:" + name;
     return a;
   }
   /* A curve B(u) -> {x, y} measured so a point can be taken at any share of its length. */
   function byLength(B) {
     var N = 200, L = [0], p = B(0), q, i;
     for (i = 1; i <= N; i++) { q = B(i / N); L.push(L[i - 1] + Math.hypot(q.x - p.x, q.y - p.y)); p = q; }
     var len = L[N];
     return { len: len, at: function (s) {
       var want = Math.max(0, Math.min(1, s)) * len, lo = 0, hi = N, m;
       while (hi - lo > 1) { m = (lo + hi) >> 1; if (L[m] < want) lo = m; else hi = m; }
       var f = L[hi] === L[lo] ? 0 : (want - L[lo]) / (L[hi] - L[lo]);
       return B((lo + f) / N);
     } };
   }
   ```

   Check it before anything else: `TRAVEL_AT(0.479)` is 0.5 within 0.005, `TRAVEL_AT(0.316)` is 0.10 within
   0.01, and `TRAVEL_AT(0.658)` is 0.90 within 0.01. `A()` reads its duration guard from the options
   object, so `sampled()` needs nothing more; do not bypass the guard. `sampled()` skips every keyframe
   when `anim` is false, so reduced motion never builds a path. Each keyframe it builds carries
   `easing: "linear"`, so the move between two samples is linear and the effect's own easing is `--travel`;
   MOT-15 allows exactly that on a `path:<name>` animation (PLAN.md section 8, J21).
2. Confirm the values in `gift/gate/limits.json`. W0 owns the file and every key name; this spec owns the
   values of the motion keys (PLAN.md section 8, J8). Check each value of W0 4.8's `sampleMs`, `speed`,
   `hinge`, `story`, `flight`, `turn`, `sheet` and `wave` against 4.1 and section 7, and change a value only
   where it differs, with its `why`. Rename nothing, remove nothing, and do not edit the gate's readers in
   `check-gift.mjs`. Add only these keys, which are new, by W0's procedure (W0 4.11):

   | Key | Value |
   |---|---|
   | `flight.minVisibleMs` | 400 |
   | `flight.minVisibleMsBelow768` | 300 |
   | `flight.maxHoldMs` | 140 |
   | `turn.minDegAt17` | 1 |
   | `turn.clearPx` | 4 |
   | `turn.reverseMaxCarryDeg` | 8 |
   | `story.strikeMaxMs` | 80 |
   | `story.strikeNearShare` | 0.1 |
   | `paths.allowed` | the seven names of 4.2, in that order |

   The `why` for `flight.minVisibleMsBelow768`: under 768 the whole flight is 400 ms inside the 900 budget,
   so the time above a tenth of peak is 331. The limits themselves are L1 (the lesser of six lengths a
   second and 3,200 px/s) and L2 (1,200 px/s), held under W0's names `speed.large.lengthsPerS`,
   `speed.large.capPxPerS` and `speed.small.capPxPerS`. Every speed row in the gate samples at `sampleMs`.
   `limits.sampled` and the `rate` entry `turn-reverse` stay as W0 wrote them, because the baseline proof
   reads them and nothing is removed from the file (J8, J9, J22). Pass B only stops calling `reverse()`. Nothing that passed before this step may fail after it; if something does, stop and
   report it.

**Pass A: the mint and the small repairs.**

3. The seal's shadow layers are W4 pass 0's (4.10). Check that `SH` is gone and that `.seal-sh.is-rest` and
   `.seal-sh.is-up` exist. If not, stop and report it. Build none of it here.
4. `shelfHTML(true)`: `data-near` (4.5).
5. `playMint`: replace `T`, add `W`, re-time by the two tables. On a phone do not add `is-clip` and do not
   animate the envelope's layers; animate `.o-cam` (rows 2 and 2b). Take the envelope's layers from one
   list, `$$(".o-body, .o-flap, .o-liner, .o-sealb", ob)`, so the seal's layer rises with the rest. There is
   no `.o-seal`.
6. `flight`: rewrite on `sampled("flight", ...)`. Measure both boxes before any animation is created, as
   line 1456 does.

   ```js
   var dx = ..., dy = ..., s0 = sr.width / wr.width;            /* as the baseline, seal centre to seat centre */
   var rise = Math.max(24, Math.min(96, 0.3 * Math.abs(dx)));
   var P1 = { x: 0.6 * dx, y: dy }, P2 = { x: 0.25 * dx, y: Math.min(dy, 0) - rise };
   var path = byLength(function (u) { var q = 1 - u;
     return { x: q * q * q * dx + 3 * q * q * u * P1.x + 3 * q * u * u * P2.x, y: q * q * q * dy + 3 * q * q * u * P1.y + 3 * q * u * u * P2.y }; });
   var cap = 1200 * T.flyD / 1875, len = Math.min(path.len, cap), s1 = 1 - len / path.len;
   var lift = function (t) { return t < 0.2 ? sm3(t / 0.2) : 1 - sm3((t - 0.2) / 0.8); };
   var step = function (t) { return len * 30 * t * t * (1 - t) * (1 - t) * 16.7 / T.flyD; };
   var size = function (t) { return Math.max(s0 + (1.08 - s0) * sm5(t), Math.min(1.08, 2 * step(t) / wr.width)); };
   sampled("flight", fx, T.flyD, T.fly, function (t) { var p = path.at(s1 + (1 - s1) * sm5(t));
     return { transform: "translate(" + p.x.toFixed(1) + "px, " + p.y.toFixed(1) + "px)" }; });
   sampled("flight", fl, T.flyD, T.fly, function (t) { var k = lift(t);
     return { transform: "translateY(" + (-6 * k).toFixed(2) + "px) scale(" + (1 + 0.15 * k).toFixed(4) + ")" }; });
   sampled("flight", fs, T.flyD, T.fly, function (t) { return { transform: "scale(" + size(t).toFixed(4) + ")" }; });
   ```

   The fly layer rests on the seal, as in the baseline; the path starts at `(dx, dy)` and ends at `(0, 0)`.
   `byLength` runs the curve forwards, so share 0 is the seat and share 1 is the seal. `sr` is the seat's
   box and `wr` the seal's.
7. The wave and the neighbours (4.5).
8. `playPrint`, `openShow`.
9. The reduced mint (4.11).

**Pass B: the turn, the second press, the hand-off, the reduced forms, the API.**

10. The turn:

    ```js
    function anglePath(a0, a1, v, n, d) {
      return function (t) { return a1 + (a0 - a1) * (1 - sm3(t)) + v * (d / 1000) * t * Math.pow(1 - t, n); };
    }
    function crossing(f, d) {            /* the ms at which the path passes edge-on, or 0 */
      for (var i = 1, n = d / 10; i <= n; i++) {
        var p = f((i - 1) / n) - 90, q = f(i / n) - 90;
        if (p !== q && p * q <= 0) return Math.round(10 * (i - 1 + p / (p - q)));
      }
      return 0;
    }
    /* TURN = { anims: [...], f: path, d: ms } */
    function turnAnim(card, f, d, name) {
      name = name || "turn";
      var up = phone() ? 4 : 12, rad = Math.PI / 180;
      var K = function (t) { return Math.max(0, Math.sin(f(t) * rad)); };
      var o = function () { return { free: true, fill: "none" }; };
      return [
        sampled(name, $(".turn", card), d, 0, function (t) { return { transform: "rotateY(" + f(t).toFixed(2) + "deg)" }; }, o()),
        sampled(name, $(".lift", card), d, 0, function (t) { return { transform: "translateY(" + (-up * K(t)).toFixed(2) + "px)" }; }, o()),
        sampled(name, $(".rest-edge", card), d, 0, function (t) { var a = f(t);
          return { opacity: Math.max(0, 1 - Math.min(a, 180 - a) / 24).toFixed(3) }; }, o()),
        sampled(name, $(".obj-light", card), d, 0, function (t) { var k = K(t);
          return { transform: "scaleX(" + (1 - 0.45 * k).toFixed(4) + ")", opacity: (1 - 0.4 * k).toFixed(3) }; }, o()),
        sampled(name, $(".obj-glow", card), d, 0, function (t) { return { transform: "scaleX(" + (1 - 0.6 * K(t)).toFixed(4) + ")" }; }, o())
      ].filter(Boolean);
    }
    ```

    In `turn()`, when one is running:
    `var t = Math.min(1, (TURN.anims[0].currentTime || 0) / TURN.d), h = 5 / TURN.d, lo = Math.max(0, t - h), hi = Math.min(1, t + h);`
    `a0 = TURN.f(t)`, `v = (TURN.f(hi) - TURN.f(lo)) / ((hi - lo) * TURN.d / 1000)`.
    Cancel the old animations and create the new ones (`"turn-back"`) in the same task, so no frame is
    painted between. A path may carry a degree or two past 0 or 180 for a few frames after a very late
    press; that is the design, so do not clamp the angle. Clamp only the `.rest-edge` opacity and `k`.
    Add the phone's `perspective` rule (4.6) and the keyboard's press answer.
11. `playPress`: nothing. It is W5a's and is left as found (4.9). The number is kept so that the steps below
    do not move.
12. `startHTML` and `playStart` (4.8). Keep what W1 did there: the leaving page inert and hidden, its ids
    stripped, focus moved at the press, `.su` in flow. Keep W2's three call sites as found (W2 4.12):
    `leavingHTML()` in `startHTML()`, `paperSource()` for the source, and `tailOpen(pose)` as the last line
    before `landWhenDone()`. Change only motion and hooks on the stand-in's markup. Order inside
    `playStart`: read the state (`openStateNow()`), the face, the running turn, W2's pose (`readPose()`,
    only when the state is `opening` or `out`) and the showing seal's box; repaint; hide every seal in the
    leaving page; then measure and animate; then `tailOpen(pose)` if there is a pose. There is no `freeze()`
    and no still copy (PLAN.md section 8, J1).

    ```js
    var keep = [];                       /* everything in the leaving page that does not hold the object */
    (function walk(el) { Array.prototype.forEach.call(el.children, function (c) { if (c.contains(card)) { if (c !== card) walk(c); } else keep.push(c); }); })($(".cp-page", leave));
    var probe = document.getElementById("svh");
    var v = { w: document.documentElement.clientWidth, h: (probe && probe.offsetHeight) || innerHeight };
    var r = src.getBoundingClientRect();
    var S = 1.04 * Math.max(v.w / r.width, v.h / r.height);
    var tx = v.w / 2 - (r.left + r.width / 2), ty = v.h / 2 - (r.top + r.height / 2);
    A(paper, [{ transform: "translate(0px, 0px) scale(1)" }, { transform: "translate(" + tx.toFixed(1) + "px, " + ty.toFixed(1) + "px) scale(" + S.toFixed(4) + ")" }], { d: 900, e: "travel" });
    /* an item's box: the union of its element children, or its own */
    function inkBox(el) {
      var c = el.children.length ? Array.prototype.slice.call(el.children) : [el], b = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 };
      c.forEach(function (x) { var q = x.getBoundingClientRect(); b.l = Math.min(b.l, q.left); b.t = Math.min(b.t, q.top); b.r = Math.max(b.r, q.right); b.b = Math.max(b.b, q.bottom); });
      return b;
    }
    /* the first step at which the sheet is under an item */
    function ready(item) {
      var b = inkBox(item);
      for (var t = 480; t < 680; t += 40) {
        var p = TRAVEL_AT(t / 900), s = 1 + (S - 1) * p, cxp = r.left + r.width / 2 + tx * p, cyp = r.top + r.height / 2 + ty * p;
        if (b.l >= cxp - r.width * s / 2 + 2 && b.r <= cxp + r.width * s / 2 - 2 && b.t >= cyp - r.height * s / 2 + 2 && b.b <= cyp + r.height * s / 2 - 2) return t;
      }
      return 680;
    }
    $$("[data-su-in]", su).map(function (el, i) { return { el: el, i: i, at: ready(el) }; })
      .sort(function (a, b) { return a.at - b.at || a.i - b.i; })
      .forEach(function (x, k) { A(x.el, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { d: 220, delay: Math.min(680, Math.max(x.at, 480 + 40 * k)) }); });
    /* the seal: from the box read before the repaint (sb) to the stand-in's seal (tb) */
    var ddx = (tb.left + tb.width / 2) - (sb.left + sb.width / 2), ddy = (tb.top + tb.height / 2) - (sb.top + sb.height / 2);
    var dist = Math.hypot(ddx, ddy), go = Math.min(dist, 576), g1 = dist ? 1 - go / dist : 0, k1 = tb.width / sb.width;
    sampled("seal-start", $(".fly-x", flySu), 900, 0, function (t) { var u = g1 + (1 - g1) * sm5(t);
      return { transform: "translate(" + (ddx * u).toFixed(1) + "px, " + (ddy * u).toFixed(1) + "px)" }; });
    sampled("seal-start", $(".fly-s", flySu), 900, 0, function (t) { return { transform: "scale(" + (1 + (k1 - 1) * sm5(t)).toFixed(4) + ")" }; });
    ```

    Measure the stand-in's items and its seal before the sheet's animation is created; the stand-in is
    painted in its final layout from the first frame, so its boxes are already true. `[data-fly-su]` is
    built as `flight()` builds `[data-fly]` (a `.fly.obj.is-<size>` box on `#app`, with `.fly-x` and
    `.fly-s` inside), but it rests on the source box and holds a clone of the source seal; it is removed in
    `after()`.
13. Reduced forms (4.11).
14. The API and the `?at=` routes (section 6). `at(ms)` itself needs no change: `pauseAt()` already pauses
    every animation in the document.
15. The guard in `A()`, last, when no animation of more than three keyframes is left outside `sampled()`:
    `if (kf.length > 3 && !o.path) throw new Error("A path off the list");`
    It cannot land earlier: the baseline's own `turnAnim` has four keyframes.
16. The comparison file for the founder (section 9): copy the finished `gift/gift-h.html` to
    `gift/explore/w3-plain.html` and change one expression in `sampled()`, `+TRAVEL_AT(i / n).toFixed(6)`
    to `i / n`, and the font addresses to `../../fonts/`. That file is the same paths on the plain curve.
    It is never merged back.
17. Update this workstream's own section of `gift/gift-h.notes.md`: the mint and turn tables, the verdicts,
    the known limits of 4.8, and "Least sure". Add this workstream's roles to `gift/gate/selectors.json` and
    its assertions with their baseline status to `gift/gate/expect-baseline.json` (section 7), by W0's
    procedure (W0 4.11) and under the ids section 7 and the pass brief fix. List in the pass report the
    stills, moments, states and sizes the presentation needs; do not edit the shooting scripts.

**The traps, and how to tell you are in one.**

| Trap | How to tell |
|---|---|
| Sampling at even offsets (`offset: i / n`). It reproduces the snap | Click the turn, then `__gift.at(100)`: the card must be at 12.6 degrees. At 2 degrees you sampled in progress, not in time |
| Two transform animations on one element in one moment. The later one's backwards fill hides the earlier one from the first frame | The phone envelope does not rise its 24 px, or the square does not lift. `.o-arr` is for the give only; the phone's arrival is on `.o-cam`; the flight's lift is one animation. If two must share an element they are strictly in sequence and the second has `fill: "forwards"` |
| Keeping `reverse()` | Press twice 300 ms apart: with `reverse()` the card stops dead at the end from 91 deg/s |
| Companions left on the old offsets 0.12, 0.5, 0.88, or the lift's 1.03 kept | The card hops in the middle of a calm turn, or W3-26 fails. `.lift` must be at its highest within 10 ms of 431 and must carry no scale |
| A sampled path whose delay is not a multiple of 10 | The gate's samples fall between keyframes and report a sawtooth in the first 50 ms |
| The flight ending after the hand-over | At 919 and 921 ms the square's centre differs by more than 0.5 px. `fly + flyD` must equal `land` |
| Skipping `byLength` and feeding `sm5` straight into the cubic | The peak is 4 to 9 percent over `1.875 * length / duration` and sits before the middle; W3-04's stated peak does not reproduce |
| Reading the flight's boxes after the animations exist, or before the type is in | The square lands off the seal; on a phone it lands on a flap that is still edge-on. Keep the boot's font hold (2118 to 2123) and measure first |
| Leaving `.o-sealb` out of the rise | The seal appears at 920 in the right place only by luck of timing; pause at 600 with the seal forced visible and it must be riding the envelope |
| Scaling the sheet unevenly, or restating its radius as 8 times the scale | The gate's ratio check fails; the elevate audit reports a radius off the ladder |
| Fading `.su` itself in full motion, or leaving it a ground | A white rectangle shows beyond the sheet's edges. Only `[data-su-bg]` carries the ground |
| Stand-in words arriving before the sheet is under them | Dark words on the dark page at about 500 ms; W3-34 fails. Use `ready()`; do not type the delays |
| Measuring the sheet's translate in page coordinates | The sheet drifts when the page is scrolled. Use `getBoundingClientRect()` and the visible viewport (`#svh`) only |
| Reading the seal's box after the repaint | The flying seal starts on the settled page's seal, not where the eye saw it; in the middle of an opening it jumps |
| Two seals showing in the hand-off | W3-39 fails. Hide every seal of the leaving page in the frame of the repaint, also when W2's tail is running (the tail leaves the seals alone); hold `[data-su-seal]` at 0 until 900, except in the declined-seat form with no seal to carry, where it fades in over 140 from 760 (4.8; J26) |
| Putting a 3D transform on the sheet for a turn in progress | W3-37 fails: `[data-paper]` and `[data-paper-in]` must have 2D matrices at every sample. Only the card turns |
| Building a second way to end the opening at Start: a `freeze()`, a still copy, a `[data-ghost]` layer or a cross-fade of two objects | W3-38 fails on its seal count, and `[data-ghost]` is the baseline's hook on the gone scene. The opening is ended by W2's tail and by nothing else (PLAN.md section 8, J1) |
| Fast-forwarding W2's opening when Start is pressed | W3-38 fails on speed and on its rate log. Call W2's `tailOpen(pose)`; never set a `playbackRate` and never jump `currentTime` on a travelling object |
| A new colour for a shadow or the indigo layer | Every value in this spec is copied from a baseline line or from the element's own computed style; the audit fails on anything else |
| Console output, `position: fixed`, a CSS `@keyframes`, a `filter`, a CSS transition on colour or shadow | All banned. Everything goes through `A()`, `fade()` or `sampled()` |
| Forgetting `is-turning` on a replaced path | The class is removed by the old path's end after the new one set it. Remove it only if `TURN` is still the path that added it |
| 91 keyframes five times over feels heavy on a slow phone | Record the turn at 390 with 4x CPU throttling; if frames drop, halve the samples for the three companions that are not `.turn` and `.lift` (20 ms apart) and say so in the notes. Never thin `.turn` |
| Restoring a transition, a hover wash or the Copy check that W1 removed | Not this workstream's. If W3-14 fails on one of them, report it to W1's row; do not patch it here |
| Tuning a time or a threshold to make an assertion pass | Never. The only adjustments allowed are the two named in 4.3 (`rise`) and 4.6 (lift, then perspective). Anything else: stop and report the measured value |

## 6. API

Added to `window.__gift` (the gate and the shots drive these; none of them is user-facing):

| Name | Does |
|---|---|
| `turn(to)` | Now honours `"front"` or `"back"`; with no argument it toggles, as today |
| `press()` | Paints `handover` before the press and plays the press at once, with no timer (today's `replay()` waits 400 on a timer). It calls `playPress()` as W5a built it |
| `start(from)` | Paints the couple's page and plays the hand-off at once. `from` is `"front"` (the default; W2's `?opened=1` state), `"back"` or `"sealed"` |
| `reverseAt(ms)` | Starts a fresh turn to the back, sets its animations' `currentTime` to `ms`, and presses again. The return path is then at its time 0, ready for `at()` |
| `at(ms)` | Unchanged. It already pauses every animation in the document, the turn's included |
| `motion` | A frozen object of the numbers the gate needs to find beats: `{ mint: { desk: { land: 920, hit: 1000, total: 1400 }, phone: { land: 420, hit: 500, total: 900 }, wave: { near: 16, ring: 32, roll: 72, row: 112 } }, turn: { d: 900, edge: 431 }, start: { total: 900 }, open: { W2's key, kept as found }, sampled: [the seven names of SAMPLED] }`. `edge` is filled from `crossing()`, not typed. W2 lands `open: { flap: 160, rise: 1120, land: 2020, hit: 2100, total: 2400, reduced: 1560 }` at plan step 10; Pass B keeps that key exactly as it finds it when it freezes the object, and never retypes its numbers. Thresholds live in the gate, never here |

W2 owns `__gift.open()` and `?opened=1`, and W4 owns `__gift.sealSeat()`; this spec calls them and does
not define them.

URL: `?scene=flipped&at=ms` paints the front, plays the turn to the back and pauses it;
`?scene=handover&at=ms` plays the press and pauses it; `?scene=start&at=ms` plays the hand-off and pauses
it, and `&from=back` or `&from=sealed` chooses its source. Without `at`, those scenes open settled, as
today. No name, code or other private value goes in any of them.

Shared names. Script: `sampled()`, `SAMPLED`, `TRAVEL_AT`, `sm3`, `sm5`, `byLength()`, `anglePath()`,
`crossing()`. `sampled()` is called for the seven paths of 4.2 and for nothing else: W2 calls it for
`seal-home` and `card-home`, W5b calls it for `seal-in`, and no workstream adds a name without a new row in
4.2 and section 10. DOM: `.obj.is-turning`; `[data-near]`; `[data-paper]`, `[data-paper-in]`,
`[data-paper-ink]`; `[data-su-in]`, `[data-su-late]`, `[data-su-bg]`, `[data-su-seal]` (W5b keeps these four
on its sign-up still, with `[data-su-seal]` on its own square); `[data-fly-su]`. `[data-fly]` keeps its
name. `[data-ghost]` stays the baseline's hook on the gone scene and is not used here. Names this spec uses
and does not own: W1's `#svh`, `[data-turn]` and the `data-cp-*` blocks; W2's `data-cp-open` on `.cp-page`,
`.o-sealb`, `[data-open-cap]`, `?opened=1`, `openStateNow()`, `leavingHTML()`, `paperSource()`,
`readPose()` and `tailOpen()`; W4's `__gift.sealSeat()` and `[data-own-square]`; and the shared seal
structure of 4.10, which is W4's.

## 7. Acceptance

Sizes, by the gate's names: D1 1440 x 900, D2 1280 x 800, T1 1024 x 768, T2 768 x 1024, P1 390 x 844, P2
390 x 664, P3 360 x 640. "Samples" means `__gift.at(ms)` every 10 ms across the moment, read from boxes and
computed matrices. Every threshold below is a key of `limits.json` under W0's name (W0 4.8), with the value step 2 confirms.

**Gate wiring.** The gate has one catalogue (W0 4.11), and W0 owns every id. Each row below either tightens
a gate assertion that W0 already has, named in the second column by W0's id (`MOT-nn`, `KEEP-nn`, `RM-nn`,
`OPEN-nn`), or is new and takes the id written beside it, which the pass brief repeats: MOT-21 to MOT-23,
MOT-25 to MOT-29, MOT-31 to MOT-34 and RM-05 to RM-07. W0 section 7 and 7.1 are the only id table
(PLAN.md section 8, J28): W3-13, W3-16 and W3-35 fold into MOT-20, MOT-19 and MOT-11; W3-50 is RM-01,
unchanged; W3-10 is new MOT-34, W3-22 new MOT-25, and W3-51 to W3-53 new RM-05, RM-06 and RM-07, as W0 7.1
gives them. MOT-24 and MOT-30 are not issued, and there is no W3-60. No builder picks a next free id (J12). An
id written `MO-nn` in section 2 or in the "Closes" column is the motion reviewer's finding and never a gate
row. Where a number here and in the gate differ, this spec's number is written into `limits.json` under
W0's key and that file governs. Roles this workstream adds to `gift/gate/selectors.json`: `lift`
(`#card .lift`), `arrive` (`#card .arrive`), `faces` (`#card .face`), `seat-near` (`[data-near]`),
`seal-sh-rest` (`#card .seal .seal-sh.is-rest`) and `seal-sh-up` (`#card .seal .seal-sh.is-up`), `sheet-box`
(`[data-sheet-box]`), `show-in` (`[data-show-in]`), `hint-t` (`[data-hint-t]`), `paper-in`, `paper-ink`,
`su-in`, `su-late`, `su-bg`, `su-seal` (`[data-su-seal]` only), `fly-su` (`[data-fly-su] .fly-s`). A
role W0 already holds (`lift`, `sheet-box`, `show-in`) is used as found and is not written twice. There is
no role `ghost`. `su-seal` is the one role for the square on the sign-up still; W5b uses it and adds no
second (J5). One change is asked of a W0 row: MOT-01 measures the hand-off sheet's centre, not its corner,
since a growing sheet is judged by L4 (W3-31). The rows are due at stage `W3`; Pass 0 lands nothing that a
row measures. No wording of this workstream waits on the founder, so it sets no `data-proposal`. The last
column is the entry for `expect-baseline.json`: (c) the critic's measurement, (r) a reviewer's, (d) derived
from the code.

| Id | Gate id | Sizes | Measured how | Passes when | Closes | On 89742348 |
|---|---|---|---|---|---|---|
| W3-01 | MOT-01, tightened | D1 D2 T1 T2 | Centre of `env-body`, samples 0 to 900 in mint | Peak at most min(6 E, 3,200) px/s. Expect 2,981 at D1 | 15 | fail: 4,595 (c) |
| W3-02 | new, MOT-21 | D1 D2 T1 T2 | The same samples | 10 to 90 percent of the rise takes 280 ms or more. Expect 307 | 15 | fail: 191 (d) |
| W3-03 | MOT-01, widened | all | No element with a shorter side of 160 or more exceeds L1 at any sample of mint and print, nor the sheet's centre in start | True. On P the envelope moves 24 px in all | 15 | fail (c) |
| W3-04 | MOT-02, tightened | all | Centre and width of `fly`, samples from `fly` to `land` | Peak at most 1,200 px/s and within 3 percent of `1.875 * length / duration` (expect 729 at D1, about 830 at P2); in any 16.7 ms it moves at most 0.6 of its width (expect 0.26 at D1, 0.45 at P2) | 16 | fail: 2,767 at 701 ms (c) |
| W3-05 | MOT-02, tightened | all | The same | It has moved 4 px or more 150 ms after its start; 10 to 90 percent of its path takes 400 ms or more (180 under 768); time above a tenth of peak is at least `flight.minVisibleMs` (or its under-768 value); for the 80 ms before `land` it is within a tenth of its path from the end; it leaves its seat by 2 px within `flight.maxHoldMs` of showing | 16 | fail: about 275 visible (d) |
| W3-06 | new, MOT-22 | D1 | At 500 ms | The square is 30 to 80 percent along its path and the envelope 20 to 95 percent up. Expect 56 and 76 | 16, idea E | fail (d) |
| W3-07 | MOT-02, tightened | all | The seal-shaped box on screen at `land - 1` and `land + 1` | Centre within 0.5 px, size within 0.5 percent | MO-03 | fail: 2.8 px (r) |
| W3-08 | new, MOT-23 | all | W0's collision test: `fly` against every painted text box outside the object, every sample; and the object's parts against the same during the rise | No overlap | MO-03 | fail D1: over "23 of 80 given" at 680 to 700 (r) |
| W3-09 | MOT-03, extended | T1 T2 P1 P2 P3 | `fly` during the flight | It exists, its first sample is within 2 px of `seat-new`'s centre, and it passes W3-04 | MO-05 | fail: no flight (c) |
| W3-10 | new, MOT-34; this workstream's own row, not a clause of KEEP-01, which must pass on the baseline | all | Smallest scale of `seal` | At 1000 within 10 ms from 768 wide and at 500 within 10 ms under 768, and 0.95 or less. Contact stays inside KEEP-01's window (`contact.windowMs` 400, `contact.leadMs` 40) | R04, must not lose | pass D1; fail P1: 540 (d) |
| W3-11 | MOT-04 | all | First sample at which each differs from its state before contact: `.o-arr`, a `seat-near`, `seat-next`'s ring, the new digit, `row-new` | At contact -40, +16, +32, +72, +112, each within 10 ms, in that order; exactly three `seat-near` with the fixture; every animation of the moment is over by contact + 400 | idea E, must not lose | absent |
| W3-12 | MOT-05 | all | Largest `delay + duration` over the mint's animations | At most 1400; at most 900 under 768 | R04 | fail P1: 940 (r) |
| W3-13 | MOT-20, unchanged; a fold, not a new row (J28) | all | Angle of `flap` from its matrix | At most `hinge.maxDegPerS` | L3 | pass D1: 1,016; fail P1: 1,581 (d) |
| W3-14 | MOT-18 | D1 P1 | Every keyframe of every animation in mint, the turn, start, show and print | Only `opacity` and `transform`, the seal's press included. The mint's row is MOT-18, this workstream's; MOT-06 and MOT-17 are W1's and carry no list of exceptions | R07, MO-14 | fail: `boxShadow` at 1471, 1472 (c) |
| W3-15 | MOT-01 | D1 P1 | Print: centre of `sheet-box` | Peak at most L1 for its size. Expect 2,285 at D1 | 15 | fail D1: 4,570 (d); pass P1 |
| W3-16 | MOT-19, tightened; a fold, not a new row (J28) | all | Every story move of mint and print (4.1) | L5 and L6 hold | 15, 16 | fail P1: rise 123 ms, 27 percent (d) |
| W3-17 | MOT-15, tightened | D1 P1 | Every animation in every moment: `effect.getKeyframes().length` and `id` | More than three keyframes only with an `id` of `path:` plus a name in `paths.allowed`; every such animation reports the travel curve and a ladder duration, and may be `linear` between samples. Exactly three keyframes only where the first and last are equal. Two clauses (PLAN.md section 8, J21): `.kf` allows the baseline's form (no `path:` id, on a role in `limits.sampled`), so W0's role list stays for the baseline proof (J9); `.legacy` forbids that form and is due at stage W3, and at W5b for the email's two animations, so the row is not red between Pass 0 and the pass that routes each animation through `sampled()` | rule: two curves | fail: the turn and the flight carry no name (d) |
| W3-20 | MOT-08, tightened | D1 P1 | Angle of `turner` from its matrix, front to back and back to front | 1.0 degree or more at 17 ms; 8 or more at 100. Expect 1.7 and 12.6 | 28 | fail: 2.2 at 100 (c) |
| W3-21 | MOT-07, tightened | D1 P1 | The same, samples 10 to 890 | Peak at most 300 deg/s, between 400 and 480 ms; one maximum only (2 deg/s tolerance); no two neighbouring samples differ by more than 20 deg/s | 28 | fail: steps of 367 (c) |
| W3-22 | new, MOT-25 | D1 P1 | The same | 90 degrees at 431 within 10 ms; 76 to 104 degrees takes 90 to 115 ms; 164 degrees or more by 745; the last 250 ms cover 30 degrees or more; exactly 180 at 900 | 28 | fail: 15.5 degrees in the last 250 (c) |
| W3-23 | new, MOT-26 | D1 P1 | `lift`'s translateY; the two hint sentences' opacity (D1) | The lift is highest within 10 ms of edge-on and carries no scale; the outgoing sentence reaches 0 and the incoming leaves 0 within 10 ms of edge-on | 28 | fail: 450 against 431 (d) |
| W3-24 | MOT-09, tightened | D1 P1 | `reverseAt(300)`, `(431)`, `(600)`, then samples of the return | It carries on by at most 8 degrees; no two neighbouring samples differ by more than 110 deg/s; no two neighbouring samples have opposite signs while both are over 60 deg/s; return peak at most 320; it ends at exactly 0; `data-face`, `aria-pressed` and the hint agree | MO-10 | fail: +560 to -560 in one sample (r) |
| W3-25 | MOT-08, second half | D1 | Enter on `turn-btn` | `arrive` is at scale 0.99 or less within 80 ms | MO-04 | fail (r) |
| W3-26 | new, MOT-27 | P1 P2 P3 T1 D1 | A turn and a reversal, samples: the bounding box of each of `faces` (it includes the projection), grown by `turn.clearPx` | It meets no painted text leaf and no control outside the object. The furthest reach above and below the resting face is written to the report. Expect 18 and 10 on P | 4, MO-06 | fail P: 40 above (r, d) |
| W3-30 | MOT-12, unchanged | D1 P1 | The address after a press on `start` | Holds `scene=start` within 140 ms; largest `delay + duration` at most 900 | must not lose | pass |
| W3-31 | MOT-10, tightened | D1 P1; front, back, sealed | `paper`'s box, every 20 ms from 0 to 900 | Width over height stays within 0.5 percent of the source's; it never grows more than 15 percent in 16.7 ms; `paper-in` has the source's radius, a gradient and a box-shadow | 7 | fail: 4.09 across by 1.81 down at D1 (d) |
| W3-32 | MOT-10, tightened | D1 P1; front, back | Every 20 ms | At every sample where the sheet covers 95 percent or more of the viewport, at least one `su-in` is at 0.3 opacity or more. At 570 on D1 one is at 0.7 or more | 7 | fail: blank at 570 (c) |
| W3-33 | new, MOT-28 | D1 P1 | Every 20 ms | No control of the leaving page above 0.1 opacity lies under the sheet; every control of the leaving page is at 0.05 or less by 160 | 7 | fail (r) |
| W3-34 | new, MOT-29 | D1 D2 T1 T2 P1 | Every 20 ms before 760 | Every stand-in text box above 0.05 opacity lies inside the sheet's box, within 2 px | 7 | pass (d): a guard for the new arrivals |
| W3-35 | MOT-11, tightened (W1's row, which this workstream keeps green); a fold, not a new row (J28) | D1 P1 | After 900 | `leaving`, `paper` and `fly-su` are gone, nothing is running, one seal is painted | 7 | pass (d) |
| W3-36 | new, MOT-31 | D1 P1 | `from=back` | `paper-ink` is at 1 at 100 ms and at 0.02 or less at 700 | 7 | absent |
| W3-37 | new, MOT-32 | D1 P1 | A turn set to 300 ms, then `start()`; samples | `turner` is within 3 degrees of 54.8 at the first sample and reaches 0 with no step over 110 deg/s; `paper` and `paper-in` have 2D matrices at every sample | 2, MO-07 | fail: flat at 20 ms (r) |
| W3-38 | OPEN-19, tightened (W2-17's row, the tail); OPEN-07's fourth clause cites it | P1 D1 | `open()`, then a press on `start` at 300, 1300 and 2100 ms of the opening, each in a fresh page; samples every 10 ms; the rate log | `scene=start` in the address within 140; no playback-rate change is logged; every animation the tail creates has ended within `opening.tailMaxMs` (360) of the press, the envelope's parts by 220 and the card by 360 (W2-17), while the hand-off's own sheet and seal run their 900 from the same press (PLAN.md section 8, J23); no ghost layer, no `freeze()` and no cross-fade of two objects is built; no element exceeds L1 or L2 during the tail; exactly one seal is painted in every sample (with the seat declined, J6: never more than one); every animation has finished by 900 from the press | 2, MO-07 | absent until W2 lands |
| W3-39 | new, MOT-33 | D1 P1; front, sealed | Every 20 ms from 0 to 900, `seal-any` | Exactly one seal painted at every sample; its box never jumps by more than its own width between samples; peak at most 1,200 px/s; it never lies over a stand-in text box above 0.05 opacity; its last box is within 1 px of `su-seal`'s. From the back and in a turn: never more than one, and one from 220 on. Declined form, if the founder declines the seat at pack 1.2 (PLAN.md section 8, J26): after the opening settles no seal is painted on the leaving page; from the opened front, and from the back or in a turn until W4 pass 2 has landed `[data-own-square]`, nothing flies, never more than one seal is painted, and `su-seal` is at opacity 1 by 900; from the back once W4 pass 2 has landed, never more than one, and one from 220 on | idea B | fail (d) |
| W3-41 | MOT-13 | D1 P1 | 20 ms and 80 ms after `openShow` | `show-in` is at 0.25 opacity or more at 20 and 0.3 or more at 80 | MO-13 | fail: under 0.05 (d) |
| W3-50 | RM-01, unchanged | D1 P1 | Reduced motion emulated, each of mint, turn, start, show | No `html.anim`; every animation changes only opacity and lasts 220 or less | 12 | pass |
| W3-51 | new, RM-05 | D1 P1 | Reduced turn, every 20 ms | The larger of the two faces' opacities is 1 throughout | 12 | fail: both partial (r) |
| W3-52 | new, RM-06 | D1 P1 | Reduced mint | Fades start at 0, 40, 80, 120 in the wave's order; all over by 340 | 12 | fail: all at 0 (d) |
| W3-53 | new, RM-07 | D1 P1 | Reduced start | The leaving page is present until the stand-in is at opacity 1 | 12 | fail (d) |

This workstream retires none of its own rows and no row of another workstream. It joins two earlier rows,
in the pass that lands the fix. The seal's press in the mint is MOT-18, this workstream's, while MOT-06 and
MOT-17 stay W1's with no list of exceptions (W3-14). W3-38 tightens OPEN-19, W2's row for the tail, which
OPEN-07 cites (PLAN.md section 8, J1); no row expects a fast-forward, because there is none. Pass B stops
calling `reverse()`, so from then no rate change is logged on the build (MOT-09); the `rate` entry
`turn-reverse` stays in `limits.json`, because the baseline proof still reverses and nothing is removed from
the file (PLAN.md section 8, J8 and J22). Pass B only stops calling `reverse()`. No assertion on the handover's press or
caption or on the email is written here; those are W5's.

Existing tests that must still pass unchanged: the ladder and curve test over every animation (gate MOT-15),
the keyboard script for the turn, KEEP-01, KEEP-04 and KEEP-07, the zero-request and zero-console checks,
and the elevate audit's radius, colour and duration ladders.

**Frames the reviewer reads by eye,** on the final state of the pass, from the real file:

1. Mint at D1, every 40 ms from 0 to 1400, as one sheet, and a real-time recording at 60 fps.
2. Mint at P1 and P2, every 20 ms from 0 to 900, and a real-time recording.
3. Mint at T1 and T2, every 80 ms: the compact shelf's square in flight.
4. The turn at P1 at 2x, every 30 ms both ways; close-ups every 10 ms from 380 to 500; the same frames from
   `gift/explore/w3-plain.html` beside them. Does the phone's turn still read in depth at edge-on.
5. The second press at 300, 431 and 600 ms, in real time.
6. Start at D1 and P1 from the front, from the cover, and from a sealed envelope, every 40 ms; the frames
   at 200, 300, 367, 440, 570 and 760 at full size. Is the seal one thing all the way.
7. Start pressed 300 ms into a turn, and 300, 1300 and 2100 ms into the opening, every 20 ms for the first
   400.
8. The show view at 0, 20 and 40 ms.
9. Reduced motion: mint at 0, 60, 120, 340; the turn at 0, 60, 110, 220; start at 0, 70, 140.
10. Print at D1, every 60 ms.

## 8. Must not regress

| On the list | What protects it |
|---|---|
| The contact beat: seal lands, envelope gives, ring moves, 57 rolls to 56, the register's line, inside 400 | W3-10, W3-11, gate KEEP-01. Rows 14 to 22 of 4.3 are marked "must not change" |
| Nothing makes the venue wait | Gate KEEP-07: the hit map of "Show the link and code" and "Give another" at 0 and 500 ms of mint; a key and a wheel still land a venue moment at once. `still()` is not touched here |
| The turn as a real 3D turn onto indigo, with a reversing second press | W3-20 to W3-24, gate KEEP-04; at 431 the four `.edge` elements are drawn and neither face is front-on; `.rest-edge` is back at opacity 1 at 900. The phone keeps a perspective (2400), never an orthographic turn |
| The painted indigo edge | The same; the edge's 102 ms at 76 to 104 degrees (W3-22); gate KEEP-03 |
| The turn's keyboard and screen-reader contract | The existing keyboard script: name, `aria-pressed`, `inert`, the live sentence, focus kept, Enter and Space, and now the reversal's end state (W3-24) |
| Ladder discipline | Gate MOT-15: every animation's duration is on the ladder and its easing is one of the two curves. Sampled paths report `--travel` and 360, 400, 560 or 900, and W3-17 closes the list of them |
| Code custody | No character of the code in the page during mint at any sample; `press()` paints the kit at the press and not before; the new URL parameters carry no name and no code |
| Reduced motion as opacity only | W3-50 |
| Zero remote requests, zero console messages | The gate's existing checks across every new route in section 6, and across `gift/explore/w3-plain.html` |
| White outside, indigo inside | The only new indigo is `[data-paper-ink]`, which is the cover's own computed ground and is gone by 700 (W3-36); it is added to `gate/indigo.json` |
| The desk-size couple page | W3-26 at D1 and T1; gate KEEP-11 |
| The seal's shape, size and place | This spec never changes them and builds none of the seal. W4 pass 0 built the shadow layers, and W4's own assertions stand |
| The seal lifts whole and is never torn | The hand-off moves one whole seal (W3-39). When Start is pressed during the opening it carries the one painted seal from where it is (W3-38). No copy of the object is made |
| `.chk-w`, the buttons, the link and the field | W1's. Not touched |

## 9. Founder checkpoints and delegated decisions

**Shown as work after step 11 (PLAN.md section 11), not a pack.** This workstream asks no pack question.
The two items below are delegated decisions that the founder can overturn. They are shown rendered, from
the real file, with the artifact after plan step 11, and neither assumes the founder's answer. The
founder's picks of the couple's opening version and of the rebuilt cover are pack 1 and pack 3; nothing
here depends on which the founder picks, since every number is measured from the boxes it finds.

1. **Paths placed in time.** The turn, a second press and the square's flight are shown at real speed at
   1440 and at 390, each beside the same path on the plain curve (`gift/explore/w3-plain.html`). The turn's
   own fix rests on the founder's acceptance of finding 28. Delegated decision: a sampled path is the same
   two curves placed along a line, and no duration or curve is added. Using it for the square's journeys
   (the flight, and the seal's travel to the card and to the next page) and for the card's return in W2's
   tail is this spec's reading of "Two curves" (section 10). The cost of a refusal is stated beside the
   frames, because W2 has built on the reading by then. If the founder objects on seeing it, `SAMPLED` is
   cut to `turn` and `turn-back` in one repair pass; W2's `seal-home` falls back to a straight move on
   `--ease`; the desk flight runs on the plain curve over 900 and peaks at about 1,925 px/s, so the limit
   for the square has to be raised to 2,000 with the founder's answer as the authority on its `why`; and
   the phone's flight (830 px/s in 400 against 2,190 on the plain curve) is brought back to the founder as
   an open question.
2. **How the founder's cover leaves the screen.** From the cover the sheet grows in the cover's indigo, then
   resolves to paper, passing through a lilac mix for about 140 ms. If the founder refuses it, the fallback
   is the paper sheet from both faces: `[data-paper-ink]` is not used.

Also shown with the review, as work and not as picks: the mint at real speed at 1440 and at 390, the turn
on a phone under the new perspective, and the hand-off from the front and from a sealed envelope with the
seal travelling.

**Delegated decisions,** each made under the programme's delegation and none a founder pick:

1. **The limits L1 to L6 and their values, as the single source for the piece.** Reason: they are set from
   the review's own measurements, so the baseline fails each one that was reported and the review's
   accepted fixes pass; three specs had three sets of numbers.
2. **The rise takes 900 over its full height and the card stays still.** Reason: the review's other fix does
   not survive the layout (4.3).
3. **The flight leaves along its row and lands from above, on a path of even length; its arc is lower.**
   Reason: it clears the sentence it crossed by construction, at every layout W1 builds, and its peak can
   be stated exactly.
4. **The square is never narrower than twice what it moves in a frame.** Reason: a 9 px square on a phone
   would otherwise strobe; L2's second clause.
5. **The flap closes from 340.** Reason: the pocket rises, then the flap shuts under the arriving square.
6. **The wave's delays are 16, 32, 72 and 112, the register's line takes 220, and three neighbours give by
   2 px.** Reason: the order by distance must fit inside the 400 the review says must not be lost; the next
   seat already answers with its ring. See section 10.
7. **On a phone, contact is at 500, the envelope arrives and does not rise, and its flap shuts from 90
   degrees.** Reason: R04, L1, and no card to close over.
8. **The turn has no hold at edge-on.** Reason: finding 28 asks for one continuous curve; the edge keeps the
   same 102 ms on screen because the whole turn is calmer.
9. **The lift no longer scales the card, and on a phone the perspective is 2400 and the lift 4 px.** Reason:
   the turn must stay out of the words inside the air W1 gives it; the card's depth is kept.
10. **A second press starts a new path with a carry of about 5 degrees.** Reason: `reverse()` cannot be kept
    with the new curve, the reviewer's fix would flip harder, and a hand that changes its mind slows first.
11. **The hand-off is a uniform sheet, 900 from the press, and the seal travels to the next page.** Reason:
    a sheet does not change its proportion; idea B was accepted and no other spec carried the square
    across this border.
12. **Start in the middle of a turn lets the card finish under a flat sheet; Start in the middle of the
    opening is ended by W2's tail, and this spec carries the one painted seal from where it is.** Reason: no
    rule is bent (3D stays with the turn, nothing is hurried past a limit, no playback rate changes) and the
    total stays 900. The second half is PLAN.md section 8, J1.
13. **Print starts half out.** Reason: L1.
14. **Nothing is built in the handover's act or in the email.** Reason: W5 owns both and one of them
    deletes the turn; the speed limits they must meet are in 4.1, and the press keeps the brief's 360 under
    `budget.pressMaxMs`.
15. **The show view's opacity leads on `--ease` and its rise stays on `--travel`.** Reason: the brief puts a
    view sliding in on `--travel`, and the first 120 ms were empty only because the opacity shared that
    curve (PLAN.md section 8, J18).

## 10. Brief amendments this spec needs

None changes a ladder, a duration or a budget. One asks for a reading of "Two curves". Every row below is
unconditional and goes into the plan's brief commit (plan step 3), written by Fable 5.2; the number in the
last column is its row in PLAN.md section 9. A conditional row goes in as one commit by Fable 5.2 after the
pack that answers it. No builder edits `GIFT-BRIEF.md`, and no pass of this workstream carries an
amendment.

| Rule in `GIFT-BRIEF.md` | Today's words | What this spec needs | Authority | Carried by |
|---|---|---|---|---|
| Section 9, "Two curves" | `--travel` for "the square's journey, the object's flight, the turn" | One sentence added: "The turn, the square's journeys and the card's return when Start is pressed during the opening may be paths sampled into keyframes that are placed unevenly in time; the easing is still `--travel`, the duration is on the ladder, and the paths are the seven named in the build's `SAMPLED` list." The baseline already does this roughly for the turn and the flight | For the turn and its reversal: the founder's acceptance of finding 28, "one continuous curve through the crossing". For the rest: a delegated reading of the rule, shown as work after step 11 (section 9, item 1). If the founder objects, the list is cut to `turn` and `turn-back` in one repair pass and the sentence is narrowed in one commit by Fable 5.2 | Step 3, row 6 |
| T10 | "A gift fills the first empty square and nothing else moves" | Read as: nothing else changes place or state. Three neighbours may give by 2 px and return within 220 | Idea E, "the nearest squares nudge", accepted with the review | Step 3, row 8 |
| Section 10, `mint` | "its new parts fading in over 220" | "each over at most 220, in the order of the wave, the last starting at 120" | Finding 12, accepted with the review | Step 3, row 9 |
| Section 9, table, "The turn" | "a second press reverses from where it is" | Unchanged in meaning. Recorded: the reversal is a new path of 360, 560 or 900 from the angle and speed at the press | No change of rule | Step 3, row 10 |
| Section 9, table, "The gift" | "1400 at 1440; 900 at 390" | Unchanged. Recorded: contact on a phone is at 500, not 540, and the 1400 form is used from 768 wide | R04 | Step 3, row 11 |
| Section 9, speed and smoothness, which the brief does not limit today | None | The limits L1 to L6 as in 4.1 are added. They bound speed and step; they change no budget and no ladder | Findings 15, 16, 28, accepted | Step 3, row 7 |

If the founder picks version B at pack 1, the sentence on "Two curves" names nine paths (`hold-flap` and
`hold-dip` join the seven), in one commit by Fable 5.2 after pack 1.

Not asked here, and named so the merged table has one owner for each: the show view needs no amendment,
because its rise is built on `--travel` as the brief says (PLAN.md section 8, J18; row 19 of the plan's
table); the reading of "opacity and transform only" is strict and needs no amendment (W0 and W1); "any
press settles everything" on the couple's side is W2's amendment, and 4.8 follows it; the handover's row
and the email's row are W5's.

## 11. Dependencies, order and size

**Order.** The order is PLAN.md section 5, and it wins over anything a spec says. Pass 0 is step 5, after W1
(step 4) and before W2's explorations X1 to X3 (step 6): it is the only way W2 can be built to these limits
and call `sampled("seal-home", ...)` and `sampled("card-home", ...)`. Passes A and B and the repair pass are
step 11, after W5a (step 7), W4 pass 0 (step 9) and W2 B1 and B2 (step 10). Panel one is step 12, on the
file as step 11 leaves it. The sampled paths and how the cover leaves at Start are shown as work after step
11, not as a pack (section 9).

**Must land first.**

- W0: the sampling harness (`at()` every 10 ms; an angle from a `matrix3d`; a box's centre speed and its
  length along travel), the collision test, the hit map, and the rows of section 7 written to fail on the
  baseline as its last column says. Each of the baseline's defects must fail by the review's numbers: a
  rise of about 4,600 px/s, a flight of about 2,800, turn steps of several hundred deg/s in 10 ms, a phone
  mint ending at 940, and no stand-in word under the full sheet at 570.
- W1: one shelf, compact below 1200 wide, with `[data-new-seat]`, `[data-next-seat]` and `data-seat` on
  its squares at every width; the new seat inside the visible viewport on the first screen of mint at the
  gated sizes; the early return at line 1506 deleted; the `#svh` probe; 24 px of air above the couple's
  card and 16 px under its face on a phone; the leaving page inert and focus moved at the press; `.su` in
  flow; the strict removal of colour and shadow transitions and the Copy check. W1 changes no time in
  `playMint()` or `flight()`.
- W5a (step 7, before Passes A and B): the sealed handover and its press inside the brief's 360
  (`budget.pressMaxMs`); `playPress()` no longer turns a card.
- W4 pass 0 (step 9, before Passes A and B): the shared seal structure (`.seal-sh.is-rest`,
  `.seal-sh.is-up`, `.seal-face`) with no ampersand on any seal, the mint's two contact lines, `SH` deleted,
  the seat in the form pack 1 chose, and `__gift.sealSeat()`, which returns null if the seat was declined.
- W2 (step 10, before Passes A and B): `data-cp-open` on `.cp-page` with its five values; `?opened=1`; the
  whole seal in `.o-sealb`; `coupleHTML(turned, state)`; `openStateNow()`, `leavingHTML()`, `paperSource()`,
  `readPose()` and `tailOpen()` with their three call sites in `playStart()`; `still()` returning on the
  couple's scenes; its redeem timeline and its tail passing L1 to L6.

**Unblocks.** W2 builds to 4.1 and uses the kit. W4 restyles the two shadow layers without renaming them,
may flatten the card outside `.is-turning`, keeps the phone's perspective of 2400 and the lift without a
scale when it moves the 3D rules, and gives the hand-off `[data-own-square]` and `__gift.sealSeat()`. W5b
keeps the four `data-su-*` hooks on its sign-up still, with `[data-su-seal]` on its own square outside every
`[data-su-in]`, takes the square's box at 900 as the origin of its move in `home`, and brings that square in
on the path `seal-in`, which is always sampled, under L2. W5a's handover press is its own, inside the
brief's 360 (4.9).

**Size.** Three build passes and one repair pass. Pass 0 is about 70 lines and a data file. Pass A (steps 3
to 9) is the smaller of the two main passes. Pass B (steps 10 to 17) is about twice it; the hand-off is the
largest part. The repair pass is expected to be about the stand-in's word arrivals at one or two sizes, the
phone flight's `rise` once W1's shelf is real, and the phone turn's reach once W3-26 has measured it. About
380 lines change in a file of 2,130. One writer; one browser under the lab's lock; nothing is reported that
was not observed on the final state of the files. Numbers in this spec marked "expect", "predicted" or "computed" come
from the code and the tokens, not from a run; the gate's first run on the build is what confirms them.
