# W2 · The couple's opening

Baseline: `gift/gift-h.html` at `89742348`. Source of truth for what to fix: `gift/review-r1/REVIEW.md`.
All line numbers below are at the baseline. All times are milliseconds. All sizes are CSS px. "The builder"
is whoever builds from this spec; "the reviewer" is whoever reads the frames and rules on them.

The order is PLAN.md section 5, and it wins over any order stated here. W0 (steps 1 and 2), the one commit
of unconditional brief amendments (step 3), W1 (step 4) and W3 pass 0 (step 5) have landed before any of
this is built, so the gate exists, the couple's page already has W1's blocks, and W3's helpers and limits
are in the file. W2's passes X1 to X3 are step 6, followed by pack 1 and the hand check. W4 pass 0 (step 9)
lands the seal and seat contract on the baseline in the form pack 1 chose. W2's passes B1 and B2 are step
10, followed by W0's short pass that retires the legacy replay opening from everyday runs.

The pass contract is PLAN.md section 6. The builder commits nothing, pushes nothing and never edits
`gift/GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`.
The reviewer commits each accepted pass; Fable 5.2 makes those edits (the brief in its two commits of
section 10, the presentation's files as W6; PLAN.md J15). The builder may change `gift/gift-h.html`,
its own rows in `gift/gate/` by W0's procedure, its own exploration files, and its own section of
`gift/gift-h.notes.md`.

## 1. Outcome

The couple's page opens on a sealed envelope that waits. Nothing plays by itself except the envelope
settling into place. The couple open it with one press on the seal (or Enter, Space, or the plain "Open it"
caption), and from that press the seal lifts off whole, the flap turns back, the liner holds, the card comes
out, the seal comes to rest on the card in the place W4 keeps for it, and the envelope leaves below the
object's foot with no flap left behind. No part of it crosses a word at any phone size. Every move passes
the limits L1 to L6 that W3 states and the gate holds in `gift/gate/limits.json`; this spec has no speed
numbers of its own. The whole runs 2400 or under from the press. "Start your plan" is on the first screen
and live from the first frame at 390x664, and pressing it while the envelope is sealed or opening starts
the hand-off at once, inside its own 900. A scroll, a wheel, a key or a touch on empty page changes
nothing. Reduced motion tells the same story in three stills. Three versions of the gesture exist as
separate files for the founder to pick from, and only the picked one lands on the baseline.

## 2. Findings owned

| Review # | Reviewer ids | What it is | Where this spec closes it |
|---|---|---|---|
| 2 | C-04, CN-01, MO-07 (the `redeem` part) | The couple never open it, and any touch throws the opening away | 4.3, 4.5, 4.12 |
| 3 | MO-01 | The break cannot be seen. Under decision 2 it becomes the seal lifting | 4.7 rows 1 to 4 |
| 4 | C-03, MO-06 (the arrival part), CR-05 (the arrival part), CN-08 | The opening collides with the words | 4.4, 4.6, 4.7 |
| 8, behaviour only | CN-02 (the seal's behaviour) | The seal is torn. It now lifts off whole and is never split | 4.7, 4.10, step 3 of section 5 |
| 12, arrival only | MO-09 (the `redeem` part), C-11 | Reduced motion tells none of the story | 4.13 |
| minor | MO-11, CN-11 | The stray flap as the envelope leaves | 4.7 rows 11 and 12 |
| minor | C-10 | The lead repeats the venue and never says their names | 4.16 |
| minor | C-11 | No envelope at all under reduced motion | 4.13 |
| idea A | | The couple open the seal | the whole spec |
| idea F, first frame only | | The page's first frame is the last frame of the message and the email | 4.4 "the sealed pose" |

Decisions carried: 1 (they open it), 2 as far as behaviour (whole, never torn, shape, size and place kept;
the ampersand is taken off every seal by W4 pass 0, not here), 3 (no ladder change, counted from the press).

Not owned, and named so the border is clear:

| Thing | Owner | What W2 does about it |
|---|---|---|
| The phone layout, the fit, the object's size, the heading's size, the turn control's structure and place | W1 | Uses W1's hooks and calls `fitCouple(true)`. Writes no height threshold and no size class |
| Every word in or about the turn control | W4 | Writes none. Decides only when the control is shown |
| The square on the card's front (the blind place the seal rests in), the seal's material, the cover | W4 | Lands the seal on `__gift.sealSeat()`. Draws no square of its own |
| The speed limits, the sampled-path helpers, the turn, the start hand-off's sheet | W3 | Passes L1 to L6. Uses `sampled()`, `sm5`, `TRAVEL_AT`. Tells the hand-off what it starts from (4.12) |
| The started dead end and its envelope (`env: "used"`) | W1 builds, W4 draws | Touches neither |
| The message preview, the email image, the scenes `message` and `home` | W5b | Gives them the sealed pose of 4.4 and an assertion they can re-run |
| `gift/check-gift.mjs` and `gift/gate/` | W0 | Adds roles, limits, rows and baseline expectations by W0's own steps (7.1) |

## 3. Source map

| Lines | Name | What it does today | What changes |
|---|---|---|---|
| 156 to 166 | `.obj` sizes, `.o-cam`, `.obj.is-clip .o-cam` | Three native sizes. `is-clip` clips the camera at the object's foot | No new tokens. The clip is kept and is the floor of the whole opening |
| 169 to 170 | `.o-card`, `.has-env .o-card` | The card sits centred in the envelope's box | Unchanged. The sealed pose is a transform on top of it |
| 316 to 321 | `.o-liner`, `.ol-hinge`, `.ol-shape` | The flap's inside, the year's 80 squares | Unchanged. Gains one more animated pose: lying back at 90 degrees |
| 331 to 342 | `.ob-for`, `.ob-names`, `.ob-from`, `.ob-what`, `.ob-wm` | The pocket's printing. `.ob-from` has one size | `.ob-from` gains its M and S sizes (4.4) |
| 343 to 357 | `.o-flap`, `.of-hinge`, `.of-bands`, `.of-print` | The flap, its shadow strips and the venue's name | The seals leave `.of-hinge`. Nothing else |
| 358 to 378 | `.o-sealb`, `.seal`, `.seal .amp`, `.brk`, `.seal.is-t`, `.seal.is-b`, `.ping` | The seal whole (inside the flap's hinge), and as two halves cut along a zigzag | One whole layered seal, in `.o-sealb`, in every envelope. The halves, the zigzag and their clip paths are deleted (step 3). The ampersand is not W2's to delete: W4 pass 0 removes it from every seal |
| 381 to 390 | envelope states | `env-sealed`, `env-out`, `env-open`, `env-broken` (`env-used` after W1) | Lines 387 to 389 are deleted. No state rule names `.seal` any more: `.env-out .o-sealb` (line 383) already hides the layer, and one rule is added for `env-open` |
| 393 to 395 | `.fly` | The venue's flight wrapper | Unchanged, not used here |
| 524 to 541, 792 to 803 | the couple's page | After W1: `[data-cp-first]`, `[data-cp-words]`, `[data-cp-stage]`, `[data-cp-acts]`, `[data-cp-after]`, fitted by `fitCouple()` | A delta only (4.4): one state attribute, the sealed pose, the caption, a kicker, three strings |
| 846 to 861 | `SCENES`, `ALIAS`, `O` | The address | Adds `opened`, `idle`, two aliases |
| 881, 891 | `A()`, `fade()` | Every animation goes through one of them | `fade()` gains `from`, `to`, `fill` and `free`, so a still can fade out. `A()` is unchanged |
| under `fade()` | `bezier()`, `TRAVEL_AT`, `sm3`, `sm5`, `sampled()` | W3's helpers, landed by W3 pass 0 (plan step 5) before the explorations | Used as found, with W3's signature `sampled(name, el, d, delay, fn, o)`. Never redefined and never added a second time |
| 898 to 919 | `after()`, `landWhenDone()`, `settleMoment()`, `settleAll()` | A moment lands in the settled DOM | Unchanged. The opening is a moment |
| 925 to 933 | `still()` and its three document listeners | Any key but Tab, any press and any wheel settles the moment at once | Returns at once on the couple's scenes (4.12). The venue's side is untouched |
| 1139 | `frontHTML()` | The card front | Unchanged by W2. W4's seat and `o.sealKept` are used as W4 4.3 writes them. On the baseline W4 pass 0 has landed them (plan step 9); an exploration file lifts W4 4.3's contract whole (step 2) |
| 1180 to 1181 | `BRK`, `sealHTML()` | The zigzag, and a seal with an ampersand | `BRK` and the kinds `t` and `b` deleted. `sealHTML("w" \| "k" \| "f")` is W4's layered seal (W4 4.3), used as found |
| 1182 to 1197 | `envHTML()` | Liner, body, flap. The flap holds the whole seal and the top half; `.o-sealb` holds the bottom half | The flap draws no seal. `.o-sealb` holds the whole seal: bare, or as the button when `o.openable` |
| 1200 to 1212 | `objHTML()` | Stacks the parts | Adds the option `openable` and the caption |
| 1471 to 1472 | `playMint()`, the contact | Animates `box-shadow` on the seal | Not edited by W2. W4's contract (W4 4.3, item 5) has already made the shadow two layer fades at the same times, with the two transforms and their values kept (step 3) |
| 1736 to 1757 | `coupleHTML(turned)` | Paints the page settled, card out, both actions present | Becomes `coupleHTML(turned, state)` and paints sealed or settled |
| 1758 to 1780 | the arrival comment, `arrivalCam()` | A camera held at 0.8 so the liner and card fit | Deleted. `planOpen()` replaces it. There is no camera scale |
| 1781 to 1826 | `playRedeem()` with `BREAK 760, RISE 900, CLEAR 1320, FALL 1460, TEASE 1800` at 1784 | The arrival, played on load | Replaced by `arriveSealed()`, `openEnvelope()`, `playOpen()`, `playOpenReduced()` |
| 1874 | `turn()` | Turns the card | Returns at once unless the state is `settled` |
| 1898 to 1935 | `startHTML()`, `playStart()` | Nests `coupleHTML(false)` in the leaving copy and grows a sheet from the card's face | Three edits (4.12): the leaving copy is `leavingHTML()`, the sheet's source is `paperSource()`, and `tailOpen()` runs in the same call. W3 rewrites the rest and keeps the three |
| 1984 to 2013 | `sceneHTML()`, `go()`, `play()` | `redeem` plays on `go(s, true)` | `redeem` paints sealed. `play("redeem")` is the sealed arrival and arms the idle timer |
| 2014 | `replay()` | Replays the scene's moment | For `redeem`: paints sealed and plays the sealed arrival, as W0 expects |
| 2062 to 2078 | the click handler | Turns on a click on `.obj.is-turnable .o-card` | Adds the open control before the turn. `is-turnable` is only set once settled |
| 2083 to 2095 | `pressA`, `release()` | The card gives 0.985 on pointer down | The seal gets the same answer, under `html.anim` only |
| 2098 to 2102 | the resize handler (W1's form) | Repaints when the bucket changes, else `requestFit()` | Repaints in the current open state. `afterFit` is assigned so the sealed pose is planned again after every fit |
| 2105 to 2112 | `window.__gift` | `scenes, scene, replay, settle, at, turn`, and W1's `fit, view, names` | Adds `open, openState, idleOpenMs, plan`, and `hold` in exploration B |
| 2115 to 2126 | boot (W1's form) | Hides the stage until the type is in, then `play("redeem")` | Unchanged in form. `play("redeem")` now arrives sealed; with `?at=` it opens as if pressed |

## 4. Design

### 4.1 Shared names

W2 cites these and adds no second name for the same thing. Where another spec drafts a different name, the
name in this table is the one built, because its owner lands first or owns the thing.

| Name | Owner | Meaning |
|---|---|---|
| `[data-cp-first]`, `[data-cp-words]`, `[data-cp-sub]`, `[data-cp-stage]`, `[data-cp-acts]`, `[data-cp-after]` | W1 | The couple's page blocks |
| `fitCouple(force)`, `requestFit()`, `afterFit`, `busy()`, `focusHead()`, `data-fit-cap` (the fit's cap on `[data-cp-stage]`; the bare `data-cap` stays the mint caption's hook, PLAN.md J30), `__gift.fit()`, `__gift.view()`, `__gift.names(label)` | W1 | The fit, and how W2 asks for it again |
| `.cp-turn`, `[data-turn]`, `#turn-why`, `.cp-why`, `.cp-hint` | W1 (structure), W4 (words) | The turn control and its sentence |
| `[data-seal-seat]`, `.sq-blind`, `o.sealKept`, `.has-seal`, `sealHTML("w" \| "k" \| "f")`, `__gift.sealSeat()` | W4 | The place on the card's front where the seal rests, and the seal's three kinds |
| `.seal > .seal-sh.is-rest + .seal-sh.is-up + .seal-face` | W4 (pass 0) | The one seal structure. `.seal-sh.is-up` is the raised shadow, `.seal-sh.is-rest` the resting one. W2 adds nothing to the seal's markup |
| `bezier()`, `TRAVEL_AT`, `sm3`, `sm5`, `sampled(name, el, d, delay, fn, o)` | W3 (W3 4.1, pass 0) | A path placed in time. `name` is one of W3's closed list of seven: `turn`, `turn-back`, `flight`, `seal-home`, `seal-start`, `seal-in`, `card-home`. The helper throws on any other name. W2 calls it with `seal-home` and `card-home` only |
| `[data-cp-open]` | W2 | The state attribute, on the `.cp-page` that `coupleHTML()` returns. Values in 4.3 |
| `[data-cp-open-by]` | W2 | What opened it: `press`, `key`, `caption`, `idle` or `api` |
| `[data-open]`, `#open-seal` | W2 | The real button that opens it, and nothing else carries `data-open`. The gate's role `open-btn` is `#open-seal` |
| `[data-open-cap]` | W2 | The caption "Open it", a label for that button |
| `data-open-state` on `#card` | W2 | `sealed`, `opened` or `out` (4.3). W2's own build state. The gate tells the stills apart by what is painted and no gate row passes or fails on this attribute alone |
| `[data-open-still]` | W2 | A reduced-motion still: `sealed` or `opened` |
| `window.__gift.open()`, `?opened=1`, `__gift.openState`, `__gift.idleOpenMs`, `__gift.plan()` | W2 | Section 6 |

Every lookup of the couple's page in W2's code is by `[data-cp-open]`, never by `.cp-page`: on the start
scene the leaving copy of the page sits inside an outer `.cp-page` (line 1904), and a class lookup finds
the wrong one.

### 4.2 Three versions, one engine

The three versions are the same code with one configuration object. Nothing else may differ between the
three files, so what the founder compares is the gesture and the first frame, not three builds.

```js
var OPENV = { key: "a", target: "seal", wordsFirst: false, hold: false, idle: 4000, keep: true };      // open-a.html
var OPENV = { key: "b", target: "seal", wordsFirst: false, hold: true, idle: 4000, keep: true };       // open-b.html
var OPENV = { key: "c", target: "envelope", wordsFirst: true, hold: false, idle: 4000, keep: true };   // open-c.html
```

| | A · press to open | B · press and hold | C · the present page, started by a press |
|---|---|---|---|
| First frame on a phone | The sealed envelope alone, centred between the top bar and the action. The kicker and headline arrive after the card is out | As A | The kicker and headline are there from the first frame and the envelope stands under them, where the card will rest |
| What is pressed | The seal | The seal, held for 560. Letting go early lets it settle back | Anywhere on the envelope |
| What the couple feel | One press, then the page performs | The seal gives under the thumb before it lets go | The least change from today |
| What it costs | The words wait about two seconds | The hold takes the first 560, so the open liner is seen for about 310 where A gives it about 500. A short tap does nothing but show a second line. Two sampled paths that are on no list, `hold-flap` and `hold-dip` (4.8) | The envelope shares the first screen with a headline and stands lower |
| At 768 wide and up | Words in the left column from the first frame, in all three. Only the target and the hold differ | | |

Common to all three, and not what the founder is choosing between: the envelope waits sealed; the seal
lifts off whole and is never split; it comes to rest on the card; the caption "Open it"; Enter and Space;
the idle opening; the timeline from the card's rise onward; the limits; the floor at the object's foot;
nothing crossing a word; "Start your plan" live from the first frame; the couple's interruption rule; the
three reduced stills; the screen-reader sentences; `?opened=1` and `__gift.open()`.

`idle` and `keep` are in the object because each is a founder answer that can change (section 9), not
because the versions differ in them. In the exploration files the address can set them, so pack 1 can
show both answers from the same file: `?idle=` (4.11) and `?seat=0`, which sets `keep` to `false` (4.10).

The camera scale of the present build (0.8, line 1777) is dropped in all three. To keep the liner off the
words at 390x664 it would have to fall to 0.69, which takes the card's 11 px labels under the ramp's floor,
and the envelope's fall would still be one move of its whole height plus its flap, which W3's L1 refuses
for the M envelope (638 px against 493). The envelope makes room by dipping instead (4.6).

The edge tease of the present build (1800 to 2380) is dropped in all three. The time goes to the seal and
the liner, as the review's finding 3 asks. The painted edge stays as the resting sliver it already is.

### 4.3 The state machine

`data-cp-open` on the couple's page carries it. `data-cp-open-by` records the cause.

| `data-cp-open` | Meaning | DOM | Enters when | Leaves when |
|---|---|---|---|---|
| `sealed` | Waiting. Nothing is animating once the envelope has settled | `.obj.env-sealed`, the card `inert` and `aria-hidden`, the turn control not painted and not reachable, `is-turnable` absent | Paint of `redeem` without `?opened=1` | Pointer down on the target (`pressing`), or a click, a key, the caption, the idle timer or `open()` (`opening`) |
| `pressing` | A pointer is down on the target. In A and C the seal is at 0.94. In B the hold is running | As `sealed` in A and C. In B the DOM is already the settled frame, held by the timeline | `pointerdown` on the target | A and C: release on it (`opening`), or cancel or release elsewhere (`sealed`). B: 560 held (`opening`), or let go sooner (`sealed`) |
| `opening` | From the press to the seal landing | The DOM is already the settled frame (`.obj.env-out.has-seal`), held in the sealed pose by animations | t = 0 (B by pointer: t = 560) | t = `LAND` (2020), or a settle |
| `out` | The card is in its place with the seal on it. The envelope has just left, the words and the turn control are arriving | As `opening` | t = 2020 | t = 2400, or a settle |
| `settled` | Still. The page equals one loaded with `?opened=1` | `.obj.env-out.has-seal.is-turnable`, front face live, turn control live | `finishOpen()` runs | Never, in this page's life |

There is no way back from `settled` to `sealed` except a new load or `replay()`.

Three readings of the same state, so nothing has to guess:

| `data-cp-open` | `__gift.openState` (what the gate reads) | `data-open-state` on `#card` |
|---|---|---|
| `sealed`, `pressing` | `"sealed"` | `sealed` |
| `opening` | `"opening"` | `opened` |
| `out` | `"opening"` | `out` |
| `settled` | `"open"` | `out` |

How the state follows the clock. `opening` is set in script at the press. `out` is set by the `finish` of
one zero-length marker animation made through `A()` with a delay of `LAND` on the `[data-cp-open]` element
(keyframes `[{ opacity: 1 }, { opacity: 1 }]`, `d: 0`); its handler does nothing unless the state is
`opening`. `settled` is set only by `finishOpen()`, which is registered with `after()` and so runs whether
the moment ends by itself or is landed by `settle()`. Do not rely on the marker for `settled`:
`settleMoment()` finishes and then cancels (lines 907 to 913), and a cancelled animation's `finish` handler
is not a safe place for state. Because a paused animation never fires `finish`, `__gift.at(ms)` also sets
`opening` (below `LAND`) or `out` (from `LAND`) directly, and the matching `data-open-state`. It never sets
`settled`.

From the press until `finishOpen()`, the turn control's wrapper (`.cp-turn` on a phone; `[data-turn]` and
`.cp-hint` at 768 and up) carries `inert` and `aria-hidden="true"`. `finishOpen()` removes both in the
same task that sets `settled`. So a keyboard never lands on a control that is not painted or does nothing.

### 4.4 The page, and its first frame

This section is a delta on W1 4.2 and 4.3. W1's markup, CSS, fit and paddings stand as built. W2 changes
what is listed here and nothing else.

**The sealed pose** (idea F: this is the one frame the message preview, the email image and the page share).
`objHTML({ size: FIT ? FIT.size : cSize(), env: "sealed", openable: true, from: true, names, date, back:
"none", face: "front", id: "card" })`. Where the seat is kept (`OPENV.keep`) the call also passes
`sealKept: false`, so W4's kept seal is in its seat at opacity 0 from the first paint (W4 4.3, item 3).
On the flap, the venue in mono capitals as now. On the pocket, in
this order: "For" (label), the names, "From Glenmara House", "A private wedding plan", the wordmark. With
`?names=0` the first two lines are absent and nothing else moves. At S the "For" label is not shown and
the line is 11 px, as the baseline and W1 have it; the names are 17 px. The seal sits at the flap's point
at its present size and place (64, 56, 40), a plain indigo square with its inner square and no ampersand.

The card is drawn with `back: "none"` while sealed: the back face, and so the code, is not in the document
until `finishOpen()` writes it (4.15). W4 later moves the code's arrival to the first turn; this is the
same direction and W4 keeps it.

`.ob-from` needs two size rules it does not have, so the pocket holds a two-line name:
`.obj.is-m .ob-from { font-size: 15px; line-height: 20px; }` and
`.obj.is-s .ob-from { margin-top: 4px; font-size: 13px; line-height: 18px; }`.

**Light.** `.obj-light` is on in the sealed pose. `.obj-glow` (the indigo bounce) is at opacity 0 while
sealed and comes up when the liner shows: white outside, indigo inside.

**Phone, under 768 wide.** W1's flex column stands: words, stage, actions, with `data-lead="words"` and
`data-foot="card"` in all three versions. W2 does not use `data-lead="stage"` and adds no `data-foot`
value. The stage reserves the settled card, and the sealed envelope is posed over that layout by a
transform (`--o0`, 4.6), so nothing reflows when it opens.

What W2 changes in W1's phone markup:

```html
<div class="cp-words" data-cp-words>
  <p class="lab cp-kick" data-w data-proposal="w2-head">From Glenmara House</p>
  <h1 class="h28" id="head" tabindex="-1" data-head data-w data-proposal="w2-head">Orla &amp; Conor, this plan is yours.</h1>
  <p class="p20" data-cp-sub data-w>One place for the two of you to plan the whole day, together.</p>
</div>
```

`.cp-kick { margin: 0 0 4px; }` (16 high, so the kicker costs the words 20). The size of the object and
of the heading are whatever `__gift.fit()` reports with these words in; W2 states no threshold. Because the
kicker and the shorter headline change the words' height, W2 re-proves W1's size floors (gate PH-06.fit)
in both states at all eight phone sizes, and reports the new record of every viewport (7.2, W2-02).

Predicted, to be replaced by the measured record in `gift/gift-h.notes.md`. The headline is taken as one
line at 20/30 at a 358 px measure and two lines at 28/36. A difference of more than 8 px from a row here
is reported to the reviewer before it is accepted; a difference in `size` is a failure of PH-06.fit, not
a note.

| | 390x664 (M, heading 20) | 375x553 (S, heading 20) |
|---|---|---|
| Top bar | 0 to 48 | 0 to 48 |
| Kicker, headline (settled) | 48 to 64, 68 to 98 | 48 to 64, 68 to 98 |
| Card face (settled) | 130 to 548 | 142 to 424 |
| Object box (the envelope's box; the floor is its bottom) | 113 to 565 | 130 to 436 |
| Turn control text (settled) | 564 to 584 | 440 to 460 |
| "Start your plan" | 604 to 652 | 493 to 541 |
| Sealed envelope, A and B | 84 to 536 | 102 to 408 |
| "Open it" caption text, A and B | 548 to 568 | 420 to 440 |
| Sealed envelope, C | 113 to 565 | 130 to 436 |
| "Open it" caption text, C | 573 to 593 | 444 to 464 |

Before it opens, in A and B on a phone, the only words on screen outside the object are the wordmark, the
caption "Open it" and "Start your plan". The envelope itself says who it is from, who it is for and what
it is, and the gate asserts that it does (W2-03): hiding the page's words is only allowed because the
envelope carries them. The kicker and headline are in the DOM from the first frame at opacity 0, in their
settled place, so a screen reader has them, the fit measures them and nothing shifts when they arrive:

```css
@media (max-width: 767px) {
  [data-cp-open].is-words-after:is([data-cp-open="sealed"], [data-cp-open="pressing"]) [data-cp-words] > * { opacity: 0; }
}
```

`is-words-after` is on the page when `OPENV.wordsFirst` is false. The sealed envelope overlaps that empty
space; that is the point. The children of the words block arrive in order from 1900, 40 apart (4.7), and
all are at opacity 1 by 2340. The after block never animates.

While sealed or pressing the turn control keeps its place and is not painted or reachable:

```css
[data-cp-open]:is([data-cp-open="sealed"], [data-cp-open="pressing"]) :is(.cp-turn, [data-turn], .cp-hint) { visibility: hidden; }
```

`visibility`, not `display`: the stage's natural height, and so the fit, is the same sealed and settled.

**768 wide and up.** Two columns as now, in every version, and the words are present from the first frame.
The `big` branch changes in two strings only: the kicker (`.k.kick`) reads "From Glenmara House" and the
headline reads "Orla & Conor, this plan is yours.", both with `data-proposal="w2-head"`. The sealed
envelope stands in the object's box in the right column (`--o0` is 0). The caption sits where the hint
sits (22 under the box). "Turn it over" keeps its place in the actions row and is not painted while sealed,
so "Start your plan" never moves.

The opening happens in the object's own column at these widths. A centred envelope that then travels to
the column was considered and is not built: under W3's L1 the XL card could make that move (up to 457 px)
only as a 900 travel of its own, which the 2400 cannot spare, and it would remake a page the review lists
as one not to lose. It is built as a further exploration only if the founder asks (section 9); the gate
row that pins the desk rectangles is re-based by W2 for the new strings only (7.1).

**The action and the first frame.** "Start your plan" is painted in the first frame, is never animated in,
and keeps its rectangle through every state.

### 4.5 The control

The seal is the button. The caption is its label, so the visible words are its accessible name. In an
openable envelope `.o-sealb` is written without `aria-hidden`; in every other envelope it keeps it.

```html
<div class="o-sealb">                                  <!-- line 360: left 0, top 0, ew by fd, z-index 5, pointer-events none -->
  <div class="os-x">                                   <!-- the flight: translate only -->
    <button type="button" class="seal-btn" id="open-seal" data-open aria-describedby="open-desc">
      <span class="os-s">                              <!-- the press, the lift, the landing scale -->
        <span class="seal is-w" aria-hidden="true"><i class="seal-sh is-rest"></i><i class="seal-sh is-up"></i><i class="seal-face"></i></span>   <!-- sealHTML("w"), W4's -->
      </span>
    </button>
  </div>
  <i class="ping" aria-hidden="true"></i>
</div>
...
<!-- children of .obj, after .o-arr, so the floor never clips them -->
<label class="open-cap" for="open-seal" data-open-cap><i class="mk" aria-hidden="true"></i>Open it</label>
<p class="open-more s13" data-open-more data-proposal="w2-hold" hidden>Keep holding the seal, or press Open it.</p>   <!-- B only -->
<p class="sr" id="open-desc">A sealed envelope from Glenmara House, for Orla &amp; Conor.</p>
```

- `.os-x { position: absolute; inset: 0; }`.
- `.seal-btn`: `position: absolute; left: 50%; top: 100%; width: var(--sl); height: var(--sl); margin:
  calc(var(--sl) / -2) 0 0 calc(var(--sl) / -2); padding: 0; border: 0; background: none; appearance: none;
  border-radius: var(--slr); pointer-events: auto; cursor: pointer; touch-action: manipulation;
  -webkit-touch-callout: none; user-select: none;`. W1 sets `pointer-events: none` on `.obj`; the button and
  the caption are the two things W2 turns back on.
- `.os-s { position: absolute; inset: 0; transform-origin: 50% 50%; }`. The `.seal` inside it fills it
  (`left: 0; top: 0; margin: 0; width: 100%; height: 100%;`, as `.fly .seal` does at line 395).
- Target: `.seal-btn::after { content: ""; position: absolute; inset: -12px; }`, so the hit area is 88, 80
  and 64 at the three sizes, never under 44. In C the `::after` covers the whole envelope:
  `inset: calc(var(--sl) / 2 - var(--fd)) calc(var(--sl) / 2 - var(--ew) / 2) calc(var(--fd) + var(--sl) / 2 - var(--eh));`.
  The pseudo-element belongs to the button, so W1's rule that no point resolves to the liner, the pocket
  or the flap still holds.
- Focus ring: `.seal-btn:focus-visible { outline: 2px solid #111111; outline-offset: 3px; }` (the page rule
  at line 85 would draw it white on white paper). Never animated.
- Hover, fine pointers only, and only under `html.anim`: `html.anim .seal-btn:hover .os-s { transform:
  translateY(-2px); }` with `transition: transform 140ms var(--ease)` declared on `html.anim .os-s`. Under
  reduced motion there is no transition and no hover move.
- Pointer down on the target answers at once, under `html.anim` only: `.os-s` scales to 0.94 in 80 on
  `--ease`, as a free animation with a forwards fill (the pattern at lines 2083 to 2095). It is cancelled
  when the opening starts, which begins from 0.94. Under reduced motion nothing scales.
- The seal's shadow is the two `.seal-sh` layers, cross-faded. A box shadow is never animated.
- `.open-cap`: `position: absolute; left: 50%; top: 100%; transform: translate(-50%, var(--o0, 0px));
  margin-top: 12px; display: inline-flex; align-items: center; gap: 10px; font-size: 15px; line-height:
  20px; font-weight: 600; color: #ffffff; white-space: nowrap; cursor: pointer; pointer-events: auto;` with
  `::after { content: ""; position: absolute; inset: -12px -16px; }` for a 44 high target. `.mk` is the
  hint's marker as it is at line 538 (10 px, radius 2, `#4f46e5`). At 768 and up `margin-top` is 22. In C
  on a phone `margin-top` is 8 and the `::after` is `inset: -24px -16px 0`, so the target never reaches
  "Start your plan" (its lower edge is 3 px or more above the button at every fitted size).
- `.open-more` (B only): `position: absolute; left: 50%; top: 100%; transform: translate(-50%, var(--o0,
  0px)); margin-top: 38px; white-space: nowrap; color: #d4d4d8;`. It is shown only after a hold is let go
  early, and only where it fits above the action: if its bottom would pass the top of `[data-cp-acts]` it
  stays hidden and the live region says the sentence instead. Its sentence waits on the founder, so it has
  an entry `w2-hold` in `gate/proposals.json` beside its `data-proposal` (7.1).
- Keyboard: it is a native button, so Enter and Space open it. Tab order on a phone: the seal, then "Start
  your plan". At 768 and up: "Start your plan", then the seal (DOM order follows the columns).
- Name and role, as a screen reader gives them: "Open it, button", then the description. Do not add
  `aria-label`; it would replace the label.
- The object's own label follows the state. Sealed: `role="group" aria-roledescription="envelope"
  aria-label="Your envelope, from Glenmara House, for Orla & Conor"`. Settled: the present card label
  (line 1739) and `aria-roledescription="card"`.
- From t = 0 the button is `aria-disabled="true"` and ignores every press: a double tap does nothing. If it
  held focus, focus moves at t = 0 to `#head` through W1's `focusHead()`.
- `finishOpen()` puts the object's markup in the form `?opened=1` paints: `.os-x` and the button are
  removed, `.o-sealb` holds a bare `sealHTML("w")` and regains `aria-hidden="true"`, and the caption, the
  second line and `#open-desc` are removed.
- A press on the envelope away from the seal, in A and B, does nothing. The envelope's parts take no
  pointer after W1, the press reaches the page, and the page ignores it. There is no nudge (section 9).

### 4.6 The plan: where everything goes

There is no camera. The object's box stays where the settled card needs it. The sealed envelope is offset
from that box, dips to make room for its liner, the card rises out of it into its own place, and the
envelope goes down through the floor at the box's foot, the same line the venue's envelope rises from.

`planOpen(ob)` measures once, from boxes that no transform touches, and returns whole pixels. The four
numbers in `LIM` are W3's limits (W3 4.1) turned into distances for the durations this timeline uses; they
are the only place they are typed, and the gate measures the real speeds independently.

```js
/* W3 4.1: a small object on --travel in 900 (218 px, L2); a card's length in 560 and an envelope's in 900 (L1);
   a small object on the seal's sampled path in 900 (L2; see the flight's row in 4.7 for why 450). */
var LIM = { sealDip: 210, cardRise: 0.68, envLeave: 1.09, path900: 450 };
var PLAN = null;
function planOpen(ob) {
  var page = ob.closest("[data-cp-open]"), ph = innerWidth < 768, alone = ph && !OPENV.wordsFirst;
  var posed = /sealed|pressing/.test(page.getAttribute("data-cp-open"));
  var cur = posed ? parseFloat(ob.style.getPropertyValue("--o0")) || 0 : 0;       // the offset now on the card
  var box = ob.getBoundingClientRect();                                           // .obj itself is never transformed
  var eh = box.height, fd = $(".o-flap", ob).offsetHeight, ch = $(".o-card", ob).offsetHeight;
  var zt = $(".cp-top", page).getBoundingClientRect().bottom;                     // the zone's top: under the top bar
  var zb = ph ? $("[data-cp-acts]", page).getBoundingClientRect().top             // its foot: the action on a phone,
              : $("[data-cp-first]", page).getBoundingClientRect().bottom;        // the first screen's foot from 768
  var cap = 12 + 20;                                                              // the caption's gap and line
  var o0 = alone ? Math.min(0, Math.round(zt + Math.max(8, (zb - zt - eh - cap) / 2) - box.top)) : 0;
  var roof = ph && !alone ? wordsFoot(page, box) + 16 : zt + 8;                   // nothing of the liner goes above this
  var dip = function (o) {                                                        // the dip that keeps the liner under the roof
    var d = Math.max(0, Math.ceil(roof + fd - (box.top + o)));
    return d + Math.ceil(d * d / (19.74 * fd));                                   // and the margin for its swing (below)
  };
  var d1 = dip(o0);
  if (d1 > LIM.sealDip && o0 < 0) { o0 = Math.min(0, o0 + d1 - LIM.sealDip); d1 = dip(o0); }   // stand lower before dipping further
  d1 = Math.min(d1, LIM.sealDip);
  var rmin = Math.ceil(ch * 0.22);
  if (o0 + d1 < rmin) d1 = rmin - o0;                                             // the card always rises at least a fifth of itself
  var r = o0 + d1, rest = Math.round(eh - r);                                     // the card's rise; the envelope's way down to the floor
  var s = OPENV.keep ? __gift.sealSeat() : null, dx = 0, dy = 0, fly = 0;
  if (s) {
    dx = Math.round(s.x + s.width / 2 - (box.left + box.width / 2));
    dy = Math.round(s.y + s.height / 2 - cur - (box.top + fd + o0 + d1));
    fly = Math.ceil(Math.hypot(0.1 * dx, 0.7 * dy) + Math.hypot(0.9 * dx, 0.3 * dy));   // the path's control polygon: never shorter than the path
  }
  var apex = box.top + o0 + d1 - fd;                                              // the liner's point while it holds
  var ok = r >= rmin && r <= Math.floor(LIM.cardRise * ch) && rest <= Math.floor(LIM.envLeave * eh) && fly <= LIM.path900 &&
    apex >= (ph ? (alone ? zt : roof - 8) : 4) &&
    (!alone || (box.top + o0 >= zt + 7 && box.top + o0 + eh + cap <= zb));
  return { size: FIT ? FIT.size : cSize(), o0: o0, d1: d1, r: r, rest: rest, dx: dx, dy: dy, fly: fly, apex: Math.round(apex), roof: Math.round(roof), ok: ok };
}
```

`wordsFoot(page, box)` is the lowest bottom edge among the `[data-w]` elements inside `[data-cp-words]`
that are painted and lie above the box's middle; `zt` if there are none.

**The swing margin.** The flap and the dip share one curve and one start, so at progress p the liner's
point stands `fd * (1 + cos(p * 180deg)) - d1 * (1 - p)` below where it ends. Near the end that is
negative: the point passes its resting height by up to `d1 * d1 / (19.74 * fd)` (8 px for the M envelope
at 390x664) and comes back. The plan dips by that much more, so the point never rises above the roof by
more than a pixel at any moment, not only at rest.

**The sealed pose**, in CSS, so that nothing is animating while it waits. `poseSealed()` sets `--o0` and
`--d1` in px on `#card` and stores the plan:

```css
[data-cp-open]:is([data-cp-open="sealed"], [data-cp-open="pressing"]) .obj :is(.o-liner, .o-body, .o-flap, .o-sealb, .o-card) { transform: translateY(var(--o0, 0px)); }
[data-cp-open]:is([data-cp-open="sealed"], [data-cp-open="pressing"]) .obj-glow { opacity: 0; }
```
```js
function poseSealed() {
  var page = $("[data-cp-open]"), ob = $("#card");
  if (!page || !ob || !/sealed|pressing/.test(page.getAttribute("data-cp-open"))) return;
  PLAN = planOpen(ob);
  ob.style.setProperty("--o0", PLAN.o0 + "px"); ob.style.setProperty("--d1", PLAN.d1 + "px");
}
afterFit = poseSealed;    /* W1 calls it at the end of every fit that ran; no fit runs during an opening */
```

**When the plan is not `ok`.** W2 never sets a size class. It sets `data-fit-cap` on `[data-cp-stage]` to the
next size down and calls `fitCouple(true)`, once; the fit calls `poseSealed()` again. If the plan is still
not `ok`, the opening plays in its still form (4.13) at that window, with motion on or off. At every gated
size the plan must be `ok` with no cap (W2-12): a cap there would lower one of W1's size floors, which
PH-06.fit forbids. The cap and the still form exist for windows nobody tested.

**Does the sealed envelope fit where the settled card fits?** Yes, without a second fit. In A and B on a
phone the sealed envelope and its caption need `eh + 48` between the top bar and the action (8 above, 12
and 20 for the caption, 8 below). The settled layout already holds `words + ch + 72` there (24, the card,
16, the control's 20 and 12). `eh - ch` is 34 at M and 24 at S, so the sealed pose fits whenever the words
block is 10 px or more, and the kicker and one heading line are 46 at their smallest. In C the envelope
stands in its own box.

**The floor.** `ob.classList.add("is-clip")` at the press, removed in `finishOpen()`, as line 1788 does.
`o0` is never positive, so the sealed envelope is never below the floor before the press. The dip takes
the envelope's foot through the floor; that is the same line the venue's envelope rises from.

Predicted plans, to be replaced by the measured `__gift.plan()` of every gated size in
`gift/gift-h.notes.md`. Phone rows follow from the table in 4.4. Desk rows take the top bar as 64 and the
hint under the object as one 20 px line 22 below it, so the object's box top is 162, 112 and 96. The
acceptance is `ok` and the gate's own measurements, not these numbers.

| Viewport, version | size | `o0` | `d1` | `r` | `rest` | Liner's point while it holds |
|---|---|---|---|---|---|---|
| 390x664, A and B | m | -29 | 165 | 136 | 316 | 63 (the roof is 56) |
| 390x664, C | m | 0 | 197 | 197 | 255 | 124 (the headline ends at 98) |
| 375x553, A and B | s | -28 | 91 | 63 | 243 | 67 |
| 375x553, C | s | 0 | 115 | 115 | 191 | 119 |
| 1440x900, all | xl | 0 | 136 | 136 | 406 | 76 |
| 1280x800, all | xl | 0 | 190 | 190 | 352 | 80 |
| 1024x768, all | xl | 0 | 207 | 207 | 335 | 81 |

### 4.7 The timeline from the press (version A, and C)

`t = 0` is the click, the key, the idle timer or `open()`. Every duration is on the ladder; delays are not
durations. "Envelope" means the four elements `.o-liner`, `.o-body`, `.o-flap`, `.o-sealb`, each given the
same keyframes and timing (they cannot share a wrapper: the card sits between them in the stacking order).
"Held" means a two-keyframe opacity animation with equal values and `fill: "backwards"`, which keeps a
part opaque (or absent) until the moment the settled DOM should take over.

Named constants, so no number is typed twice:
`FLAP = 160, GLOW = 500, RISE = 1120, LEAVE = 1280, LAYBACK = 1300, WORDS = 1900, LAND = 2020, HIT = 2100, TURNCTL = 2180, END = 2400`.

| # | Beat | Element | Property, from to | Duration | Delay | Curve | Fill |
|---|---|---|---|---|---|---|---|
| 1 | The caption goes | `.open-cap` | opacity 1 to 0 | 140 | 0 | ease | both |
| 2 | The seal lifts, whole | `.os-s` | `scale(0.94)` or `none`, to `translateY(-10px) rotate(-6deg) scale(1.14)` | 560 | 0 | ease | both |
| 3 | Its shadow widens | `.seal.is-w .seal-sh.is-rest` 1 to 0, `.seal.is-w .seal-sh.is-up` 0 to 1 | opacity | 220 | 0 | ease | both |
| 4 | The flap lets go and turns back | `.of-hinge` | `perspective(1100px) rotateX(0deg)` to `rotateX(180deg)` | 900 | `FLAP` | travel | both |
| 4 | and its inside comes up | `.ol-hinge` | `perspective(1100px) rotateX(-180deg)` to `rotateX(0deg)` | 900 | `FLAP` | travel | both |
| 5 | The flap's shadow strips go | `.of-bands` | opacity 1 to 0 | 140 | 440 | ease | both |
| 6 | The envelope dips to make room | envelope, and `.o-card` | `translateY(o0)` to `translateY(o0 + d1)` | 900 | `FLAP` | travel | both |
| 7 | The indigo bounce comes up | `.obj-glow` | opacity 0 to 1 | 560 | `GLOW` | ease | both |
| 8 | The liner holds | nothing moves from 1060 to 1120 | | | | | |
| 9 | The card rises into its place | `.o-card` | `translateY(o0 + d1)` to `none` | 560 | `RISE` | travel | forwards |
| 10 | The seal leaves the envelope for the card | `.os-x` | the path below, `none` to `translate(dx, dy)` | 900 | `RISE` | sampled, `seal-home` | both |
| 10 | and squares up as it goes | `.os-s` | the lifted pose to `scale(1.08)`, by `sm5` | 900 | `RISE` | sampled, `seal-home` | forwards |
| 10 | its layer stays until it lands | `.o-sealb` | opacity held at 1 | 900 | `RISE` | ease | backwards |
| 11 | The flap's inside lies back, so only the pocket is seen leaving | `.ol-hinge` | `rotateX(0deg)` to `rotateX(90deg)`, same perspective | 560 | `LAYBACK` | travel | forwards |
| 11 | and is gone edge-on | `.o-liner` | opacity held at 1 | 560 | `LAYBACK` | ease | backwards |
| 12 | The envelope leaves below the floor | `.o-liner`, `.o-body`, `.o-flap` (not `.o-sealb`) | `translateY(o0 + d1)` to `translateY(o0 + d1 + rest)` | 900 | `LEAVE` | travel | forwards |
| 12 | and stays opaque until it has left | `.o-body`, `.o-flap` | opacity held at 1 | 900 | `LEAVE` | ease | backwards |
| 13 | The words arrive (phone, A and B only) | each child of `[data-cp-words]`, in order | opacity 0 to 1, `translateY(12px)` to `none` | 360 | `WORDS`, then 40 apart | ease | both |
| 14 | The seal lands: the card's own seal takes over | `.seal.is-k` | opacity held at 0 | 900 | `RISE` | ease | backwards |
| 14 | and presses | `.seal.is-k` | `scale(1.08)` to `scale(0.94)` | 80 | `LAND` | travel | both |
| 14 | its lifted shadow goes | `.seal.is-k .seal-sh.is-up` | opacity 1 to 0 | 80 | `LAND` | travel | both |
| 14 | and settles | `.seal.is-k` | `scale(0.94)` to `none` | 140 | `HIT` | ease | forwards |
| 14 | its resting shadow comes | `.seal.is-k .seal-sh.is-rest` | opacity 0 to 1 | 140 | `HIT` | ease | both |
| 15 | The card gives under it | `.arrive` | `none` to `scale(0.985)` | 80 | `HIT - 40` | travel | both |
| 15 | and comes back | `.arrive` | `scale(0.985)` to `none` | 220 | `HIT + 40` | ease | forwards |
| 16 | The turn control arrives | `.cp-turn` (phone); `[data-turn]` and `.cp-hint` (768 and up) | opacity 0 to 1 | 220 | `TURNCTL` | ease | both |
| 17 | Marker | `[data-cp-open]` | `out` at `LAND` | 0 | `LAND` | ease | both |

Total: 2400 (row 16 ends it). Every row is created in the one call that handles the press, so the gate's
rule that a moment's animations are made together (G0-06) holds. W4 pass 1 adds two holds beside this
table (W4 4.4; PLAN.md J25): `.o-liner` held at 1 for 900 from `LEAVE` and `.ol-hinge` held at 1 for 560
from `LAYBACK`, with the state rule `.env-out .ol-hinge { opacity: 0; }`. Both holds are created in this
same press call, so G0-06 still holds, and they change no row and no time of this table. OBJ-38 is their
test.

The seal's path (row 10). W3's `sampled(name, el, d, delay, fn, o)`, called with the name `seal-home`, one
keyframe every 10 ms, progress `u = sm5(tau)`, a quadratic from (0, 0) to (`dx`, `dy`) with its control
point at (`0.1 * dx`, `0.7 * dy`): it goes up with the card first and then across to its corner. The name
comes first in every call; a call without it, or with a name off W3's list, throws.

```js
var osx = $(".os-x", ob), oss = $(".os-s", ob);
sampled("seal-home", osx, 900, RISE, function (t) { var u = sm5(t), q = 1 - u;
  return { transform: "translate(" + (2 * q * u * 0.1 * p.dx + u * u * p.dx).toFixed(2) + "px, " + (2 * q * u * 0.7 * p.dy + u * u * p.dy).toFixed(2) + "px)" }; });
sampled("seal-home", oss, 900, RISE, function (t) { var u = sm5(t);
  return { transform: "translateY(" + (-10 * (1 - u)).toFixed(2) + "px) rotate(" + (-6 * (1 - u)).toFixed(2) + "deg) scale(" + (1.14 - 0.06 * u).toFixed(4) + ")" }; }, { fill: "forwards" });
```

What each beat gives, and which limit it was checked against. These are derived from the two curves, not
measured; the gate measures them (7.2).

| Beat | What is seen | Checked against |
|---|---|---|
| The seal's own life | It moves in the first frame and is 97 per cent lifted by 333, when the flap passes 5 degrees. The flap passes 20 degrees at about 454. So the seal has about 330 on its own, whole, before the flap is seen to move. It is one element from the press to the landing, never clipped, never at an opacity between 0 and 1 | The gate's `opening.liftMinMs` 300 and `opening.liftMaxMs` 400, read by OPEN-06 (stepped every 20 it reads 320). The lift is on `--ease` over 10 px, so under W3 4.1 it is not a story move and L5 and L6 do not apply to it. W2 keeps 560 by its own choice: it spans 189 between 10 and 90 per cent, where the draft's 360 spanned 122 |
| The flap | From 5 to 96 degrees takes about 270 (the baseline takes 84). It is past 170 degrees at about 790 | `opening.flapMinMs` 250, measured from 20 to 160 degrees as OPEN-06 defines it; this timeline gives about 295 (computed). L3: 180 degrees in 900 on `--travel` peaks at 990 degrees a second, under 1,050 |
| The dip | At most 210 px in 900 | L1 for the envelope and the card. L2 for the seal that rides it: 210 px in 900 peaks at 1,155 px a second, under 1,200 |
| The liner's hold | Open and uncovered from about 790 until the rising card reaches its foot at about 1300: about 500, with 60 of complete stillness | W2's own floor: 300 in a row (280 in B) |
| The card | It rises `r` and stops in its settled place. It never returns downward, so it cannot cross the headline: its top ends 24 or more below it | L1: `r` is at most 0.68 of the card's height in 560. L5: 191 |
| The seal's flight | One curve, its control polygon at most 450 px, in 900. It lands 340 after the card has stopped, presses, and the card gives: the venue's contact beat, answered | L2. The path's parameter is not its length, so its speed can reach 2.4 times the polygon's length over the duration; 450 px in 900 keeps that under 1,200 px a second. At the predicted phone plan the polygon is about 305 px and the peak is near 630; at the largest desk plan the polygon is about 402 px |
| The lay-back | 90 degrees in 560 from 1300, edge-on at 1860 | L3: 796 degrees a second. The draft's 360 gave 1,238 and failed |
| The envelope leaving | It starts at 1280 while the card is still coming out. Only the pocket is seen going down, opaque, through the floor. Its top reaches the floor exactly at 2180, the frame the turn control begins to arrive, so the two never share a frame. Nothing is left under the card | L1: `rest` is at most 1.09 of the envelope's height in 900. The gate's OPEN-08 |
| The words | They start at 1900, after the liner is edge-on at 1860 and the pocket is nine tenths gone. All are at opacity 1 by 2340 | The gate's OPEN-04, and W2-11 |

C uses this table unchanged. Only its plan differs (`o0 = 0`, a larger `d1`), and row 13 does not run.

### 4.8 Version B: press and hold

The press is a hold of 560 on the seal. While the pointer is down the seal gives and lifts and the flap's
point parts from the pocket; letting go before 560 lets everything settle back; holding through commits
and the rest plays. The whole timeline is created at the pointer down, in one call, with `t` counted from
the pointer down, so nothing is created later without an input. Rows 9 to 17 of 4.7 run at their own
times. These rows replace rows 1 to 7:

| # | Beat | Element | Property, from to | Duration | Delay | Curve | Fill |
|---|---|---|---|---|---|---|---|
| H1 | The seal takes the thumb | `.os-s` | `none` to `scale(0.94)` | 80 | 0 | ease | both |
| H2 | The seal lifts under it | `.os-s` | `scale(0.94)` to the lifted pose | 560 | 80 | ease | forwards |
| H3 | Its shadow widens | the two `.seal-sh` layers | opacity | 220 | 80 | ease | both |
| H4 | The flap parts, waits for the hold, then turns back | `.of-hinge`, and `.ol-hinge` 180 degrees behind it | one sampled path: 0 to 24 degrees between 220 and 560, 24 to 180 between 560 and 1120, each by `sm5` | 900 | 220 | sampled, `hold-flap` | both |
| H5 | The caption goes, and the strips | `.open-cap`, `.of-bands` | opacity 1 to 0 | 140 | 420 | ease | both |
| H6 | The envelope dips | envelope, and `.o-card` | `translateY(o0 + d1 * sm5(tau))` | 560 | 560 | sampled, `hold-dip` | both |
| H7 | The indigo bounce comes up | `.obj-glow` | opacity 0 to 1 | 560 | 720 | ease | both |
| H8 | Marker | `[data-cp-open]` | `opening` at 560, if the hold was not let go | 0 | 560 | ease | both |

```js
var ang = function (tau) { var t = 220 + 900 * tau; return t <= 560 ? 24 * sm5((t - 220) / 340) : 24 + 156 * sm5((t - 560) / 560); };
sampled("hold-flap", fh, 900, 220, function (tau) { return { transform: "perspective(1100px) rotateX(" + ang(tau).toFixed(2) + "deg)" }; });
sampled("hold-flap", lh, 900, 220, function (tau) { return { transform: "perspective(1100px) rotateX(" + (ang(tau) - 180).toFixed(2) + "deg)" }; });
```

H4 and H6 are sampled paths named `hold-flap` and `hold-dip`. They are not on W3's closed list of seven
and they do not join it unless B is picked. They exist only in the exploration, where they run only in
`open-b.html`: the engine adds the two names to the exploration copy's own `SAMPLED` list in one line that
all three files carry, `if (OPENV.hold) SAMPLED.push("hold-flap", "hold-dip");`, so the three files still
differ by the `OPENV` line alone and `open-a.html` and `open-c.html` never hold them. `gate/limits.json`'s
`paths.allowed` keeps W3's seven, so the ladder row (MOT-15) reads these two paths on `open-b.html` as
paths off the list. That red is B's cost, it is the one red result an exploration file may be shown with
(4.17), the reviewer accepts exactly that red and no other (PLAN.md J32), and pack 1 states it beside B in plain words: B needs two more sampled paths than A or C. If the
founder picks B, W3 adds the two names to `SAMPLED` and to `paths.allowed` before W2 B1, and the
two-curves amendment then names nine paths, not seven (section 10). Neither name is ever written into the
baseline before that.

Checked: the flap passes 5 degrees at about 332, so the seal has its 300; 156 degrees by `sm5` in 560 peaks
at 522 degrees a second (L3); the path's speed is zero at 560, so a hold that commits and a hold that is
still deciding look the same until that frame; the flap is past 170 degrees at about 986 and uncovered
until about 1300. The draft's plain 560 travel for the same 156 degrees peaked at 1,379 and failed L3.

- **Letting go before 560** (`pointerup` or `pointercancel` while the state is `pressing`):
  `abandonHold()` reads the computed `transform` of `.os-s`, `.of-hinge` and `.ol-hinge` and the computed
  opacity of the caption and the two shadow layers; cancels every animation of the moment (cancel, not
  finish) and empties `MOMENT` and `AFTER`; restores the sealed DOM; sets `sealed`; then plays each read
  value back to its sealed value over 220 on `--ease`, as free animations with `fill: "none"`. The second
  line appears under the caption (4.5) and stays until the envelope opens. The idle timer is armed again.
- **Holding to 560** commits. A release after that does nothing.
- The button takes pointer capture at the pointer down, so a thumb that drifts off the seal still ends the
  hold where it should. A scroll that starts on the seal arrives as `pointercancel` and abandons.
- The caption, Enter, Space, the idle timer and `__gift.open()` open it without a hold: the same timeline
  plays through and the state is `opening` from t = 0. Only a pointer on the seal itself needs holding.
  Tell the two apart with a flag set on the seal's `pointerdown` and cleared on its next `click`; a `click`
  that arrives with the flag set is ignored, because the hold already decides.
- `contextmenu` on the seal is prevented, or a long press on Android opens a menu at about 500.
- Under reduced motion there is nothing to feel under the thumb, so B behaves as A: a press opens it.
- One optional line, B only and only if the founder says so: `if (navigator.vibrate) navigator.vibrate(12)`
  at the commit. It is outside the lock's vocabulary, so it is a checkpoint (section 9) and is not built
  until answered.

### 4.9 Version C: the present page, started by a press

`wordsFirst: true`. On a phone the kicker and headline are visible from the first frame, the envelope
stands in the object's box under them, and the roof is 16 under the last word above it, so the liner opens
beneath the words and never reaches them. `target: "envelope"`: the seal button's `::after` covers the
whole envelope, so a press anywhere on it opens it. The seal still lifts first and the timeline is 4.7.
The caption sits 8 under the envelope's box. C shows the founder what the least change gives, and what it
costs: the envelope stands about 30 px lower, shares the first screen with a headline, and its card has
further to rise.

### 4.10 Where the seal comes to rest

The seal rides the card and stays on it, whole and at its own size, in the place W4 keeps for it: the
blind square at the top right of the front's plate, `[data-seal-seat]`, `--sl` square, `--pp` from the
plate's top and right (W4 4.3). W2 draws no square of its own, has no tokens for one and does not scale
the seal down. The founder is shown one square, once (section 9).

- In the settled DOM the couple's object is painted with `sealKept: true`, so it has `.has-seal` and the
  place holds `sealHTML("k")`. That is what `?opened=1` paints and what the opening ends on.
- The flying seal ends its path at `scale(1.08)` with its centre on the centre of `__gift.sealSeat()`. At
  `LAND` its layer goes (row 10) and the kept seal is there (row 14) at `scale(1.08)`, pressing to 0.94 and
  settling to 1: the mint's own three numbers. The two squares differ by nothing at the swap: same size,
  same radius, same layers. The gate holds the swap to `flight.handoverPx`.
- The blind place is on the card from the moment the card shows, so the couple see where the seal is
  going before it gets there.

**What must be in the file before this is built.** W4 owns the seal's drawing, the seat and
`__gift.sealSeat()`; W2 writes none of them and renames nothing.

- On the baseline (passes B1 and B2), W4 pass 0 (plan step 9) has landed W4 4.3's contract in the form
  pack 1 chose: `sealHTML("w" | "k" | "f")` returning
  `<span class="seal is-K" aria-hidden="true"><i class="seal-sh is-rest"></i><i class="seal-sh is-up"></i><i class="seal-face"></i></span>`,
  the layer CSS, the seat, `sealKept`, `.has-seal`, `__gift.sealSeat()` and the mint's two layer fades. It
  has also removed every ampersand from every seal, the sign-up still's included. W2 uses all of it as
  found and deletes no ampersand.
- In the exploration files (passes X1 to X3), W4 pass 0 has not landed yet. The exploration files copy W4
  4.3's contract CSS for `.seal`, `.seal-sh`, `.seal-sh.is-rest`, `.seal-sh.is-up`, `.seal-face` and
  `.seal-face::before` verbatim, with `border-radius: var(--slr)` on the layers, and W4 4.3's seat
  (`.seat-sq.sq-blind` with `data-seal-seat`). The rest of that contract is lifted with it, word for word
  and whole, as W4 4.3 says it is written to be: its tokens, `.f-from`'s padding, the `objHTML` option
  `sealKept` and the class `.has-seal`, `__gift.sealSeat()`, and the mint's two contact lines. So no seal
  in an exploration file carries an ampersand. Nothing about the seal's look is decided in this spec.

**If the founder declines the seat on the card's front** (`OPENV.keep = false`; `?seat=0` in the
exploration files). If the founder declines the seat there is one form: W2's (the seal presses back onto
the pocket and leaves with the envelope; no kept seal; `sealSeat()` returns null; after the opening
settles, no seal is painted). At Start from the opened front there is then no seal to carry: the still's
square fades in over 140. W3's flight from `[data-own-square]` applies only from the back, once W4 pass 2
has landed it (PLAN.md J26). W4's 20 px marker form is withdrawn, and no spec draws a smaller square. The
seal still lifts off whole. Rows 10 and 14 are replaced: at `RISE` `.os-s` squares up to `scale(1.08)` by
`sm5` over 560, as `sampled("seal-home", oss, 560, RISE, fn, o)`, presses back onto the pocket where it sat
(80 at 1680, then 140), and `.o-sealb` joins row 12 and leaves with the pocket, held opaque. Row 15 does
not run. The object is painted without `sealKept` and the front draws no seat. This form is drawn in all
three exploration files behind `?seat=0`, so pack 1 (item 1.2) can show the seat beside this one
alternative; it lands on the baseline only if the founder picks it, and W4 pass 0 then lands the contract
without the seat. Whether a seal at rest on a leaving pocket is read by the gate as part of the envelope
(L1) or as a small object of its own (L2) is put to the reviewer at pass X1's review, before pack 1 is
shown, because the pocket's 900 leave passes L1 and not L2.

### 4.11 Idle

`OPENV.idle` is 4000: the review's "about four idle seconds", which the founder accepted with decision 1.
It is a timer (`setTimeout`), not a duration. It starts when the page is sealed, visible, the sealed
arrival has ended and the type is in (or 1500 has passed).

- Reset by any of `pointerdown`, `touchstart`, `keydown`, `wheel`, `scroll`, `focusin`, and `pointermove`
  from a fine pointer, on `document`, passive.
- Stopped while the document is hidden and started afresh when it is visible again.
- When it fires: if the seal's rectangle is not wholly inside `__gift.view()`, arm again and do nothing.
  Otherwise open exactly as a press would, with `data-cp-open-by="idle"`. In B it plays through without a
  hold.
- There is no nudge and no hint animation while it waits. Nothing runs between the sealed arrival and the
  opening: the gate's OPEN-01 asserts an empty `document.getAnimations()` for that whole window, "the
  arrival no longer plays by itself" is the founder's sentence, and the caption already says what to do.
- Under reduced motion the timer is the same and the opening it starts is the three stills.
- Cancelled for good when the opening starts, when "Start your plan" is pressed, and on any repaint.
- `?idle=off` and `?idle=never` turn it off; `?idle=<ms>` sets it. It is also off with `?at=` and with
  `?opened=1`. `__gift.idleOpenMs` returns the time in force, or `null` when it is off.

Whether it opens by itself at all is put to the founder as a yes or no with both forms on one page
(pack 1, item 1.5; section 9). Until the founder answers, the explorations are built at 4000, because that
is the accepted recommendation. The baseline takes the founder's answer in pass B1, and the brief says
nothing about the 4000 until pack 1 is answered (section 10).

### 4.12 Interruption, on the couple's side

The rule, in one sentence: on the couple's side no input lands a moment; a press on a control does that
control's job, and if the opening is running it is brought to its end first by a short tail, never cut.

- `still()` returns at once when the scene is one of `COUPLE = ["redeem", "flipped", "start", "gone"]`
  (the list `paint()` already holds inline at line 1974, hoisted to one variable; W5b adds `home` and
  `message` to it when it lands, so the list is `redeem`, `flipped`, `start`, `gone`, `home` and `message`
  and both new scenes are drawn without the venue's shell; `message` has no moment; PLAN.md J31). A
  key, a wheel, a scroll, a touch on empty page, a touch on the envelope or the card: none of them changes
  anything while a moment plays. The venue's side keeps the instant cut exactly as it is.
- W1 already made a resize a non-event unless the width class changes. A browser bar sliding during the
  opening changes nothing.
- The sealed arrival is made of free animations, so a press during it opens the envelope:
  `openEnvelope()` first finishes and cancels any that are still live.
- During `opening` and `out` the seal ignores presses, the card is not turnable, and the turn control is
  inert. The only live control is "Start your plan".
- `__gift.settle()`, a resize across a layout bucket and a change of the reduced-motion setting still land
  the settled frame at once. Those are not a person's touch.

**"Start your plan" pressed before the page is settled.** One design, and it is this one (PLAN.md section
8, J1). The opening is W2's, so W2's tail ends it: every part the opening was moving is brought to its end
by new animations at rate 1 inside `opening.tailMaxMs` (360), the card on the named path `card-home`. The
seal is not the tail's: W3's hand-off reads the painted seal's box at the press and carries it. No
playback rate changes. There is no sped-up opening, no copy of the object held and cross-faded, and no
second mechanism for this case in any spec. The address changes and the button answers at
the press, and the hand-off's own 900 is counted from the press. Nothing waits for the opening, and the
hand-off is not lengthened. `playStart()` repaints the page with a leaving copy of the couple's page in
it (line 1904); what that copy is painted as is W2's, and it is decided before the repaint:

| State at the press | The leaving copy | The sheet's source (`paperSource()`) | What W2 animates |
|---|---|---|---|
| `sealed`, or `pressing` (a B hold is abandoned first) | `coupleHTML(turned, "sealed")`, with the same `--o0` and `--d1`, so the envelope stands exactly where it stood | `.o-body`, the pocket, at its posed box | Nothing. The sheet grows from the envelope's own paper |
| `opening` or `out` | `coupleHTML(turned, "settled")`, with `data-held` on its `[data-cp-open]` | `.face-front`, at the card's own place | The tail, below |
| `settled` | `coupleHTML(turned, "settled")` | W3's rule: the face that shows | Nothing |

The three edits to `playStart()` (W3 rewrites the function around them and keeps them):

1. Before `paint(startHTML(true), "start")`: `var st = openStateNow(), pose = st === "opening" || st === "out" ? readPose() : null;`
   and `startHTML()` nests `leavingHTML(st)` in place of `coupleHTML(false)`. `leavingHTML()` paints the
   copy as the table says, and after the paint (which runs W1's fit, and through `afterFit` the sealed
   pose) copies `data-fit-cap` and, for a sealed copy, `--o0` and `--d1` from the plan.
2. The source: `var f = paperSource(card);` in place of the face lookup at line 1917. It returns `.o-body`
   when the copy is sealed, else `.face-back` if `data-face` is `back`, else `.face-front`. Until W3 pass
   B (plan step 11), the printing that fades at 80 is `.plate, .cover` on a face, as in the baseline, and
   the pocket's own paragraphs on the pocket. From pass B nothing inside the source fades.
3. The last line before `landWhenDone()`: `if (pose) tailOpen(pose);`. It must come after the sheet has
   been measured and placed, so the sheet is measured from the card's own place, not from a tail in
   flight.

`readPose()` reads, before the repaint, the computed `transform` and opacity of `.o-card`, the three
envelope parts `.o-liner`, `.o-body` and `.o-flap`, `.of-hinge`, `.ol-hinge`, the opacity of each child of
`[data-cp-words]` and of the turn control, and the time since the press. It does not read the seal or its
layer: the painted seal's box at the press is W3's to read (W3 4.8). `tailOpen(pose)` then makes, on
the leaving copy, in the same call as the hand-off:

| Element | From, to | Duration | Curve |
|---|---|---|---|
| `.o-liner`, `.o-body`, `.o-flap`, each at its read transform, hinges at their read angles | opacity 1 to 0 (only those that were still painted) | 220 | ease |
| `.o-card` | its read offset to `none`, by `sm5`, as `sampled("card-home", card, 360, 0, fn)` | 360 | sampled, `card-home` |
| words and turn control that had not yet arrived | not shown: inline `visibility: hidden` on the copy, so the hand-off's own fade of the words cannot flash them | | |

The seal is not this tail's. When the tail is called by Start, W3 4.8 has already read the painted seal's
box and set every seal in the page to opacity 0; the tail leaves `.o-sealb` and `.seal.is-k` alone. The
tail creates no animation on `.o-sealb`, on `.seal.is-k` or on any `.seal`, and never fades one seal into
another. `tailOpen()` has one caller, `playStart()`. If a later pass ever calls it for any other reason (a
resize, a change of visibility), `.o-sealb` goes to opacity 0 and `.seal.is-k` to opacity 1 in the same
frame, with no fade.

Between W2's pass B1 (plan step 10) and W3 pass B (step 11) the hand-off does not carry the seal yet. For
that one step the leaving copy is the settled copy as painted: its kept seal is at rest on the card and
rides the card home, and the copy holds no flying seal. That is one seal on the leaving page in every
frame. The interim, stated plainly and accepted as recorded (PLAN.md J27): after W2 lands and before W3's
hand-off does, Start pressed before the seal has landed shows the seal reach its seat in one frame.
Nothing is added to hide it. The artifact is not republished for the couple's Start until step 11, and
the repeat of the hand check moves to after step 11. W2-17's 2 px clause reads the envelope's three parts
and the card, not the seal, and the builder reports the jump as open for W3-38. W3 pass B then reads the painted seal's box before the repaint (the flying seal in `.os-x` before
`LAND`, the kept seal from `LAND`), hides every seal in the leaving page in the same frame, and flies its
own copy from that box. The read and the flight are W3's code, not W2's.

All of it is in `MOMENT`, on ladder durations, inside the first 360 of the hand-off's 900
(`opening.tailMaxMs`). The card's way home is the sampled path `card-home`, by `sm5`, because 360 on either
plain curve fails L5 (122 between 10 and 90 per cent); by `sm5` it takes 223, and its longest case (207 px)
peaks at 1,078 px a second. `card-home` is on W3's closed list (4.1), so the call does not throw. Nothing
is sped up by a playback rate: every animation runs at rate 1, so every speed the gate reads is a real
one. `data-held` is removed when the leaving copy is.

What W3 needs to know, and no more: the copy is `env-sealed` exactly when the envelope is still the thing
the couple is looking at, which is W3's own test for taking `.o-body`; and with `data-held` set the sheet's
paper must not be opaque before 140, as it is not at the baseline, so the card is home under it before it
covers.

### 4.13 Reduced motion and `?motion=off`

No `html.anim`. Nothing travels, turns or scales: no hover move, no press scale, no transition. The same
press, the same caption, the same idle timer. Three stills, each exchange an opacity cross-fade of 220 on
`--ease`:

1. **Sealed.** The first frame, as 4.4. At load `.o-arr` fades in over 220 and waits.
2. **Opened, with the card showing.** A still of 4.7 at 1680: flap back, liner up, the envelope dipped by
   `d1`, the card risen into its place with the seal resting on it.
3. **The card.** The settled page.

The stills are built, not cloned: `objHTML()` with `back: "none"`, no `id` and no `openable`, so neither
holds the code, a button or a second `#card`. Each is `inert`, `aria-hidden="true"`, carries
`data-open-still`, has `data-object`, `data-seal-seat`, `role` and `aria-label` stripped, and gets `--o0`
and `--d1` inline. Both go into one wrapper `.open-stills`, absolutely placed over `#card`'s box inside
`[data-cp-stage]` (which gains `position: relative`).

| Still | Built with | Class |
|---|---|---|
| `data-open-still="sealed"` | `env: "sealed", from: true, names` | `open-still is-pose-sealed` |
| `data-open-still="opened"` | `env: "sealed", from: true, names, sealKept: true` | `open-still is-pose-opened` |

Each still carries its own pose, so nothing depends on the page's state attribute and the sealed still
does not move in the frame the state changes:

```css
.open-stills { position: absolute; pointer-events: none; }
.open-still { position: absolute; left: 0; top: 0; }
.open-still.is-pose-sealed :is(.o-liner, .o-body, .o-flap, .o-sealb, .o-card) { transform: translateY(var(--o0, 0px)); }
.open-still.is-pose-sealed .obj-glow { opacity: 0; }
.open-still.is-pose-opened :is(.o-liner, .o-body, .o-flap) { transform: translateY(calc(var(--o0, 0px) + var(--d1, 0px))); }
.open-still.is-pose-opened .of-hinge { transform: perspective(1100px) rotateX(180deg); }
.open-still.is-pose-opened .ol-hinge { transform: perspective(1100px) rotateX(0deg); }
.open-still.is-pose-opened .o-card { visibility: visible; }
.open-still.is-pose-opened :is(.o-sealb, .of-bands) { opacity: 0; }
.open-still.is-pose-opened .o-cam { clip-path: inset(-640px -640px 0 -640px); }
```

`playOpenReduced()`, in this order, in one task: build and insert both stills (the second at opacity 0);
hold `#card`'s `.o-arr`, `.obj-light` and `.obj-glow` at opacity 0; flip the DOM to its settled frame; set
`opening` and `data-open-state="opened"`; then, through `fade()`:

| Beat | Element | Opacity | Duration | Delay |
|---|---|---|---|---|
| Sealed gives way | the sealed still | 1 to 0 | 220 | 0 |
| | the opened still | 0 to 1 | 220 | 0 |
| Opened gives way to the card | the opened still | 1 to 0 | 220 | 1120 |
| | `#card .o-arr`, `.obj-light`, `.obj-glow` | 0 to 1 | 220 | 1120 |
| The words (phone, A and B) | each child of `[data-cp-words]` | 0 to 1 | 220 | 1120 |
| Marker | `[data-cp-open]`: `out`, and `data-open-state="out"` | | 0 | 1120 |
| The turn control | `.cp-turn`; `[data-turn]`, `.cp-hint` | 0 to 1 | 220 | 1340 |

The hold on the second still is a delay of 900. Total 1560. `fade()` takes `{ from, to, delay, fill, d }`
(`d: 0` is allowed for the marker); a second fade on the same element is `fill: "forwards"`.
`finishOpen()` removes the wrapper. Every entry in `document.getAnimations()` changes only opacity and
lasts 220 or less. "Start your plan" pressed during the stills paints the leaving copy settled and runs no
tail; the hand-off's own reduced form takes over. This is the one rule for that case (PLAN.md J24), and
W3's reduced table says the same.

The same still form is what plays, with motion on, at a window where the plan is not `ok` (4.6).

### 4.14 What a screen reader hears, and where focus goes

| When | Polite live region (`say()`) |
|---|---|
| Load, sealed | Nothing. The title, the headline and the button's name and description are enough |
| t = 0, by press, key or caption | "Opening your envelope." |
| t = 0, by the idle timer | "Your envelope is opening." |
| `finishOpen()` (2400, or 1560 reduced, or a settle) | "Your card is out, from Glenmara House, for Orla & Conor. Turn it over to see the back." |
| The same, `?names=0` | "Your card is out, from Glenmara House. Turn it over to see the back." |
| B, a hold let go early | Nothing, when the second caption line is shown. If it does not fit and is not shown: "Keep holding the seal, or press Open it." |

Two sentences, 1.5 seconds or more apart, so neither is dropped. No sentence holds the code or the word
"code". Focus: if the seal had focus at t = 0 it moves to `#head` through `focusHead()` (the heading
already drops its outline, line 86), so the next Tab goes on down the page. If focus was elsewhere, as it
is when the idle timer fires, it is not moved.

### 4.15 The edges

- **The sealed arrival at load.** `arriveSealed()`: `.o-arr` opacity 0 to 1 (140, ease) and
  `translateY(24px)` to `none` (560, ease); `.obj-light` opacity 0 to 1 (560, ease). All three are
  `free: true` with `fill: "backwards"`, kept in a list `ARRIVE`, so each leaves when it ends and the page
  then holds no animation. The caption and "Start your plan" are not animated. It does not run with
  `?opened=1`. Reduced: `.o-arr` fades in over 220, also free and backwards.
- **The code.** While sealed and while opening, no part of the code is in the document: the sealed card and
  both stills are drawn with `back: "none"`. `finishOpen()` writes the back face into `.turn` (before
  `.edge.e-l`, `inert` and `aria-hidden` as line 1176 has it), exactly as `?opened=1` paints it.
- **`?names=0`.** The pocket shows "From Glenmara House", "A private wedding plan" and the wordmark. The
  headline is "This plan is yours." The description is "A sealed envelope from Glenmara House." The card
  front is its no-names form.
- **Long names.** "Siobhán-Áine & Maximilian", set through `__gift.names()`, takes two lines on the pocket
  at every size and must not touch the line under it or the wordmark; the headline takes two or three
  lines, W1's fit runs, `afterFit` plans again, and the action stays in view. The gate checks both.
- **A second visit.** Sealed again, every time. Nothing is stored: no storage key, no history state, no
  address change. Two people share one link and each should get to open it; the custody rule keeps storage
  empty; and it costs one press, with "Start your plan" live beside it. A real browser's back-forward
  cache will still bring the page back as it was left.
- **"Turn it over" before it is opened.** There is none. The control is not painted or reachable while
  sealed, the card is `inert`, and `turn()` returns unless the state is `settled`. A tap on the sealed
  envelope can never turn anything, which is the trap the review measured (a tap at 450 landed on the code
  side).
- **"Start your plan" before it is opened.** Live. It leaves at once from the sealed envelope (4.12).
- **Resize across a bucket.** The handler lands anything in flight and repaints in the state the page had
  reached: `sealed` if it had not been opened in this page's life, else `settled`. One variable, `OPENED`,
  holds that; `go()` and `replay()` clear it.
- **`?scene=redeem&opened=1`** paints `settled` with no animation and no timer. **`?scene=flipped`** paints
  `settled`, turned. **`?scene=start`** is W3's; `replay()` on `start` paints `redeem` settled and then
  plays the hand-off.
- **A window where the plan is not `ok`.** One cap, then the still form (4.6).
- **The started dead end** is W1's (`env: "used"`). W2 only guarantees that no half seal exists anywhere
  for it to show.

### 4.16 Every string

| Where | String | Waits on the founder |
|---|---|---|
| Caption, all versions | Open it | No: the review's idea A names it, accepted |
| Seal button's description | A sealed envelope from Glenmara House, for Orla & Conor. | No |
| The same, `?names=0` | A sealed envelope from Glenmara House. | No |
| Object label, sealed | Your envelope, from Glenmara House, for Orla & Conor | No |
| The same, `?names=0` | Your envelope, from Glenmara House | No |
| Kicker (`.lab.cp-kick` on a phone, `.k.kick` at 768 and up) | From Glenmara House | Yes, `data-proposal="w2-head"` |
| Headline | Orla & Conor, this plan is yours. | Yes, `data-proposal="w2-head"` |
| Headline, `?names=0` | This plan is yours. | Yes, the same |
| Sub line, unchanged | One place for the two of you to plan the whole day, together. | No |
| Length line, unchanged, once | It runs 18 months from the day you start it. | No |
| Privacy sentence, unchanged | Glenmara House sees your names, your wedding date and the day you start, and nothing you plan inside it. | No |
| Primary action, unchanged | Start your plan | No |
| B only, after a hold let go | Keep holding the seal, or press Open it. | Yes, `data-proposal="w2-hold"`, and only if B is picked |
| Live region | the sentences in 4.14 | No |

The headline replaces "Glenmara House has given you a wedding plan.", which stays as the email's subject
and heading (W5b). It is the sentence the venue's own "Show to the couple" view already uses. The venue is
still named in the first line a couple reads: on the flap, on the pocket, and in the kicker. Every
word in or about the turn control is W4's.

The heading is the founder's to pick, in pack 1 (item 1.4), from two forms: the baseline's words, and
"From Glenmara House" over "Orla & Conor, this plan is yours." Until the founder answers, the baseline
keeps its own words; the explorations carry the new ones, marked `data-proposal="w2-head"` with an entry
of the same id in `gate/proposals.json`. An approved sentence loses the attribute and moves to
`gate/copy-lock.json` in the commit the reviewer makes for pass B1.

Two gate rows follow the heading (PLAN.md section 8, J13):

- END-06, how often the venue is named on the couple's first screen, is W2's (W2-28) and is met whichever
  heading stands. With the new heading the venue is named in the kicker and on the card's front. With the
  baseline's heading the kicker is not added on a phone and the desk kicker keeps its baseline words, so
  the venue is named in the heading and on the card's front. The count must be one or two in both forms.
  The builder measures it in both forms and reports the count; if either form reads more than two at a
  gated size, the builder stops and reports it, and changes neither the row nor any other sentence.
- END-05, the page's heading against the email's subject and heading, is W5b's and is met on the email's
  side. W2 does nothing for it.

If the founder declines the new heading at pack 1.4, the baseline's heading and kicker stay, nothing else
in this spec changes, and the page half of minor C-10 is recorded as not built, with the founder's reason.

### 4.17 How the three are shown and judged

- Files: `gift/explore/open-a.html`, `open-b.html`, `open-c.html`, each a copy of the baseline as it stands
  after W0, W1 and W3 pass 0 (plan step 5), with this spec applied and one `OPENV` line. The font addresses
  become `../../fonts/`. The baseline is not touched until the pick.
- `gift/explore/open-compare.html`: one page, three frames side by side at 390x664 (an `iframe` each, at
  true size), a size switch (390x664, 375x553, 1440x900 one at a time), and "Play again" under each, which
  reloads its frame with `?scene=redeem`. Under the three: one switch, "Opens by itself after four
  seconds" or "Never opens by itself", which reloads the frames with `?idle=4000` or `?idle=never`; and
  one switch, "The seal rests on the card" or "No seat", which reloads the frames without or with
  `?seat=0` (4.10). One plain line per version from the table in 4.2, and beside it that version's time
  line in plain words: the sealed arrival of 560, the idle open after 4000, the reduced-motion form of
  1560, and for B its hold of 560 and its two extra sampled paths. No scores. Frames of a `file:` page
  cannot be scripted from outside, so it reloads; it does not call in. W2 builds this page; the pack's own
  page is built around it by Fable 5.2 with `gift/build-hybrid.mjs`, which the builder does not open.
- The gate runs on each file first (`--file=explore/open-a.html --stage=W2`, W0 4.9). `W2` is the stage
  whose rows are due on an exploration file; the stage name for the exploration passes themselves is
  `W2-X`, which holds no baseline rows. On an exploration file a result whose owner is `W5a` or `W4-0` is
  read as not yet built and is not held against the file. A file with any other red row is not shown,
  with one exception stated in 4.8: MOT-15 on `open-b.html`, for `hold-flap` and `hold-dip` and nothing
  else. The reviewer accepts exactly that red, and pack 1 shows it as B's cost (PLAN.md J32).
- The reviewer of pass X3 reads the compare page on the couple's and the motion seat's criteria and notes
  the result on the page, as plain notes and not as scores; the blind panels are the plan's steps 12 and
  17. The reviewer reads each version from renders at 390x664 and 1440x900 and from frames at 0, 300, 600,
  900, 1300, 1700, 2000 and 2400, on five questions: is it plain what to do within two seconds; does the
  opening feel caused by me; is every beat seen (seal, flap, liner, card, seal on the card); does anything
  collide, snap or leave something behind; is a person in a hurry held up. Keyboard and reduced motion are
  read as equals.
- The hand check (7.4) is done on two real phones before the founder sees anything, because a press and
  hold, a sticky action and a browser's own bars cannot be judged in an emulated window.
- The founder then sees one page, pack 1 (PLAN.md section 11; section 9 here): the compare page, the
  frames, the reviewer's notes and the questions that are the founder's. The notes inform; they do not
  pick.

## 5. Build notes for Opus 5.5

Two builds. The first makes the three exploration files. The second, after the founder's pick, lands the
picked version on the baseline and deletes the branches the pick did not use.

The order is PLAN.md section 5. Passes X1 to X3 are step 6, after W3 pass 0 (step 5). Pack 1 and the hand
check on two real phones follow step 6. W4 pass 0 is step 9 and lands the seal and seat contract on the
baseline in the form pack 1 chose. Passes B1 and B2 are step 10. W3 passes A and B are step 11.

Each step below is one reviewable change. The builder commits nothing; the reviewer commits the pass as
one commit once the gate is green. Red-first proof uses `--rev=<the commit the pass started from>`. The
builder does not edit `gift/GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
`gift/audit-h/elevate.config.json` in any pass.

| Pass | Where | What | Ends when |
|---|---|---|---|
| X1 | `gift/explore/open-a.html` | The engine and version A: steps 1 to 14 | The gate is green on the file and the reviewer has read the frames of 7.3 |
| X2 | `open-b.html`, `open-c.html`, `open-compare.html` | Step 15 | The gate is green on all three (4.17), and the hand check is done |
| X3 | the three files | Fixes from the reviewer | The reviewer has read the compare page (4.17) and says pack 1 can be shown |
| B1 | `gift/gift-h.html` | The picked version, after pack 1 is answered and W4 pass 0 has landed. The code of the versions not picked is deleted, not left behind a flag | The gate is green at stage `W2` with the rows of 7.1 due |
| B2 | `gift/gift-h.html` | Fixes from the reviewer | The reviewer signs off the frames of 7.3 on the baseline |

Steps:

1. Copy the baseline (as it stands after W0, W1 and W3 pass 0) to `gift/explore/open-a.html`. Fix the two font
   addresses. Work in this one file until it passes; make B and C last, as copies with one line changed.
   Read W1's pass report for its measurement of the liner over the heading at 390x664: that is the number
   the new opening is replacing.
2. Shared pieces. `sampled()` and the rest of W3's helper block are in the file: W3 pass 0 landed them
   (plan step 5). Use them as found and run W3's three checks (`TRAVEL_AT(0.479)` is 0.5 within 0.005, and
   so on). Do not add the block again and do not redefine any of it. W4's contract: on the baseline (B1)
   W4 pass 0 has landed it (plan step 9); in an exploration file (X1) it is not in the copy yet, so lift
   W4 4.3's contract into the file whole and word for word, as 4.10 lists it. Change neither.
3. The seal, everywhere. `sealHTML(kind)` is W4's layered seal and knows `w`, `k` and `f` only: no halves.
   W2 deletes no ampersand on the baseline: W4 pass 0 has already removed `.seal .amp`, `.su-seal .amp`
   and the span in `startHTML` there. An exploration file is a copy made before W4 pass 0, so the copy
   takes the same three deletions exactly as W4 pass 0 writes them (W4 5.1), with the contract lifted in
   step 2, and no seal in an exploration file shows an ampersand in any scene, the sign-up still included.
   Delete `BRK`, `.brk`, `.seal.is-t`, `.seal.is-b`, lines 369 to 376, and lines 387 to 389, and the `t`
   and `b` kinds in `sealHTML`. On the baseline W2 removes the halves and the break in B1, with the
   auto-play path that used them (`playRedeem()`); W4 removes the ampersand only (PLAN.md J37, J4). Add `.env-open .o-sealb, .env-used .o-sealb { opacity: 0; }`. In `envHTML()`
   the flap part stops drawing seals inside `.of-hinge`; `.o-sealb` holds `sealHTML("w")` and the ping, or
   the button form of 4.5 when `o.openable`. `playMint()` (line 1447), `playEmail()` (line 1720) and the
   gate's role `seal` find the whole seal as `.seal.is-w`; that still resolves. The mint's two shadow lines
   at 1471 and 1472 are W4's contract (W4 4.3, item 5): the two transforms and both timings kept exactly,
   `boxShadow` gone from the keyframes, `.seal-sh.is-up` opacity 1 to 0 (80, `T.land`, travel) and
   `.seal-sh.is-rest` opacity 0 to 1 (140, `hit`), and `SH` deleted. W2 does not edit them again and
   changes no mint time. `flight()` asks for `.amp` and gets nothing; `A()` already returns `null` for a
   missing element.
4. Check the venue's side at once, before anything else: `?scene=mint` must still land its contact beat
   inside KEEP-01's window (KEEP rows of the gate), and `?scene=handover&show=1` and `?scene=email` must
   show a whole seal at the flap's point with no ampersand on it.
5. The page: `coupleHTML(turned, state)` with the state attribute, the kicker, the strings of 4.16 and the
   sealed object of 4.4; the CSS of 4.4 and 4.6; `poseSealed()` and `afterFit = poseSealed`. `sceneHTML()`
   passes `OPENED || O.opened ? "settled" : "sealed"` for `redeem` and `"settled"` for `flipped`.
6. The control of 4.5, and the click handler. Before the turn branches at line 2067 add:
   `if (t.matches("[data-open]")) { if (heldByPointer) { heldByPointer = false; return; } openEnvelope(e.detail === 0 ? "key" : fromCaption ? "caption" : "press"); return; }`.
   A click on the caption arrives as a click on the button; `fromCaption` is set by a `pointerdown` on
   `[data-open-cap]` and cleared after the click. `heldByPointer` is only ever set in B.
7. `openEnvelope(by)`, in this order: return unless the state is `sealed` or `pressing`; stop the idle
   timer for good; finish and cancel everything in `ARRIVE`; cancel the press answer; plan if there is no
   plan; set `data-cp-open-by`; move focus if the seal has it; `say()`; set `OPENED`; then `playOpen()` if
   `anim` and the plan is `ok`, else `playOpenReduced()`; then `landWhenDone()`.
8. `playOpen()`, in this order: **flip the DOM to its settled frame** (`setSettledDOM()`: `env-out`,
   `has-seal`, the kept seal in its place, the turn control `inert` and `aria-hidden`; the card stays
   `inert` and the object not `is-turnable`); set `opening` and `data-open-state="opened"`; add `is-clip`;
   create every animation of 4.7 through `A()` and `sampled("seal-home", ...)`; register one `after()`
   that calls `finishOpen()`.
9. `finishOpen()`: remove `is-clip`; write the back face; put `.o-sealb` in its bare form and remove the
   caption, the second line and the description; take `inert` and `aria-hidden` off the card and the turn
   control; give the object its card label; add `is-turnable`; remove the stills if any; set `settled` and
   `data-open-state="out"`; speak the last sentence. Then compare by hand, once: the object's `outerHTML`
   equals that of a page loaded with `?opened=1`, attribute order aside.
10. `still()`, `turn()`, `replay()`, `play()`, boot and the resize handler as the source map says. The idle
    timer of 4.11.
11. `playStart()`: the three edits of 4.12, with `openStateNow()`, `leavingHTML()`, `paperSource()`,
    `readPose()` and `tailOpen()`. The tail's one sampled call is `sampled("card-home", card, 360, 0, fn)`,
    and the tail touches no seal.
12. `fade()` with `from`, `to`, `fill`, `free` and `d: 0`. `playOpenReduced()` and the stills of 4.13.
13. `window.__gift` and the address (section 6). Add the two aliases to `ALIAS`, which is in the build.
    Do not edit `gift/audit-h/elevate.config.json`, `gift/shoot-gift.mjs` or `gift/build-hybrid.mjs`. List
    in the pass report what the presentation needs, so that Fable 5.2 can apply it as W6 when it accepts
    the pass (PLAN.md section 13): the two audit states `redeem-opened` and `redeem-opened-nonames`; still
    rows for the sealed state and for `opened=1`; the `redeem` moment starting with `__gift.open()` on
    `scene=redeem&idle=off`; the turn's moment and stills loading with `opened=1`; and the phone and desk
    sizes those are needed at.
14. The gate (7.1): roles, limits, new rows, an `expect-baseline.json` entry for each, and the red-first
    proof W0 4.11 asks for, in the same pass as the work each row covers. The builder commits none of it;
    the reviewer commits the gate's files with the pass. `sealedArrivalMaxMs` is lowered to 560 in pass B1
    only, after pack 1 is answered (7.1).
15. Make `open-b.html` and `open-c.html`. Build `open-compare.html`.
16. Run the gate on each file, one browser at a time under the lab's lock, and read the frames listed in
    7.3 before reporting anything. A number in the report that was not measured in this pass is marked so.

One sketch, because the order matters and is the opposite of what feels natural:

```js
function playOpen() {
  var ob = $("#card"), page = ob.closest("[data-cp-open]"), p = PLAN;
  var at = function (y) { return "translateY(" + y + "px)"; };
  setSettledDOM(page, ob);                                   // 1. the DOM becomes the END frame now
  page.setAttribute("data-cp-open", "opening"); ob.setAttribute("data-open-state", "opened");
  ob.classList.add("is-clip");
  var env = $$(".o-liner, .o-body, .o-flap, .o-sealb", ob), card = $(".o-card", ob);
  // 2. every animation starts from the sealed pose and ends where the DOM already is
  env.concat(card).forEach(function (el) { A(el, [{ transform: at(p.o0) }, { transform: at(p.o0 + p.d1) }], { d: 900, delay: FLAP, e: "travel" }); });
  A(card, [{ transform: at(p.o0 + p.d1) }, { transform: "none" }], { d: 560, delay: RISE, e: "travel", fill: "forwards" });
  $$(".o-liner, .o-body, .o-flap", ob).forEach(function (el) {
    A(el, [{ transform: at(p.o0 + p.d1) }, { transform: at(p.o0 + p.d1 + p.rest) }], { d: 900, delay: LEAVE, e: "travel", fill: "forwards" }); });
  $$(".o-body, .o-flap", ob).forEach(function (el) { A(el, [{ opacity: 1 }, { opacity: 1 }], { d: 900, delay: LEAVE, fill: "backwards" }); });
  // ... the rest of 4.7, each later animation on the same element with fill "forwards"
  after(function () { finishOpen(page, ob); });
}
```

The traps, and how to tell you are in one:

1. **Holding the sealed pose with a paused or endless animation.** The sealed state is CSS on a real DOM
   state. Tell: `document.getAnimations().length` is 0 two seconds after load with `?idle=off`.
2. **Animating toward a DOM that has not been flipped.** If the DOM is still `env-sealed` when the moment
   lands, `settleMoment()` cancels everything and the envelope snaps back shut. Tell: press, wait three
   seconds, and the page must equal `?opened=1`.
3. **A second animation on the same element masking the first.** The file's rule (notes, "Motion
   engineering"): the first is `fill: "both"`, every later one on that element is `fill: "forwards"`, and
   it is created later. Tell: at `at(600)` the card is part way through its dip, not at the end of it.
4. **Hiding the seal by naming `.seal` in a state rule.** The DOM is `env-out` from the press, and a rule
   such as `.env-out .seal { opacity: 0; }` makes the seal vanish at t = 0. Only the layer `.o-sealb` is
   hidden by state, and row 10 holds it. Tell: the computed opacity of `.seal.is-w` is 1 at every sample
   from 0 to `LAND`.
5. **Moving `.o-sealb` with the leaving envelope.** The seal would arrive `rest` px below its place and
   jump at `LAND`. It dips in row 6 and never leaves. Tell: at `LAND - 20` the seal's centre is within 2 px
   of the centre of `__gift.sealSeat()`.
6. **Leaving the seal inside `.of-hinge`.** It will turn over with the flap and vanish at 90 degrees.
7. **Leaving `aria-hidden` on `.o-sealb` when it holds the button.** The button is then not in the
   accessibility tree. Tell: the gate's OPEN-02 finds a button with a name.
8. **Wrapping the envelope's parts in one element to move them together.** A transformed wrapper makes a
   stacking context and the card can no longer sit between the liner and the pocket. Four elements, the
   same keyframes.
9. **Measuring the plan from a transformed box.** `planOpen()` reads `ob.getBoundingClientRect()`, which no
   transform touches, and corrects the place's rectangle by the `--o0` in force. Round everything.
10. **Letting `still()` run on the couple's side "just for keys".** It returns on its first line there.
11. **Making the idle timer a CSS or WAAPI delay.** It is `setTimeout`, cleared on every repaint and in
    `go()`. Tell: with `?idle=off` nothing ever opens.
12. **Leaving the sealed arrival's animations alive.** With `A()`'s default fill they persist for ever, the
    page never reads as still, and `at(ms)` drags them on to the press's clock. They are `free` with
    `fill: "backwards"`, and `openEnvelope()` finishes and cancels them.
13. **Animating `box-shadow` or `border-radius`** on the seal. Two shadow layers by opacity; scale by
    transform; one size from the flap to the card.
14. **Adding `aria-label` to the seal**, or a second real button for "Open it". One button, one label.
15. **Clipping the caption** by putting it inside `.o-cam`.
16. **Fading the envelope out** to save the last move. It leaves opaque, by geometry. Tell: at every
    sample the pocket's opacity is 1 until its top is at the floor. The only place it may fade is the
    tail of 4.12.
17. **Speeding the opening up with a playback rate** when "Start your plan" is pressed. Every logged
    duration would still read as on the ladder while every speed was multiplied. The tail is new
    animations at rate 1.
18. **Creating the tail before the sheet is measured.** The sheet would start from a card in flight.
19. **Building the reduced stills with `cloneNode(true)`.** A clone brings the button, the ids and, on a
    settled page, the code. They are built from `objHTML()` with `back: "none"`.
20. **Setting a size class or a height threshold.** The size is W1's. W2 may set `data-fit-cap` once, and
    must not need to at any gated size.
21. **In B, calling `reverse()` or `finish()` when the hold is let go.** `finish()` lands the settled frame
    and opens the envelope; `reverse()` runs the caption and the marker backwards. Read, cancel, restore,
    then play the 220 return.
22. **In the exploration files, naming the version in visible text or the title.** The compare page names
    the three; the files themselves stay unlabelled, so what is read is the gesture and not a label.
23. **Writing a model's or a person's name into a file bound for the repository.** Roles only: the
    builder, the reviewer, the founder.
24. **Calling `sampled()` without its name, or with a name of W2's own.** The helper is W3's and throws on
    a name off its list. W2's names are `seal-home` and `card-home`; `hold-flap` and `hold-dip` exist only
    in the exploration copy and only when `OPENV.hold` is true (4.8).
25. **Giving the tail a seal to move.** The tail of 4.12 creates no animation on `.o-sealb` or on any
    `.seal`. The seal at Start is W3's.
26. **Deleting an ampersand on the baseline, or redrawing the seal.** W4 pass 0 has done both before pass
    B1. If an ampersand or an unlayered seal is found on the baseline at B1, stop and report it.

## 6. API

`window.__gift`, added or changed. The first four names are the ones the gate drives and reads (W0 4.9 and
W0 section 6); their meaning is fixed here and W0's assertions use them as written.

| Name | What it does |
|---|---|
| `open(by)` | Opens the envelope exactly as the couple's own act would, creating the whole moment in that one call. `by` defaults to `"api"`. Does nothing unless the page is sealed. In B it plays the hold through and commits |
| `openState` | Getter: `"sealed"`, `"opening"` or `"open"` on `redeem` and `flipped` (the mapping in 4.3), `null` on every other scene |
| `idleOpenMs` | Getter: the idle time in force in ms, or `null` when the page will not open by itself |
| `plan()` | Returns the plan in force (4.6): `{ size, o0, d1, r, rest, dx, dy, fly, apex, roof, ok }`, with `cap` and `form` (`"motion"` or `"stills"`) added |
| `hold(ms)` | Exploration B only: pointer down on the seal, hold `ms`, release |
| `at(ms)` | Unchanged in form. After `open()`, `ms` is counted from the press, because every animation of the opening is created at the press and the sealed arrival's are gone. It also sets `data-cp-open` and `data-open-state` from `ms` (4.3). Before `open()` it steps the sealed arrival |
| `replay()` | On `redeem`: paints sealed and plays the sealed arrival, with the idle timer off. On `start`: paints `redeem` settled, then the hand-off. Others unchanged |
| `settle()` | Unchanged: lands the moment at once. While sealed it changes nothing |
| `turn()` | Unchanged in form. No effect unless settled |

The address:

| Parameter | Meaning |
|---|---|
| `?scene=redeem` | Paints sealed and waits |
| `?scene=redeem&opened=1` | Paints the page already opened and still: `settled`, no animation, no idle timer. `?scene=flipped` implies it |
| `?scene=redeem&at=<ms>` | Opens at load as if pressed and pauses `ms` from the press |
| `?idle=off`, `?idle=never`, `?idle=<ms>` | The idle opening off, or set |
| `?state=redeem-opened`, `?state=redeem-opened-nonames` | Aliases for the audit: `{ scene: "redeem", opened: "1" }`, and with `names: "0"` |
| `?scene=flipped` | Unchanged: settled and turned |

No name goes in an address. Long names reach the couple's side through W1's `__gift.names(label)`.

Hooks other workstreams and the gate rely on: the W2 rows of the table in 4.1; the `objHTML()` option
`openable`; `OPENV`; `COUPLE`; and, inside the file, `openStateNow()`, `leavingHTML(state)`,
`paperSource(card)`, `readPose()`, `tailOpen(pose)` (W3 keeps the three call sites in `playStart()`),
`poseSealed()` and `PLAN`. `tailOpen(pose)` is the one way an opening is ended early; no spec builds or
calls anything named for a sped-up opening. Constants W5 and the gate may read through `__gift.motion` if
W3 has added that object: `open: { flap: 160, rise: 1120, land: 2020, hit: 2100, total: 2400, reduced: 1560 }`;
if it does not exist yet, W2 creates `__gift.motion` with that one key. W3 pass B, which lands after W2,
makes that object read-only and keeps the `open` key in it as found.

## 7. Acceptance

Sizes, by the gate's names: P1 390x844, P2 390x664, P3 360x640, P4 375x553, R 320x640, D1 1440x900, D2
1280x800, T1 1024x768, T2 768x1024. "Phones" is P1 to P4. "The eight" are W1's fitted phone sizes: P1 to P4,
R, 430x740, 393x660 and 375x629. "Sampled" means loaded with `?idle=off`, opened with `__gift.open()`, and
stepped with `__gift.at(ms)` every 20 from 0 to 2400. Each row runs on the baseline once the pick has
landed, and on all three exploration files before the founder sees them.

### 7.1 Gate wiring

**Ids.** The rows in 7.2 keep a W2 handle (`W2-04`) so this spec can be read alone. In the gate each one is
a W0 assertion: an existing id that W2 satisfies or tightens, or a new id in W0's "The couple's opening"
section. W0 owns every id and an id is never reused. W2's new ids are fixed here and in the pass brief:
they come from the range OPEN-17 to OPEN-28, which is W2's. This map uses OPEN-17, OPEN-18, OPEN-19 and
OPEN-21 to OPEN-25, and RM-04. OPEN-20 is not issued, and OPEN-26 to OPEN-28 are held unused. OPEN-13 to
OPEN-16 are W0's rows with W0's meanings and W2 issues none of them. The builder picks no id. If W0's
catalogue in the file disagrees with this map, the builder stops and reports it. Where a threshold
here and in `gift/gate/limits.json` differ, the gate's id and `limits.json` govern, and the builder
reports the difference to the reviewer before changing either.

**Stages.** `gate/stages.json` order is `W0, W1, W3-0, W2-X, W5a, W4-0, W2, W3, W4-1, W4-2, W5b`. `W2-X`
names the exploration passes and holds no baseline rows. The rows this map adds or takes over are owned by
`W2` and are due on the baseline at pass B1; rows it only keeps green (KEEP, PH-06.fit, PH-13) keep their
own owners.

**Names the gate reads.** W2 provides exactly what W0 4.9 and W0 section 6 ask for, so no W0 row has to
change to find the opening: `__gift.open()`, `?opened=1`, `__gift.openState` (three values; the five
values live on `[data-cp-open]`), `__gift.idleOpenMs`, and `#open-seal`, the button, which carries
`[data-open]`. `data-open-state` on the object is W2's own build state: the gate may log it, and no row
passes or fails on it alone. Sealed-state rows are loaded with `?idle=off`; only W2-04 and W2-18 run with
the timer on.

**Roles added to `gift/gate/selectors.json`.** W2's new elements carry their own attributes and the roles
point at those; W2 puts no `data-g` on anything, and roles in `gate/selectors.json` are the only link
between the gate and the build.

| Role | Selector | Role | Selector |
|---|---|---|---|
| `open-btn` (W0's, now resolving) | `#open-seal` | `seal-layer` | `#card .o-sealb` |
| `open-cap` | `[data-open-cap]` | `open-still` | `[data-open-still]` |
| `open-more` | `[data-open-more]` | `kicker` | `.cp-kick, .cp-words .kick` |
| `cp-open` | `[data-cp-open]` | | |

Roles of W0's, W1's and W4's that keep resolving, unchanged: `object`, `card`, `front`, `env-body`, `flap`,
`liner`, `seal` (`#card .seal.is-w`), `seal-any`, `light`, `start`, `turn-btn`, `hint`, `words`, `live`,
`cp-first`, `cp-words`, `cp-stage`, `cp-acts`, `turn-why`, and `seal-seat` and `seal-kept`. A role is
written once, by the workstream that lands it first: the place the seal rests in is `seal-seat`
(`[data-seal-seat]`) and the kept seal is `seal-kept` (`.seal.is-k`), both as W4 pass 0 wrote them. W2
adds neither, and there is no `seal-place`.

**Proposals.** Every sentence that waits on the founder carries `data-proposal="<id>"` in the build and
has an entry of the same id, with status `proposed`, in `gate/proposals.json`; COPY-10 fails if either is
missing its pair. W2's two ids are `w2-head`, on the kicker and the headline, and `w2-hold`, on B's second
line. An approved sentence loses the attribute and moves to `gate/copy-lock.json` in the same commit,
which the reviewer makes. The caption carries none: "Open it" is the review's own wording for idea A,
accepted with it.

**Limits in `gift/gate/limits.json`.** W0 owns the file and every key name; W2 owns the values of the
opening's numbers. Nothing is renamed or removed, and there is one key per number. W0's `opening` block
already holds `sealedForMs`, `idleMinMs` (4000), `liftMinMs`, `liftMaxMs`, `flapMinMs` (250),
`totalMaxMs`, `sealedArrivalMaxMs`, `wordsByMs` (2400), `wordsByReducedMs` (1560), `tailMaxMs` (360),
`clearancePx` and `readMinPx` (13). W2 confirms them as written and adds two keys only, under these names:

```json
"opening": { "linerHoldMs": 300, "linerHoldMsHeld": 280 }
```

`sealedArrivalMaxMs` is 900 until pack 1 is answered; the explorations are built at 560 and pass under
it. W2 sets it to 560 in pass B1, with the amendment that follows pack 1 (section 10). The reduced
opening's 1560 is `wordsByReducedMs`, the idle time's 4000 is `idleMinMs`, and the smallest text on the
envelope is `readMinPx`. There is no `wordsByMsReduced`, `reducedTotalMs`, `idleMs` or
`envelopeTextMinPx`, and `tailMaxMs` is W0's key, not a new one.

W2 adds no speed number. The `speed` and `turn` blocks are W3's values under W0's key names, from L1 to
L6. W3 pass 0 (plan step 5) has confirmed them in `limits.json` before W2's first pass, so W2's motion row
(W2-14) is judged against the file. If the file and W3 4.1 disagree for any object, the builder reports
every such case and changes neither.

**How a clipped part is measured.** The floor clips the envelope. Every collision and exit row uses the
gate's painted rectangle (W0's M2: a part's rectangle intersected with each clipping ancestor, including
`clip-path: inset()` on `.o-cam`), never the raw box. The check that this is honest: OPEN-04 must still
fail on `89742348` with the liner's top at 134.4 inside the sub line.

**The map.** "For good" means no later workstream is designed to break the row.

| W2 handle | Gate id | On `89742348` (for `expect-baseline.json`) | Lifetime |
|---|---|---|---|
| W2-01 | PH-01 and HIT-01 on `start`, with the sealed state and seven moments of an opening added | fail P2, P3, P4 (critic) | for good |
| W2-02 | PH-06.fit (W1's size floor, a clause of PH-06), re-proved sealed and opened at the eight | absent | for good |
| W2-03 | OPEN-14, extended with the pocket's From line | fail, as W0 records for OPEN-14; the extended clause fails too: the pocket's "From" line is absent on the couple's page and the envelope never waits | for good; W4 keeps it when it redraws the envelope |
| W2-04 | OPEN-01 | fail: the flap first moves at 770 by itself (critic) | for good |
| W2-05 | OPEN-02, HIT-01 and HIT-02 on `open-btn` and `open-cap` | absent | for good |
| W2-06 | OPEN-03, with a second tap at 450 and a tap on the pocket added | fail (critic) | for good |
| W2-07 | OPEN-05 | fail: two clipped halves from 760; one clipped half on the started dead end | for good |
| W2-08 | OPEN-13 and OPEN-05, extended | OPEN-13 absent; OPEN-05 fail, as W2-07 | for good; OPEN-13's owner is W2, due once W2 lands the seal on the seat W4 pass 0 defined; W4's OBJ-37 reads the same rectangle. OPEN-13, W2-08 and OBJ-37 each carry the declined-seat form (PLAN.md J26); a clause left with nothing to measure is retired only by the reviewer, through W0 4.11 |
| W2-09 | OPEN-06 | fail: `flapMs` 84 (critic) | for good |
| W2-10 | new OPEN-25 | to be recorded on the legacy arrival | for good |
| W2-11 | OPEN-04 and OPEN-15 | OPEN-04 fail P2 (critic). OPEN-15 pass on the legacy arrival | for good. OPEN-04 was W2's from the start; W1 writes no interim row for it |
| W2-12 | new OPEN-17 | absent | for good |
| W2-13 | OPEN-08, OPEN-09 | fail P2; fail 1280x720 (reviewer, derived) | for good |
| W2-14 | OPEN-12, and W3's rows for L1, L2, L3, L5 and L6 over `redeem` when W3 adds them | fail P2 (reviewer; the gate's own figure to be recorded) | for good |
| W2-15 | OPEN-10, G0-06 and the ladder rows | OPEN-10 absent; the others pass | for good |
| W2-16 | OPEN-07, and new OPEN-18 | OPEN-07 fail (critic, reviewer); OPEN-18 absent | for good |
| W2-17 | new OPEN-19 | absent | for good. W3 pass B rewrites the hand-off around it, keeps the row and tightens it as W3-38 (no element over L1 or L2 during the tail; exactly one seal painted at every sample). OPEN-07's clause for a press on `start` cites it |
| W2-18 | OPEN-16 | absent | for good. OPEN-16 takes no side on whether it opens by itself; when the founder answers pack 1 (item 1.5), the row's "never" branch or its "a number" branch is the one that holds, and it keeps its id. OPEN-20 is not issued |
| W2-19 | RM-02, and new RM-04 | RM-02 fail (critic); RM-04 absent | for good |
| W2-20 | new OPEN-21 | absent | for good; W4 may replace the last sentence's words |
| W2-21 | OPEN-11 | absent | for good |
| W2-22 | new OPEN-22 | absent | for good |
| W2-23 | new OPEN-23; it is the sealed and opening half of OBJ-12 | fail: the code is in the inert back face from load (reviewer) | for good; W4's OBJ-12 covers the settled page |
| W2-24 | KEEP rows for the mint's contact and the venue's cut | pass | for good; W2 must not turn one red |
| W2-25 | new OPEN-24 | absent | only on `open-b.html`, and on the baseline if B is picked |
| W2-26 | PH-10 | pass by construction | re-based by W2 in the pass that lands the headline, for `#head`, the kicker and `.cp-priv` only; `start`, `turn-btn` and `card` keep their baseline rectangles. If the founder keeps the baseline's heading at pack 1.4, nothing is re-based |
| W2-27 | PH-13 parts b and c with `openState` added; HIT-03 with the seal's button added to its allowed list | absent; fail | for good |
| W2-28 | END-06 | fail: three (reviewer) | for good; if the founder keeps the baseline heading, W2 still brings the count to two or fewer (4.16). END-05 is W5b's and is not in this map |

Rows W2 retires: none. W2 turns no committed pass red except PH-10, by the re-base its own lifetime
allows.

### 7.2 The rows

| Handle | Sizes | How it is measured | Passes when | Closes |
|---|---|---|---|---|
| W2-01 | phones; sealed and opened, each with `names=0` | The rectangle of `start` at first paint and again after the type is in; the gate's 30-point hit-map on `start` while sealed, at 0, 400, 820, 1200, 1800 and 2300 of an opening, and settled | Wholly inside the viewport with 8 px under it; 30 of 30 every time; its rectangle equal within 0.5 px in every state | 1, 2, must-not-lose 7 |
| W2-02 | the eight; sealed and opened | `__gift.fit()` and `__gift.plan()` | `size` is at or above W1's floor for the viewport; `scroll` is false; `cap` is `null`; the two states report the same `size`, `head` and `need`. Both records are logged | 1 |
| W2-03 | phones, D1; sealed | Painted text leaves inside the object; the seal's centre | The venue's name in "From Glenmara House" and the names are painted at `readMinPx` or more; "For" is painted at M and XL; the flap's line is painted; no two text boxes on the pocket overlap. On a phone the seal's centre is within 1 px of the page's centre line, and at every size within 0.5 px of the object's | idea F; so that OPEN-04 cannot pass by showing nothing |
| W2-04 | P2, D1 | Load with motion on, no input, the timer on. Sample for `min(sealedForMs, idleOpenMs - 200)` | Flap under 1 degree, the seal painted, `openState` `"sealed"` throughout. From `sealedArrivalMaxMs` on, `document.getAnimations()` is empty. `idleOpenMs` is a finite number or `null`, never undefined | 2, decision 1 |
| W2-05 | P2, D1 | The accessibility tree of the sealed page; hit-map and target size on `open-btn` and `open-cap`; focus by Tab and read the outline; Enter in one fresh page, Space in another | One button named "Open it" with the description of 4.16; no control named "Turn it over" in the tree and none in the Tab walk; both targets 44 by 44 or more and 30 of 30; outline 2 px solid `rgb(17, 17, 17)`; each key reaches `"open"` with `data-cp-open-by="key"` | 2, T8 |
| W2-06 | P2 touch, D1 mouse; real time | Tap the seal; read at 150 and after settle. Fresh page: tap, tap again at 450, wait. Fresh page: tap the pocket well away from the seal (A and B) | Face `front` at 150 with the pocket painted; face `front` after settle. The double tap ends `settled`, face `front`, and the pocket was at opacity 1 until its top reached the floor. The pocket tap leaves it `sealed` with no animation created | 2 (the review's own test) |
| W2-07 | all; every scene and still | `.brk`, `.seal.is-t`, `.seal.is-b`; any seal with a `clip-path` or with text content; `BRK` in the source | None. Exactly one painted seal where the scene has one | 8, decision 2 |
| W2-08 | all | Sampled to `LAND`: the computed opacity of `.seal.is-w` and of `seal-layer`; the seal's painted rectangle; its ancestors. At `LAND - 20`: its centre against the centre of `__gift.sealSeat()`. After settle: `seal-kept` against `seal-seat`, and `__gift.sealSeat()` | Both opacities are 1 at every sample; width and height equal within 10 per cent; never inside `.of-hinge`; one painted seal at every sample, the swap included; centres within `flight.handoverPx`; rectangles equal within 0.5 px. Declined form, if the founder declines the seat at pack 1.2 (and on `?seat=0` in the exploration files): the samples to `LAND` and their clauses stand without the seat; there is no `seal-seat` and no `seal-kept`, `__gift.sealSeat()` returns `null`, and after the opening settles no seal is painted (PLAN.md J26) | 3, 8, idea B |
| W2-09 | P2, D1 | Sampled every 10: `liftMs` and `flapMs` as OPEN-06 defines them | `liftMs` at or over `liftMinMs` with the seal whole throughout; `flapMs` at or over `flapMinMs` | 3 |
| W2-10 | all | Sampled: the liner at 170 degrees or more with its painted box not overlapped by the card's face | `linerHoldMs` or more in a row (`linerHoldMsHeld` in B) | must-not-lose 6 |
| W2-11 | P2, P3, P4, D1, D2 | Sampled, and settled: every painted part of the object against every painted text leaf and control outside it (painted rectangles, 7.1). Then the computed opacity chain of `#head` | No part within `clearancePx` of a text or control at any sample. The headline is at opacity 1 by `wordsByMs` from the press, and by `wordsByReducedMs` under reduced motion | 4 |
| W2-12 | all nine, and 1280x720 | `__gift.plan()` after load | `ok` is true, `cap` is `null`, `form` is `"motion"`, every number whole; `o0` is 0 or less; `d1` is at most 210 | 4, 15 |
| W2-13 | P2, P4, D1, D2, 1280x720 | Sampled through the exit: painted area of `liner` and `flap` against `env-body`; every painted part against the viewport; opacity of `env-body` while any of it is above the floor | Never a painted liner or flap while the pocket's painted area is zero; nothing painted of the envelope after settle; top and sides inside the viewport at every sample; the pocket's opacity is 1 until it has left | MO-11, CN-11, must-not-lose (no ghost) |
| W2-14 | all | Sampled every 10: speed of the pocket, the card face and the seal; angular speed of `flap` and of `.ol-hinge`; the 10 to 90 per cent time of each story move; the step in speed between samples | L1 for the pocket and the card, L2 for the seal, L3 for both hinges, L5 and L6 for the flap, the rise, the flight, the lay-back and the leave, at the limits in force (7.1). The lift is on `--ease` over 10 px and is not a story move; OPEN-06 reads it (W2-09) | 15 (the couple's part) |
| W2-15 | P2, D1 | The log of `animate` calls after `open()`, and from load | Every duration on the ladder, every easing one of the two curves, only opacity and transform; the calls of the opening within 20 of each other and none later without input; the latest end at or under `totalMaxMs`; the sealed arrival at or under `sealedArrivalMaxMs`; every animation at playback rate 1 | ladder, decision 3 |
| W2-16 | P2, D1; real time | Press the seal; at 300 send, in fresh pages: a wheel, a key that is not on a control, a touch on bare ground, a touch on the pocket, a second tap on the seal, a scroll of 40. During `opening` and `out`, the Tab walk inside the page | After each: `openState` still `"opening"`, the same count of running animations, face `front`. The walk has exactly one stop, `start`. After settle `turn-btn` is a stop and is painted | 2 |
| W2-17 | P2, D1; real time | Press `start` while sealed; and at 300, 1300 and 2100 of an opening | The address shows `scene=start` within `budget.navigateMs`. No animation of the opening is cancelled unfinished except by the repaint, and no logged rate differs from 1. Between the frame before the press and the frame after the repaint, no painted part of the envelope or the card moves more than 2 px. Every animation the tail creates ends within `tailMaxMs` (360) of the press (the envelope's parts by 220, the card by 360); the hand-off's own sheet and seal run their 900 from the same press, and everything ends within `budget.startMaxMs` of the press (PLAN.md J1, J23). No tail animation targets `.o-sealb`, `.seal.is-k` or any `.seal`, the only sampled animation the tail creates is `path:card-home`, and the leaving page never paints two seals in one sample. Sealed: the leaving copy is `env-sealed` and the sheet's first box equals the pocket's painted box within 2 px. Opening: the sheet's first box equals the card face's settled box within 2 px. No word that had not arrived is painted at any sample | 2, the hand-off's 900 |
| W2-18 | P2 | `?idle=600`, no input. Again with a touch at 400. Again with the seal scrolled out of view. Again with `?idle=never`. Again under reduced motion | `"opening"` by 700 with `data-cp-open-by="idle"`. Still `"sealed"` at 900. Still `"sealed"` at 1500. Never opens in 3000, and `idleOpenMs` is `null`. Opens by 700 through the stills. Without `?idle=`, `idleOpenMs` is `idleMinMs` (4000) | idea A |
| W2-19 | P2, D1; reduced by the context option, and by `?motion=off` | Load; at 40 and 1000: is the pocket painted, is the seal painted. Hover the seal, press and hold it for 200, then `open()`: at every 20 until settle, which of the envelope, the flap and the card's front are painted, the painted flap's angle and the painted seal, as RM-02 reads them; the rectangle of every painted part one frame before the press and at the first frame of the first fade; the animation and transition logs. The object's `data-open-state` is logged beside them and decides nothing | No `anim` class. Sealed and painted at both times. No `transitionrun` and no transform change on hover or pointer down. The three stills hold in order by what is painted: the sealed envelope; the opened envelope, with the flap at 170 degrees or more and the card's front painted above the pocket; the card alone at the rectangles of `?opened=1`, with no envelope painted. They are joined by fades of 220 or less. `data-open-state` reads `sealed`, `opened`, `out` in the same order; a mismatch is reported, and the row neither passes nor fails on the attribute alone. No rectangle changes at the press or inside a still. Every animation is opacity only. Ends equal to `?opened=1` within `wordsByReducedMs` (1560) | 12, C-11 |
| W2-20 | P2, D1 | A `MutationObserver` on `live` through an opening by press and by idle. Then `document.activeElement` after an opening by key, and after one by idle with focus on `start` | The sentences of 4.14, in order, 1500 or more apart. None contains the code, a part of it, or the word "code". Focus is `#head`; focus is `start` | T8, T4 |
| W2-21 | P2, D1 | After an opening lands, against a fresh load of `?opened=1`: rectangles of `card`, `start`, `turn-btn`, `hint`, every `words` leaf, `seal-kept` | Equal within 0.5 px; `?opened=1` logs no animation; `openState` `"open"`; no animation running; no `open-btn`, `open-cap` or `open-still` in the document | 2 |
| W2-22 | phones, D1 | `?names=0`; then `__gift.names("Siobhán-Áine & Maximilian")`, `"Aoife"` and nothing; sealed and opened | No two text boxes on the pocket overlap; none overflows; no size off the ramp; W2-01, W2-11 and W2-12 still pass | T9 |
| W2-23 | P2, D1; motion on and reduced | The gate's code search (the code and each of its two unique parts) over the whole document while sealed and at every sample of an opening. Then `localStorage`, `sessionStorage`, `history.state` and `location.href` after an opening | The code is nowhere, in no text and no attribute, stills included. Empty, empty, `null`, unchanged | T4, R16 (the sealed half) |
| W2-24 | D1, P1 | `?scene=mint`: the gate's KEEP rows for the contact beat; a key at 300 in real time | The contact stays inside KEEP-01's window (`contact.windowMs` 400, `contact.leadMs` 40) with the baseline's scale values; this workstream changes no mint time; every animation finished within `budget.interruptMs` of the key | must-not-lose 1 and 7 |
| W2-25 | P2; `open-b.html` | `__gift.hold(300)`; then `__gift.hold(700)`; then Enter; then a real long press with a touch pointer | Back to `"sealed"` within 400 with the flap at 0 degrees and the second line painted or spoken; reaches `"open"`; reaches `"open"` without a hold; no `contextmenu` default runs | B |
| W2-26 | D1, D2, T1, T2 | Rectangles of `start`, `turn-btn` and `card`, sealed (where painted) and opened, against the baseline's; `fit().size` | `start`, `turn-btn` and `card` within 1 px of their baseline rectangles; size `m` at T2 and `xl` at the other three; the new rectangles of `#head`, the kicker and `.cp-priv` are recorded | must-not-lose (the desk page) |
| W2-27 | P2 | W1's resize cases b and c during an opening. W1's 16 px grid of `elementFromPoint` while sealed | `openState` is `"opening"` before and after, the count of running animations unchanged. No point resolves to the liner, the pocket or the flap; points on the seal resolve to `open-btn` | 1, 14 |
| W2-28 | P1; `redeem` opened, and with `names=0`; in the form the founder picked at pack 1.4, and in the exploration files in both forms | END-06 as W0 defines it: the count of the venue's name in visible text inside the first screen | One or two. The count is logged with the place of each naming | C-10 (the page half) |

### 7.3 Frames the reviewer reads by eye

For each version, at 390x664 and 1440x900 unless said. A frame that was not rendered from the final file
is not a frame.

1. Sealed, at rest. Also at 375x553, 360x640 and 390x844, and with `?names=0`, and with the stress label.
2. Pointer down on the seal (the 0.94 answer). In B: 200, 400 and 540 of a hold, and a hold let go at 300.
3. 200, 300 and 340: the seal lifted, the flap not yet seen to move.
4. 520, 620 and 760: the flap turning back under the lifted seal.
5. 1000 and 1100: the liner's hold, the whole year legible, one square lit.
6. 1300 and 1500: the card rising, the seal on its way, the place waiting for it on the card.
7. 1700 and 1900: the flap's inside lying back, the pocket going down, nothing left above it.
8. 2020 and 2100: the landing and the press on the card.
9. 2200: the words arriving over nothing; the turn control arriving where the pocket has just been.
10. Settled, beside `?opened=1`.
11. Real time, twice through, on video (scratch only): once by press, once by idle.
12. "Start your plan" pressed while sealed, and at 300 and 1300: five frames each, 80 apart.
13. Reduced motion: the three stills at 0, 600 and 1560.
14. Keyboard: the focus ring on the seal.
15. `?scene=mint` at its contact frame and `?scene=handover&show=1`, to see the plain seal on the venue's side.
16. For pack 1 (items 1.2 and 1.3), from the exploration files: the settled card with the seal at rest in
    its seat, beside the same moment with `?seat=0`; frames 6 to 8 again with `?seat=0`; and the seal's
    plain pressed face at three times size, taken from the sealed pose. The face is W4's drawing, copied
    word for word, and is shown, not asked.

### 7.4 The hand check on two real phones

After W1's own hand check (W1 7.8) and before pack 1, a person opens each exploration file on one iPhone in
Safari and one Android phone in Chrome, served from the machine over the local network; nothing is
published. About ten minutes. It is a person's act, so it is listed in section 9.

| # | Do | Pass when |
|---|---|---|
| 1 | Open `?scene=redeem`, bars showing. Do not touch for three seconds | The envelope, the caption and "Start your plan" are whole above the browser's bottom bar. Nothing has opened |
| 2 | Press the seal | It opens, once, and ends on the card with the seal on it |
| 3 | Reload. Scroll a little while it is sealed, then press the seal and scroll while it opens | Nothing jumps or resizes; the opening plays on |
| 4 | B: press and hold the seal for a full second. Then reload and tap it briefly | No callout, no selection, no menu. The hold opens it; the tap shows the second line |
| 5 | Reload. Press "Start your plan" at once; reload, press the seal and then "Start your plan" within a second | The hand-off starts at the press both times and nothing flashes |
| 6 | Reload and leave it alone | It opens by itself after about four seconds |

Record the phone, the browser's version and `__gift.view()` for row 1.

## 8. Must not regress

| What must not be lost | What protects it here |
|---|---|
| The contact beat in the mint | Step 4 of section 5; frame 15; W2-24 and the gate's KEEP rows. W2 does not edit lines 1471 and 1472 and changes no mint time; the shadow's move from a property to two layers is W4's contract, landed by W4 pass 0 |
| The card front: monogram, indigo ampersand, the no-names form | W2 adds nothing of its own to the front. The seal rests in W4's place on it, and the founder sees that once, in pack 1 (item 1.2), with the one alternative, no seat, beside it. W2-22 for the no-names form |
| The painted indigo edge | Untouched. Only the tease that animated it is dropped. W2-21 compares the settled frame with `?opened=1` |
| The turn, its reversing second press, its keyboard and screen-reader contract | `turn()` gains one guard and nothing else. The turn control is W1's, unchanged in structure; W2 only decides when it is shown. The gate's turn rows run on `?opened=1` and on a page opened by a press |
| White outside, indigo inside | The sealed frame is white paper and one indigo seal. `.obj-glow` is 0 until the liner shows |
| The liner as the venue's year, 80 squares, one lit | `linerSVG()` untouched; W2-10 gives it 300 or more, uncovered |
| Nothing makes the venue wait | `still()` changes only for the couple's scenes; W2-24 |
| The plain honest words | The privacy sentence, the length line and the sub line are unchanged (4.16) |
| "Show to the couple" | Untouched. The couple's headline now says the same sentence |
| Ladder discipline, no remote requests, custody | W2-15 (every duration, every curve, every rate), W2-20, W2-23, and the existing audit with the two new states, which the builder lists in its report and Fable 5.2 adds to the audit's config as W6 |
| The desk-size couple page | At 768 and up the two columns and the words are as they are; the opening never leaves its column (W2-11 at D1 and D2, W2-26 at four sizes) |
| W1's first screen | W2 writes no size, no threshold and no padding. W2-02 re-proves W1's floors in both states; W2-27 re-runs W1's resize and tap rows with the opening in them |
| "Start your plan" within 900 | The tail is inside the hand-off's 900 and at rate 1 (W2-17). The brief's 900 is not amended |

## 9. Founder checkpoints and delegated decisions

**Pack 1 (PLAN.md section 11): one rendered page, shown once, after step 6 of the plan, which is pass X3
and the hand check.** It holds the compare page, the frames of 7.3, the reviewer's notes and these
questions, numbered as the plan numbers them. Nothing below is assumed by any spec, and nothing lands on
the baseline until it is answered. Fable 5.2 builds the pack's page; W2 builds what it shows.

- **1.1 The pick between A, B and C.** This spec recommends nothing between them in the files themselves.
  The reviewer's notes inform; they do not pick. Each opening is shown with its time line: the sealed
  arrival of 560, the idle open after 4000, the reduced-motion form of 1560, and for B its hold and its
  two extra sampled paths (`hold-flap`, `hold-dip`), stated as B's cost. On a desk the opening happens
  beside the words, in the object's column; a centred desk opening can be built if the founder asks.
- **1.2 The seal resting on the card's front**, whole, in the blind seat W4 keeps for it at the top right,
  at seal size. It follows from decision 2 and idea B, but it puts a mark on a face the founder liked, so
  it is shown in all three versions. This is the same question as W4's checkpoint on that seat: it is
  asked once, here, beside one alternative, no seat (`?seat=0` in these files: the seal presses back onto
  the pocket and leaves with the envelope, 4.10). No smaller square is drawn and W4's marker form is
  withdrawn. W4 pass 0 lands whichever form the founder picks.
- **1.3 The seal's plain pressed face at three times size.** Shown, not asked. It is W4's drawing, copied
  word for word into the exploration files (4.10).
- **1.4 The heading in two forms**: the baseline's "Glenmara House has given you a wedding plan.", and
  "From Glenmara House" over "Orla & Conor, this plan is yours." Words a couple reads. If declined, the
  baseline's words stay (4.16).
- **1.5 Opening by itself after four seconds, yes or no.** Yes, after four seconds without a touch (built
  in the explorations, because it is the accepted recommendation), or never. The recorded answer to
  decision 1 reads "Yes, they open it", so both forms are on the compare page and the question is a yes or
  no, not a number.
- **1.6 Only if B is picked, a short vibration** at the commit.

Pack 1 also shows W1's five items as work, not asked. They are W1's.

**A person's act, not a pick.** The hand check on two real phones (7.4), about ten minutes, before pack 1.

Delegated decisions (each made under the approved delegation, none of them a founder pick):

| Decision | Reason |
|---|---|
| The seal has already lost its ampersand in W4 pass 0; W2 deletes none | Decision 2 already rules it, and a seal that rests on the card beside the monogram cannot carry a second ampersand. W4 owns the seal's drawing, and W4 pass 0 lands directly before W2's baseline build. The exploration files copy W4's seal and seat contract word for word, so they never show an ampersand either |
| The seal is one layered structure under W4's names, built by W4 in pass 0; W2 adds nothing to the seal's markup. The mint's `box-shadow` keyframes become two layer fades at the same times in that contract | One structure for three workstreams. A box shadow is never animated. The contact's transforms and frames do not change |
| The whole seal lives in `.o-sealb` in every envelope, and that layer drops `aria-hidden` only where it holds the button | W4's envelope expects it there; the mint already moves that layer with the envelope; a button cannot sit in a hidden layer |
| No camera scale; the envelope dips and leaves through the floor at the object's foot | The only construction found that passes L1 and keeps the liner off the words at 390x664 without scaling type under the ramp. The foot is already the line the venue's envelope rises from |
| The card rises into its own place and never comes back down | It cannot then cross the headline, and it removes one large move |
| The edge tease is dropped | The review's finding 3 asks for its time to go to the seal |
| The seal's lift is 560 on `--ease`, the flap starts at 160, the lay-back is 560 from 1300, the flight is the sampled path `seal-home` | The lift's 560 is W2's own choice and meets the gate's `liftMinMs`; the lift is not a story move (W3 4.1), so L5 and L6 do not judge it. The others are each the smallest change that passes W3's L2, L3 and L5. The draft's values failed them |
| The envelope starts to leave at 1280 and is gone at 2180, when the turn control begins to arrive | The control sits where the pocket passes. They never share a frame |
| At 768 wide and up the words are present from the first frame and the envelope opens in its column | It protects a page the review lists as one not to lose, and a centred opening would need a 900 travel the 2400 cannot spare. Built as a further exploration only if the founder asks |
| The size of the object and of the heading are W1's fit, in both states. W2 may ask for one cap, and falls back to the stills if the plan still fails | W1 owns the first screen. A window nobody tested must still open correctly |
| There is no nudge and nothing animates while it waits | "The arrival no longer plays by itself" is the founder's sentence; the caption says what to do; the gate asserts an empty animation list while sealed |
| The idle time is 4000, and it applies under reduced motion too | The review's "about four idle seconds and under reduced motion", accepted. Read as: the same timer, opening through the stills |
| A second visit is sealed again; nothing is stored | 4.15 |
| A second press on the seal while it opens does nothing; only "Start your plan" ends it early, by a tail of at most 360 at rate 1 inside the hand-off's 900, never by a cut or a playback rate. The tail moves the envelope's parts and the card and no seal; the seal at Start is W3's hand-off's | A double tap is the commonest eager touch and must not cost the couple the opening; a person in a hurry must not be held; a sped-up animation would report ladder durations while breaking every speed limit |
| Focus goes to the headline at the press | The button is spent, and a ring should not ride a flying seal |
| The code is not in the document while the envelope is sealed or opening | It costs nothing here and closes the sealed half of minor R16 before W4 closes the rest |
| The reduced stills are built from `objHTML()`, not cloned | No duplicate ids, no second button, no code |
| Under reduced motion B opens on a press, without a hold | There is nothing to feel under the thumb when nothing moves |
| Liner hold 300 (280 in B) | A measurable form of the review's "a beat", inside what B's hold leaves |
| The kicker "From Glenmara House" sits in W1's words block | The venue must be named in the first line a couple reads (minor C-10). It costs the words 20 px and the fit absorbs it; W2-02 proves no size floor moves |

## 10. Brief amendments this spec needs

W2 does not edit `gift/GIFT-BRIEF.md`, and no builder does. Each row names the rule, the change, the
authority, when it becomes true and which commit carries it. Rows that follow from a decision the founder
has already made are unconditional and go into the plan's one brief commit (plan step 3), written by Fable
5.2, ahead of the build; the gate's baseline expectations say which of them the baseline does not yet
meet. Rows that hold a number or an answer the founder has not seen are conditional on pack 1 and go into
one commit by Fable 5.2 after the pack: the sealed arrival of 560, the idle open after 4000 and the
reduced-motion opening's 1560 are built in the explorations and written into the brief only after pack 1.
The step 3 commit carries no row that states an answer the founder has not given. No ladder value, no
curve and no budget changes. The hand-off's 900 is not amended: the draft's row that counted it from the
end of a sped-up opening is deleted, because the tail of 4.12 is inside the 900.

| Rule in the brief | Change | Authority | Trigger | Carried by |
|---|---|---|---|---|
| Section 6, `redeem`: "The object arrives (auto-plays)" and "Motion: at most 2400 to still" | The envelope arrives sealed and waits. The couple open it. The opening runs at most 2400 from their press | Decision 1, "Yes, they open it"; decision 3 for counting from the press; both 3 December 2026 | Unconditional | The plan's brief commit (step 3) |
| The same rule, two numbers | "in at most 560" after "arrives sealed", and the sentence "It opens by itself after 4000 without input" | The review's section 7 recommendation for the idle time; the founder's answers in pack 1 | Conditional on pack 1 (items 1.1 and 1.5). If 1.5 is answered "never", the idle sentence is not written | One commit by Fable 5.2 after the pack |
| Section 3, C10, "The couple's arrival may run to 2400, once per arrival", and the row "The arrival" in section 9's table | "The opening · `redeem` · 2400 from the couple's press; the sealed arrival 560 · the action is live from the first frame; the venue, the names and the line are legible on the sealed envelope from the first frame; on a phone the page's own headline is shown by 2400 from the press". It replaces the brief's "legible by 900" | Decisions 1 and 3 | Conditional on pack 1 (items 1.5, 1.4, 1.1) | One commit by Fable 5.2 after the pack |
| Line 576: which scenes play on load | Mint plays on load; `redeem` plays its sealed arrival on load and the opening only on the couple's press or after the idle time; every other scene opens settled. (FD1) | Decision 1 | Unconditional, except the words "or after the idle time", which are conditional on pack 1 (item 1.5) | The plan's brief commit (step 3); the idle words in the one commit by Fable 5.2 after the pack |
| Section 9: "Any key except Tab, any press and any wheel settles everything at once (`still()`)" | Holds on the venue's scenes. On the couple's scenes no input settles a moment. A press on a control does that control's job, and an opening in flight is ended by a tail of at most 360 at rate 1, inside the hand-off's 900 | The review's section 5, item 2, accepted with the recommendations | Unconditional | The plan's brief commit (step 3) |
| Section 10, `redeem`: "the object present at once, its light fading in over 220" | Three stills (sealed, opened with the card showing, the card), each exchange an opacity cross-fade of at most 220, started by the same press (the words "or the same idle timer" are added in the commit after pack 1, only on a yes to item 1.5) | Finding 12's fix, accepted with the recommendations | Unconditional | The plan's brief commit (step 3) |
| The same rule, one number | "1560 in all" | Finding 12's fix | Conditional on pack 1 (item 1.1, where each opening is shown with its reduced-motion form of 1560) | One commit by Fable 5.2 after the pack |
| Section 6, `redeem`: "How to turn it over is obvious" and "Must show ... the way to turn it over"; section 9, "nothing waits: every control is live from the first frame" | Shown from the moment the card is out, not while the envelope is sealed. The turn control is live from 2400, when it has finished arriving; Start is live from the first frame throughout. (FD1) | Decision 1 | Unconditional | The plan's brief commit (step 3) |
| Section 7, T8 | One rule added, none changed: opening is a real button named by its visible caption, with Enter and Space, a 44 px target, a visible focus ring, and a polite sentence at its start and its end | Decision 1; T8 itself | Unconditional | The plan's brief commit (step 3) |
| Section 9, "Two curves" (W3's row on sampled paths) | W2 adds no row. `seal-home` and `card-home` are on W3's closed list of seven, which W3's row names. If B is picked, W3 adds `hold-flap` and `hold-dip` to `SAMPLED` and `paths.allowed` before W2 B1, and the row then names nine | Findings 3 and 15, accepted with the recommendations | W3's row is unconditional. B's two names are conditional on pack 1 (item 1.1) | W3's row, in the plan's brief commit (step 3); B's two names in the one commit by Fable 5.2 after the pack |
| The phone sizes the build is shot and gated at | W2 adds no row. W0 and W1 carry it | Finding 1 | | |
| Not a brief rule: the file's header comment (lines 12 to 26) and `gift/gift-h.notes.md` say the seal is "broken by the couple" | "Lifted off whole by the couple" | Decision 2 | W2 lands on the baseline | Pass B1. The builder changes the header comment in `gift/gift-h.html` and W2's own section of `gift/gift-h.notes.md`; where the words sit in another section of the notes, the builder lists the place in its report and the reviewer changes it. The reviewer commits all of it with the pass |

The headline is not quoted in the brief, so accepting or declining it changes no row other than the C10
row's clause on the page's own headline, which waits on pack 1 with the rest of that row.

## 11. Dependencies, order and size

**Order.** The order is PLAN.md section 5, and it wins over anything said here. Step 1 W0 pass 1. Step 2
W0 pass 2. Step 3 the one commit of unconditional brief amendments, by Fable 5.2. Step 4 W1. Step 5 W3
pass 0. Step 6 W2 passes X1 to X3, then pack 1 and the hand check on two real phones. Step 7 W5a passes 1
and 2, then pack 2. Step 8 W4 pass X, then pack 3. Step 9 W4 pass 0. Step 10 W2 passes B1 and B2, then
W0's short pass retiring the legacy replay opening from everyday runs. Step 11 W3 passes A, B and repair.
Step 12 panel one. Steps 13 to 17 are W4 passes 1 and 2, W5b, W6 and panel two.

**Before the explorations (step 6).** W0 (the gate, its opening rows and the legacy fallback that shows
them red on the baseline), W1 (the blocks, the fit, `afterFit`, `data-fit-cap`, the turn control,
`env: "used"`, `__gift.names()`) and W3 pass 0 (the helper block with `sampled(name, el, d, delay, fn, o)`
and its closed list of seven, and the limits' values) have landed. W4 pass 0 has not: pass X1 lifts W4
4.3's contract into the exploration file whole and word for word (step 2), so its owner's names and values
are the ones in the file.

**Before the baseline build (step 10).** The hand check (7.4), pack 1 answered, W4 pass 0 landed on the
baseline in the form pack 1 chose (step 9), and one writer on the baseline.

**What W2 needs each other workstream to hold to.** None of these is a change W2 can make; each is listed
so the plan can close it.

| From | What |
|---|---|
| W0 | Its opening rows read exactly the names in section 6, which they already do. It holds the ids of 7.1 (OPEN-17 to OPEN-28 for W2; OPEN-13 and END-06 owned by W2; END-05 by W5b) and the limits of 7.1 under its own key names, with `opening.tailMaxMs` 360 and no key or `rate` entry for a sped-up opening. Its role `open-btn` is `#open-seal`, and it holds `seal-layer` as `#card .o-sealb`. Its OPEN-01 treats a missing or non-finite `idleOpenMs` as an error, not as a pass. Its stage for these rows is `W2`, and `W2-X` holds no baseline rows |
| W1 | The hooks and the fit as written, `afterFit` called at the end of every fit that ran, and the turn control's wrapper as one element W2 can hide and make inert. Its PH-10 lets W2 re-base the three desk rectangles the headline moves |
| W3 | Pass 0 lands before W2's explorations: L1 to L6 written into `gift/gate/limits.json` as the only speed numbers, under W0's key names, and the helper block with `sampled(name, el, d, delay, fn, o)` and its closed list of seven, `card-home` among them. W4's raised layer is `.seal-sh.is-up`; this spec uses that name. The mint's two layer fades at lines 1471 and 1472 are W4's contract, and W3 retimes them and does not rebuild them. The three call sites in `playStart()` kept. With `data-held` set, the sheet's paper not opaque before 140. When Start is pressed during an opening, W3 calls W2's tail and builds no second mechanism: it reads the painted seal's box before the repaint, hides every seal in the leaving page in the same frame and flies its copy from that box (W3 4.8; W3-38 is OPEN-19 tightened). It names W2's state `data-cp-open`, W2's layer `.o-sealb` and this spec's interruption section 4.12. W3 pass B keeps `__gift.motion.open` as found. W2 adds no row to W3's sampled-path amendment |
| W4 | Pass 0 lands on the baseline before W2's pass B1, in the form pack 1 chose: the place on the front, the seal's kinds and `__gift.sealSeat()` as its 4.3 writes them, the mint's two layer fades, and every ampersand removed from every seal. The whole seal kept in `.o-sealb`, with no second layer; the flap's and liner's hinges, the straight top edge of the pocket and `--fd` unchanged, as its own trap 21 already promises; W2-03 kept green when the envelope is redrawn; its checkpoint on the seat asked once, in pack 1 (item 1.2), with no seat as the one alternative; its additions to W2's opening limited to the two opacity holds of W4 4.4 (`.o-liner` held at 1 for 900 from `LEAVE`, `.ol-hinge` held at 1 for 560 from `LAYBACK`) and the state rule `.env-out .ol-hinge { opacity: 0; }`, which keep the throat painted until 2180, with no row and no time in 4.7 changed; both holds are created in the press call (PLAN.md J25) |
| W5 | W5b adds `home` and `message` to `COUPLE` when it lands, so both are drawn without the venue's shell; `message` has no moment (PLAN.md J31). Its first-frame check (W5-19) read as W2-03: the seal on the page's centre line on a phone, and on the object's centre line from 768, where the envelope stands in its column. Where it names the way W2 ends an opening early, the name is `tailOpen()`. END-05 is W5b's and is met on the email's side; END-06 is W2's |

**What it unblocks.** W3 (the hand-off's three call sites and the tail; the turn runs on a card that
carries the seal), W4 (restyles the seal and its place without renaming; the envelope's construction keeps
W2's targets), W5b (the message preview and the email image end on the sealed pose of 4.4; `home` takes the
couple-side rule of 4.12 and the headline of 4.16).

**Size.** Exploration: passes X1, X2 and X3. Baseline: passes B1 and B2. Effort L. One writer at a time on
the baseline; the exploration files have one writer too. One browser at a time under the lab's lock.

**Still open when W2 is done.**

- The pick, and the other questions of pack 1.
- The hand check needs a person and two phones.
- From the opened card to the sign-up still the seal does not travel: the card's printing fades and a
  different seal is present on the still. Carrying it across is the hand-off's (W3 pass B, at step 11,
  onto the still's hook `data-su-seal`) and the still's (W5b). W2 leaves the seal at rest on the card, at
  `__gift.sealSeat()`, for either to start from. Between steps 10 and 11 a Start pressed before the seal
  has landed shows the seal reach its seat in one frame (4.12). It is accepted and recorded (PLAN.md J27):
  nothing is added to hide it, the artifact is not republished for the couple's Start until step 11, the
  repeat of the hand check moves to after step 11, and W3 pass B closes it.
- Whether the gate reads a seal at rest on a leaving pocket as part of the envelope or as a small object
  is ruled by the reviewer at pass X1, because the no-seat form is drawn for pack 1 (4.10). It matters on
  the baseline only if the founder declines the seat.
- The desk rows of the plan table are predictions until pass X1 measures them.
