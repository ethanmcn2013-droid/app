# W4 · The object

Baseline: `gift/gift-h.html` at `89742348`. Every line number below is at that commit and was read there. W1, W3
pass 0 and W5a land before this workstream's pass 0, and W2 and W3 before its passes 1 and 2 (the order is
PLAN.md section 5), so find each function by name first and treat the line number as a hint. Roles, not model names, go into anything committed: "the builder" and "the reviewer".

## 1. Outcome

The card, its cover, the envelope and the seal are one believable thing under one still light from the top left.
Turning the card answers a question: the back is the cover of the couple's plan, their names are its title, the
year's squares are pressed blind across it, and one square is white and theirs. The seal is the venue's square,
pressed and never torn; after the couple open the envelope it rests in a blind seat on the card's front, and the
white square on the cover is that same place seen from the other side. The envelope has one construction in every
state. At rest nothing is drawn through a 3D transform, every box sits on whole pixels, and no face clips when a
reader widens their text spacing. The code is a spare key at the foot of the cover, not the reason to turn.

## 2. Findings owned

Review numbers are from `gift/review-r1/REVIEW.md` section 4. Reviewer ids are in `gift/review-r1/reviewers/`.
The review holds the evidence; this spec does not repeat it.

| Review | Reviewer id | What it is | Closed by |
|---|---|---|---|
| 6 | C-05, CN-04 | The turn pays off with admin | 4.1, 4.2 |
| 8, craft half | CR-01, CN-02 (cover part) | The cover's centre is a cracked ampersand at 1.01 to 1 | 4.1, 4.3 |
| 9 | CN-03 | The best idea is never told to the couple | 4.1 (the told sentence), 4.2 |
| 13, slot only | C-09 | Where a cost sentence would go. None is shown in the baseline; two candidates are shown to the founder in the exploration file only | 4.10 |
| 20 | V10 | One name alone makes "A&" | 4.7 |
| 27 | CR-02 | The cover's order is inverted | 4.1 |
| 29 | CR-04 | The envelope is a diagram | 4.4 |
| 30 | CR-06 | The seal is drawn like an app icon | 4.3 |
| 31 | CR-03 | The settled cover is soft | 4.5 |
| 32 | R02 | The cover clips under the text-spacing test | 4.6 |
| minor | CR-07 | Monogram hang and kerning | 4.7 |
| minor | CR-08 | Light too timid; the cover's edge lit from below | 4.8 |
| minor | CR-09 | Hint marker 8.5 px low when the hint wraps | 4.2 |
| minor | CR-10 | Caption aligned to the hidden card, not the envelope | 4.9 |
| minor | CR-13 | The broken half seal on the started dead end | 4.3, 4.4 (no half seal exists) |
| minor | CR-14 | Code neither flush nor ragged; wordmark low in its corner | 4.1 |
| minor | CR-15 | Unfortunate initial pairs at 128 px | 4.7 |
| minor | R05 | 11 px cover label below AA on the lit corner | 4.1 |
| minor | R06 | Copy code hit area under 44 px on the desk | 4.1 |
| minor | R16 | The code is in the couple's page before the turn | 4.1 (written at the first turn) |
| minor | CN-10, card part | "With warm wishes from" is set in mono capitals | 4.7, as a proposal the founder sees (section 9) |
| minor | C-12, R11, words only | The hint, the control's description and the live sentences | 4.2. The control's structure is W1's |

**Where another workstream touches the same finding.** One owner each, so nothing is built twice. W1's spec
says what it leaves alone; this table is the other half of that agreement.

| Finding | End state is W4's | What W1 lands first, and what W4 does with it |
|---|---|---|
| R05, R16 | Yes | Nothing. W1 changes no colour on the cover, adds nothing to the code's element and writes no filler. W4 builds both in pass 2 |
| R06 | Yes: the bookplate closes it | W1 lands a stopgap of two rules (`.b-row { position: relative; z-index: 1; }` and the S hit area). The bookplate in 4.1 replaces both; delete them when it lands. W1's row for the Copy target (W1-T03) must pass before and after |
| CR-09, CR-10 | Yes | Nothing. Build both (4.2, 4.9) |
| CR-13, the started dead end | Yes, the drawing | W1 has already renamed the state to `env: "used"` (class `env-used`) and stopped painting any seal, and owns the word order and the object's size. W4 draws the bed, the throat and the seams (4.4). Nothing is left to rename |
| C-12, R11 | Words only | W1 builds the turn control once, with `#turn-why`, one `hintText()` for every pointer and the phone's `.cp-why` line (W1 4.4). W4 replaces every string in it (4.2). W5 adds no turn control |
| S envelope 306 | No: W1's | W1 changes line 159. W4 finds it done and asserts it |

Touched, not owned: CR-11 (email image, W5) and CR-12 (the start stand-in, W3 and W5) reuse the seal drawn here.
CR-05 (phone air) is W1's. R07 and MO-14 (box-shadow animated on the seal) are W3's finding; the seal's layers in
4.3 are what replaces the animated shadow, so the contract in 4.3 carries the two lines that use them.

Ideas carried: C, first half (the cover is the cover of their plan); "material truth" and "a room with a floor",
still light only, including the seal's blind impression on the card's face; and W4's part of idea B (the square
the seal comes to rest in, which W2 lands on and W3 lifts from). The founder's decisions carried (PLAN.md section 3): FD2 (the seal is the venue's
square, lifts off whole, keeps its shape, size and place; the ampersand stays on the card), FD4 (no line from the
venue on the card), FD5 (no cost sentence in the build; no length line on the object).

## 3. Source map

| Where at `89742348` | What it does today | What changes |
|---|---|---|
| CSS 156 to 160, `.obj` size tokens | Three native sizes: card, envelope, flap depth, seal, plate | Add `--ci`, `--fp`, `--er`, `--thr`, `--sm`, `--li`. The S envelope's height is 306, landed by W1 (4.0) |
| CSS 161 to 163, `.obj-light`, `.obj-glow` | A centred white pool at 0.1 and an indigo bounce | Re-aimed and raised; a floor and a contact shadow added (4.8) |
| CSS 172 `.lift`, 174 `.turn`, 175, 176 `.face`, 178 `.face-front`, 179 to 181 `.face-back`, 184 to 190 `.edge` | The faces always sit under `perspective: 1600px` and `translateZ(te / 2)`: the 352.66 px box | Two declarations change and five flat-at-rest rules are added after 194 (4.5) |
| CSS 192 to 194, reduced rules | No 3D; the hidden face at opacity 0 | Stay as they are. W3's reduced turn uses them |
| CSS 183 | The edge under the cover lit from below | Deleted: an edge that faces the floor is in shade (4.8) |
| CSS 199 to 249, the front | Plate, monogram, names, date, foot | Adds the blind seat; monogram margins set by measurement; `.gram` takes `min-height` (4.3, 4.6, 4.7). Nothing else moves |
| CSS 253 to 313, the cover | Wordmark 38, For and names 17, a 144 px blind emblem with `::after "&"` (261) and a break line, code 28, the Settings note | Replaced whole (4.1) |
| CSS 316 to 357, envelope | Liner and flap clipped to triangles by `clip-path: polygon` (318, 345); body a 6 px rounded rectangle (322 to 324); seams an svg shown only when open (326 to 329) | One construction (4.4) |
| CSS 358 to 378, seal | Rounded tile, 2 px inset ring, inner hairline (364), white `.amp` (365 to 367); two clipped halves `.is-t`, `.is-b` (372 to 376), `.brk` (370, 371) | A pressed square in three layers with no glyph (4.3). W2 deletes the halves |
| CSS 381 to 390, envelope states | `env-sealed`, `env-out`, `env-open`, `env-broken` | `env-used` replaces `env-broken`; no half-seal rule remains |
| CSS 398, 399, 449, 700, 736, `.obj-cap` | Caption is the card's width (352, 296) | The visible object's width (4.9) |
| CSS 534 to 538, 799, `.cp-hint`, `.hint-t`, `.mk` | Marker centred on a cell that can hold two lines | Marker on the first line; its colour follows the face (4.2) |
| `uid` 1123 | Declared, never used | Used for SVG pattern ids |
| `linerSVG` 1124 | 80 squares, index 23 lit at white 0.5 (1128) | The lit one becomes `#ffffff`. Count, order and index untouched |
| `gramHTML` 1132 | One name returns initial plus ampersand (1136) | Single-name form and guard list (4.7) |
| `frontHTML` 1139 | The plate's markup, every line a `p` | Adds the seat and the kept seal; lines that are not sentences become `div` (4.6) |
| `backHTML` 1151 | Three covers: `sealed` (1158), `venue` (1160), `couple` (1163) | Rebuilt (4.1) |
| `cardHTML` 1172 | `.o-card > .arrive > .lift > .rest-edge + .turn > two faces + four edges` | Unchanged structure |
| `BRK` 1180, `sealHTML` 1181 | Seal span with `.amp`; break line on halves | Layered seal; kinds `w`, `k`, `f` (4.3) |
| `envHTML` 1182 | Liner (1184), body with a seams svg (1186), flap with an edge svg (1194) and seal halves (1195, 1196) | New inner parts; same outer parts and class names (4.4) |
| `objHTML` 1200 | Assembles the object; light and glow at 1207 | Adds `o.sealKept`, the floor layers, `env: "used"` |
| `fitObjects` 1214 | Steps the monogram and the code down the ramp | Becomes the fit pipeline, one object at a time (4.5 to 4.7) |
| `copyBtn` 1232, `doCopy` 1247 | The Copy control; `doCopy` finds `.b-code` in `.face-back` and draws the wash | Unchanged; the code element keeps `.b-code` and `.b-sel` |
| `liveCard` 1363 (cover names at 1372) | Rewrites the front and `[data-b="names"]` as the venue types | Same hook on the new title; refits it |
| `SH` 1432, `playMint` 1437 (seal shadow at 1471, 1472; glow at 1477), `flight` 1503 (`.amp` at 1523 and 1530) | Animate the seal's `box-shadow`, the glow, and an `.amp` that fades in | The contract in 4.3 replaces the two shadow lines; the `.amp` lookup returns nothing and `A()` ignores it (882) |
| `printCardHTML` 1630, `emailHTML` 1687 | Draw the flat card and envelope | Inherit the flat forms in 4.11; their layout is W5's |
| `fine` 1732, `hintText` 1733, hint markup in `coupleHTML` 1743 to 1744 | "Your code is on the back…", split by pointer type | New strings by slot (4.2). W1 deletes `fine` |
| `turnAnim` 1832, `reducedTurn` 1845, `setFace` 1850, `turn` 1874 (live sentence 1891) | The 3D turn and its reduced cross-fade | W3 rebuilds the turn first. W4 adds a `translateZ` prefix to its `.turn` keyframes, one companion for the contact shadow, a snap where W3 clears `.is-turning`, and new live sentences (4.2, 4.5, 4.8) |
| `startHTML` 1898 (seal at 1900), CSS 560 to 563 `.su-seal` | A whole seal with `.amp` on the stand-in | Pass 0 deletes the `.amp` span at 1900 and the `.su-seal .amp` rule at 563 (ruling J4). W5b later removes the old element and draws its square from `sealHTML`, with the hook `data-su-seal` (ruling J5) |
| `goneHTML` 1940 (envelope at 1946) | `env: "broken"` with a half seal for the started dead end | `env: "used"`: an opened, lined, empty envelope with the seal's bed and no seal |
| `paint` 1972 (fit at 1979), resize handler 2098 | Fit once after paint | Fit again when the type is in, on resize and when a face's text changes size |
| `window.__gift` 2105 to 2112 | scenes, scene, replay, settle, at, turn | Adds `ready`, `objFit()`, `sealSeat()` (section 6). `fit()` stays W1's |

## 4. Design

### 4.0 Tokens, one table, shared names

Add one JavaScript table beside `uid`, and matching tokens on `.obj` (156 to 159). The table is the single source
for anything JavaScript draws; the gate checks that the rendered boxes agree with it.

| Token | XL | M | S | Meaning |
|---|---|---|---|---|
| `--cw` by `--ch` | 352 by 496 | 296 by 418 | 200 by 282 | Card. Unchanged |
| `--ew` by `--eh` | 384 by 542 | 320 by 452 | 216 by **306** | Envelope. S was 305, which put the card at 11.5 px |
| `--fd` | 222 | 186 | 126 | Flap depth. Unchanged |
| `--sl`, `--slr`, `--sli`, `--sir` | 64, 12, 6, 6 | 56, 12, 6, 6 | 40, 8, 4, 4 | Seal side, radius, die inset, die radius. Unchanged |
| `--pi`, `--pp` | 12, 20 | 10, 16 | 7, 11 | Plate inset and padding. Unchanged |
| `--ci` | 32 | 26 | 18 | Content inset of both faces: `--pi` plus `--pp`. New. Replaces `--bp` (24, 20, 14) on the cover |
| `--fp` | 88 | 75 | 50 | Pitch of the cover's field: the square's side plus a gap of 24, 19, 10. New |
| `--er` | 2 | 2 | 2 | Envelope corner radius, all four corners. New. Was 6 (4 at S) |
| `--thr` | 40 | 34 | 22 | Throat depth at the centre. New |
| `--sm` | 14 | 12 | 8 | Side seam inset. New |
| `--li` | 6 | 5 | 3 | Liner inset from the flap's slanted edges. New |
| tip | 13 | 13 | 10 | Tangent length that rounds the flap's point. JavaScript only |

```js
var OBJ = {
  xl: { cw: 352, ch: 496, ew: 384, eh: 542, fd: 222, sl: 64, slr: 12, ci: 32, fp: 88, thr: 40, li: 6, tip: 13 },
  m:  { cw: 296, ch: 418, ew: 320, eh: 452, fd: 186, sl: 56, slr: 12, ci: 26, fp: 75, thr: 34, li: 5, tip: 13 },
  s:  { cw: 200, ch: 282, ew: 216, eh: 306, fd: 126, sl: 40, slr: 8,  ci: 18, fp: 50, thr: 22, li: 3, tip: 10 }
};
```

**The S envelope's height.** 306 is right for every workstream, because 305 leaves the S card on a half pixel
inside its envelope. W1 is the first workstream to lay a page out round the S object, so W1 changes line 159 and
its own tables already use 216 by 306. W4 finds it done and asserts it (OBJ-04). W2's object-box table for S was
written against 305 (141.5 to 446.5); with 306 those two figures are whole numbers one pixel apart, and W2's
builder records them when its pass runs. If a baseline pass of this workstream finds 305 in the file, the build
order was not followed: stop and report it, do not patch round it.

**Shared names this spec relies on.** The rulings in PLAN.md section 8 and the plan's glossary
(`gift/plan-r2/GLOSSARY.md`) are the authority, in that order; these are the names as this spec uses them. Where
the file as landed uses another name for the same part, section 5.4 says what to do.

| Name | Owner | What it is |
|---|---|---|
| `.obj.is-turning` | W3 | On the card's `.obj` from before the first 3D frame of a turn until its path ends or is replaced |
| `.o-sealb`, with W2's wrappers `.os-x`, `.os-s` | W2 (the baseline's name) | The envelope layer that holds the one whole seal, above the flap, beside `.ping`. On the couple's sealed page the seal sits inside W2's button, `#open-seal[data-open]`. There is no `.o-seal` (ruling J3) |
| `.seal > .seal-sh.is-rest + .seal-sh.is-up + .seal-face` | W4 (4.3) | The one seal component, drawn by `sealHTML(kind)` |
| `[data-seal-seat]`, `__gift.sealSeat()`, `--ci` | W4 (4.3) | Where the seal rests on the card |
| `?opened=1`, `__gift.open()` | W2 | The couple's page painted opened; the opening |
| `__gift.fit()`, `fitCouple(force)`, `requestFit()`, `busy()`, `[data-cp-first]`, `[data-cp-stage]`, `[data-cp-words]`, `[data-cp-acts]`, `[data-cp-after]`, `__gift.names(label)` | W1 | The page's fit and its blocks |
| `env: "used"` | W4 draws it (4.4) | The started dead end's envelope. One value, no alias |
| `__gift.objFit()` | W4 | The object's own fit. Not `fit()`, which is W1's and keeps its return shape |

W5 adds a flat mail size (`.obj.is-mail`) and a `bare` envelope option to these components. They take a row in
`OBJ` and nothing else from this spec.

### 4.1 The cover

**Idea.** The back is the cover of their plan. One square of the card belongs to them. On the front it is a blind
seat at the top right, where the venue's seal comes to rest. On the back it is the same place, white, in a field of
the year's squares pressed blind into the indigo. The turn is a real turn about the card's vertical axis, so the
eye follows that corner round and finds the square white on the other side.

**Registration, exact.** The seat on the front is `--sl` square, its top at `--ci` and its right edge `--ci` from
the card's right edge. The white square on the back is `--sl` square, its top at `--ci` and its left edge `--ci`
from the card's left edge. In each face's own coordinates:

| | XL | M | S |
|---|---|---|---|
| Seat on the front, x | 256 to 320 | 214 to 270 | 142 to 182 |
| White square on the back, x | 32 to 96 | 26 to 82 | 18 to 58 |
| Both, y | 32 to 96 | 26 to 82 | 18 to 58 |

The physically exact place of the envelope's seal (the card's centre line, 199, 169 and 114 px down) was
rejected: a seal there sits on the monogram at M and S.

**The field.** The liner at full scale. The liner's squares are 18 in a pitch of 24 (1128), a fill of 0.75; here
they are the seal's size in a pitch of 88, 75 and 50, a fill of 0.73, 0.75 and 0.80. One inline SVG per cover,
drawn at one unit per CSS pixel with no `viewBox`, so it never scales. `{…}` are numbers from `OBJ`, written by
`backHTML`.

```html
<svg class="cv-field" data-cover-field aria-hidden="true" focusable="false" width="100%" height="100%">
  <defs><pattern id="cvf{uid}" patternUnits="userSpaceOnUse" x="{ci}" y="{ci}" width="{fp}" height="{fp}">
    <rect class="cvf-floor" width="{sl}" height="{sl}" rx="{slr}" fill="rgba(17, 17, 17, 0.16)"/>
    <path class="cvf-wall" d="M0.5 {sl-slr} V{slr} A{slr-0.5} {slr-0.5} 0 0 1 {slr} 0.5 H{sl-slr}" fill="none" stroke="rgba(17, 17, 17, 0.26)"/>
    <path class="cvf-wall" d="M{sl-0.5} {slr} V{sl-slr} A{slr-0.5} {slr-0.5} 0 0 1 {sl-slr} {sl-0.5} H{slr}" fill="none" stroke="rgba(255, 255, 255, 0.14)"/>
  </pattern></defs>
  <rect width="100%" height="100%" fill="url(#cvf{uid})"/>
  <rect class="cvf-drop" x="{ci+1}" y="{ci+1}" width="{sl}" height="{sl}" rx="{slr}" fill="rgba(17, 17, 17, 0.28)"/>
  <rect data-own-square x="{ci}" y="{ci}" width="{sl}" height="{sl}" rx="{slr}" fill="#ffffff"/>
</svg>
```

- A pressed square is the seal's size and radius: a deboss lit from the top left. An ink wash is its floor, a
  dark line its top and left walls, a light line its bottom and right walls. The light wall is white at 0.14, not
  more: over the floor in the cover's lit corner that pixel has a luminance of 0.171, so white text crossing it
  still has 4.75 to 1. At 0.18 it would have 4.35.
- The pattern starts at the white square's own corner, so the white square sits exactly in a cell.
- `.cv-field { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }`. It is
  the cover's first child, so everything else paints over it.
- Geometry at the native sizes. Every edge crops a square; none shows a clean margin.

| | Gap | Showing at left and top | At right | At bottom | Whole squares |
|---|---|---|---|---|---|
| XL, pitch 88 | 24 | 8 px | 56 | 24 | 3 by 5 |
| M, pitch 75 | 19 | 7 | 45 | 17 | 3 by 5 |
| S, pitch 50 | 10 | 8 | 32 | 14 | 3 by 5 |

- **The count means nothing, and is checked.** Fifteen whole squares show, fourteen pressed and one white, at
  every size. Neither number is one of the venue's (16 started, 17, 23, 24, 25, 56, 57, 80). An earlier draft of
  this field used a pitch of 72 and showed 4 by 6, which is 24, this plan's own place on the shelf; that is why
  the pitch is 88. When the card grows (4.6) the pipeline opens the gaps so the count stays fifteen: it sets the
  pattern's `width` to `fp + floor((cw' - cw) / 3)` and its `height` to `fp + floor((ch' - ch) / 5)`, where
  `cw'` and `ch'` are the grown card. The right and bottom crops then stay within 2 and 4 px of the table above.
  The left and top crops may close as the gaps open; that is accepted in a grown card. At the native size the
  pattern's `width` and `height` are `fp`.
- **Contrast.** A pressed square's floor is `#111111` at 0.16 over `#4f46e5`: 1.23 to 1 against the ground. That
  is deliberate. The field is decoration: it is `aria-hidden`, it carries no information by count or position, no
  word depends on it, and at 1.23 to 1 it cannot compete with text. White text over a pressed square has more
  contrast than over the ground (7.72 against 6.29 to 1), never less, so the field costs no legibility. The white
  square is the mark: it is the one thing the sentence under it means, and at 6.29 to 1 it clears the 3 to 1 a
  meaningful graphic needs.
- **No numbers, by construction.** The field is a pattern fill, so the markup holds one square, not eighty. At
  the native size it is byte for byte the same for every couple apart from its id. Nothing in it is derived from
  `YEAR`, the shelf or a plan's index. The white square's place comes from the card's own margins. This is what
  keeps it inside T2 and T9 (section 10).
- **Flat form** (`.obj.is-flat`): `.cvf-floor { fill: #4338ca; }` (1.26 to 1), `.cvf-wall, .cvf-drop { display:
  none; }`, white square `#ffffff`. Three CSS rules on those classes, not a second SVG.

**The ground.** `.face-back` (179 to 181): `background-color: #4f46e5; background-image: radial-gradient(120% 80%
at 0% 0%, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04) 40%, rgba(255, 255, 255, 0) 68%),
linear-gradient(158deg, rgba(17, 17, 17, 0) 50%, rgba(17, 17, 17, 0.14) 100%); box-shadow: inset 1px 1px 0
rgba(255, 255, 255, 0.24), inset -1px -1px 0 rgba(17, 17, 17, 0.26);`. The ground no longer runs to `#4338ca`: a
field pressed in ink keeps its step on any indigo, but the flat form's `#4338ca` squares would vanish into a
ground that darkens to their own colour. White at 0.1 is the cap anywhere text can sit: white text on it is 5.15
to 1. At 0.16 it would be 4.55, and on `#6366f1` it fails at 4.47, which is finding R05.

**Every text node on the cover is solid `#ffffff`.** No alpha white, no `opacity`. Hierarchy comes from size and
weight only.

**Layout, version A.** `.cover { position: absolute; inset: 0; display: flex; flex-direction: column; padding:
var(--ci); }`. After the field, in flow. Only the two sentences are `p`; every other line is a `div` (4.6 says
why).

| Part | Element | XL | M | S |
|---|---|---|---|---|
| Room for the white square | `i.cv-own`, empty, `aria-hidden` | height 64 | 56 | 40 |
| Title | `div.cv-title[data-b="names"]`, weight 600, `text-wrap: balance`, `overflow-wrap: anywhere` | margin-top 24; 38/40, tracking -0.03em | 16; 28/36, -0.02em | 10; 17/24, -0.015em |
| From | `div.cv-from`, weight 400 | margin-top 8; 17/24 | 6; 15/20 | 2; 12/16 |
| The told sentence | `p.cv-told[data-told]`, weight 400, `text-wrap: pretty` | margin-top 16; 13/18 | 12; 13/18 | 8; 11/16 |
| Spacer | `i.cv-gap`, `flex: 1` | min-height 12 | 10 | 6 |
| The bookplate | `div.cv-key[data-key]` | below | below | below |
| Imprint | `div.cv-print > span.cv-wm`, "signal studio" with its square stop in white (the `::after` at 275 stays), weight 600 | margin-top 14; 17/24, tracking -0.03em; margin-bottom -5 | 12; 15/20; -4 | 8; 12/16; -3 |

The negative bottom margin puts the imprint's baseline, not its line box, on the content inset, so its optical
margins agree at the left and the foot (CR-14). Measure the result (OBJ-23) and adjust that one number by a pixel
if the type says so. The imprint sits at the bottom left: the same physical corner as the front's wordmark at the
bottom right.

Budget from the line heights above, with "Orla & Conor" and both sentences on two lines (three for the told
sentence at S): the spacer is about 71 px at XL, 54 at M and 29 at S (about 13 at S once the bookplate's one-line
note takes its 16). With a two-line title it is about 31 at XL
and 18 at M; at S it falls under its minimum and the fit in 4.6 takes over. These are estimates from character
counts. The gate checks the rendered result (OBJ-27).

**The bookplate** `.cv-key`: a small label pasted at the foot. `background-color: #4338ca` (solid, so the field
does not run under the code); `border-radius: 6px` (4 at S); `box-shadow: inset 1px 1px 0 rgba(255, 255, 255,
0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.14), 1px 1px 0 rgba(17, 17, 17, 0.24)`; padding 10 12 12 at XL, 8 10
10 at M, 6 8 6 at S. White on `#4338ca` is 7.9 to 1. No text sits within 1 px of its edge, so the edge lines are
never under a glyph.

| Row | Content | XL | M | S |
|---|---|---|---|---|
| 1, `div.b-row`, flex, `justify-content: space-between`, `align-items: center` | `div.b-lab` and the Copy control | min-height 24 | 24 | 16 |
| 2 | `div.b-code[data-fit-code]`, mono 400, tracking 0, `white-space: nowrap`, `min-width: 17ch`, `min-height` one line; inside it `i.b-sel` and `span[data-code]` | margin-top 4; 17/24 | 2; 15/20 | 2; 13/18 |
| 3 | `p.b-note`, sans 400 | margin-top 6; 13/18 | 6; 12/16 | margin-top 0; 11/16, its short form, one line at default spacing (below). On a venue's cover: not rendered |

- **The note at S.** W1 puts the S cover on the couple's page on short phones, and W1's row for it (W1-X01,
  which is OBJ-40, owner W4) asks for one painted sentence that says what the code is for. So the couple's S
  cover renders row 3 as one line, `A spare key, for Settings.`: about 140 px of the plate's 148 px measure by
  character count. The plate grows by 16 px and the spacer (`i.cv-gap`) gives the 16 px back. It is a
  sentence, so it stays a `p`, and under the text-spacing test it may wrap while the card grows (4.6). OBJ-40 is
  this spec's and goes green in pass 2. The join audit offered a line that names a web address for this slot; it is
  not used, because that address is in neither the brief nor the baseline and T4 rules where the link may show.
  Pass X measures the S cover with this line. If the line does not fit on one line, or if `k` leaves 1 at default
  spacing with any of OBJ-27's labels, the builder stops and reports it: the reviewer then retires OBJ-40 by
  W0's procedure with the reason, and the S cover without the line goes to the founder with pack 3. No builder
  retires the row or shortens the test.
- Label: mono 400, 11/16, tracking 0.08em, upper case by CSS, `#ffffff`.
- Copy control: `copyBtn("code", "Copy code", { cls: "is-text" })` as today (weight 600, underlined; 13/18 at XL
  and M, 11/16 at S), plus `position: relative; z-index: 2` and the hit area at 309, `::after { content: "";
  position: absolute; inset: -13px -10px; }` (`-14px -10px` at S). That is 44 px tall and at least 80 px wide. The
  `z-index` is what closes R06: today the code line paints over the lower part of that area. W1's two stopgap
  rules for this target are deleted in the same pass, and W1's row for it (W1-T03, gate HIT-02) keeps passing.
- The code is written into `span[data-code]` at the first turn to the back, not at paint (R16). `setFace` writes
  it when `to === "back"` and the span is empty; `?scene=flipped` and any paint with `face: "back"` write it at
  once. Before then the span is empty: no filler characters. `min-width: 17ch` and `min-height` hold the row's box
  (17 mono characters is exactly the code's width), so nothing moves when it arrives. The fit steps the code down
  the ramp only if it would not fit on one line: 17, 15, 13 at XL; 15, 13, 12 at M; 13, 12, 11 at S.
- The code is left aligned and plainly shorter than the measure (about 173 of 264 px at XL), with Copy on the row
  above: clearly ragged, which answers CR-14.
- The Copied state, the white wash `.b-sel` and the live "Code copied." are today's and stay.

**Copy, complete.**

| Where | String |
|---|---|
| Title, names on | the names exactly as typed, for example `Orla & Conor` |
| Title, `?names=0` | `Your wedding plan` |
| Title on a venue view with nothing typed | `Their names`, weight 400 (the only weight change; still solid white) |
| From | `From Glenmara House` |
| Told sentence | `One of the plans Glenmara House gives each year, kept for you.` |
| Label | `Your code` |
| Control | `Copy code`, then `Copied` |
| Code | `VENUE-RCNW6-GFTH8`, exact, never regrouped |
| Note | `A spare key. If the link ever fails, type it in Settings, under Access code.` |
| Note at S, the couple's cover | `A spare key, for Settings.` |
| Imprint | `signal studio` |

The told sentence is finding 9: it says the plan is one of the venue's own, kept for them, with no number. It does
not point at the square in words, so it reads the same to a screen reader. The note replaces "Keep it to type in
later, in Settings under Access code. It starts one plan; whoever starts it adds their partner from inside." The
code stays usable: the note still names where it goes, but as a spare key for a day the link fails, which is the
truth. That a partner joins from inside the plan is said on the start page and is not repeated on the object.

**The venue's covers.** `back: "couple"` is the design above. `back: "sealed"` is called by the give form's card
(1340), the mint (1405) and the handover before the press (1540); `back: "venue"` by the handover after it (1540).
W5a (plan step 7, landed before this workstream's baseline passes) keeps the envelope sealed at handover and
removes the turn there. When pass 2 lands, delete any branch of
`backHTML` that has no caller left. A branch that still has one is the couple's cover word for word, with these
differences and no others: the label reads `Their code`; there is no Copy control; `venue` shows the code in row 2
and, as row 3, `Type it in Signal Studio, in Settings under Access code. It starts one plan.` (today's sentence at
1161, kept); `sealed` shows, in place of rows 2 and 3, today's three dots (`.b-sealed .slot`, 294 to 296) and
`Sealed. It shows when you hand it over.`, and the code is not in the DOM.

**Names off, long names, nothing typed.**
- `?names=0`: the title is `Your wedding plan`; everything else is the same. The front is unchanged apart from
  the seat.
- `Siobhán-Áine & Maximilian`: two lines at the base size at XL and M. The title's ramp is 38, 28, 20 at XL; 28,
  20, 17 at M; 17, 15, 13 at S, each with the line height the ramp pairs with it (40, 36, 24 for 20, 24 for 17,
  20, 18). It steps down one size when it needs three lines or when a word is wider than the measure; twice at
  most. `overflow-wrap: anywhere` is the last resort. Never an ellipsis. What happens when the cover is too short
  for its content is 4.6.

**Screen reader and keyboard.** Reading order on the back: title, from, told sentence, label, Copy code, code,
note, imprint. The field and `.cv-own` are `aria-hidden`. The hidden face stays `inert` and `aria-hidden`
(`setFace`, unchanged). Focus stays on the turn control after a turn (T8). The focus ring on the cover is the
existing 2 px `var(--fg)`, white on indigo.

**Version B, to show the founder beside A.** Same field, same white square, same registration, same strings.
What differs:

| | A · names at 38 | B · names at 64 |
|---|---|---|
| Title | 38/40 at XL, 28/36 at M, 17/24 at S | 64/64 with tracking -0.04em at XL, 38/40 at M, 20/24 at S; two lines for "Orla & Conor"; steps down the ramp when a word will not fit |
| Bookplate | Three rows: label and Copy, code, the spare-key note | Two rows: label and Copy, code |
| The spare-key note | On the bookplate | Off the card. While the back shows, the hint beside the turn control reads `Your code is a spare key, for Settings under Access code. Turn it over again for the front.` |
| What it says | The cover explains itself and survives a screenshot | The names own the cover; the card says less |

A is the recommendation: the note stays with the code it explains, and the hint stays one line on a phone.
At S, B keeps the one-line note on the bookplate as A does, so OBJ-40 never depends on the phone's hint line
being painted. Neither joins the baseline until the founder has seen both (pack 3, item 3.1; section 9).

### 4.2 The hint, and the reason to turn

**Who builds what.** The turn control's structure, its DOM order and its target are W1's (W1 4.4), built once.
Every word in and beside it is W4's: the hint, the control's description and the live sentences. W2 and W5 add no
turn control and change no string. The button's name stays `Turn it over` at every width.

**One element holds the reason.** At every width the hint sentence lives in one element with the baseline's
stacked markup (1743 to 1744): `<span class="s13 hint-t" id="turn-why" data-hint-t data-face="front"><span
data-h="front">…</span><span data-h="back" aria-hidden="true">…</span></span>`, and the turn control carries
`aria-describedby="turn-why"`. So the sentence a sighted person reads is the description a screen reader gives,
`setHint` (1859) swaps it at the edge-on crossing at every width, and there is no second, hidden sentence to
drift. The stacked span that is not showing is `aria-hidden`, so it is left out of the description.

| Slot | Face showing | String |
|---|---|---|
| 768 and wider, the hint line under the card (`.cp-hint`) | Front | `One square on the back is yours. Turn it over.` |
| | Back | `Turn it over again for the front.` (unchanged) |
| Under 768, W1's `.cp-why` line under the turn control | Front | `One square on the back is yours.` |
| | Back | `Turn it over again for the front.` |

It names the payoff, not the code. "Turn it over" matches the button's label, so it is true for a pointer, a
finger and a keyboard alike; under 768 the button itself says it, so the sentence does not repeat it. Neither
`Your code is on the back` nor `Tap the card` appears anywhere in the file, including `#turn-why`.

`hintText(face)` is one function for every pointer after W1. W4 gives it a second argument, `hintText(face,
wide)`, passed as true by the 768-and-wider markup and false by the phone's, and it returns the strings above.

**On a phone W4 adds no height.** The sentence is W1's `.cp-why` line under the control. W1's fit paints it
only where it costs nothing else (`.is-why` on `[data-cp-first]`) and otherwise clips it from the screen while
it stays the control's description. W4 changes the words and no rule: no size, no margin, no new line. At 13/18
the front sentence is about 200 px wide, so it stays on one line inside the 288 px stage of a 320 px screen, and
W1's measured cost of showing it (one 18 px line and its 8 px margin) is the same as with W1's own string. W4
never adds height to the phone's first screen, and `__gift.fit()` records do not change (OBJ-27).

**The marker is the colour of the side you would turn to.** Indigo, `#4f46e5`, while the front shows (the cover
is indigo); white, `#ffffff`, while the back shows (the front is white). Under 768 this is already W1's rule on
`.cp-turn .mk`, keyed on `aria-pressed`; keep it. At 768 and wider, `setHint` (1859) also writes `data-face` on
the hint's line (`.cp-hint`), one added line, and `.cp-hint[data-face="back"] .mk { background-color: #ffffff;
}` does the rest. No transition. The marker stays 10 px with radius 2 (538).

**Marker alignment (CR-09).** `.cp-hint { align-items: flex-start; }` and `.cp-hint .mk { margin-top: 4px; }`, so
the marker centres on the first 18 px line however the sentence wraps.

**Live sentences** in `turn()` (1891):

| When | String |
|---|---|
| To the back | `The back of the card is showing. It has your names, your square and your code. Copy code is the next button.` |
| To the back, `?names=0` | `The back of the card is showing. It has your square and your code. Copy code is the next button.` |
| To the front | `The front of the card is showing.` (unchanged) |

"The next button" is true because W1 puts the turn control before the card in the DOM at every width (W1 4.4),
so Copy code is the next stop. The sentence says nothing about above or below.

### 4.3 The seal, its bed and its seat

**What it is.** The venue's square: the shelf's square at seal size, the shape of the wordmark's full stop. It
carries no glyph. The ampersand lives on the card's monogram and nowhere else. Its size (64, 56, 40), its radius
(12, 12, 8), its inner square (inset 6, 6, 4; radius 6, 6, 4) and its place (centred on the flap's point) do not
change. What changes is what it is made of: a pressed thing, lit from the top left.

**The contract.** Everything under this heading down to "How the seal reads" is one unit, written to be lifted
whole. W2's opening lands the seal on this seat, so the contract has to exist before W2's baseline passes: it
lands as pass 0 (plan step 9), directly before W2 B1 (step 10), in the form pack 1 chose. W2's exploration files
(plan step 6) come before it, so they copy the CSS of this contract verbatim (`.seal`, `.seal-sh`,
`.seal-sh.is-rest`, `.seal-sh.is-up`, `.seal-face`, `.seal-face::before`, with `border-radius: var(--slr)` on
the layers) and its seat (`.seat-sq.sq-blind` with `data-seal-seat`); pack 1 items 1.2 and 1.3 are drawn from
those files. Whoever lands it builds it from here word for word.

`sealHTML(kind)` returns this, where kind is `w` (on the envelope), `k` (kept, on the card) or `f` (the flying
copy):

```html
<span class="seal is-{kind}" aria-hidden="true">
  <i class="seal-sh is-rest"></i><i class="seal-sh is-up"></i><i class="seal-face"></i>
</span>
```

| Layer | CSS |
|---|---|
| `.seal` | Position and size as today (361). No background and no shadow of its own: delete the background and shadow at 362 and 363, and all of 364 to 368 |
| `.seal-face` | `position: absolute; inset: 0; border-radius: var(--slr); background-color: #4f46e5; background-image: linear-gradient(135deg, #6366f1 0%, #4f46e5 42%, #4338ca 100%); box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.34), inset -1px -1px 0 rgba(17, 17, 17, 0.3);` |
| `.seal-face::before`, the die | `content: ""; position: absolute; inset: var(--sli); border-radius: var(--sir); background-color: rgba(67, 56, 202, 0.7); background-image: linear-gradient(135deg, rgba(17, 17, 17, 0.16), rgba(17, 17, 17, 0) 60%); box-shadow: inset 1px 1px 0 rgba(17, 17, 17, 0.34), inset 2px 2px 3px rgba(17, 17, 17, 0.18), inset -1px -1px 0 rgba(255, 255, 255, 0.22);` |
| `.seal-sh` | `position: absolute; inset: 0; border-radius: var(--slr); pointer-events: none;` |
| `.seal-sh.is-rest` | `box-shadow: 0 0 0 1px rgba(17, 17, 17, 0.07), 1px 2px 2px rgba(17, 17, 17, 0.22), 2px 4px 8px rgba(17, 17, 17, 0.1);` |
| `.seal-sh.is-up` | `box-shadow: 4px 8px 12px rgba(17, 17, 17, 0.12), 8px 16px 28px rgba(17, 17, 17, 0.14); opacity: 0;` |
| `.fly .seal .seal-sh.is-up`, `.fly .seal .seal-sh.is-rest` | `opacity: 1;` and `opacity: 0;`: the flying copy is in the air |

The rim is raised and catches light on its top and left. The die is pressed in, so its top and left walls are in
shadow and its bottom and right walls are lit. That reversal between rim and die is what makes it read as pressed
and not printed. The shadows fall down and to the right. The 1 px ring at 0.07 is the crease the press leaves in
the stock. The two shadow layers let the seal lift and press by cross-fading opacity, never by animating
`box-shadow` (R07). Write every rule for the layers against the class alone (`.seal-sh.is-rest`), never against a
parent, so it holds whether the layers are children of `.seal` or of W2's button.

The contract also carries these, and no more:

1. **Tokens.** `--ci` on `.obj` at the three sizes, and the `OBJ` table (4.0).
2. **The seat.** `<i class="seat-sq sq-blind" data-seal-seat aria-hidden="true"></i>` as the plate's first
   child (`frontHTML`, 1143), `position: absolute; top: var(--pp); right: var(--pp); width: var(--sl); height:
   var(--sl);`. `.f-from` gains `padding-right: calc(var(--sl) + 12px)` so a long venue name wraps before it. The
   blind recipe, `.sq-blind`: `border-radius: var(--slr); background-color: rgba(17, 17, 17, 0.02); box-shadow:
   inset 0 1px 0 rgba(17, 17, 17, 0.08), inset 1px 0 0 rgba(17, 17, 17, 0.06), inset 0 -1px 0 #ffffff, inset -1px
   0 0 #ffffff;`. It is the plate's own recipe (199) one step deeper, so it reads as part of the stationery: a
   place kept for a stamp. The seat is on every front, in every scene, in the form with the seat (the declined
   form is at the end of this section).
3. **The kept seal.** `objHTML` takes `sealKept`. Not given: no kept seal is drawn (every venue object). `false`:
   `sealHTML("k")` is drawn inside the seat and hidden (`.obj:not(.has-seal) .seat-sq .seal { opacity: 0; }`), the
   couple's sealed page. `true`: the same, and the `.obj` has `.has-seal`, the couple's opened page. Inside the
   seat the seal fills it: `.seat-sq .seal { left: 0; top: 0; margin: 0; width: 100%; height: 100%; }`, as `.fly
   .seal` does at 395. W2's opening adds `.has-seal` at the press and holds the kept seal at opacity 0 until its
   flying seal lands on it at full size.
4. **`__gift.sealSeat()`** (section 6).
5. **The mint's contact, two lines.** `playMint` animates `boxShadow` on the envelope's seal at 1471 and 1472
   through the three strings in `SH` (1432). With the layers those strings have nothing to style. Remove the
   `boxShadow` members from both keyframe lists, keep their `transform` members, and add, beside them:
   `A($(".seal-sh.is-up", w), [{ opacity: 1 }, { opacity: 0 }], { d: 80, delay: T.land, e: "travel" });` and
   `A($(".seal-sh.is-rest", w), [{ opacity: 0 }, { opacity: 1 }], { d: 140, delay: hit });`. The contract sets
   no fill mode on either line (ruling J36). These two lines are W3 4.3 rows 16 and 18; W3's mint table is the
   authority for the seal's shadow at contact.
   Delete `SH`. The times are the baseline's, so the contact beat does not move. W3 retimes these two lines with
   the rest of the mint; it does not rebuild them. `flight`'s `.amp` lookup (1523) now finds nothing and its
   `A()` call (1530) returns at 882; W3 deletes the line.
6. **No ampersand on any seal (ruling J4).** Pass 0 is the one remover. With the layered seal the `.amp` span
   leaves `sealHTML` and the `.seal .amp` rules go (365 to 367, inside the 364 to 368 deleted above). Also delete
   the `.su-seal .amp` rule (CSS 563) and the `<span class="amp">` in `startHTML` (1900), and nothing else of the
   stand-in: its element is W5b's to remove later. OBJ-02 turns green for every seal here; its last clause, the
   cover's emblem, follows in pass 1. W2 deletes no ampersand.

The contract does not touch the seal's halves, `.o-sealb`, the envelope's construction or any other animation.
Until W2 removes the halves, `sealHTML` keeps accepting `t` and `b` and appends `BRK` for them as today (1181),
and their clip paths (372, 373) cut the layered seal exactly as they cut the old one. W2 removes the halves and
puts the one whole seal in `.o-sealb`, beside `.ping`, in its own pass; `sealHTML` then knows `w`, `k` and `f`
only.

**How the seal reads at rest on the card.** An indigo square in the top right of white stock, the one place a
posted card carries a stamp. It balances the venue's name at the top left and the wordmark at the bottom right,
and it ends 96, 82 and 58 px down, above the monogram at every size (the monogram starts about 114 px lower at M
and 67 at S; OBJ-31 measures the clearance). The front's five lines do not move.

**How it relates to their square.** It is their square. Front: blind and empty, then filled by the venue's
indigo seal. Back: the same place, white, among the year's pressed squares. Indigo on white outside, white on
indigo inside: the piece's colour story, held in one square. Before the couple open the envelope, and on every
venue view, the seat is empty: the seal is on the envelope.

**Where it sat: the bed.** A blind impression the seal's own size and radius, at the flap's point. It is under
the seal while sealed and is what remains when the seal lifts. Two elements carry `.sq-blind`.
`.seal-bed.is-body` lies on the body at `left: 50%; top: var(--fd)`. `.seal-bed.is-flap` lies inside `.of-shape`
at `left: 50%; top: 100%`, so the flap's own clip cuts it to the point and it turns with the flap. Both are
`position: absolute`, `--sl` square, with margins of minus half `--sl`, and `pointer-events: none`. The beds are
part of the envelope and land with it in pass 1.

**Flat and outline forms.** Flat (`.obj.is-flat`): the seat and the beds are a hairline, `box-shadow: inset 0 0 0
1px rgba(17, 17, 17, 0.08)`, no fill. The flat seal is two flat fills, face `#4f46e5` and die `#4338ca`
(`background-image: none; box-shadow: none` on both), and `.seal-sh { display: none; }`. Outline, for W5's print
panel (`.seal.is-line`, on paper): the face has no fill and `box-shadow: inset 0 0 0 2px #4f46e5`; the die has no
fill and `box-shadow: inset 0 0 0 1px #4f46e5`; no shadow layers.

**If the founder declines the seat** (pack 1, item 1.2) there is one form: W2's (the seal presses back onto the
pocket and leaves with the envelope; no kept seal; `sealSeat()` returns null; after the opening settles no seal
is painted; at Start from the opened front there is no seal to carry, so the still's square fades in over 140,
and W3's flight from `[data-own-square]` applies only from the back, once pass 2 has landed it (ruling J26)). W4's 20 px marker form is withdrawn, and no spec draws a smaller square (ruling J6). Pack 1
shows the seat beside this one alternative, both drawn in W2's exploration files (`?seat=0`); this spec's
exploration file has no `?seat=0`. The cover's white square stays where it is and the cover does not change.
In that form pass 0 lands the contract without items 2 and 3: no `.seat-sq`, no `padding-right` on `.f-from`,
no `sealKept`, no `.has-seal`, no `sealHTML("k")` caller, and `__gift.sealSeat()` returns `null` in every
scene. Items 1, 5 and 6, the layered seal and `.sq-blind` (the beds use it in pass 1) land as written.

### 4.4 The envelope

One construction for every state: a side-seam envelope with a pointed flap, folded from one sheet, with a lined
flap and a lined throat. The outer parts, their class names, their boxes and their transform origins do not
change (`.o-liner`, `.ol-hinge`, `.ol-shape`, `.o-body`, `.ob-seams`, `.o-flap`, `.of-hinge`, `.of-shape`,
`.o-sealb`, `--fd`), so every animation W2 and W3 have written, and every role the gate resolves by
those selectors, keeps working. Only what is inside them changes. No hinge transform (385 to 386) is touched.

```html
<div class="o-liner" aria-hidden="true">
  <div class="ol-hinge"><div class="ol-paper"><div class="ol-shape">[linerSVG()]</div></div>
    <svg class="ol-edge"><path data-shape="liner-edge"/></svg></div>
  <i class="ol-back"></i>
</div>
<div class="o-body" aria-hidden="true">
  <i class="ob-seams"></i><i class="seal-bed is-body sq-blind"></i><i class="ob-thr is-l"></i><i class="ob-thr is-r"></i>
  [For, names, From, what, wordmark: today's classes and order, each a div]
</div>
<div class="o-flap" aria-hidden="true">
  <div class="of-bands"><i class="of-band is-l"></i><i class="of-band is-r"></i></div>
  <div class="of-hinge"><div class="of-shape"><i class="seal-bed is-flap sq-blind"></i><div class="of-print">[as today]</div></div>
    <svg class="of-edge"><path data-shape="flap-edge"/></svg></div>
</div>
<div class="o-sealb">[on the couple's sealed page, W2 4.5's wrappers: .os-x > button.seal-btn#open-seal[data-open] > .os-s >] sealHTML("w") <i class="ping" aria-hidden="true"></i></div>
```

The whole seal lives in `.o-sealb`, W2's layer and the baseline's name, beside the mint's `.ping` (377) and
above the flap, because it lifts off before the flap moves. There is one layer and no `.o-seal` (ruling J3): a
second layer would leave W2's `.env-open .o-sealb` and `.env-used .o-sealb` rules hiding only the ping, and a
seal would be painted on both dead ends. The layer carries `aria-hidden="true"` in every envelope except the
one that holds W2's button, where a hidden layer would put the button out of reach; that attribute is W2's to
write. Leave the layer where W2 put it. Pass 0 lands before W2's baseline passes, and until W2 B1 the seal stays
where the file has it.

**Corners.** All four are 2 px. Folded paper has crisp corners; the die-cut card inside keeps its 8. `.o-body`
has `border-radius: var(--er)`; the flap's top corners are rounded 2 px in its path. The pointed top corners over
rounded body corners (the notch in `review-r1/evidence/06`) are gone.

**The flap's geometry.** Replace both `clip-path: polygon(…)` triangles (318 and 345) with paths the fit
pipeline writes on the `.obj`: `.of-shape { clip-path: var(--flap); }` and `.ol-paper { clip-path:
var(--flap-in); }`. Each custom property holds the whole value, `path("…")`.

```js
/* the flap in its own box (ew by fd): 2 px top corners, a rounded point.
   up: the liner's side, hinge at the bottom, point at the top */
function flapPts(ew, fd, t) { var w = ew / 2, L = Math.hypot(w, fd); return { w: w, a: t * w / L, b: t * fd / L }; }
function flapPath(ew, fd, r, t, up) {
  var p = flapPts(ew, fd, t), Y = function (y) { return +(up ? fd - y : y).toFixed(2); };
  return "M0 " + Y(r) + " Q0 " + Y(0) + " " + r + " " + Y(0) + " H" + (ew - r) + " Q" + ew + " " + Y(0) + " " + ew + " " + Y(r) +
    " L" + (p.w + p.a).toFixed(2) + " " + Y(fd - p.b) + " Q" + p.w + " " + Y(fd) + " " + (p.w - p.a).toFixed(2) + " " + Y(fd - p.b) + " Z";
}
/* the same outline without its hinge edge, for the two edge hairlines */
function flapEdge(ew, fd, r, t, up) {
  var p = flapPts(ew, fd, t), Y = function (y) { return +(up ? fd - y : y).toFixed(2); };
  return "M0 " + Y(r) + " L" + (p.w - p.a).toFixed(2) + " " + Y(fd - p.b) + " Q" + p.w + " " + Y(fd) + " " +
    (p.w + p.a).toFixed(2) + " " + Y(fd - p.b) + " L" + ew + " " + Y(r);
}
/* ob.style.setProperty("--flap", 'path("' + flapPath(ew, fd, 2, tip, false) + '")');  "--flap-in" with up = true */
```

The tangent points are 8.5 px either side of the axis and 9.8 px above the point at XL (8.5 and 9.9 at M, 6.5 and
7.6 at S). The rounded point's lowest pixel is 4.9 px short of `--fd` at XL and M and 3.8 px at S; the seal covers
it when sealed. The edge hairlines (`.of-edge`, `.ol-edge`) become one `path` each, `d` from `flapEdge`, in an SVG
drawn at one unit per pixel with `overflow: visible`: `fill: none; stroke: rgba(17, 17, 17, 0.14); stroke-width:
1`. The straight `polyline` at 1194 would poke past a rounded point.

**The flap's paper.** `.of-shape`: `background-color: #ffffff; background-image: linear-gradient(158deg, #ffffff
0%, #ffffff 40%, #fafafa 100%);` (the gradient ran top to bottom). Its cast shadow follows the one light: the
left band (`.of-band.is-l`, 348 to 352) becomes `linear-gradient(180deg, rgba(17, 17, 17, 0.04), rgba(17, 17,
17, 0))` at 6 px high; the right band `linear-gradient(180deg, rgba(17, 17, 17, 0.14), rgba(17, 17, 17, 0.04)
55%, rgba(17, 17, 17, 0))` at 14 px (8 at S). Light from the top left throws the flap's shadow down and right, so
the right edge casts and the left barely does. The flat form keeps a single 1 px edge and no band, which also
removes the doubled grey strip in CR-11.

**The flap's inside.** `.ol-paper` is the stock: `position: absolute; inset: 0; clip-path: var(--flap-in);
background-color: #f4f4f5; background-image: linear-gradient(0deg, #f4f4f5, #fafafa);`. `.ol-shape` stays the
painted indigo liner, so the gate's `liner` role (`#card .ol-shape`) and W1's liner check keep resolving. It is
now set in from the two slanted edges by `--li`, so a border of stock shows round it, as a lined envelope has:
`position: absolute; left: var(--lx); right: var(--lx); top: var(--ly); bottom: 0; clip-path: polygon(0 100%,
100% 100%, 50% 0); background-color: #4f46e5; background-image: linear-gradient(0deg, #4f46e5, #4f46e5
45%, #6366f1);`, holding `linerSVG()` as today (its lit square now `#ffffff`). The pipeline sets `--lx = round(li * L
/ fd)` and `--ly = round(li * L / (ew / 2))` in px, with `L = hypot(ew / 2, fd)`: 8 and 9 at XL, 7 and 8 at M, 4
and 5 at S. For the taken-back dead end (`env-open`) the liner is plain: `#f4f4f5` to `#d4d4d8`, no squares, as
today.

**The body and its throat.** The panel that faces us is cut in a shallow V below the fold. The clip is on
`.o-body` itself, so the body stays one painted element with its own background, which is what the gate's
`env-body` role reads:

```css
.o-body { border-radius: var(--er); background-color: #fafafa; box-shadow: none;
  clip-path: polygon(0 0, 50% var(--thr), 100% 0, 100% 100%, 0 100%);
  background-image:
    linear-gradient(90deg, #ffffff 0, #ffffff var(--sm), rgba(255, 255, 255, 0) var(--sm), rgba(255, 255, 255, 0) calc(100% - var(--sm)), #ffffff calc(100% - var(--sm))),
    linear-gradient(158deg, #fafafa 0%, #f4f4f5 100%); }
.o-body::after { content: ""; position: absolute; inset: 0; border-radius: var(--er); pointer-events: none;
  box-shadow: inset 1px 1px 0 #ffffff, inset -1px 0 0 rgba(17, 17, 17, 0.08), inset 0 -2px 0 rgba(17, 17, 17, 0.07); }
```

Its position, size, padding and `z-index` (322) stay. Delete the S radius at 332 (`--er` covers it) and the
opened-state shadow rule at 330 (its mouth shade stood in for a throat that is now drawn). The outer shadow at
324 goes: a clip on the element would cut
it off, and on the ink ground it could not be seen anyway (the 56 px shadow in finding 29). The floor in 4.8 does
its work. The inset lines are the sheet's thickness. A clip-path makes no new box and moves nothing, so every
transform W2 and W3 give `.o-body` behaves as before.

Behind the body, `.ol-back` is the lined inside of the far panel: `position: absolute; left: 0; top: 100%; width:
100%; height: calc(var(--thr) + 4px); background-color: #4338ca; background-image:
linear-gradient(180deg, #4338ca, #4f46e5);` (grey, `#d4d4d8` to `#f4f4f5`, under `env-open`). It is a child of `.o-liner`, whose bottom
edge is the envelope's top, so it sits under the card and moves with the liner in every animation already
written. Sealed, the flap covers the throat. Open, the lining shows in the V and the card's top edge shows inside
it: the card's top is 23, 17 and 12 px down and the throat is 40, 34 and 22 deep, so a triangle of white stock
shows above the pocket's edge, 163 by 17 px at XL, 160 by 17 at M, 98 by 10 at S. Empty (the dead ends), the V
shows lining and nothing else. The throat's edge is two 1 px lines, `.ob-thr`, built like `.of-band`: `position:
absolute; top: 0; height: 1px; width: hypot(calc(var(--ew) / 2), var(--thr)); background-color: rgba(17, 17, 17,
0.14); pointer-events: none;`, the left one at `left: 0; transform-origin: 0 0; transform: rotate(atan2(var(--thr),
calc(var(--ew) / 2)));`, the right one at `right: 0; transform-origin: 100% 0;` with the angle negated.

**The throat must never show the ground.** W2 owns the timeline, and these are its rows as W2 4.7 numbers
them. Row 11 holds `.o-liner` opaque through the lay-back (560 from `LAYBACK` 1300, to 1860); row 12, the leave,
carries `.o-liner`, `.o-body` and `.o-flap` off from `LEAVE` 1280 to 2180, and holds `.o-body` and `.o-flap`
opaque for that time. Between 1860 and 2180 (320 ms) the liner is free to fall to its settled opacity of 0
while the pocket is still on screen. `.ol-back` (the throat) stays opaque for that span, so the ground never
shows through. W4 changes no row and no time in W2's table. Pass 1 lands after W2 and adds what keeps the
throat painted until 2180, and nothing else. `.ol-back` is a child of `.o-liner`, and a child is never more
opaque than its parent, so a hold on `.ol-back` alone cannot do it. The addition is therefore two holds and one
state rule, created in the same call as W2's rows (the call that handles the press), with W2's own constants:

1. `.o-liner`: opacity held at 1, 900 from `LEAVE`, `fill: "backwards"`. The same keyframes, duration, delay and
   fill as W2's hold on `.o-body` in row 12. It ends at 2180.
2. `.ol-hinge` (the part that goes edge-on): opacity held at 1, 560 from `LAYBACK`, `fill: "backwards"`, with
   `.env-out .ol-hinge { opacity: 0; }` added to the state rules so the hold has a settled value to fall to. So
   the flap's inside is still gone at 1860, as row 11 means it to be.

Row 12's travel already moves `.o-liner` with the body. W2's reduced opening gets the same treatment: the liner
fades when the body fades. If Start is pressed while the opening runs, the one design is ruling J1: W2's tail
ends the opening inside `opening.tailMaxMs` (360). The tail is W2's and W4 adds no animation to it. If the
tail as landed keeps the pocket painted for any frame with the ground in the V, the builder reports it to the
reviewer and does not edit the tail.
OBJ-38 checks the result at every sampled time, so the mechanism may differ from this paragraph if W2's code as
landed needs it to, as long as that row passes, no time in W2's table moves and no W2 assertion changes its
expected value.

**Seams.** Two vertical seams, `--sm` in from each side, drawn by one real element so the gate's `env-seams`
role (`#card .ob-seams`) keeps resolving and finds it painted while sealed:

```css
.ob-seams { position: absolute; inset: 0; opacity: 1; pointer-events: none; background-repeat: no-repeat;
  background-size: 1px 100%, 1px 100%;
  background-position: left var(--sm) top, right var(--sm) top;
  background-image: linear-gradient(rgba(17, 17, 17, 0.09), rgba(17, 17, 17, 0.09)), linear-gradient(rgba(17, 17, 17, 0.09), rgba(17, 17, 17, 0.09)); }
```

The strip outside each seam is one step lighter (the `#ffffff` bands in the body's gradient). The seams show in
every state, sealed and open, and they never cross the names, whose block is padded further in. Delete the seams
svg at 1186 and the rules at 326 to 329 that show it only when open: those seams met where the seal was and
would run through the names if they were honest in the sealed state.

**The bed on the body is the part the flap did not cover.** The seal straddles the flap's point, so the press
marks the flap above the two slanted edges and the body below them. `.seal-bed.is-body` carries `clip-path:
polygon(0 0, 7% 0, 50% 50%, 93% 0, 100% 0, 100% 100%, 0 100%)`: the flap's slope is 0.86 at every size, so its
point crosses the seal's top edge 43 percent of the seal's width either side of the axis. Sealed, the two beds
make one whole square under the seal. Opened, the body keeps a square with the flap's point missing from it,
which is where the point was.

**States.** Rules 381 to 389, with `env-broken` renamed to `env-used` wherever it stands.

| State | Flap | Seal | Beds | Liner and throat | Card |
|---|---|---|---|---|---|
| `env-sealed` | shut | on the point | under it | hidden; the flap covers the throat | inside |
| W2's opening and `?opened=1` | as W2 sets them | lifted whole, then kept on the card | showing | indigo with the year | rising, then out |
| `env-out` | every envelope part at opacity 0, as today | | | | out |
| `env-open` (taken back) | lying back, as today | none | `display: none` | plain grey | none |
| `env-used` (started elsewhere) | lying back | none | showing | indigo with the year | none |

`env: "used"` is the only value for the started dead end. There is no alias. Before pass 1 ends, search the file
for `broken` and for `is-lined`; neither may remain. The image label for the started dead end stays W1's, `An
opened envelope with nothing inside`: this spec changes no label.

All decorative envelope layers have `pointer-events: none` (`.o-liner` and everything in it, `.ob-seams`,
`.ob-thr`, the beds, `.of-bands`, `.of-edge`, `.ol-edge`, and `.o-sealb` as at 360). W2's button inside
`.o-sealb` takes its own pointer events by W2's rule, which this spec leaves alone. W1 fixes the dead tap zone;
do not bring it back.

### 4.5 Crisp at rest

Two rules: no 3D transform on a card that is not turning, and whole device pixels for every object box.

**3D only while turning. The switch is W3's class.** W3 sets `.is-turning` on the card's `.obj` before the first
3D frame of a turn and removes it when its path ends or is replaced (and only if the path that ends is still the
current one). W4 adds no class and no wrapper of its own: an earlier draft's `.is-3d` and `in3D()` raced W3's
replaced paths and are not built.

Change two declarations, so that the showing face lies on the z = 0 plane at 0 and at 180 degrees:

```css
.turn { position: absolute; inset: 0; transform-style: preserve-3d; transform: translateZ(calc(var(--te) / -2)); }   /* 174 */
.obj[data-face="back"] .turn { transform: translateZ(calc(var(--te) / -2)) rotateY(180deg); }                        /* 175 */
```

Add, directly after the reduced-motion rules at 192 to 194 (which stay as they are):

```css
.obj:not(.is-turning) .lift { perspective: none; }
.obj:not(.is-turning) .turn { transform: none; transform-style: flat; }
.obj:not(.is-turning) .face { transform: none; -webkit-backface-visibility: visible; backface-visibility: visible; }
.obj:not(.is-turning) .edge { display: none; }
.obj:not(.is-turning)[data-face="front"] .face-back,
.obj:not(.is-turning)[data-face="back"] .face-front { opacity: 0; pointer-events: none; }
```

They must come after 175 in the file: the second rule and 175 have the same specificity, and the later one wins.
The hidden face is hidden by `opacity: 0`, not `visibility` or `display`, so W3's reduced cross-fade still has
two faces to fade (its animations override the rule while they run, and its `.face.is-in` only sets `z-index`).

Why the `translateZ(te / -2)`: today the showing face sits `te / 2` towards the viewer under perspective, which
is the 1.0019 scale and the 352.66 px box. Pushing the whole card back by the same amount puts the showing face
on the z = 0 plane, so the first and last 3D frames are the flat frame to the pixel and the class can change
with no jump.

What W4 adds to W3's turn, and nothing else:

1. **A prefix.** Every keyframe W3 writes to `.turn` gains `"translateZ(" + (-te / 2) + "px) "` in front of its
   own transform, `te` read once in px from the card's computed `--te` (`parseFloat`). Angles, offsets, samples
   and durations are W3's and do not change.
2. **A snap.** Where W3 removes `.is-turning`, call `snapObjects(card.parentElement)` on the next line.
3. **One companion** for the contact shadow (4.8).

Every animation that writes `rotateY(` or `rotateX(` to `.turn` must run with `.is-turning` set, or it would
turn a flattened card. Search the file for those two strings as it stands after W3. If W3 sets the class only
inside `turn()` and another caller (the mint's press, at this baseline) rotates `.turn`, move W3's two class
lines (the add and the guarded remove) into the function that creates the path, so every caller gets them. Do
not change W3's guard. If no other caller rotates `.turn`, change nothing.

A frame held by `__gift.at(ms)` inside a turn keeps `.is-turning`, which is right. Under reduced motion the
class is never set, so the card is flat throughout.

**Whole pixels.**
- Every token is an integer. S `--eh` is 306 so the card sits at 8, 12 inside its envelope (was 8, 11.5).
- `snapObjects(root)`: for each `.obj` in the root, skip it if `getAnimations({ subtree: true })` on it or
  `getAnimations()` on any ancestor up to `#stage` has a running or paused entry; otherwise clear
  `style.translate`, read its rect, and set `translate` to the difference from the device grid: `dx =
  Math.round(left * dpr) / dpr - left`, and the same for `top + scrollY`. Write nothing when both are under
  0.01. It runs at the end of the fit pipeline, where a moment settles, where a turn ends (item 2), on resize
  and when the type is in. This is the 27.5 px left edge at 375 wide.
- Elastic sizes (4.6) are rounded before they are written.

### 4.6 The elastic card

A face never clips. When a reader's text spacing (WCAG 1.4.12: line height 1.5, letter spacing 0.12em, word
spacing 0.16em, paragraph spacing 2em) or a very long label needs room, the whole object grows on its own
proportion.

**Only sentences are paragraphs.** The gate's text-spacing stylesheet gives every `p` a bottom margin of 2em,
and WCAG's paragraph spacing is about paragraphs. Today every line on the object is a `p`: a monogram, a date and
a wordmark would each take 2em under the test, which no growth on a fixed proportion can absorb. So on the
object only real sentences stay `p`: the told sentence, the spare-key note, the sealed note and the venue's
type-it-in sentence. Every other line on the front, the cover, the envelope's body and the flap becomes a `div`
with the same classes, in the same order. Where a rule selects those lines by tag (`.plate > p`, `.o-body p`),
change the selector to the class or to `> *`; the reset at 71 no longer reaches them, so give none of them a
margin they did not have. `height` on `.gram` and on its step classes (`is-96`, `is-64`, `is-38`) becomes `min-height` with the same
value, so widened line height cannot clip the monogram. Reading order and every word are unchanged.

**`fitObject(ob)`**, one object, in this order. Every step compares before it writes, so a second run that
changes nothing makes no mutation.

1. **Reset.** Remove the inline `--cw`, `--ch`, `--ew`, `--eh`, `--fd`, `.is-grown` and `.is-tight`; k = 1.
2. **Width fits.** The monogram's step (4.7), the title's step (4.1: three lines, or a word wider than the
   measure; twice at most), the code's step (4.1).
3. **Grow if a face overflows.** A face overflows when `el.scrollHeight > el.clientHeight + 0.5` or
   `el.scrollWidth > el.clientWidth + 0.5` for `.plate`, `.cover` or `.o-body`. Try k = 1.04, 1.08, 1.12, 1.16,
   1.2, 1.24, 1.28 in order. For a step k, with the native row b from `OBJ`: `cw = round(b.cw * k)`, `ch =
   round(cw * b.ch / b.cw)`, `ew = cw + (b.ew - b.cw)`, `eh = ch + (b.eh - b.ch)`, `fd = round(b.fd * k)`. Write
   the five tokens inline on the `.obj`, add `.is-grown`, and redo step 2, since a wider measure wraps
   differently. Stop at the first step where no face overflows. A step is refused, and the search ends on the
   step before it (the cap), if with it applied the document has a horizontal scroll
   (`documentElement.scrollWidth > documentElement.clientWidth`) or the thing that shows (the envelope where one
   is on screen, otherwise the card) is wider than the content box of its stage: `[data-cp-stage]` on the
   couple's page, the object's parent elsewhere. The cap is found by trying, not by a formula, because some
   parents size themselves to the object.
4. **At the cap, or at 1.28, and still over.** Add `.is-tight`, which sets the told sentence, the note and the venue's
   sentence one ramp step down (13/18 to 12/16; 11/16 stays), and allow the title one more step. That is the
   end: the proportion is never changed. An earlier draft let the height alone grow to 1.48. That is not built:
   T9 gives the object one proportion, and 1.48 sits 0.02 from the band T3 forbids. The card is 1.41 within 0.02
   at every size and under text spacing, and the looser allowance below 768 is removed from the gate (ruling
   J19); OBJ-05 and OBJ-26 read that one figure. If a face still overflows here, OBJ-26 fails at that
   viewport, and the builder reports the measured heights to the reviewer and does not stretch the card.
5. **Shapes.** `--flap`, `--flap-in`, `--lx`, `--ly`, the two edge paths (4.4) and the field's pattern `width`
   and `height` (4.1), from the settled size.

What does not grow: type sizes, the seal, the seat, the white square, the content inset. The card gets more
paper, not bigger print. The seal stays on the flap's point because the point moves with `--fd`. The envelope
grows with its card by the same tokens, so the pocket stays 16, 12 and 8 px wider than the card on each side.
The proportion stays 1.41.

**`fitObjects(root)`** (1214) keeps its name and its call sites. It runs `fitObject` on each `.obj` in the root,
then `snapObjects(root)`, and returns true if any object's k changed.

**The page's fit is W1's, and it runs once.** The object's fit never competes with it:

- W1's `fitCouple(force)` tries candidate sizes and forms and measures the page with its `natural()`. W4 adds
  one call inside it: the last statement of its `setSize` helper becomes `fitObject(p.ob)`. Every candidate W1
  measures, and the size it falls back to when the page must scroll, is then the object as it will really be
  drawn. W1's own rule steps the size down or lets the page scroll, exactly as it would for any taller object.
  W4 changes nothing else in `fitCouple`, and nothing in what `__gift.fit()` returns. The `fitObjects(p.page)`
  call at its end stays and, by the compare-before-write rule, writes nothing.
- `refit()`: W4's one entry point for "an object's text changed size". If W1's `busy()` is true it queues
  itself once, the way W1's `requestFit()` queues (after the moment, or when the turn's animations finish).
  Otherwise, on a couple scene it calls `fitCouple(true)`; anywhere else, `fitObjects($("#app"))`. It does not
  use `requestFit()`, whose key check would skip a change that moves neither the viewport nor the width.
- One `ResizeObserver`, W1's. Where W1 re-attaches it in `paint()`, W4 also observes the faces' text blocks
  (`.plate > *`, `.cover > *`, `.cv-key > *`, `.o-body > *`), and its callback becomes a two-way switch: `refit()`
  if any entry's target is inside an `.obj`, otherwise W1's `requestFit()` as before. A user stylesheet changes
  those boxes, so the observer is what makes the bookmarklet test pass without a reload. The chain is finite: a
  fit that grows the object changes those boxes once more, the next run computes the same result and writes
  nothing, and an observer only reports a box whose size changed.
- `refit()` also runs when the type is in (`document.fonts.ready`). The resize handler (2098) is W1's: on a
  couple scene it already ends in W1's fit. On any other scene, where the width a card may grow into can change,
  it calls `fitObjects($("#app"))` if the branch it took did not repaint.

**Default spacing never grows the card.** With "Orla & Conor", "Clodagh & Marcus", "Áine & Stephen",
"Siobhán-Áine & Maximilian", "Aoife", nothing typed and `?names=0`, k is 1 at every size and viewport, so
`__gift.fit()` records at W1's viewports are the same before and after this workstream (OBJ-27).

**What the test is expected to cost.** With only sentences as `p`, the front and the envelope's body need no
growth. The cover in version A needs about 479 px at M (k about 1.16, which a 358 px phone stage allows the card),
about 292 at S (k 1.04 to 1.08), and between 520 and 635 at XL depending on whether the title wraps (k 1.12 to
1.2, since a wider card also unwraps lines). These are estimates from character counts, made without a browser,
and the XL figure is the least certain. The builder measures all three on the first run of pass 1 and again
after pass 2, and records the real k per size in the notes; the gate's rows state outcomes, not these numbers.

### 4.7 The monogram

**Forms.** `gramHTML(names, off)` (1132):

| Input | Monogram |
|---|---|
| Names off, or nothing typed | The lone indigo ampersand (`.gram.is-empty`), as today |
| One name, for example `Aoife` | The initial alone: `.gram.is-one` with one `.ini`. No ampersand |
| Two or more | First initial, indigo ampersand, last initial, as today |
| A guarded pair | The lone indigo ampersand |

`Orla &` while the venue is still typing is one name, so the card shows `O` until the second name has a letter;
the ampersand and the second initial then arrive together with today's 140 settle. The guard list is a constant,
compared after upper-casing and stripping marks: `var GRAM_GUARD = ["S&M", "B&D", "T&A"];`. The names line under
the monogram always shows what was typed.

**Optical repairs, measured, not guessed.** Set `letter-spacing: 0` on `.gram .ini` and `.gram .amp`, remove the
`margin` on `.amp` (212) and the `margin-left` on `.gram` (210, which resolves against the wrong font size), and
set the three margins from the glyphs' own ink:

```js
var MET = {}, mctx = document.createElement("canvas").getContext("2d");
function ink(ch, el) {               /* l, r: the glyph's side bearings in px, at the element's own size */
  var cs = getComputedStyle(el), font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
  var k = ch + "|" + font; if (MET[k]) return MET[k];
  mctx.font = font; var m = mctx.measureText(ch);
  return (MET[k] = { l: -m.actualBoundingBoxLeft, r: m.width - m.actualBoundingBoxRight });
}
```

The font string is built from three longhands because the computed `font` shorthand is empty in some engines.

- **Hang.** `gram.style.marginLeft = -(first.l + over) + "px"`, where `over` is 0.008em of the initial's size for
  round letters (base letter C, G, O, Q or S after stripping marks) and 0 otherwise. A round letter then sits
  about 1 px outside the column at 128 px, as it should, and inside the 1.5 px the gate allows (OBJ-08); a
  straight stem sits on the column. For the lone ampersand use its own bearing and no overshoot.
- **Kerning.** With `g1 = 0.05em` and `g2 = 0.04em` of the initial's size: `amp.style.marginLeft = (g1 - first.r
  - amp.l) + "px"` and `amp.style.marginRight = (g2 - amp.r - last.l) + "px"`. The ink gaps are then 6.4 and 5.1
  px at 128 (today 5.0 and 9.67): a little tighter on the open side of the ampersand, where the eye wants it.
- Sizes are read from the computed style after the step-down class is set, so this runs after the existing ramp
  step (`is-96`, `is-64`, `is-38`) and again if that class changes. The step-down test must include the new
  margins.
- The measurement needs the real type. `MET` is emptied and `refit()` runs when `document.fonts.ready` resolves;
  `window.__gift.ready` resolves after that run.

**The venue's greeting (CN-10), a proposal only.** Today the line above the venue's name, "With warm wishes
from", is set as a mono capital label (`.f-k`, 202). The review asks for it in Geist. The front is a face the
founder asked to keep, so this is shown, not assumed: `?greet=sans` in the exploration file sets `.fk-l` in Geist
400, 13/18, sentence case, tracking 0, `rgba(17, 17, 17, 0.62)`, with the S short form (`.fk-s`) unchanged. It
joins the baseline in pass 2 only if the founder says so (pack 3, item 3.5; section 9). If it does, the front's
line boxes change by 2 px at XL and M and KEEP-02's expected rect for that line is updated in the same pass, by
W0's procedure.

### 4.8 Light

One light, high and to the left. Still. Lock colours at an alpha only; no filter; nothing that moves across a
face.

| Layer | Element | CSS |
|---|---|---|
| The wall | `.obj-light` (161) | Its box as today; `background-image: radial-gradient(closest-side at 44% 42%, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.03) 78%, rgba(255, 255, 255, 0));` |
| A room | `.obj-room`, new, one per thing that can stand on the floor | `position: absolute; height: 0; pointer-events: none;` and a place, below |
| The floor | `.obj-floor`, in a room | `position: absolute; left: -30%; right: -30%; top: -30px; height: 60px;` (at S: `top: -20px; height: 40px`); `background-image: radial-gradient(closest-side, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.05) 60%, rgba(255, 255, 255, 0));` |
| The contact shadow | `.obj-contact`, in a room | `position: absolute; left: 3%; right: 3%; top: -3px; height: 12px;` (8 at S); `background-image: radial-gradient(closest-side, rgba(15, 15, 16, 0.85), rgba(15, 15, 16, 0.4) 60%, rgba(15, 15, 16, 0));` |
| The indigo bounce | `.obj-glow` (162 to 163) | As today, but never under a sealed envelope, below |

**Two rooms, because two things stand on the floor.** `objHTML` writes, after `.obj-light` and before
`.obj-glow`, each `aria-hidden` and each holding one `.obj-floor` and one `.obj-contact`. No layer carries an
attribute for the gate: the gate's role `light` finds the rooms and their layers by class (section 7.1):

| Room | Written when | Place | Shown when |
|---|---|---|---|
| `.obj-room.is-env` | The object has an envelope | The envelope's foot: `left: 0; right: 0; top: 100%` | The envelope is on screen: hidden by `.env-out .obj-room.is-env { opacity: 0; }` |
| `.obj-room.is-card` | The object has a card (not `noCard`) | The card's foot. With an envelope: `left: calc((var(--ew) - var(--cw)) / 2); right: calc((var(--ew) - var(--cw)) / 2); top: calc(100% - ((var(--eh) - var(--ch)) / 2 - var(--th)))`. Without: `left: 0; right: 0; top: 100%` | The card stands free: hidden by `.has-env:not(.env-out) .obj-room.is-card { opacity: 0; }` |

An earlier draft hung one floor at the object box's foot. With the card out of its envelope the box is still the
envelope's, so that shadow sat 19, 14 and 10 px below the card's own foot.

A room's upper half is behind the object, so what shows is a lit patch that starts at the foot and fades over 30
px; the contact shadow darkens that patch in a thin line under the foot. A shadow can only be seen on a lit
floor, which is why today's shadows cannot. With these values the wall 24 px left of the card at mid height is
about `#242424`, the same distance to the right about `#181818` to `#1f1f1f`, the floor just under the foot about
`#2e2e2e` and the contact line about `#141415`. The light is brighter on the left because that is where it comes
from. These greys are estimates made without a browser. On the first run the builder samples the four pixels at
1440 by 900, tunes the alphas so that left is lighter than right by at least 4 levels, the floor under the foot
is lighter than the wall beside it, and nothing beside the card is brighter than `#2e2e2e`, and records the
sampled values as the row's expected values (OBJ-33).

**No indigo under a sealed white envelope.** `.obj.env-sealed .obj-glow { display: none; }`. The bounce is the
cover's indigo meeting the floor, and a sealed envelope shows no indigo at its foot. The mint's call that
animates the glow (1477, W3's to retime) then acts on a layer that is not drawn; leave the call alone. On the
couple's page the glow is already W2's (0 while sealed, raised when the liner shows), and W2 flips the object to
`env-out` at the press, so this rule and W2's agree.

**The rooms in W2's opening.** Pass 1 lands after W2 and adds three things to it, and changes none of W2's rows:

1. The sealed pose. W2 holds the sealed envelope at `translateY(var(--o0, 0px))`. Add `.obj-room.is-env` to
   that rule's list, so the room is at the envelope's foot.
2. At the press, in `playOpen()`: `A(envRoom, [{ opacity: 1, transform: at(p.o0) }, { opacity: 0, transform:
   at(p.o0) }], { d: 140, fill: "backwards" })`, with W2's own `at()` and plan `p`. The envelope's contact
   shadow leaves as the envelope starts to move; it does not follow it down.
3. As the card arrives: `A(cardRoom, [{ opacity: 0 }, { opacity: 1 }], { d: 560, delay: RISE, fill: "both" })`,
   with W2's `RISE` (1120), the delay of the row that brings the card to its place (W2 4.7 row 9). In W2's
   reduced opening the card's room takes the keyframes and timing W2 gives `.obj-glow` there.

Both are created in the call that handles the press, with W2's rows. The envelope's room ends at 140 and the
card's at 1680; nothing of W4's runs after W2's 2400.

**The turn.** One companion, built like the row W3 writes for `.obj-glow`: the same sampler, duration and
offset, target `.obj-room.is-card .obj-contact`, value `{ transform: "scaleX(" + (1 - 0.9 * k) + ")", opacity: 1
- 0.5 * k }` for W3's own k. It goes through W3's helper, `sampled(name, el, d, delay, fn, o)`, with the name
W3 passes for `.obj-glow` on that turn (`turn` or `turn-back`); W4 adds no name to the closed list of sampled
paths (ruling J2). The contact shadow narrows with the card and comes back; the floor's lit patch does
not move. The review's ruling stands: no highlight moves with the turn. If the reviewer reads the ruling as
covering this shadow, delete the companion; nothing else depends on it.

**One direction for every bevel.** Top and left edges catch light, bottom and right edges are in shade, and
shadows fall down and to the right. That is already true of the plate (199) and the front's gradient (178). It
becomes true of the seal (4.3), the flap's shadow (4.4), the cover (4.1) and the edge under the cover: delete
183 and let `.rest-edge` stay `#4338ca` under the cover's own dark bottom line. An edge that faces the floor is
in shade; 1.26 to 1 against the cover's `#4f46e5` is what shows its thickness.

No layer loops, pulses or sweeps. Reduced motion shows the same still light.

### 4.9 The caption

`.co` gets `.is-env` when it holds the envelope (the mint scenes). `.co.is-env .obj-cap { width: 384px; }` at
the wide desk and 320 px in the two narrower rules (700, 736), so the caption starts at the envelope's left
edge, not 16 px inside it (CR-10). If W1's sweep has already landed this rule, keep W1's and check the three
widths.

### 4.10 The slot for a cost sentence

**In the baseline: a slot, and no sentence.** Wherever the couple's page renders the length line, `It runs 18
months from the day you start it.` (1750 at this baseline; W1 may have moved it), an empty `<span data-cost
hidden></span>` follows that sentence inside the same element. It is hidden and empty, so it has no box: it
adds no height at any width, and none to the phone's first screen. If it is ever filled, the sentence continues
the same paragraph: at most one more 18 px line at 768 and wider, and one or two more lines on a phone, in a
paragraph that already sits below the first screen there. The cover, the front, the envelope and the printed
card carry no cost sentence and no length line.

**In the exploration file only: two candidates for the founder to read.** Each carries `data-proposal`, and each
is shown at 390 by 664 and at 1440 by 900:

| Query | String |
|---|---|
| `?cost=1` | `Glenmara House has looked after it. There is nothing for you to pay.` |
| `?cost=2` | `It is a gift from Glenmara House, with nothing to pay.` |

Neither joins the baseline in this workstream. The founder's ruling of 3 December is that no cost sentence is
shown, and T2 bans the price words a sentence like these would need or sit beside; showing one needs a new
ruling from the founder and an amendment to T2, which only the reviewer writes. This spec asks for neither. It
only makes sure the question can be answered by looking (pack 3, item 3.7: to read, not to pick). Because
neither is in the build, neither has an entry in `gate/proposals.json`, which never holds a cost candidate.

**What happens after the 18 months** has no wording anywhere in this plan and no owner. W4 designs none. It is
put to the founder as a question, with no candidate, beside item 3.7 (section 9).

### 4.11 Flat and outline forms (T9)

`.obj.is-flat` must still be the same object with no gradient, no shadow and no light:

| Part | Flat |
|---|---|
| Front | `#ffffff`; plate, seat and beds as 1 px hairlines |
| Cover | `#4f46e5`, no gradient; pressed squares `#4338ca` with no walls; white square `#ffffff` with no drop; bookplate `#4338ca` with a 1 px `rgba(255, 255, 255, 0.36)` hairline |
| Envelope | Paper `#fafafa`, side strips `#ffffff`, seams and edges 1 px `rgba(17, 17, 17, 0.14)`, liner `#4f46e5`, throat `#4338ca`, no bands |
| Seal | Face `#4f46e5`, die `#4338ca`, no shadow layers |
| Light, rooms, glow | None (`objHTML` already omits the light for a flat object; it omits the rooms the same way) |

`?flat=1` (section 6) renders the current scene's object flat so these can be checked without the email or the
print scene. The email and print layouts are W5's. For W5's print panel, which draws on paper: the front
inherits the seat as a hairline; the seal has the outline form in 4.3 (`.seal.is-line`); and the cover has an
outline form, `.obj.is-line .face-back`, with no fill, a 1 px `#4f46e5` edge, pressed squares as 1 px `#4f46e5`
outlines at 0.5 alpha with no floor, the own square as a 2 px `#4f46e5` outline, and all cover text in `#111111`.
W5b decides whether its panel uses the cover's outline. For the seal there is one outline drawing: W5b's panel A
draws `sealHTML("w")` with the class `is-line` added, inside its `<i data-print-seal>`, and builds no second one
by hand.

### 4.12 Reduced motion, keyboard, screen reader

- **Reduced motion.** `.is-turning` is never set, so the card is flat throughout. The faces exchange by W3's
  220 cross-fade. The kept seal, the light and the rooms are simply present. The fit, the growth and the snap
  are layout, not motion, and none of them is animated or given a transition.
- **Keyboard.** Nothing new to reach on the front. On the back, Copy code is the only control on the card.
  Focus stays on the turn control after a turn.
- **Screen reader.** The seal, the seat, the beds, the field, the white square and the rooms are `aria-hidden`.
  The told sentence carries the meaning in words. The object's own labels are unchanged. Changing lines from
  `p` to `div` (4.6) removes no text and changes no order.

## 5. Build notes for Opus 5.5

### 5.1 Passes, in this order

The order is PLAN.md section 5, and it wins over anything here. This workstream's passes are plan step 8 (pass
X), step 9 (pass 0), step 13 (pass 1) and step 14 (pass 2 and its fix pass).

| Pass | Where | What | When |
|---|---|---|---|
| X, exploration | `gift/explore/w4-cover.html`, a new self-contained file. It copies the object's CSS and the functions it needs, and addresses the type at `../../fonts/`. It never imports from, links to or edits the baseline | Section 5.2 | Plan step 8, after W5a's passes (step 7). It needs only W0 and W1 and touches no shared file. It is followed by pack 3, which is answered before step 14 |
| 0, the contract | `gift/gift-h.html`, one pass | The contract in 4.3 and nothing else: `--ci` and `OBJ`; the layered seal and `sealHTML` kinds; the seat; `sealKept` and `.has-seal`; `__gift.sealSeat()`; the mint's two contact lines; and the ampersand off every seal: delete `.seal .amp`, `.su-seal .amp` (CSS 563) and the span in `startHTML` (1900). OBJ-02 turns green for the seal here | Plan step 9: after the founder has answered pack 1 (item 1.2: the seat changes a face the founder asked to keep), and directly before W2's baseline passes (step 10). Pass 0 is its own pass, with its own builder and its own review. It lands in the form pack 1 chose: if the founder declines the seat, the declined form in 4.3 (no seat, no kept seal, and `sealSeat()` returns null) |
| 1, baseline | `gift/gift-h.html` | In this order: 4.5 crisp; 4.4 envelope with the beds, and the two holds that keep the throat painted in W2's opening; 4.8 light with the rooms; 4.7 monogram; 4.6 elastic and the change from `p` to `div`; 4.9 caption; the marker's alignment and colour in 4.2; 4.11 flat and outline forms. The cover keeps today's layout for this pass with two interim changes: `.cv-brk` and the `::after "&"` on `.cv-imp` are removed, leaving the blind square alone, so OBJ-02 is whole; and every cover line that is not a sentence becomes a `div`. The stand-in's ampersand is already gone (pass 0) | Plan step 13: after W3's passes (step 11) and panel one (step 12) |
| 2, baseline | `gift/gift-h.html` | The cover the founder picked (4.1), with W1's two stopgap rules deleted; the hint and live strings (4.2); the code written at the first turn; the cost slot (4.10); the greeting in sans only if the founder said so (4.7) | Plan step 14: after pass 1, and after the founder has answered pack 3 |
| Fix | `gift/gift-h.html` | Whatever the reviewer's findings on pass 2 need. A returned pass gets at most two fix passes (PLAN.md section 10) | Plan step 14, after the review of pass 2. W5b's passes (step 15) follow it |

**The pass contract (PLAN.md section 6).** Each pass is one reviewable change. The builder commits nothing,
pushes nothing and opens no pull request; the reviewer commits the pass as one commit once the gate is green.
The builder never edits `GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
`gift/audit-h/elevate.config.json`: it lists in its report the stills, moments, states and sizes the
presentation needs, and the reviewer applies them. A builder of this workstream may change `gift/gift-h.html`
(passes 0, 1, 2 and the fix), `gift/explore/w4-cover.html` (pass X), its own rows in `gift/gate/` by W0's
procedure (W0 4.11), and this workstream's own section of `gift/gift-h.notes.md`. Red-first proof uses
`--rev=<the commit the pass started from>`.

**Stages (ruling J7).** Pass 0 is reviewed with `node gift/check-gift.mjs --stage=W4-0`, pass 1 with
`--stage=W4-1`, pass 2 and its fix with `--stage=W4-2`. The exploration file is run with W0's command for a
file under `gift/explore/` (W0 4.9); it holds no baseline rows.

Run `gift/check-gift.mjs` after each item of pass 1. The crisp change touches every later screenshot, so it goes
first. Each pass ends with every row this spec names for it green, no row that passed before it red, and this
workstream's section of the notes updated (`gift/gift-h.notes.md`: the sizes table, the tokens, the state names,
what was measured).

### 5.2 What the exploration page shows

One static page per query, no motion beyond the existing turn. It obeys every Ink rule, so the audit can run on
it. Every string that awaits the founder carries `data-proposal="<id>"` with the ids in 7.1. This file feeds
pack 3. Pack 1's frames of the seat, of the form with no seat (`?seat=0`) and of the seal's pressed face come
from W2's exploration files, which copy the contract in 4.3; this file has no `?seat=0`.

| Query | Shows |
|---|---|
| `?cover=a`, `?cover=b` | The cover at XL and M with "Orla & Conor", with `?names=0`, with "Siobhán-Áine & Maximilian", and flat; the hint line for the showing face. Also the S cover with its one-line note (4.1), with the same three name sets, and the measured `k` of each printed beside it |
| default | The front with the seat empty and with the kept seal, at XL, M and S. If pack 1 has already declined the seat, the front as it is today |
| `?greet=sans` | The front with the venue's greeting in Geist beside today's, at XL and M |
| `?cost=1`, `?cost=2` | The couple's page with each candidate sentence after the length line, at 390 by 664 and 1440 by 900 |
| `?flat=1` | Front, cover, envelope and seal in the flat form |
| `?mint=0`, `?mint=1` | A sealed envelope on the venue's ground with today's indigo glow at its foot, and without it |

### 5.3 Traps

1. **The mirror comes from shared tokens.** Seat and white square both use `--ci`, `--sl`, `--slr`. Do not type
   their coordinates as numbers in CSS. If the plate's inset or padding ever changes, `--ci` must change with it.
2. **The field is one pattern.** Never draw 80 rects on the cover, never read `YEAR`, the shelf or a plan's index
   in `backHTML`, never place the white square by anything but `ci`. The pattern's id comes from `uid++`; two
   covers on one page with the same id would make the second one blank in some engines.
3. **No `viewBox` on the field or on the edge SVGs.** They are drawn at one unit per pixel, so the edge paths
   match the clip paths exactly. When a card grows, change the pattern's `width` and `height` as 4.1 says; a
   field left at the native pitch on a grown card shows 4 by 6 whole squares, which is 24.
4. **Clip `.o-body` itself, and take its outer shadow off.** Do not add a paper child to carry the clip: the
   gate reads the body's own ground, and W2 and W3 animate the body. A clip-path does not clip the envelope's
   words, which sit below the throat.
5. **`.ol-back` goes inside `.o-liner`, and the liner must outlast the body.** Outside the liner, the throat's
   lining would stay behind when the liner moves, and the dead ends would show indigo where grey is meant. Inside
   it, W2 4.7 row 11 holds `.o-liner` opaque only until 1860, and row 12 carries `.o-liner`, `.o-body` and
   `.o-flap` off from 1280 to 2180: for 320 ms the liner is free while the pocket is still on screen. Keep the
   throat opaque for that span with the two holds in 4.4. W4 changes no time in W2's table. The tell is OBJ-38:
   a frame around 2000 ms with ink showing in the V.
6. **`.is-turning` is W3's.** Do not add a second class for 3D, do not wrap W3's animations, and do not change
   the guard on its removal. Never set it under reduced motion. If a card turns flat, as a face that squashes and
   mirrors with no depth, an animation is rotating `.turn` without the class: find the caller (4.5).
7. **The flat-at-rest rules go after 175 and after 194.** Before them, the back-face rule at 175 wins on source
   order and the settled cover is drawn through a 3D matrix again.
8. **Hide the back face with opacity, not visibility or display.** W3's reduced turn fades both faces, and
   `inert` plus `aria-hidden` already keep the hidden face out of reach.
9. **The `translateZ` prefix is in pixels in keyframes.** Web Animations will not interpolate a `calc()` with a
   custom property against a number reliably. Read `--te` with `getComputedStyle` and write `"translateZ(-3px)
   rotateY(76deg)"`.
10. **Solid white text only on the cover.** No `rgba(255, 255, 255, …)` on text, no `opacity` on a text parent.
    The audit treats alpha text as dimmed text.
11. **Radii come from the ladder.** 2, 4, 6, 8 and 12 are used here. The pressed squares use the seal's own
    radius. The SVG arcs are drawn half a pixel inside it so a 1 px stroke lands on whole pixels; that is a
    stroke's centre line, not a new radius.
12. **Never animate `box-shadow`, and never transition it or anything else.** The seal's two shadow layers exist
    so that a press cross-fades them by opacity. No rule in this spec has a `transition`.
13. **No scrim under text.** The cover's light is capped at white 0.1 where text sits, and the field's light wall
    at 0.14. If a line fails OBJ-35, lower the light; do not add a panel.
14. **Tokens are integers and the fit is finite.** Round before writing. The growth loop has at most seven
    steps. Compare before every write: a fit that would write the value already there writes nothing.
15. **Refit when the type arrives.** Before `document.fonts.ready` the canvas measures a fallback face, so the
    monogram's margins are wrong. `__gift.ready` must resolve only after the refit.
16. **`--flap` holds the whole value.** `style.setProperty("--flap", 'path("M0 2 Q…Z")')`, quoted path inside
    `path()`. `clip-path: path(var(--d))` with a bare string does not parse.
17. **Code custody, both sides.** The venue side is unchanged: no code in the DOM before the press. The couple's
    side is now stricter: no code in any text node or attribute before the first turn, and no filler in its
    place. Never put the code or the names in a URL, an id or an image address.
18. **The Copy control's hit area sits above the code.** `z-index: 2` on the button; the code line stays
    selectable below it.
19. **Mono is never a sentence.** The label and the code are mono. The note, the told sentence and every hint
    are sans.
20. **Only sentences are `p`, and a `div` gets no new margin.** After the change, compare every face's rects at
    default spacing with the rects before it: none may move (OBJ-31, OBJ-27).
21. **Keep W2's and W3's targets.** Do not rename or re-parent `.o-liner`, `.ol-hinge`, `.ol-shape`, `.o-flap`,
    `.of-hinge`, `.of-shape`, `.o-body`, `.ob-seams`, `.o-sealb`, `.seal`, `.turn`, `.lift`,
    `.rest-edge`, `.obj-light`, `.obj-glow`. If one of their animations reads a class this spec deletes (`.amp`
    in a seal), delete that call; do not keep the class alive.
22. **Snap only at rest.** `snapObjects` must not write `translate` while anything on or above the object is
    animating, or the object will jump a fraction of a pixel mid-move.
23. **W4 never adds height to the phone's first screen and never changes what `__gift.fit()` returns.** The
    object's own record is `__gift.objFit()`.
24. **Banned words apply to every new string**, including the live sentences and the exploration page. T2's
    price words are why no cost sentence is in the baseline.
25. **The printed card still fits one page.** The front gains a hairline square and nothing else. Flat objects
    in the print and email scenes keep their native size: `fitObject` skips growth for `.is-flat` and only steps
    type.

### 5.4 If the file you find differs from this spec

W1, W3 pass 0 and W5a will have changed the file before pass 0, and W2 and W3 before pass 1. Their specs win on
layout, the opening and motion. On names, the rulings in PLAN.md section 8 and then the plan's glossary win over
every spec, this one included: where they give a part another name than this spec uses, use that name, apply
this spec's values, and say so in the notes. Ruling J3 fixes the seal's names: the layer is `.o-sealb`, the
raised shadow is `.seal-sh.is-up` and the resting one `.seal-sh.is-rest`; an earlier draft of W2 wrote
`.is-lift` and one of W3 wrote `.sh-air` and `.sh-rest`, and none of those is built. Where another
workstream has already built something this spec describes, keep what is there and apply this spec's values to
it. Where one of them contradicts this spec on the object's look, stop and record the conflict in the notes for
the reviewer to rule on. Do not pick silently.

## 6. API

| Name | Kind | Meaning |
|---|---|---|
| `?flat=1` | Query, baseline | Renders the current scene's object with `.is-flat`, for stills. Changes nothing else |
| `?cover=a`, `?cover=b`, `?greet=sans`, `?cost=1`, `?cost=2`, `?mint=0`, `?mint=1` | Query, `gift/explore/w4-cover.html` only | Section 5.2. None exists in the baseline. `?seat=0` is W2's, in its exploration files (ruling J6) |
| `window.__gift.ready` | Promise | Resolves when the type is in and the fit has run on the painted scene. Every gate waits on it |
| `window.__gift.objFit()` | Function | Runs the object's fit now (through `fitCouple(true)` on a couple scene, so the page's fit follows). Returns one record per object: `{ size, k, cw, ch, ew, eh, grown, tight, title, code, squares }`, sizes in px, `title` and `code` the font sizes in use, `squares` the count of whole squares on the cover (15) or null |
| `window.__gift.sealSeat()` | Function | Where the kept seal rests on the couple's card: `{ x, y, width, height, inCard: { x, y } }`, the first four in viewport px for the page as it is now, `inCard` the seat's offset from the card face's top left, which no transform changes. `null` when the scene has no couple's card. W2 lands the seal on it and W3 lifts from it. If the founder declined the seat it returns `null` in every scene; at Start from the opened front there is then no seal to carry and the still's square fades in over 140, and W3's flight from `[data-own-square]` applies only from the back, once pass 2 has landed it (rulings J6, J26). Lands in pass 0 |
| `window.__gift.fit()` | Function, W1's | Unchanged. W4 neither renames it nor adds to its record |
| `objHTML({ sealKept })` | Option | Not given: no kept seal. `false`: drawn in the seat and hidden. `true`: drawn, and the `.obj` has `.has-seal` |
| `objHTML({ env: "used" })` | Option | The opened, lined, empty envelope with the seal's bed. One value, no alias |
| `sealHTML("w" \| "k" \| "f")` | Function | Envelope seal, kept seal, flying copy. `"t"` and `"b"` are accepted only until W2 removes the halves |
| `OBJ`, `flapPath`, `flapEdge`, `fitObject`, `refit`, `snapObjects`, `ink`, `GRAM_GUARD` | Internals | As defined in 4.0, 4.4, 4.5, 4.6, 4.7 |
| `[data-seal-seat]` | Hook | The blind seat on the front |
| `[data-own-square]` | Hook | The white square on the cover. The gate's roles `mark` and `their-square` point at it; it carries no attribute for the gate |
| `[data-cover-field]` | Hook | The cover's field SVG |
| `[data-told]`, `[data-key]`, `[data-code]` | Hooks | The told sentence; the bookplate; the span the code is written into |
| `[data-cost]` | Hook | The empty slot for a cost sentence, on the couple's page |
| `[data-shape="flap-edge"]`, `[data-shape="liner-edge"]` | Hooks | The two edge paths the fit writes |
| `#turn-why` | Hook, W1's | The hint's sentence pair and the turn control's description. W4 writes its text |
| `.has-seal` | Class on `.obj` | The kept seal is in the seat |
| `.is-grown`, `.is-tight` | Class on `.obj` | The elastic rule has grown the object; its sentences are one ramp step down |
| `.is-one` | Class on `.gram` | One initial alone |
| `.is-env` | Class on `.co` | The column holds an envelope |
| `.seal.is-line`, `.obj.is-line` | Class | The outline forms for print |
| `.obj-room.is-env`, `.obj-room.is-card`, `.obj-floor`, `.obj-contact` | Elements | The floor under the envelope and under the card |
| `.seal-face`, `.seal-sh.is-rest`, `.seal-sh.is-up`, `.seat-sq`, `.sq-blind`, `.seal-bed.is-body`, `.seal-bed.is-flap` | Elements | The seal's layers, the seat and the beds |
| `--ci`, `--fp`, `--er`, `--thr`, `--sm`, `--li`, `--lx`, `--ly`, `--flap`, `--flap-in` | Tokens on `.obj` | 4.0 and 4.4 |

Removed by this workstream: `.seal .amp`, `.su-seal .amp`, the `.amp` span in `startHTML` and `SH` (pass 0);
`.cv-brk`, the `::after "&"` on `.cv-imp`, the svg form of `.ob-seams`, rule 183, rule 330 (pass 1); `.cv-imp`
and `--bp` (pass 2). `.brk` and `BRK` go with the halves in W2 B1, and OBJ-17 asserts they are gone. Never
built, though an earlier draft
named them: `.is-3d`, `in3D`, `.ob-paper`, `.ol-lining`, `.seal-sh.is-lift`, `.o-seal`, any `data-g` attribute,
the 20 px marker form of the kept seal, a smaller seat, an alias for `env: "broken"`, a height-only growth to
1.48, a second `ResizeObserver`, an object record under the name `fit()`.

## 7. Acceptance

Every row is an assertion in W0's catalogue, run by `gift/check-gift.mjs`. Sizes use W0's names: D1 1440 by 900,
D2 1280 by 800, T1 1024 by 768, T2 768 by 1024, P1 390 by 844, P2 390 by 664, P3 360 by 640, P4 375 by 553, R 320
by 640. Methods use W0's numbers (M6 the stepped sampler, M7 real time, M10 pixels, M11 the text-spacing
stylesheet, M13 the text scan). Unless a row says otherwise it runs after `await __gift.ready`, at rest, at
device pixel ratio 1.

### 7.1 How this workstream is wired into the gate

- **Roles that keep resolving, untouched.** `cover-names`, `cover-wm`, `cover-code`, `seal`, `seal-any`,
  `liner`, `env-body`, `flap`, `env-seams`, `front`, `back`, `edge`, `gram`, `turner`: this spec keeps the
  elements and classes those roles point at (`.o-body` keeps its own ground, `.ol-shape` stays the painted
  liner, `.ob-seams` stays a real element, `.cv-wm` and `.b-code` keep their classes, the title keeps
  `[data-b="names"]`).
- **No attribute for the gate.** The build carries no `data-g` anywhere (ruling J14). Roles in
  `gate/selectors.json` are the only link between the gate and the build, and every role below selects by class
  or by a hook the build already needs (`data-own-square`, `data-seal-seat`, `data-cover-field`).
- **One role moves.** `mark` was the cover's cracked emblem. That subject is designed away, and the cover's mark
  is now the white square. Pass 2 edits the role in `gate/selectors.json` to `#card [data-own-square], #card
  .cv-imp`: the first half is the new mark, and the second keeps the proof run on `89742348` resolving the old
  emblem. OBJ-03 keeps its id, method and limit and reads the new mark; it is not retired, because its method
  applies unchanged.
- **One role grows.** `light` (`.obj-light, .obj-glow` at W0) gains `.obj-room, .obj-floor, .obj-contact` in
  pass 1, so W0's rows that set light aside treat the rooms and their layers as light.
- **Roles this workstream owns.** A role is written once, by the workstream that lands it first. Where W0's map
  (W0 4.6) already holds one of these, its selector there stands and the pass that first draws the element makes
  it resolve without writing it again; otherwise that pass adds it by W0's procedure. Pass 0: `seal-seat`
  (`[data-seal-seat]`), `seal-kept` (`.seal.is-k`). W2 adds neither a `seal-place` nor a second `seal-kept`: its
  rows read these two. Pass 1: `floor` (`.obj-floor`), `contact` (`.obj-contact`), `throat` (`#card .ol-back`),
  `seal-bed` (`#card .seal-bed`). Pass 2: `their-square` (`#card [data-own-square]`), `one-of-yours`
  (`[data-told]`), `bookplate` (`[data-key]`), `cover-field` (`#card [data-cover-field]`), `cost-slot`
  (`[data-cost]`).
- **`gate/indigo.json`** gains, each with its reason: `.seal-face` and its die (the seal), `.cv-key` (the
  bookplate), `.cvf-floor` in the flat form, `.ol-back` (the throat), `.seal.is-line` and `.obj.is-line` (print
  outlines).
- **`gate/limits.json`.** W0 owns the file and every key name; this workstream owns the values below (ruling
  J8). Nothing is renamed or removed and no existing number changes. The block this spec asks W0's catalogue to
  carry is `"object": { "growMax": 1.28, "fieldWhole": 15, "fieldForbidden": [16, 17, 23, 24, 25, 56, 57, 80],
  "fieldContrast": [1.15, 1.32], "textBackdropLumMax": 0.183, "seatClearPx": 8, "roomBesideMax": "2e" }`. The
  names are fixed in the pass brief; where W0's file names one of these otherwise, W0's name stands and this
  spec's value goes under it. One key per number: the 44 px target is W0's `hit.minTarget`, the proportion is
  W0's `fit.aspect` within `fit.aspectTolerance`, and the mark's contrast is W0's `contrast.mark`; this spec adds
  no second key for any of them.
- **Proposals (ruling J14).** Proposals carry `data-proposal="<id>"` wherever they are drawn. This workstream's
  are drawn only in the exploration file, with these ids: `w4-told` (the told sentence and its two alternates,
  one at a time), `w4-note` and `w4-note-s` (the spare-key note and its short form at S), `w4-hint-wide` and
  `w4-hint-phone` (the two hint strings), `w4-title-off` (`Your wedding plan`), `w4-live` (the live sentences),
  `w4-greet` (the greeting in Geist), `w4-cost-1` and `w4-cost-2`. The builder lists them in the pass report.
  The live sentences are only spoken, so they cannot carry the attribute (ruling J33): they are listed in the
  pass report, and if one is ever in the baseline before pack 3 answers it, it has an entry in
  `gate/proposals.json` marked `spoken`.
  None has an entry in `gate/proposals.json`, because no element of the build carries the attribute and COPY-10
  pairs each entry with an element of the build. A string joins the baseline only after pack 3 approves it, and
  then without the attribute; it is entered in `gate/copy-lock.json` in the commit the reviewer makes for
  pass 2, and OBJ-22 pins the approved wording. Pass 2 replaces the live sentence W1 wrote in `turn()`. W1's entry
  `w1-turn-live` in `gate/proposals.json` is not this workstream's row: the builder names it in the pass
  report and the reviewer removes it in the same pass, so COPY-10 stays green. `w1-gone-label` is W1's and
  is not touched here. If a baseline pass of this workstream ever has to show a sentence the founder has not yet
  answered, that sentence carries its `data-proposal` id in the build and has an entry of the same id in
  `gate/proposals.json`, as every other workstream's do.
- **Baseline status.** Each new row is recorded in `gate/expect-baseline.json` at `89742348` with the status in
  its last column, by W0's procedure. OBJ-17 to OBJ-39 are reserved as numbered, and W1-X01 is OBJ-40, owner W4
  (ruling J12). No builder picks a next free id: an id is never reused and new ids are fixed in the pass brief.
  Three of these rows measure something another row also measures, and the figure is stated once: the
  proportion clause of OBJ-26 is OBJ-05's, the slot clause of OBJ-36 is the `cost-slot` clause of COPY-05, and
  the opened rect clause of OBJ-37 is OPEN-13's (owner W2, due once W2 lands the seal on the seat pass 0
  defined). Each keeps its id and its other clauses, and where two rows read one figure they read the same
  limits key.
- **Stages (ruling J7).** W0's catalogue gives each of this workstream's rows the owner `W4-0`, `W4-1` or
  `W4-2`: the first pass after which every clause of the row can be green. W0's own rows (OBJ-01 to OBJ-16)
  have the owners W0 section 7 gives them: OBJ-02 is `W4-0` for every seal and the stand-in and `W4-1` for the
  cover's mark; OBJ-04, OBJ-05, OBJ-06, OBJ-08, OBJ-10 and OBJ-11 are `W4-1`; OBJ-01, OBJ-03, OBJ-09, OBJ-12,
  OBJ-15 and OBJ-16 are `W4-2`; OBJ-07, OBJ-13 and OBJ-14 are held by W0 as kept rows or W1's and are not this
  workstream's to own. This spec's new rows: `W4-0`: OBJ-31. `W4-1`: OBJ-25, OBJ-26, OBJ-28, OBJ-29, OBJ-30,
  OBJ-32, OBJ-33, OBJ-37, OBJ-38, OBJ-39. `W4-2`: OBJ-17 to OBJ-24, OBJ-27, OBJ-34, OBJ-35, OBJ-36, OBJ-40.
  OPEN-05's clause for a started dead end and VEN-04 are `W4-1` (ruling J28). A row that is green before its
  stage stays green under the ratchet.
- **If the founder declines the seat** (pack 1, item 1.2), OBJ-37 is held in its declined form (7.3, ruling
  J26). The rows with nothing left to measure (OBJ-19 and the seat clauses of OBJ-31 and OBJ-34) are reported by
  the builder of pass 0; the reviewer retires them by W0's procedure with the founder's reason. No builder
  retires a row.
- **Retired by this spec:** none of W0's rows. OBJ-03 is kept. W1's row on the started dead end (W1-G03, gate
  PH-17) is kept and held for good. W1's and W2's rows that this workstream's work could move are named in
  section 8 with what happens to each.

### 7.2 W0's rows this workstream turns green

W0 defines these; they are not redefined here. The column says what closes each, and where this spec holds
itself to more than the row asks.

| Id | Closed by | Note |
|---|---|---|
| OBJ-01 | 4.1, pass 2 | The title is the largest text on the cover; `cover-wm` and `cover-code` are at most 17 px |
| OBJ-02 | 4.3 in pass 0 (every seal and the stand-in, stage `W4-0`), and pass 1's interim change to the cover's emblem (stage `W4-1`) | No `&` outside the monogram or a names string, on any seal or the stand-in. Green for the seals after pass 0, whole after pass 1 |
| OBJ-03 | 4.1, pass 2 | Reads the white square: 6.29 to 1 against the ground, limit 3. Between pass 1 and pass 2 the interim blind square is still the mark and the row stays as it is at the baseline |
| OBJ-04 | 4.5, pass 1 | Whole pixels and no 3D matrix at rest |
| OBJ-05 | 4.6, pass 1 and again after pass 2 | Card height over width is 1.41 within 0.02 at every size and under text spacing (ruling J19); the looser allowance below 768 is removed from the gate. OBJ-26's proportion clause is this same figure, read from the same keys |
| OBJ-06 | 4.4, pass 1 | Four 2 px corners; seams painted while sealed |
| OBJ-07, OBJ-14 | kept | The seal's size and place and the proportion do not change |
| OBJ-08 | 4.7, pass 1 | Hang 1.0 px, gaps 6.4 and 5.1 px |
| OBJ-09 | 4.1, pass 2 | Solid white on a backdrop capped at luminance 0.183 |
| OBJ-10 | 4.2, pass 1 | |
| OBJ-11 | 4.9, pass 1 | |
| OBJ-12 | 4.1, pass 2 | |
| OBJ-13 | 4.1, 4.6, 4.7 | Both faces and the envelope, with W1's `names()`. W0 holds it as a kept row on the venue's side and W1's on the couple's; this workstream keeps it green through each pass |
| OBJ-15, OBJ-16 | 4.2, 4.1, pass 2 | |

### 7.3 New rows

| Id | Sizes; scenes | Measure | Pass when | Closes | At `89742348` |
|---|---|---|---|---|---|
| OBJ-17 | D1, P1; every scene | Every `seal-any`: its text, its computed `clip-path`. The file's text | No seal has text or a clip path. The file holds none of `BRK`, `cv-imp`, `cv-brk`, `env-broken`, `is-lined`, `is-3d`, `in3D` | 8, CR-13, FD2 | fail |
| OBJ-18 | D1, P1; `flipped` with "Orla & Conor", "Clodagh & Marcus", `names=0` | `cover-field`: its children; pattern ids in the document; its `outerHTML` with the id blanked | One `pattern`, one `their-square`, at most four `rect` in all; ids unique; the markup is identical for the three name sets; at k = 1 the pattern's `x`, `y`, `width`, `height` are `ci`, `ci`, `fp`, `fp` from `OBJ` | 9, T2, T9 | absent |
| OBJ-19 | D1, T2, P1 (XL, M, S); `redeem` opened, then `flipped` | `seal-seat`'s rect with the front showing; `their-square`'s with the back showing; the card's rect | Tops within 0.5 px; the seat's distance from the card's right edge equals the square's from its left within 0.5; both `--sl` square within 0.5, with the same radius | 9, idea B | absent |
| OBJ-20 | D1; `flipped`, and with `flat=1` | M10: the centre of the whole pressed square one cell right of the white square, against the gap beside it; the white square's centre | Pressed against ground inside `object.fieldContrast`; the white square exactly `#ffffff`; flat: the pressed square exactly `#4338ca` | 8 | absent |
| OBJ-21 | D1, T2, P1; `flipped`; at k = 1 and again under M11 | From the pattern's attributes and the cover's rect: how many squares lie wholly inside the cover; the crop at each edge. `objFit().squares` | Whole squares equal `object.fieldWhole` at every size and every k, and are not in `object.fieldForbidden`. At k = 1 a square is cropped on all four edges, showing 7 or 8 px at the left and top and the table in 4.1 within 1 px at the right and bottom | 27, T2, T9 | absent |
| OBJ-22 | P1, D1; `redeem` opened, `flipped`, each also with `names=0` | Text of `one-of-yours`, the note, the label, the title, the hint for each face, the control's name and description, the live region after a turn each way. M13 on the file's text | The strings in 4.1 and 4.2 exactly. No digit on the cover outside the code. Nowhere: `Your code is on the back`, `Keep it to type in later`, `Tap the card`. COPY-09 passes on all of them | 6, 9, C-12, R11 | fail |
| OBJ-23 | D1, P1; `flipped` | M10 ink bounds: the imprint's first letter; its baseline (the lowest ink row of the `i` in "signal"); the code's and the label's left edges | First letter within 1 px of the card's left plus `--ci`; baseline within 1.5 px of the card's bottom minus `--ci`; code and label lefts within 0.5 px | CR-14 | fail |
| OBJ-24 | D1, D2, P1 to P4; `flipped` | The Copy control's box grown by its `::after`; `elementFromPoint` at its centre and 2 px inside its top and bottom; the code's line count | At least `hit.minTarget` square; all three points return the button; the code is one line, does not overflow and reads `VENUE-RCNW6-GFTH8`; the bookplate's rect is the same before and after the code is written, within 0.5 px | R06, R16 | fail D1: 37 px high |
| OBJ-25 | P2, D1, each also at ratio 1.25; P4 and R for the last clause; `redeem` opened | M7: `turn()` twice 300 ms apart, sampled every frame: `turner`'s matrix, `.is-turning` on the object, `transform-style`. M6: the frame at `at(0)` of a turn against the rest frame. The object's rect | Every frame with a 3D matrix has the class and `preserve-3d`; every frame without the class has `transform: none` on `turner` and both faces and `perspective: none` above them; the `at(0)` frame differs from rest in under 0.5 percent of pixels (threshold 8 of 255); after it ends no class, and the object's left and page top times the ratio are within 0.02 of whole numbers | 31, CR-03 | fail |
| OBJ-26 | D1, T2, P1, P2; `flipped`, `redeem` opened, `mint` | M11, wait two frames: overflow of `front`, `back`, `env-body`; every text rect against its face; `objFit()`; the card's height over width; then remove the stylesheet and wait two frames | No overflow; no text outside its face; no horizontal scroll; `k` at most `object.growMax`; the proportion 1.41 within 0.02 at every size, phones included (`fit.aspect` within `fit.aspectTolerance`, the figure OBJ-05 reads); `__gift.fit()` still returns W1's record, with a size from W1's own candidates for that viewport; after removal `k` is 1 and no `.is-grown` or `.is-tight` remains | 32, R02 | fail P1: 459 in 418 |
| OBJ-27 | all nine, and W1's extra phones; `redeem` opened, `flipped`, `give`, `mint`; the five stress labels, nothing typed, `names=0` | `objFit()`; overflow; the title's lines and size; `__gift.fit()`; a `MutationObserver` on the app during a second `objFit()` | `k` is 1; no overflow on either face or the envelope; the title is at most two lines and at least 20 at XL, 17 at M, 13 at S; `__gift.fit()` returns the record it returned on the commit before W4's pass, field for field; the second run makes no mutation | 32, T9, W1-F02 | absent: no `objFit` |
| OBJ-28 | D1, P1; `give` typed through `names()` | `gram`'s text and classes; the names line | "Aoife": `A`, no ampersand, `.is-one`. "Orla &": `O`. "Orla & Conor": `O&C`. "Sam & Mia", "Bea & Dan", "Tom & Ann": the lone `&`. The names line always shows the input unchanged | 20, CR-15 | fail: "A&" |
| OBJ-29 | D1, T2, P1; `mint`, with the seal hidden by the test | Computed `clip-path` of `flap` and of the liner's stock; M10 down the centre line | Both begin `path(`; the flap's lowest paper pixel is 4.9 px (XL, M) or 3.8 px (S) short of `--fd`, within 1 | 29, CR-04 | fail |
| OBJ-30 | D1, P2; `mint`, `gone` with `why=started`, `gone` taken back | `env-seams`: painted, its two lines' places; text rects on the body; `seal-bed`; M10 at the throat (centre line, 8 px below the envelope's top) and 8 px down, `--sm` plus 10 px in | Seams 1 px wide at `--sm` from each side, the same sealed and used; every text rect at least 8 px inside both. Started: no seal painted, the body's bed displayed, the throat pixel indigo, the other pixel paper. Taken back: the throat pixel grey (channels within 6), no bed displayed | 29, CR-13 | fail |
| OBJ-31 | D1, T2, P1; `redeem` opened, `give`; stress labels and `names=0` | `seal-seat`'s rect against every text rect on the plate and `gram`; the front's five lines against `baseline-rects.json` | At least `object.seatClearPx` clear of each; the five lines within 0.5 px of the baseline, except the venue's name where it now wraps before the seat | 9, KEEP-02 | absent |
| OBJ-32 | D1 at ratio 2; `mint`, `redeem` sealed and opened | M10 on `seal` and `seal-kept`: a 3 px band along the rim's top and left against bottom and right; the same inside the die. Computed opacity of the two shadow layers | Rim: top and left lighter by at least 8 percent. Die: top and left darker. At rest the raised layer is at 0 and the resting layer at 1 | 30, CR-06 | fail |
| OBJ-33 | D1, P1; `flipped`, `redeem` sealed and opened, `mint` | M10: 24 px left and right of the object at mid height; on the centre line 12 px and 60 px below the standing thing's foot; the darkest pixel 2 to 5 px below it. Two shots a second apart. `.obj-glow` on a sealed envelope | Left lighter than right by at least 4 levels; nothing beside the object above `object.roomBesideMax`; 12 px below the foot lighter than 60 px below by at least 6 levels; a contact line darker than both; the two shots identical and no animation running; the glow not displayed. The foot is the card's when the card stands free, the envelope's when it is sealed. Expected greys are recorded on the first run (4.8) | CR-08 | fail |
| OBJ-34 | D1; `flipped` with `flat=1`, `print`, `email` | Inside every flat object: computed `background-image` and `box-shadow`; `floor`, `contact`, light; `seal-seat`; overflow with two stress labels | No gradient; no shadow but a single 1 px inset ring; no light or rooms; the seat present as a hairline; no overflow | T9 | fail |
| OBJ-35 | D1, P1 (XL, M); `flipped`, with the stress label too | Computed colour and ancestors' opacity of every text node on `back`. M10 with the text made transparent: the lightest pixel under each line | Every node `rgb(255, 255, 255)`, every ancestor's opacity 1; the lightest backdrop pixel's luminance at most `object.textBackdropLumMax` | R05 | fail: 4.41 to 1 |
| OBJ-36 | P2, D1; `redeem` sealed and opened | `cost-slot`; M13 for T2's price words on the couple's page | Exactly one; `hidden`; empty; no box. None of the price words anywhere. The slot clause is the `cost-slot` clause of COPY-05, stated once there | 13, FD5 | absent |
| OBJ-37 | all nine; `redeem` with `opened=1`; then every venue scene | `seal-kept`'s rect against `seal-seat`'s; `__gift.sealSeat()`; `.has-seal` | Opened: equal within 0.5 px, `sealSeat()` returns that rect, the class is set (the rect clause is OPEN-13's, owner W2, stated once there). Sealed: the kept seal exists at opacity 0. Venue scenes: no kept seal, the seat empty. Declined form, if the founder declines the seat at pack 1 item 1.2 (ruling J26): in every scene no `seal-seat`, no `seal-kept` and no `.has-seal`, and `sealSeat()` returns null; after the opening settles, and on `opened=1`, no seal is painted | 9, FD2, idea B | absent |
| OBJ-38 | P2, D1; `redeem`, the opening, motion on and reduced | M6 every 40 ms from the press to the landing: whether `env-body` is painted; M10 at the throat (the body's centre line, 8 px below its top edge, where the frame's clip leaves it on screen) | In every frame where the body is painted, that pixel is liner indigo or card stock, never the ground | 29 | absent |
| OBJ-39 | D1; every scene with an object | Every `p` inside an object; the tags of `gram`, the names, the date, the wordmarks, the labels, the code | Each `p` is one of the four sentences in 4.6 and ends with a full stop; none of the listed parts is a `p` | 32 | fail |
| OBJ-40 | P3, P4 (the S cover); `flipped` | W1's row W1-X01, owner W4, as W1 7.1 writes it: painted text on `back` and in the first screen; M5 on `copy-code`; M11, then `scrollHeight` against `clientHeight` of `back` | One sentence that says what the code is for is painted (the one-line note in 4.1); the Copy target is at least `hit.minTarget` square; the cover does not overflow | brief section 6, `flipped`; 32 at S | absent: the baseline never shows the S cover to a couple |

### 7.4 Frames the reviewer reads by eye

Shot by W0's tool after the final state, never described in prose.

1. Covers A and B at XL and M, at 1x and 3x, with "Orla & Conor", `?names=0` and the stress label.
2. The white square and its neighbours at 3x: does the field read as pressed, and as a pattern, not a count.
3. The seal at 3x on the envelope and in the seat: pressed, not printed, not an app icon.
4. The envelope's four corners, the flap's point and the two beds at 8x, sealed and open.
5. The sealed envelope, the open envelope with the card rising (W2's state), and both dead ends, at D1 and P1.
6. The front with the empty seat, and with the kept seal, at XL, M and S.
7. The turn as five frames (0, 250, 450, 650, 900 ms): the corner with the seat comes round to the white square.
8. The light at D1 and P1: wall, floor and contact shadow, under the card and under the envelope.
9. The mint's landing frame with and without the indigo glow under the sealed envelope.
10. The flat and outline forms: front, cover, envelope, seal.
11. The cover under the text-spacing stylesheet at P1 and D1.

## 8. Must not regress

The review's "what must not be lost" list stands in full. The parts this workstream can damage, each with the
row that guards it:

- **The front of the card.** Five lines, the monogram at 128, 96 and 64, the 1.41 proportion, the blind plate.
  Only the seat is added, and the five lines do not move. KEEP-02, OBJ-31, OBJ-14.
- **The seal's geometry.** Size, radius, inner square and place. OBJ-07 against the baseline's numbers.
- **The contact beat of the mint.** The contract's two lines keep the baseline's times, so the five beats stay
  inside their window. KEEP-01.
- **The code.** Exact, mono, one line, never regrouped; Copy code works, shows `Copied`, speaks `Code copied.`
  and draws the wash. OBJ-24, OBJ-12 and W0's interaction rows.
- **The turn contract (T8).** A press turns; a press mid-turn goes back from where it is; `aria-pressed`
  follows; focus stays on the control; the hint changes at the edge-on crossing; reduced motion is a 220
  cross-fade with no transform. KEEP-04, OBJ-25 and W3's rows. The `translateZ` prefix does not change the angle
  KEEP-04 reads.
- **Custody (T4).** No code in the venue's DOM before the press; none in the couple's before the first turn;
  none in any URL, id or image address. OBJ-12 and W0's custody rows.
- **Speed.** This workstream adds no travel. Every animation it adds is an opacity fade or a scale in place, on
  a ladder duration, and the one prefix it adds to W3's turn moves nothing on screen. The speed limits are W3's
  numbers in the gate and are not restated here.
- **The locks.** 18 colours, the type ramp, the radius and duration ladders, no filter, no blend, no fixed
  position, no dimmed text, nothing looping, opacity and transform only. W0's lock rows, on the baseline and on
  the exploration page.
- **The year in the liner.** 80 squares with the 24th lit. KEEP-06. The colour story. KEEP-05.
- **Names off and the stress labels** hold on the card, the cover, the envelope and the flat forms. OBJ-13,
  OBJ-27, OBJ-34.
- **The phone's first screen (W1).** The size W1's fit picks at each viewport is never lower after this
  workstream than before it, the page scrolls nowhere it did not, and `__gift.fit()` keeps its shape and its
  values. W1-F02 (the clause `PH-06.fit`) and OBJ-27. W1's row on the Copy target (W1-T03, gate HIT-02) passes
  before and after the bookplate. W1's row on the started dead end (W1-G03, gate PH-17) keeps passing and is
  never retired: `env-used`, no seal painted, and its liner still differs from the taken-back one. W1's order
  row (W1-M05) pins no sentence and is not touched. W1's row on the S cover's line (W1-X01) is OBJ-40, this
  spec's, green in pass 2.
- **The desk page (KEEP-11).** The object's rect moves by no more than the 0.66 px the 3D box used to add.
- **W2's opening and W3's motion.** Every animation they wrote still finds its target and lands on the same
  frame. Their rows stay green after each pass here. W2's rows that read the seat (W2-08, which is OPEN-13 and
  OPEN-05 extended, and W2-21) read the roles `seal-seat` and `seal-kept` as pass 0 wrote them; W2 adds no role
  of its own for the seat. This workstream changes no row and no time in W2's table: the two holds it adds for
  the throat (4.4) and its three additions for the rooms (4.8) change no expected value of a W2 row; if one
  would, stop and report it. Where Start is pressed during the opening, the one design is ruling J1 (W2's tail
  inside `opening.tailMaxMs`, W3's hand-off carrying the painted seal); this workstream adds nothing to it and
  must leave W3-38 green.
- **`window.__gift`.** `scenes`, `scene`, `replay`, `settle`, `at`, `turn`, `fit`, `names` and `open` keep
  their signatures and what they return.
- **One self-contained file,** no new request; CSS, inline SVG and Web Animations only. A second fit in a row
  writes nothing (OBJ-27).
- **The printed page** is still one sheet, and the email frame still draws in flat fills. W0's print rows and
  OBJ-34.

## 9. Founder checkpoints and delegated decisions

**The founder sees and picks. None of these is assumed, and nothing below joins the baseline before its
answer.** They sit in the plan's packs (PLAN.md section 11), which are the only pack names, so the founder is
not asked piecemeal.

**Pack 1, items 1.2 and 1.3, after plan step 6, shown with W2's opening versions** (W2's exploration files copy
the contract's seal and seat verbatim). Item 1.2 decides the form pass 0 lands in.

1. **Pack 1, item 1.2. The seat on the front, and the seal resting there.** One blind square at seal size is
   added to a face the founder asked to keep, and after the opening the venue's seal rests in it. Shown beside
   one alternative, drawn in W2's exploration files (`?seat=0`): no seat, where the seal presses back onto the
   pocket and leaves with the envelope (ruling J6). No smaller square is drawn. The cover does not depend on the
   answer.
2. **Pack 1, item 1.3. The seal's plain pressed face,** at 3x. Shown, not asked. It carries no mark. If the
   founder wants a mark on it, that is a new decision; the ampersand is ruled out by FD2.

**Pack 3, from `gift/explore/w4-cover.html`, after plan step 8.** It is answered before plan step 14 and gates
pass 2.

3. **Pack 3, item 3.1. The cover, A or B.** With it: the wordmark reduced to an imprint at the foot, and the
   code reduced to a bookplate. A is recommended.
4. **Pack 3, item 3.2. The told sentence.** Recommended: `One of the plans Glenmara House gives each year, kept
   for you.` Alternates: `The white square is yours. Glenmara House kept one of its plans for you.` and
   `Glenmara House kept one of its plans for the two of you.` An earlier candidate that leaned on how few plans
   there are is struck: it reads as scarcity, and T2 keeps the venue's numbers from the couple.
5. **Pack 3, item 3.3. The other new words,** each a proposal until approved: the spare-key note and its short
   form on the S cover; the two hint strings; `Your wedding plan` as the title when names are off; the three
   live sentences in 4.2.
6. **Pack 3, item 3.4. The field as a reading of T2 and T9** (section 10). The founder is told plainly that
   fifteen whole squares show, that the number is the same for everyone and stands for nothing, and that it is
   checked against the venue's own numbers.
7. **Pack 3, item 3.5. The venue's greeting in Geist** (minor CN-10): yes or no. It changes one line of a face
   the founder asked to keep.
8. **Pack 3, item 3.7. A cost sentence: to read, not to pick.** The two candidates in 4.10 are shown in place
   so the founder can see what one would look like. The ruling of 3 December stands unless the founder changes
   it. With it, one open question and no candidate: what, if anything, the couple are told about the end of the
   18 months.
9. **Pack 3, item 3.6. Whose square fills** is W5's question to the founder. It is answered in the same
   sitting, because the cover's told sentence and the white square say the square is the couple's.

**Delegated decisions** (ordinary design and build choices under the programme's delegation; each can be
reversed in one pass, and each is shown in the frames of 7.4):

| Decision | Reason |
|---|---|
| Envelope corners 2 px on all four; side seams, not diagonal seams | Folded paper is crisp, and diagonal seams cannot be shown honestly when sealed without crossing the names |
| The envelope's body loses its outer shadow; a lit floor and a contact shadow stand in for it | The shadow could not be seen on the ink ground (finding 29, CR-08) |
| The liner is inset from the flap's edges and its lit square is `#ffffff` | A lined envelope shows a border of stock; the lit square now matches the couple's white square |
| The cover's inset equals the front's content inset (`--ci`) | It is what makes the two squares register |
| Field pitch 88, 75, 50: fifteen whole squares, a square cropped on every edge | The count is the same at every size, is none of the venue's numbers, and the white square sits in a cell |
| One name gives one initial; S&M, B&D, T&A fall back to the lone ampersand | The review's fix for finding 20 and CR-15; the list is short and easy to extend |
| Light values in 4.8; two rooms, one under the envelope and one under the card | Inside the brief's C2; measured against CR-08's target |
| No indigo glow under a sealed envelope | The bounce is the cover's indigo meeting the floor; a sealed envelope is white. Shown before and after as work with pack 3 (frame 9), not asked; one rule to reverse |
| One hint sentence per slot; the marker takes the colour of the side you would turn to | The button already says the action; W1's phone rule is kept and extended to the desk |
| The code is written to the couple's cover at the first turn | Stricter than the brief asks; closes R16 with no visible change |
| Pass 0 removes the ampersand from every seal, the stand-in's included; pass 1 removes the crack and the ampersand from today's cover before the new cover lands | FD2 already rules them out; the baseline should not carry them while the cover waits. Pass 0 is the one remover on the seals (ruling J4), so W2's baseline build never shows one |
| The started dead end shows the seal's bed and no seal | A whole seal that left with the card leaves a bed, not a broken half |
| On the object, only sentences are paragraphs | So the text-spacing test's paragraph spacing lands on paragraphs, and the card can grow on its own proportion |
| The bed on the body has the flap's point missing | The press cannot mark paper the flap covered |

## 10. Brief amendments this spec needs

Each is a change to `gift/GIFT-BRIEF.md` or `gift/gift-h.notes.md`. No builder edits `GIFT-BRIEF.md`.
Unconditional rows of the brief are carried by the plan's brief commit (plan step 3), written by the reviewer.
Conditional rows are carried by one commit by the reviewer after the pack that answers them. A row that
changes the notes is written by the builder of the pass named, in this workstream's own section of
`gift/gift-h.notes.md`, and is committed with that pass by the reviewer. None changes a budget or a ladder.
None is made before its trigger, and the step 3 commit carries no row that states an answer the founder has
not given.

| # | Where | Today | Becomes | Trigger | Carried by |
|---|---|---|---|---|---|
| 1 | Brief section 6, scene `flipped`, "Must show" | "one line on the code (keep it to type in later, in Settings under Access code; it starts one plan, and the other person joins from inside it)" | "a short note that the code is a spare key and where it goes (Settings, under Access code). That the other person joins from inside is said at start, not on the card. The cover also shows their names as its title, who it is from, and one sentence that tells them the plan is one of the venue's own" | The founder's answers to pack 3, items 3.1 to 3.3 | The reviewer's commit after pack 3 |
| 2 | Brief T2 and T9 | "A couple never sees the venue's numbers"; "It carries no plan number and no venue count" | Add: "A decorative field of squares is allowed on the cover if it is one repeated pattern, identical for every couple, hidden from assistive technology, not derived from any plan or venue number, showing a count that is none of the venue's, and no text refers to its count. The one white square is placed by the card's margins" | The founder's answer to pack 3, item 3.4 | The reviewer's commit after pack 3 |
| 3 | Brief T8, the turn | Silent on when 3D is applied | Add: "The card is under a 3D transform only while a turn is running or held. At rest both faces are flat and on whole pixels" | None: finding 31, accepted on 3 December 2026 | The plan's brief commit (step 3) |
| 4 | Brief T8 and the `redeem` scene, the hint | The hint names the code as the reason to turn | "The hint names what is on the back without naming the code" | The founder's answer to pack 3, item 3.3 | The reviewer's commit after pack 3 |
| 5 | Brief T4, custody | Venue side only | Add: "On the couple's page the code enters the DOM at the first turn to the back" | None: minor R16, accepted; stricter than before | The plan's brief commit (step 3) |
| 6 | The size table in the notes | Envelope radius 6 (4 at S); no `--ci`, `--fp`, `--er`, `--thr`, `--sm`, `--li` | Radius 2; the tokens of 4.0. (S at 216 by 306 is W1's amendment.) | None: findings 29 and 31, accepted | The builder's notes: pass 1; `--ci` in pass 0 |
| 7 | Notes, departures: "A's corner seal on the card face is dropped. There is one seal, and it lives on the envelope." And the brief's description of the card's front | As written; five lines and a plate | "There is one seal. It lives on the envelope until the couple open it, then rests in the blind seat on the card's front. It is never broken." The front gains: "a blind seat at seal size, top right" | The founder's answer to pack 1, item 1.2. If the seat is declined: "There is one seal. It lives on the envelope and leaves with it. It is never broken.", and the front's description is unchanged | The brief's line: the reviewer's commit after pack 1. The notes' line: the builder's notes, pass 0 |
| 8 | Brief, scene `gone` (started); and the notes' line on the started envelope | The brief's own sentence for the started dead end, quoted by the writer of the step 3 commit. The words about a seal broken by the couple are in the build's header comment and in the notes ("the broken bottom half of the seal"), not in the brief | "An opened, lined envelope with the seal's blind bed and no seal" | None: FD2 | The brief: the plan's brief commit (step 3). The notes' line: the builder's notes, pass 1 |
| 9 | Brief C2 | Light and gradients for the object only | Add: "One light from the top left. A still floor and contact shadow are part of the object. No highlight moves with the turn" | None: the review's ruling on light, and CR-08 | The plan's brief commit (step 3) |

Not asked for here: any change to T2's price words or to the ruling on a cost sentence (4.10).

## 11. Dependencies, order and size

**Needs from other workstreams.**

| From | What |
|---|---|
| W0 | The ids of section 7 merged into the catalogue with their baseline statuses (OBJ-17 to OBJ-39 as numbered, OBJ-40 for W1-X01), each owned by `W4-0`, `W4-1` or `W4-2` in `gate/stages.json`'s order; the `object` block of 7.1 in `gate/limits.json` under W0's key names; no `data-g` asked of the build; M11 as a shared fixture; pixel sampling at ratios 1, 1.25 and 2; `baseline-rects.json` for the front's five lines and the seal's box; frames at 3x and 8x; the gate able to run on `gift/explore/w4-cover.html` |
| W1 | `--eh: 306px` at S; the turn control with `#turn-why`, `.cp-why` and one `hintText()`; `fitCouple` with its `setSize` helper, `busy()`, `requestFit()` and one observer, to which 4.6 adds one call, one entry point and one switch; `names()`; `env: "used"`; `pointer-events: none` kept on the liner layers; the length line, which the cost slot follows wherever W1 puts it |
| W2 | Builds on the contract (4.3), not on a square of its own: its rows read the kept seal in `[data-seal-seat]` through the roles `seal-seat` and `seal-kept`, its flight ends on `__gift.sealSeat()`, it sets `.has-seal` at the press, and it adds no `--sq`, `--sqx` or `--sqy` and no `seal-place` role. Its exploration files (plan step 6) copy the contract's seal and seat CSS verbatim and draw the form with no seat (`?seat=0`) for pack 1. `?opened=1`; the whole seal in `.o-sealb`, with `.seal-sh.is-up` for the raised shadow; no half seals. It removes no ampersand: pass 0 has (ruling J4). It keeps its timeline as written; pass 1 adds the two holds in 4.4 and the three additions in 4.8 beside it and changes none of its rows |
| W3 | `.is-turning` set for every caller that rotates `.turn`, and its guarded removal; its `.turn` keyframes take the `translateZ` prefix; its seal lift and press cross-fade this spec's two shadow layers, `.seal-sh.is-up` and `.seal-sh.is-rest` (ruling J3); its mint rows 16 and 18 are the authority for the contract's two contact lines; `sampled(name, el, d, delay, fn, o)` for the contact shadow's companion; the lift of the kept seal at the start reads `sealSeat()`; where it returns null there is no seal to carry from the opened front, so the still's square fades in over 140, and the flight from `[data-own-square]` applies only from the back, once pass 2 has landed it (rulings J6, J26); the `.amp` fade in `flight` deleted |
| W5 | W5a (plan step 7) decides which venue views still show a cover (4.1 deletes the branches with no caller). W5b (step 15) uses `sealHTML` for the start stand-in, with the hook `data-su-seal` (ruling J5), and for the last frame; removes the old stand-in element, whose ampersand pass 0 has already taken; draws the print and email from the flat and outline forms in 4.11, the print's seal as `sealHTML("w")` with `is-line`; its `bare` envelope option and `.obj.is-mail` size add a row to `OBJ`. Its question on whose square fills is pack 3, item 3.6 |

**Gives to others.** `__gift.ready`, `__gift.objFit()`, `__gift.sealSeat()`, `sealHTML`, the seat, the seal's
layers, the envelope's one construction with its flat form, the outline forms, `--ci`.

**Order.** The order is PLAN.md section 5, and it wins over this list. One writer on `gift/gift-h.html` at a
time. The steps that touch this workstream:

1. Steps 1 to 5: W0 passes 1 and 2, the brief commit, W1, W3 pass 0.
2. Step 6: W2's exploration files, which copy the contract's seal and seat, then pack 1 (items 1.2 and 1.3 are
   this workstream's).
3. Step 7: W5a, then pack 2.
4. Step 8: pass X, in its own file, then pack 3.
5. Step 9: pass 0, the contract, in the form pack 1 chose.
6. Step 10: W2 B1 and B2. Step 11: W3 passes A, B and repair. Step 12: panel one.
7. Step 13: pass 1.
8. Step 14: pass 2 and its fix pass, once pack 3 is answered. W5a has landed long before; where it removed the
   venue's covers, pass 2 deletes those branches of `backHTML` and nothing else changes.
9. Step 15: W5b, then pack 4. Step 16: the presentation. Step 17: panel two.

**Size.** Pass X: one new file of about 700 lines, most of it copied; half a day of building and one review.
Pass 0: about 40 lines of CSS and 30 of script; two hours with its gate run. Pass 1: about 190 lines of CSS and
260 of script changed; the largest pass, a day and a half with its gate runs. Pass 2: about 120 lines of CSS and
90 of script; half a day. Fix pass: sized by the review. The baseline should grow by no more than about 13 KB
over the passes; measure it and record the figure in the notes.
